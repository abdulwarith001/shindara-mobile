import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AppState,
  AppStateStatus,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";
import { Image } from "expo-image";
import { Fingerprint, Lock, ShieldCheck } from "lucide-react-native";
import { useSelector } from "react-redux";
import { ArchiveColors } from "../constants/theme";
import { RootState } from "../store/store";
import { triggerHaptic } from "./ui/Button";

// 1 minute timeout in milliseconds
const AUTO_LOCK_TIMEOUT_MS = 60 * 1000;

export function VaultLockOverlay() {
  const isAuthenticated = useSelector(
    (state: RootState) => state.globalAuth.isAuthenticated
  );
  const activeChild = useSelector(
    (state: RootState) => state.globalAuth.activeChild
  );

  const [isLocked, setIsLocked] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const backgroundTimestampRef = useRef<number | null>(null);

  // Authenticate using Face ID, Touch ID, or Passcode
  const performAuthentication = useCallback(async () => {
    if (isAuthenticating || Platform.OS === "web") return;
    setIsAuthenticating(true);

    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (!hasHardware || !isEnrolled) {
        // Device cannot perform biometrics; unlock to avoid trapping user
        setIsLocked(false);
        setIsAuthenticating(false);
        return;
      }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Unlock Shindara Life Archive",
        fallbackLabel: "Use Device Passcode",
        disableDeviceFallback: false,
        cancelLabel: "Cancel",
      });

      if (result.success) {
        triggerHaptic("success");
        setIsLocked(false);
      } else {
        triggerHaptic("warning");
      }
    } catch {
      triggerHaptic("error");
    } finally {
      setIsAuthenticating(false);
    }
  }, [isAuthenticating]);

  // AppState listener to measure time spent in background
  useEffect(() => {
    if (!isAuthenticated) {
      setIsLocked(false);
      return;
    }

    const handleAppStateChange = async (nextState: AppStateStatus) => {
      if (nextState === "background" || nextState === "inactive") {
        if (!backgroundTimestampRef.current) {
          backgroundTimestampRef.current = Date.now();
        }
      } else if (nextState === "active") {
        const storedSetting = await SecureStore.getItemAsync("setting_face_id");
        // Face ID is OFF by default. Only locks if explicitly turned on by user
        const faceIdRequired = storedSetting === "true";

        if (faceIdRequired && backgroundTimestampRef.current) {
          const elapsed = Date.now() - backgroundTimestampRef.current;
          if (elapsed >= AUTO_LOCK_TIMEOUT_MS) {
            setIsLocked(true);
            backgroundTimestampRef.current = null;
            // Trigger biometrics automatically when app becomes active
            void performAuthentication();
            return;
          }
        }
        backgroundTimestampRef.current = null;
      }
    };

    const sub = AppState.addEventListener("change", handleAppStateChange);
    return () => {
      sub.remove();
    };
  }, [isAuthenticated, performAuthentication]);

  if (!isLocked || !isAuthenticated) {
    return null;
  }

  const childName = activeChild?.firstName || "Family";

  return (
    <View
      style={[StyleSheet.absoluteFill, { zIndex: 999999 }]}
      className="bg-canvas px-8 items-center justify-between py-24"
    >
      <View className="items-center w-full pt-12">
        {/* Shield Icon / Active Child Avatar */}
        {activeChild?.avatarUrl || activeChild?.avatarUri ? (
          <View
            style={{
              width: 88,
              height: 88,
              borderRadius: 44,
              borderWidth: 3,
              borderColor: ArchiveColors.ochre,
              overflow: "hidden",
              backgroundColor: ArchiveColors.sand,
            }}
            className="items-center justify-center mb-6 shadow-sm"
          >
            <Image
              source={{ uri: (activeChild.avatarUrl || activeChild.avatarUri)! }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
            />
          </View>
        ) : (
          <View className="h-20 w-20 items-center justify-center rounded-3xl bg-sand/80 mb-6 border border-stone-line">
            <Lock size={32} color={ArchiveColors.ochre} />
          </View>
        )}

        <Text className="font-serif text-3xl font-bold text-ink text-center">
          Vault Locked
        </Text>
        <Text className="mt-2 text-center font-sans text-sm text-ink-secondary leading-5 max-w-[280px]">
          {childName}’s 20-year archive is secured with biometric protection.
        </Text>
      </View>

      {/* Unlock Action Button */}
      <View className="w-full items-center pb-8">
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={performAuthentication}
          disabled={isAuthenticating}
          className="w-full flex-row items-center justify-center rounded-2xl bg-espresso py-4 active:scale-95 shadow-md"
        >
          <Fingerprint size={20} color={ArchiveColors.cream} />
          <Text className="ml-2 font-sans text-sm font-semibold text-cream">
            {isAuthenticating ? "Authenticating..." : "Unlock with Face ID"}
          </Text>
        </TouchableOpacity>

        <Text className="mt-4 font-mono text-[11px] text-ink-muted">
          Auto-locks after 1 minute of inactivity
        </Text>
      </View>
    </View>
  );
}

