import React, { useEffect, useId, useState } from "react";
import {
  DimensionValue,
  LayoutChangeEvent,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { ArchiveColors } from "../../constants/theme";

export interface SkeletonProps {
  width?: DimensionValue;
  height?: DimensionValue;
  borderRadius?: number;
  /** Adds a bright, liquid-glass specular shimmer sweep */
  shiny?: boolean;
  className?: string;
  style?: ViewStyle;
}

export function Skeleton({
  width = "100%",
  height = 18,
  borderRadius = 12,
  shiny = true,
  className = "",
  style,
}: SkeletonProps) {
  const [containerWidth, setContainerWidth] = useState(320);
  const rawId = useId();
  const gradId = `sk_grad_${rawId.replace(/[^a-zA-Z0-9]/g, "")}`;

  // 1. Shimmer beam translation
  const shimmerProgress = useSharedValue(-1);

  // 2. Subtle rhythmic pulse of the base
  const pulseOpacity = useSharedValue(0.92);

  useEffect(() => {
    if (shiny) {
      shimmerProgress.value = withRepeat(
        withTiming(1.6, {
          duration: 1400,
          easing: Easing.bezier(0.25, 0.1, 0.25, 1),
        }),
        -1,
        false,
      );
    }
    pulseOpacity.value = withRepeat(
      withTiming(1, {
        duration: 900,
        easing: Easing.inOut(Easing.ease),
      }),
      -1,
      true,
    );
  }, [shiny, shimmerProgress, pulseOpacity]);

  const animatedShimmerStyle = useAnimatedStyle(() => {
    const sweepRange = containerWidth * 1.8;
    return {
      transform: [
        {
          translateX: shimmerProgress.value * sweepRange,
        },
        { rotate: "22deg" },
      ],
    };
  });

  const animatedContainerStyle = useAnimatedStyle(() => ({
    opacity: pulseOpacity.value,
  }));

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - containerWidth) > 5) {
      setContainerWidth(w);
    }
  };

  return (
    <Animated.View
      onLayout={onLayout}
      className={`relative overflow-hidden ${className}`}
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: "#E2D7C3",
          borderColor: "#D6CABC",
          borderWidth: 1,
        },
        animatedContainerStyle,
        style,
      ]}
    >
      {/* Animated Glossy Specular Beam */}
      {shiny ? (
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              width: "220%",
              height: "220%",
              top: "-60%",
              left: "-60%",
            },
            animatedShimmerStyle,
          ]}
        >
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
                <Stop offset="30%" stopColor="#FFFFFF" stopOpacity="0.08" />
                <Stop offset="50%" stopColor="#FFFDF7" stopOpacity="0.75" />
                <Stop offset="70%" stopColor="#FFFFFF" stopOpacity="0.08" />
                <Stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect
              x="0"
              y="0"
              width="100%"
              height="100%"
              fill={`url(#${gradId})`}
            />
          </Svg>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

/**
 * Skeleton silhouette matching MinimalMemoryCard on Home timeline
 */
export function MemoryCardSkeleton() {
  return (
    <View className="mb-8">
      {/* Media Card Placeholder */}
      <Skeleton height={250} borderRadius={26} className="mb-3.5 w-full" />

      {/* Chapter Title */}
      <Skeleton height={26} width="78%" borderRadius={10} className="mb-2.5" />

      {/* Short Story Preview Lines */}
      <Skeleton height={15} width="95%" borderRadius={8} className="mb-2" />
      <Skeleton height={15} width="62%" borderRadius={8} className="mb-3.5" />

      {/* Metadata Pill */}
      <View className="flex-row items-center justify-between">
        <Skeleton height={14} width={140} borderRadius={8} />
        <Skeleton height={22} width={86} borderRadius={999} />
      </View>
    </View>
  );
}

/**
 * Skeleton silhouette matching MemoryDetailScreen
 */
export function MemoryDetailSkeleton() {
  return (
    <View className="flex-1 px-5 pt-16">
      {/* Top Badge & Date */}
      <View className="mb-4 flex-row items-center justify-between">
        <Skeleton height={26} width={115} borderRadius={999} />
        <Skeleton height={15} width={95} borderRadius={8} />
      </View>

      {/* Memory Title */}
      <Skeleton height={34} width="85%" borderRadius={10} className="mb-2" />
      <Skeleton height={34} width="52%" borderRadius={10} className="mb-4" />

      {/* Location / Storyteller Meta */}
      <View className="mb-6 flex-row items-center gap-3">
        <Skeleton height={18} width={125} borderRadius={8} />
        <Skeleton height={18} width={85} borderRadius={8} />
      </View>

      {/* Main Media Hero */}
      <Skeleton height={290} borderRadius={32} className="mb-6 w-full" />

      {/* Quote / Narrative Callout */}
      <View className="rounded-3xl border border-stone-line bg-surface p-5">
        <Skeleton height={22} width="90%" borderRadius={8} className="mb-2" />
        <Skeleton height={22} width="70%" borderRadius={8} className="mb-3.5" />
        <Skeleton height={14} width="40%" borderRadius={6} />
      </View>
    </View>
  );
}

/**
 * Skeleton silhouette matching Chapter rows in the Capture selection sheet
 */
export function ChapterItemSkeleton() {
  return (
    <View className="mb-2.5 flex-row items-center justify-between rounded-2xl border border-stone-line bg-surface p-4">
      <View className="flex-1 pr-3">
        <Skeleton height={20} width="68%" borderRadius={8} className="mb-2" />
        <Skeleton height={13} width="42%" borderRadius={6} />
      </View>
      <Skeleton height={26} width={26} borderRadius={999} />
    </View>
  );
}
