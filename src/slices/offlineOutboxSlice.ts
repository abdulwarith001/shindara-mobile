import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { MomentKind } from "../data/types";

export type OfflineUploadStatus = "pending" | "syncing" | "failed";

export interface PendingOfflineChapter {
  tempId: string;
  title: string;
  locationName?: string;
  occurredAt: string;
}

export interface OfflineOutboxItem {
  id: string;
  childId: string;
  childName: string;
  memoryId?: string;
  pendingChapter?: PendingOfflineChapter;
  chapterTitle: string;
  kind: MomentKind;
  caption?: string;
  verbatimQuote?: string;
  quoteContext?: string;
  textBody?: string;
  audioDurationSeconds?: number;
  waveformPeaks?: number[];
  localMediaUri?: string;
  mediaSizeBytes?: number;
  mediaMimeType?: string;
  mediaFileName?: string;
  mediaWidth?: number;
  mediaHeight?: number;
  occurredAt: string;
  createdAt: string;
  status: OfflineUploadStatus;
  stageLabel?: string;
  errorMessage?: string;
  retryCount: number;
}

interface OfflineOutboxState {
  items: OfflineOutboxItem[];
  resolvedChapterIds: Record<string, string>;
  isHydrated: boolean;
  isSyncing: boolean;
  isOnline: boolean;
  isModalOpen: boolean;
}

const initialState: OfflineOutboxState = {
  items: [],
  resolvedChapterIds: {},
  isHydrated: false,
  isSyncing: false,
  isOnline: true,
  isModalOpen: false,
};

const offlineOutboxSlice = createSlice({
  name: "offlineOutbox",
  initialState,
  reducers: {
    hydrateOutbox: (state, action: PayloadAction<OfflineOutboxItem[]>) => {
      // Reset any items stuck in "syncing" from a previous app session back to "pending"
      state.items = action.payload.map((item) =>
        item.status === "syncing"
          ? {
              ...item,
              status: "pending",
              stageLabel: "Waiting for connection",
            }
          : item
      );
      state.isHydrated = true;
    },
    enqueueOutboxItems: (state, action: PayloadAction<OfflineOutboxItem[]>) => {
      state.items.push(...action.payload);
    },
    updateOutboxItem: (
      state,
      action: PayloadAction<{
        id: string;
        changes: Partial<OfflineOutboxItem>;
      }>
    ) => {
      const idx = state.items.findIndex((i) => i.id === action.payload.id);
      if (idx !== -1) {
        state.items[idx] = {
          ...state.items[idx],
          ...action.payload.changes,
        };
      }
    },
    resolvePendingChapterId: (
      state,
      action: PayloadAction<{ tempId: string; realMemoryId: string }>
    ) => {
      state.resolvedChapterIds[action.payload.tempId] =
        action.payload.realMemoryId;
      for (const item of state.items) {
        if (item.pendingChapter?.tempId === action.payload.tempId) {
          item.memoryId = action.payload.realMemoryId;
        }
      }
    },
    removeOutboxItem: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter((i) => i.id !== action.payload);
    },
    retryFailedOutboxItems: (state) => {
      for (const item of state.items) {
        if (item.status === "failed") {
          item.status = "pending";
          item.errorMessage = undefined;
          item.stageLabel = "Queued for retry";
        }
      }
    },
    setOutboxSyncing: (state, action: PayloadAction<boolean>) => {
      state.isSyncing = action.payload;
    },
    setNetworkOnline: (state, action: PayloadAction<boolean>) => {
      state.isOnline = action.payload;
    },
    setOutboxModalOpen: (state, action: PayloadAction<boolean>) => {
      state.isModalOpen = action.payload;
    },
  },
});

export const {
  hydrateOutbox,
  enqueueOutboxItems,
  updateOutboxItem,
  resolvePendingChapterId,
  removeOutboxItem,
  retryFailedOutboxItems,
  setOutboxSyncing,
  setNetworkOnline,
  setOutboxModalOpen,
} = offlineOutboxSlice.actions;

export default offlineOutboxSlice.reducer;

