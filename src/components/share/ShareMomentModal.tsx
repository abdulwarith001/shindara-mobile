import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  Share,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { captureRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import { Sparkles, X } from "lucide-react-native";
import { ArchiveColors } from "../../constants/theme";
import { MomentItem } from "../../data/types";
import { AppButton, triggerHaptic } from "../ui/Button";
import {
  HeirloomKeepsakeCard,
  HeirloomKeepsakeCardProps,
} from "./HeirloomKeepsakeCard";

export interface ShareMomentModalProps extends HeirloomKeepsakeCardProps {
  visible: boolean;
  onClose: () => void;
}

export function ShareMomentModal({
  visible,
  onClose,
  childName,
  relationshipType = "child",
  childAge,
  dateString,
  authorName,
  authorRole,
  chapterTitle,
  moment,
  coverImageUri,
  coverVideoUri,
  coverAssetKey,
  description,
  locationName,
}: ShareMomentModalProps) {
  const cardRef = useRef<any>(null);
  const [isSharing, setIsSharing] = useState(false);

  // Compile formatted story description and direct archive media link
  const buildShareStoryText = () => {
    const isQuote = moment?.kind === "quote" || Boolean(moment?.verbatimQuote);
    const quoteText = moment?.verbatimQuote || description;
    const directMediaUrl = moment?.mediaUrl || coverVideoUri || coverImageUri;

    let message = "";
    if (isQuote && quoteText) {
      message = `“${quoteText}”\n\n— Words of ${childName}${
        childAge ? ` at ${childAge}` : ""
      }\nFrom: “${chapterTitle}” (${dateString})\nCaptured by ${authorName}${
        authorRole ? ` (${authorRole})` : ""
      }\n— Shindara Life Archive`;
    } else if (moment?.caption) {
      message = `“${moment.caption}”\n\n${childName}${
        childAge ? ` at ${childAge}` : ""
      } — “${chapterTitle}” (${dateString})\nCaptured by ${authorName}${
        authorRole ? ` (${authorRole})` : ""
      }\n— Shindara Life Archive`;
    } else {
      message = `${chapterTitle}\n\n${
        description ? `${description}\n\n` : ""
      }${childName}’s archive · Captured on ${dateString} by ${authorName}\n— Shindara Life Archive`;
    }

    if (directMediaUrl) {
      message += `\n\nArchive Media: ${directMediaUrl}`;
    }

    return message;
  };

  // Unified Share: Snapshot visual keepsake card and send image + story text together
  const handleShare = async () => {
    triggerHaptic("medium");
    setIsSharing(true);

    try {
      if (!cardRef.current) {
        throw new Error("Keepsake card preview is not ready yet.");
      }

      // 1. Capture card view to high-resolution PNG file
      const uri = await captureRef(cardRef, {
        format: "png",
        quality: 1.0,
        result: "tmpfile",
      });

      const message = buildShareStoryText();

      // 2. Open native share sheet with BOTH image and story caption/link
      triggerHaptic("success");
      if (Platform.OS === "ios") {
        await Share.share(
          {
            url: uri,
            message: message,
            title: `Share ${childName}’s Keepsake`,
          },
          {
            dialogTitle: `Share ${childName}’s Keepsake`,
            subject: `${childName} - Keepsake Moment`,
          }
        );
      } else {
        const isAvailable = await Sharing.isAvailableAsync();
        if (isAvailable) {
          await Sharing.shareAsync(uri, {
            mimeType: "image/png",
            dialogTitle: `Share ${childName}’s Keepsake`,
            UTI: "public.png",
          });
        } else {
          await Share.share({
            message: message,
            title: `Share ${childName}’s Keepsake`,
          });
        }
      }
    } catch (err: any) {
      if (err?.message?.includes?.("dismiss") || err?.message?.includes?.("cancel")) {
        return;
      }
      triggerHaptic("warning");
      Alert.alert(
        "Could Not Share Keepsake",
        err?.message || "An unexpected error occurred while preparing your keepsake."
      );
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end bg-black/60">
        <View className="max-h-[92%] rounded-t-3xl border-t border-sand-border bg-canvas px-5 pt-5 pb-9 shadow-2xl">
          {/* Header */}
          <View className="flex-row items-center justify-between pb-3.5 border-b border-sand-border/70">
            <View className="flex-row items-center gap-2">
              <View className="h-8 w-8 items-center justify-center rounded-xl bg-ochre/15">
                <Sparkles size={16} color={ArchiveColors.ochre} />
              </View>
              <View>
                <Text className="font-serif text-lg font-semibold text-ink">
                  Share Heirloom Keepsake
                </Text>
                <Text className="font-sans text-xs text-ink-secondary">
                  High-resolution card for family & stories
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => {
                triggerHaptic("light");
                onClose();
              }}
              className="h-8 w-8 items-center justify-center rounded-full bg-sand/80"
            >
              <X size={17} color={ArchiveColors.ink} />
            </TouchableOpacity>
          </View>

          {/* Keepsake Visual Card Preview */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            className="mt-3.5"
            contentContainerStyle={{ alignItems: "center", paddingVertical: 10 }}
          >
            <HeirloomKeepsakeCard
              ref={cardRef}
              childName={childName}
              relationshipType={relationshipType}
              childAge={childAge}
              dateString={dateString}
              authorName={authorName}
              authorRole={authorRole}
              chapterTitle={chapterTitle}
              moment={moment}
              coverImageUri={coverImageUri}
              coverVideoUri={coverVideoUri}
              coverAssetKey={coverAssetKey}
              description={description}
              locationName={locationName}
            />

            {/* Unified Action Button */}
            <View className="mt-5 w-full max-w-[340px]">
              <AppButton
                label={
                  isSharing
                    ? "Preparing Keepsake..."
                    : "Share Keepsake"
                }
                variant="primary"
                size="lg"
                shiny
                loading={isSharing}
                onPress={handleShare}
              />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
