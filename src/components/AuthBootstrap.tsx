import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { TokenManager } from "../services/TokenManager";
import { OfflineDataCache } from "../services/OfflineDataCache";
import { HapticsManager } from "../services/HapticsManager";
import { NotificationManager } from "../services/NotificationManager";
import { useLazyGetCurrentUserQuery } from "../slices/authApiSlice";
import { childApiSlice } from "../slices/childApiSlice";
import { memoryApiSlice } from "../slices/memoryApiSlice";
import {
  resetGlobalAuth,
  setActiveChild,
  setAuthBootstrapped,
  setAuthenticatedUser,
} from "../slices/globalAuthSlice";
import { RootState } from "../store/store";

export function AuthBootstrap() {
  const dispatch = useDispatch();
  const isAuthenticated = useSelector(
    (state: RootState) => state.globalAuth.isAuthenticated
  );
  const user = useSelector((state: RootState) => state.globalAuth.user);
  const activeChild = useSelector(
    (state: RootState) => state.globalAuth.activeChild
  );
  const [triggerGetCurrentUser] = useLazyGetCurrentUserQuery();

  // Keep the latest authenticated user & active keepsake persisted on disk for offline cold-starts
  useEffect(() => {
    if (isAuthenticated && user) {
      void OfflineDataCache.saveSessionSnapshot(user, activeChild);
    }
  }, [isAuthenticated, user, activeChild]);

  useEffect(() => {
    let isMounted = true;
    void HapticsManager.init();

    async function bootstrapSession() {
      let restoredFromOfflineSnapshot = false;
      try {
        await OfflineDataCache.hydrate();
        const tokens = await TokenManager.getTokens();
        if (!tokens?.accessToken) {
          if (isAuthenticated) {
            dispatch(resetGlobalAuth());
          }
          return;
        }

        // 1. Pre-hydrate from persistent offline snapshot immediately so cold starts
        // work offline or on slow connections without blocking the splash screen
        const cachedSession = await OfflineDataCache.getSessionSnapshot();
        if (cachedSession?.user && isMounted) {
          restoredFromOfflineSnapshot = true;
          dispatch(
            setAuthenticatedUser({
              user: cachedSession.user,
              activeChild: cachedSession.activeChild ?? undefined,
            })
          );
          dispatch(setAuthBootstrapped(true));
        }

        // 2. Fetch current user with valid token (or fallback to OfflineDataCache via apiSlice)
        const userResult = await triggerGetCurrentUser().unwrap();
        if (!isMounted) return;

        if (userResult?.user) {
          dispatch(setAuthenticatedUser({ user: userResult.user }));

          // Also fetch user's children to restore active child state
          const childrenResult = await (dispatch as any)(
            childApiSlice.endpoints.getChildren.initiate(undefined, {
              forceRefetch: true,
            })
          ).unwrap();

          if (!isMounted) return;

          if (Array.isArray(childrenResult) && childrenResult.length > 0) {
            const preferredId =
              activeChild?._id || cachedSession?.activeChild?._id;
            const matchedChild = preferredId
              ? childrenResult.find((c) => c._id === preferredId)
              : undefined;
            const resolvedChild = matchedChild || childrenResult[0];

            dispatch(setActiveChild(resolvedChild));
            void OfflineDataCache.saveSessionSnapshot(
              userResult.user,
              resolvedChild
            );
            void NotificationManager.scheduleDailyNudge(
              resolvedChild?.firstName
            );

            // Proactively warm Page 1 of chapters for every keepsake so offline browsing works across all keepsakes
            for (const c of childrenResult) {
              if (c?._id) {
                void (dispatch as any)(
                  memoryApiSlice.endpoints.getMemories.initiate(
                    { childId: c._id, page: 1, limit: 10 },
                    { forceRefetch: false }
                  )
                );
              }
            }
          }
        }
      } catch (err: any) {
        // Only wipe credentials if the server explicitly rejected the token (401)
        const isExplicitAuthRejection =
          err?.status === 401 || err?.originalStatus === 401;
        if (isExplicitAuthRejection || !restoredFromOfflineSnapshot) {
          if (isExplicitAuthRejection) {
            await TokenManager.clearAll();
          }
          if (isMounted && !restoredFromOfflineSnapshot) {
            dispatch(resetGlobalAuth());
          }
        }
      } finally {
        if (isMounted) {
          dispatch(setAuthBootstrapped(true));
        }
      }
    }

    bootstrapSession();

    return () => {
      isMounted = false;
    };
  }, [dispatch]);

  return null;
}

