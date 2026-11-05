import React, { useCallback, useMemo, useRef, useState } from "react";
import {
  ActionSheetIOS,
  Alert,
  FlatList,
  Keyboard,
  Modal,
  Platform,
  RefreshControl,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import { MenuAction } from "@expo/ui/community/menu";
import { Edit3, PlusCircle, Share2, Trash2 } from "lucide-react-native";

import { RootState } from "../../store/store";
import { ArchiveColors } from "../../constants/theme";
import { getChildPronouns, MemoryNode, MomentItem } from "../../data/types";
import { MemoryDetailSkeleton, triggerHaptic } from "../../components/ui";
import {
  useDeleteMemoryMutation,
  useDeleteMomentMutation,
  useGetMemoriesQuery,
  useGetMemoryByIdQuery,
  useUpdateMemoryMutation,
  useUpdateMomentMutation,
} from "../../slices/memoryApiSlice";

import {
  ChapterHeader,
  ChapterPrologueLeaf,
  ChapterToolbar,
  EditChapterModal,
  EditMomentModal,
  FullscreenImageViewerModal,
  MergeChaptersModal,
  MomentNovelLeaf,
  MosaicGridView,
} from "../../components/memory";
import { ShareMomentModal } from "../../components/share/ShareMomentModal";

type ViewMode = "novel" | "grid";

export default function MemoryDetailScreen() {
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const child = useSelector((state: RootState) => state.globalAuth.activeChild);
  const user = useSelector((state: RootState) => state.globalAuth.user);
  const { items: outboxItems, resolvedChapterIds } = useSelector(
    (state: RootState) => state.offlineOutbox
  );

  const effectiveMemoryId =
    (params.id && resolvedChapterIds[params.id]) || params.id || "";

  const isOfflineTempChapter = Boolean(
    effectiveMemoryId &&
      (effectiveMemoryId.startsWith("offline_") ||
        effectiveMemoryId.startsWith("offline-chapter-"))
  );

  // Single Source of Truth: Memory Query
  const {
    data: serverNode,
    isLoading: isLoadingNode,
    refetch,
  } = useGetMemoryByIdQuery(effectiveMemoryId, {
    skip: !effectiveMemoryId || isOfflineTempChapter,
  });

  // Merge pending offline moments into the chapter node (or build a local chapter node for offline-created chapters)
  const node = useMemo<MemoryNode | undefined>(() => {
    const matchingOutbox = outboxItems.filter(
      (q) =>
        q.memoryId === effectiveMemoryId ||
        q.memoryId === params.id ||
        q.pendingChapter?.tempId === effectiveMemoryId ||
        q.pendingChapter?.tempId === params.id
    );

    const pendingMoments: MomentItem[] = matchingOutbox.map((q) => ({
      _id: `offline-moment-${q.id}`,
      memoryId: effectiveMemoryId,
      childId: q.childId,
      kind: q.kind,
      caption: q.caption,
      verbatimQuote: q.verbatimQuote,
      quoteContext: q.quoteContext,
      textBody: q.textBody,
      mediaUrl: q.localMediaUri,
      mediaUri: q.localMediaUri,
      audioDurationSeconds: q.audioDurationSeconds,
      waveformPeaks: q.waveformPeaks,
      occurredAt: q.occurredAt,
      createdAt: q.createdAt,
      ageAtCapture: serverNode?.ageAtCapture || {
        years: 0,
        months: 0,
        days: 0,
        totalDays: 0,
        formatted: "",
        narrative: "Pending offline upload",
      },
      capturedBy: {
        memberId: user?._id || "",
        name: user?.name || "You",
        role: user?.role || "author",
        roleTitle: child?.viewerRoleLabel || user?.roleTitle || "Author",
      },
    }));

    if (serverNode) {
      if (pendingMoments.length === 0) return serverNode;
      return {
        ...serverNode,
        moments: [...(serverNode.moments || []), ...pendingMoments],
      };
    }

    if (matchingOutbox.length > 0 && matchingOutbox[0].pendingChapter) {
      const first = matchingOutbox[0];
      const pendingChapter = first.pendingChapter!;
      const d = new Date(pendingChapter.occurredAt || first.createdAt);
      const displayDate = isNaN(d.getTime())
        ? "Today"
        : d.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          });
      return {
        _id: pendingChapter.tempId,
        childId: first.childId,
        title: pendingChapter.title,
        description: "",
        locationName: pendingChapter.locationName,
        occurredAt: pendingChapter.occurredAt || first.createdAt,
        displayDate,
        capturedBy: {
          memberId: user?._id || "",
          name: user?.name || "You",
          role: user?.role || "author",
          roleTitle: child?.viewerRoleLabel || user?.roleTitle || "Author",
        },
        moments: pendingMoments,
      };
    }

    return undefined;
  }, [
    serverNode,
    outboxItems,
    effectiveMemoryId,
    params.id,
    user?._id,
    user?.name,
    user?.role,
    user?.roleTitle,
    child?.viewerRoleLabel,
  ]);

  const effectiveChildId =
    child?._id ||
    (typeof node?.childId === "string"
      ? node.childId
      : (node?.childId as any)?._id) ||
    "";

  const { data: allMemoriesData } = useGetMemoriesQuery(
    { childId: effectiveChildId, limit: 50 },
    { skip: !effectiveChildId }
  );
  const allChapters = allMemoriesData?.items || [];
  const [isMergeModalOpen, setIsMergeModalOpen] = useState(false);

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [fullscreenPhotoUri, setFullscreenPhotoUri] = useState<string | null>(null);

  const handleRefresh = useCallback(async () => {
    if (!params.id || isRefreshing) return;
    setIsRefreshing(true);
    try {
      await refetch().unwrap();
    } catch {
      // Handled gracefully
    } finally {
      setIsRefreshing(false);
    }
  }, [params.id, isRefreshing, refetch]);

  const refreshControlElement = useMemo(
    () => (
      <RefreshControl
        refreshing={isRefreshing}
        onRefresh={handleRefresh}
        tintColor={ArchiveColors.ochre}
        colors={[ArchiveColors.ochre]}
      />
    ),
    [isRefreshing, handleRefresh]
  );

  const [updateMemory, { isLoading: isUpdatingMemory }] =
    useUpdateMemoryMutation();
  const [deleteMemory] = useDeleteMemoryMutation();
  const [updateMoment, { isLoading: isUpdatingMoment }] =
    useUpdateMomentMutation();
  const [deleteMoment] = useDeleteMomentMutation();

  // Mode: "novel" (default) or "grid"
  const [viewMode, setViewMode] = useState<ViewMode>("novel");
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [selectedPageIndex, setSelectedPageIndex] = useState(0);

  // Search & Filter State
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterKind, setFilterKind] = useState<string>("all");

  // Edit Chapter Modal State
  const [isEditChapterOpen, setIsEditChapterOpen] = useState(false);
  const [chapterTitle, setChapterTitle] = useState("");
  const [chapterDescription, setChapterDescription] = useState("");
  const [chapterLocation, setChapterLocation] = useState("");

  // Edit Moment Modal State
  const [editingMoment, setEditingMoment] = useState<MomentItem | null>(null);
  const [momentCaption, setMomentCaption] = useState("");
  const [momentVerbatimQuote, setMomentVerbatimQuote] = useState("");
  const [momentQuoteContext, setMomentQuoteContext] = useState("");
  const [momentTextBody, setMomentTextBody] = useState("");

  // Share Keepsake Modal State
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isAndroidMenuOpen, setIsAndroidMenuOpen] = useState(false);

  const pronouns = useMemo(
    () => getChildPronouns(child?.gender || "girl"),
    [child?.gender]
  );

  // Filtered Moments based on search & filter
  const displayedMoments = useMemo(() => {
    if (!node?.moments) return [];
    let list = [...node.moments];

    if (filterKind !== "all") {
      list = list.filter((m) => m.kind === filterKind);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (m) =>
          m.caption?.toLowerCase().includes(q) ||
          m.verbatimQuote?.toLowerCase().includes(q) ||
          m.textBody?.toLowerCase().includes(q) ||
          m.quoteContext?.toLowerCase().includes(q)
      );
    }

    return list;
  }, [node?.moments, filterKind, searchQuery]);

  // Book pages: Page 0 is Prologue/Title leaf; Pages 1..N are moments
  const bookPages = useMemo(() => {
    const pages: Array<
      | { id: string; type: "prologue" }
      | { id: string; type: "moment"; moment: MomentItem }
    > = [
      { id: "prologue", type: "prologue" as const },
      ...displayedMoments.map((m) => ({
        id: m._id,
        type: "moment" as const,
        moment: m,
      })),
    ];
    return pages;
  }, [displayedMoments]);

  const currentLeaf = bookPages[activePageIndex];
  const currentMoment =
    currentLeaf?.type === "moment" ? currentLeaf.moment : null;

  // Reset to Chapter Cover on focus / reopening screen
  useFocusEffect(
    useCallback(() => {
      Keyboard.dismiss();
      setActivePageIndex(0);
      setSelectedPageIndex(0);
      setViewMode("novel");
    }, [params.id])
  );

  // Synchronized active page tracking
  const onViewableItemsChanged = useRef<
    (info: { viewableItems: any[]; changed: any[] }) => void
  >(({ viewableItems }) => {
    if (viewableItems.length > 0 && viewableItems[0]?.index != null) {
      const nextIdx = viewableItems[0].index;
      setActivePageIndex((prev) => (prev === nextIdx ? prev : nextIdx));
    }
  }).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 60,
    minimumViewTime: 40,
  }).current;

  // Prepopulate chapter edit modal
  const handleOpenEditChapter = useCallback(() => {
    if (!node) return;
    setChapterTitle(node.title || "");
    setChapterDescription(node.description || "");
    setChapterLocation(node.locationName || "");
    setIsEditChapterOpen(true);
  }, [node]);

  // Grid to Novel Transition: mounts FlatList directly at the selected page
  const handleSelectMomentFromGrid = useCallback((index: number) => {
    triggerHaptic("selection");
    const targetPage = index + 1; // index 0 is Prologue
    setSelectedPageIndex(targetPage);
    setActivePageIndex(targetPage);
    setViewMode("novel");
  }, []);

  // Open Edit Moment Modal
  const handleOpenEditMoment = (moment: MomentItem) => {
    setEditingMoment(moment);
    setMomentCaption(moment.caption || "");
    setMomentVerbatimQuote(moment.verbatimQuote || "");
    setMomentQuoteContext(moment.quoteContext || "");
    setMomentTextBody(moment.textBody || "");
  };

  // Delete Moment Confirmation
  const handleDeleteMoment = (moment: MomentItem) => {
    Alert.alert(
      "Delete Moment",
      "Are you sure you want to remove this moment from the chapter?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              triggerHaptic("medium");
              await deleteMoment({
                momentId: moment._id,
                memoryId: node?._id,
              }).unwrap();
            } catch (err: any) {
              Alert.alert(
                "Could not delete moment",
                err?.data?.message || "Please check your network and try again."
              );
            }
          },
        },
      ]
    );
  };

  // Delete Chapter Confirmation
  const handleDeleteChapter = () => {
    if (!node) return;
    Alert.alert(
      "Delete Chapter",
      `Are you sure you want to delete "${node.title}" and its moments? This action cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete Chapter",
          style: "destructive",
          onPress: async () => {
            try {
              triggerHaptic("heavy");
              await deleteMemory(node._id).unwrap();
              router.replace("/(tabs)/home");
            } catch (err: any) {
              Alert.alert(
                "Could not delete chapter",
                err?.data?.message || "Please check your network and try again."
              );
            }
          },
        },
      ]
    );
  };

  // Save Chapter Changes
  const handleSaveChapter = async () => {
    if (!node) return;
    if (!chapterTitle.trim()) {
      Alert.alert("Title Required", "Please provide a title for this chapter.");
      return;
    }
    try {
      Keyboard.dismiss();
      triggerHaptic("medium");
      await updateMemory({
        id: node._id,
        body: {
          title: chapterTitle.trim(),
          description: chapterDescription.trim(),
          locationName: chapterLocation.trim(),
        },
      }).unwrap();
      setIsEditChapterOpen(false);
    } catch (err: any) {
      Alert.alert(
        "Could not update chapter",
        err?.data?.message || "Please check your network and try again."
      );
    }
  };

  // Save Moment Changes
  const handleSaveMoment = async () => {
    if (!editingMoment || !node) return;
    try {
      Keyboard.dismiss();
      triggerHaptic("medium");
      await updateMoment({
        momentId: editingMoment._id,
        memoryId: node._id,
        body: {
          caption: momentCaption.trim() || undefined,
          verbatimQuote: momentVerbatimQuote.trim() || undefined,
          quoteContext: momentQuoteContext.trim() || undefined,
          textBody: momentTextBody.trim() || undefined,
        },
      }).unwrap();
      setEditingMoment(null);
    } catch (err: any) {
      Alert.alert(
        "Could not update moment",
        err?.data?.message || "Please check your network and try again."
      );
    }
  };

  // Filter Native Menu Actions
  const filterMenuActions: MenuAction[] = useMemo(
    () => [
      {
        id: "all",
        title: "All Moments",
        state: filterKind === "all" ? "on" : "off",
        image: "sparkles",
      },
      {
        id: "image",
        title: "Photos",
        state: filterKind === "image" ? "on" : "off",
        image: "photo",
      },
      {
        id: "video",
        title: "Videos",
        state: filterKind === "video" ? "on" : "off",
        image: "video",
      },
      {
        id: "audio",
        title: "Voice Notes",
        state: filterKind === "audio" ? "on" : "off",
        image: "mic",
      },
      {
        id: "quote",
        title: "Quotes",
        state: filterKind === "quote" ? "on" : "off",
        image: "quote.bubble",
      },
      {
        id: "text",
        title: "Stories & Notes",
        state: filterKind === "text" ? "on" : "off",
        image: "doc.text",
      },
    ],
    [filterKind]
  );

  // Role-based permission evaluation
  const userAccessRole = child?.userAccessRole || "co_parent";
  const isViewer = userAccessRole === "viewer" || child?.isReadOnly === true;
  const isContributor = userAccessRole === "contributor";
  const isCreatorOrCoParent =
    userAccessRole === "creator" || userAccessRole === "co_parent";

  const canEditChapter = useMemo(() => {
    if (isViewer) return false;
    if (isCreatorOrCoParent) return true;
    if (isContributor) {
      return String(node?.capturedBy?.memberId) === String(user?._id);
    }
    return false;
  }, [isViewer, isCreatorOrCoParent, isContributor, node?.capturedBy?.memberId, user?._id]);

  const canEditCurrentLeaf = useMemo(() => {
    if (isViewer) return false;
    if (isCreatorOrCoParent) return true;
    if (isContributor) {
      if (currentLeaf?.type === "prologue") {
        return String(node?.capturedBy?.memberId) === String(user?._id);
      }
      return String(currentMoment?.capturedBy?.memberId) === String(user?._id);
    }
    return false;
  }, [
    isViewer,
    isCreatorOrCoParent,
    isContributor,
    currentLeaf?.type,
    node?.capturedBy?.memberId,
    currentMoment?.capturedBy?.memberId,
    user?._id,
  ]);

  const canDeleteCurrentLeaf = canEditCurrentLeaf;

  // Chapter Actions Native ActionSheet
  const handleOpenChapterMenu = () => {
    triggerHaptic("selection");
    const options: string[] = ["Cancel", "Share Keepsake Card"];
    let addIndex = -1;
    let editIndex = -1;
    let deleteIndex = -1;

    if (!isViewer) {
      options.push("Add Moment to Chapter");
      addIndex = options.length - 1;
    }
    if (canEditChapter) {
      options.push("Edit Chapter Details");
      editIndex = options.length - 1;
    }
    if (canEditChapter) {
      options.push("Delete Chapter");
      deleteIndex = options.length - 1;
    }

    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options,
          destructiveButtonIndex: deleteIndex !== -1 ? deleteIndex : undefined,
          cancelButtonIndex: 0,
          title: "Chapter Actions",
        },
        (buttonIndex) => {
          if (buttonIndex === 1) {
            triggerHaptic("medium");
            setIsShareModalOpen(true);
          } else if (buttonIndex === addIndex) {
            triggerHaptic("medium");
            router.push({
              pathname: "/(tabs)/capture",
              params: { memoryId: node?._id },
            });
          } else if (buttonIndex === editIndex) {
            triggerHaptic("light");
            handleOpenEditChapter();
          } else if (buttonIndex === deleteIndex) {
            handleDeleteChapter();
          }
        }
      );
    } else {
      triggerHaptic("selection");
      setIsAndroidMenuOpen(true);
    }
  };

  // Cover visual: Photo first, then video preview (aligned with home.tsx)
  const imageMoment = node?.moments?.find((m) => m.kind === "image");
  const videoMoment = node?.moments?.find((m) => m.kind === "video");

  const coverImageUri = imageMoment?.mediaUrl || imageMoment?.mediaUri || null;
  const coverVideoUri = videoMoment?.mediaUrl || videoMoment?.mediaUri || null;
  const coverAssetKey = imageMoment?.assetKey || null;

  const renderNovelLeaf = useCallback(
    ({
      item,
    }: {
      item:
        | { id: string; type: "prologue" }
        | { id: string; type: "moment"; moment: MomentItem };
    }) => {
      if (!node) return null;
      if (item.type === "prologue") {
        return (
          <ChapterPrologueLeaf
            node={node}
            relationshipType={child?.relationshipType}
            screenWidth={screenWidth}
            screenHeight={screenHeight}
            bottomInset={insets.bottom}
            coverImageUri={coverImageUri}
            coverVideoUri={coverVideoUri}
            assetKey={coverAssetKey}
            refreshControl={refreshControlElement}
            onPressPhoto={setFullscreenPhotoUri}
            canEditChapter={canEditChapter}
            onPressEditChapter={handleOpenEditChapter}
          />
        );
      }

      return (
        <MomentNovelLeaf
          moment={item.moment}
          screenWidth={screenWidth}
          screenHeight={screenHeight}
          bottomInset={insets.bottom}
          possessiveCapitalizedPronoun={pronouns.possessiveCapitalized}
          onPressPhoto={setFullscreenPhotoUri}
        />
      );
    },
    [
      node,
      child?.relationshipType,
      screenWidth,
      screenHeight,
      insets.bottom,
      coverImageUri,
      coverVideoUri,
      coverAssetKey,
      refreshControlElement,
      canEditChapter,
      handleOpenEditChapter,
      pronouns.possessiveCapitalized,
    ]
  );

  if (isLoadingNode && !node) {
    return (
      <View className="flex-1 bg-canvas">
        <MemoryDetailSkeleton />
      </View>
    );
  }

  if (!node) {
    return (
      <View
        style={{ paddingTop: insets.top + 20 }}
        className="flex-1 bg-canvas px-6 items-center justify-center"
      >
        <Text className="font-serif text-xl text-ink">Chapter not found</Text>
        <Text className="mt-2 text-center font-sans text-xs text-ink-secondary">
          This chapter may have been removed or is pending sync.
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="mt-6 rounded-full bg-sand px-5 py-2.5"
        >
          <Text className="font-sans text-sm font-semibold text-ink">
            Back to Keepsake
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-canvas">
      {/* 1. TOP HEADER (Navigation + Actions + Search) */}
      <ChapterHeader
        viewMode={viewMode}
        onToggleViewMode={() => {
          if (viewMode === "novel") {
            setViewMode("grid");
          } else {
            setSelectedPageIndex(0);
            setActivePageIndex(0);
            setViewMode("novel");
          }
        }}
        onBack={() => router.back()}
        onOpenMenu={handleOpenChapterMenu}
        isSearchActive={isSearchActive}
        setIsSearchActive={setIsSearchActive}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        filterKind={filterKind}
        setFilterKind={setFilterKind}
        filterMenuActions={filterMenuActions}
        topInset={insets.top + 8}
      />

      {/* 2. VIEW 1: NOVEL BOOK READER */}
      {viewMode === "novel" ? (
        <View className="flex-1" style={{ paddingTop: insets.top + 60 }}>
          <FlatList
            key={`novel_book_${selectedPageIndex}_${displayedMoments.length}`}
            data={bookPages}
            horizontal
            pagingEnabled
            decelerationRate="fast"
            disableIntervalMomentum
            directionalLockEnabled
            bounces={false}
            overScrollMode="never"
            showsHorizontalScrollIndicator={false}
            windowSize={3}
            maxToRenderPerBatch={2}
            initialNumToRender={2}
            removeClippedSubviews={Platform.OS === "android"}
            keyExtractor={(item) => item.id}
            initialScrollIndex={
              selectedPageIndex > 0 && selectedPageIndex < bookPages.length
                ? selectedPageIndex
                : undefined
            }
            getItemLayout={(_, index) => ({
              length: screenWidth,
              offset: screenWidth * index,
              index,
            })}
            onScrollToIndexFailed={() => {
              // Graceful recovery: FlatList renders on frame 1
            }}
            onMomentumScrollEnd={(e) => {
              const offsetX = e.nativeEvent.contentOffset.x;
              if (screenWidth > 0) {
                const nextIndex = Math.max(
                  0,
                  Math.min(
                    bookPages.length - 1,
                    Math.round(offsetX / screenWidth)
                  )
                );
                setActivePageIndex((prev) =>
                  prev === nextIndex ? prev : nextIndex
                );
              }
            }}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            renderItem={renderNovelLeaf}
          />

          {/* IPHONE PHOTOS-STYLE BOTTOM ACTION TOOLBAR */}
          <ChapterToolbar
            currentLeafType={currentLeaf?.type}
            currentPageIndex={activePageIndex}
            totalMomentsCount={displayedMoments.length}
            bottomInset={insets.bottom}
            canEdit={canEditCurrentLeaf}
            canDelete={canDeleteCurrentLeaf}
            onShare={() => {
              setIsShareModalOpen(true);
            }}
            onEdit={() => {
              if (currentLeaf?.type === "prologue") {
                handleOpenEditChapter();
              } else if (currentMoment) {
                handleOpenEditMoment(currentMoment);
              }
            }}
            onDelete={() => {
              if (currentLeaf?.type === "prologue") {
                handleDeleteChapter();
              } else if (currentMoment) {
                handleDeleteMoment(currentMoment);
              }
            }}
          />
        </View>
      ) : (
        /* 3. VIEW 2: GALLERY MOSAIC */
        <MosaicGridView
          moments={displayedMoments}
          screenWidth={screenWidth}
          topInset={insets.top}
          bottomInset={insets.bottom}
          hasMoreMoments={false}
          isFetchingMoments={false}
          onEndReached={() => {}}
          onSelectMoment={handleSelectMomentFromGrid}
          refreshControl={refreshControlElement}
        />
      )}

      {/* 4. EDIT CHAPTER MODAL */}
      <EditChapterModal
        visible={isEditChapterOpen}
        onClose={() => setIsEditChapterOpen(false)}
        onSave={handleSaveChapter}
        isSaving={isUpdatingMemory}
        title={chapterTitle}
        setTitle={setChapterTitle}
        description={chapterDescription}
        setDescription={setChapterDescription}
        location={chapterLocation}
        setLocation={setChapterLocation}
        onMerge={() => setIsMergeModalOpen(true)}
      />

      {/* MULTI-CHAPTER MERGE MODAL */}
      <MergeChaptersModal
        visible={isMergeModalOpen}
        onClose={() => setIsMergeModalOpen(false)}
        chapters={allChapters}
        childId={effectiveChildId}
        initialSelectedChapterId={node?._id}
        onMergedSuccess={(merged) => {
          triggerHaptic("success");
          router.replace(`/memory/${merged._id}`);
        }}
      />

      {/* 5. EDIT MOMENT MODAL */}
      <EditMomentModal
        moment={editingMoment}
        onClose={() => setEditingMoment(null)}
        onSave={handleSaveMoment}
        isSaving={isUpdatingMoment}
        caption={momentCaption}
        setCaption={setMomentCaption}
        verbatimQuote={momentVerbatimQuote}
        setVerbatimQuote={setMomentVerbatimQuote}
        quoteContext={momentQuoteContext}
        setQuoteContext={setMomentQuoteContext}
        textBody={momentTextBody}
        setTextBody={setMomentTextBody}
      />

      {/* 6. SHARE KEEPSAKE CARD MODAL */}
      <ShareMomentModal
        visible={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        childName={child?.firstName || "Keepsake"}
        relationshipType={child?.relationshipType}
        childAge={
          currentMoment?.ageAtCapture?.formatted ||
          node?.ageAtCapture?.formatted ||
          currentMoment?.ageAtCapture?.narrative ||
          node?.ageAtCapture?.narrative
        }
        dateString={
          currentMoment?.occurredAt
            ? new Date(currentMoment.occurredAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })
            : node?.displayDate || ""
        }
        authorName={
          currentMoment?.capturedBy?.name ||
          node?.capturedBy?.name ||
          "Family Archivist"
        }
        authorRole={
          currentMoment?.capturedBy?.roleTitle ||
          node?.capturedBy?.roleTitle ||
          "Family Archivist"
        }
        chapterTitle={node?.title || ""}
        description={node?.description}
        locationName={node?.locationName}
        moment={currentMoment || undefined}
        coverImageUri={coverImageUri}
        coverVideoUri={coverVideoUri}
        coverAssetKey={coverAssetKey}
      />

      {/* 7. FULLSCREEN IMAGE LIGHTBOX MODAL (NO CAPTIONS) */}
      <FullscreenImageViewerModal
        visible={!!fullscreenPhotoUri}
        imageUri={fullscreenPhotoUri}
        onClose={() => setFullscreenPhotoUri(null)}
      />

      {/* 8. ANDROID-NATIVE CHAPTER ACTIONS BOTTOM SHEET */}
      {Platform.OS !== "ios" && (
        <Modal
          visible={isAndroidMenuOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setIsAndroidMenuOpen(false)}
        >
          <TouchableOpacity
            style={{
              flex: 1,
              backgroundColor: "rgba(0, 0, 0, 0.45)",
              justifyContent: "flex-end",
            }}
            activeOpacity={1}
            onPress={() => setIsAndroidMenuOpen(false)}
          >
            <View
              style={{
                backgroundColor: "#FAF7F2",
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                paddingHorizontal: 20,
                paddingTop: 20,
                paddingBottom: Math.max(insets.bottom, 24),
              }}
            >
              <Text className="font-serif text-lg font-bold text-ink mb-3">
                Chapter Actions
              </Text>

              <TouchableOpacity
                className="flex-row items-center py-3.5 border-b border-sand-border active:opacity-70"
                onPress={() => {
                  setIsAndroidMenuOpen(false);
                  triggerHaptic("medium");
                  setIsShareModalOpen(true);
                }}
              >
                <Share2 size={20} color={ArchiveColors.ink} />
                <Text className="ml-3.5 font-sans text-base text-ink">
                  Share Keepsake Card
                </Text>
              </TouchableOpacity>

              {!isViewer && (
                <TouchableOpacity
                  className="flex-row items-center py-3.5 border-b border-sand-border active:opacity-70"
                  onPress={() => {
                    setIsAndroidMenuOpen(false);
                    triggerHaptic("medium");
                    router.push({
                      pathname: "/(tabs)/capture",
                      params: { memoryId: node?._id },
                    });
                  }}
                >
                  <PlusCircle size={20} color={ArchiveColors.ink} />
                  <Text className="ml-3.5 font-sans text-base text-ink">
                    Add Moment to Chapter
                  </Text>
                </TouchableOpacity>
              )}

              {canEditChapter && (
                <TouchableOpacity
                  className="flex-row items-center py-3.5 border-b border-sand-border active:opacity-70"
                  onPress={() => {
                    setIsAndroidMenuOpen(false);
                    triggerHaptic("light");
                    handleOpenEditChapter();
                  }}
                >
                  <Edit3 size={20} color={ArchiveColors.ink} />
                  <Text className="ml-3.5 font-sans text-base text-ink">
                    Edit Chapter Details
                  </Text>
                </TouchableOpacity>
              )}

              {canEditChapter && (
                <TouchableOpacity
                  className="flex-row items-center py-3.5 border-b border-sand-border active:opacity-70"
                  onPress={() => {
                    setIsAndroidMenuOpen(false);
                    handleDeleteChapter();
                  }}
                >
                  <Trash2 size={20} color="#DC2626" />
                  <Text className="ml-3.5 font-sans text-base text-red-600 font-medium">
                    Delete Chapter
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                className="items-center justify-center py-3.5 mt-3 rounded-2xl bg-sand/80 active:opacity-70"
                onPress={() => setIsAndroidMenuOpen(false)}
              >
                <Text className="font-sans-medium text-sm text-ink-secondary">
                  Cancel
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>
      )}
    </View>
  );
}
