import * as Haptics from "expo-haptics";
import React, { useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  GestureResponderEvent,
  Platform,
  Pressable,
  PressableProps,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { ArchiveColors } from "../../constants/theme";

export type ButtonVariant = "primary" | "ochre" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";
export type HapticFeedbackType =
  | boolean
  | "light"
  | "medium"
  | "heavy"
  | "selection"
  | "success";

export interface AppButtonProps extends Omit<PressableProps, "children"> {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  loading?: boolean;
  fullWidth?: boolean;
  /** Adds a 3D top specular gloss + animated diagonal shimmer sweep */
  shiny?: boolean;
  /**
   * Controls tactile haptic feedback on press.
   * Defaults to `"medium"` (enabled). Pass `false` to disable, or choose a specific intensity.
   */
  haptic?: HapticFeedbackType;
  className?: string;
}

/**
 * Safely triggers native haptic feedback on iOS/Android.
 */
export function triggerHaptic(type: HapticFeedbackType = "medium") {
  if (!type || Platform.OS === "web") return;

  try {
    if (type === "selection") {
      void Haptics.selectionAsync();
      return;
    }
    if (type === "success") {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return;
    }
    if (type === "light") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      return;
    }
    if (type === "heavy") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      return;
    }
    // Default (`true` or `"medium"`)
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  } catch {
    // Gracefully ignore on unsupported devices
  }
}

const VARIANT_CONTAINER_CLASSES: Record<ButtonVariant, string> = {
  primary: "bg-espresso border border-espresso-soft",
  ochre: "bg-ochre border border-ochre",
  secondary: "bg-surface border border-stone-line",
  ghost: "bg-transparent border border-transparent",
  danger: "bg-red-600 border border-red-700/80",
};

const VARIANT_TEXT_CLASSES: Record<ButtonVariant, string> = {
  primary: "text-cream",
  ochre: "text-cream",
  secondary: "text-ink",
  ghost: "text-ochre",
  danger: "text-white",
};

const SIZE_CONTAINER_CLASSES: Record<ButtonSize, string> = {
  sm: "py-2.5 px-4",
  md: "py-3.5 px-5",
  lg: "py-4 px-6",
};

const SIZE_TEXT_CLASSES: Record<ButtonSize, string> = {
  sm: "text-xs",
  md: "text-sm",
  lg: "text-base",
};

export function AppButton({
  label,
  variant = "primary",
  size = "lg",
  leftIcon,
  rightIcon,
  loading = false,
  fullWidth = true,
  shiny = false,
  haptic = "medium",
  disabled,
  className = "",
  onPressIn,
  onPressOut,
  ...pressableProps
}: AppButtonProps) {
  const isDisabled = Boolean(disabled || loading);
  const shimmerAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!shiny || isDisabled) {
      shimmerAnim.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 1350,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.delay(1900),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );

    loop.start();
    return () => loop.stop();
  }, [shiny, isDisabled, shimmerAnim]);

  const translateX = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-220, 420],
  });

  const handlePressIn = (event: GestureResponderEvent) => {
    if (!isDisabled) {
      triggerHaptic(haptic);
      Animated.spring(scaleAnim, {
        toValue: 0.975,
        damping: 18,
        stiffness: 320,
        mass: 0.6,
        useNativeDriver: true,
      }).start();
    }
    onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      damping: 16,
      stiffness: 280,
      mass: 0.6,
      useNativeDriver: true,
    }).start();
    onPressOut?.(event);
  };

  return (
    <Animated.View
      style={{
        transform: [{ scale: scaleAnim }],
        width: fullWidth ? "100%" : undefined,
        alignSelf: fullWidth ? "stretch" : "flex-start",
      }}
    >
      <Pressable
        disabled={isDisabled}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        className={`relative overflow-hidden flex-row items-center justify-center rounded-full ${
          fullWidth ? "w-full" : "self-start"
        } ${VARIANT_CONTAINER_CLASSES[variant]} ${SIZE_CONTAINER_CLASSES[size]} ${
          isDisabled ? "opacity-50" : ""
        } ${className}`}
        {...pressableProps}
      >
        {/* 1. Static 3D Specular Top Sheen & Inner Rim when shiny=true */}
        {shiny && variant !== "ghost" ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="topGloss" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#FFFDF9" stopOpacity="0.22" />
                  <Stop offset="0.48" stopColor="#FFFDF9" stopOpacity="0.05" />
                  <Stop offset="0.52" stopColor="#000000" stopOpacity="0.0" />
                  <Stop offset="1" stopColor="#000000" stopOpacity="0.18" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#topGloss)" />
            </Svg>
          </View>
        ) : null}

        {/* 2. Animated Diagonal Shimmer Sweep when shiny=true */}
        {shiny && variant !== "ghost" ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.shimmerBeam,
              {
                transform: [{ translateX }, { rotate: "18deg" }],
              },
            ]}
          >
            <Svg width="110" height="140">
              <Defs>
                <LinearGradient id="beamGrad" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#FFF7E8" stopOpacity="0" />
                  <Stop offset="0.5" stopColor="#FFF7E8" stopOpacity="0.32" />
                  <Stop offset="1" stopColor="#FFF7E8" stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="110" height="140" fill="url(#beamGrad)" />
            </Svg>
          </Animated.View>
        ) : null}

        {loading ? (
          <ActivityIndicator
            size="small"
            color={
              variant === "secondary" || variant === "ghost"
                ? ArchiveColors.ink
                : ArchiveColors.cream
            }
          />
        ) : (
          <>
            {leftIcon ? <View className="mr-2">{leftIcon}</View> : null}
            <Text
              className={`font-sans-bold ${VARIANT_TEXT_CLASSES[variant]} ${SIZE_TEXT_CLASSES[size]}`}
            >
              {label}
            </Text>
            {rightIcon ? <View className="ml-2">{rightIcon}</View> : null}
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  shimmerBeam: {
    position: "absolute",
    top: -40,
    left: 0,
    width: 110,
    height: 140,
  },
});
