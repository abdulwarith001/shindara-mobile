import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { TokenManager } from "../services/TokenManager";
import { OfflineDataCache } from "../services/OfflineDataCache";
import { setSessionExpired } from "./globalAuthSlice";
import { setNetworkOnline } from "./offlineOutboxSlice";

export const BASE_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  "https://shindara.enigmare.xyz/api";

const baseQuery = fetchBaseQuery({
  baseUrl: BASE_URL,
  prepareHeaders: async (headers) => {
    const tokens = await TokenManager.getTokens();
    if (tokens?.accessToken) {
      headers.set("Authorization", `Bearer ${tokens.accessToken}`);
      headers.set("x-refresh", tokens.refreshToken);
    }
    return headers;
  },
});

const baseQueryWithErrorHandling = async (
  args: any,
  api: any,
  extraOptions: any
) => {
  const cacheKey = OfflineDataCache.normalizeKey(args);

  try {
    const result = await baseQuery(args, api, extraOptions);

    // 1. Handle Token Rotation from backend response headers
    if (result?.meta?.response?.headers) {
      const newAccessToken = result.meta.response.headers.get("x-access-token");
      if (newAccessToken) {
        const currentTokens = await TokenManager.getTokens();
        if (currentTokens) {
          await TokenManager.saveTokens(newAccessToken, currentTokens.refreshToken);
        }
      }
    }

    // 2. Handle Authentication Errors (401 / session expired)
    if (result?.error?.status === 401) {
      api.dispatch(setSessionExpired(true));
      await TokenManager.clearAll();
      return result;
    }

    // 3. Persist successful GET responses to OfflineDataCache
    if (!result?.error && result?.data !== undefined && cacheKey) {
      api.dispatch(setNetworkOnline(true));
      void OfflineDataCache.setApiEntry(cacheKey, result.data);
      return result;
    }

    // 4. On network error (FETCH_ERROR / timeout), serve previously viewed GET data from disk cache
    if (result?.error && cacheKey) {
      const status = result.error.status;
      const isNetworkFailure =
        status === "FETCH_ERROR" ||
        status === "TIMEOUT_ERROR" ||
        status === "PARSING_ERROR";

      if (isNetworkFailure) {
        api.dispatch(setNetworkOnline(false));
        const cachedData = await OfflineDataCache.getApiEntry(cacheKey);
        if (cachedData !== undefined) {
          return { data: cachedData };
        }
      }
    }

    return result;
  } catch (error) {
    if (cacheKey) {
      const cachedData = await OfflineDataCache.getApiEntry(cacheKey);
      if (cachedData !== undefined) {
        return { data: cachedData };
      }
    }
    return { error };
  }
};

export const apiSlice = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithErrorHandling as any,
  tagTypes: ["User", "Session", "Invite", "Child", "Memory", "Milestone", "Export", "Capsule"],
  endpoints: () => ({}),
});

