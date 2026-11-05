import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { Calendar, MapPin, Maximize2, Play } from "lucide-react-native";
import { ArchiveAssets, ArchiveColors } from "../../constants/theme";
import {
  formatRelationshipDurationBadge,
  MemoryNode,
  RelationshipType,
} from "../../data/types";
import { triggerHaptic } from "../ui";

function PrologueVideoCover({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.pause();
  });

  return (
    <>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
      />
      <View
        pointerEvents="none"
        className="h-12 w-12 items-center justify-center rounded-full bg-cream/90 shadow-sm"
      >
        <Play
          size={18}
          color={ArchiveColors.espresso}
          fill={ArchiveColors.espresso}
          style={{ marginLeft: 2 }}
        />
      </View>
    </>
  );
}

export interface ChapterPrologueLeafProps {
  node: MemoryNode;
  relationshipType?: RelationshipType;
  screenWidth: number;
  screenHeight: number;
  bottomInset: number;
  coverImageUri?: string | null;
  coverVideoUri?: string | null;
  assetKey?: "hero" | "connected" | null;
  refreshControl?: React.ReactElement;
  onPressPhoto?: (uri: string) => void;
  canEditChapter?: boolean;
  onPressEditChapter?: () => void;
}

export const ChapterPrologueLeaf = React.memo(function ChapterPrologueLeaf({
  node,
  relationshipType = "child",
  screenWidth,
  screenHeight,
  bottomInset,
  coverImageUri,
  coverVideoUri,
  assetKey,
  refreshControl,
  onPressPhoto,
  canEditChapter = false,
  onPressEditChapter,
}: ChapterPrologueLeafProps) {
  const durationBadge = formatRelationshipDurationBadge(
    node.ageAtCapture?.formatted,
    relationshipType
  );
  const authorByline = node.capturedBy?.name
    ? `By ${node.capturedBy.name}${
        node.capturedBy.roleTitle ? ` · ${node.capturedBy.roleTitle}` : ""
      }`
    : "By Archivist";

  return (
    <View style={{ width: screenWidth }} className="flex-1 px-6 justify-between">
      <ScrollView
        showsVerticalScrollIndicator={false}
        directionalLockEnabled
        alwaysBounceVertical={false}
        refreshControl={refreshControl}
        contentContainerStyle={{
          paddingBottom: bottomInset + 90,
        }}
      >
        {/* Top Prologue Bar */}
        <View className="mb-4 flex-row items-center justify-between">
          <View className="rounded-full bg-sand px-3 py-1">
            <Text className="font-mono-medium text-[10px] uppercase tracking-wider text-ochre">
              Prologue · Chapter Cover
            </Text>
          </View>
          {durationBadge ? (
            <View className="flex-row items-center rounded-full bg-sand/60 px-2.5 py-1">
              <Calendar size={11} color={ArchiveColors.ochre} />
              <Text className="ml-1 font-mono-medium text-[11px] text-ink">
                {durationBadge}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Chapter Cover Visual (Photo first, then Video preview) */}
        {coverImageUri || assetKey ? (
          <Pressable
            onPress={() => {
              if (coverImageUri) {
                triggerHaptic("selection");
                onPressPhoto?.(coverImageUri);
              }
            }}
            style={{ height: Math.round(screenHeight * 0.38) }}
            className="mb-5 w-full overflow-hidden rounded-[32px] bg-sand relative active:opacity-95"
          >
            <Image
              source={
                coverImageUri
                  ? { uri: coverImageUri }
                  : assetKey === "hero"
                  ? ArchiveAssets.onboarding.hero
                  : ArchiveAssets.onboarding.connected
              }
              style={{ width: "100%", height: "100%" }}
              contentFit="cover"
              cachePolicy="memory-disk"
            />
            {coverImageUri ? (
              <View className="absolute bottom-3 right-3 h-8 w-8 items-center justify-center rounded-full bg-espresso/60 border border-white/20">
                <Maximize2 size={14} color="#FAF7F2" />
              </View>
            ) : null}
          </Pressable>
        ) : coverVideoUri ? (
          <View
            style={{ height: Math.round(screenHeight * 0.38) }}
            className="mb-5 w-full overflow-hidden rounded-[32px] bg-espresso items-center justify-center"
          >
            <PrologueVideoCover uri={coverVideoUri} />
          </View>
        ) : null}

        {/* Large Editorial Novel Title */}
        <Text className="font-serif text-[34px] leading-[42px] text-ink mb-2">
          {node.title}
        </Text>

        {/* Metadata byline */}
        <View className="mb-4 flex-row items-center flex-wrap gap-x-3 gap-y-1">
          <Text className="font-sans text-xs text-ink-muted">
            {node.displayDate}
          </Text>
          <Text className="font-sans text-xs text-ink-muted">·</Text>
          <Text className="font-sans text-xs text-ink-muted">
            {authorByline}
          </Text>
          {node.locationName ? (
            <>
              <Text className="font-sans text-xs text-ink-muted">·</Text>
              <Pressable
                disabled={!canEditChapter || !onPressEditChapter}
                onPress={() => {
                  triggerHaptic("light");
                  onPressEditChapter?.();
                }}
                hitSlop={8}
                className="flex-row items-center rounded-full bg-sand/70 px-2.5 py-0.5 active:opacity-70"
              >
                <MapPin size={11} color={ArchiveColors.ochre} />
                <Text className="ml-1 font-sans text-xs text-ochre">
                  {node.locationName}
                </Text>
              </Pressable>
            </>
          ) : canEditChapter && onPressEditChapter ? (
            <>
              <Text className="font-sans text-xs text-ink-muted">·</Text>
              <Pressable
                onPress={() => {
                  triggerHaptic("light");
                  onPressEditChapter();
                }}
                hitSlop={8}
                className="flex-row items-center rounded-full bg-sand/60 px-2.5 py-0.5 active:opacity-70"
              >
                <MapPin size={11} color={ArchiveColors.ochre} />
                <Text className="ml-1 font-sans text-xs text-ochre">
                  + Add location
                </Text>
              </Pressable>
            </>
          ) : null}
        </View>

        {/* Opening Narrative / Description */}
        {node.description ? (
          <View className="mt-2 rounded-2xl bg-sand/30 p-4">
            <Text className="font-serif-italic text-base leading-[26px] text-ink-secondary">
              “{node.description}”
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
});
