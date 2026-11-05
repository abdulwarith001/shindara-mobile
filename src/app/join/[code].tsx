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
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Feather,
  Heart,
  Lock,
  Mail,
  Shield,
  Sparkles,
  User,
  Users,
} from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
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
import { useSelector } from "react-redux";
import { AppButton, AppInput, triggerHaptic } from "../../components/ui";
import { ArchiveColors } from "../../constants/theme";
import {
  useClaimInviteExistingMutation,
  useClaimInviteNewUserMutation,
  useDeclineInviteMutation,
  useLookupInviteQuery,
} from "../../slices/inviteApiSlice";
import { RootState } from "../../store/store";

type RoleOption = string;

export default function JoinCodeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const isAuthenticated = useSelector(
    (state: RootState) => state.globalAuth.isAuthenticated
  );
  const params = useLocalSearchParams<{ code?: string; step?: string }>();
  const rawCode = (params.code || "").trim().toUpperCase();

  const { data: invite, isLoading: isLookingUp } = useLookupInviteQuery(rawCode, {
    skip: !rawCode,
  });

  const [claimInviteExisting, { isLoading: isClaimingExisting }] =
    useClaimInviteExistingMutation();
  const [claimInviteNewUser, { isLoading: isClaimingNewUser }] =
    useClaimInviteNewUserMutation();
  const [declineInviteMutation, { isLoading: isDeclining }] = useDeclineInviteMutation();

  const isSubmitting = isClaimingExisting || isClaimingNewUser;

  // Determine flow based on session authentication state
  const isNewUserFlow = !isAuthenticated;

  // Unauthenticated user step: "review" first, then "profile" after clicking Accept
  const [unauthStep, setUnauthStep] = useState<"review" | "profile">(
    params.step === "profile" ? "profile" : "review"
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
  const [showPassword, setShowPassword] = useState(false);
  const [nameError, setNameError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const roleOptions = useMemo(() => {
    const relType = invite?.relationshipType || "child";
    if (relType === "partner") {
      return ["Girlfriend", "Boyfriend", "Wife", "Husband", "Fiancée", "Fiancé", "Partner"];
    }
    if (relType === "friend") {
      return ["Best Friend", "Close Friend", "Friend"];
    }
    return ["Mother", "Father", "Guardian", "Family"];
  }, [invite?.relationshipType]);

  useEffect(() => {
    if (!invite) return;
    if (invite.suggestedRoleLabel) {
      setNewRole(invite.suggestedRoleLabel);
    } else if (invite.relationshipType === "partner") {
      setNewRole("Girlfriend");
    } else if (invite.relationshipType === "friend") {
      setNewRole("Best Friend");
    } else {
      setNewRole("Mother");
    }
  }, [invite]);

  // 1. Accept as Existing Logged-In User
  const handleAcceptExisting = async () => {
    if (!invite) return;
    triggerHaptic("medium");

    try {
      await claimInviteExisting({ code: rawCode, roleLabel: newRole }).unwrap();
      triggerHaptic("success");
      router.replace("/switch-success");
    } catch (err: any) {
      triggerHaptic("warning");
      Alert.alert(
        "Unable to Claim Invitation",
        err?.data?.message || err?.message || "This invitation may be invalid or already claimed."
      );
    }
  };

  // 2. Decline
  const handleDecline = () => {
    triggerHaptic("light");
    Alert.alert(
      "Decline Invitation",
      `Are you sure you want to decline this invitation to ${invite?.childName || "this"} archive?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Decline",
          style: "destructive",
          onPress: async () => {
            try {
              triggerHaptic("medium");
              await declineInviteMutation({ code: rawCode }).unwrap();
              router.replace({
                pathname: "/join-declined",
                params: {
                  code: rawCode,
                  childName: invite?.childName || "Child",
                  inviterName: invite?.inviterName || "The parent",
                  roleTitle: invite?.role || "Co-Parent",
                },
              } as any);
            } catch (err: any) {
              triggerHaptic("warning");
              Alert.alert(
                "Unable to Decline",
                err?.data?.message || err?.message || "This invitation cannot be declined."
              );
            }
          },
        },
      ]
    );
  };

  // 3. Register & Join as New User
  const handleRegisterAndJoin = async () => {
    if (!invite) return;

    const trimmedName = newName.trim();
    const trimmedEmail = newEmail.trim();
    const trimmedPassword = newPassword.trim();

    let hasError = false;
    if (!trimmedName) {
      setNameError("Full name is required");
      hasError = true;
    } else {
      setNameError("");
    }

    if (!trimmedEmail) {
      setEmailError("Email address is required");
      hasError = true;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError("Please enter a valid email address");
      hasError = true;
    } else {
      setEmailError("");
    }

    if (!trimmedPassword || trimmedPassword.length < 6) {
      setPasswordError("Password must be at least 6 characters");
      hasError = true;
    } else {
      setPasswordError("");
    }

    if (hasError) {
      triggerHaptic("warning");
      return;
    }

    try {
      triggerHaptic("medium");
      await claimInviteNewUser({
        code: rawCode,
        name: trimmedName,
        email: trimmedEmail,
        password: trimmedPassword,
        roleLabel: newRole,
      }).unwrap();

      triggerHaptic("success");
      router.replace("/switch-success");
    } catch (err: any) {
      triggerHaptic("warning");
      const message =
        err?.data?.message ||
        err?.message ||
        "Unable to create profile and claim invite.";

      const lower = message.toLowerCase();
      if (lower.includes("email") || lower.includes("exists")) {
        setEmailError(message);
      } else if (lower.includes("password")) {
        setPasswordError(message);
      } else {
        setNameError(message);
      }
    }
  };

  // ---------------------------------------------------------------------------
  // LOADING STATE
  // ---------------------------------------------------------------------------
  if (isLookingUp) {
    return (
      <View className="flex-1 bg-canvas items-center justify-center">
        <ActivityIndicator size="large" color={ArchiveColors.ochre} />
        <Text className="mt-4 font-serif text-base text-ink">
          Retrieving Family Invitation...
        </Text>
      </View>
    );
  }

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

        <View className="flex-1 items-center justify-center px-6">
          <View className="h-16 w-16 items-center justify-center rounded-full bg-sand mb-4">
            <Lock size={26} color="#9C9488" />
          </View>
          <Text className="font-serif text-2xl font-bold text-ink text-center">
            Invitation Not Found
          </Text>
          <Text className="mt-2 text-center font-sans text-sm text-ink-secondary leading-relaxed max-w-xs">
            The code “{rawCode}” is invalid, already claimed, or expired.
          </Text>

          <View className="mt-8 w-full max-w-xs">
            <AppButton
              label="Try Another Code"
              variant="primary"
              shiny
              onPress={() => router.replace("/join-archive" as any)}
            />
          </View>
        </View>
      </View>
    );
  }

  // ---------------------------------------------------------------------------
  // VALID INVITATION FOUND
  // ---------------------------------------------------------------------------
  const birthYear = invite.childBirthYear || 2026;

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
          ) : (
            <TouchableOpacity
              onPress={() => {
                triggerHaptic("light");
                if (isNewUserFlow && unauthStep === "profile") {
                  setUnauthStep("review");
                } else {
                  router.back();
                }
              }}
              activeOpacity={0.7}
              className="h-11 w-11 items-center justify-center rounded-full bg-sand/80 active:opacity-70"
            >
              <ChevronLeft size={20} color={ArchiveColors.ink} />
            </TouchableOpacity>
          )}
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
                }}
                className="bg-sand items-center justify-center border border-sand-border"
              >
                <Text className="font-serif text-2xl font-bold text-ink">
                  {invite.childName.charAt(0)}
                </Text>
              </View>

              <View className="flex-1">
                <Text className="font-serif text-xl font-bold text-ink">
                  {invite.relationshipType === "partner"
                    ? `Your Shared Keepsake with ${invite.inviterName}`
                    : `${invite.childName}’s Archive`}
                </Text>
                <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                  {invite.relationshipType === "partner"
                    ? `Together since ${birthYear}`
                    : invite.relationshipType === "friend"
                    ? `Friends since ${birthYear}`
                    : `Born ${birthYear}`}
                </Text>

                <View className="mt-2 flex-row items-center gap-2">
                  <View className="rounded-full bg-sand px-2.5 py-0.5 border border-sand-border">
                    <Text className="font-mono text-[10px] text-[#A26D23] font-semibold">
                      {invite.suggestedRoleLabel || invite.role}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Role selector for existing logged-in users before accepting */}
            {!isNewUserFlow && (
              <View className="mt-4 pt-4 border-t border-sand-border/70">
                <Text className="mb-2 font-mono text-[10px] uppercase tracking-wider text-ink-secondary">
                  Your Role in This Keepsake
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {roleOptions.map((r) => {
                    const isSelected = newRole === r;
                    return (
                      <TouchableOpacity
                        key={r}
                        activeOpacity={0.7}
                        onPress={() => {
                          triggerHaptic("selection");
                          setNewRole(r);
                        }}
                        className={`px-3.5 py-2 rounded-2xl border ${
                          isSelected
                            ? "border-gold bg-gold/15"
                            : "border-sand-border bg-canvas"
                        }`}
                      >
                        <Text
                          className={`font-sans text-xs font-semibold ${
                            isSelected ? "text-[#A26D23]" : "text-ink"
                          }`}
                        >
                          {r}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}
          </View>
        )}

        {/* STEP 2: PROFILE FORM (Only for unauthenticated users after clicking accept) */}
        {isNewUserFlow && unauthStep === "profile" && (
          <View>
            <View className="mb-4">
              <Text className="font-serif text-2xl font-bold text-ink">
                Create your archivist profile
              </Text>
              <Text className="font-sans text-xs text-ink-secondary mt-1">
                Joined to {invite.childName}’s keepsake. No setup required.
              </Text>
            </View>

            <View className="gap-3.5 mb-6">
              <AppInput
                label="Your Full Name"
                value={newName}
                onChangeText={(val) => {
                  setNewName(val);
                  if (nameError) setNameError("");
                }}
                placeholder="e.g. Maya Lin"
                errorText={nameError}
                leftIcon={<User size={16} color="#9C9488" />}
              />

              <AppInput
                label="Email Address"
                value={newEmail}
                onChangeText={(val) => {
                  setNewEmail(val);
                  if (emailError) setEmailError("");
                }}
                placeholder="you@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                errorText={emailError}
                leftIcon={<Mail size={16} color="#9C9488" />}
              />

              <AppInput
                label="Password"
                value={newPassword}
                onChangeText={(val) => {
                  setNewPassword(val);
                  if (passwordError) setPasswordError("");
                }}
                placeholder="At least 6 characters"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                errorText={passwordError}
                leftIcon={<Lock size={16} color="#9C9488" />}
                rightElement={
                  <Pressable
                    onPress={() => {
                      triggerHaptic("selection");
                      setShowPassword((prev) => !prev);
                    }}
                    hitSlop={8}
                  >
                    {showPassword ? (
                      <EyeOff size={16} color="#9C9488" />
                    ) : (
                      <Eye size={16} color="#9C9488" />
                    )}
                  </Pressable>
                }
              />
            </View>

            {/* Role Selection */}
            <Text className="mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary px-1">
              {invite.relationshipType === "partner"
                ? `Your Role with ${invite.inviterName}`
                : `Your Role for ${invite.childName}`}
            </Text>
            <View className="flex-row flex-wrap gap-2 mb-6">
              {roleOptions.map((r) => {
                const isSelected = newRole === r;
                return (
                  <TouchableOpacity
                    key={r}
                    activeOpacity={0.7}
                    onPress={() => {
                      triggerHaptic("selection");
                      setNewRole(r);
                    }}
                    className={`px-4 py-3 rounded-2xl border ${
                      isSelected
                        ? "border-gold bg-gold/15"
                        : "border-sand-border bg-surface"
                    }`}
                  >
                    <Text
                      className={`font-sans text-xs font-semibold ${
                        isSelected ? "text-[#A26D23]" : "text-ink"
                      }`}
                    >
                      {r}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}
      </ScrollView>

      {/* ============================================================== */}
      {/* FIXED BOTTOM ACTION BAR                                         */}
      {/* ============================================================== */}
      <View
        style={{
          paddingBottom: Math.max(insets.bottom, 24),
        }}
        className="px-6 pt-3 bg-canvas gap-2.5"
      >
        {isNewUserFlow && unauthStep === "review" ? (
          <>
            <AppButton
              label={`Accept & Join ${invite.childName}’s Archive`}
              variant="primary"
              size="lg"
              shiny
              disabled={isDeclining}
              onPress={() => {
                triggerHaptic("selection");
                setUnauthStep("profile");
              }}
            />
            <AppButton
              label={isDeclining ? "Declining..." : "Decline Invitation"}
              variant="secondary"
              size="md"
              loading={isDeclining}
              disabled={isDeclining}
              onPress={handleDecline}
            />
          </>
        ) : isNewUserFlow && unauthStep === "profile" ? (
          <AppButton
            label={`Join ${invite.childName}’s Archive`}
            variant="primary"
            size="lg"
            shiny
            loading={isSubmitting}
            disabled={isSubmitting}
            onPress={handleRegisterAndJoin}
          />
        ) : (
          <>
            <AppButton
              label={`Accept & Open ${invite.childName}’s Archive`}
              variant="primary"
              size="lg"
              shiny
              loading={isSubmitting}
              disabled={isSubmitting || isDeclining}
              onPress={handleAcceptExisting}
            />
            <AppButton
              label={isDeclining ? "Declining..." : "Decline Invitation"}
              variant="secondary"
              size="md"
              loading={isDeclining}
              disabled={isDeclining || isSubmitting}
              onPress={handleDecline}
            />
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
