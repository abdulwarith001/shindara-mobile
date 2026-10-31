import { Button, Host } from "@expo/ui/swift-ui";
import {
  buttonBorderShape,
  buttonStyle,
  controlSize,
  labelStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  Calendar,
  Clock,
  Heart,
  Link2,
  MapPin,
  Pause,
  Play,
  Plus,
} from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { Easing, FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { triggerHaptic } from "../../components/ui";
import { ArchiveAssets, ArchiveColors } from "../../constants/theme";
import {
  getConnectedMomentsForNode,
  useArchiveSession,
} from "../../data/archiveData";
import { getChildPronouns, MomentItem } from "../../data/types";

const LUXURY_EASING = Easing.bezier(0.22, 1, 0.36, 1);

function DetailAudioPlayer({
  uri,
  peaks = [0.3, 0.5, 0.8, 0.6, 0.9, 0.7, 0.4, 0.85, 0.65, 0.45],
  durationSeconds = 14,
}: {
  uri?: string;
  peaks?: number[];
  durationSeconds?: number;
}) {
  const player = useAudioPlayer(uri ?? "", { updateInterval: 80 });
  const playerStatus = useAudioPlayerStatus(player);
  const [isPlayingSimulated, setIsPlayingSimulated] = useState(false);
  const [currentBar, setCurrentBar] = useState(0);

  const isRealAudio = !!uri;
  const isPlaying = isRealAudio ? playerStatus.playing : isPlayingSimulated;

  useEffect(() => {
    if (isRealAudio && !playerStatus.playing && playerStatus.currentTime > 0) {
      const maxDur = playerStatus.duration || durationSeconds;
      if (playerStatus.currentTime >= maxDur - 0.15) {
        player.seekTo(0);
      }
    }
  }, [
    isRealAudio,
    playerStatus.playing,
    playerStatus.currentTime,
    playerStatus.duration,
    durationSeconds,
  ]);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setCurrentBar((prev) => {
        if (prev >= peaks.length - 1) {
          if (!isRealAudio) setIsPlayingSimulated(false);
          return 0;
        }
        return prev + 1;
      });
    }, 280);
    return () => clearInterval(interval);
  }, [isPlaying, isRealAudio, peaks.length]);

  const togglePlay = async () => {
    triggerHaptic("selection");
    if (isRealAudio) {
      if (isPlaying) {
        player.pause();
      } else {
        if (
          playerStatus.currentTime >= durationSeconds - 0.2 ||
          (playerStatus.duration &&
            playerStatus.currentTime >= playerStatus.duration - 0.2)
        ) {
          await player.seekTo(0);
        }
        player.play();
      }
    } else {
      setIsPlayingSimulated((prev) => !prev);
    }
  };

  return (
    <View className="mt-4 flex-row items-center rounded-2xl bg-canvas p-3.5 border border-stone-line">
      <Pressable
        onPress={togglePlay}
        className="mr-3.5 h-11 w-11 items-center justify-center rounded-full bg-espresso active:scale-95"
      >
        {isPlaying ? (
          <Pause size={17} color={ArchiveColors.cream} fill={ArchiveColors.cream} />
        ) : (
          <Play
            size={17}
            color={ArchiveColors.cream}
            fill={ArchiveColors.cream}
            style={{ marginLeft: 2 }}
          />
        )}
      </Pressable>

      <View className="flex-1 flex-row items-center justify-between h-9 px-1">
        {peaks.map((p, idx) => {
          const isPlayed = isPlaying && idx <= currentBar;
          return (
            <View
              key={idx}
              style={{
                height: Math.max(6, Math.round(p * 28)),
                width: 3.5,
                borderRadius: 999,
                backgroundColor: isPlayed
                  ? ArchiveColors.ochre
                  : ArchiveColors.stoneDashed,
              }}
            />
          );
        })}
      </View>

      <Text className="ml-3 font-mono-medium text-xs text-ink-secondary">
        0:{String(durationSeconds).padStart(2, "0")}
      </Text>
    </View>
  );
}

function DetailVideoBlock({ uri, caption }: { uri: string; caption?: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
  });

  return (
    <View className="mb-6 overflow-hidden rounded-[32px] bg-sand border border-stone-line">
      <View className="h-72 w-full bg-espresso">
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          nativeControls
          allowsPictureInPicture
          contentFit="cover"
        />
      </View>
      {caption ? (
        <View className="p-4 bg-surface">
          <Text className="font-sans text-xs text-ink-secondary">{caption}</Text>
        </View>
      ) : null}
    </View>
  );
}

function RenderMomentBlock({
  moment,
  childName,
  possessivePronoun = "Her",
}: {
  moment: MomentItem;
  childName: string;
  possessivePronoun?: string;
}) {
  if (moment.kind === "video" && moment.mediaUri) {
    return <DetailVideoBlock uri={moment.mediaUri} caption={moment.caption} />;
  }

  if (moment.kind === "image") {
    return (
      <View className="mb-6 h-72 w-full overflow-hidden rounded-[32px] bg-sand shadow-sm">
        <Image
          source={
            moment.mediaUri
              ? { uri: moment.mediaUri }
              : moment.assetKey === "hero"
              ? ArchiveAssets.onboarding.hero
              : ArchiveAssets.onboarding.connected
          }
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="memory-disk"
        />
        {moment.caption ? (
          <View className="absolute bottom-3 left-3 right-3 rounded-xl bg-espresso/70 px-3 py-1.5">
            <Text className="font-sans text-xs text-cream">{moment.caption}</Text>
          </View>
        ) : null}
      </View>
    );
  }

  if (moment.kind === "quote") {
    return (
      <View className="mb-6 rounded-3xl bg-ochre-soft/60 p-5 border border-stone-line">
        <Text className="font-serif-italic text-[26px] leading-[34px] text-ink">
          “{moment.verbatimQuote}”
        </Text>
        {moment.quoteContext ? (
          <Text className="mt-2 font-sans text-xs leading-[18px] text-ink-secondary">
            — Spoken by {childName} ({moment.quoteContext})
          </Text>
        ) : null}
      </View>
    );
  }

  if (moment.kind === "audio") {
    return (
      <View className="mb-6 rounded-3xl bg-surface p-5 border border-stone-line">
        <Text className="font-serif text-lg text-ink">
          {possessivePronoun} Voice Recording
        </Text>
        {moment.quoteContext ? (
          <Text className="mt-1 font-sans text-xs text-ink-secondary">
            {moment.quoteContext}
          </Text>
        ) : null}
        <DetailAudioPlayer
          uri={moment.mediaUri}
          peaks={moment.waveformPeaks}
          durationSeconds={moment.audioDurationSeconds}
        />
      </View>
    );
  }

  return (
    <View className="mb-6 rounded-2xl bg-surface p-4 border border-stone-line">
      <Text className="font-sans text-base leading-[26px] text-ink">
        {moment.textBody}
      </Text>
    </View>
  );
}

export default function MemoryDetailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const { child, nodes } = useArchiveSession();

  const node = useMemo(
    () => nodes.find((n) => n._id === params.id) ?? nodes[0],
    [nodes, params.id]
  );

  const connectedMoments = useMemo(
    () => (node ? getConnectedMomentsForNode(node._id) : []),
    [node]
  );

  const pronouns = useMemo(
    () => getChildPronouns(child.gender),
    [child.gender]
  );

  if (!node) {
    return (
      <View style={{ paddingTop: insets.top + 20 }} className="flex-1 bg-canvas px-6">
        <Text className="font-serif text-xl text-ink">Memory not found</Text>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-canvas">
      {/* Top Floating Action Bar */}
      <View
        style={{
          position: "absolute",
          top: insets.top + 6,
          left: 20,
          right: 20,
          zIndex: 40,
        }}
        className="flex-row items-center justify-between"
      >
        <View style={{ width: 44, height: 44 }}>
          <Host style={{ width: 44, height: 44 }}>
            <Button
              label="Back"
              systemImage="chevron.left"
              onPress={() => {
                triggerHaptic("light");
                router.back();
              }}
              modifiers={[
                buttonStyle("glass"),
                buttonBorderShape("circle"),
                controlSize("regular"),
                labelStyle("iconOnly"),
                tint(ArchiveColors.ink),
              ]}
            />
          </Host>
        </View>

        <View style={{ width: 44, height: 44 }}>
          <Host style={{ width: 44, height: 44 }}>
            <Button
              label="Favorite"
              systemImage="heart"
              onPress={() => triggerHaptic("medium")}
              modifiers={[
                buttonStyle("glass"),
                buttonBorderShape("circle"),
                controlSize("regular"),
                labelStyle("iconOnly"),
                tint(ArchiveColors.ink),
              ]}
            />
          </Host>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: insets.top + 60,
          paddingBottom: insets.bottom + 40,
          paddingHorizontal: 22,
        }}
      >
        {/* Exact Age & Date Bar */}
        <Animated.View
          entering={FadeInDown.delay(60).duration(420).easing(LUXURY_EASING)}
          className="mb-3 flex-row items-center justify-between"
        >
          <View className="flex-row items-center rounded-full bg-sand px-3 py-1.5">
            <Calendar size={12} color={ArchiveColors.ochre} />
            <Text className="ml-1.5 font-mono-medium text-xs text-ink">
              Age {node.ageAtCapture.formatted}
            </Text>
          </View>

          <Text className="font-mono text-xs text-ink-muted">
            {node.displayDate}
          </Text>
        </Animated.View>

        {/* Memory Title */}
        <Animated.View
          entering={FadeInDown.delay(100).duration(440).easing(LUXURY_EASING)}
        >
          <Text className="font-serif text-[30px] leading-[38px] text-ink mb-2">
            {node.title}
          </Text>
          {node.description ? (
            <Text className="font-sans text-sm leading-[22px] text-ink-secondary mb-4">
              {node.description}
            </Text>
          ) : null}
        </Animated.View>

        {/* Location & Parent Byline */}
        <Animated.View
          entering={FadeInDown.delay(140).duration(440).easing(LUXURY_EASING)}
          className="mb-6 flex-row items-center flex-wrap"
        >
          <View className="mr-4 flex-row items-center">
            <Clock size={12} color={ArchiveColors.inkMuted} />
            <Text className="ml-1.5 font-sans text-xs text-ink-muted">
              Captured by {node.capturedBy.name} ({node.capturedBy.roleTitle})
            </Text>
          </View>

          {node.locationName ? (
            <View className="flex-row items-center">
              <MapPin size={12} color={ArchiveColors.ochre} />
              <Text className="ml-1 font-sans text-xs text-ochre">
                {node.locationName}
              </Text>
            </View>
          ) : null}
        </Animated.View>

        {/* Render Each Moment in this Memory */}
        <View className="mb-6">
          <Text className="mb-3 font-sans-semibold text-[11px] uppercase tracking-[1.5px] text-ink-muted">
            MOMENTS IN THIS MEMORY ({node.moments.length})
          </Text>
          {node.moments.map((moment) => (
            <RenderMomentBlock
              key={moment._id}
              moment={moment}
              childName={child.firstName}
              possessivePronoun={pronouns.possessiveCapitalized}
            />
          ))}
        </View>

        {/* Connected Memories Section */}
        {connectedMoments.length > 0 ? (
          <Animated.View
            entering={FadeInDown.delay(230).duration(440).easing(LUXURY_EASING)}
            className="mb-6 rounded-3xl border border-stone-line bg-surface p-5 shadow-sm"
          >
            <View className="mb-3.5 flex-row items-center">
              <Link2 size={15} color={ArchiveColors.ochre} />
              <Text className="ml-2 font-mono-medium text-xs uppercase tracking-[1.4px] text-ochre">
                OTHER MEMORIES FROM SAME DAY ({connectedMoments.length})
              </Text>
            </View>

            {connectedMoments.map((conn) => (
              <Pressable
                key={conn.edgeId}
                onPress={() => {
                  triggerHaptic("selection");
                  router.push(`/memory/${conn.node._id}`);
                }}
                className="mb-2.5 last:mb-0 rounded-2xl bg-canvas p-3.5 border border-stone-line active:opacity-85"
              >
                <Text className="font-serif text-sm text-ink">
                  {conn.node.title}
                </Text>
                <Text className="mt-1 font-mono text-[10px] text-ink-muted">
                  Age {conn.node.ageAtCapture.formatted} · {conn.node.displayDate}
                </Text>
              </Pressable>
            ))}
          </Animated.View>
        ) : null}
      </ScrollView>
    </View>
  );
}
