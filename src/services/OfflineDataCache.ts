import * as FileSystem from "expo-file-system/legacy";
import { ChildProfile, FamilyMember } from "../data/types";

const CACHE_FILE_URI = `${FileSystem.documentDirectory || ""}shindara-offline-read-cache.json`;
const MAX_CACHE_ENTRIES = 250;

interface CachedEntry {
  data: any;
  updatedAt: number;
}

interface SessionSnapshot {
  user: FamilyMember | null;
  activeChild: ChildProfile | null;
  updatedAt: number;
}

interface PersistedCacheStore {
  entries: Record<string, CachedEntry>;
  session: SessionSnapshot | null;
}

class OfflineDataCacheService {
  private store: PersistedCacheStore = {
    entries: {},
    session: null,
  };
  private isHydrated = false;
  private hydrationPromise: Promise<void> | null = null;
  private saveTimeout: ReturnType<typeof setTimeout> | null = null;

  async hydrate(): Promise<void> {
    if (this.isHydrated) return;
    if (this.hydrationPromise) return this.hydrationPromise;

    this.hydrationPromise = (async () => {
      try {
        if (!FileSystem.documentDirectory) {
          this.isHydrated = true;
          return;
        }
        const info = await FileSystem.getInfoAsync(CACHE_FILE_URI);
        if (info.exists) {
          const raw = await FileSystem.readAsStringAsync(CACHE_FILE_URI);
          const parsed = JSON.parse(raw) as Partial<PersistedCacheStore>;
          if (parsed && typeof parsed === "object") {
            this.store = {
              entries:
                parsed.entries && typeof parsed.entries === "object"
                  ? parsed.entries
                  : {},
              session: parsed.session || null,
            };
          }
        }
      } catch {
        // Start with clean in-memory store if disk file was corrupted
      } finally {
        this.isHydrated = true;
      }
    })();

    return this.hydrationPromise;
  }

  private schedulePersist(): void {
    if (this.saveTimeout) {
      clearTimeout(this.saveTimeout);
    }
    this.saveTimeout = setTimeout(() => {
      void this.flushToDisk();
    }, 350);
  }

  async flushToDisk(): Promise<void> {
    try {
      if (!FileSystem.documentDirectory) return;

      // Prune oldest entries if over capacity
      const keys = Object.keys(this.store.entries);
      if (keys.length > MAX_CACHE_ENTRIES) {
        const sorted = keys.sort(
          (a, b) =>
            (this.store.entries[b]?.updatedAt || 0) -
            (this.store.entries[a]?.updatedAt || 0)
        );
        const nextEntries: Record<string, CachedEntry> = {};
        for (const k of sorted.slice(0, MAX_CACHE_ENTRIES)) {
          nextEntries[k] = this.store.entries[k];
        }
        this.store.entries = nextEntries;
      }

      await FileSystem.writeAsStringAsync(
        CACHE_FILE_URI,
        JSON.stringify(this.store)
      );
    } catch {
      // Ignore write failures
    }
  }

  normalizeKey(args: any): string | null {
    if (typeof args === "string") {
      return args.trim();
    }
    if (args && typeof args === "object" && typeof args.url === "string") {
      const method = (args.method || "GET").toUpperCase();
      if (method !== "GET") return null;
      return args.url.trim();
    }
    return null;
  }

  async setApiEntry(key: string, data: any): Promise<void> {
    await this.hydrate();
    const now = Date.now();
    this.store.entries[key] = {
      data,
      updatedAt: now,
    };

    // Proactively index individual chapters from timeline feed responses
    // so tapping any chapter on the timeline works offline even if never opened individually before
    try {
      const items = data?.data?.items;
      if (key.startsWith("/memory?") && Array.isArray(items)) {
        for (const node of items) {
          if (node && typeof node._id === "string") {
            this.store.entries[`/memory/${node._id}`] = {
              data: { status: "success", data: node },
              updatedAt: now,
            };
          }
        }
      }

      // Proactively index individual child keepsakes from /child list response
      const children = data?.data?.children;
      if (key === "/child" && Array.isArray(children)) {
        for (const child of children) {
          if (child && typeof child._id === "string") {
            this.store.entries[`/child/${child._id}`] = {
              data: { status: "success", data: { child } },
              updatedAt: now,
            };
          }
        }
      }
    } catch {
      // Ignore indexing errors
    }

    this.schedulePersist();
  }

  async getApiEntry(key: string): Promise<any | undefined> {
    await this.hydrate();
    const exact = this.store.entries[key]?.data;
    if (exact !== undefined) {
      return exact;
    }

    // Fallback for /memory?childId=... variations (e.g., Capture screen requesting limit=50
    // when Home screen cached page=1&limit=15, or offline search filtering)
    if (key.startsWith("/memory?")) {
      try {
        const queryStr = key.slice("/memory?".length);
        const params = new URLSearchParams(queryStr);
        const childId = params.get("childId");
        const page = Number(params.get("page") || "1");
        const search = (params.get("search") || "").trim().toLowerCase();

        if (childId && page === 1) {
          // Collect all cached MemoryNodes for this childId across any cached /memory? or /memory/:id entries
          const byId = new Map<string, any>();
          for (const [entryKey, entryVal] of Object.entries(this.store.entries)) {
            if (entryKey.startsWith("/memory?")) {
              const items = entryVal?.data?.data?.items;
              if (Array.isArray(items)) {
                for (const item of items) {
                  if (item?._id && item?.childId === childId) {
                    byId.set(item._id, item);
                  }
                }
              }
            } else if (entryKey.startsWith("/memory/")) {
              const node = entryVal?.data?.data;
              if (node?._id && node?.childId === childId) {
                byId.set(node._id, node);
              }
            }
          }

          if (byId.size > 0) {
            let mergedItems = Array.from(byId.values()).sort(
              (a, b) =>
                new Date(b.occurredAt || b.createdAt || 0).getTime() -
                new Date(a.occurredAt || a.createdAt || 0).getTime()
            );

            if (search) {
              mergedItems = mergedItems.filter((node) => {
                const inTitle = node.title?.toLowerCase().includes(search);
                const inDesc = node.description?.toLowerCase().includes(search);
                const inLoc = node.locationName?.toLowerCase().includes(search);
                const inMoments = Array.isArray(node.moments)
                  ? node.moments.some(
                      (m: any) =>
                        m.caption?.toLowerCase().includes(search) ||
                        m.verbatimQuote?.toLowerCase().includes(search) ||
                        m.textBody?.toLowerCase().includes(search)
                    )
                  : false;
                return inTitle || inDesc || inLoc || inMoments;
              });
            }

            return {
              status: "success",
              data: {
                items: mergedItems,
                total: mergedItems.length,
                page: 1,
                limit: mergedItems.length,
                hasMore: false,
              },
            };
          }
        }
      } catch {
        // Ignore fallback parsing errors
      }
    }

    return undefined;
  }

  async saveSessionSnapshot(
    user: FamilyMember | null,
    activeChild: ChildProfile | null
  ): Promise<void> {
    await this.hydrate();
    this.store.session = {
      user: user ?? this.store.session?.user ?? null,
      activeChild: activeChild ?? this.store.session?.activeChild ?? null,
      updatedAt: Date.now(),
    };
    this.schedulePersist();
  }

  async getSessionSnapshot(): Promise<SessionSnapshot | null> {
    await this.hydrate();
    return this.store.session;
  }

  async clearAll(): Promise<void> {
    this.store = {
      entries: {},
      session: null,
    };
    if (this.saveTimeout) {
      clearTimeout(this.saveTimeout);
      this.saveTimeout = null;
    }
    try {
      if (!FileSystem.documentDirectory) return;
      const info = await FileSystem.getInfoAsync(CACHE_FILE_URI);
      if (info.exists) {
        await FileSystem.deleteAsync(CACHE_FILE_URI, { idempotent: true });
      }
    } catch {
      // Ignore delete errors
    }
  }
}

export const OfflineDataCache = new OfflineDataCacheService();
