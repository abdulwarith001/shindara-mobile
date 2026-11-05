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
  FadeInDown,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { Sparkles } from "lucide-react-native";
import { useSelector } from "react-redux";
import { RootState } from "../store/store";
import { AppButton, triggerHaptic } from "../components/ui/Button";
import { ArchiveColors } from "../constants/theme";

function ConfettiParticle({ index }: { index: number }) {
  const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = useWindowDimensions();

  const startX = useMemo(() => Math.random() * SCREEN_WIDTH, [SCREEN_WIDTH]);
  const swayX = useMemo(() => (Math.random() - 0.5) * 160, []);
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
      (index % 15) * 35,
      withTiming(1, {
        duration: 2600 + (index % 6) * 240,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      })
    );
  }, [index, progress]);

  const animatedStyle = useAnimatedStyle(() => {
    const translateY = interpolate(progress.value, [0, 1], [-40, SCREEN_HEIGHT + 40]);
    const translateX = startX + Math.sin(progress.value * Math.PI * 4) * swayX;
    const rotate = `${progress.value * 720}deg`;
    const opacity = interpolate(progress.value, [0, 0.08, 0.85, 1], [0, 1, 1, 0]);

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

export default function WelcomeSuccessScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const child = useSelector((state: RootState) => state.globalAuth.activeChild);

  const scale = useSharedValue(0.6);

  useEffect(() => {
    triggerHaptic("success");
    scale.value = withSpring(1, { damping: 12, stiffness: 130 });
  }, [scale]);

  const avatarAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handleEnterArchive = () => {
    triggerHaptic("success");
    router.replace("/(tabs)/home");
  };

  const childName = child?.firstName || "Your Keepsake";
  const relationshipType = child?.relationshipType || "child";

  return (
    <View className="flex-1 bg-canvas items-center justify-center px-6">
      {/* 46 Confetti Particles Falling */}
      {Array.from({ length: 46 }).map((_, i) => (
        <ConfettiParticle key={i} index={i} />
      ))}

      {/* Main Celebration Content */}
      <View
        style={{
          paddingTop: insets.top,
          paddingBottom: insets.bottom + 20,
        }}
        className="w-full max-w-sm items-center"
      >
        {/* Child Avatar with Spring Entrance & Gold Trim */}
        <Animated.View style={avatarAnimatedStyle} className="relative mb-6">
          {child?.avatarUrl || child?.avatarUri ? (
            <View
              style={{
                width: 120,
                height: 120,
                borderRadius: 60,
                overflow: "hidden",
                borderWidth: 4,
                borderColor: ArchiveColors.ochre,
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
            <View className="h-28 w-28 items-center justify-center rounded-full border-4 border-ochre bg-sand shadow-lg shadow-ochre/20">
              <Text className="font-serif text-5xl font-normal text-ochre">
                {child?.firstName ? child.firstName.charAt(0) : "S"}
              </Text>
            </View>
          )}

          {/* Gold Sparkle Badge */}
          <View className="absolute bottom-0 right-0 h-9 w-9 items-center justify-center rounded-full border-2 border-surface bg-ochre shadow-xs">
            <Sparkles size={17} color="#FFFFFF" />
          </View>
        </Animated.View>

        {/* Celebratory Typography */}
        <Animated.View
          entering={FadeInDown.delay(180).duration(420)}
          className="items-center px-2"
        >
          <Text className="font-serif text-[32px] leading-[38px] text-ink text-center tracking-tight">
            Your Keepsake Is Ready
          </Text>

          <Text className="mt-3 text-center font-sans text-sm text-ink-secondary leading-relaxed px-3">
            {relationshipType === "partner" ? (
              <>
                The first chapter of your shared keepsake with{" "}
                <Text className="font-sans-bold text-ink">{childName}</Text> is
                now ready to be preserved.
              </>
            ) : relationshipType === "friend" ? (
              <>
                The first chapter of your friendship keepsake with{" "}
                <Text className="font-sans-bold text-ink">{childName}</Text> is
                now ready to be preserved.
              </>
            ) : relationshipType === "self" ? (
              <>
                The first chapter of your personal life archive is now ready to
                be preserved.
              </>
            ) : (
              <>
                The first chapter of{" "}
                <Text className="font-sans-bold text-ink">{childName}’s</Text>{" "}
                life archive is now ready to be preserved.
              </>
            )}
          </Text>
        </Animated.View>

        {/* Luxury CTA Button */}
        <Animated.View
          entering={FadeInDown.delay(320).duration(420)}
          className="w-full mt-10"
        >
          <AppButton
            label={`Open ${childName}’s Keepsake`}
            variant="primary"
            size="lg"
            shiny
            haptic="success"
            onPress={handleEnterArchive}
          />
        </Animated.View>
      </View>
    </View>
  );
}

