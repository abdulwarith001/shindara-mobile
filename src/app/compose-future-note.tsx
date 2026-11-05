import React, { useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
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
import { Calendar, ChevronLeft } from "lucide-react-native";

import { RootState } from "../store/store";
import { ArchiveColors } from "../constants/theme";
import { AppButton, triggerHaptic } from "../components/ui/Button";
import { useCreateCapsuleMutation } from "../slices/capsuleApiSlice";
import {
  CalendarDateValue,
  DateCalendarPicker,
} from "../components/ui/DateCalendarPicker";

interface MilestonePreset {
  label: string;
  targetAge?: number;
  yearsFromNow?: number;
  fixedMonth?: number; // 0-indexed
  fixedDay?: number;
}

const CHILD_MILESTONE_PRESETS: MilestonePreset[] = [
  { label: "16th Birthday", targetAge: 16 },
  { label: "18th Birthday", targetAge: 18 },
  { label: "21st Birthday", targetAge: 21 },
  { label: "High School Graduation", targetAge: 18, fixedMonth: 5, fixedDay: 15 },
  { label: "College Graduation", targetAge: 22, fixedMonth: 5, fixedDay: 20 },
  { label: "Wedding Day", targetAge: 28, fixedMonth: 7, fixedDay: 15 },
  { label: "First Child", targetAge: 30, fixedMonth: 6, fixedDay: 1 },
  { label: "Custom Date" },
];

const PARTNER_MILESTONE_PRESETS: MilestonePreset[] = [
  { label: "Next Anniversary", yearsFromNow: 1 },
  { label: "1 Year From Today", yearsFromNow: 1 },
  { label: "Our Wedding Day", yearsFromNow: 2 },
  { label: "5th Anniversary", yearsFromNow: 5 },
  { label: "First Home", yearsFromNow: 3 },
  { label: "Custom Date" },
];

const FRIEND_MILESTONE_PRESETS: MilestonePreset[] = [
  { label: "Next Birthday", yearsFromNow: 1 },
  { label: "1 Year From Today", yearsFromNow: 1 },
  { label: "5 Years of Friendship", yearsFromNow: 5 },
  { label: "Wedding Day", yearsFromNow: 3 },
  { label: "Custom Date" },
];

const SELF_MILESTONE_PRESETS: MilestonePreset[] = [
  { label: "1 Year From Today", yearsFromNow: 1 },
  { label: "5 Years From Today", yearsFromNow: 5 },
  { label: "Next Birthday", yearsFromNow: 1 },
  { label: "Custom Date" },
];

export default function ComposeFutureNoteScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const child = useSelector((state: RootState) => state.globalAuth.activeChild);
  const childId = child?._id || "";
  const childName = child?.firstName || "Keepsake";
  const relationshipType = child?.relationshipType || "child";

  const milestonePresets = useMemo(() => {
    if (relationshipType === "partner") return PARTNER_MILESTONE_PRESETS;
    if (relationshipType === "friend") return FRIEND_MILESTONE_PRESETS;
    if (relationshipType === "self") return SELF_MILESTONE_PRESETS;
    return CHILD_MILESTONE_PRESETS;
  }, [relationshipType]);

  const [createCapsule, { isLoading: isSealing }] = useCreateCapsuleMutation();

  const initialMilestone = milestonePresets[0]?.label || "1 Year From Today";
  const [selectedMilestone, setSelectedMilestone] = useState(initialMilestone);
  const [customMilestone, setCustomMilestone] = useState("");
  const [title, setTitle] = useState(
    relationshipType === "partner"
      ? "For Our Next Anniversary"
      : relationshipType === "self"
      ? "A Letter to Future Me"
      : `For your ${initialMilestone}`
  );
  const [content, setContent] = useState("");
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Compute default unlock date based on child's birth/milestone date
  const nowYear = new Date().getFullYear();
  const birthYear = child?.birthDate?.year || nowYear;
  const birthMonth = child?.birthDate?.monthIndex ?? new Date().getMonth();
  const birthDay = child?.birthDate?.day || new Date().getDate();

  const [dateValue, setDateValue] = useState<CalendarDateValue>({
    year: relationshipType === "child" ? birthYear + 18 : nowYear + 1,
    monthIndex: birthMonth,
    day: birthDay,
  });

  const handleSelectPreset = (preset: MilestonePreset) => {
    triggerHaptic("selection");
    setSelectedMilestone(preset.label);

    if (preset.targetAge) {
      const targetYear = birthYear + preset.targetAge;
      const targetMonth =
        preset.fixedMonth !== undefined ? preset.fixedMonth : birthMonth;
      const targetDay =
        preset.fixedDay !== undefined ? preset.fixedDay : birthDay;
      setDateValue({
        year: targetYear,
        monthIndex: targetMonth,
        day: targetDay,
      });
    } else if (preset.yearsFromNow) {
      const today = new Date();
      setDateValue({
        year: today.getFullYear() + preset.yearsFromNow,
        monthIndex:
          preset.label.includes("Anniversary") || preset.label.includes("Birthday")
            ? birthMonth
            : today.getMonth(),
        day:
          preset.label.includes("Anniversary") || preset.label.includes("Birthday")
            ? birthDay
            : today.getDate(),
      });
    }

    setTitle(
      relationshipType === "self"
        ? `For ${preset.label}`
        : `For ${preset.label.startsWith("Our ") ? preset.label : `your ${preset.label}`}`
    );
  };

  const unlockDateIso = useMemo(() => {
    const d = new Date(dateValue.year, dateValue.monthIndex, dateValue.day);
    return d.toISOString();
  }, [dateValue]);

  const formattedTargetDate = useMemo(() => {
    const d = new Date(dateValue.year, dateValue.monthIndex, dateValue.day);
    return d.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }, [dateValue]);

  const yearsOptions = useMemo(() => {
    const current = new Date().getFullYear();
    const list: number[] = [];
    for (let y = current; y <= current + 40; y++) {
      list.push(y);
    }
    return list;
  }, []);

  const handleSealLetter = async () => {
    if (!title.trim()) {
      Alert.alert("Title Required", "Please enter a title for your sealed note.");
      return;
    }
    if (!content.trim()) {
      Alert.alert(
        "Letter Content Required",
        "Please write your note or letter to be preserved in the vault."
      );
      return;
    }

    const milestoneName =
      selectedMilestone === "Custom Date"
        ? customMilestone.trim() || "Special Milestone"
        : selectedMilestone;

    triggerHaptic("medium");
    try {
      await createCapsule({
        childId,
        title: title.trim(),
        milestone: milestoneName,
        unlockDate: unlockDateIso,
        content: content.trim(),
      }).unwrap();

      triggerHaptic("success");
      Alert.alert(
        "Letter Sealed in Vault",
        `Your letter has been sealed with red wax and safely locked into ${childName}’s time capsule vault.`,
        [
          {
            text: "View Vault",
            onPress: () => router.back(),
          },
        ]
      );
    } catch (err: any) {
      triggerHaptic("warning");
      Alert.alert(
        "Could Not Seal Letter",
        err?.data?.message || err?.message || "Failed to seal note. Please try again."
      );
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-canvas"
    >
      {/* 1. TOP HEADER */}
      <View
        style={{ paddingTop: insets.top + 10 }}
        className="px-5 pb-3 flex-row items-center justify-between border-b border-sand-border/70"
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

        <View className="items-center">
          <Text className="font-serif text-lg font-bold text-ink">
            Seal a Future Letter
          </Text>
          <Text className="font-sans text-[11px] text-ink-secondary">
            For {childName}’s Vault
          </Text>
        </View>

        <View style={{ width: 42, height: 42 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 18,
          paddingBottom: insets.bottom + 40,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Milestone Preset Chips */}
        <Text className="font-mono text-xs uppercase tracking-wider text-ink-secondary mb-2">
          1. Select Unlock Milestone
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mb-4"
          contentContainerStyle={{ gap: 8 }}
        >
          {milestonePresets.map((p) => {
            const isSelected = selectedMilestone === p.label;
            return (
              <TouchableOpacity
                key={p.label}
                onPress={() => handleSelectPreset(p)}
                className={`rounded-full px-4 py-2 border ${
                  isSelected
                    ? "border-[#8A2522] bg-[#8A2522]"
                    : "border-sand-border bg-surface"
                }`}
              >
                <Text
                  className={`font-sans text-xs font-medium ${
                    isSelected ? "text-cream font-semibold" : "text-ink"
                  }`}
                >
                  {p.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {selectedMilestone === "Custom Date" ? (
          <View className="mb-4">
            <Text className="font-sans text-xs text-ink-secondary mb-1">
              Custom Milestone Name
            </Text>
            <TextInput
              value={customMilestone}
              onChangeText={setCustomMilestone}
              placeholder="e.g., First Day of Medical School"
              placeholderTextColor="#9C9488"
              className="rounded-2xl border border-sand-border bg-surface px-4 py-3 font-sans text-sm text-ink"
            />
          </View>
        ) : null}

        {/* Target Unlock Date Banner */}
        <View className="mb-5 rounded-2xl border border-sand-border bg-surface p-4">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2.5">
              <Calendar size={18} color={ArchiveColors.ochre} />
              <View>
                <Text className="font-sans text-xs text-ink-secondary">
                  Letter Unlocks On
                </Text>
                <Text className="font-serif text-base font-semibold text-ink">
                  {formattedTargetDate}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => {
                triggerHaptic("selection");
                setShowDatePicker((prev) => !prev);
              }}
              className="rounded-full bg-sand px-3 py-1.5"
            >
              <Text className="font-sans text-xs font-medium text-ochre">
                {showDatePicker ? "Done" : "Change Date"}
              </Text>
            </TouchableOpacity>
          </View>

          {showDatePicker ? (
            <View className="mt-3 pt-3 border-t border-sand-border">
              <DateCalendarPicker
                value={dateValue}
                onChange={(next) => {
                  triggerHaptic("selection");
                  setDateValue(next);
                }}
                years={yearsOptions}
                showAgeBanner={false}
              />
            </View>
          ) : null}
        </View>

        {/* Letter Title */}
        <Text className="font-mono text-xs uppercase tracking-wider text-ink-secondary mb-1.5">
          2. Letter Title
        </Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder={`e.g., Words for your ${selectedMilestone}`}
          placeholderTextColor="#9C9488"
          className="mb-5 rounded-2xl border border-sand-border bg-surface px-4 py-3.5 font-serif text-base text-ink"
        />

        {/* Parchment Narrative Textarea */}
        <Text className="font-mono text-xs uppercase tracking-wider text-ink-secondary mb-1.5">
          3. The Letter (Parchment Narrative)
        </Text>

        <View
          style={{
            backgroundColor: "#FAF7F2",
            borderRadius: 22,
            borderWidth: 1.5,
            borderColor: "#E6DFD5",
            padding: 16,
            minHeight: 240,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.04,
            shadowRadius: 6,
          }}
          className="mb-6"
        >
          <TextInput
            value={content}
            onChangeText={setContent}
            placeholder={
              relationshipType === "partner"
                ? `My dearest ${childName},\n\nWhen we open this letter together, I want you to remember how this chapter of our lives felt...`
                : relationshipType === "friend"
                ? `Dear ${childName},\n\nBy the time we unseal this note, we’ll have even more stories to laugh about...`
                : relationshipType === "self"
                ? `Dear Future Me,\n\nRight now, this is what matters most to me and what I hope you carry forward...`
                : `Dear ${childName},\n\nAs I write this to you, you are laughing on the rug in your pajamas...`
            }
            placeholderTextColor="#9C9488"
            multiline
            numberOfLines={10}
            textAlignVertical="top"
            className="flex-1 font-serif text-[16px] text-ink leading-relaxed"
          />
        </View>

        {/* Seal Button */}
        <View className="w-full">
          <AppButton
            label={isSealing ? "Sealing in Vault..." : "Seal Letter in Vault"}
            variant="primary"
            size="lg"
            shiny
            loading={isSealing}
            onPress={handleSealLetter}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

