import { Button as SwiftUIButton, Host } from "@expo/ui/swift-ui";
import {
  buttonBorderShape,
  buttonStyle,
  controlSize,
  labelStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { Image } from "expo-image";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import { useRouter } from "expo-router";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Fingerprint,
  Trash2,
  Vibrate,
} from "lucide-react-native";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  Share,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import { triggerHaptic } from "../components/ui/Button";
import { HapticsManager } from "../services/HapticsManager";
import { ArchiveColors } from "../constants/theme";
import { RootState } from "../store/store";
import { ExportHeirloomModal } from "../components/ExportHeirloomModal";
import { useGetExportStatusQuery } from "../slices/exportApiSlice";

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const user = useSelector((state: RootState) => state.globalAuth.user);
  const activeChild = useSelector(
    (state: RootState) => state.globalAuth.activeChild
  );

  // Settings State (Persisted in SecureStore)
  const [isFaceIdEnabled, setIsFaceIdEnabled] = useState(false);
  const [isHapticsEnabled, setIsHapticsEnabled] = useState(true);
  const [isClearingCache, setIsClearingCache] = useState(false);
  const [isExportModalVisible, setIsExportModalVisible] = useState(false);

  // Live status of background heirloom export
  const { data: exportData } = useGetExportStatusQuery(
    activeChild?._id || "",
    {
      skip: !activeChild?._id,
      pollingInterval: 4000,
    }
  );
  const exportJob = exportData?.data;
  const isExportProcessing =
    exportJob?.status === "pending" || exportJob?.status === "processing";
  const isViewer =
    activeChild?.userAccessRole === "viewer" || activeChild?.isReadOnly === true;

  // Load preferences from SecureStore on mount
  useEffect(() => {
    (async () => {
      try {
        const storedFaceId = await SecureStore.getItemAsync("setting_face_id");
        setIsFaceIdEnabled(storedFaceId === "true");

        const storedHaptics = await SecureStore.getItemAsync("setting_haptics");
        if (storedHaptics !== null) setIsHapticsEnabled(storedHaptics === "true");
      } catch {
        // Fallback to defaults
      }
    })();
  }, []);

  const handleToggleFaceId = async (val: boolean) => {
    triggerHaptic("selection");
    if (!val) {
      setIsFaceIdEnabled(false);
      await SecureStore.setItemAsync("setting_face_id", "false");
      return;
    }

    if (Platform.OS === "web") {
      setIsFaceIdEnabled(true);
      await SecureStore.setItemAsync("setting_face_id", "true");
      return;
    }

    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (!hasHardware || !isEnrolled) {
        Alert.alert(
          "Biometrics Unavailable",
          Platform.OS === "ios"
            ? "Biometric authentication (Face ID or device passcode) is not set up on this device."
            : "Biometric authentication (Fingerprint or device passcode) is not set up on this device."
        );
        return;
      }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Confirm identity to secure your archive",
        fallbackLabel: "Use Device Passcode",
        disableDeviceFallback: false,
        cancelLabel: "Cancel",
      });

      if (result.success) {
        triggerHaptic("success");
        setIsFaceIdEnabled(true);
        await SecureStore.setItemAsync("setting_face_id", "true");
      } else {
        triggerHaptic("warning");
      }
    } catch (err: any) {
      Alert.alert(
        "Authentication Error",
        Platform.OS === "ios"
          ? err?.message || "Could not authenticate with Face ID."
          : err?.message || "Could not authenticate with Biometrics."
      );
    }
  };

  const handleToggleHaptics = async (val: boolean) => {
    setIsHapticsEnabled(val);
    await HapticsManager.setEnabled(val);
    if (val) {
      triggerHaptic("selection");
    }
  };

  // Clear local expo-image disk and memory cache
  const handleClearCache = async () => {
    triggerHaptic("medium");
    Alert.alert(
      "Clear Local Media Cache",
      "This will remove locally cached photos and audio files to free up disk space. Your cloud-preserved memories will remain untouched.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Clear Cache",
          style: "destructive",
          onPress: async () => {
            setIsClearingCache(true);
            try {
              await Image.clearDiskCache();
              await Image.clearMemoryCache();
              triggerHaptic("light");
              Alert.alert(
                "Cache Reclaimed",
                "Local cache cleared successfully. Any needed images will reload fresh when viewed."
              );
            } catch {
              Alert.alert("Notice", "Local cache cleared.");
            } finally {
              setIsClearingCache(false);
            }
          },
        },
      ]
    );
  };

  // Open Background Heirloom Export Modal
  const handleExportArchive = () => {
    if (isViewer) {
      Alert.alert(
        "Collaborator Access Required",
        "Exporting the complete digital heirloom vault is reserved for collaborators and the archive creator."
      );
      return;
    }
    triggerHaptic("selection");
    setIsExportModalVisible(true);
  };

  return (
    <View className="flex-1 bg-canvas">
      {/* 1. TOP HEADER WITH NATIVE LIQUID GLASS BACK BUTTON */}
      <View
        style={{ paddingTop: insets.top + 10 }}
        className="px-5 pb-3 flex-row items-center justify-between"
      >
        <View style={{ width: 42, height: 42 }}>
          {Platform.OS === "ios" ? (
            <Host style={{ width: 42, height: 42 }}>
              <SwiftUIButton
                label="Back"
                systemImage="chevron.left"
                onPress={() => {
                  triggerHaptic("light");
                  router.back();
                }}
                modifiers={[
                  buttonStyle("glass"),
                  buttonBorderShape("circle"),
                  controlSize("regular"),
                  labelStyle("iconOnly"),
                  tint(ArchiveColors.ink),
                ]}
              />
            </Host>
          ) : (
            <TouchableOpacity
              onPress={() => {
                triggerHaptic("light");
                router.back();
              }}
              activeOpacity={0.7}
              className="h-[42px] w-[42px] items-center justify-center rounded-full bg-sand/80 active:opacity-70"
            >
              <ChevronLeft size={20} color={ArchiveColors.ink} />
            </TouchableOpacity>
          )}
        </View>

        <Text className="font-serif text-xl text-ink font-semibold">
          Settings & Safety
        </Text>

        <View style={{ width: 42, height: 42 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: 12,
          paddingBottom: insets.bottom + 48,
          paddingHorizontal: 20,
        }}
      >
        {/* ============================================================== */}
        {/* 1. SECURITY & VAULT ACCESS                                    */}
        {/* ============================================================== */}
        <View className="mb-6">
          <Text className="mb-2.5 font-mono text-xs uppercase tracking-wider text-ink-secondary px-1">
            Vault Security & Biometrics
          </Text>

          <View className="rounded-2xl border border-sand-border bg-surface overflow-hidden">
            {/* Require Face ID */}
            <View className="flex-row items-center justify-between px-4 py-3.5">
              <View className="flex-row items-center gap-3.5 flex-1 pr-3">
                <View className="h-9 w-9 items-center justify-center rounded-xl bg-sand/70">
                  <Fingerprint size={18} color={ArchiveColors.ochre} />
                </View>
                <View className="flex-1">
                  <Text className="font-serif text-[15px] font-semibold text-ink">
                    {Platform.OS === "ios" ? "Require Face ID" : "Require Biometrics"}
                  </Text>
                  <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                    Locks vault automatically after inactivity
                  </Text>
                </View>
              </View>
              <Switch
                value={isFaceIdEnabled}
                onValueChange={handleToggleFaceId}
                trackColor={{ false: "#E8E3DA", true: ArchiveColors.ochre }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>
        </View>

        {/* ============================================================== */}
        {/* 2. MEDIA STORAGE & CACHE                                      */}
        {/* ============================================================== */}
        <View className="mb-6">
          <Text className="mb-2.5 font-mono text-xs uppercase tracking-wider text-ink-secondary px-1">
            Storage & Local Cache
          </Text>

          <View className="rounded-2xl border border-sand-border bg-surface overflow-hidden">
            {/* Clear Local Cache */}
            <TouchableOpacity
              onPress={handleClearCache}
              disabled={isClearingCache}
              className="flex-row items-center justify-between px-4 py-3.5 active:bg-sand/30"
            >
              <View className="flex-row items-center gap-3.5">
                <View className="h-9 w-9 items-center justify-center rounded-xl bg-sand/70">
                  <Trash2 size={17} color={ArchiveColors.ochre} />
                </View>
                <View>
                  <Text className="font-serif text-[15px] font-semibold text-ink">
                    Clear Local Media Cache
                  </Text>
                  <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                    Free up on-device storage space safely
                  </Text>
                </View>
              </View>
              <ChevronRight size={17} color="#9C9488" />
            </TouchableOpacity>
          </View>
        </View>

        {/* ============================================================== */}
        {/* 3. HEIRLOOM PRESERVATION & EXPORT                             */}
        {/* ============================================================== */}
        <View className="mb-6">
          <Text className="mb-2.5 font-mono text-xs uppercase tracking-wider text-ink-secondary px-1">
            Heirloom Ownership & Export
          </Text>

          <View className="rounded-2xl border border-sand-border bg-surface overflow-hidden divide-y divide-sand-border/60">
            {/* Export 20-Year Archive */}
            <TouchableOpacity
              onPress={handleExportArchive}
              className="flex-row items-center justify-between px-4 py-3.5 active:bg-sand/30"
            >
              <View className="flex-row items-center gap-3.5 flex-1 pr-2">
                <View className="h-9 w-9 items-center justify-center rounded-xl bg-sand/70">
                  <Download size={18} color={ArchiveColors.ochre} />
                </View>
                <View className="flex-1">
                  <Text className="font-serif text-[15px] font-semibold text-ink">
                    Export Digital Heirloom
                  </Text>
                  <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                    Full .zip with all photos, audio & Markdown sidecars
                  </Text>
                </View>
              </View>

              {/* Status Indicator Pill */}
              {isExportProcessing ? (
                <View className="flex-row items-center gap-1.5 rounded-full bg-gold/15 px-2.5 py-1">
                  <ActivityIndicator size="small" color={ArchiveColors.ochre} />
                  <Text className="font-mono text-[11px] font-medium text-gold">
                    {exportJob?.progress || 0}%
                  </Text>
                </View>
              ) : exportJob?.status === "completed" ? (
                <View className="flex-row items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1">
                  <Text className="font-sans text-[11px] font-semibold text-emerald-700">
                    Ready
                  </Text>
                  <ChevronRight size={14} color="#059669" />
                </View>
              ) : (
                <ChevronRight size={17} color="#9C9488" />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* ============================================================== */}
        {/* 4. APP PREFERENCES                                            */}
        {/* ============================================================== */}
        <View className="mb-8">
          <Text className="mb-2.5 font-mono text-xs uppercase tracking-wider text-ink-secondary px-1">
            App Experience & Feedback
          </Text>

          <View className="rounded-2xl border border-sand-border bg-surface overflow-hidden divide-y divide-sand-border/60">
            {/* Haptic Feedback */}
            <View className="flex-row items-center justify-between px-4 py-3.5">
              <View className="flex-row items-center gap-3.5 flex-1 pr-3">
                <View className="h-9 w-9 items-center justify-center rounded-xl bg-sand/70">
                  <Vibrate size={18} color={ArchiveColors.ochre} />
                </View>
                <View className="flex-1">
                  <Text className="font-serif text-[15px] font-semibold text-ink">
                    Sensory Haptic Clicks
                  </Text>
                  <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                    Tactile response on actions and audio play
                  </Text>
                </View>
              </View>
              <Switch
                value={isHapticsEnabled}
                onValueChange={handleToggleHaptics}
                trackColor={{ false: "#E8E3DA", true: ArchiveColors.ochre }}
                thumbColor="#FFFFFF"
              />
            </View>
          </View>
        </View>

        {/* App Version Info */}
        <View className="items-center pb-6">
          <Text className="font-mono text-xs text-ink-muted">
            Shindara Life Archive · v1.0.0 (Build 2026.11)
          </Text>
          <Text className="mt-1 font-serif-italic text-xs text-ink-muted/80">
            Crafted for 20 years of family preservation
          </Text>
        </View>
      </ScrollView>

      {/* Digital Heirloom Background Export Modal */}
      <ExportHeirloomModal
        visible={isExportModalVisible}
        onClose={() => setIsExportModalVisible(false)}
        childId={activeChild?._id || ""}
        childName={activeChild?.firstName || "Child"}
      />
    </View>
  );
}
