import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import {
  Calendar,
  Film,
  Heart,
  MapPin,
  Mic,
  Play,
  Quote,
  Sparkles,
} from "lucide-react-native";
import { ArchiveAssets, ArchiveColors } from "../../constants/theme";
import {
  formatRelationshipDurationBadge,
  MomentItem,
  MemoryNode,
  RelationshipType,
} from "../../data/types";

export interface HeirloomKeepsakeCardProps {
  childName: string;
  relationshipType?: RelationshipType;
  childAge?: string;
  dateString?: string;
  authorName?: string;
  authorRole?: string;
  chapterTitle?: string;
  moment?: MomentItem | null;
  coverImageUri?: string | null;
  coverVideoUri?: string | null;
  coverAssetKey?: "hero" | "connected" | null;
  description?: string;
  locationName?: string;
}

function KeepsakeVideoPreview({ uri }: { uri: string }) {
  const [thumbnailSource, setThumbnailSource] = useState<any>(null);
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.pause();
  });

  useEffect(() => {
    let isMounted = true;

    async function extractThumbnail() {
      try {
        if (player && typeof (player as any).generateThumbnailsAsync === "function") {
          const thumbnails = await (player as any).generateThumbnailsAsync([0.1]);
          if (isMounted && thumbnails && thumbnails.length > 0) {
            setThumbnailSource(thumbnails[0]);
            return;
          }
        }
      } catch (err) {
        // Fallback to 0.0s if 0.1s fails
        try {
          if (player && typeof (player as any).generateThumbnailsAsync === "function") {
            const fallback = await (player as any).generateThumbnailsAsync([0]);
            if (isMounted && fallback && fallback.length > 0) {
              setThumbnailSource(fallback[0]);
            }
          }
        } catch {
          // Will show VideoView as live fallback
        }
      }
    }

    if (player.status === "readyToPlay") {
      extractThumbnail();
    }

    const sub = (player as any).addListener?.(
      "statusChange",
      ({ status }: { status: string }) => {
        if (status === "readyToPlay") {
          extractThumbnail();
        }
      }
    );

    const timer = setTimeout(() => {
      if (isMounted && !thumbnailSource) {
        extractThumbnail();
      }
    }, 500);

    return () => {
      isMounted = false;
      sub?.remove?.();
      clearTimeout(timer);
    };
  }, [player, uri]);

  return (
    <View style={StyleSheet.absoluteFill}>
      {thumbnailSource ? (
        <Image
          source={thumbnailSource}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />
      ) : (
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          nativeControls={false}
        />
      )}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View className="h-12 w-12 items-center justify-center rounded-full bg-cream/90 shadow-sm">
          <Play
            size={18}
            color={ArchiveColors.espresso}
            fill={ArchiveColors.espresso}
            style={{ marginLeft: 2 }}
          />
        </View>
      </View>
    </View>
  );
}

export const HeirloomKeepsakeCard = React.forwardRef<
  any,
  HeirloomKeepsakeCardProps
>(function HeirloomKeepsakeCard(
  {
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
  },
  ref
) {
  const isQuote =
    moment?.kind === "quote" || Boolean(moment?.verbatimQuote);
  const isImage = moment?.kind === "image";
  const isAudio = moment?.kind === "audio";
  const isVideo = moment?.kind === "video";
  const isChapter = !moment;

  const rawAgeText =
    moment?.ageAtCapture?.formatted ||
    moment?.ageAtCapture?.narrative ||
    childAge ||
    "";
  const ageText = formatRelationshipDurationBadge(rawAgeText, relationshipType);

  const imageUri = moment?.mediaUrl || (moment as any)?.mediaUri;

  return (
    <View
      ref={ref}
      collapsable={false}
      style={{
        width: 340,
        backgroundColor: "#FAF7F2", // Luxury warm heirloom paper
        borderRadius: 24,
        padding: 24,
        borderWidth: 2,
        borderColor: ArchiveColors.ochre,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.12,
        shadowRadius: 16,
      }}
    >
      {/* 1. TOP CREST & BRAND HEADER */}
      <View className="flex-row items-center justify-between pb-3.5 border-b border-stone-line/80">
        <View className="flex-row items-center gap-2">
          <View className="h-7 w-7 items-center justify-center rounded-lg bg-ochre/15">
            <Sparkles size={14} color={ArchiveColors.ochre} />
          </View>
          <View>
            <Text className="font-mono text-[9px] uppercase tracking-widest text-ochre font-semibold">
              SHINDARA LIFE ARCHIVE
            </Text>
            <Text className="font-sans text-[11px] font-medium text-ink">
              {childName}’s Heirloom
            </Text>
          </View>
        </View>

        {ageText ? (
          <View className="rounded-full bg-sand px-2.5 py-1 border border-stone-line">
            <Text className="font-mono text-[10px] font-medium text-ink-secondary">
              {ageText}
            </Text>
          </View>
        ) : null}
      </View>

      {/* 2. BODY CONTENT (BY MOMENT KIND) */}
      <View className="my-5">
        {/* ============================================================== */}
        {/* MODE A: VERBATIM CHILD QUOTE                                   */}
        {/* ============================================================== */}
        {isQuote && (
          <View className="items-center py-2 px-1">
            <Text
              style={{
                fontSize: 54,
                lineHeight: 46,
                color: ArchiveColors.ochre,
                fontFamily: "PlayfairDisplay_700Bold",
              }}
            >
              “
            </Text>

            <Text
              style={{
                fontFamily: "PlayfairDisplay_700Bold",
                fontSize: 22,
                lineHeight: 32,
                color: "#1E1B18",
                textAlign: "center",
              }}
            >
              {moment?.verbatimQuote || description}
            </Text>

            {moment?.quoteContext ? (
              <Text className="mt-3 font-serif-italic text-xs text-ink-secondary text-center px-4">
                — {moment.quoteContext}
              </Text>
            ) : null}

            <View className="mt-4 flex-row items-center gap-1.5 rounded-full bg-ochre/10 px-3 py-1">
              <Quote size={11} color={ArchiveColors.ochre} />
              <Text className="font-sans text-xs font-semibold text-ochre">
                Words of {childName}
              </Text>
            </View>
          </View>
        )}

        {/* ============================================================== */}
        {/* MODE B: PHOTO MOMENT                                           */}
        {/* ============================================================== */}
        {isImage && (
          <View>
            <View
              style={{
                height: 220,
                width: "100%",
                borderRadius: 16,
                overflow: "hidden",
                backgroundColor: ArchiveColors.sand,
                borderWidth: 1,
                borderColor: ArchiveColors.stoneLine,
              }}
            >
              <Image
                source={
                  imageUri
                    ? { uri: imageUri }
                    : ArchiveAssets.onboarding.hero
                }
                style={StyleSheet.absoluteFill}
                contentFit="cover"
              />
            </View>

            {moment?.caption ? (
              <Text className="mt-3 font-serif-italic text-sm text-ink text-center px-2">
                “{moment.caption}”
              </Text>
            ) : null}
          </View>
        )}

        {/* ============================================================== */}
        {/* MODE C: AUDIO VOICE NOTE                                       */}
        {/* ============================================================== */}
        {isAudio && (
          <View className="rounded-2xl border border-stone-line bg-surface p-4">
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-row items-center gap-2">
                <View className="h-8 w-8 items-center justify-center rounded-full bg-ochre/15">
                  <Mic size={16} color={ArchiveColors.ochre} />
                </View>
                <View>
                  <Text className="font-serif text-sm font-semibold text-ink">
                    Spoken Voice Note
                  </Text>
                  <Text className="font-sans text-[11px] text-ink-secondary">
                    {moment?.audioDurationSeconds
                      ? `${Math.round(moment.audioDurationSeconds)} seconds`
                      : "Voice recording"}
                  </Text>
                </View>
              </View>

              <View className="h-7 w-7 items-center justify-center rounded-full bg-sand">
                <Play size={12} color={ArchiveColors.espresso} />
              </View>
            </View>

            {/* Stylized Heirloom Waveform Visualization */}
            <View className="h-10 flex-row items-center justify-between gap-1 px-1 my-1">
              {[
                35, 60, 95, 45, 75, 100, 80, 50, 90, 65, 40, 85, 70, 55, 90,
                100, 75, 45, 60, 30,
              ].map((h, i) => (
                <View
                  key={i}
                  style={{
                    height: `${h}%`,
                    width: 3.5,
                    borderRadius: 2,
                    backgroundColor:
                      i < 12 ? ArchiveColors.ochre : ArchiveColors.sandDeep,
                  }}
                />
              ))}
            </View>

            {moment?.caption || moment?.verbatimQuote ? (
              <Text className="mt-2.5 font-serif-italic text-xs text-ink-secondary text-center">
                “{moment?.verbatimQuote || moment?.caption}”
              </Text>
            ) : null}
          </View>
        )}

        {/* ============================================================== */}
        {/* MODE D: VIDEO MOMENT                                           */}
        {/* ============================================================== */}
        {isVideo && (
          <View>
            <View
              style={{
                height: 200,
                width: "100%",
                borderRadius: 16,
                overflow: "hidden",
                backgroundColor: ArchiveColors.espresso,
              }}
            >
              {imageUri ? (
                <KeepsakeVideoPreview uri={imageUri} />
              ) : null}
            </View>

            {moment?.caption ? (
              <Text className="mt-2.5 font-serif text-xs text-ink text-center">
                {moment.caption}
              </Text>
            ) : null}
          </View>
        )}

        {/* ============================================================== */}
        {/* MODE E: CHAPTER COVER STORY                                    */}
        {/* ============================================================== */}
        {isChapter && (
          <View>
            {coverVideoUri && !coverImageUri ? (
              <View
                style={{
                  height: 185,
                  width: "100%",
                  borderRadius: 16,
                  overflow: "hidden",
                  backgroundColor: ArchiveColors.espresso,
                  marginBottom: 12,
                }}
              >
                <KeepsakeVideoPreview uri={coverVideoUri} />
              </View>
            ) : (coverImageUri || coverAssetKey) ? (
              <View
                style={{
                  height: 185,
                  width: "100%",
                  borderRadius: 16,
                  overflow: "hidden",
                  backgroundColor: ArchiveColors.sand,
                  marginBottom: 12,
                }}
              >
                <Image
                  source={
                    coverImageUri
                      ? { uri: coverImageUri }
                      : coverAssetKey === "hero"
                      ? ArchiveAssets.onboarding.hero
                      : ArchiveAssets.onboarding.connected
                  }
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                />
              </View>
            ) : null}

            <View className="py-1">
              <Text className="font-serif text-2xl font-bold text-ink leading-tight">
                {chapterTitle}
              </Text>

              {description ? (
                <Text
                  numberOfLines={3}
                  className="mt-2.5 font-serif text-sm text-ink-secondary leading-relaxed"
                >
                  {description}
                </Text>
              ) : null}
            </View>
          </View>
        )}
      </View>

      {/* 3. FOOTER SIGNATURE & ARCHIVIST ATTRIBUTION (2-Line Responsive Layout) */}
      <View className="pt-3 border-t border-stone-line flex-col gap-1.5">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center gap-1.5 flex-1 mr-2">
            <Calendar size={11} color={ArchiveColors.inkMuted} />
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              className="font-sans text-[11px] text-ink-secondary font-medium"
            >
              {dateString}
            </Text>
          </View>

          {locationName ? (
            <View className="flex-row items-center gap-1">
              <MapPin size={10} color={ArchiveColors.ochre} />
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                className="font-sans text-[11px] text-ink-secondary max-w-[130px]"
              >
                {locationName}
              </Text>
            </View>
          ) : null}
        </View>

        <Text
          numberOfLines={1}
          ellipsizeMode="tail"
          className="font-sans text-[10.5px] text-ink-muted italic"
        >
          Captured by {authorName}{authorRole ? ` · ${authorRole}` : ""}
        </Text>
      </View>
    </View>
  );
});
