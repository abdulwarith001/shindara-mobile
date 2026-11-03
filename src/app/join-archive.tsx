import { Button as SwiftUIButton, Host } from "@expo/ui/swift-ui";
import {
  buttonBorderShape,
  buttonStyle,
  controlSize,
  labelStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronLeft, KeyRound } from "lucide-react-native";
import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import { AppButton, AppInput, triggerHaptic } from "../components/ui";
import { ArchiveColors } from "../constants/theme";
import { useLazyLookupInviteQuery } from "../slices/inviteApiSlice";
import { RootState } from "../store/store";

export default function JoinArchiveScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ unauthenticated?: string }>();

  const isAuthenticated = useSelector(
    (state: RootState) => state.globalAuth.isAuthenticated
  );
  const user = useSelector((state: RootState) => state.globalAuth.user);

  const [triggerLookup, { isLoading: isLookingUp }] = useLazyLookupInviteQuery();

  // Strictly consider unauthenticated if explicitly flagged from onboarding or if state is unauthenticated
  const isUserAuthenticated =
    isAuthenticated && params.unauthenticated !== "true";

  const [code, setCode] = useState("");

  const parentName = user?.name || "Parent";
  const parentRole = user?.roleTitle || (user as any)?.roleLabel || "Primary Archivist";
  const parentEmail = user?.email || "";

  // Handle Accept or View Details
  const handleAcceptInvite = async () => {
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode || cleanCode.length < 4) {
      Alert.alert("Invalid Code", "Please enter a valid invitation code.");
      return;
    }

    triggerHaptic("medium");
    try {
      await triggerLookup(cleanCode).unwrap();
      router.push(`/join/${cleanCode}` as any);
    } catch (err: any) {
      triggerHaptic("warning");
      Alert.alert(
        "Invitation Not Found",
        err?.data?.message || "Please verify the invitation code and try again."
      );
    }
  };

  const isCodeValid = code.trim().length >= 4;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-canvas"
    >
      {/* 100% Native iOS Liquid Glass Header Bar (Borderless) */}
      <View
        style={{ paddingTop: insets.top + 8 }}
        className="px-5 pb-3 flex-row items-center justify-between"
      >
        <View style={{ width: 44, height: 44 }}>
          {Platform.OS === "ios" ? (
            <Host style={{ width: 44, height: 44 }}>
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
              className="h-11 w-11 items-center justify-center rounded-full bg-sand/80 active:opacity-70"
            >
              <ChevronLeft size={20} color={ArchiveColors.ink} />
            </TouchableOpacity>
          )}
        </View>

        <Text className="font-serif text-lg font-semibold text-ink">
          Join Archive
        </Text>

        <View style={{ width: 44, height: 44 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: 16,
          paddingBottom: insets.bottom + 110,
          paddingHorizontal: 20,
        }}
      >
        {/* ============================================================== */}
        {/* 1. SIGNED-IN IDENTITY BANNER (Only when authenticated)          */}
        {/* ============================================================== */}
        {isUserAuthenticated && user ? (
          <View className="mb-6 rounded-2xl border border-sand-border bg-surface p-4">
            <View className="flex-row items-center gap-3">
              <View className="h-10 w-10 items-center justify-center rounded-full bg-sand">
                <Text className="font-serif text-base font-semibold text-ink">
                  {parentName.charAt(0)}
                </Text>
              </View>
              <View className="flex-1">
                <View className="flex-row items-center gap-1.5">
                  <Text className="font-serif text-sm font-semibold text-ink">
                    {parentName}
                  </Text>
                  <View className="rounded-full bg-sand px-2 py-0.5">
                    <Text className="font-mono text-[10px] text-[#A26D23]">
                      {parentRole}
                    </Text>
                  </View>
                </View>
                <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                  {parentEmail}
                </Text>
              </View>
            </View>

            <Text className="mt-3 font-sans text-xs text-ink-secondary border-t border-sand-border pt-2.5">
              Accepting an invitation will link the keepsake directly to your account. You will be able to switch between them instantly.
            </Text>
          </View>
        ) : null}

        {/* ============================================================== */}
        {/* 2. INVITE CODE INPUT                                           */}
        {/* ============================================================== */}
        <View className="mb-6">
          <Text className="mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary px-1">
            Invitation Code
          </Text>

          <AppInput
            value={code}
            onChangeText={(txt) => setCode(txt.toUpperCase())}
            placeholder="SHIN-XXXX-XXXX"
            autoCapitalize="characters"
            autoCorrect={false}
            leftIcon={<KeyRound size={18} color="#9C9488" />}
          />
        </View>

        <View className="rounded-2xl border border-dashed border-sand-border bg-surface/50 p-4">
          <Text className="font-sans text-xs text-ink-secondary leading-5">
            Invitation codes are provided by the keepsake’s primary archivist. Entering the code will securely retrieve the keepsake invitation.
          </Text>
        </View>
      </ScrollView>

      {/* ============================================================== */}
      {/* 3. FIXED BOTTOM ACTION BAR                                     */}
      {/* ============================================================== */}
      <View
        style={{
          paddingBottom: Math.max(insets.bottom, 24),
        }}
        className="px-6 pt-3 bg-canvas"
      >
        <AppButton
          label={isLookingUp ? "Verifying Code..." : "Continue to Invitation"}
          variant="primary"
          size="lg"
          shiny
          loading={isLookingUp}
          disabled={!isCodeValid || isLookingUp}
          onPress={handleAcceptInvite}
        />
      </View>
    </KeyboardAvoidingView>
  );
}
