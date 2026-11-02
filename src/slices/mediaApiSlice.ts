import { apiSlice } from "./apiSlice";

export type MediaCategory = "photos" | "videos" | "audio" | "documents";

export interface R2PresignedUrlRequest {
  filename: string;
  mimeType: string;
  sizeBytes: number;
  category: MediaCategory;
  durationSeconds?: number;
  childId?: string;
}

export interface MediaLimitsConfig {
  audioMaxDurationSeconds: number;
  audioMaxSizeBytes: number;
  videoMaxDurationSeconds: number;
  videoMaxSizeBytes: number;
  photoMaxSizeBytes: number;
}

export interface MediaConfigResponse {
  limits: MediaLimitsConfig;
  allowedMimeTypes: Record<string, string[]>;
}

export interface R2PresignedUrlResponse {
  uploadUrl: string;
  fileKey: string;
  publicUrl: string;
  expiresIn: number;
  headers: Record<string, string>;
}

export interface ConfirmR2UploadResponse {
  fileKey: string;
  publicUrl: string;
  sizeBytes: number;
  mimeType: string;
  metadata?: Record<string, string>;
}

export interface CloudinarySignatureRequest {
  folder?: string;
  publicId?: string;
  tags?: string[];
}

export interface CloudinarySignatureResponse {
  signature: string;
  timestamp: number;
  apiKey: string;
  cloudName: string;
  folder: string;
  uploadUrl: string;
}

export const mediaApiSlice = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getCloudinarySignature: builder.mutation<
      CloudinarySignatureResponse,
      CloudinarySignatureRequest
    >({
      query: (body) => ({
        url: "/media/cloudinary/sign",
        method: "POST",
        body,
      }),
      transformResponse: (res: { data: CloudinarySignatureResponse }) => res.data,
    }),

    getR2PresignedUrl: builder.mutation<
      R2PresignedUrlResponse,
      R2PresignedUrlRequest
    >({
      query: (body) => ({
        url: "/media/r2/presign",
        method: "POST",
        body,
      }),
      transformResponse: (res: { data: R2PresignedUrlResponse }) => res.data,
    }),

    confirmR2Upload: builder.mutation<
      ConfirmR2UploadResponse,
      { fileKey: string }
    >({
      query: (body) => ({
        url: "/media/r2/confirm",
        method: "POST",
        body,
      }),
      transformResponse: (res: { data: ConfirmR2UploadResponse }) => res.data,
    }),

    getMediaConfig: builder.query<MediaConfigResponse, void>({
      query: () => ({
        url: "/media/config",
        method: "GET",
      }),
      transformResponse: (res: { data: MediaConfigResponse }) => res.data,
    }),

    deleteMedia: builder.mutation<{ success: boolean }, { fileKey: string }>({
      query: (body) => ({
        url: "/media",
        method: "DELETE",
        body,
      }),
      transformResponse: (res: { data: { success: boolean } }) => res.data,
    }),
  }),
});

export const {
  useGetCloudinarySignatureMutation,
  useGetR2PresignedUrlMutation,
  useConfirmR2UploadMutation,
  useGetMediaConfigQuery,
  useDeleteMediaMutation,
} = mediaApiSlice;

