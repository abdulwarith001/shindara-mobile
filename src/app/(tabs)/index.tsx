import { Button as SwiftUIButton, Host } from "@expo/ui/swift-ui";
import {
  buttonBorderShape,
  buttonStyle,
  controlSize,
  labelStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { MenuView, MenuAction } from "@expo/ui/community/menu";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Calendar, ChevronDown, Link2, Pause, Play, Search, X } from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Animated, { Easing, FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { triggerHaptic } from "../../components/ui";
import { ArchiveAssets, ArchiveColors } from "../../constants/theme";
import {
  getConnectedMomentsForNode,
  setActiveChild,
  useArchiveSession,
} from "../../data/archiveData";
import { MemoryNode } from "../../data/types";

const LUXURY_EASING = Easing.bezier(0.22, 1, 0.36, 1);

function MinimalVoicePlayer({
  peaks = [0.3, 0.5, 0.8, 0.6, 0.9, 0.7, 0.4, 0.85, 0.65, 0.45],
  durationSeconds = 14,
}: {
  peaks?: number[];
  durationSeconds?: number;
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentBar, setCurrentBar] = useState(0);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setCurrentBar((prev) => {
        if (prev >= peaks.length - 1) {
          setIsPlaying(false);
          return 0;
        }
        return prev + 1;
      });
    }, 280);
    return () => clearInterval(interval);
  }, [isPlaying, peaks.length]);

  return (
    <View className="mt-3 flex-row items-center rounded-2xl bg-canvas px-3.5 py-2.5">
      <Pressable
        onPress={() => {
          triggerHaptic("selection");
          setIsPlaying((prev) => !prev);
        }}
        className="mr-3 h-8 w-8 items-center justify-center rounded-full bg-espresso active:scale-95"
      >
        {isPlaying ? (
          <Pause size={13} color={ArchiveColors.cream} fill={ArchiveColors.cream} />
        ) : (
          <Play
            size={13}
            color={ArchiveColors.cream}
            fill={ArchiveColors.cream}
            style={{ marginLeft: 2 }}
          />
        )}
      </Pressable>

      <View className="flex-1 flex-row items-center justify-between h-6 px-1">
        {peaks.map((p, idx) => {
          const isPlayed = isPlaying && idx <= currentBar;
          return (
            <View
              key={idx}
              style={{
                height: Math.max(5, Math.round(p * 20)),
                width: 3,
                borderRadius: 999,
                backgroundColor: isPlayed
                  ? ArchiveColors.ochre
                  : ArchiveColors.stoneDashed,
              }}
            />
          );
        })}
      </View>

      <Text className="ml-3 font-mono text-[11px] text-ink-muted">
        0:{String(durationSeconds).padStart(2, "0")}
      </Text>
    </View>
  );
}

function MinimalMemoryCard({
  node,
  childName,
}: {
  node: MemoryNode;
  childName: string;
}) {
  const router = useRouter();
  const connectedMoments = useMemo(
    () => getConnectedMomentsForNode(node._id),
    [node._id]
  );

  // Derive display assets from moments array
  const imageMoment = node.moments.find((m) => m.kind === "image");
  const videoMoment = node.moments.find((m) => m.kind === "video");
  const quoteMoment = node.moments.find((m) => m.kind === "quote");
  const audioMoment = node.moments.find((m) => m.kind === "audio");
  const textMoment = node.moments.find((m) => m.kind === "text");

  return (
    <Pressable
      onPress={() => {
        triggerHaptic("selection");
        router.push(`/memory/${node._id}`);
      }}
      className="mb-8 active:opacity-90"
    >
      {/* Photo with soft rounded corners */}
      {imageMoment ? (
        <View className="mb-3.5 h-64 w-full overflow-hidden rounded-3xl bg-sand">
          <Image
            source={
              imageMoment.mediaUri
                ? { uri: imageMoment.mediaUri }
                : imageMoment.assetKey === "hero"
                ? ArchiveAssets.onboarding.hero
                : ArchiveAssets.onboarding.connected
            }
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
        </View>
      ) : !imageMoment && videoMoment?.mediaUri ? (
        <View className="mb-3.5 h-64 w-full overflow-hidden rounded-3xl bg-espresso items-center justify-center">
          <View className="h-14 w-14 items-center justify-center rounded-full bg-cream/90 shadow-sm">
            <Play
              size={20}
              color={ArchiveColors.espresso}
              fill={ArchiveColors.espresso}
              style={{ marginLeft: 3 }}
            />
          </View>
          {videoMoment.caption ? (
            <View className="absolute bottom-3 left-3 right-3 rounded-xl bg-espresso/70 px-3 py-1.5">
              <Text className="font-sans text-xs text-cream">
                {videoMoment.caption}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Quote Callout if present */}
      {quoteMoment?.verbatimQuote ? (
        <View className="mb-3 rounded-2xl bg-ochre-soft/50 p-4">
          <Text className="font-serif-italic text-[22px] leading-[28px] text-ink">
            “{quoteMoment.verbatimQuote}”
          </Text>
          {quoteMoment.quoteContext ? (
            <Text className="mt-1 font-sans text-xs text-ink-secondary">
              — {childName} ({quoteMoment.quoteContext})
            </Text>
          ) : null}

          {audioMoment ? (
            <MinimalVoicePlayer
              peaks={audioMoment.waveformPeaks}
              durationSeconds={audioMoment.audioDurationSeconds}
            />
          ) : null}
        </View>
      ) : null}

      {/* Title & Story */}
      <Text className="font-serif text-[22px] leading-[28px] text-ink">
        {node.title}
      </Text>

      {node.description || textMoment?.textBody ? (
        <Text className="mt-1.5 font-sans text-[14px] leading-[22px] text-ink-secondary">
          {node.description || textMoment?.textBody}
        </Text>
      ) : null}

      {/* Subtle Bottom Metadata Line */}
      <View className="mt-3 flex-row items-center justify-between">
        <Text className="font-sans text-xs text-ink-muted">
          {node.displayDate} · By {node.capturedBy.name}
        </Text>

        <View className="flex-row items-center rounded-full bg-sand px-2.5 py-1">
          <Calendar size={10} color={ArchiveColors.ochre} />
          <Text className="ml-1 font-mono text-[10px] text-ink">
            {node.moments.length} {node.moments.length === 1 ? "moment" : "moments"}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { child, children, nodes } = useArchiveSession();

  const [isSearchActive, setIsSearchActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Search filtering logic
  const filteredNodes = useMemo(() => {
    if (!searchQuery.trim()) return nodes;
    const query = searchQuery.toLowerCase().trim();
    return nodes.filter(
      (node) =>
        node.title.toLowerCase().includes(query) ||
        node.description?.toLowerCase().includes(query) ||
        node.locationName?.toLowerCase().includes(query) ||
        node.moments.some(
          (m) =>
            m.caption?.toLowerCase().includes(query) ||
            m.verbatimQuote?.toLowerCase().includes(query) ||
            m.textBody?.toLowerCase().includes(query) ||
            m.quoteContext?.toLowerCase().includes(query)
        )
    );
  }, [nodes, searchQuery]);

  // Menu actions for native iOS Liquid Glass dropdown
  const menuActions: MenuAction[] = useMemo(() => {
    return [
      ...children.map((c) => ({
        id: `child_${c._id}`,
        title: c.firstName,
        state: c._id === child._id ? ("on" as const) : ("off" as const),
      })),
      {
        id: "manage_children",
        title: "Manage Children...",
        image: "slider.horizontal.3" as MenuAction["image"],
      },
      {
        id: "join_archive",
        title: "Join with Invite Code...",
        image: "envelope.badge" as MenuAction["image"],
      },
    ];
  }, [children, child._id]);

  const handleMenuAction = ({
    nativeEvent,
  }: {
    nativeEvent: { event: string };
  }) => {
    if (nativeEvent.event === "manage_children") {
      triggerHaptic("medium");
      router.push("/children");
      return;
    }
    if (nativeEvent.event === "join_archive") {
      triggerHaptic("medium");
      router.push("/join-archive");
      return;
    }
    const childId = nativeEvent.event.replace("child_", "");
    if (childId !== child._id) {
      triggerHaptic("selection");
      setActiveChild(childId);
      router.push("/switch-success");
    }
  };

  return (
    <View className="flex-1 bg-canvas">
      {/* 100% Native iOS Liquid Glass Header Bar */}
      <View
        style={{ paddingTop: insets.top + 6 }}
        className="px-5 pb-3 justify-center"
      >
        {!isSearchActive ? (
          <View className="flex-row items-center justify-between">
            {/* Native Liquid Glass Child Dropdown Trigger */}
            <MenuView
              title="Switch Child"
              actions={menuActions}
              onPressAction={handleMenuAction}
            >
              <View className="flex-row items-center gap-1.5 active:opacity-70 py-1">
                <Text className="font-serif text-[30px] tracking-tight text-ink">
                  {child.firstName}
                </Text>
                <View className="h-6 w-6 items-center justify-center rounded-full bg-sand/70">
                  <ChevronDown size={14} color={ArchiveColors.ink} />
                </View>
              </View>
            </MenuView>

            {/* Right Header: Liquid Glass Search Button */}
            <View style={{ width: 42, height: 42 }}>
              <Host style={{ width: 42, height: 42 }}>
                <SwiftUIButton
                  label="Search"
                  systemImage="magnifyingglass"
                  onPress={() => {
                    triggerHaptic("light");
                    setIsSearchActive(true);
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
          </View>
        ) : (
          <Animated.View
            entering={FadeIn.duration(200)}
            className="flex-row items-center gap-2.5"
          >
            <View className="flex-1 flex-row items-center rounded-2xl border border-sand-border bg-surface px-3.5 py-2.5">
              <Search size={16} color={ArchiveColors.stoneLine} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={`Search ${child.firstName}’s memories...`}
                placeholderTextColor="#9C9488"
                autoFocus
                returnKeyType="search"
                className="ml-2.5 flex-1 font-sans text-sm text-ink"
              />
              {searchQuery.length > 0 && (
                <Pressable
                  onPress={() => {
                    triggerHaptic("light");
                    setSearchQuery("");
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <X size={15} color="#9C9488" />
                </Pressable>
              )}
            </View>

            {/* Native iOS Liquid Glass Close Button */}
            <View style={{ width: 42, height: 42 }}>
              <Host style={{ width: 42, height: 42 }}>
                <SwiftUIButton
                  label="Close"
                  systemImage="xmark"
                  onPress={() => {
                    triggerHaptic("light");
                    setIsSearchActive(false);
                    setSearchQuery("");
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
          </Animated.View>
        )}
      </View>

      {/* Memories Timeline Feed */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 22,
          paddingTop: 18,
          paddingBottom: insets.bottom + 110,
        }}
      >
        {filteredNodes.length === 0 ? (
          <View className="py-16 items-center px-4">
            <Text className="font-serif text-lg text-ink">
              No memories found
            </Text>
            <Text className="mt-1 font-sans text-xs text-ink-secondary text-center">
              No moments match “{searchQuery}” for {child.firstName}.
            </Text>
          </View>
        ) : (
          filteredNodes.map((node, index) => (
            <Animated.View
              key={node._id}
              entering={FadeInDown.delay(60 + index * 50)
                .duration(440)
                .easing(LUXURY_EASING)}
            >
              <MinimalMemoryCard node={node} childName={child.firstName} />
            </Animated.View>
          ))
        )}
      </ScrollView>
    </View>
  );
}
