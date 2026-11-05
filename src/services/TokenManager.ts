import * as SecureStore from "expo-secure-store";
import { OfflineDataCache } from "./OfflineDataCache";

export class TokenManager {
  static async getTokens(): Promise<{
    accessToken: string;
    refreshToken: string;
  } | null> {
    try {
      const accessToken = await SecureStore.getItemAsync("accessToken");
      const refreshToken = await SecureStore.getItemAsync("refreshToken");

      if (!accessToken || !refreshToken) {
        return null;
      }

      return { accessToken, refreshToken };
    } catch {
      return null;
    }
  }

  static async saveTokens(accessToken: string, refreshToken: string): Promise<void> {
    try {
      await SecureStore.setItemAsync("accessToken", accessToken);
      await SecureStore.setItemAsync("refreshToken", refreshToken);
    } catch (error) {
      console.error("Error saving tokens to SecureStore:", error);
    }
  }

  static async isAuthenticated(): Promise<boolean> {
    try {
      const tokens = await this.getTokens();
      return !!tokens?.accessToken;
    } catch {
      return false;
    }
  }

  static async clearAll(): Promise<void> {
    try {
      await SecureStore.deleteItemAsync("accessToken");
      await SecureStore.deleteItemAsync("refreshToken");
      await OfflineDataCache.clearAll();
    } catch (error) {
      console.error("Error clearing SecureStore tokens:", error);
    }
  }
}

