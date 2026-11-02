import React from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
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
}: EditChapterModalProps) {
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
        <View className="flex-row items-center justify-between px-5 pt-4 pb-2">
          {/* Liquid Glass Cancel (xmark) */}
          <View style={{ width: 40, height: 40 }}>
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
          </View>

          <Text className="font-serif text-lg text-ink">Edit Chapter</Text>

          {/* Liquid Glass Save (checkmark) */}
          <View style={{ width: 40, height: 40 }}>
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
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

