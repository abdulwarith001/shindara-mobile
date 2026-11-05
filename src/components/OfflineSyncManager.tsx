import React, { useCallback, useEffect, useRef } from "react";
import { AppState, AppStateStatus } from "react-native";
import { useDispatch, useSelector } from "react-redux";
import { RootState, store } from "../store/store";
import { apiSlice, BASE_URL } from "../slices/apiSlice";
import {
  hydrateOutbox,
  removeOutboxItem,
  resolvePendingChapterId,
  setNetworkOnline,
  setOutboxSyncing,
  updateOutboxItem,
} from "../slices/offlineOutboxSlice";
import {
  deletePersistedOfflineMediaFile,
  loadOutboxFromDisk,
  saveOutboxToDisk,
} from "../services/OfflineOutbox";
import {
  DEFAULT_MEDIA_LIMITS,
  uploadAudioToR2,
  uploadPhotoToR2,
  uploadVideoToR2,
} from "../services/MediaUploader";
import {
  useConfirmR2UploadMutation,
  useGetMediaConfigQuery,
  useGetR2PresignedUrlMutation,
} from "../slices/mediaApiSlice";
import {
  useCreateMemoryMutation,
  useCreateMomentMutation,
} from "../slices/memoryApiSlice";
import { PendingUploadsModal } from "./PendingUploadsModal";
import { triggerHaptic } from "./ui";

async function checkBackendReachable(): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(`${BASE_URL}/media/config`, {
      method: "GET",
      signal: controller.signal,
    });
    clearTimeout(timeout);
    return res.status >= 200 && res.status < 500;
  } catch {
    clearTimeout(timeout);
    return false;
  }
}

export function OfflineSyncManager() {
  const dispatch = useDispatch();
  const isAuthenticated = useSelector(
    (state: RootState) => state.globalAuth.isAuthenticated
  );
  const { items, isHydrated, isOnline } = useSelector(
    (state: RootState) => state.offlineOutbox
  );

  const [createMemory] = useCreateMemoryMutation();
  const [createMoment] = useCreateMomentMutation();
  const [getR2PresignedUrl] = useGetR2PresignedUrlMutation();
  const [confirmR2Upload] = useConfirmR2UploadMutation();
  const { data: mediaConfig } = useGetMediaConfigQuery(undefined, {
    skip: !isAuthenticated,
  });
  const limits = mediaConfig?.limits || DEFAULT_MEDIA_LIMITS;

  const isRunningSyncRef = useRef(false);

  // 1. Hydrate Outbox from disk on startup
  useEffect(() => {
    let mounted = true;
    loadOutboxFromDisk().then((loaded) => {
      if (mounted) {
        dispatch(hydrateOutbox(loaded));
      }
    });
    return () => {
      mounted = false;
    };
  }, [dispatch]);

  // 2. Persist Outbox to disk whenever items change
  useEffect(() => {
    if (!isHydrated) return;
    saveOutboxToDisk(items);
  }, [items, isHydrated]);

  // 3. Core Queue Processor
  const processOutboxQueue = useCallback(async () => {
    if (isRunningSyncRef.current || !isAuthenticated) return;

    const wasOnline = store.getState().offlineOutbox.isOnline;
    const currentItems = store.getState().offlineOutbox.items;
    const pendingItems = currentItems.filter((i) => i.status === "pending");

    const reachable = await checkBackendReachable();
    dispatch(setNetworkOnline(reachable));

    // When reconnecting after being offline, refresh all mounted read queries in the background
    if (!wasOnline && reachable) {
      dispatch(
        apiSlice.util.invalidateTags([
          "User",
          "Child",
          "Memory",
          "Milestone",
          "Capsule",
          "Invite",
        ])
      );
    }

    if (!reachable || pendingItems.length === 0) {
      return;
    }

    isRunningSyncRef.current = true;
    dispatch(setOutboxSyncing(true));

    // Cache of tempChapterId -> realMemoryId during this sync pass
    const resolvedChaptersMap = new Map<string, string>();
    let syncedCount = 0;

    try {
      for (const initialItem of pendingItems) {
        // Re-fetch freshest item state in case user removed it or chapter ID was resolved
        const freshItem = store
          .getState()
          .offlineOutbox.items.find((i) => i.id === initialItem.id);
        if (!freshItem || freshItem.status !== "pending") continue;

        try {
          dispatch(
            updateOutboxItem({
              id: freshItem.id,
              changes: {
                status: "syncing",
                stageLabel: "Preparing upload...",
                errorMessage: undefined,
              },
            })
          );

          // Step A: Resolve or create target Chapter if needed (backend deduplicates date chapters)
          let targetMemoryId = freshItem.memoryId;
          if (!targetMemoryId && freshItem.pendingChapter) {
            const tempId = freshItem.pendingChapter.tempId;
            if (resolvedChaptersMap.has(tempId)) {
              targetMemoryId = resolvedChaptersMap.get(tempId);
            } else {
              dispatch(
                updateOutboxItem({
                  id: freshItem.id,
                  changes: {
                    stageLabel: `Preparing chapter “${freshItem.pendingChapter.title}”...`,
                  },
                })
              );

              const createdMemory = await createMemory({
                childId: freshItem.childId,
                title: freshItem.pendingChapter.title,
                locationName: freshItem.pendingChapter.locationName,
                occurredAt: freshItem.pendingChapter.occurredAt,
              }).unwrap();

              targetMemoryId = createdMemory._id;
              resolvedChaptersMap.set(tempId, targetMemoryId);
              dispatch(
                resolvePendingChapterId({
                  tempId,
                  realMemoryId: targetMemoryId,
                })
              );
            }
          }

          if (!targetMemoryId) {
            throw new Error("Target chapter could not be resolved.");
          }

          // Step B: Upload media to R2 if needed
          let mediaKey: string | undefined;
          let mediaUrl: string | undefined;
          let mediaSizeBytes = freshItem.mediaSizeBytes;
          let mediaMimeType = freshItem.mediaMimeType;

          if (freshItem.localMediaUri) {
            if (freshItem.kind === "audio") {
              dispatch(
                updateOutboxItem({
                  id: freshItem.id,
                  changes: { stageLabel: "Uploading voice note..." },
                })
              );
              const uploaded = await uploadAudioToR2({
                fileUri: freshItem.localMediaUri,
                durationSeconds: freshItem.audioDurationSeconds || 1,
                childId: freshItem.childId,
                limits,
                getR2PresignedUrl: (req) => getR2PresignedUrl(req).unwrap(),
                confirmR2Upload: (req) => confirmR2Upload(req).unwrap(),
              });
              mediaKey = uploaded.fileKey;
              mediaUrl = uploaded.publicUrl;
              mediaSizeBytes = uploaded.sizeBytes;
              mediaMimeType = uploaded.mimeType;
            } else if (freshItem.kind === "image") {
              dispatch(
                updateOutboxItem({
                  id: freshItem.id,
                  changes: { stageLabel: "Uploading photo..." },
                })
              );
              const uploaded = await uploadPhotoToR2({
                fileUri: freshItem.localMediaUri,
                sizeBytes: freshItem.mediaSizeBytes,
                mimeType: freshItem.mediaMimeType,
                fileName: freshItem.mediaFileName,
                childId: freshItem.childId,
                limits,
                getR2PresignedUrl: (req) => getR2PresignedUrl(req).unwrap(),
                confirmR2Upload: (req) => confirmR2Upload(req).unwrap(),
              });
              mediaKey = uploaded.fileKey;
              mediaUrl = uploaded.publicUrl;
              mediaSizeBytes = uploaded.sizeBytes;
              mediaMimeType = uploaded.mimeType;
            } else if (freshItem.kind === "video") {
              dispatch(
                updateOutboxItem({
                  id: freshItem.id,
                  changes: { stageLabel: "Uploading video..." },
                })
              );
              const uploaded = await uploadVideoToR2({
                fileUri: freshItem.localMediaUri,
                durationSeconds: freshItem.audioDurationSeconds || 1,
                sizeBytes: freshItem.mediaSizeBytes,
                childId: freshItem.childId,
                limits,
                getR2PresignedUrl: (req) => getR2PresignedUrl(req).unwrap(),
                confirmR2Upload: (req) => confirmR2Upload(req).unwrap(),
              });
              mediaKey = uploaded.fileKey;
              mediaUrl = uploaded.publicUrl;
              mediaSizeBytes = uploaded.sizeBytes;
              mediaMimeType = uploaded.mimeType;
            }
          }

          // Step C: Save Moment to Chapter
          dispatch(
            updateOutboxItem({
              id: freshItem.id,
              changes: { stageLabel: "Saving moment to chapter..." },
            })
          );

          await createMoment({
            memoryId: targetMemoryId,
            kind: freshItem.kind,
            caption: freshItem.caption,
            verbatimQuote: freshItem.verbatimQuote,
            quoteContext: freshItem.quoteContext,
            textBody: freshItem.textBody,
            audioDurationSeconds: freshItem.audioDurationSeconds,
            waveformPeaks: freshItem.waveformPeaks,
            mediaKey,
            mediaUrl,
            mediaSizeBytes,
            mediaMimeType,
            mediaWidth: freshItem.mediaWidth,
            mediaHeight: freshItem.mediaHeight,
            occurredAt: freshItem.occurredAt,
          }).unwrap();

          // Step D: Cleanup local media file and remove from outbox
          await deletePersistedOfflineMediaFile(freshItem.localMediaUri);
          dispatch(removeOutboxItem(freshItem.id));
          syncedCount++;
        } catch (err: any) {
          const message =
            err?.data?.message ||
            err?.message ||
            "Network unavailable — will retry automatically";
          const isNetworkErr =
            message.toLowerCase().includes("network") ||
            message.toLowerCase().includes("fetch") ||
            message.toLowerCase().includes("abort") ||
            err?.status === "FETCH_ERROR";

          if (isNetworkErr) {
            dispatch(setNetworkOnline(false));
            dispatch(
              updateOutboxItem({
                id: freshItem.id,
                changes: {
                  status: "pending",
                  stageLabel: "Waiting for connection",
                  errorMessage: undefined,
                },
              })
            );
            // Stop processing remaining items until network returns
            break;
          } else {
            dispatch(
              updateOutboxItem({
                id: freshItem.id,
                changes: {
                  status: "failed",
                  stageLabel: "Upload paused",
                  errorMessage: message,
                  retryCount: (freshItem.retryCount || 0) + 1,
                },
              })
            );
          }
        }
      }

      if (syncedCount > 0) {
        triggerHaptic("success");
      }
    } finally {
      isRunningSyncRef.current = false;
      dispatch(setOutboxSyncing(false));
    }
  }, [
    isAuthenticated,
    dispatch,
    createMemory,
    createMoment,
    getR2PresignedUrl,
    confirmR2Upload,
    limits,
  ]);

  // 4. Trigger sync whenever new pending items arrive
  const pendingCount = items.filter((i) => i.status === "pending").length;
  useEffect(() => {
    if (isHydrated && pendingCount > 0 && isAuthenticated) {
      processOutboxQueue();
    }
  }, [isHydrated, pendingCount, isAuthenticated, processOutboxQueue]);

  // 5. Poll reachability every 6s when there are pending items or when marked offline
  useEffect(() => {
    if (!isHydrated || !isAuthenticated) return;
    if (pendingCount === 0 && isOnline) return;

    const interval = setInterval(() => {
      processOutboxQueue();
    }, 6000);

    return () => clearInterval(interval);
  }, [isHydrated, isAuthenticated, pendingCount, isOnline, processOutboxQueue]);

  // 6. Trigger sync when app returns to foreground
  useEffect(() => {
    const sub = AppState.addEventListener(
      "change",
      (nextState: AppStateStatus) => {
        if (nextState === "active") {
          processOutboxQueue();
        }
      }
    );
    return () => sub.remove();
  }, [processOutboxQueue]);

  return <PendingUploadsModal onTriggerSyncNow={processOutboxQueue} />;
}

