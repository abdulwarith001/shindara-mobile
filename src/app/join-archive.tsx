import { Button as SwiftUIButton, Host } from "@expo/ui/swift-ui";
import {
  buttonBorderShape,
  buttonStyle,
  controlSize,
  labelStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Baby,
  Check,
  ChevronRight,
  Gift,
  KeyRound,
  Mail,
  Shield,
  Sparkles,
  User,
} from "lucide-react-native";
import React, { useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppButton, AppInput, triggerHaptic } from "../components/ui";
import { ArchiveColors } from "../constants/theme";
import {
  acceptInviteCode,
  lookupInviteByCode,
  useArchiveSession,
} from "../data/archiveData";

export default function JoinArchiveScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ unauthenticated?: string }>();
  const session = useArchiveSession();

  // Strictly consider unauthenticated if explicitly flagged from onboarding or if session is unauthenticated
  const isUserAuthenticated =
    session.isAuthenticated && params.unauthenticated !== "true";

  const [code, setCode] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Live invite lookup
  const invitePreview = useMemo(() => {
    return lookupInviteByCode(code);
  }, [code]);

  // Handle Accept or View Details
  const handleAcceptInvite = () => {
    if (!invitePreview) {
      Alert.alert(
        "Invalid Code",
        "Please enter a valid 12-character invitation code."
      );
      return;
    }

    triggerHaptic("medium");
    router.push(`/join/${code.trim().toUpperCase()}` as any);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      className="flex-1 bg-canvas"
    >
      {/* 100% Native iOS Liquid Glass Header Bar (Borderless) */}
      <View
        style={{ paddingTop: insets.top + 8 }}
        className="px-5 pb-3 flex-row items-center justify-between"
      >
        <View style={{ width: 44, height: 44 }}>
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
        </View>

        <Text className="font-serif text-lg font-semibold text-ink">
          Join Archive
        </Text>

        {/* Empty balancer */}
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
        {isUserAuthenticated ? (
          <View className="mb-6 rounded-2xl border border-sand-border bg-surface p-4">
            <View className="flex-row items-center gap-3">
              <View className="h-10 w-10 items-center justify-center rounded-full bg-sand">
                <Text className="font-serif text-base font-semibold text-ink">
                  {session.currentParent.name.charAt(0)}
                </Text>
              </View>
              <View className="flex-1">
                <View className="flex-row items-center gap-1.5">
                  <Text className="font-serif text-sm font-semibold text-ink">
                    {session.currentParent.name}
                  </Text>
                  <View className="rounded-full bg-sand px-2 py-0.5">
                    <Text className="font-mono text-[10px] text-[#A26D23]">
                      {session.currentParent.roleTitle}
                    </Text>
                  </View>
                </View>
                <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                  {session.currentParent.email}
                </Text>
              </View>
            </View>

            <Text className="mt-3 font-sans text-xs text-ink-secondary border-t border-sand-border pt-2.5">
              Accepting an invitation will link the child directly to your existing
              archives. You will be able to switch between them instantly.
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

        {/* ============================================================== */}
        {/* 3. LIVE INVITATION PREVIEW CARD                                */}
        {/* ============================================================== */}
        {invitePreview ? (
          <View className="rounded-3xl border-2 border-gold/60 bg-surface p-5 shadow-sm">
            <View className="flex-row items-center gap-2 mb-3">
              <Gift size={16} color="#C5934B" />
              <Text className="font-serif text-sm font-semibold text-gold">
                Valid Family Invitation
              </Text>
            </View>

            <Text className="font-sans text-xs text-ink-secondary mb-4">
              <Text className="font-semibold text-ink">
                {invitePreview.inviterName}
              </Text>{" "}
              invited you to co-author:
            </Text>

            {/* Child Card Inside Invite */}
            <View className="flex-row items-center gap-3.5 rounded-2xl bg-canvas p-3.5 border border-sand-border">
              <View className="h-12 w-12 items-center justify-center rounded-full border-2 border-gold bg-sand shadow-xs">
                <Text className="font-serif text-xl font-normal text-gold">
                  {invitePreview.child.firstName.charAt(0)}
                </Text>
              </View>

              <View className="flex-1">
                <Text className="font-serif text-lg font-semibold text-ink">
                  {invitePreview.child.firstName}
                </Text>
                <Text className="font-sans text-xs text-ink-secondary">
                  {invitePreview.child.gender === "boy" ? "Son" : "Daughter"} · Born{" "}
                  {invitePreview.child.birthDate.year}
                </Text>
              </View>

              <View className="rounded-full bg-sand px-2.5 py-1 border border-stone-line">
                <Text className="font-mono text-[10px] font-semibold text-[#A26D23]">
                  {invitePreview.roleLabel}
                </Text>
              </View>
            </View>
          </View>
        ) : code.trim().length > 3 ? (
          <View className="rounded-2xl border border-dashed border-sand-border bg-surface/50 p-4 items-center">
            <Text className="font-sans text-xs text-ink-muted">
              Searching for archive invitation...
            </Text>
          </View>
        ) : null}
      </ScrollView>

      {/* ============================================================== */}
      {/* 4. FIXED BOTTOM ACTION BAR                                     */}
      {/* ============================================================== */}
      <View
        style={{
          paddingBottom: Math.max(insets.bottom, 24),
        }}
        className="px-6 pt-3 bg-canvas"
      >
        <AppButton
          label={
            invitePreview
              ? `Accept & Open ${invitePreview.child.firstName}’s Archive`
              : "Enter Code to Join"
          }
          variant="primary"
          size="lg"
          shiny
          disabled={!invitePreview || isSubmitting}
          onPress={handleAcceptInvite}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

