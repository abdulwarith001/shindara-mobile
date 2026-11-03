import React from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StatusBar as RNStatusBar,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Button as SwiftUIButton, Host } from "@expo/ui/swift-ui";
import {
  buttonBorderShape,
  buttonStyle,
  controlSize,
  disabled,
  labelStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { Check, Layers, X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArchiveColors } from "../../constants/theme";
import { AppInput, triggerHaptic } from "../ui";

export interface EditChapterModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: () => void;
  isSaving: boolean;
  title: string;
  setTitle: (text: string) => void;
  description: string;
  setDescription: (text: string) => void;
  location: string;
  setLocation: (text: string) => void;
  onMerge?: () => void;
}

export function EditChapterModal({
  visible,
  onClose,
  onSave,
  isSaving,
  title,
  setTitle,
  description,
  setDescription,
  location,
  setLocation,
  onMerge,
}: EditChapterModalProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1 bg-canvas"
      >
        <View
          style={{
            paddingTop:
              Platform.OS === "android"
                ? Math.max(insets.top, RNStatusBar.currentHeight ?? 0, 44) + 12
                : 16,
          }}
          className="flex-row items-center justify-between px-5 pb-2"
        >
          {/* Cancel Button */}
          <View style={{ width: 40, height: 40 }}>
            {Platform.OS === "ios" ? (
              <Host style={{ width: 40, height: 40 }}>
                <SwiftUIButton
                  label="Cancel"
                  systemImage="xmark"
                  onPress={() => {
                    triggerHaptic("light");
                    onClose();
                  }}
                  modifiers={[
                    buttonStyle("glass"),
                    buttonBorderShape("circle"),
                    controlSize("regular"),
                    labelStyle("iconOnly"),
                    tint(ArchiveColors.inkSecondary),
                  ]}
                />
              </Host>
            ) : (
              <TouchableOpacity
                onPress={() => {
                  triggerHaptic("light");
                  onClose();
                }}
                activeOpacity={0.7}
                className="h-10 w-10 items-center justify-center rounded-full bg-sand/80 active:opacity-70"
              >
                <X size={18} color={ArchiveColors.inkSecondary} />
              </TouchableOpacity>
            )}
          </View>

          <Text className="font-serif text-lg text-ink">Edit Chapter</Text>

          {/* Save Button */}
          <View style={{ width: 40, height: 40 }}>
            {Platform.OS === "ios" ? (
              <Host style={{ width: 40, height: 40 }}>
                <SwiftUIButton
                  label="Save"
                  systemImage="checkmark"
                  onPress={onSave}
                  modifiers={[
                    buttonStyle("glass"),
                    buttonBorderShape("circle"),
                    controlSize("regular"),
                    labelStyle("iconOnly"),
                    tint(ArchiveColors.ochre),
                    ...(isSaving ? [disabled(true)] : []),
                  ]}
                />
              </Host>
            ) : (
              <TouchableOpacity
                onPress={onSave}
                disabled={isSaving}
                activeOpacity={0.7}
                className="h-10 w-10 items-center justify-center rounded-full bg-ochre/20 active:opacity-70"
              >
                <Check size={18} color={ArchiveColors.ochre} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        <ScrollView className="flex-1 px-5 pt-6">
          <AppInput
            label="Chapter Title"
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Saturday Outing"
            containerClassName="mb-4"
          />

          <AppInput
            label="Description (Optional)"
            value={description}
            onChangeText={setDescription}
            placeholder="Add more background or context about this chapter..."
            multiline
            numberOfLines={3}
            containerClassName="mb-4"
          />

          <AppInput
            label="Location (Optional)"
            value={location}
            onChangeText={setLocation}
            placeholder="e.g. Grandparents' Garden"
            containerClassName="mb-6"
          />

          {onMerge ? (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => {
                triggerHaptic("medium");
                onClose();
                onMerge();
              }}
              className="mb-8 flex-row items-center justify-center rounded-2xl border border-ochre/40 bg-ochre-soft/50 py-3.5 px-4 active:opacity-70"
            >
              <Layers size={16} color={ArchiveColors.ochre} />
              <Text className="ml-2 font-serif text-sm font-semibold text-ochre">
                Merge with other chapters...
              </Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

