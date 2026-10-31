import { Button as SwiftUIButton, Host } from "@expo/ui/swift-ui";
import {
  buttonBorderShape,
  buttonStyle,
  controlSize,
  labelStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import React, { useState } from "react";
import {
  Alert,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Camera, Check, Edit2, Plus, Trash2 } from "lucide-react-native";
import {
  addChild,
  deleteChild,
  setActiveChild,
  updateChild,
  useArchiveSession,
} from "../data/archiveData";
import { ChildGender, ChildProfile } from "../data/types";
import { AppButton, triggerHaptic } from "../components/ui/Button";
import {
  CalendarDateValue,
  DateCalendarPicker,
} from "../components/ui/DateCalendarPicker";
import { ArchiveColors } from "../constants/theme";

export default function ChildrenScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const session = useArchiveSession();

  // Edit Child Sheet State
  const [editingChild, setEditingChild] = useState<ChildProfile | null>(null);
  const [editFirstName, setEditFirstName] = useState("");
  const [editGender, setEditGender] = useState<ChildGender>("girl");
  const [editBirthDate, setEditBirthDate] = useState<CalendarDateValue>({
    year: 2024,
    monthIndex: 6,
    day: 19,
  });
  const [editAvatarUri, setEditAvatarUri] = useState<string | undefined>(undefined);

  // Add Child Sheet State (No photo picker - creation is kept clean)
  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [newFirstName, setNewFirstName] = useState("");
  const [newGender, setNewGender] = useState<ChildGender>("girl");
  const [newBirthDate, setNewBirthDate] = useState<CalendarDateValue>({
    year: 2026,
    monthIndex: 6,
    day: 19,
  });

  // Calculate age display helper
  const getAgeDisplay = (isoDate: string) => {
    const bDate = new Date(isoDate);
    const diffMs = Date.now() - bDate.getTime();
    const yearsOld = Math.max(0, Math.floor(diffMs / (365.25 * 24 * 60 * 60 * 1000)));
    return yearsOld === 1 ? "1 Year Old" : `${yearsOld} Years Old`;
  };

  const getFormattedBirthDate = (isoDate: string) => {
    return new Date(isoDate).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  };

  // Open Edit Sheet
  const handleOpenEdit = (child: ChildProfile) => {
    triggerHaptic("medium");
    setEditingChild(child);
    setEditFirstName(child.firstName);
    setEditGender(child.gender);
    setEditAvatarUri(child.avatarUri);
    setEditBirthDate({
      year: child.birthDate.year,
      monthIndex: child.birthDate.monthIndex,
      day: child.birthDate.day,
    });
  };

  // Pick Avatar strictly for Edit
  const handlePickEditAvatar = async () => {
    triggerHaptic("light");
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        setEditAvatarUri(result.assets[0].uri);
        triggerHaptic("selection");
      }
    } catch {
      Alert.alert(
        "Photo Library Error",
        "Unable to access the photo library. Please check app permissions."
      );
    }
  };

  // Save Edit Child
  const handleSaveEdit = () => {
    if (!editingChild) return;
    const trimmed = editFirstName.trim();
    if (!trimmed) {
      Alert.alert("Name Required", "Please enter the child’s first name.");
      return;
    }

    const isoDate = new Date(
      Date.UTC(editBirthDate.year, editBirthDate.monthIndex, editBirthDate.day, 12, 0, 0)
    ).toISOString();

    updateChild(editingChild._id, {
      firstName: trimmed,
      gender: editGender,
      birthDate: {
        year: editBirthDate.year,
        monthIndex: editBirthDate.monthIndex,
        day: editBirthDate.day,
        isoDate,
      },
      avatarUri: editAvatarUri,
    });

    triggerHaptic("success");
    setEditingChild(null);
  };

  // Handle Switch Active
  const handleSetActive = (childId: string) => {
    triggerHaptic("selection");
    setActiveChild(childId);
    router.push("/switch-success");
  };

  // Handle Delete Child
  const handleDeleteChild = (child: ChildProfile) => {
    if (session.children.length <= 1) {
      Alert.alert(
        "Cannot Delete",
        "Your account must have at least one child profile."
      );
      return;
    }

    Alert.alert(
      "Delete Child",
      `Are you sure you want to delete ${child.firstName}’s profile and memories? This action cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deleteChild(child._id);
            setEditingChild(null);
            triggerHaptic("success");
          },
        },
      ]
    );
  };

  // Handle Save New Child
  const handleSaveNewChild = () => {
    const trimmed = newFirstName.trim();
    if (!trimmed) {
      Alert.alert("Name Required", "Please enter the child’s first name.");
      return;
    }

    const isoDate = new Date(
      Date.UTC(newBirthDate.year, newBirthDate.monthIndex, newBirthDate.day, 12, 0, 0)
    ).toISOString();

    addChild({
      firstName: trimmed,
      gender: newGender,
      birthDate: {
        year: newBirthDate.year,
        monthIndex: newBirthDate.monthIndex,
        day: newBirthDate.day,
        isoDate,
      },
      coverVolumeTitle: "The Early Years",
    });

    triggerHaptic("success");
    setIsAddModalVisible(false);
    setNewFirstName("");
  };

  return (
    <View className="flex-1 bg-canvas">
      {/* 100% Native iOS Liquid Glass Navigation Header */}
      <View
        style={{ paddingTop: insets.top + 8 }}
        className="px-5 pb-3 flex-row items-center justify-between"
      >
        <View style={{ width: 44, height: 44 }}>
          <Host style={{ width: 44, height: 44 }}>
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
        </View>

        <Text className="font-serif text-lg font-semibold text-ink">
          Children
        </Text>

        <View style={{ width: 44, height: 44 }}>
          <Host style={{ width: 44, height: 44 }}>
            <SwiftUIButton
              label="Add"
              systemImage="plus"
              onPress={() => {
                triggerHaptic("medium");
                setIsAddModalVisible(true);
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

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: 20,
          paddingBottom: insets.bottom + 40,
          paddingHorizontal: 20,
        }}
      >
        <Text className="font-serif text-2xl font-normal text-ink">
          Family Profiles
        </Text>
        <Text className="mt-1 font-sans text-xs text-ink-secondary mb-6">
          Switch between children or update names, birthdays, and pronouns.
        </Text>

        {/* Children Cards List */}
        <View className="gap-4">
          {session.children.map((child) => {
            const isActive = child._id === session.child._id;
            const ageText = getAgeDisplay(child.birthDate.isoDate);
            const birthText = getFormattedBirthDate(child.birthDate.isoDate);

            return (
              <View
                key={child._id}
                className={`rounded-3xl border bg-surface p-5 ${
                  isActive ? "border-gold/60" : "border-sand-border"
                }`}
              >
                <View className="flex-row items-start justify-between">
                  <View className="flex-row items-center gap-3.5">
                    <View className="relative">
                      {child.avatarUri ? (
                        <View
                          style={{
                            width: 56,
                            height: 56,
                            borderRadius: 28,
                            overflow: "hidden",
                            borderWidth: isActive ? 2 : 1,
                            borderColor: isActive ? ArchiveColors.ochre : "#E8E3DA",
                            backgroundColor: ArchiveColors.sand,
                          }}
                        >
                          <Image
                            source={{ uri: child.avatarUri }}
                            style={{ width: "100%", height: "100%" }}
                            contentFit="cover"
                          />
                        </View>
                      ) : (
                        <View
                          className={`h-14 w-14 items-center justify-center rounded-full ${
                            isActive
                              ? "border-2 border-gold bg-sand/80"
                              : "border border-sand-border bg-surface"
                          }`}
                        >
                          <Text
                            className={`font-serif text-2xl font-normal ${
                              isActive ? "text-gold" : "text-ink-secondary"
                            }`}
                          >
                            {child.firstName.charAt(0)}
                          </Text>
                        </View>
                      )}

                      {isActive && (
                        <View className="absolute bottom-0 right-0 h-4 w-4 items-center justify-center rounded-full border border-surface bg-emerald-500">
                          <Check size={9} color="#FFFFFF" strokeWidth={3} />
                        </View>
                      )}
                    </View>

                    <View>
                      <View className="flex-row items-center gap-2">
                        <Text className="font-serif text-xl font-medium text-ink">
                          {child.firstName}
                        </Text>
                        {isActive && (
                          <View className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5">
                            <Text className="font-mono text-[10px] font-semibold text-emerald-700">
                              Active
                            </Text>
                          </View>
                        )}
                      </View>

                      <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                        {child.gender === "girl" ? "Daughter (She/Her)" : "Son (He/Him)"}
                      </Text>
                    </View>
                  </View>

                  {/* Custom Edit Button */}
                  <View style={{ minWidth: 70 }}>
                    <AppButton
                      label="Edit"
                      variant="secondary"
                      size="sm"
                      fullWidth={false}
                      leftIcon={<Edit2 size={12} color={ArchiveColors.ink} />}
                      onPress={() => handleOpenEdit(child)}
                    />
                  </View>
                </View>

                {/* Metadata Row */}
                <View className="mt-4 flex-row items-center justify-between border-t border-sand-border pt-3.5">
                  <View className="flex-row items-center gap-2">
                    <View className="rounded-full border border-gold/30 bg-gold/10 px-2.5 py-0.5">
                      <Text className="font-mono text-xs font-semibold text-[#A26D23]">
                        {ageText}
                      </Text>
                    </View>
                    <Text className="font-sans text-xs text-ink-secondary">
                      Born {birthText}
                    </Text>
                  </View>

                  {!isActive && (
                    <View style={{ minWidth: 92 }}>
                      <AppButton
                        label="Set Active"
                        variant="primary"
                        size="sm"
                        fullWidth={false}
                        onPress={() => handleSetActive(child._id)}
                      />
                    </View>
                  )}
                </View>
              </View>
            );
          })}
        </View>

        {/* Custom Add Child & Join Archive Buttons */}
        <View className="mt-6 gap-3">
          <AppButton
            label="Add Another Child"
            variant="primary"
            size="lg"
            shiny
            leftIcon={<Plus size={18} color={ArchiveColors.cream} />}
            onPress={() => {
              triggerHaptic("medium");
              setIsAddModalVisible(true);
            }}
          />

          <AppButton
            label="Have an Invite Code? Join Archive"
            variant="secondary"
            size="md"
            onPress={() => {
              triggerHaptic("selection");
              router.push("/join-archive");
            }}
          />
        </View>
      </ScrollView>

      {/* ============================================================== */}
      {/* MODAL: EDIT CHILD DETAILS                                      */}
      {/* ============================================================== */}
      <Modal
        visible={!!editingChild}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setEditingChild(null)}
      >
        {editingChild && (
          <View className="flex-1 bg-canvas">
            {/* Modal Header */}
            <View className="flex-row items-center justify-between px-6 pt-6 pb-4 border-b border-sand-border">
              <Text className="font-serif text-2xl font-normal text-ink">
                Edit {editingChild.firstName}
              </Text>

              {/* Native Liquid Glass Close Button */}
              <View style={{ width: 36, height: 36 }}>
                <Host style={{ width: 36, height: 36 }}>
                  <SwiftUIButton
                    label="Close"
                    systemImage="xmark"
                    onPress={() => {
                      triggerHaptic("light");
                      setEditingChild(null);
                    }}
                    modifiers={[
                      buttonStyle("glass"),
                      buttonBorderShape("circle"),
                      controlSize("small"),
                      labelStyle("iconOnly"),
                      tint(ArchiveColors.ink),
                    ]}
                  />
                </Host>
              </View>
            </View>

            {/* Scrollable Form Body */}
            <ScrollView
              className="flex-1"
              contentContainerStyle={{
                paddingHorizontal: 24,
                paddingTop: 24,
                paddingBottom: 24,
              }}
              showsVerticalScrollIndicator={false}
            >
              {/* Photo Avatar Section (Edit Only) */}
              <View className="items-center pb-6">
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={handlePickEditAvatar}
                  className="relative"
                  style={{ width: 88, height: 88 }}
                >
                  {editAvatarUri ? (
                    <View
                      style={{
                        width: 88,
                        height: 88,
                        borderRadius: 44,
                        overflow: "hidden",
                        borderWidth: 2,
                        borderColor: ArchiveColors.ochre,
                        backgroundColor: ArchiveColors.sand,
                      }}
                    >
                      <Image
                        source={{ uri: editAvatarUri }}
                        style={{ width: "100%", height: "100%" }}
                        contentFit="cover"
                      />
                    </View>
                  ) : (
                    <View
                      style={{
                        width: 88,
                        height: 88,
                        borderRadius: 44,
                        borderWidth: 2,
                        borderColor: ArchiveColors.ochre,
                        backgroundColor: ArchiveColors.sand,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text className="font-serif text-3xl text-gold">
                        {editFirstName ? editFirstName.charAt(0).toUpperCase() : "C"}
                      </Text>
                    </View>
                  )}

                  <View className="absolute bottom-0 right-0 h-7 w-7 items-center justify-center rounded-full bg-espresso border-2 border-canvas shadow-xs">
                    <Camera size={13} color="#F7F5F0" />
                  </View>
                </TouchableOpacity>

                <View className="mt-3 flex-row items-center gap-3">
                  <TouchableOpacity
                    onPress={handlePickEditAvatar}
                    className="py-1 px-3.5 rounded-full bg-sand active:opacity-70 border border-sand-border"
                  >
                    <Text className="font-sans text-xs font-medium text-ink">
                      {editAvatarUri ? "Change Photo" : "Upload Photo"}
                    </Text>
                  </TouchableOpacity>

                  {editAvatarUri ? (
                    <TouchableOpacity
                      onPress={() => {
                        triggerHaptic("light");
                        setEditAvatarUri(undefined);
                      }}
                      className="py-1 px-2.5 rounded-full active:opacity-70"
                    >
                      <Text className="font-sans text-xs text-terracotta">
                        Remove
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>

              {/* First Name */}
              <Text className="mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
                First Name
              </Text>
              <TextInput
                value={editFirstName}
                onChangeText={setEditFirstName}
                placeholder="Child's first name"
                placeholderTextColor="#9C9488"
                className="rounded-2xl border border-sand-border bg-surface px-4 py-3.5 font-serif text-lg text-ink"
              />

              {/* Gender */}
              <Text className="mt-5 mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
                Daughter or Son?
              </Text>
              <View className="flex-row gap-3">
                <TouchableOpacity
                  onPress={() => {
                    triggerHaptic("selection");
                    setEditGender("girl");
                  }}
                  className={`flex-1 flex-row items-center justify-center gap-2 rounded-2xl border py-3.5 ${
                    editGender === "girl"
                      ? "border-gold bg-gold/15"
                      : "border-sand-border bg-surface"
                  }`}
                >
                  <Text
                    className={`font-sans text-sm font-semibold ${
                      editGender === "girl" ? "text-[#A26D23]" : "text-ink"
                    }`}
                  >
                    Daughter (She/Her)
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    triggerHaptic("selection");
                    setEditGender("boy");
                  }}
                  className={`flex-1 flex-row items-center justify-center gap-2 rounded-2xl border py-3.5 ${
                    editGender === "boy"
                      ? "border-gold bg-gold/15"
                      : "border-sand-border bg-surface"
                  }`}
                >
                  <Text
                    className={`font-sans text-sm font-semibold ${
                      editGender === "boy" ? "text-[#A26D23]" : "text-ink"
                    }`}
                  >
                    Son (He/Him)
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Birth Date */}
              <Text className="mt-5 mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
                Birth Date
              </Text>
              <View className="mb-4">
                <DateCalendarPicker
                  value={editBirthDate}
                  onChange={setEditBirthDate}
                  showAgeBanner
                  bannerPrefix="Born"
                />
              </View>

              {/* Delete Child Action if > 1 child */}
              {session.children.length > 1 && (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => handleDeleteChild(editingChild)}
                  className="mt-6 mb-4 flex-row items-center justify-center gap-2 py-3"
                >
                  <Trash2 size={15} color="#DC2626" />
                  <Text className="font-sans text-xs font-semibold text-red-600">
                    Delete {editingChild.firstName}’s Profile
                  </Text>
                </TouchableOpacity>
              )}
            </ScrollView>

            {/* Fixed Bottom Action Bar */}
            <View
              style={{
                paddingBottom: Math.max(insets.bottom, 24),
              }}
              className="px-6 pt-3 bg-canvas"
            >
              <AppButton
                label="Save Changes"
                variant="primary"
                size="lg"
                shiny
                onPress={handleSaveEdit}
              />
            </View>
          </View>
        )}
      </Modal>

      {/* ============================================================== */}
      {/* MODAL: ADD CHILD                                               */}
      {/* ============================================================== */}
      <Modal
        visible={isAddModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setIsAddModalVisible(false)}
      >
        <View className="flex-1 bg-canvas">
          {/* Modal Header */}
          <View className="flex-row items-center justify-between px-6 pt-6 pb-4 border-b border-sand-border">
            <Text className="font-serif text-2xl font-normal text-ink">
              Add Child
            </Text>

            {/* Native Liquid Glass Close Button */}
            <View style={{ width: 36, height: 36 }}>
              <Host style={{ width: 36, height: 36 }}>
                <SwiftUIButton
                  label="Close"
                  systemImage="xmark"
                  onPress={() => {
                    triggerHaptic("light");
                    setIsAddModalVisible(false);
                  }}
                  modifiers={[
                    buttonStyle("glass"),
                    buttonBorderShape("circle"),
                    controlSize("small"),
                    labelStyle("iconOnly"),
                    tint(ArchiveColors.ink),
                  ]}
                />
              </Host>
            </View>
          </View>

          {/* Scrollable Form Body */}
          <ScrollView
            className="flex-1"
            contentContainerStyle={{
              paddingHorizontal: 24,
              paddingTop: 24,
              paddingBottom: 24,
            }}
            showsVerticalScrollIndicator={false}
          >
            {/* First Name */}
            <Text className="mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
              Child’s First Name
            </Text>
            <TextInput
              value={newFirstName}
              onChangeText={setNewFirstName}
              placeholder="e.g. Maya or Kael"
              placeholderTextColor="#9C9488"
              autoFocus
              className="rounded-2xl border border-sand-border bg-surface px-4 py-3.5 font-serif text-lg text-ink"
            />

            {/* Gender */}
            <Text className="mt-5 mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
              Daughter or Son?
            </Text>
            <View className="flex-row gap-3">
              <TouchableOpacity
                onPress={() => {
                  triggerHaptic("selection");
                  setNewGender("girl");
                }}
                className={`flex-1 flex-row items-center justify-center gap-2 rounded-2xl border py-3.5 ${
                  newGender === "girl"
                    ? "border-gold bg-gold/15"
                    : "border-sand-border bg-surface"
                }`}
              >
                <Text
                  className={`font-sans text-sm font-semibold ${
                    newGender === "girl" ? "text-[#A26D23]" : "text-ink"
                  }`}
                >
                  Daughter (She/Her)
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  triggerHaptic("selection");
                  setNewGender("boy");
                }}
                className={`flex-1 flex-row items-center justify-center gap-2 rounded-2xl border py-3.5 ${
                  newGender === "boy"
                    ? "border-gold bg-gold/15"
                    : "border-sand-border bg-surface"
                }`}
              >
                <Text
                  className={`font-sans text-sm font-semibold ${
                    newGender === "boy" ? "text-[#A26D23]" : "text-ink"
                  }`}
                >
                  Son (He/Him)
                </Text>
              </TouchableOpacity>
            </View>

            {/* Birth Date */}
            <Text className="mt-5 mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
              Birth Date
            </Text>
            <View className="mb-4">
              <DateCalendarPicker
                value={newBirthDate}
                onChange={setNewBirthDate}
                showAgeBanner
                bannerPrefix="Born"
              />
            </View>
          </ScrollView>

          {/* Fixed Bottom Action Bar */}
          <View
            style={{
              paddingBottom: Math.max(insets.bottom, 24),
            }}
            className="px-6 pt-3 bg-canvas"
          >
            <AppButton
              label="Add Child"
              variant="primary"
              size="lg"
              shiny
              onPress={handleSaveNewChild}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}
