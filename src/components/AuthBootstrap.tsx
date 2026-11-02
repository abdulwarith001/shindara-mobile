import React, { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { TokenManager } from "../services/TokenManager";
import { HapticsManager } from "../services/HapticsManager";
import { NotificationManager } from "../services/NotificationManager";
import { useLazyGetCurrentUserQuery } from "../slices/authApiSlice";
import { childApiSlice } from "../slices/childApiSlice";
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
  const activeChild = useSelector(
    (state: RootState) => state.globalAuth.activeChild
  );
  const [triggerGetCurrentUser] = useLazyGetCurrentUserQuery();

  useEffect(() => {
    let isMounted = true;
    void HapticsManager.init();

    async function bootstrapSession() {
      try {
        const tokens = await TokenManager.getTokens();
        if (!tokens?.accessToken) {
          if (isAuthenticated) {
            dispatch(resetGlobalAuth());
          }
          return;
        }

        // Fetch current user with valid token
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
            const firstChild = childrenResult[0];
            if (!activeChild) {
              dispatch(setActiveChild(firstChild));
            }
            void NotificationManager.scheduleDailyNudge(
              activeChild?.firstName || firstChild?.firstName
            );
          }
        }
      } catch (err) {
        // Token expired or invalid
        await TokenManager.clearAll();
        if (isMounted) {
          dispatch(resetGlobalAuth());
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

