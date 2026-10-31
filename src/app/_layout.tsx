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
import { ArchiveColors } from "../constants/theme";

SplashScreen.preventAutoHideAsync();

// Strictly force light mode across all native UIKit views & components
Appearance.setColorScheme("light");

export default function RootLayout() {
  const router = useRouter();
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

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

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

  if (!fontsLoaded && !fontError) {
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
      />
    </>
  );
}
