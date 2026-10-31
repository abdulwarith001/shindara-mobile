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
  ChevronLeft,
  KeyRound,
  Lock,
  Mail,
  Shield,
  ShieldAlert,
  Sparkles,
  User,
  Users,
} from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppButton, AppInput, triggerHaptic } from "../../components/ui";
import { ArchiveColors } from "../../constants/theme";
import {
  acceptInviteCode,
  claimInviteAsNewUser,
  lookupInviteByCode,
  useArchiveSession,
} from "../../data/archiveData";

type RoleOption = "Mother" | "Father" | "Guardian";

export default function JoinCodeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const session = useArchiveSession();
  const params = useLocalSearchParams<{ code?: string; step?: string }>();
  const rawCode = (params.code || "").trim();

  // Determine flow based on session authentication state
  const [isNewUserFlow, setIsNewUserFlow] = useState(!session.isAuthenticated);

  // Unauthenticated user step: "review" first, then "profile" after clicking Accept
  const [unauthStep, setUnauthStep] = useState<"review" | "profile">(
    params.step === "profile" ? "profile" : "review",
  );

  useEffect(() => {
    if (params.step === "profile") {
      setUnauthStep("profile");
    }
  }, [params.step]);

  // New User Form State
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<RoleOption>("Mother");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Invite lookup
  const invite = useMemo(() => {
    return lookupInviteByCode(rawCode);
  }, [rawCode]);

  // 1. Accept as Existing Logged-In User
  const handleAcceptExisting = () => {
    if (!invite) return;
    setIsSubmitting(true);
    triggerHaptic("medium");

    const res = acceptInviteCode(rawCode);
    if (!res.success) {
      setIsSubmitting(false);
      Alert.alert("Error", res.error || "Unable to claim this invitation.");
      return;
    }

    triggerHaptic("success");
    setIsSubmitting(false);
    router.replace("/switch-success");
  };

  // 2. Decline
  const handleDecline = () => {
    triggerHaptic("light");
    Alert.alert(
      "Decline Invitation",
      `Are you sure you want to decline this invitation to ${invite?.child.firstName || "this"} archive?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Decline",
          style: "destructive",
          onPress: () => {
            triggerHaptic("medium");
            router.replace({
              pathname: "/join-declined",
              params: {
                code: rawCode,
                childName: invite?.child.firstName || "Child",
                inviterName: invite?.inviterName || "The parent",
                roleTitle: invite?.role || "Co-Parent",
              },
            } as any);
          },
        },
      ],
    );
  };

  // 3. Register & Join as New User (Invited Onboarding - NO child creation!)
  const handleRegisterAndJoin = () => {
    if (!invite) return;

    const trimmedName = newName.trim();
    if (!trimmedName) {
      Alert.alert("Name Required", "Please enter your full name.");
      return;
    }

    const trimmedEmail = newEmail.trim();
    if (!trimmedEmail) {
      Alert.alert("Email Required", "Please enter your email address.");
      return;
    }

    if (!newPassword || newPassword.length < 6) {
      Alert.alert(
        "Password Required",
        "Please enter a secure password of at least 6 characters.",
      );
      return;
    }

    setIsSubmitting(true);
    triggerHaptic("medium");

    const res = claimInviteAsNewUser(rawCode, {
      name: trimmedName,
      email: trimmedEmail,
      roleTitle: newRole,
    });

    if (!res.success) {
      setIsSubmitting(false);
      Alert.alert("Error", res.error || "Unable to create profile.");
      return;
    }

    triggerHaptic("success");
    setIsSubmitting(false);
    router.replace("/switch-success");
  };

  // ---------------------------------------------------------------------------
  // INVALID OR EXPIRED CODE STATE
  // ---------------------------------------------------------------------------
  if (!invite) {
    return (
      <View className="flex-1 bg-canvas">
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
          <View style={{ width: 44, height: 44 }} />
        </View>

        <View className="flex-1 items-center justify-center px-8">
          <View className="h-16 w-16 items-center justify-center rounded-2xl bg-sand/70 border border-sand-border mb-4">
            <ShieldAlert size={28} color="#C5934B" />
          </View>
          <Text className="font-serif text-2xl font-bold text-ink text-center">
            Invitation Not Found
          </Text>
          <Text className="font-sans text-sm text-ink-secondary text-center mt-2 leading-5">
            The code{" "}
            <Text className="font-mono text-ink font-semibold">
              {rawCode || "provided"}
            </Text>{" "}
            is either invalid or has already been used. Please request a new
            invite link from the archive owner.
          </Text>

          <View className="mt-8 w-full gap-3">
            <AppButton
              label="Enter Code Manually"
              variant="primary"
              shiny
              onPress={() => router.replace("/join-archive")}
            />
            <AppButton
              label="Return to Dashboard"
              variant="secondary"
              onPress={() => router.replace("/(tabs)")}
            />
          </View>
        </View>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // VALID INVITATION FOUND
  // ---------------------------------------------------------------------------
  const birthYear = invite.child.birthDate?.year || 2026;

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
                if (isNewUserFlow && unauthStep === "profile") {
                  setUnauthStep("review");
                } else {
                  router.back();
                }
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
          {isNewUserFlow && unauthStep === "profile"
            ? "Create Profile"
            : "Archive Invitation"}
        </Text>

        <View style={{ width: 44, height: 44 }} />
      </View>

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: 8,
          paddingBottom: 24,
          paddingHorizontal: 20,
        }}
      >
        {/* ============================================================== */}
        {/* INVITER GREETING & CHILD ARCHIVE OVERVIEW                     */}
        {/* ============================================================== */}
        {(!isNewUserFlow || unauthStep === "review") && (
          <View className="rounded-3xl border border-sand-border bg-surface p-5 mb-5 shadow-sm">
            {/* Inviter Header */}
            <View className="flex-row items-center gap-2 mb-3">
              <View className="h-6 w-6 items-center justify-center rounded-full bg-sand">
                <Users size={12} color="#C5934B" />
              </View>
              <Text className="font-sans text-xs text-ink-secondary">
                <Text className="font-semibold text-ink">
                  {invite.inviterName}
                </Text>{" "}
                ({invite.inviterRole}) invited you to co-author
              </Text>
            </View>

            {/* Child Card */}
            <View className="flex-row items-center gap-4 rounded-2xl bg-canvas/70 border border-sand-border/70 p-4">
              <View
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: 30,
                  overflow: "hidden",
                }}
                className="bg-sand items-center justify-center border border-sand-border"
              >
                {invite.child.avatarUri ? (
                  <Image
                    source={{ uri: invite.child.avatarUri }}
                    style={{ width: 60, height: 60, borderRadius: 30 }}
                    contentFit="cover"
                  />
                ) : (
                  <Text className="font-serif text-2xl font-bold text-ink">
                    {invite.child.firstName.charAt(0)}
                  </Text>
                )}
              </View>

              <View className="flex-1">
                <Text className="font-serif text-xl font-bold text-ink">
                  {invite.child.firstName}’s Archive
                </Text>
                <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                  {invite.child.gender === "boy" ? "Son" : "Daughter"} · Born{" "}
                  {birthYear}
                </Text>

                <View className="mt-2 flex-row items-center gap-2">
                  <View className="rounded-full bg-sand px-2.5 py-0.5 border border-sand-border">
                    <Text className="font-mono text-[10px] text-[#A26D23] font-semibold">
                      {invite.roleLabel}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
        )}

        {/* ============================================================== */}
        {/* CONDITIONAL BODY: STATE A (LOGGED-IN) vs STATE B (NEW USER)   */}
        {/* ============================================================== */}
        {!isNewUserFlow ? (
          // ==============================================================
          // STATE A: EXISTING LOGGED-IN USER FLOW (CARD CONTENT)
          // ==============================================================
          <View className="gap-5">
            {/* Signed-in identity confirmation card */}
            <View className="rounded-2xl border border-sand-border bg-surface p-4">
              <View className="flex-row items-center justify-between mb-2">
                <Text className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                  Current Session
                </Text>
                <View className="flex-row items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 border border-emerald-200">
                  <View className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                  <Text className="font-mono text-[9px] font-semibold text-emerald-800">
                    Logged In
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center gap-3">
                <View className="h-10 w-10 items-center justify-center rounded-full bg-sand">
                  <Text className="font-serif text-base font-semibold text-ink">
                    {session.currentParent.name.charAt(0)}
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="font-serif text-sm font-semibold text-ink">
                    {session.currentParent.name}
                  </Text>
                  <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                    {session.currentParent.email}
                  </Text>
                </View>
              </View>

              <View className="mt-3.5 border-t border-sand-border/70 pt-3">
                <Text className="font-sans text-xs text-ink-secondary leading-5">
                  Accepting this invite will immediately link{" "}
                  <Text className="font-semibold text-ink">
                    {invite.child.firstName}
                  </Text>{" "}
                  to your archive switcher. You can switch between children
                  seamlessly.
                </Text>
              </View>
            </View>
          </View>
        ) : unauthStep === "review" ? (
          // ==============================================================
          // STATE B1: UNAUTHENTICATED INVITATION REVIEW (CARD CONTENT)
          // ==============================================================
          <View className="gap-5">
            <View className="rounded-2xl border border-sand-border bg-surface p-4">
              <Text className="font-serif text-base font-semibold text-ink mb-1.5">
                Join as {invite.roleLabel}
              </Text>
              <Text className="font-sans text-xs text-ink-secondary leading-5">
                You’ve been invited by {invite.inviterName} to help co-author{" "}
                {invite.child.firstName}’s Life Archive. Accept this invitation
                to create your profile and start preserving childhood memories
                together.
              </Text>
            </View>
          </View>
        ) : (
          // ==============================================================
          // STATE B2: UNAUTHENTICATED PROFILE SETUP (STARTS DIRECTLY WITH NAME)
          // ==============================================================
          <View className="gap-5 pt-1">
            {/* Full Name */}
            <AppInput
              label="Full Name"
              value={newName}
              onChangeText={setNewName}
              placeholder="e.g. Adesuwa"
              leftIcon={<User size={18} color="#9C9488" />}
            />

            {/* Archivist Role Selector */}
            <View>
              <Text className="mb-2 font-sans-semibold text-[11px] uppercase tracking-[1.5px] text-ink-muted">
                Your Role to {invite.child.firstName}
              </Text>
              <View className="flex-row gap-2">
                {(["Mother", "Father", "Guardian"] as RoleOption[]).map(
                  (role) => {
                    const isSelected = newRole === role;
                    return (
                      <TouchableOpacity
                        key={role}
                        activeOpacity={0.7}
                        onPress={() => {
                          triggerHaptic("selection");
                          setNewRole(role);
                        }}
                        className={`flex-1 py-3 px-2 rounded-2xl border items-center ${
                          isSelected
                            ? "bg-surface border-espresso"
                            : "bg-surface/60 border-sand-border"
                        }`}
                      >
                        <Text
                          className={`font-serif text-sm ${
                            isSelected
                              ? "font-semibold text-ink"
                              : "text-ink-secondary"
                          }`}
                        >
                          {role}
                        </Text>
                      </TouchableOpacity>
                    );
                  },
                )}
              </View>
            </View>

            {/* Email Address */}
            <AppInput
              label="Email Address"
              value={newEmail}
              onChangeText={setNewEmail}
              placeholder="your.email@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              leftIcon={<Mail size={18} color="#9C9488" />}
            />

            {/* Password */}
            <AppInput
              label="Password"
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="Create a secure password"
              secureTextEntry
              leftIcon={<Lock size={18} color="#9C9488" />}
            />
          </View>
        )}
      </ScrollView>

      {/* ============================================================== */}
      {/* FIXED BOTTOM ACTION BAR (Anchored with safe area, no top border)*/}
      {/* ============================================================== */}
      <View
        style={{
          paddingBottom: Math.max(insets.bottom, 24),
        }}
        className="px-6 pt-3 bg-canvas"
      >
        {!isNewUserFlow ? (
          // State A: Existing User Actions
          <View className="gap-2.5">
            <AppButton
              label={`Accept & Add ${invite.child.firstName}’s Archive`}
              variant="primary"
              size="lg"
              shiny
              leftIcon={<Check size={18} color="#FAF7F2" />}
              onPress={handleAcceptExisting}
              disabled={isSubmitting}
            />

            <AppButton
              label="Decline Invitation"
              variant="secondary"
              size="md"
              onPress={handleDecline}
              disabled={isSubmitting}
            />

            <View className="items-center pt-1">
              <Pressable
                onPress={() => {
                  triggerHaptic("selection");
                  setIsNewUserFlow(true);
                  setUnauthStep("profile");
                }}
                className="py-1"
              >
                <Text className="font-sans text-xs text-ink-secondary">
                  Want to accept with a new profile?{" "}
                  <Text className="font-sans-semibold text-ochre">
                    Create Profile
                  </Text>
                </Text>
              </Pressable>
            </View>
          </View>
        ) : unauthStep === "review" ? (
          // State B1: Unauthenticated Review Actions
          <View className="gap-2.5">
            <AppButton
              label="Accept Invitation"
              variant="primary"
              size="lg"
              shiny
              leftIcon={<Check size={18} color="#FAF7F2" />}
              onPress={() => {
                triggerHaptic("medium");
                setUnauthStep("profile");
              }}
            />

            <AppButton
              label="Decline Invitation"
              variant="secondary"
              size="md"
              onPress={handleDecline}
            />

            <View className="items-center pt-1">
              <Pressable
                onPress={() => {
                  triggerHaptic("selection");
                  if (session.isAuthenticated) {
                    setIsNewUserFlow(false);
                  } else {
                    router.replace("/" as any);
                  }
                }}
                className="py-1"
              >
                <Text className="font-sans text-xs text-ink-secondary">
                  Already have an account?{" "}
                  <Text className="font-sans-semibold text-ochre">Sign in</Text>
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          // State B2: Unauthenticated Profile Creation Action
          <View className="gap-2.5">
            <AppButton
              label={
                isSubmitting
                  ? "Creating Profile..."
                  : "Create Profile & Open Archive"
              }
              variant="primary"
              size="lg"
              shiny
              onPress={handleRegisterAndJoin}
              disabled={isSubmitting}
            />
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
