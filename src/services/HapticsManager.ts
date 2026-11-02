import * as Haptics from "expo-haptics";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

export type HapticType =
  | "selection"
  | "success"
  | "warning"
  | "error"
  | "light"
  | "medium"
  | "heavy";

let isHapticsEnabled = true;

export const HapticsManager = {
  isEnabled(): boolean {
    return isHapticsEnabled;
  },

  async setEnabled(enabled: boolean): Promise<void> {
    isHapticsEnabled = enabled;
    try {
      await SecureStore.setItemAsync("setting_haptics", String(enabled));
    } catch {
      // Ignored
    }
  },

  async init(): Promise<void> {
    try {
      const stored = await SecureStore.getItemAsync("setting_haptics");
      if (stored !== null) {
        isHapticsEnabled = stored === "true";
      }
    } catch {
      // Defaults to true
    }
  },

  trigger(type: HapticType = "medium"): void {
    if (!isHapticsEnabled || Platform.OS === "web") return;

    try {
      if (type === "selection") {
        void Haptics.selectionAsync();
        return;
      }
      if (type === "success") {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        return;
      }
      if (type === "warning") {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        return;
      }
      if (type === "error") {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        return;
      }
      if (type === "light") {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        return;
      }
      if (type === "heavy") {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        return;
      }
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      // Gracefully ignore on unsupported devices
    }
  },
};

