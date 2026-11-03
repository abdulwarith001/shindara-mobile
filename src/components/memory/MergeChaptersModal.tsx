import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar as RNStatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Check, X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArchiveColors } from "../../constants/theme";
import { MemoryNode } from "../../data/types";
import {
  useGetMemoriesQuery,
  useMergeMemoriesMutation,
} from "../../slices/memoryApiSlice";
import { useSelector } from "react-redux";
import { RootState } from "../../store/store";
import { AppButton, triggerHaptic } from "../ui";

export interface MergeChaptersModalProps {
  visible: boolean;
  onClose: () => void;
  chapters?: MemoryNode[];
  childId?: string;
  initialSelectedChapterId?: string;
  onMergedSuccess?: (mergedChapter: MemoryNode) => void;
}

export function MergeChaptersModal({
  visible,
  onClose,
  chapters,
  childId,
  initialSelectedChapterId,
  onMergedSuccess,
}: MergeChaptersModalProps) {
  const insets = useSafeAreaInsets();
  const activeChild = useSelector(
    (state: RootState) => state.globalAuth.activeChild
  );
  const [mergeMemories, { isLoading: isMerging }] = useMergeMemoriesMutation();

  const targetChildId =
    childId ||
    chapters?.find((c) => c.childId)?.childId ||
    activeChild?._id ||
    "";

  const {
    data: fetchedMemoriesData,
    isLoading: isLoadingMemories,
    error: memoriesError,
  } = useGetMemoriesQuery(
    { childId: targetChildId, limit: 50 },
    { skip: !targetChildId || Boolean(chapters && chapters.length > 0) }
  );

  const availableChapters = useMemo(() => {
    if (chapters && chapters.length > 0) return chapters;
    return fetchedMemoriesData?.items || [];
  }, [chapters, fetchedMemoriesData]);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [mergedTitle, setMergedTitle] = useState<string>("");

  useEffect(() => {
    if (visible && availableChapters.length > 0) {
      if (initialSelectedChapterId) {
        setSelectedIds((prev) =>
          prev.length > 0 && prev.includes(initialSelectedChapterId)
            ? prev
            : [initialSelectedChapterId]
        );
        const initChapter = availableChapters.find(
          (c) => c._id === initialSelectedChapterId
        );
        if (initChapter && !mergedTitle.trim()) {
          setMergedTitle(initChapter.title);
        }
      } else if (selectedIds.length === 0 && availableChapters.length >= 2) {
        setSelectedIds([availableChapters[0]._id, availableChapters[1]._id]);
        setMergedTitle(availableChapters[0].title || "");
      }
    }
  }, [visible, initialSelectedChapterId, availableChapters, mergedTitle, selectedIds.length]);

  // Toggle selection
  const toggleChapterSelection = (id: string) => {
    triggerHaptic("selection");
    setSelectedIds((prev) => {
      let next: string[];
      if (prev.includes(id)) {
        next = prev.filter((item) => item !== id);
      } else {
        next = [...prev, id];
      }

      // If title is empty or was the unselected item's title, update to first available
      if (next.length > 0 && !mergedTitle.trim()) {
        const first = availableChapters.find((c) => c._id === next[0]);
        if (first) setMergedTitle(first.title);
      }
      return next;
    });
  };

  const selectedChapters = useMemo(() => {
    return availableChapters.filter((c) => selectedIds.includes(c._id));
  }, [availableChapters, selectedIds]);

  const totalMomentsCount = useMemo(() => {
    return selectedChapters.reduce(
      (sum, c) => sum + (c.moments?.length || c.momentsCount || 0),
      0
    );
  }, [selectedChapters]);

  const canMerge = selectedIds.length >= 2 && Boolean(mergedTitle.trim());

  const handleExecuteMerge = async () => {
    if (!canMerge || isMerging) return;

    // The first selected chapter acts as the destination chapter
    const targetId = selectedIds[0];
    const sourceIds = selectedIds.slice(1);

    try {
      triggerHaptic("medium");
      const result = await mergeMemories({
        sourceMemoryIds: sourceIds,
        targetMemoryId: targetId,
        mergedTitle: mergedTitle.trim(),
      }).unwrap();

      triggerHaptic("success");
      if (onMergedSuccess) {
        onMergedSuccess(result);
      }
      onClose();
    } catch (err: any) {
      triggerHaptic("warning");
      Alert.alert(
        "Merge Failed",
        err?.data?.message ||
          err?.message ||
          "Failed to merge chapters. Please try again."
      );
    }
  };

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
        {/* Clean Header Bar */}
        <View
          style={{
            paddingTop:
              Platform.OS === "android"
                ? Math.max(insets.top, RNStatusBar.currentHeight ?? 0, 44) + 12
                : 16,
          }}
          className="flex-row items-center justify-between px-5 pb-3 border-b border-sand-border"
        >
          <TouchableOpacity
            onPress={() => {
              triggerHaptic("light");
              onClose();
            }}
            activeOpacity={0.7}
            className="h-10 w-10 items-center justify-center rounded-full bg-sand/80 active:opacity-70"
          >
            <X size={18} color={ArchiveColors.ink} />
          </TouchableOpacity>

          <Text className="font-serif text-lg font-semibold text-ink">
            Merge Chapters
          </Text>

          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 24 }}
          className="flex-1 px-5 pt-5"
        >
          {/* New Chapter Title */}
          <Text className="mb-2 font-mono text-[11px] uppercase tracking-wider text-ink-secondary">
            Merged Chapter Name
          </Text>
          <TextInput
            value={mergedTitle}
            onChangeText={setMergedTitle}
            placeholder="Name for combined chapter"
            placeholderTextColor="#9C9488"
            className="mb-6 rounded-2xl border border-sand-border bg-surface px-4 py-3.5 font-serif text-base text-ink shadow-xs"
          />

          {/* Chapters Checklist */}
          <Text className="mb-3 font-mono text-[11px] uppercase tracking-wider text-ink-secondary">
            Select Chapters ({selectedIds.length} Selected)
          </Text>

          {isLoadingMemories && availableChapters.length === 0 ? (
            <View className="items-center justify-center py-12">
              <ActivityIndicator size="small" color={ArchiveColors.ochre} />
              <Text className="mt-3 font-sans text-xs text-ink-secondary">
                Loading chapters...
              </Text>
            </View>
          ) : availableChapters.length === 0 ? (
            <View className="items-center justify-center rounded-2xl border border-dashed border-sand-border p-8 bg-surface/50">
              <Text className="text-center font-sans text-sm text-ink-secondary">
                {memoriesError
                  ? "Unable to load chapters. Please check your connection and try again."
                  : "No chapters found to merge."}
              </Text>
            </View>
          ) : (
            <View className="gap-2.5">
              {availableChapters.map((ch) => {
                const isChecked = selectedIds.includes(ch._id);
                const momentsCount = ch.moments?.length || ch.momentsCount || 0;

                return (
                  <Pressable
                    key={ch._id}
                    onPress={() => toggleChapterSelection(ch._id)}
                    className={`flex-row items-center rounded-2xl border p-4 active:opacity-85 ${
                      isChecked
                        ? "border-ochre bg-ochre-soft/30"
                        : "border-stone-line bg-surface"
                    }`}
                  >
                    {/* Selection Check Circle */}
                    <View
                      className={`mr-3.5 h-6 w-6 items-center justify-center rounded-full border ${
                        isChecked
                          ? "border-ochre bg-ochre"
                          : "border-stone-line bg-canvas"
                      }`}
                    >
                      {isChecked && (
                        <Check
                          size={12}
                          color={ArchiveColors.cream}
                          strokeWidth={3}
                        />
                      )}
                    </View>

                    {/* Chapter Details */}
                    <View className="flex-1 pr-2">
                      <Text className="font-serif text-base font-semibold text-ink">
                        {ch.title}
                      </Text>
                      <Text className="mt-0.5 font-sans text-xs text-ink-secondary">
                        {momentsCount}{" "}
                        {momentsCount === 1 ? "moment" : "moments"} ·{" "}
                        {ch.displayDate}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </ScrollView>

        {/* Sticky Bottom Summary & Action */}
        <View
          style={{
            paddingBottom: Math.max(insets.bottom, 16) + 8,
          }}
          className="border-t border-sand-border bg-canvas px-5 pt-3"
        >
          {selectedIds.length >= 2 ? (
            <Text className="mb-3 text-center font-sans text-xs text-ink-secondary">
              <Text className="font-sans-bold text-ink">
                {totalMomentsCount} moments
              </Text>{" "}
              will be combined into "{mergedTitle.trim() || "Merged Chapter"}"
            </Text>
          ) : (
            <Text className="mb-3 text-center font-sans text-xs text-ink-muted">
              Select 2 or more chapters to merge
            </Text>
          )}

          <AppButton
            label={
              isMerging
                ? "Merging..."
                : selectedIds.length >= 2
                ? `Merge ${selectedIds.length} Chapters`
                : "Select at Least 2 Chapters"
            }
            shiny={canMerge}
            disabled={!canMerge || isMerging}
            loading={isMerging}
            onPress={handleExecuteMerge}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
