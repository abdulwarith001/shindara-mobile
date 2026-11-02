import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const DAILY_NUDGE_IDENTIFIER = "shindara_daily_nudge_8pm";

// Configure how notifications appear when the app is in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export const NotificationManager = {
  /**
   * Request notification permissions from the user.
   */
  async requestPermissions(): Promise<boolean> {
    if (Platform.OS === "web") return false;

    try {
      const { status: existingStatus } =
        await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== "granted") {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      return finalStatus === "granted";
    } catch {
      return false;
    }
  },

  /**
   * Schedules a single, recurring daily nudge at 8:00 PM (20:00).
   * Automatically clears any existing daily nudge first to prevent duplicates.
   */
  async scheduleDailyNudge(childName?: string): Promise<void> {
    if (Platform.OS === "web") return;

    try {
      const hasPermission = await this.requestPermissions();
      if (!hasPermission) return;

      // Cancel previous daily notification to prevent multiple firings
      await Notifications.cancelScheduledNotificationAsync(
        DAILY_NUDGE_IDENTIFIER
      ).catch(() => {});

      const name = childName || "your child";
      const title = childName
        ? `${childName}’s Daily Chronicle`
        : "Today’s Life Archive";

      const prompts = [
        `What made ${name} smile or laugh today? Record a quick moment before bed.`,
        `Did ${name} say or do something memorable today? Chronicle a voice note or story.`,
        `Preserve today's small milestone in ${name}’s 20-year heirloom archive.`,
      ];

      // Pick a rotating prompt
      const dayIndex = new Date().getDay() % prompts.length;
      const body = prompts[dayIndex];

      await Notifications.scheduleNotificationAsync({
        identifier: DAILY_NUDGE_IDENTIFIER,
        content: {
          title,
          body,
          sound: "default",
          data: { pathname: "/(tabs)/capture" },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: 20,
          minute: 0,
        },
      });
    } catch {
      // Gracefully handle on environments without notification capability
    }
  },

  /**
   * Cancel the daily nudge (e.g. if the user requests it).
   */
  async cancelDailyNudge(): Promise<void> {
    if (Platform.OS === "web") return;
    try {
      await Notifications.cancelScheduledNotificationAsync(
        DAILY_NUDGE_IDENTIFIER
      );
    } catch {}
  },
};

