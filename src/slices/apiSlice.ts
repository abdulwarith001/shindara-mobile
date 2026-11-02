import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { Platform } from "react-native";
import { TokenManager } from "../services/TokenManager";
import { setSessionExpired } from "./globalAuthSlice";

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
    }

    return result;
  } catch (error) {
    return { error };
  }
};

export const apiSlice = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithErrorHandling as any,
  tagTypes: ["User", "Session", "Invite", "Child", "Memory", "Milestone", "Export", "Capsule"],
  endpoints: () => ({}),
});

