import React, { forwardRef, useState } from "react";
import { Text, TextInput, TextInputProps, View } from "react-native";
import { ArchiveColors } from "../../constants/theme";

export interface AppInputProps extends TextInputProps {
  label?: string;
  inputStyle?: "editorial" | "body";
  helperText?: string;
  errorText?: string;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
  containerClassName?: string;
}

export const AppInput = forwardRef<
  React.ElementRef<typeof TextInput>,
  AppInputProps
>(function AppInput(
  {
    label,
    inputStyle = "body",
    helperText,
    errorText,
    leftIcon,
    rightElement,
    containerClassName = "",
    onFocus,
    onBlur,
    ...inputProps
  },
  ref
) {
  const [isFocused, setIsFocused] = useState(false);

  const borderClass = errorText
    ? "border-terracotta"
    : isFocused
    ? "border-ochre"
    : "border-stone-line";

  return (
    <View className={containerClassName}>
      <View
        className={`rounded-2xl border bg-surface p-4 ${borderClass}`}
      >
        {label ? (
          <Text className="mb-1.5 font-sans-semibold text-[11px] uppercase tracking-[1.5px] text-ink-muted">
            {label}
          </Text>
        ) : null}

        <View className="flex-row items-center">
          {leftIcon ? <View className="mr-2.5">{leftIcon}</View> : null}

          <TextInput
            ref={ref}
            placeholderTextColor={ArchiveColors.inkMuted}
            onFocus={(e) => {
              setIsFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setIsFocused(false);
              onBlur?.(e);
            }}
            className={`flex-1 py-1 text-ink ${
              inputStyle === "editorial"
                ? "font-serif text-xl"
                : "font-sans text-base"
            }`}
            {...inputProps}
          />

          {rightElement ? <View className="ml-2.5">{rightElement}</View> : null}
        </View>
      </View>

      {errorText ? (
        <Text className="mt-1.5 px-1 font-sans text-xs text-terracotta">
          {errorText}
        </Text>
      ) : helperText ? (
        <Text className="mt-1.5 px-1 font-sans text-xs text-ink-muted">
          {helperText}
        </Text>
      ) : null}
    </View>
  );
});

