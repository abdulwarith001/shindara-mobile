import "../../global.css";
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from "@expo-google-fonts/dm-sans";
import {
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
} from "@expo-google-fonts/jetbrains-mono";
import {
  PlayfairDisplay_600SemiBold,
  PlayfairDisplay_700Bold,
  PlayfairDisplay_700Bold_Italic,
} from "@expo-google-fonts/playfair-display";
import { useFonts } from "expo-font";
import { Stack, useRouter } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import { Appearance, Linking } from "react-native";
import { Provider, useSelector } from "react-redux";
import { store, RootState } from "../store/store";
import { ArchiveColors } from "../constants/theme";
import { AuthBootstrap } from "../components/AuthBootstrap";
import { OfflineSyncManager } from "../components/OfflineSyncManager";
import { VaultLockOverlay } from "../components/VaultLockOverlay";

SplashScreen.preventAutoHideAsync();

function RootNavigator({
  fontsLoaded,
  fontError,
}: {
  fontsLoaded: boolean;
  fontError: any;
}) {
  const router = useRouter();
  const isBootstrapped = useSelector(
    (state: RootState) => state.globalAuth.isBootstrapped
  );
  const isAuthenticated = useSelector(
    (state: RootState) => state.globalAuth.isAuthenticated
  );

  useEffect(() => {
    Appearance.setColorScheme?.("light");
  }, []);

  useEffect(() => {
    if ((fontsLoaded || fontError) && isBootstrapped) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError, isBootstrapped]);

  // Universal Deep Link Handler for Bearer Invites (Supports exp://, shindara://, and web URLs)
  useEffect(() => {
    if (!fontsLoaded) return;

    const handleUrl = (event: { url: string }) => {
      try {
        const rawUrl = event.url;
        const match = rawUrl.match(/join\/([A-Za-z0-9_-]+)/i);
        const hasStepProfile = rawUrl.includes("step=profile");
        if (match && match[1]) {
          const inviteCode = match[1].toUpperCase();
          const target = hasStepProfile
            ? `/join/${inviteCode}?step=profile`
            : `/join/${inviteCode}`;
          router.push(target as any);
        }
      } catch {
        // Graceful failover
      }
    };

    Linking.getInitialURL().then((initialUrl) => {
      if (initialUrl) {
        handleUrl({ url: initialUrl });
      }
    });

    const subscription = Linking.addEventListener("url", handleUrl);
    return () => {
      subscription.remove();
    };
  }, [fontsLoaded, router]);

  if (!isBootstrapped) {
    return null;
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: ArchiveColors.canvas },
        }}
      >
        {/* Public Onboarding / Sign-in */}
        <Stack.Screen name="index" />

        {/* Authenticated App Screens */}
        <Stack.Protected guard={isAuthenticated}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="welcome-success" />
          <Stack.Screen name="moment-success" />
          <Stack.Screen name="children" />
          <Stack.Screen name="co-parents" />
          <Stack.Screen name="profile" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="switch-success" />
          <Stack.Screen name="memory/[id]" />
          <Stack.Screen name="future-notes" />
          <Stack.Screen name="compose-future-note" />
        </Stack.Protected>

        {/* Shared / Invite Claim Screens */}
        <Stack.Screen name="join/[code]" />
        <Stack.Screen name="join-archive" />
        <Stack.Screen name="join-declined" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlayfairDisplay_600SemiBold,
    PlayfairDisplay_700Bold,
    PlayfairDisplay_700Bold_Italic,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
  });

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <Provider store={store}>
      <AuthBootstrap />
      <OfflineSyncManager />
      <RootNavigator fontsLoaded={fontsLoaded} fontError={fontError} />
      <VaultLockOverlay />
    </Provider>
  );
}
