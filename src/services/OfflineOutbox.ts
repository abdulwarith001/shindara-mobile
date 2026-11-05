import * as FileSystem from "expo-file-system/legacy";
import { OfflineOutboxItem } from "../slices/offlineOutboxSlice";

const OUTBOX_FILE_URI = `${FileSystem.documentDirectory}shindara-offline-outbox.json`;
const OFFLINE_MEDIA_DIR = `${FileSystem.documentDirectory}shindara-offline-media/`;

async function ensureOfflineMediaDir(): Promise<void> {
  if (!FileSystem.documentDirectory) return;
  try {
    const dirInfo = await FileSystem.getInfoAsync(OFFLINE_MEDIA_DIR);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(OFFLINE_MEDIA_DIR, {
        intermediates: true,
      });
    }
  } catch {
    // Directory already exists or non-fatal
  }
}

/**
 * Copies a temporary picker/recorder file into the app's permanent documentDirectory
 * so iOS/Android never purges it while waiting for network connectivity.
 */
export async function persistOfflineMediaFile(
  sourceUri?: string | null,
  itemId?: string,
  fallbackExtension = "bin"
): Promise<string | undefined> {
  if (!sourceUri) return undefined;
  if (!FileSystem.documentDirectory) return sourceUri;

  // If already in our offline media directory or a remote URL, return as-is
  if (
    sourceUri.startsWith(OFFLINE_MEDIA_DIR) ||
    sourceUri.startsWith("http://") ||
    sourceUri.startsWith("https://")
  ) {
    return sourceUri;
  }

  try {
    await ensureOfflineMediaDir();
    const cleanUri = sourceUri.split("?")[0];
    const extMatch = cleanUri.match(/\.([a-zA-Z0-9]{2,5})$/);
    const ext = extMatch ? extMatch[1] : fallbackExtension;
    const uniqueName = `${itemId || Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 8)}.${ext}`;
    const destUri = `${OFFLINE_MEDIA_DIR}${uniqueName}`;

    await FileSystem.copyAsync({
      from: sourceUri,
      to: destUri,
    });

    return destUri;
  } catch {
    // Fallback to original URI if copy fails
    return sourceUri;
  }
}

/**
 * Removes a persisted local media file once it has been uploaded to R2 or deleted by user.
 */
export async function deletePersistedOfflineMediaFile(
  localUri?: string | null
): Promise<void> {
  if (!localUri || !FileSystem.documentDirectory) return;
  if (!localUri.startsWith(OFFLINE_MEDIA_DIR)) return;
  try {
    const info = await FileSystem.getInfoAsync(localUri);
    if (info.exists) {
      await FileSystem.deleteAsync(localUri, { idempotent: true });
    }
  } catch {
    // Ignore cleanup errors
  }
}

/**
 * Loads the persisted offline outbox queue from disk on app launch.
 */
export async function loadOutboxFromDisk(): Promise<OfflineOutboxItem[]> {
  if (!FileSystem.documentDirectory) return [];
  try {
    const info = await FileSystem.getInfoAsync(OUTBOX_FILE_URI);
    if (!info.exists) return [];
    const raw = await FileSystem.readAsStringAsync(OUTBOX_FILE_URI);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Saves the current offline outbox queue to disk.
 */
export async function saveOutboxToDisk(
  items: OfflineOutboxItem[]
): Promise<void> {
  if (!FileSystem.documentDirectory) return;
  try {
    await FileSystem.writeAsStringAsync(
      OUTBOX_FILE_URI,
      JSON.stringify(items)
    );
  } catch {
    // Non-fatal disk write error
  }
}

