import { Image } from "expo-image";
import React, { useEffect, useMemo } from "react";
import {
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { Check, Sparkles } from "lucide-react-native";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";
import { AppButton, triggerHaptic } from "../components/ui/Button";

function ConfettiParticle({ index }: { index: number }) {
  const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = useWindowDimensions();

  const startX = useMemo(() => Math.random() * SCREEN_WIDTH, [SCREEN_WIDTH]);
  const swayX = useMemo(() => (Math.random() - 0.5) * 140, []);
  const color = useMemo(() => {
    const palette = [
      "#C5934B", // Ochre Gold
      "#10B981", // Emerald
      "#E0A899", // Rose Gold
      "#D4AF37", // Warm Gold
      "#A26D23", // Deep Ochre
      "#F2ECE1", // Sand Cream
    ];
    return palette[index % palette.length];
  }, [index]);

  const size = useMemo(() => 8 + (index % 4) * 3, [index]);
  const isCircle = index % 3 === 0;
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      (index % 15) * 40,
      withTiming(1, {
        duration: 2500 + (index % 6) * 250,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      })
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => {
    const translateY = interpolate(progress.value, [0, 1], [-40, SCREEN_HEIGHT + 40]);
    const translateX = startX + Math.sin(progress.value * Math.PI * 4) * swayX;
    const rotate = `${progress.value * 720}deg`;
    const opacity = interpolate(progress.value, [0, 0.1, 0.85, 1], [0, 1, 1, 0]);

    return {
      position: "absolute",
      top: 0,
      left: 0,
      transform: [{ translateX }, { translateY }, { rotate }],
      opacity,
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        animatedStyle,
        {
          width: size,
          height: isCircle ? size : size * 1.6,
          backgroundColor: color,
          borderRadius: isCircle ? 999 : 3,
        },
      ]}
    />
  );
}

export default function SwitchSuccessScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const child = useSelector((state: RootState) => state.globalAuth.activeChild);

  // Avatar scale animation
  const scale = useSharedValue(0.7);

  useEffect(() => {
    triggerHaptic("success");
    scale.value = withSpring(1, { damping: 12, stiffness: 140 });

    // Auto-advance to home after 2.8 seconds
    const timer = setTimeout(() => {
      router.replace("/(tabs)/home");
    }, 2800);

    return () => clearTimeout(timer);
  }, []);

  const avatarAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handleDismiss = () => {
    triggerHaptic("medium");
    router.replace("/(tabs)/home");
  };

  return (
    <View className="flex-1 bg-canvas items-center justify-center px-6">
      {/* 40 Confetti Particles */}
      {Array.from({ length: 42 }).map((_, i) => (
        <ConfettiParticle key={i} index={i} />
      ))}

      {/* Celebration Content */}
      <View
        style={{
          paddingTop: insets.top,
          paddingBottom: insets.bottom + 20,
        }}
        className="w-full max-w-sm items-center"
      >
    

        {/* Child Avatar with Spring Entrance */}
        <Animated.View style={avatarAnimatedStyle} className="relative mb-6">
          {child?.avatarUrl || child?.avatarUri ? (
            <View
              style={{
                width: 112,
                height: 112,
                borderRadius: 56,
                overflow: "hidden",
                borderWidth: 4,
                borderColor: "#C5934B",
                backgroundColor: "#F2ECE1",
              }}
            >
              <Image
                source={{ uri: (child.avatarUrl || child.avatarUri)! }}
                style={{ width: "100%", height: "100%" }}
                contentFit="cover"
              />
            </View>
          ) : (
            <View className="h-28 w-28 items-center justify-center rounded-full border-4 border-gold bg-sand/80 shadow-lg shadow-gold/20">
              <Text className="font-serif text-5xl font-normal text-gold">
                {child?.firstName ? child.firstName.charAt(0) : "C"}
              </Text>
            </View>
          )}

          {/* Emerald Checkmark Badge */}
          <View className="absolute bottom-0 right-0 h-8 w-8 items-center justify-center rounded-full border-2 border-surface bg-emerald-500 shadow-xs">
            <Check size={16} color="#FFFFFF" strokeWidth={3} />
          </View>
        </Animated.View>

        {/* Headline */}
        <Animated.View
          entering={FadeInDown.delay(200).duration(400)}
          className="items-center"
        >
          <Text className="font-serif text-3xl font-medium text-ink text-center tracking-tight">
            Switched to {child?.firstName || "Keepsake"}
          </Text>
          <Text className="mt-2 text-center font-sans text-sm text-ink-secondary leading-relaxed px-4">
            You are now viewing memories, voice recordings, and chapters for{" "}
            <Text className="font-semibold text-ink">
              {child?.firstName ? `${child.firstName}’s keepsake` : "this keepsake"}
            </Text>.
          </Text>
        </Animated.View>

        {/* Shiny Black Primary Button */}
        <Animated.View
          entering={FadeInDown.delay(350).duration(400)}
          className="w-full mt-10"
        >
          <AppButton
            label={`Open ${child?.firstName || "Child"}’s Archive`}
            variant="primary"
            size="lg"
            shiny
            onPress={handleDismiss}
          />
        </Animated.View>
      </View>
    </View>
  );
}

