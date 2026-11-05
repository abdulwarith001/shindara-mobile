import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { BookOpen, Maximize2, Quote, Volume2 } from "lucide-react-native";
import { ArchiveAssets, ArchiveColors } from "../../constants/theme";
import { MomentItem } from "../../data/types";
import { triggerHaptic } from "../ui";
import { DetailAudioPlayer } from "./DetailAudioPlayer";
import { DetailVideoBlock } from "./DetailVideoBlock";

export interface MomentNovelLeafProps {
  moment: MomentItem;
  screenWidth: number;
  screenHeight: number;
  bottomInset: number;
  possessiveCapitalizedPronoun: string;
  refreshControl?: React.ReactElement;
  onPressPhoto?: (uri: string) => void;
}

export function formatMomentDate(occurredAt?: string, createdAt?: string) {
  const d = occurredAt ? new Date(occurredAt) : createdAt ? new Date(createdAt) : null;
  if (!d || isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export const MomentNovelLeaf = React.memo(function MomentNovelLeaf({
  moment,
  screenWidth,
  screenHeight,
  bottomInset,
  possessiveCapitalizedPronoun,
  onPressPhoto,
}: MomentNovelLeafProps) {
  const mediaSourceUri = moment.mediaUrl || moment.mediaUri;
  const dateStr = formatMomentDate(moment.occurredAt, moment.createdAt);

  const kindLabel =
    moment.kind === "image"
      ? "Photo Moment"
      : moment.kind === "video"
      ? "Video Moment"
      : moment.kind === "audio"
      ? "Voice Note"
      : moment.kind === "quote"
      ? "Verbatim Quote"
      : "Story Moment";

  const authorBadge = moment.capturedBy?.name
    ? `By ${moment.capturedBy.name}${
        moment.capturedBy.roleTitle ? ` · ${moment.capturedBy.roleTitle}` : ""
      }`
    : null;

  return (
    <View style={{ width: screenWidth }} className="flex-1 px-6 justify-between">
      <ScrollView
        showsVerticalScrollIndicator={false}
        directionalLockEnabled
        bounces={moment.kind === "text"}
        alwaysBounceVertical={false}
        contentContainerStyle={{
          flexGrow: 1,
          paddingBottom: bottomInset + 68,
        }}
      >
        {/* Leaf Header: Moment Kind & Date */}
        <View className="mb-4 flex-row items-center justify-between">
          <View className="rounded-full bg-sand px-3 py-1">
            <Text className="font-mono-medium text-[10px] uppercase tracking-wider text-ochre">
              {kindLabel}
            </Text>
          </View>
          <View className="flex-row items-center gap-1.5">
            {authorBadge ? (
              <Text className="font-sans text-[11px] text-ink-secondary">
                {authorBadge}
              </Text>
            ) : null}
            {authorBadge && dateStr ? (
              <Text className="font-sans text-[11px] text-ink-muted">·</Text>
            ) : null}
            {dateStr ? (
              <Text className="font-mono text-[11px] text-ink-muted">
                {dateStr}
              </Text>
            ) : null}
          </View>
        </View>

        {/* Leaf Body: Photo */}
        {moment.kind === "image" ? (
          <View className="overflow-hidden rounded-[32px] bg-sand shadow-sm">
            <Pressable
              onPress={() => {
                if (mediaSourceUri) {
                  triggerHaptic("selection");
                  onPressPhoto?.(mediaSourceUri);
                }
              }}
              style={{ height: Math.round(screenHeight * 0.62) }}
              className="relative w-full active:opacity-95"
            >
              <Image
                source={
                  mediaSourceUri
                    ? { uri: mediaSourceUri }
                    : moment.assetKey === "hero"
                    ? ArchiveAssets.onboarding.hero
                    : ArchiveAssets.onboarding.connected
                }
                style={{ width: "100%", height: "100%" }}
                contentFit="cover"
                cachePolicy="memory-disk"
              />

              {/* Discreet frosted maximize button */}
              <View className="absolute bottom-3 right-3 h-8 w-8 items-center justify-center rounded-full bg-espresso/60 border border-white/20">
                <Maximize2 size={14} color="#FAF7F2" />
              </View>
            </Pressable>
            {moment.caption || moment.quoteContext ? (
              <View className="p-4 bg-surface">
                {moment.caption ? (
                  <Text className="font-sans text-sm text-ink leading-[22px]">
                    {moment.caption}
                  </Text>
                ) : null}
                {moment.quoteContext ? (
                  <Text className="mt-1.5 font-sans-italic text-xs text-ink-secondary leading-[18px]">
                    Context: {moment.quoteContext}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Leaf Body: Video */}
        {moment.kind === "video" && mediaSourceUri ? (
          <DetailVideoBlock
            uri={mediaSourceUri}
            caption={moment.caption}
            context={moment.quoteContext}
            height={Math.round(screenHeight * 0.58)}
          />
        ) : null}

        {/* Leaf Body: Quote */}
        {moment.kind === "quote" ? (
          <View className="flex-1 justify-center py-6">
            <View className="rounded-[36px] bg-ochre-soft/35 p-8 items-center justify-center">
              <Quote
                size={40}
                color={ArchiveColors.ochre}
                className="opacity-80 mb-4"
              />
              <Text className="font-serif-italic text-[30px] leading-[44px] text-ink text-center">
                “{moment.verbatimQuote}”
              </Text>
              {moment.quoteContext ? (
                <Text className="mt-5 font-sans-medium text-sm leading-[22px] text-ink-secondary text-center">
                  — {moment.quoteContext}
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}

        {/* Leaf Body: Voice Recording */}
        {moment.kind === "audio" ? (
          <View className="flex-1 justify-center py-4">
            <View className="rounded-[36px] bg-sand/35 p-6 items-center">
              {/* Heirloom Vinyl Sound Disc */}
              <View className="relative mb-5 h-44 w-44 items-center justify-center rounded-full bg-espresso/90 shadow-md">
                <View className="absolute h-36 w-36 rounded-full border border-ochre/25" />
                <View className="absolute h-28 w-28 rounded-full border border-ochre/30" />
                <View className="absolute h-20 w-20 rounded-full border border-ochre/35" />
                <View className="h-12 w-12 items-center justify-center rounded-full bg-sand shadow-sm">
                  <Volume2 size={20} color={ArchiveColors.ochre} />
                </View>
              </View>

              <Text className="font-serif text-2xl text-ink text-center mb-1">
                Voice Capsule
              </Text>
              <Text className="font-sans text-xs text-ink-secondary text-center mb-4">
                {authorBadge
                  ? `${authorBadge}${dateStr ? ` · ${dateStr}` : ""}`
                  : `Heirloom Sound Recording${dateStr ? ` · ${dateStr}` : ""}`}
              </Text>

              {moment.quoteContext || moment.caption ? (
                <View className="mb-4 w-full rounded-2xl bg-surface/85 px-4 py-3">
                  <Text className="font-sans text-xs text-ink leading-[20px] text-center">
                    “{moment.quoteContext || moment.caption}”
                  </Text>
                </View>
              ) : null}

              <View className="w-full">
                <DetailAudioPlayer
                  uri={mediaSourceUri}
                  peaks={moment.waveformPeaks}
                  durationSeconds={moment.audioDurationSeconds}
                />
              </View>
            </View>
          </View>
        ) : null}

        {/* Leaf Body: Story */}
        {moment.kind === "text" && moment.textBody ? (
          <View className="flex-1 justify-center py-6">
            <View className="rounded-[36px] bg-sand/35 p-8">
              <View className="mb-4 flex-row items-center">
                <BookOpen size={18} color={ArchiveColors.ochre} />
                <Text className="ml-2 font-mono-medium text-xs uppercase tracking-wider text-ochre">
                  Heirloom Chronicle
                </Text>
              </View>
              <Text className="font-serif text-xl leading-[36px] text-ink">
                {moment.textBody}
              </Text>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
});

