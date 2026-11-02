import { Button, Host } from "@expo/ui/swift-ui";
import {
  buttonBorderShape,
  buttonStyle,
  controlSize,
  labelStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { BlurView } from "expo-blur";
import { GlassView } from "expo-glass-effect";
import { Image } from "expo-image";
import { Redirect, useRouter } from "expo-router";
import {
  BookOpen,
  Check,
  Eye,
  EyeOff,
  Feather,
  Heart,
  ShieldCheck,
  Sparkles,
  User,
  Users,
} from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { useDispatch, useSelector } from "react-redux";
import {
  AppButton,
  AppInput,
  CalendarDateValue,
  computeExactAgeShortLabel,
  DateCalendarPicker,
  triggerHaptic,
} from "../components/ui";
import { ArchiveAssets, ArchiveColors } from "../constants/theme";
import { ChildGender, getChildPronouns } from "../data/types";
import {
  useCreateSessionMutation,
  useRegisterMutation,
} from "../slices/authApiSlice";
import { useCreateChildMutation } from "../slices/childApiSlice";
import { setActiveChild } from "../slices/globalAuthSlice";
import { RootState } from "../store/store";

type OnboardingStep = 1 | 2 | 3 | 4 | 5 | 6 | 7;
type ArchivistRole = "dad" | "mom";
type AuthMode = "signup" | "signin";

const LUXURY_EASING = Easing.bezier(0.22, 1, 0.36, 1);
const EXIT_EASING = Easing.bezier(0.4, 0, 0.2, 1);

/**
 * Custom crisp SVG Apple Logo for "Sign in with Apple"
 */
function AppleLogoIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill={ArchiveColors.ink}>
      <Path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
    </Svg>
  );
}

/**
 * Custom crisp multi-color SVG Google "G" Logo for "Sign in with Google"
 */
function GoogleLogoIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <Path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <Path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <Path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </Svg>
  );
}

/**
 * Animated progress pill dot that smoothly morphs width and color with spring physics.
 */
function AnimatedStepDot({
  stepIndex,
  currentStep,
}: {
  stepIndex: OnboardingStep;
  currentStep: OnboardingStep;
}) {
  const isActive = stepIndex === currentStep;
  const isCompleted = stepIndex < currentStep;

  const width = useSharedValue(isActive ? 22 : 6.5);
  const opacity = useSharedValue(isActive ? 1 : isCompleted ? 0.55 : 0.28);

  useEffect(() => {
    width.value = withSpring(isActive ? 22 : 6.5, {
      damping: 18,
      stiffness: 180,
      mass: 0.7,
    });
    opacity.value = withTiming(isActive ? 1 : isCompleted ? 0.55 : 0.28, {
      duration: 320,
      easing: LUXURY_EASING,
    });
  }, [isActive, isCompleted, opacity, width]);

  const dotStyle = useAnimatedStyle(() => ({
    width: width.value,
    opacity: opacity.value,
    backgroundColor:
      isActive || isCompleted ? ArchiveColors.ochre : ArchiveColors.inkMuted,
  }));

  return (
    <Animated.View
      style={[
        {
          height: 6,
          borderRadius: 999,
          marginHorizontal: 3,
        },
        dotStyle,
      ]}
    />
  );
}

function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dispatch = useDispatch();

  const [register, { isLoading: isRegistering }] = useRegisterMutation();
  const [createSession, { isLoading: isSigningIn }] = useCreateSessionMutation();
  const [createChild, { isLoading: isCreatingChild }] = useCreateChildMutation();

  const isSubmitting = isRegistering || isSigningIn || isCreatingChild;



  const [step, setStep] = useState<OnboardingStep>(1);
  const [childName, setChildName] = useState("Shindara");
  const [childGender, setChildGender] = useState<ChildGender>("girl");
  const [selectedRole, setSelectedRole] = useState<ArchivistRole>("dad");
  const [parentName, setParentName] = useState("");

  const pronouns = useMemo(
    () => getChildPronouns(childGender),
    [childGender]
  );

  // Auth Step State
  const [authMode, setAuthMode] = useState<AuthMode>("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");

  // Reusable Calendar Date Value (Defaults to July 19, 2024)
  const [birthDate, setBirthDate] = useState<CalendarDateValue>({
    year: 2024,
    monthIndex: 6, // July
    day: 19,
  });

  // Top Header Bar smooth visibility on the UI thread (no layout jumps)
  const headerProgress = useSharedValue(0);

  useEffect(() => {
    headerProgress.value = withTiming(step > 1 ? 1 : 0, {
      duration: 360,
      easing: LUXURY_EASING,
    });
  }, [headerProgress, step]);

  const headerAnimatedStyle = useAnimatedStyle(() => ({
    opacity: headerProgress.value,
    transform: [
      {
        translateY: (1 - headerProgress.value) * -10,
      },
    ],
  }));

  const transitionToStep = useCallback(
    (nextStep: OnboardingStep) => {
      if (nextStep === step) return;
      setStep(nextStep);
    },
    [step]
  );

  const displayName = childName.trim() || "Shindara";
  const roleLabel = selectedRole === "dad" ? "Father" : "Mother";
  const roleShortLabel = selectedRole === "dad" ? "Dad" : "Mom";
  const displayParentName = parentName.trim() || roleShortLabel;

  const liveAgeLabel = useMemo(
    () =>
      computeExactAgeShortLabel(
        birthDate.year,
        birthDate.monthIndex,
        birthDate.day
      ),
    [birthDate]
  );

  const goBack = () => {
    if (step > 1) {
      triggerHaptic("light");
      // If user jumped directly from Step 1 "Sign in" to Step 7, return to Step 1
      if (step === 7 && authMode === "signin") {
        setAuthMode("signup");
        transitionToStep(1);
        return;
      }
      transitionToStep((step - 1) as OnboardingStep);
    }
  };

  const completeOnboardingAndEnterArchive = useCallback(async () => {
    const trimmedEmail = email.trim();
    const trimmedPassword = password.trim();

    let hasError = false;
    if (!trimmedEmail) {
      setEmailError("Email address is required");
      hasError = true;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError("Please enter a valid email address");
      hasError = true;
    } else {
      setEmailError("");
    }

    if (!trimmedPassword) {
      setPasswordError("Password is required");
      hasError = true;
    } else if (authMode === "signup" && trimmedPassword.length < 6) {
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
      if (authMode === "signup") {
        // 1. Register User on Backend
        await register({
          name: displayParentName,
          email: trimmedEmail,
          password: trimmedPassword,
          roleLabel,
        }).unwrap();

        // 2. Create Initial Child Archive on Backend
        const newChild = await createChild({
          firstName: childName.trim() || "Child",
          gender: childGender,
          birthDate: {
            year: birthDate.year,
            monthIndex: birthDate.monthIndex,
            day: birthDate.day,
            isoDate: new Date(
              Date.UTC(birthDate.year, birthDate.monthIndex, birthDate.day)
            ).toISOString(),
          },
        }).unwrap();

        dispatch(setActiveChild(newChild));
        triggerHaptic("success");
        router.replace("/welcome-success");
      } else {
        // Sign In Flow
        await createSession({
          email: trimmedEmail,
          password: trimmedPassword,
        }).unwrap();

        triggerHaptic("success");
        router.replace("/(tabs)/home");
      }
    } catch (err: any) {
      triggerHaptic("warning");
      const message =
        err?.data?.message ||
        err?.error ||
        err?.message ||
        "Authentication failed. Please check your credentials.";

      const lower = message.toLowerCase();
      if (
        lower.includes("password") ||
        lower.includes("credential") ||
        lower.includes("invalid email or password")
      ) {
        setPasswordError(message);
      } else if (lower.includes("email") || lower.includes("exists")) {
        setEmailError(message);
      } else {
        setPasswordError(message);
      }
    }
  }, [
    authMode,
    birthDate,
    childGender,
    childName,
    createChild,
    createSession,
    dispatch,
    displayParentName,
    email,
    password,
    register,
    roleLabel,
    router,
  ]);

  // UI-thread entering & exiting cross-fade animations for each step layer
  const stepEntering = useMemo(
    () => FadeIn.duration(420).delay(40).easing(LUXURY_EASING),
    []
  );

  const stepExiting = useMemo(
    () => FadeOut.duration(300).easing(EXIT_EASING),
    []
  );

  const topHeaderOffset = insets.top + 58;
  const bottomSafePadding = Math.max(insets.bottom, 16) + 8;

  return (
    <View className="flex-1 bg-canvas">
      {/* Hidden offscreen preloader so Step 6's artwork is already decoded in GPU memory */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          opacity: 0,
          overflow: "hidden",
        }}
      >
        <Image
          source={ArchiveAssets.onboarding.hero}
          style={{ width: 1, height: 1 }}
          cachePolicy="memory-disk"
          priority="high"
        />
        <Image
          source={ArchiveAssets.onboarding.connected}
          style={{ width: 1, height: 1 }}
          cachePolicy="memory-disk"
          priority="high"
        />
      </View>

      {/* Floating Top Progress & Back Bar */}
      <Animated.View
        pointerEvents={step > 1 ? "auto" : "none"}
        style={[
          {
            position: "absolute",
            top: insets.top + 6,
            left: 0,
            right: 0,
            zIndex: 30,
          },
          headerAnimatedStyle,
        ]}
        className="flex-row items-center justify-between px-5 py-2"
      >
        {/* 100% Native iOS Liquid Glass Button from SwiftUI */}
        <View style={{ width: 44, height: 44 }}>
          <Host style={{ width: 44, height: 44 }}>
            <Button
              label="Back"
              systemImage="chevron.left"
              onPress={goBack}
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

        {/* Progress Dots Capsule */}
        <View className="relative flex-row items-center overflow-hidden rounded-full px-3.5 py-2 shadow-sm">
          <BlurView
            intensity={90}
            tint="systemMaterial"
            style={StyleSheet.absoluteFill}
          />
          <GlassView
            glassEffectStyle="regular"
            colorScheme="light"
            style={StyleSheet.absoluteFill}
          />
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                borderRadius: 999,
                backgroundColor: "rgba(0, 0, 0, 0.04)",
              },
            ]}
          />
          {([1, 2, 3, 4, 5, 6, 7] as const).map((s) => (
            <AnimatedStepDot key={s} stepIndex={s} currentStep={step} />
          ))}
        </View>

        <View className="w-11" />
      </Animated.View>

      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View className="flex-1">
          {/* =============================================================== */}
          {/* STEP 1: EMOTIONAL WELCOME HERO                                  */}
          {/* =============================================================== */}
          {step === 1 ? (
            <Animated.View
              key="step-1"
              entering={stepEntering}
              exiting={stepExiting}
              style={[
                StyleSheet.absoluteFill,
                { paddingBottom: bottomSafePadding },
              ]}
              className="justify-between"
            >
              {/* Top-Filling Hero Image */}
              <Animated.View
                entering={FadeIn.duration(520).easing(LUXURY_EASING)}
                className="h-[53%] w-full overflow-hidden rounded-b-[40px] border-b border-stone-line bg-sand shadow-sm"
              >
                <Image
                  source={ArchiveAssets.onboarding.hero}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  priority="high"
                />
              </Animated.View>

              {/* Editorial Headline & Copy */}
              <Animated.View
                entering={FadeInDown.delay(110)
                  .duration(480)
                  .easing(LUXURY_EASING)}
                className="items-center px-6"
              >
                <Text className="text-center font-serif text-[30px] leading-[38px] text-ink px-2">
                  Every voice matters.{"\n"}Every story{" "}
                  <Text className="font-serif-italic text-ochre">endures.</Text>
                </Text>

                <Text className="mt-3.5 text-center font-sans text-[15px] leading-[22px] text-ink-secondary px-3">
                  The simplest way to preserve your daughter’s
                  childhood—connecting her voice, outings, and milestones for
                  twenty years from now.
                </Text>
              </Animated.View>

              {/* Bottom Full-Width Pill Button + Sign In */}
              <Animated.View
                entering={FadeInDown.delay(190)
                  .duration(480)
                  .easing(LUXURY_EASING)}
                className="px-6 pt-2"
              >
                <AppButton
                  label="Get Started"
                  shiny
                  onPress={() => {
                    setAuthMode("signup");
                    transitionToStep(2);
                  }}
                />

                <View className="mt-4 flex-row items-center justify-center">
                  <Text className="font-sans text-sm text-ink-secondary">
                    Already have a family archive?{" "}
                  </Text>
                  <Pressable
                    onPress={() => {
                      triggerHaptic("selection");
                      setAuthMode("signin");
                      transitionToStep(7);
                    }}
                  >
                    <Text className="font-sans-bold text-sm text-ochre">
                      Sign in
                    </Text>
                  </Pressable>
                </View>

                <View className="mt-2.5 flex-row items-center justify-center">
                  <Text className="font-sans text-xs text-ink-muted">
                    Invited to a child’s archive?{" "}
                  </Text>
                  <Pressable
                    onPress={() => {
                      triggerHaptic("selection");
                      router.push("/join-archive?unauthenticated=true" as any);
                    }}
                  >
                    <Text className="font-sans-semibold text-xs text-ink underline">
                      Join with code
                    </Text>
                  </Pressable>
                </View>
              </Animated.View>
            </Animated.View>
          ) : null}

          {/* =============================================================== */}
          {/* STEP 2: CHILD'S NAME (DEDICATED SCREEN)                         */}
          {/* =============================================================== */}
          {step === 2 ? (
            <Animated.View
              key="step-2"
              entering={stepEntering}
              exiting={stepExiting}
              style={[
                StyleSheet.absoluteFill,
                {
                  paddingTop: topHeaderOffset + 10,
                  paddingBottom: bottomSafePadding,
                },
              ]}
              className="justify-between px-6"
            >
              <View>
                {/* Warm Editorial Emblem */}
                <Animated.View
                  entering={FadeInDown.delay(60)
                    .duration(440)
                    .easing(LUXURY_EASING)}
                  className="mb-4 items-center"
                >
                  <View className="h-14 w-14 items-center justify-center rounded-full border border-stone-line bg-ochre-soft">
                    <Sparkles size={24} color={ArchiveColors.ochre} />
                  </View>
                </Animated.View>

                {/* Headline & Subtitle */}
                <Animated.View
                  entering={FadeInDown.delay(120)
                    .duration(440)
                    .easing(LUXURY_EASING)}
                >
                  <Text className="text-center font-serif text-[28px] leading-[36px] text-ink mb-2.5">
                    What is your little{"\n"}one’s name?
                  </Text>
                  <Text className="text-center font-sans text-sm leading-[21px] text-ink-secondary px-3 mb-7">
                    This archive will carry {pronouns.possessive} name across every chapter, voice
                    note, and milestone.
                  </Text>
                </Animated.View>

                {/* Reusable AppInput Component */}
                <Animated.View
                  entering={FadeInDown.delay(180)
                    .duration(440)
                    .easing(LUXURY_EASING)}
                >
                  <AppInput
                    label="FIRST NAME OR NICKNAME"
                    inputStyle="editorial"
                    value={childName}
                    onChangeText={setChildName}
                    placeholder="e.g., Shindara"
                    autoCapitalize="words"
                    returnKeyType="done"
                    containerClassName="mb-3.5"
                  />
                </Animated.View>

                {/* Child Gender Selector */}
                <Animated.View
                  entering={FadeInDown.delay(210)
                    .duration(440)
                    .easing(LUXURY_EASING)}
                  className="mb-5 flex-row"
                >
                  <Pressable
                    onPress={() => {
                      triggerHaptic("selection");
                      setChildGender("girl");
                    }}
                    className={`flex-1 mr-2 flex-row items-center justify-center rounded-2xl border py-3 px-3 active:opacity-85 ${
                      childGender === "girl"
                        ? "border-ochre bg-ochre-soft"
                        : "border-stone-line bg-surface"
                    }`}
                  >
                    <Text
                      className={`font-sans-bold text-xs ${
                        childGender === "girl" ? "text-ochre" : "text-ink-secondary"
                      }`}
                    >
                      Daughter (She / Her)
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      triggerHaptic("selection");
                      setChildGender("boy");
                    }}
                    className={`flex-1 flex-row items-center justify-center rounded-2xl border py-3 px-3 active:opacity-85 ${
                      childGender === "boy"
                        ? "border-ochre bg-ochre-soft"
                        : "border-stone-line bg-surface"
                    }`}
                  >
                    <Text
                      className={`font-sans-bold text-xs ${
                        childGender === "boy" ? "text-ochre" : "text-ink-secondary"
                      }`}
                    >
                      Son (He / Him)
                    </Text>
                  </Pressable>
                </Animated.View>

                {/* Live Heirloom Book Crest Preview Card */}
                <Animated.View
                  entering={FadeInDown.delay(240)
                    .duration(460)
                    .easing(LUXURY_EASING)}
                  className="items-center rounded-3xl border border-stone-line bg-ochre-soft px-5 py-5"
                >
                  <View className="mb-2 flex-row items-center">
                    <BookOpen size={13} color={ArchiveColors.ochre} />
                    <Text className="ml-1.5 font-mono-medium text-[10px] uppercase tracking-[1.8px] text-ochre">
                      VOLUME I · PERSONAL ARCHIVE
                    </Text>
                  </View>

                  <Text className="text-center font-serif text-[22px] text-ink">
                    The Story of{" "}
                    <Text className="font-serif-italic text-ochre">
                      {displayName}
                    </Text>
                  </Text>

                  <Text className="mt-1.5 text-center font-sans text-xs text-ink-secondary">
                    A private twenty-year childhood keepsake
                  </Text>
                </Animated.View>
              </View>

              <Animated.View
                entering={FadeInDown.delay(300)
                  .duration(440)
                  .easing(LUXURY_EASING)}
              >
                <AppButton
                  label="Continue"
                  shiny
                  disabled={!childName.trim()}
                  onPress={() => transitionToStep(3)}
                />
              </Animated.View>
            </Animated.View>
          ) : null}

          {/* =============================================================== */}
          {/* STEP 3: WHO IS DOCUMENTING IT? (2 OPTIONS + INVITE FOOTNOTE)    */}
          {/* =============================================================== */}
          {step === 3 ? (
            <Animated.View
              key="step-3"
              entering={stepEntering}
              exiting={stepExiting}
              style={[
                StyleSheet.absoluteFill,
                {
                  paddingTop: topHeaderOffset + 10,
                  paddingBottom: bottomSafePadding,
                },
              ]}
              className="justify-between px-6"
            >
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 16 }}
              >
                <Animated.View
                  entering={FadeInDown.delay(70)
                    .duration(440)
                    .easing(LUXURY_EASING)}
                >
                  <Text className="text-center font-serif text-[28px] leading-[36px] text-ink mb-2.5">
                    Who is preserving{"\n"}
                    <Text className="font-serif-italic text-ochre">
                      {displayName}’s
                    </Text>{" "}
                    story?
                  </Text>
                  <Text className="text-center font-sans text-sm leading-[21px] text-ink-secondary px-2 mb-7">
                    Every memory and voice clip records whose heart and
                    perspective it was captured through.
                  </Text>
                </Animated.View>

                {[
                  {
                    id: "dad" as const,
                    badge: "FATHER’S PERSPECTIVE",
                    title: `I’m ${pronouns.possessive} Father`,
                    subtitle: `Told through Dad’s eyes — weekend outings, quiet talks, and the pride of watching ${pronouns.object} grow.`,
                    icon: User,
                  },
                  {
                    id: "mom" as const,
                    badge: "MOTHER’S PERSPECTIVE",
                    title: `I’m ${pronouns.possessive} Mother`,
                    subtitle:
                      "Told through Mom’s eyes — everyday magic, tender routines, and the little things only Mom notices.",
                    icon: Heart,
                  },
                ].map((option, idx) => {
                  const IconComponent = option.icon;
                  const isSelected = selectedRole === option.id;

                  return (
                    <Animated.View
                      key={option.id}
                      entering={FadeInDown.delay(140 + idx * 75)
                        .duration(450)
                        .easing(LUXURY_EASING)}
                    >
                      <Pressable
                        onPress={() => {
                          triggerHaptic("selection");
                          setSelectedRole(option.id);
                        }}
                        className={`mb-4 rounded-3xl border bg-surface p-5 shadow-sm active:opacity-90 ${
                          isSelected ? "border-ochre" : "border-stone-line"
                        }`}
                      >
                        <View className="flex-row items-start">
                          <View
                            className={`mr-4 h-12 w-12 items-center justify-center rounded-2xl ${
                              isSelected ? "bg-ochre-soft" : "bg-sand"
                            }`}
                          >
                            <IconComponent
                              size={21}
                              color={
                                isSelected
                                  ? ArchiveColors.ochre
                                  : ArchiveColors.inkSecondary
                              }
                            />
                          </View>

                          <View className="flex-1 pr-2">
                            <Text className="font-mono-medium text-[10px] uppercase tracking-[1.4px] text-ochre mb-1">
                              {option.badge}
                            </Text>
                            <Text className="font-serif text-xl text-ink">
                              {option.title}
                            </Text>
                            <Text className="mt-1.5 font-sans text-xs leading-[18px] text-ink-secondary">
                              {option.subtitle}
                            </Text>
                          </View>

                          <View
                            className={`mt-1 h-6 w-6 items-center justify-center rounded-full border ${
                              isSelected
                                ? "border-ochre bg-ochre"
                                : "border-stone-line bg-canvas"
                            }`}
                          >
                            {isSelected ? (
                              <Check
                                size={13}
                                color={ArchiveColors.cream}
                                strokeWidth={3}
                              />
                            ) : null}
                          </View>
                        </View>
                      </Pressable>
                    </Animated.View>
                  );
                })}

                {/* Footnote about inviting the other parent later */}
                <Animated.View
                  entering={FadeInDown.delay(300)
                    .duration(450)
                    .easing(LUXURY_EASING)}
                  className="mt-1 flex-row items-center rounded-2xl border border-stone-line bg-ochre-soft px-4 py-3.5"
                >
                  <View className="mr-3 h-9 w-9 items-center justify-center rounded-full bg-surface">
                    <Users size={16} color={ArchiveColors.ochre} />
                  </View>
                  <Text className="flex-1 font-sans text-xs leading-[18px] text-ink-secondary">
                    <Text className="font-sans-semibold text-ink">
                      Building this together?{" "}
                    </Text>
                    You can invite{" "}
                    {selectedRole === "dad"
                      ? `${pronouns.possessive} Mother`
                      : `${pronouns.possessive} Father`}{" "}
                    anytime inside the app so both perspectives live in one
                    shared archive.
                  </Text>
                </Animated.View>
              </ScrollView>

              <Animated.View
                entering={FadeInDown.delay(350)
                  .duration(440)
                  .easing(LUXURY_EASING)}
              >
                <AppButton
                  label="Continue"
                  shiny
                  onPress={() => transitionToStep(4)}
                />
              </Animated.View>
            </Animated.View>
          ) : null}

          {/* =============================================================== */}
          {/* STEP 4: PARENT'S NAME ("WHAT SHOULD WE CALL YOU?")              */}
          {/* =============================================================== */}
          {step === 4 ? (
            <Animated.View
              key="step-4"
              entering={stepEntering}
              exiting={stepExiting}
              style={[
                StyleSheet.absoluteFill,
                {
                  paddingTop: topHeaderOffset + 10,
                  paddingBottom: bottomSafePadding,
                },
              ]}
              className="justify-between px-6"
            >
              <View>
                {/* Warm Circular Avatar Badge (Matching Reference Screenshot 1) */}
                <Animated.View
                  entering={FadeInDown.delay(60)
                    .duration(440)
                    .easing(LUXURY_EASING)}
                  className="mb-4 items-center"
                >
                  <View className="h-16 w-16 items-center justify-center rounded-full border border-stone-line bg-ochre-soft">
                    <User size={28} color={ArchiveColors.ochre} />
                  </View>
                </Animated.View>

                {/* Headline & Subtitle */}
                <Animated.View
                  entering={FadeInDown.delay(120)
                    .duration(440)
                    .easing(LUXURY_EASING)}
                >
                  <Text className="text-center font-serif text-[28px] leading-[36px] text-ink mb-2.5">
                    What should we{"\n"}call you?
                  </Text>
                  <Text className="text-center font-sans text-sm leading-[21px] text-ink-secondary px-3 mb-7">
                    We’d love to make your experience and every story you write
                    for {displayName} feel personal.
                  </Text>
                </Animated.View>

                {/* Same Rounded Heirloom Card AppInput as Step 2 */}
                <Animated.View
                  entering={FadeInDown.delay(180)
                    .duration(440)
                    .easing(LUXURY_EASING)}
                >
                  <AppInput
                    label={`YOUR NAME OR NICKNAME (${roleLabel.toUpperCase()})`}
                    inputStyle="editorial"
                    value={parentName}
                    onChangeText={setParentName}
                    placeholder={
                      selectedRole === "dad"
                        ? "e.g., Emmanuel or Baba"
                        : "e.g., Adesuwa or Mama"
                    }
                    autoCapitalize="words"
                    returnKeyType="done"
                    containerClassName="mb-5"
                  />
                </Animated.View>

                {/* Live Story Byline Preview Card */}
                <Animated.View
                  entering={FadeInDown.delay(240)
                    .duration(460)
                    .easing(LUXURY_EASING)}
                  className="items-center rounded-3xl border border-stone-line bg-ochre-soft px-5 py-4"
                >
                  <View className="mb-1.5 flex-row items-center">
                    <Feather size={13} color={ArchiveColors.ochre} />
                    <Text className="ml-1.5 font-mono-medium text-[10px] uppercase tracking-[1.6px] text-ochre">
                      MEMORY BYLINE PREVIEW
                    </Text>
                  </View>

                  <Text className="text-center font-serif text-lg text-ink">
                    Captured by{" "}
                    <Text className="font-serif-italic text-ochre">
                      {displayParentName}
                    </Text>{" "}
                    · {roleLabel}
                  </Text>

                  <Text className="mt-1 text-center font-sans text-xs text-ink-secondary">
                    Stamped on your notes, voice recordings, and letters to{" "}
                    {displayName}
                  </Text>
                </Animated.View>
              </View>

              <Animated.View
                entering={FadeInDown.delay(300)
                  .duration(440)
                  .easing(LUXURY_EASING)}
              >
                <AppButton
                  label="Continue"
                  shiny
                  onPress={() => transitionToStep(5)}
                />
              </Animated.View>
            </Animated.View>
          ) : null}

          {/* =============================================================== */}
          {/* STEP 5: INTERACTIVE CALENDAR PICKER                             */}
          {/* =============================================================== */}
          {step === 5 ? (
            <Animated.View
              key="step-5"
              entering={stepEntering}
              exiting={stepExiting}
              style={[
                StyleSheet.absoluteFill,
                {
                  paddingTop: topHeaderOffset + 6,
                  paddingBottom: bottomSafePadding,
                },
              ]}
              className="justify-between px-6"
            >
              <View>
                <Animated.View
                  entering={FadeInDown.delay(80)
                    .duration(440)
                    .easing(LUXURY_EASING)}
                >
                  <Text className="text-center font-serif text-[28px] leading-[36px] text-ink mb-2">
                    When was {displayName} born?
                  </Text>
                  <Text className="text-center font-sans text-sm text-ink-secondary mb-5">
                    We use {pronouns.possessive} birth date to stamp every memory with {pronouns.possessive} exact
                    age.
                  </Text>
                </Animated.View>

                {/* Reusable DateCalendarPicker Component */}
                <Animated.View
                  entering={FadeInDown.delay(150)
                    .duration(460)
                    .easing(LUXURY_EASING)}
                >
                  <DateCalendarPicker
                    value={birthDate}
                    onChange={setBirthDate}
                    showAgeBanner
                    bannerPrefix="Born"
                  />
                </Animated.View>
              </View>

              <Animated.View
                entering={FadeInDown.delay(230)
                  .duration(440)
                  .easing(LUXURY_EASING)}
              >
                <AppButton
                  label="Confirm Birth Date"
                  shiny
                  onPress={() => transitionToStep(6)}
                />
              </Animated.View>
            </Animated.View>
          ) : null}

          {/* =============================================================== */}
          {/* STEP 6: MERGED CONNECTED MEMORIES & 20-YEAR PERMANENCE          */}
          {/* =============================================================== */}
          {step === 6 ? (
            <Animated.View
              key="step-6"
              entering={stepEntering}
              exiting={stepExiting}
              style={[
                StyleSheet.absoluteFill,
                {
                  paddingTop: topHeaderOffset + 2,
                  paddingBottom: bottomSafePadding,
                },
              ]}
              className="justify-between px-6"
            >
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 12 }}
              >
                <Animated.View
                  entering={FadeInDown.delay(60)
                    .duration(460)
                    .easing(LUXURY_EASING)}
                  className="mb-4 h-48 w-full overflow-hidden rounded-[28px] border border-stone-line bg-sand shadow-sm"
                >
                  <Image
                    source={ArchiveAssets.onboarding.connected}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    priority="high"
                  />
                </Animated.View>

                <Animated.View
                  entering={FadeInDown.delay(120)
                    .duration(450)
                    .easing(LUXURY_EASING)}
                  className="items-center"
                >
                  <Text className="text-center font-serif text-[26px] leading-[32px] text-ink">
                    Connected for{" "}
                    <Text className="font-serif-italic text-ochre">
                      20+ Years
                    </Text>
                  </Text>

                  <Text className="mt-1.5 text-center font-sans text-xs leading-[19px] text-ink-secondary px-2">
                    When {displayName} explores a family outing years from now,{" "}
                    {pronouns.subject} won’t just see isolated photos—{pronouns.subject}’ll hear {pronouns.possessive} voice
                    {" "}calling {pronouns.possessive} first strawberry ice cream “pink cold clouds”
                    right inside that day’s story.
                  </Text>
                </Animated.View>

                {/* 3 Permanence Pillars Merged Cleanly */}
                <View className="mt-4">
                  {[
                    {
                      title: "Exact Age on Every Moment",
                      body: `Automatically stamped down to the day (${liveAgeLabel} today).`,
                    },
                    {
                      title: "Safe, Private & Invite-Only",
                      body: "Protected by FaceID & private storage—zero public links or ads.",
                    },
                    {
                      title: "Dual-Truth Permanent Format",
                      body: "Original media + human-readable Markdown that outlives any app.",
                    },
                  ].map((item, idx) => (
                    <Animated.View
                      key={item.title}
                      entering={FadeInDown.delay(180 + idx * 60)
                        .duration(440)
                        .easing(LUXURY_EASING)}
                      className="mb-2.5 flex-row items-center rounded-2xl border border-stone-line bg-surface px-3.5 py-3"
                    >
                      <View className="mr-3 h-6 w-6 items-center justify-center rounded-full bg-ochre">
                        <Check
                          size={13}
                          color={ArchiveColors.cream}
                          strokeWidth={3}
                        />
                      </View>
                      <View className="flex-1">
                        <Text className="font-sans-bold text-xs text-ink">
                          {item.title}
                        </Text>
                        <Text className="mt-0.5 font-sans text-[11px] leading-[15px] text-ink-secondary">
                          {item.body}
                        </Text>
                      </View>
                    </Animated.View>
                  ))}
                </View>
              </ScrollView>

              <Animated.View
                entering={FadeInDown.delay(340)
                  .duration(440)
                  .easing(LUXURY_EASING)}
              >
                <AppButton
                  label="Continue"
                  shiny
                  onPress={() => {
                    setAuthMode("signup");
                    transitionToStep(7);
                  }}
                />
              </Animated.View>
            </Animated.View>
          ) : null}

          {/* =============================================================== */}
          {/* STEP 7: "ONE LAST STEP" AUTH SCREEN (MATCHING SCREENSHOT 2)     */}
          {/* =============================================================== */}
          {step === 7 ? (
            <Animated.View
              key="step-7"
              entering={stepEntering}
              exiting={stepExiting}
              style={[
                StyleSheet.absoluteFill,
                {
                  paddingTop: topHeaderOffset + 4,
                  paddingBottom: bottomSafePadding,
                },
              ]}
              className="px-6"
            >
              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{
                  paddingBottom: 20,
                  flexGrow: 1,
                  justifyContent: "space-between",
                }}
              >
                <View>
                  {/* Circular Shield Emblem (Matching Screenshot 2) */}
                  <Animated.View
                    entering={FadeInDown.delay(60)
                      .duration(440)
                      .easing(LUXURY_EASING)}
                    className="mb-3.5 items-center"
                  >
                    <View className="h-16 w-16 items-center justify-center rounded-full border border-stone-line bg-ochre-soft">
                      <ShieldCheck size={30} color={ArchiveColors.ochre} />
                    </View>
                  </Animated.View>

                  {/* Headline & Subtitle */}
                  <Animated.View
                    entering={FadeInDown.delay(110)
                      .duration(440)
                      .easing(LUXURY_EASING)}
                  >
                    <Text className="text-center font-serif text-[28px] leading-[34px] text-ink mb-6">
                      {authMode === "signup" ? "One last step" : "Welcome back"}
                    </Text>
                
                  </Animated.View>

                  {/* Email & Password Stacked Heirloom Inputs */}
                  <Animated.View
                    entering={FadeInDown.delay(170)
                      .duration(440)
                      .easing(LUXURY_EASING)}
                  >
                    <AppInput
                      label="EMAIL ADDRESS"
                      value={email}
                      onChangeText={(val) => {
                        setEmail(val);
                        if (emailError) setEmailError("");
                      }}
                      placeholder="you@example.com"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      errorText={emailError}
                      containerClassName="mb-3.5"
                    />

                    <AppInput
                      label="PASSWORD"
                      value={password}
                      onChangeText={(val) => {
                        setPassword(val);
                        if (passwordError) setPasswordError("");
                      }}
                      placeholder="At least 6 characters"
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      autoCorrect={false}
                      errorText={passwordError}
                      containerClassName="mb-4"
                      rightElement={
                        <Pressable
                          onPress={() => {
                            triggerHaptic("selection");
                            setShowPassword((prev) => !prev);
                          }}
                          hitSlop={10}
                        >
                          {showPassword ? (
                            <EyeOff
                              size={18}
                              color={ArchiveColors.inkSecondary}
                            />
                          ) : (
                            <Eye size={18} color={ArchiveColors.inkSecondary} />
                          )}
                        </Pressable>
                      }
                    />

                    <AppButton
                      label={
                        authMode === "signup" ? "Create account" : "Sign in"
                      }
                      shiny
                      haptic="success"
                      loading={isSubmitting}
                      onPress={completeOnboardingAndEnterArchive}
                    />
                  </Animated.View>

                  {/* "or" Divider */}
                  <Animated.View
                    entering={FadeInDown.delay(240)
                      .duration(440)
                      .easing(LUXURY_EASING)}
                    className="my-5 flex-row items-center"
                  >
                    <View className="h-[1px] flex-1 bg-stone-line" />
                    <Text className="mx-4 font-sans text-xs text-ink-muted">
                      or
                    </Text>
                    <View className="h-[1px] flex-1 bg-stone-line" />
                  </Animated.View>

                  {/* Sign in with Apple & Sign in with Google Pill Buttons */}
                  <Animated.View
                    entering={FadeInDown.delay(300)
                      .duration(440)
                      .easing(LUXURY_EASING)}
                  >
                    <AppButton
                      label="Sign in with Apple"
                      variant="secondary"
                      leftIcon={<AppleLogoIcon />}
                      className="mb-3"
                      onPress={completeOnboardingAndEnterArchive}
                    />

                    <AppButton
                      label="Sign in with Google"
                      variant="secondary"
                      leftIcon={<GoogleLogoIcon />}
                      onPress={completeOnboardingAndEnterArchive}
                    />
                  </Animated.View>
                </View>

                {/* Bottom Mode Toggle ("Already have an account? Sign in" / "Create account") */}
                <Animated.View
                  entering={FadeInDown.delay(360)
                    .duration(440)
                    .easing(LUXURY_EASING)}
                  className="mt-5 items-center"
                >
                  <Pressable
                    onPress={() => {
                      triggerHaptic("selection");
                      setEmailError("");
                      setPasswordError("");
                      setAuthMode((prev) =>
                        prev === "signup" ? "signin" : "signup"
                      );
                    }}
                    className="py-1"
                  >
                    <Text className="font-sans text-sm text-ink-secondary">
                      {authMode === "signup"
                        ? "Already have a family archive? "
                        : "Starting a new archive? "}
                      <Text className="font-sans-bold text-ochre">
                        {authMode === "signup" ? "Sign in" : "Create account"}
                      </Text>
                    </Text>
                  </Pressable>
                </Animated.View>
              </ScrollView>
            </Animated.View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

export default function Index() {
  const isAuthenticated = useSelector(
    (state: RootState) => state.globalAuth.isAuthenticated
  );

  if (isAuthenticated) {
    return <Redirect href="/(tabs)/home" />;
  }

  return <OnboardingScreen />;
}
