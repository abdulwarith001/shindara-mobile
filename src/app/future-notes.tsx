import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSelector } from "react-redux";
import { Button as SwiftUIButton, Host } from "@expo/ui/swift-ui";
import {
  buttonBorderShape,
  buttonStyle,
  controlSize,
  labelStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import {
  ChevronLeft,
  Feather,
  Hourglass,
  Lock,
  LockOpen,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react-native";

import { RootState } from "../store/store";
import { ArchiveColors } from "../constants/theme";
import { TimeCapsuleLetter } from "../data/types";
import { AppButton, triggerHaptic } from "../components/ui/Button";
import {
  useGetCapsulesQuery,
  useDeleteCapsuleMutation,
} from "../slices/capsuleApiSlice";

// ============================================================================
// 1. HELPER FUNCTIONS & FORMATTERS
// ============================================================================
function formatCountdown(unlockDateStr: string): {
  isUnlocked: boolean;
  badgeLabel: string;
  countdownText: string;
  sealedDateText: string;
} {
  const now = new Date();
  const unlockDate = new Date(unlockDateStr);
  const diffMs = unlockDate.getTime() - now.getTime();

  const formattedDate = unlockDate.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  if (diffMs <= 0) {
    return {
      isUnlocked: true,
      badgeLabel: "Unlocked Letter",
      countdownText: "Ready",
      sealedDateText: `Unlocked ${formattedDate}`,
    };
  }

  const diffDays = Math.max(1, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
  const diffYears = Math.floor(diffDays / 365.25);
  const remDays = diffDays - Math.floor(diffYears * 365.25);
  const diffMonths = Math.floor(remDays / 30.4375);

  let countdownText = "";
  if (diffYears > 0) {
    countdownText = `${diffYears} ${diffYears === 1 ? "yr" : "yrs"} left`;
  } else if (diffMonths > 0) {
    countdownText = `${diffMonths} ${diffMonths === 1 ? "mo" : "mos"} left`;
  } else if (diffDays > 1) {
    countdownText = `${diffDays}d left`;
  } else {
    countdownText = "Tomorrow";
  }

  return {
    isUnlocked: false,
    badgeLabel: "Vault Sealed",
    countdownText,
    sealedDateText: `Sealed until ${formattedDate}`,
  };
}

// ============================================================================
// 2. WAX SEAL KEEPSAKE CAPSULE CARD
// ============================================================================
function CapsuleVaultCard({
  capsule,
  onPress,
}: {
  capsule: TimeCapsuleLetter;
  onPress: () => void;
}) {
  const { isUnlocked, countdownText, sealedDateText } = useMemo(
    () => formatCountdown(capsule.unlockDate),
    [capsule.unlockDate]
  );

  return (
    <Pressable
      onPress={() => {
        triggerHaptic("selection");
        onPress();
      }}
      className="mb-4 overflow-hidden rounded-3xl border border-sand-border bg-surface p-5 shadow-xs active:opacity-90"
    >
      {/* Top Header: Wax Seal Stamp & Countdown Badge */}
      <View className="flex-row items-center justify-between pb-3.5 border-b border-sand-border/70">
        <View className="flex-row items-center gap-3 flex-1 min-w-0 mr-2.5">
          {/* Circular Wax Seal Emblem */}
          <View
            style={{
              width: 42,
              height: 42,
              borderRadius: 21,
              backgroundColor: isUnlocked ? "#F4EBD9" : "#8A2522", // Unlocked gold or crimson wax
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 2,
              borderColor: isUnlocked ? ArchiveColors.ochre : "#B23B38",
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.15,
              shadowRadius: 4,
            }}
          >
            {isUnlocked ? (
              <Sparkles size={19} color={ArchiveColors.ochre} />
            ) : (
              <Lock size={18} color="#FAF7F2" />
            )}
          </View>

          <View className="flex-1 min-w-0">
            <Text
              numberOfLines={1}
              style={{
                fontFamily: "JetBrainsMono_600SemiBold",
                fontSize: 10,
                textTransform: "uppercase",
                letterSpacing: 1.2,
                color: isUnlocked ? ArchiveColors.ochre : "#8A2522",
              }}
            >
              {capsule.milestone}
            </Text>
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              className="font-sans text-xs text-ink-secondary mt-0.5"
            >
              {sealedDateText}
            </Text>
          </View>
        </View>

        {/* Status Pill */}
        <View
          className={`flex-row items-center gap-1 rounded-full px-2.5 py-1 shrink-0 ${
            isUnlocked ? "bg-ochre-soft/50" : "bg-sand"
          }`}
        >
          {isUnlocked ? (
            <LockOpen size={11} color={ArchiveColors.ochre} />
          ) : (
            <Hourglass size={11} color={ArchiveColors.inkSecondary} />
          )}
          <Text
            className={`font-mono text-[10.5px] font-semibold ${
              isUnlocked ? "text-ochre" : "text-ink-secondary"
            }`}
          >
            {countdownText}
          </Text>
        </View>
      </View>

      {/* Body: Letter Title */}
      <View className="py-3.5">
        <Text className="font-serif text-xl font-bold text-ink leading-snug">
          {capsule.title}
        </Text>

        <Text
          numberOfLines={2}
          className="mt-1.5 font-sans text-sm text-ink-secondary leading-relaxed"
        >
          {isUnlocked
            ? capsule.content || "Tap to unfold and read this treasured letter."
            : capsule.isAuthor
            ? "Sealed in vault. Only you (the author) can preview this note before unlock."
            : "Sealed securely with wax in the heirloom vault. Unlocks automatically on milestone."}
        </Text>
      </View>

      {/* Footer: Author Attribution */}
      <View className="pt-3 border-t border-sand-border/70 flex-row items-center justify-between">
        <Text className="font-sans text-xs text-ink-muted italic">
          Penned with love by {capsule.authorName} · {capsule.authorRole}
        </Text>

        <View className="flex-row items-center gap-1">
          <Text className="font-sans text-xs font-medium text-ochre">
            {isUnlocked ? "Read Letter" : capsule.isAuthor ? "Inspect Seal" : "View Seal"}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

// ============================================================================
// 3. READ / INSPECT CAPSULE MODAL
// ============================================================================
function ReadCapsuleModal({
  capsule,
  onClose,
  onDelete,
}: {
  capsule: TimeCapsuleLetter | null;
  onClose: () => void;
  onDelete: (id: string) => void;
}) {
  if (!capsule) return null;

  const { isUnlocked, countdownText, sealedDateText } = formatCountdown(
    capsule.unlockDate
  );

  return (
    <Modal
      visible={Boolean(capsule)}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end bg-black/60">
        <View className="max-h-[92%] rounded-t-3xl border-t border-sand-border bg-canvas px-6 pt-5 pb-9 shadow-2xl">
          {/* Header */}
          <View className="flex-row items-center justify-between pb-3.5 border-b border-sand-border/70">
            <View className="flex-row items-center gap-2">
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: isUnlocked ? "#F4EBD9" : "#8A2522",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {isUnlocked ? (
                  <Sparkles size={16} color={ArchiveColors.ochre} />
                ) : (
                  <Lock size={15} color="#FAF7F2" />
                )}
              </View>
              <Text className="font-serif text-lg font-semibold text-ink">
                {isUnlocked ? "Unsealed Letter" : "Vault Sealed Note"}
              </Text>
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

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingVertical: 16 }}
          >
            {/* Letter Parchment Presentation */}
            <View
              style={{
                backgroundColor: "#FAF7F2",
                borderRadius: 20,
                padding: 22,
                borderWidth: 1.5,
                borderColor: isUnlocked ? ArchiveColors.ochre : "#8A2522",
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.08,
                shadowRadius: 10,
              }}
            >
              {/* Wax Seal Ribbon Banner */}
              <View className="items-center pb-3 border-b border-stone-line/70">
                <Text className="font-mono text-[10px] uppercase tracking-widest text-ochre font-semibold">
                  {capsule.milestone}
                </Text>
                <Text className="mt-1 font-serif text-2xl font-bold text-ink text-center">
                  {capsule.title}
                </Text>
                <Text className="mt-1 font-sans text-xs text-ink-secondary text-center">
                  {sealedDateText} · {countdownText}
                </Text>
              </View>

              {/* Letter Narrative Body */}
              <View className="py-5">
                {isUnlocked || capsule.content ? (
                  <Text className="font-serif text-[16px] leading-[28px] text-ink">
                    {capsule.content}
                  </Text>
                ) : (
                  <View className="py-8 items-center justify-center px-4">
                    <View className="h-16 w-16 items-center justify-center rounded-full bg-[#8A2522]/15 mb-3">
                      <Lock size={28} color="#8A2522" />
                    </View>
                    <Text className="font-serif text-lg text-ink font-semibold text-center">
                      Sealed with Red Wax
                    </Text>
                    <Text className="mt-2 font-sans text-xs text-ink-secondary text-center leading-5 max-w-[260px]">
                      This letter is sealed until {capsule.milestone} arrives. The contents are locked in the vault and cannot be opened until the milestone date.
                    </Text>
                  </View>
                )}
              </View>

              {/* Author Sign-off Signature */}
              <View className="pt-4 border-t border-stone-line/70">
                <Text className="font-sans text-xs text-ink-muted">
                  Written with love,
                </Text>
                <Text className="mt-0.5 font-serif text-base font-semibold text-ink">
                  {capsule.authorName} ({capsule.authorRole})
                </Text>
              </View>
            </View>

            {/* Author Actions: Delete Note */}
            {capsule.isAuthor ? (
              <TouchableOpacity
                onPress={() => {
                  triggerHaptic("warning");
                  Alert.alert(
                    "Remove Sealed Note",
                    "Are you sure you want to delete this sealed note from the vault?",
                    [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Delete Note",
                        style: "destructive",
                        onPress: () => {
                          onDelete(capsule._id);
                          onClose();
                        },
                      },
                    ]
                  );
                }}
                className="mt-6 flex-row items-center justify-center gap-2 py-2"
              >
                <Trash2 size={14} color="#DC2626" />
                <Text className="font-sans text-xs font-semibold text-red-600">
                  Delete from Vault
                </Text>
              </TouchableOpacity>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ============================================================================
// 4. MAIN TIME CAPSULE VAULT SCREEN
// ============================================================================
export default function FutureNotesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const child = useSelector((state: RootState) => state.globalAuth.activeChild);
  const childId = child?._id || "";
  const childName = child?.firstName || "Keepsake";
  const relationshipType = child?.relationshipType || "child";
  const isViewer =
    child?.userAccessRole === "viewer" || child?.isReadOnly === true;

  const {
    data: capsules = [],
    isLoading,
    refetch,
  } = useGetCapsulesQuery(childId, { skip: !childId });

  const [deleteCapsule] = useDeleteCapsuleMutation();

  const [readingCapsule, setReadingCapsule] = useState<TimeCapsuleLetter | null>(
    null
  );
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refetch();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteCapsule(id).unwrap();
      triggerHaptic("success");
    } catch (err: any) {
      Alert.alert(
        "Could Not Delete",
        err?.data?.message || err?.message || "Failed to remove letter."
      );
    }
  };

  // Stats calculation
  const lockedCount = useMemo(
    () => capsules.filter((c) => c.isLocked).length,
    [capsules]
  );
  const unlockedCount = useMemo(
    () => capsules.filter((c) => !c.isLocked).length,
    [capsules]
  );

  return (
    <View className="flex-1 bg-canvas">
      {/* 1. TOP HEADER WITH NATIVE LIQUID GLASS BACK & COMPOSE BUTTON */}
      <View
        style={{ paddingTop: insets.top + 10 }}
        className="px-5 pb-3 flex-row items-center justify-between"
      >
        <View style={{ width: 42, height: 42 }}>
          {Platform.OS === "ios" ? (
            <Host style={{ width: 42, height: 42 }}>
              <SwiftUIButton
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
          ) : (
            <TouchableOpacity
              onPress={() => {
                triggerHaptic("light");
                router.back();
              }}
              activeOpacity={0.7}
              className="h-[42px] w-[42px] items-center justify-center rounded-full bg-sand/80 active:opacity-70"
            >
              <ChevronLeft size={20} color={ArchiveColors.ink} />
            </TouchableOpacity>
          )}
        </View>

        <Text className="font-serif text-xl text-ink font-semibold">
          Locked Future Notes
        </Text>

        {!isViewer ? (
          <View style={{ width: 42, height: 42 }}>
            {Platform.OS === "ios" ? (
              <Host style={{ width: 42, height: 42 }}>
                <SwiftUIButton
                  label="Compose"
                  systemImage="plus"
                  onPress={() => {
                    triggerHaptic("medium");
                    router.push("/compose-future-note");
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
                  triggerHaptic("medium");
                  router.push("/compose-future-note");
                }}
                activeOpacity={0.7}
                className="h-[42px] w-[42px] items-center justify-center rounded-full bg-sand/80 active:opacity-70"
              >
                <Plus size={20} color={ArchiveColors.ink} />
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={{ width: 42, height: 42 }} />
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={ArchiveColors.ochre}
            colors={[ArchiveColors.ochre]}
          />
        }
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 12,
          paddingBottom: insets.bottom + 60,
        }}
      >
        {/* 2. VAULT OVERVIEW BANNER */}
        <View className="mb-6 rounded-3xl border border-sand-border bg-surface p-5">
          <View className="flex-row items-center justify-between mb-3">
            <View className="flex-row items-center gap-2.5">
              <View className="h-10 w-10 items-center justify-center rounded-2xl bg-[#8A2522]/15">
                <Lock size={20} color="#8A2522" />
              </View>
              <View>
                <Text className="font-serif text-base font-bold text-ink">
                  {childName}’s Time Capsule Vault
                </Text>
                <Text className="font-sans text-xs text-ink-secondary">
                  Letters sealed until future milestones
                </Text>
              </View>
            </View>
          </View>

          {/* Counts Bar */}
          <View className="flex-row items-center justify-between rounded-2xl bg-canvas p-3 border border-sand-border">
            <View className="items-center flex-1 border-r border-sand-border">
              <Text className="font-mono text-base font-bold text-ink">
                {capsules.length}
              </Text>
              <Text className="font-sans text-[11px] text-ink-secondary">
                Total Letters
              </Text>
            </View>
            <View className="items-center flex-1 border-r border-sand-border">
              <Text className="font-mono text-base font-bold text-[#8A2522]">
                {lockedCount}
              </Text>
              <Text className="font-sans text-[11px] text-ink-secondary">
                Sealed
              </Text>
            </View>
            <View className="items-center flex-1">
              <Text className="font-mono text-base font-bold text-ochre">
                {unlockedCount}
              </Text>
              <Text className="font-sans text-[11px] text-ink-secondary">
                Unlocked
              </Text>
            </View>
          </View>
        </View>

        {/* 3. CAPSULES LIST OR EMPTY STATE */}
        {isLoading && capsules.length === 0 ? (
          <View className="py-12 items-center justify-center">
            <ActivityIndicator size="small" color={ArchiveColors.ochre} />
            <Text className="mt-3 font-sans text-xs text-ink-muted">
              Opening vault archives...
            </Text>
          </View>
        ) : capsules.length === 0 ? (
          <View className="py-12 items-center px-4">
            <View className="h-20 w-20 items-center justify-center rounded-full bg-[#8A2522]/10 mb-4">
              <Feather size={32} color="#8A2522" />
            </View>
            <Text className="font-serif text-2xl text-ink text-center font-bold">
              No Letters Sealed Yet
            </Text>
            <Text className="mt-2 font-sans text-sm text-ink-secondary text-center leading-relaxed max-w-[280px]">
              {relationshipType === "partner"
                ? `Pen an intimate love note or future letter for ${childName} to be sealed with red wax and opened on a future anniversary or milestone.`
                : relationshipType === "friend"
                ? `Pen a note for ${childName} to be sealed with red wax and opened on a future birthday or friendship milestone.`
                : relationshipType === "self"
                ? `Write a letter to your future self, sealed with red wax until the milestone date you choose.`
                : `Pen an intimate letter or wisdom for ${childName} to be sealed with red wax and opened on their 18th birthday or graduation day.`}
            </Text>
            {!isViewer ? (
              <View className="mt-6 w-full max-w-[220px]">
                <AppButton
                  label="Seal First Letter"
                  shiny
                  onPress={() => {
                    triggerHaptic("medium");
                    router.push("/compose-future-note");
                  }}
                />
              </View>
            ) : null}
          </View>
        ) : (
          <View>
            {capsules.map((cap) => (
              <CapsuleVaultCard
                key={cap._id}
                capsule={cap}
                onPress={() => setReadingCapsule(cap)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      {/* 4. READ MODAL */}
      <ReadCapsuleModal
        capsule={readingCapsule}
        onClose={() => setReadingCapsule(null)}
        onDelete={handleDelete}
      />
    </View>
  );
}


