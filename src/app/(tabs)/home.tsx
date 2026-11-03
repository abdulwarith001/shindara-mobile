import { Button as SwiftUIButton, Host } from "@expo/ui/swift-ui";
import {
  buttonBorderShape,
  buttonStyle,
  controlSize,
  labelStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { MenuView, MenuAction } from "@expo/ui/community/menu";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useVideoPlayer, VideoView } from "expo-video";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Film,
  Layers,
  Link2,
  MapPin,
  Pause,
  Play,
  Plus,
  Search,
  X,
} from "lucide-react-native";
import LottieView from "lottie-react-native";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { Easing, FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import { AppButton, MemoryCardSkeleton, triggerHaptic } from "../../components/ui";
import { ChildSwitcherModal } from "../../components/ChildSwitcherModal";
import { MergeChaptersModal } from "../../components/memory";
import { ArchiveAssets, ArchiveColors } from "../../constants/theme";
import { ChildProfile, MemoryNode } from "../../data/types";
import { useGetChildrenQuery } from "../../slices/childApiSlice";
import {
  useGetMemoriesQuery,
  useLazyGetMemoriesQuery,
} from "../../slices/memoryApiSlice";
import { setActiveChild } from "../../slices/globalAuthSlice";
import { RootState } from "../../store/store";

const LUXURY_EASING = Easing.bezier(0.22, 1, 0.36, 1);

const DEFAULT_WAVEFORM_PEAKS = [
  0.35, 0.65, 0.9, 0.55, 0.8, 0.45, 0.85, 0.7, 0.5, 0.95, 0.6, 0.4, 0.75, 0.55,
];

function MinimalVoicePlayer({
  uri,
  peaks = DEFAULT_WAVEFORM_PEAKS,
  durationSeconds = 14,
}: {
  uri?: string;
  peaks?: number[];
  durationSeconds?: number;
}) {
  const bars = peaks && peaks.length > 0 ? peaks : DEFAULT_WAVEFORM_PEAKS;
  const player = useAudioPlayer(uri ?? "", { updateInterval: 80 });
  const playerStatus = useAudioPlayerStatus(player);
  const [isPlayingSimulated, setIsPlayingSimulated] = useState(false);
  const [simulatedBar, setSimulatedBar] = useState(0);

  const isRealAudio = Boolean(uri);
  const isPlaying = isRealAudio ? playerStatus.playing : isPlayingSimulated;

  const duration =
    durationSeconds ||
    (playerStatus.duration ? Math.round(playerStatus.duration) : 14);

  const currentProgress =
    isRealAudio && duration > 0
      ? Math.min(1, Math.max(0, playerStatus.currentTime / duration))
      : 0;

  const activeBarIndex = isRealAudio
    ? Math.floor(currentProgress * bars.length)
    : simulatedBar;

  // Rewind to 0 when real audio playback completes so it can be replayed cleanly
  useEffect(() => {
    if (isRealAudio && !playerStatus.playing && playerStatus.currentTime > 0) {
      const maxDur = playerStatus.duration || duration;
      if (playerStatus.currentTime >= maxDur - 0.15) {
        player.seekTo(0);
      }
    }
  }, [
    isRealAudio,
    playerStatus.playing,
    playerStatus.currentTime,
    playerStatus.duration,
    duration,
  ]);

  // Fallback simulated bar progression for audio without URI
  useEffect(() => {
    if (isRealAudio || !isPlaying) return;
    const interval = setInterval(() => {
      setSimulatedBar((prev) => {
        if (prev >= bars.length - 1) {
          setIsPlayingSimulated(false);
          return 0;
        }
        return prev + 1;
      });
    }, 280);
    return () => clearInterval(interval);
  }, [isRealAudio, isPlaying, bars.length]);

  const handleTogglePlay = async (e: any) => {
    e?.stopPropagation?.();
    triggerHaptic("selection");
    if (isRealAudio) {
      if (isPlaying) {
        player.pause();
      } else {
        if (
          playerStatus.currentTime >= duration - 0.2 ||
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
    <View className="mt-2.5 flex-row items-center rounded-2xl bg-canvas px-3.5 py-2.5 border border-stone-line">
      <Pressable
        onPress={handleTogglePlay}
        className="mr-3 h-9 w-9 items-center justify-center rounded-full bg-espresso active:scale-95"
      >
        {isPlaying ? (
          <Pause
            size={14}
            color={ArchiveColors.cream}
            fill={ArchiveColors.cream}
          />
        ) : (
          <Play
            size={14}
            color={ArchiveColors.cream}
            fill={ArchiveColors.cream}
            style={{ marginLeft: 2 }}
          />
        )}
      </Pressable>

      <View className="flex-1 flex-row items-center justify-between h-6 px-1">
        {bars.map((p, idx) => {
          const isPlayed =
            isPlaying || currentProgress > 0 ? idx <= activeBarIndex : false;
          return (
            <Pressable
              key={idx}
              hitSlop={6}
              onPress={async (e) => {
                e.stopPropagation();
                triggerHaptic("selection");
                if (isRealAudio && duration > 0) {
                  const targetSec = (idx / (bars.length - 1)) * duration;
                  await player.seekTo(targetSec);
                }
              }}
              className="py-1 items-center justify-center"
            >
              <View
                style={{
                  height: Math.max(5, Math.round(p * 20)),
                  width: 3.2,
                  borderRadius: 999,
                  backgroundColor: isPlayed
                    ? ArchiveColors.ochre
                    : ArchiveColors.stoneDashed,
                }}
              />
            </Pressable>
          );
        })}
      </View>

      <Text className="ml-3 font-mono text-[11px] text-ink-muted">
        0:
        {String(
          Math.min(duration, Math.floor(playerStatus.currentTime || 0)),
        ).padStart(2, "0")}
      </Text>
    </View>
  );
}

function formatPillQuote(text?: string): string {
  if (!text) return "";
  const trimmed = text.trim();
  if (trimmed.length > 42) {
    return `${trimmed.slice(0, 40).trim()}...`;
  }
  return trimmed;
}

function VideoThumbnailCover({
  uri,
  quote,
}: {
  uri: string;
  quote?: string;
}) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
    p.pause();
  });

  return (
    <View className="mb-3.5 h-60 w-full overflow-hidden rounded-2xl bg-espresso items-center justify-center">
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
      {quote ? (
        <View
          pointerEvents="none"
          className="absolute bottom-3 left-3 max-w-[85%] self-start rounded-full bg-espresso/80 px-3.5 py-1.5 shadow-sm"
        >
          <Text
            numberOfLines={1}
            ellipsizeMode="tail"
            className="font-serif-italic text-xs text-cream shrink"
          >
            “{formatPillQuote(quote)}”
          </Text>
        </View>
      ) : null}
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

  // Find a cover visual if available (photo first, then video preview)
  const imageMoment = node.moments?.find((m) => m.kind === "image");
  const videoMoment = node.moments?.find((m) => m.kind === "video");

  const imageSourceUri = imageMoment?.mediaUrl || imageMoment?.mediaUri;
  const videoSourceUri = videoMoment?.mediaUrl || videoMoment?.mediaUri;
  const imageQuote = imageMoment?.caption || imageMoment?.verbatimQuote;
  const videoQuote = videoMoment?.caption || videoMoment?.verbatimQuote;
  const momentsCount = node.momentsCount || node.moments?.length || 0;

  return (
    <Pressable
      onPress={() => {
        triggerHaptic("selection");
        router.push(`/memory/${node._id}`);
      }}
      className="mb-6 overflow-hidden rounded-[26px] border border-stone-line bg-surface p-4 shadow-xs active:opacity-90"
    >
      {/* 1. Chapter Cover Visual (Photo or Video preview) */}
      {imageMoment && (imageSourceUri || imageMoment.assetKey) ? (
        <View className="mb-3.5 h-60 w-full overflow-hidden rounded-2xl bg-sand">
          <Image
            source={
              imageSourceUri
                ? { uri: imageSourceUri }
                : imageMoment.assetKey === "hero"
                ? ArchiveAssets.onboarding.hero
                : ArchiveAssets.onboarding.connected
            }
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
          {imageQuote ? (
            <View
              pointerEvents="none"
              className="absolute bottom-3 left-3 max-w-[85%] self-start rounded-full bg-espresso/80 px-3.5 py-1.5 shadow-sm"
            >
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                className="font-serif-italic text-xs text-cream shrink"
              >
                “{formatPillQuote(imageQuote)}”
              </Text>
            </View>
          ) : null}
        </View>
      ) : !imageMoment && videoSourceUri ? (
        <VideoThumbnailCover uri={videoSourceUri} quote={videoQuote} />
      ) : null}

      {/* 2. Chapter Title & Optional Location Tag */}
      <View className="mb-1.5 flex-row items-start justify-between">
        <Text className="flex-1 font-serif text-[22px] leading-[28px] text-ink">
          {node.title}
        </Text>
        {node.locationName ? (
          <View className="ml-2 flex-row items-center rounded-full bg-sand px-2.5 py-1">
            <MapPin size={10} color={ArchiveColors.ochre} />
            <Text className="ml-1 font-sans-medium text-[11px] text-ochre">
              {node.locationName}
            </Text>
          </View>
        ) : null}
      </View>

      {/* 3. Chapter Story / Description if provided */}
      {node.description ? (
        <Text
          numberOfLines={2}
          className="font-sans text-[14px] leading-[22px] text-ink-secondary mb-3"
        >
          {node.description}
        </Text>
      ) : null}

      {/* 4. Bottom Metadata Line with Moments Pill */}
      <View className="mt-2 flex-row items-center justify-between border-t border-stone-line/60 pt-3">
        <Text className="font-sans text-xs text-ink-muted">
          {node.displayDate} · By {node.capturedBy?.name || "Family"}
        </Text>

        <View className="flex-row items-center rounded-full bg-sand px-2.5 py-1">
          <Calendar size={10} color={ArchiveColors.ochre} />
          <Text className="ml-1 font-mono text-[10px] text-ink font-semibold">
            {momentsCount} {momentsCount === 1 ? "moment" : "moments"}
          </Text>
          <ChevronRight
            size={11}
            color={ArchiveColors.inkMuted}
            style={{ marginLeft: 2 }}
          />
        </View>
      </View>
    </Pressable>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dispatch = useDispatch();

  const child = useSelector((state: RootState) => state.globalAuth.activeChild);
  const { data: children = [], isLoading: isLoadingChildren } = useGetChildrenQuery();

  // If active child is not set yet but children exist, set first child as active
  useEffect(() => {
    if (!child && children.length > 0) {
      dispatch(setActiveChild(children[0]));
    }
  }, [child, children, dispatch]);

  const [getMoreMemories] = useLazyGetMemoriesQuery();
  const [extraNodes, setExtraNodes] = useState<MemoryNode[]>([]);
  const [page, setPage] = useState(1);
  const [hasMoreState, setHasMoreState] = useState<boolean | null>(null);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isChildSwitcherOpen, setIsChildSwitcherOpen] = useState(false);
  const [isMergeModalOpen, setIsMergeModalOpen] = useState(false);
  const [mergeToast, setMergeToast] = useState<string | null>(null);
  const isReadOnly =
    child?.userAccessRole === "viewer" || child?.isReadOnly === true;

  const {
    data: memoriesData,
    isLoading: isLoadingInitial,
    refetch,
  } = useGetMemoriesQuery(
    { childId: child?._id || "", page: 1, limit: 10 },
    { skip: !child?._id },
  );

  // When initial data arrives or child changes, reset extraNodes & pagination
  useEffect(() => {
    setExtraNodes([]);
    setPage(1);
    if (memoriesData) {
      setHasMoreState(memoriesData.hasMore);
    }
  }, [child?._id, memoriesData?.total]);

  // Combine initial page items and extra items safely (deduplicated by _id)
  const allNodes = useMemo(() => {
    const initialItems = memoriesData?.items || [];
    const seen = new Set<string>();
    const combined: MemoryNode[] = [];

    for (const item of initialItems) {
      if (!seen.has(item._id)) {
        seen.add(item._id);
        combined.push(item);
      }
    }
    for (const item of extraNodes) {
      if (!seen.has(item._id)) {
        seen.add(item._id);
        combined.push(item);
      }
    }
    return combined;
  }, [memoriesData?.items, extraNodes]);

  const hasMore = hasMoreState ?? memoriesData?.hasMore ?? false;

  const handleRefresh = useCallback(async () => {
    if (!child?._id || isRefreshing) return;
    setIsRefreshing(true);
    try {
      await refetch().unwrap();
      setExtraNodes([]);
      setPage(1);
    } catch {
      // Refresh error handled gracefully
    } finally {
      setIsRefreshing(false);
    }
  }, [child?._id, isRefreshing, refetch]);

  const handleLoadMore = useCallback(async () => {
    if (
      !child?._id ||
      !hasMore ||
      isFetchingMore ||
      isLoadingInitial ||
      isRefreshing
    ) {
      return;
    }
    setIsFetchingMore(true);
    const nextPage = page + 1;
    try {
      const res = await getMoreMemories({
        childId: child._id,
        page: nextPage,
        limit: 10,
      }).unwrap();

      if (res?.items && res.items.length > 0) {
        setExtraNodes((prev) => {
          const existingIds = new Set(prev.map((p) => p._id));
          const newItems = res.items.filter((item) => !existingIds.has(item._id));
          return [...prev, ...newItems];
        });
        setPage(nextPage);
      }
      setHasMoreState(res.hasMore ?? false);
    } catch {
      // Network hiccup; will retry on next scroll
    } finally {
      setIsFetchingMore(false);
    }
  }, [
    child?._id,
    hasMore,
    isFetchingMore,
    isLoadingInitial,
    isRefreshing,
    page,
    getMoreMemories,
  ]);

  const [isSearchActive, setIsSearchActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Search filtering logic
  const filteredNodes = useMemo(() => {
    if (!searchQuery.trim()) return allNodes;
    const query = searchQuery.toLowerCase().trim();
    return allNodes.filter(
      (node: MemoryNode) =>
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
  }, [allNodes, searchQuery]);

  // Menu actions for native iOS Liquid Glass dropdown
  const menuActions: MenuAction[] = useMemo(() => {
    return [
      ...children.map((c: ChildProfile) => ({
        id: `child_${c._id}`,
        title: c.firstName,
        state: c._id === child?._id ? ("on" as const) : ("off" as const),
      })),
      {
        id: "manage_children",
        title: "Manage Keepsakes",
        image: "slider.horizontal.3" as MenuAction["image"],
      },
    ];
  }, [children, child?._id]);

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
    const childId = nativeEvent.event.replace("child_", "");
    const selectedChild = children.find((c: ChildProfile) => c._id === childId);
    if (selectedChild && childId !== child?._id) {
      triggerHaptic("selection");
      dispatch(setActiveChild(selectedChild));
      router.push("/switch-success");
    }
  };

  const childName = child?.firstName || "Keepsake";

  return (
    <View className="flex-1 bg-canvas">
      {/* 100% Native iOS Liquid Glass Header Bar */}
      <View
        style={{ paddingTop: insets.top + 6 }}
        className="px-5 pb-3 justify-center"
      >
        {!isSearchActive ? (
          <View className="flex-row items-center justify-between">
            {/* Keepsake Dropdown Trigger (Native iOS MenuView / Android Custom Switcher) */}
            {Platform.OS === "ios" ? (
              <MenuView
                title="Switch Keepsake"
                actions={menuActions}
                onPressAction={handleMenuAction}
              >
                <View className="flex-row items-center gap-1.5 active:opacity-70 py-1">
                  <Text className="font-serif text-[30px] tracking-tight text-ink">
                    {childName}
                  </Text>
                  <View className="h-6 w-6 items-center justify-center rounded-full bg-sand/70">
                    <ChevronDown size={14} color={ArchiveColors.ink} />
                  </View>
                </View>
              </MenuView>
            ) : (
              <TouchableOpacity
                onPress={() => {
                  triggerHaptic("selection");
                  setIsChildSwitcherOpen(true);
                }}
                activeOpacity={0.7}
                className="flex-row items-center gap-1.5 py-1"
              >
                <Text className="font-serif text-[30px] tracking-tight text-ink">
                  {childName}
                </Text>
                <View className="h-6 w-6 items-center justify-center rounded-full bg-sand/70">
                  <ChevronDown size={14} color={ArchiveColors.ink} />
                </View>
              </TouchableOpacity>
            )}

            {/* Right Actions: Merge Chapters & Search */}
            <View className="flex-row items-center gap-2">
              {allNodes.length >= 2 && !isReadOnly && (
                <View style={{ width: 42, height: 42 }}>
                  {Platform.OS === "ios" ? (
                    <Host style={{ width: 42, height: 42 }}>
                      <SwiftUIButton
                        label="Merge Chapters"
                        systemImage="square.3.layers.3d"
                        onPress={() => {
                          triggerHaptic("medium");
                          setIsMergeModalOpen(true);
                        }}
                        modifiers={[
                          buttonStyle("glass"),
                          buttonBorderShape("circle"),
                          controlSize("regular"),
                          labelStyle("iconOnly"),
                          tint(ArchiveColors.ochre),
                        ]}
                      />
                    </Host>
                  ) : (
                    <TouchableOpacity
                      onPress={() => {
                        triggerHaptic("medium");
                        setIsMergeModalOpen(true);
                      }}
                      activeOpacity={0.7}
                      className="h-[42px] w-[42px] items-center justify-center rounded-full bg-sand/80 active:opacity-70"
                    >
                      <Layers size={18} color={ArchiveColors.ochre} />
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {/* Search Button */}
              <View style={{ width: 42, height: 42 }}>
                {Platform.OS === "ios" ? (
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
                ) : (
                  <TouchableOpacity
                    onPress={() => {
                      triggerHaptic("light");
                      setIsSearchActive(true);
                    }}
                    activeOpacity={0.7}
                    className="h-[42px] w-[42px] items-center justify-center rounded-full bg-sand/80 active:opacity-70"
                  >
                    <Search size={18} color={ArchiveColors.ink} />
                  </TouchableOpacity>
                )}
              </View>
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
                placeholder={`Search ${childName}’s memories...`}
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

            {/* Close Button */}
            <View style={{ width: 42, height: 42 }}>
              {Platform.OS === "ios" ? (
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
              ) : (
                <TouchableOpacity
                  onPress={() => {
                    triggerHaptic("light");
                    setIsSearchActive(false);
                    setSearchQuery("");
                  }}
                  activeOpacity={0.7}
                  className="h-[42px] w-[42px] items-center justify-center rounded-full bg-sand/80 active:opacity-70"
                >
                  <X size={18} color={ArchiveColors.ink} />
                </TouchableOpacity>
              )}
            </View>
          </Animated.View>
        )}
      </View>

      {/* Memories Timeline Feed / Lottie Empty State */}
      <FlatList
        data={filteredNodes}
        keyExtractor={(item) => item._id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 22,
          paddingTop: 18,
          paddingBottom: insets.bottom + 110,
          flexGrow: 1,
        }}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={ArchiveColors.ochre}
            colors={[ArchiveColors.ochre]}
          />
        }
        renderItem={({ item, index }) => (
          <Animated.View
            key={item._id}
            entering={FadeInDown.delay(Math.min(index, 6) * 40)
              .duration(400)
              .easing(LUXURY_EASING)}
          >
            <MinimalMemoryCard node={item} childName={childName} />
          </Animated.View>
        )}
        ListFooterComponent={
          isFetchingMore ? (
            <View className="py-6 items-center justify-center">
              <ActivityIndicator size="small" color={ArchiveColors.ochre} />
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          isLoadingChildren || (isLoadingInitial && allNodes.length === 0) ? (
            <View className="pt-1">
              <MemoryCardSkeleton />
              <MemoryCardSkeleton />
            </View>
          ) : children.length === 0 ? (
            <View className="py-12 items-center px-4">
              <LottieView
                source={ArchiveAssets.lottie.emptyChildren}
                autoPlay
                loop
                style={{ width: 190, height: 190 }}
              />
              <Text className="mt-4 font-serif text-2xl text-ink text-center">
                No Keepsakes Yet
              </Text>
              <Text className="mt-2 font-sans text-sm text-ink-secondary text-center leading-5 max-w-[280px]">
                Create a keepsake for your child, partner, friend, or yourself to begin chronicling chapters, milestones, and voice notes.
              </Text>
              <View className="mt-6 w-full max-w-[220px]">
                <AppButton
                  label="Create a Keepsake"
                  shiny
                  onPress={() => router.push("/children")}
                />
              </View>
            </View>
          ) : (
            <View className="py-12 items-center px-4">
              {searchQuery.trim() ? (
                <>
                  <LottieView
                    source={ArchiveAssets.lottie.emptySearch}
                    autoPlay
                    loop
                    style={{ width: 170, height: 170 }}
                  />
                  <Text className="mt-4 font-serif text-xl text-ink text-center">
                    No memories found
                  </Text>
                  <Text className="mt-1 font-sans text-xs text-ink-secondary text-center max-w-[260px]">
                    No moments match “{searchQuery}” for {childName}.
                  </Text>
                </>
              ) : (
                <>
                  <LottieView
                    source={ArchiveAssets.lottie.emptyTimeline}
                    autoPlay
                    loop
                    style={{ width: 190, height: 190 }}
                  />
                  <Text className="mt-4 font-serif text-2xl text-ink text-center">
                    No Memories Recorded Yet
                  </Text>
                  <Text className="mt-2 font-sans text-sm text-ink-secondary text-center leading-5 max-w-[280px]">
                    Every heirloom begins with a single moment. Tap ‘+’ in the navigation bar to capture your first story for {childName}.
                  </Text>
                  <View className="mt-6 w-full max-w-[220px]">
                    <AppButton
                      label="Add First Memory"
                      shiny
                      onPress={() => router.push("/(tabs)/capture")}
                    />
                  </View>
                </>
              )}
            </View>
          )
        }
      />

      {/* Android Custom Child Switcher Dropdown Modal */}
      {Platform.OS !== "ios" && (
        <ChildSwitcherModal
          visible={isChildSwitcherOpen}
          onClose={() => setIsChildSwitcherOpen(false)}
          children={children}
          activeChild={child || null}
          onSelectChild={(selectedChild) => {
            setIsChildSwitcherOpen(false);
            if (selectedChild._id !== child?._id) {
              dispatch(setActiveChild(selectedChild));
              router.push("/switch-success");
            }
          }}
          onManageChildren={() => router.push("/children")}
        />
      )}

      {/* Multi-Chapter Merge Modal */}
      <MergeChaptersModal
        visible={isMergeModalOpen}
        onClose={() => setIsMergeModalOpen(false)}
        chapters={allNodes}
        onMergedSuccess={(merged) => {
          setMergeToast(`Chapters merged into "${merged.title}"`);
          setTimeout(() => setMergeToast(null), 3500);
          handleRefresh();
        }}
      />

      {/* Floating Success Toast */}
      {mergeToast ? (
        <Animated.View
          entering={FadeInDown.duration(280)}
          style={{
            position: "absolute",
            top: insets.top + 64,
            left: 20,
            right: 20,
            zIndex: 9999,
          }}
          className="flex-row items-center justify-center rounded-2xl border border-ochre/40 bg-surface px-4 py-3 shadow-lg"
        >
          <View className="mr-2.5 h-6 w-6 items-center justify-center rounded-full bg-ochre">
            <Check size={13} color={ArchiveColors.cream} strokeWidth={3} />
          </View>
          <Text className="font-serif text-sm font-semibold text-ink">
            {mergeToast}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}
