import { Button as SwiftUIButton, Host } from "@expo/ui/swift-ui";
import {
  buttonBorderShape,
  buttonStyle,
  controlSize,
  labelStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { useLocalSearchParams, useRouter } from "expo-router";
import { UserX, X } from "lucide-react-native";
import React from "react";
import { Platform, Pressable, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import { AppButton, triggerHaptic } from "../components/ui";
import { ArchiveColors } from "../constants/theme";
import { RootState } from "../store/store";

export default function JoinDeclinedScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const isAuthenticated = useSelector(
    (state: RootState) => state.globalAuth.isAuthenticated
  );
  const params = useLocalSearchParams<{
    code?: string;
    childName?: string;
    inviterName?: string;
    roleTitle?: string;
  }>();

  const childName = params.childName || "Child";
  const inviterName = params.inviterName || "The parent";
  const roleTitle = params.roleTitle || "Co-Parent";
  const code = params.code;

  const handleReturnHome = () => {
    triggerHaptic("medium");
    if (isAuthenticated) {
      router.replace("/(tabs)/home");
    } else {
      router.replace("/" as any);
    }
  };

  const handleReopen = () => {
    triggerHaptic("light");
    if (code) {
      router.replace(`/join/${code}` as any);
    } else {
      router.replace("/join-archive" as any);
    }
  };

  return (
    <View className="flex-1 bg-canvas justify-between">
      {/* Native iOS Liquid Glass Header Bar */}
      <View
        style={{ paddingTop: insets.top + 8 }}
        className="px-5 pb-3 flex-row items-center justify-between"
      >
        <View style={{ width: 44, height: 44 }}>
          {Platform.OS === "ios" ? (
            <Host style={{ width: 44, height: 44 }}>
              <SwiftUIButton
                label="Close"
                systemImage="xmark"
                onPress={handleReturnHome}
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
              onPress={handleReturnHome}
              activeOpacity={0.7}
              className="h-11 w-11 items-center justify-center rounded-full bg-sand/80 active:opacity-70"
            >
              <X size={20} color={ArchiveColors.ink} />
            </TouchableOpacity>
          )}
        </View>

        <Text className="font-serif text-lg font-semibold text-ink">
          Archive Invitation
        </Text>

        <View style={{ width: 44, height: 44 }} />
      </View>

      {/* Main Content */}
      <View className="flex-1 items-center justify-center px-6">
        {/* Soft Sand Archival Badge */}
        <View className="h-20 w-20 items-center justify-center rounded-3xl bg-sand/80 border border-sand-border mb-6 shadow-xs">
          <UserX size={36} color="#8C7355" />
        </View>

        <Text className="font-serif text-2xl font-bold text-ink text-center tracking-tight">
          Invitation Declined
        </Text>

        <Text className="font-sans text-sm text-ink-secondary text-center mt-3 leading-relaxed max-w-xs">
          You have declined the invitation from{" "}
          <Text className="font-semibold text-ink">{inviterName}</Text> to
          co-author <Text className="font-semibold text-ink">{childName}’s</Text>{" "}
          Life Archive.
        </Text>

        {/* Declined Archive Summary Card */}
        <View className="w-full mt-6 rounded-2xl border border-sand-border bg-surface p-4">
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="font-serif text-base font-semibold text-ink">
                {childName}’s Archive
              </Text>
              <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                Role offered: {roleTitle}
              </Text>
            </View>
            <View className="rounded-full bg-sand px-2.5 py-1">
              <Text className="font-mono text-xs font-medium text-ink-secondary">
                Declined
              </Text>
            </View>
          </View>
        </View>

        <Text className="font-sans text-xs text-ink-tertiary text-center mt-4 leading-5 max-w-xs">
          No account was created and no archive data was shared. If you change
          your mind, you can re-open this invitation at any time.
        </Text>
      </View>

      {/* Fixed Bottom Action Bar */}
      <View
        style={{
          paddingBottom: Math.max(insets.bottom, 24),
          paddingTop: 12,
        }}
        className="px-6 gap-3"
      >
        <AppButton
          label={isAuthenticated ? "Return to My Archives" : "Return to Home"}
          variant="primary"
          size="lg"
          shiny
          onPress={handleReturnHome}
        />

        {code && (
          <View className="items-center pt-1">
            <Pressable onPress={handleReopen} className="py-1">
              <Text className="font-sans text-xs text-ink-secondary">
                Changed your mind?{" "}
                <Text className="font-sans-semibold text-ochre">
                  Re-open Invitation
                </Text>
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}
