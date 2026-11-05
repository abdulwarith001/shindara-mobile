import React, { useEffect, useMemo } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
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
import {
  Camera,
  CloudUpload,
  FileText,
  Film,
  Mic,
  Quote,
  Sparkles,
} from "lucide-react-native";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "../store/store";
import { setOutboxModalOpen } from "../slices/offlineOutboxSlice";
import { AppButton, triggerHaptic } from "../components/ui";
import { ArchiveColors } from "../constants/theme";
import { MomentKind } from "../data/types";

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
      "#8C6E54", // Umber Gold
    ];
    return palette[index % palette.length];
  }, [index]);

  const size = useMemo(() => 8 + (index % 4) * 3, [index]);
  const isCircle = index % 3 === 0;
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      (index % 16) * 35,
      withTiming(1, {
        duration: 2700 + (index % 6) * 220,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      }),
    );
  }, [index, progress]);

  const animatedStyle = useAnimatedStyle(() => {
    const translateY = interpolate(
      progress.value,
      [0, 1],
      [-50, SCREEN_HEIGHT + 50],
    );
    const translateX = startX + Math.sin(progress.value * Math.PI * 4) * swayX;
    const rotate = `${progress.value * 720}deg`;
    const opacity = interpolate(
      progress.value,
      [0, 0.08, 0.85, 1],
      [0, 1, 1, 0],
    );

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

export default function MomentSuccessScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dispatch = useDispatch();
  const params = useLocalSearchParams<{
    memoryId?: string;
    kind?: MomentKind;
    chapterTitle?: string;
    queuedOffline?: string;
  }>();

  const child = useSelector((state: RootState) => state.globalAuth.activeChild);
  const childName = child?.firstName || "Child";
  const chapterName = params.chapterTitle || "Chapter";
  const kind = params.kind || "quote";
  const isQueuedOffline = params.queuedOffline === "1";

  const scale = useSharedValue(0.5);

  useEffect(() => {
    triggerHaptic("success");
    scale.value = withSpring(1, { damping: 12, stiffness: 130 });
  }, [scale]);

  const badgeAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const KindIcon = useMemo(() => {
    switch (kind) {
      case "image":
        return Camera;
      case "video":
        return Film;
      case "audio":
        return Mic;
      case "quote":
        return Quote;
      case "text":
      default:
        return FileText;
    }
  }, [kind]);

  const kindLabel = useMemo(() => {
    switch (kind) {
      case "image":
        return "Photo Captured";
      case "video":
        return "Video Preserved";
      case "audio":
        return "Voice Clip Saved";
      case "quote":
        return "Quote Recorded";
      case "text":
      default:
        return "Story Preserved";
    }
  }, [kind]);

  const handleViewArchive = () => {
    triggerHaptic("selection");
    if (params.memoryId) {
      router.replace(`/memory/${params.memoryId}`);
    } else {
      router.replace("/(tabs)/home");
    }
  };

  const handleOpenPendingUploads = () => {
    triggerHaptic("selection");
    router.replace("/(tabs)/home");
    setTimeout(() => {
      dispatch(setOutboxModalOpen(true));
    }, 150);
  };

  const handleCaptureAnother = () => {
    triggerHaptic("light");
    router.replace("/(tabs)/capture");
  };

  return (
    <View className="flex-1 bg-canvas items-center justify-center px-6">
      {/* 48 Confetti Particles Falling Across Screen */}
      {Array.from({ length: 48 }).map((_, i) => (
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
        {/* Animated Badge */}
        <Animated.View style={badgeAnimatedStyle} className="relative mb-6">
          <View className="h-28 w-28 items-center justify-center rounded-full border-4 border-ochre bg-surface shadow-lg shadow-ochre/25">
            <KindIcon size={44} color={ArchiveColors.ochre} strokeWidth={2} />
          </View>

          {/* Sparkle or Cloud Badge */}
          <View className="absolute bottom-0 right-0 h-9 w-9 items-center justify-center rounded-full border-2 border-surface bg-ochre shadow-xs">
            {isQueuedOffline ? (
              <CloudUpload size={16} color="#FFFFFF" />
            ) : (
              <Sparkles size={16} color="#FFFFFF" />
            )}
          </View>
        </Animated.View>

        {/* Celebratory Typography */}
        <Animated.View
          entering={FadeInDown.delay(180).duration(420)}
          className="items-center px-2"
        >
          <Text className="font-mono text-[11px] uppercase tracking-[1.8px] text-ochre font-semibold mb-1">
            {isQueuedOffline ? `${kindLabel} • Offline Outbox` : kindLabel}
          </Text>

          <Text className="font-serif text-[32px] leading-[38px] text-ink text-center tracking-tight">
            {isQueuedOffline ? "Queued for Auto-Sync" : "Saved to Chapter"}
          </Text>

          <Text className="mt-3 text-center font-sans text-sm text-ink-secondary leading-relaxed px-4">
            {isQueuedOffline ? (
              <>
                Safely stored on your device for{" "}
                <Text className="font-sans-bold text-ink">“{chapterName}”</Text> in{" "}
                <Text className="font-sans-bold text-ink">{childName}’s</Text>{" "}
                keepsake. It will upload automatically in the background as soon as you reconnect.
              </>
            ) : (
              <>
                Safely woven into{" "}
                <Text className="font-sans-bold text-ink">“{chapterName}”</Text> in{" "}
                <Text className="font-sans-bold text-ink">{childName}’s</Text>{" "}
                keepsake.
              </>
            )}
          </Text>
        </Animated.View>

        {/* Action Buttons */}
        <Animated.View
          entering={FadeInDown.delay(340).duration(420)}
          className="w-full mt-10 gap-3"
        >
          <AppButton
            label="View Chapter"
            variant="primary"
            size="lg"
            shiny
            haptic="success"
            onPress={handleViewArchive}
          />

          {isQueuedOffline && (
            <AppButton
              label="View Pending Uploads"
              variant="secondary"
              size="lg"
              haptic="selection"
              onPress={handleOpenPendingUploads}
            />
          )}

          <AppButton
            label="Capture Another Moment"
            variant="secondary"
            size="lg"
            haptic="light"
            onPress={handleCaptureAnother}
          />
        </Animated.View>
      </View>
    </View>
  );
}

