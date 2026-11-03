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
import { Check, X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArchiveColors } from "../../constants/theme";
import { MomentItem } from "../../data/types";
import { AppInput, triggerHaptic } from "../ui";

export interface EditMomentModalProps {
  moment: MomentItem | null;
  onClose: () => void;
  onSave: () => void;
  isSaving: boolean;
  caption: string;
  setCaption: (text: string) => void;
  verbatimQuote: string;
  setVerbatimQuote: (text: string) => void;
  quoteContext: string;
  setQuoteContext: (text: string) => void;
  textBody: string;
  setTextBody: (text: string) => void;
}

export function EditMomentModal({
  moment,
  onClose,
  onSave,
  isSaving,
  caption,
  setCaption,
  verbatimQuote,
  setVerbatimQuote,
  quoteContext,
  setQuoteContext,
  textBody,
  setTextBody,
}: EditMomentModalProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={Boolean(moment)}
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

          <Text className="font-serif text-lg text-ink">Edit Moment</Text>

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
          {moment?.kind === "quote" ? (
            <>
              <AppInput
                label="Verbatim Quote"
                value={verbatimQuote}
                onChangeText={setVerbatimQuote}
                placeholder="What did they say?"
                multiline
                numberOfLines={3}
                containerClassName="mb-4"
              />
              <AppInput
                label="Quote Context"
                value={quoteContext}
                onChangeText={setQuoteContext}
                placeholder="e.g. During breakfast"
                containerClassName="mb-6"
              />
            </>
          ) : moment?.kind === "text" ? (
            <>
              <AppInput
                label="Story Chronicle"
                value={textBody}
                onChangeText={setTextBody}
                placeholder="Write the full memory or note..."
                multiline
                numberOfLines={5}
                containerClassName="mb-4"
              />
              <AppInput
                label="Caption / Summary"
                value={caption}
                onChangeText={setCaption}
                placeholder="Brief summary..."
                containerClassName="mb-6"
              />
            </>
          ) : (
            <>
              <AppInput
                label="Caption"
                value={caption}
                onChangeText={setCaption}
                placeholder="Describe this moment..."
                containerClassName="mb-4"
              />
              <AppInput
                label="Context / Notes"
                value={quoteContext}
                onChangeText={setQuoteContext}
                placeholder="Add context notes for this moment..."
                multiline
                numberOfLines={3}
                containerClassName="mb-6"
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

