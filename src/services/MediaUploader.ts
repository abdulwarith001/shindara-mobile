import * as FileSystem from "expo-file-system/legacy";
import {
  CloudinarySignatureResponse,
  ConfirmR2UploadResponse,
  MediaLimitsConfig,
  R2PresignedUrlRequest,
  R2PresignedUrlResponse,
} from "../slices/mediaApiSlice";

/**
 * Standard media limits fallback (overridden dynamically by backend /media/config)
 */
export const DEFAULT_MEDIA_LIMITS: MediaLimitsConfig = {
  audioMaxDurationSeconds: 300, // 5 mins
  audioMaxSizeBytes: 50 * 1024 * 1024, // 50MB
  videoMaxDurationSeconds: 600, // 10 mins
  videoMaxSizeBytes: 500 * 1024 * 1024, // 500MB
  photoMaxSizeBytes: 50 * 1024 * 1024, // 50MB
};

export const MEDIA_LIMITS = DEFAULT_MEDIA_LIMITS;

/**
 * Pre-flight validation helpers for client-side checks before network streaming.
 */
export function validateAudioLimit(
  durationSeconds: number,
  sizeBytes?: number,
  limits: MediaLimitsConfig = DEFAULT_MEDIA_LIMITS
) {
  if (durationSeconds > limits.audioMaxDurationSeconds) {
    const maxMins = Math.round(limits.audioMaxDurationSeconds / 60);
    throw new Error(
      `Audio recording exceeds the maximum allowed length of ${maxMins} minutes.`
    );
  }
  if (sizeBytes && sizeBytes > limits.audioMaxSizeBytes) {
    const maxMb = Math.round(limits.audioMaxSizeBytes / (1024 * 1024));
    throw new Error(`Audio file size exceeds the ${maxMb}MB limit.`);
  }
}

export function validateVideoLimit(
  durationSeconds: number,
  sizeBytes?: number,
  limits: MediaLimitsConfig = DEFAULT_MEDIA_LIMITS
) {
  if (durationSeconds > limits.videoMaxDurationSeconds) {
    const maxMins = Math.round(limits.videoMaxDurationSeconds / 60);
    throw new Error(
      `Video exceeds the maximum allowed length of ${maxMins} minutes.`
    );
  }
  if (sizeBytes && sizeBytes > limits.videoMaxSizeBytes) {
    const maxMb = Math.round(limits.videoMaxSizeBytes / (1024 * 1024));
    throw new Error(`Video file size exceeds the ${maxMb}MB limit.`);
  }
}

export function validatePhotoLimit(
  sizeBytes: number,
  limits: MediaLimitsConfig = DEFAULT_MEDIA_LIMITS
) {
  if (sizeBytes > limits.photoMaxSizeBytes) {
    const maxMb = Math.round(limits.photoMaxSizeBytes / (1024 * 1024));
    throw new Error(`Photo size exceeds the ${maxMb}MB limit.`);
  }
}

export interface CloudinaryUploadResult {
  publicUrl: string;
  publicId: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
}

export interface R2UploadResult {
  publicUrl: string;
  fileKey: string;
  sizeBytes: number;
  mimeType: string;
}

/**
 * High-speed direct client-to-Cloudinary upload for lightweight UI media (avatars, quick images).
 * Zero bytes route through the application backend.
 */
export async function uploadImageToCloudinary({
  fileUri,
  base64,
  signatureData,
  fileName = "upload.jpg",
  mimeType = "image/jpeg",
}: {
  fileUri: string;
  base64?: string;
  signatureData: CloudinarySignatureResponse;
  fileName?: string;
  mimeType?: string;
}): Promise<CloudinaryUploadResult> {
  const formData = new FormData();

  if (base64) {
    const dataUri = base64.startsWith("data:")
      ? base64
      : `data:${mimeType};base64,${base64}`;
    formData.append("file", dataUri);
  } else {
    formData.append("file", {
      uri: fileUri,
      type: mimeType,
      name: fileName,
    } as any);
  }

  formData.append("api_key", signatureData.apiKey);
  formData.append("timestamp", String(signatureData.timestamp));
  formData.append("signature", signatureData.signature);
  formData.append("folder", signatureData.folder);

  const response = await fetch(signatureData.uploadUrl, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    let errorDetail = "";
    try {
      const errJson = await response.json();
      errorDetail = errJson?.error?.message || JSON.stringify(errJson);
    } catch {
      errorDetail = await response.text();
    }
    throw new Error(`Cloudinary upload failed (${response.status}): ${errorDetail}`);
  }

  const data = await response.json();

  return {
    publicUrl: data.secure_url || data.url,
    publicId: data.public_id,
    width: data.width,
    height: data.height,
    format: data.format,
    bytes: data.bytes,
  };
}

/**
 * Safely resolves an Android content:// URI to a local file:// cache path
 * so that FileSystem operations and binary streaming execute flawlessly across devices.
 */
export async function ensureLocalFileUri(
  uri: string,
  suggestedExtension = "tmp"
): Promise<{ localUri: string; cleanup: () => Promise<void> }> {
  if (!uri.startsWith("content://")) {
    return { localUri: uri, cleanup: async () => {} };
  }

  const cacheDir = FileSystem.cacheDirectory || "";
  const tempPath = `${cacheDir}upload_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${suggestedExtension}`;
  await FileSystem.copyAsync({
    from: uri,
    to: tempPath,
  });

  return {
    localUri: tempPath,
    cleanup: async () => {
      try {
        await FileSystem.deleteAsync(tempPath, { idempotent: true });
      } catch {
        // Silently ignore cleanup errors
      }
    },
  };
}

/**
 * High-speed direct client-to-R2 binary PUT upload for heavy media (4K videos, audio notes, HEIC).
 * Streams directly to Cloudflare R2's global edge.
 */
export async function uploadBinaryToR2({
  fileUri,
  presignedData,
  mimeType,
}: {
  fileUri: string;
  presignedData: R2PresignedUrlResponse;
  mimeType: string;
}): Promise<void> {
  const { localUri, cleanup } = await ensureLocalFileUri(fileUri, "bin");
  try {
    const result = await FileSystem.uploadAsync(presignedData.uploadUrl, localUri, {
      httpMethod: "PUT",
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers: {
        "Content-Type": mimeType,
        ...presignedData.headers,
      },
    });

    if (result.status < 200 || result.status >= 300) {
      throw new Error(
        `Cloudflare R2 direct PUT upload failed with status ${result.status}: ${result.body}`
      );
    }
  } finally {
    await cleanup();
  }
}

/**
 * Stream audio recording directly to Cloudflare R2 with pre-flight limit validation and verification.
 */
export async function uploadAudioToR2({
  fileUri,
  durationSeconds,
  childId,
  getR2PresignedUrl,
  confirmR2Upload,
  limits = DEFAULT_MEDIA_LIMITS,
}: {
  fileUri: string;
  durationSeconds: number;
  childId?: string;
  getR2PresignedUrl: (req: R2PresignedUrlRequest) => Promise<any>;
  confirmR2Upload: (req: { fileKey: string }) => Promise<any>;
  limits?: MediaLimitsConfig;
}): Promise<ConfirmR2UploadResponse> {
  validateAudioLimit(durationSeconds, undefined, limits);

  let sizeBytes: number | undefined;
  try {
    const fileInfo = await FileSystem.getInfoAsync(fileUri);
    if (fileInfo.exists && typeof fileInfo.size === "number") {
      sizeBytes = fileInfo.size;
    }
  } catch {
    // Fallback
  }
  if (!sizeBytes) {
    try {
      const fileResponse = await fetch(fileUri);
      const blob = await fileResponse.blob();
      sizeBytes = blob.size;
    } catch {
      sizeBytes = 256 * 1024;
    }
  }

  validateAudioLimit(durationSeconds, sizeBytes, limits);

  const filename = `voice_${Date.now()}.m4a`;
  const mimeType = "audio/m4a";

  const presignResult = await getR2PresignedUrl({
    filename,
    mimeType,
    sizeBytes,
    category: "audio",
    durationSeconds: Math.round(durationSeconds),
    childId,
  });

  const presignedData: R2PresignedUrlResponse = presignResult.data || presignResult;

  await uploadBinaryToR2({
    fileUri,
    presignedData,
    mimeType,
  });

  const confirmResult = await confirmR2Upload({
    fileKey: presignedData.fileKey,
  });

  return confirmResult.data || confirmResult;
}

/**
 * Stream video directly to Cloudflare R2 with pre-flight duration and size validation.
 */
export async function uploadVideoToR2({
  fileUri,
  durationSeconds,
  sizeBytes,
  fileName,
  mimeType = "video/mp4",
  childId,
  getR2PresignedUrl,
  confirmR2Upload,
  limits = DEFAULT_MEDIA_LIMITS,
}: {
  fileUri: string;
  durationSeconds: number;
  sizeBytes?: number;
  fileName?: string;
  mimeType?: string;
  childId?: string;
  getR2PresignedUrl: (req: R2PresignedUrlRequest) => Promise<any>;
  confirmR2Upload: (req: { fileKey: string }) => Promise<any>;
  limits?: MediaLimitsConfig;
}): Promise<ConfirmR2UploadResponse> {
  validateVideoLimit(durationSeconds, sizeBytes, limits);

  let finalSize = sizeBytes;
  if (!finalSize) {
    try {
      const fileInfo = await FileSystem.getInfoAsync(fileUri);
      if (fileInfo.exists && typeof fileInfo.size === "number") {
        finalSize = fileInfo.size;
      }
    } catch {
      // Fallback
    }
  }
  if (!finalSize) {
    try {
      const fileResponse = await fetch(fileUri);
      const blob = await fileResponse.blob();
      finalSize = blob.size;
    } catch {
      finalSize = 1024 * 1024; // Safe default estimate
    }
  }

  validateVideoLimit(durationSeconds, finalSize, limits);

  const resolvedName = fileName || `video_${Date.now()}.mp4`;

  const presignResult = await getR2PresignedUrl({
    filename: resolvedName,
    mimeType,
    sizeBytes: finalSize,
    category: "videos",
    durationSeconds: Math.round(durationSeconds),
    childId,
  });

  const presignedData: R2PresignedUrlResponse = presignResult.data || presignResult;

  await uploadBinaryToR2({
    fileUri,
    presignedData,
    mimeType,
  });

  const confirmResult = await confirmR2Upload({
    fileKey: presignedData.fileKey,
  });

  return confirmResult.data || confirmResult;
}

/**
 * Stream photo directly to Cloudflare R2 with pre-flight size validation.
 */
export async function uploadPhotoToR2({
  fileUri,
  sizeBytes,
  fileName,
  mimeType = "image/jpeg",
  childId,
  getR2PresignedUrl,
  confirmR2Upload,
  limits = DEFAULT_MEDIA_LIMITS,
}: {
  fileUri: string;
  sizeBytes?: number;
  fileName?: string;
  mimeType?: string;
  childId?: string;
  getR2PresignedUrl: (req: R2PresignedUrlRequest) => Promise<any>;
  confirmR2Upload: (req: { fileKey: string }) => Promise<any>;
  limits?: MediaLimitsConfig;
}): Promise<ConfirmR2UploadResponse> {
  const ext = mimeType.includes("png")
    ? "png"
    : mimeType.includes("webp")
    ? "webp"
    : mimeType.includes("heic")
    ? "heic"
    : "jpg";

  const { localUri, cleanup } = await ensureLocalFileUri(fileUri, ext);

  try {
    let finalSize = sizeBytes;
    if (!finalSize) {
      try {
        const fileInfo = await FileSystem.getInfoAsync(localUri);
        if (fileInfo.exists && typeof fileInfo.size === "number") {
          finalSize = fileInfo.size;
        }
      } catch {
        // Fallback
      }
    }
    if (!finalSize) {
      try {
        const fileResponse = await fetch(localUri);
        const blob = await fileResponse.blob();
        finalSize = blob.size;
      } catch {
        finalSize = 1024 * 1024; // Safe default estimate
      }
    }

    validatePhotoLimit(finalSize, limits);

    const resolvedName = fileName || `photo_${Date.now()}.${ext}`;

    const presignResult = await getR2PresignedUrl({
      filename: resolvedName,
      mimeType,
      sizeBytes: finalSize,
      category: "photos",
      childId,
    });

    const presignedData: R2PresignedUrlResponse = presignResult.data || presignResult;

    await uploadBinaryToR2({
      fileUri: localUri,
      presignedData,
      mimeType,
    });

    const confirmResult = await confirmR2Upload({
      fileKey: presignedData.fileKey,
    });

    return confirmResult.data || confirmResult;
  } finally {
    await cleanup();
  }
}

