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
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar as RNStatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Camera, Check, ChevronLeft, Edit2, Plus, Trash2, X } from "lucide-react-native";
import LottieView from "lottie-react-native";
import Animated, { FadeInDown, FadeOutUp } from "react-native-reanimated";
import { useDispatch, useSelector } from "react-redux";
import {
  useCreateChildMutation,
  useDeleteChildMutation,
  useGetChildrenQuery,
  useUpdateChildMutation,
} from "../slices/childApiSlice";
import { setActiveChild } from "../slices/globalAuthSlice";
import { useGetCloudinarySignatureMutation } from "../slices/mediaApiSlice";
import { uploadImageToCloudinary } from "../services/MediaUploader";
import { RootState } from "../store/store";
import {
  ChildGender,
  ChildProfile,
  getKeepsakeBadgeLabel,
  getReciprocalPartnerRole,
  getSubjectRoleLabel,
  getViewerRoleInKeepsake,
  inferGenderFromRoleLabel,
  RelationshipType,
} from "../data/types";
import { AppButton, triggerHaptic } from "../components/ui/Button";
import {
  CalendarDateValue,
  DateCalendarPicker,
} from "../components/ui/DateCalendarPicker";
import { ArchiveAssets, ArchiveColors } from "../constants/theme";

const PARTNER_SUBJECT_ROLES = [
  "Girlfriend",
  "Boyfriend",
  "Wife",
  "Husband",
  "Fiancée",
  "Fiancé",
  "Partner",
] as const;

const FRIEND_SUBJECT_ROLES = [
  "Best Friend",
  "Close Friend",
  "Friend",
] as const;

const CHILD_VIEWER_ROLES = [
  "Father",
  "Mother",
  "Guardian",
] as const;

export default function ChildrenScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dispatch = useDispatch();

  const user = useSelector((state: RootState) => state.globalAuth.user);
  const activeChild = useSelector(
    (state: RootState) => state.globalAuth.activeChild
  );
  const {
    data: children = [],
    isLoading: isLoadingChildren,
    refetch: refetchChildren,
  } = useGetChildrenQuery();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await refetchChildren().unwrap();
    } catch {
      // Handled gracefully
    } finally {
      setIsRefreshing(false);
    }
  }, [isRefreshing, refetchChildren]);
  const [createChild, { isLoading: isCreatingChild }] = useCreateChildMutation();
  const [updateChildMutation, { isLoading: isUpdatingChild }] = useUpdateChildMutation();
  const [deleteChildMutation, { isLoading: isDeletingChild }] = useDeleteChildMutation();
  const [getCloudinarySignature] = useGetCloudinarySignatureMutation();

  // Edit Child Sheet State
  const [editingChild, setEditingChild] = useState<ChildProfile | null>(null);
  const [editFirstName, setEditFirstName] = useState("");
  const [editRelationship, setEditRelationship] = useState<RelationshipType>("child");
  const [editGender, setEditGender] = useState<ChildGender>("girl");
  const [editSubjectRoleLabel, setEditSubjectRoleLabel] = useState<string>("Daughter");
  const [editViewerRoleLabel, setEditViewerRoleLabel] = useState<string>("Father");
  const [editBirthDate, setEditBirthDate] = useState<CalendarDateValue>({
    year: 2024,
    monthIndex: 6,
    day: 19,
  });
  const [editAvatarUri, setEditAvatarUri] = useState<string | undefined>(undefined);
  const [isUploadingEditAvatar, setIsUploadingEditAvatar] = useState(false);

  // Add Child Sheet State (No photo picker - creation is kept clean)
  const [isAddModalVisible, setIsAddModalVisible] = useState(false);
  const [newFirstName, setNewFirstName] = useState("");
  const [newFirstNameError, setNewFirstNameError] = useState("");
  const [newRelationship, setNewRelationship] = useState<RelationshipType>("child");
  const [newGender, setNewGender] = useState<ChildGender>("girl");
  const [newSubjectRoleLabel, setNewSubjectRoleLabel] = useState<string>("Daughter");
  const [newViewerRoleLabel, setNewViewerRoleLabel] = useState<string>("Father");
  const [newBirthDate, setNewBirthDate] = useState<CalendarDateValue>({
    year: 2026,
    monthIndex: 6,
    day: 19,
  });

  // Success Feedback Toast
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Calculate age / duration display helper
  const getAgeDisplay = (isoDate: string, relType: RelationshipType = "child") => {
    const bDate = new Date(isoDate);
    const diffMs = Math.max(0, Date.now() - bDate.getTime());
    const totalMonths = Math.floor(diffMs / (30.4375 * 24 * 60 * 60 * 1000));
    const years = Math.floor(totalMonths / 12);
    const months = totalMonths % 12;

    if (relType === "partner") {
      if (years >= 1) {
        return years === 1 ? "1 Yr Together" : `${years} Yrs Together`;
      }
      return months <= 1 ? "1 Mo Together" : `${months} Mos Together`;
    }
    if (relType === "friend") {
      if (years >= 1) {
        return years === 1 ? "1 Yr Friends" : `${years} Yrs Friends`;
      }
      return "Close Friends";
    }
    if (relType === "self") {
      return "Personal Journal";
    }
    return years === 1 ? "1 Year Old" : `${years} Years Old`;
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
    setEditRelationship(child.relationshipType || "child");
    setEditGender(child.gender);
    setEditSubjectRoleLabel(getSubjectRoleLabel(child));
    setEditViewerRoleLabel(getViewerRoleInKeepsake(child, user));
    setEditAvatarUri(child.avatarUri);
    setEditBirthDate({
      year: child.birthDate.year,
      monthIndex: child.birthDate.monthIndex,
      day: child.birthDate.day,
    });
  };

  // Pick Avatar strictly for Edit and upload directly to Cloudinary
  const handlePickEditAvatar = async () => {
    if (isUploadingEditAvatar) return;
    triggerHaptic("light");
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        const pickedAsset = result.assets[0];
        const previousAvatar = editAvatarUri;
        const localUri = pickedAsset.uri;

        setEditAvatarUri(localUri);
        setIsUploadingEditAvatar(true);
        triggerHaptic("selection");

        try {
          const sig = await getCloudinarySignature({
            folder: "shindara/avatars/children",
          }).unwrap();

          const uploadRes = await uploadImageToCloudinary({
            fileUri: localUri,
            base64: pickedAsset.base64 || undefined,
            signatureData: sig,
            fileName: `child_${editingChild?._id || "child"}.jpg`,
            mimeType: pickedAsset.mimeType || "image/jpeg",
          });

          // Permanent CDN URL
          setEditAvatarUri(uploadRes.publicUrl);
          triggerHaptic("success");
        } catch (uploadErr: any) {
          console.error("Cloudinary child avatar upload error:", uploadErr);
          triggerHaptic("warning");
          // Revert to previous avatar so local temporary URI is not persisted
          setEditAvatarUri(previousAvatar);
          Alert.alert(
            "Upload Failed",
            uploadErr?.message || "Could not upload image to cloud storage. Please try again."
          );
        } finally {
          setIsUploadingEditAvatar(false);
        }
      }
    } catch (err: any) {
      console.error("ImagePicker child avatar error:", err);
      Alert.alert(
        "Photo Library Error",
        "Unable to access the photo library. Please check app permissions."
      );
    }
  };

  // Save Edit Child
  const handleSaveEdit = async () => {
    if (!editingChild) return;

    if (isUploadingEditAvatar) {
      Alert.alert("Upload in Progress", "Please wait for the child’s photo to finish uploading.");
      return;
    }

    if (editAvatarUri && !editAvatarUri.startsWith("http")) {
      Alert.alert("Upload Incomplete", "The photo is still uploading or failed. Please wait or re-select.");
      return;
    }

    const trimmed = editFirstName.trim();
    if (!trimmed) {
      Alert.alert("Name Required", "Please enter the child’s first name.");
      return;
    }

    const isoDate = new Date(
      Date.UTC(editBirthDate.year, editBirthDate.monthIndex, editBirthDate.day, 12, 0, 0)
    ).toISOString();

    try {
      const patchPayload: any = {
        id: editingChild._id,
        firstName: trimmed,
        relationshipType: editRelationship,
        gender: editGender,
        subjectRoleLabel: editSubjectRoleLabel,
        viewerRoleLabel: editViewerRoleLabel,
        birthDate: {
          year: editBirthDate.year,
          monthIndex: editBirthDate.monthIndex,
          day: editBirthDate.day,
          isoDate,
        },
      };

      if (editAvatarUri !== undefined) {
        patchPayload.avatarUri = editAvatarUri;
      }

      const updated = await updateChildMutation(patchPayload).unwrap();

      if (activeChild && activeChild._id === editingChild._id) {
        dispatch(setActiveChild(updated));
      }

      triggerHaptic("success");
      setEditingChild(null);
      setSuccessToast(`${trimmed}’s keepsake updated`);
      setTimeout(() => setSuccessToast(null), 3200);
    } catch (err: any) {
      triggerHaptic("warning");
      const validationDetails = err?.data?.errors
        ? err.data.errors
            .map((e: any) => `${e.path?.join(".") || "field"}: ${e.message}`)
            .join("\n")
        : null;
      Alert.alert(
        "Error",
        validationDetails ||
          err?.data?.message ||
          err?.message ||
          "Failed to update keepsake."
      );
    }
  };

  // Handle Switch Active
  const handleSetActive = (child: ChildProfile) => {
    triggerHaptic("selection");
    dispatch(setActiveChild(child));
    router.push("/switch-success");
  };

  // Handle Delete Child
  const handleDeleteChild = (child: ChildProfile) => {
    if (children.length <= 1) {
      Alert.alert(
        "Cannot Delete",
        "Your account must have at least one keepsake."
      );
      return;
    }

    Alert.alert(
      "Delete Keepsake",
      `Are you sure you want to delete ${child.firstName}’s keepsake and memories? This action cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteChildMutation(child._id).unwrap();
              setEditingChild(null);
              triggerHaptic("success");
              setSuccessToast(`${child.firstName}’s keepsake deleted`);
              setTimeout(() => setSuccessToast(null), 3200);
            } catch (err: any) {
              triggerHaptic("warning");
              Alert.alert("Error", err?.data?.message || "Failed to delete child profile.");
            }
          },
        },
      ]
    );
  };

  // Handle Save New Child
  const handleSaveNewChild = async () => {
    const trimmed = newFirstName.trim();
    if (!trimmed) {
      setNewFirstNameError("Child’s first name is required");
      triggerHaptic("warning");
      return;
    }

    setNewFirstNameError("");

    const isoDate = new Date(
      Date.UTC(newBirthDate.year, newBirthDate.monthIndex, newBirthDate.day, 12, 0, 0)
    ).toISOString();

    try {
      const created = await createChild({
        firstName: trimmed,
        relationshipType: newRelationship,
        gender: newGender,
        subjectRoleLabel: newSubjectRoleLabel,
        creatorRoleLabel: newViewerRoleLabel,
        birthDate: {
          year: newBirthDate.year,
          monthIndex: newBirthDate.monthIndex,
          day: newBirthDate.day,
          isoDate,
        },
        coverVolumeTitle:
          newRelationship === "partner"
            ? "The Story of Us"
            : newRelationship === "friend"
            ? "Friendship Chronicles"
            : newRelationship === "self"
            ? "My Life Chapters"
            : "The Early Years",
      }).unwrap();

      triggerHaptic("success");
      setIsAddModalVisible(false);
      setNewFirstName("");
      setNewFirstNameError("");
      setSuccessToast(`${created.firstName}’s keepsake created`);
      setTimeout(() => setSuccessToast(null), 3200);
      if (!activeChild) {
        dispatch(setActiveChild(created));
      }
    } catch (err: any) {
      triggerHaptic("warning");
      setNewFirstNameError(err?.data?.message || "Failed to create child profile.");
    }
  };

  return (
    <View className="flex-1 bg-canvas">
      {/* Floating Success Toast */}
      {successToast ? (
        <Animated.View
          entering={FadeInDown.duration(280)}
          exiting={FadeOutUp.duration(220)}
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
            {successToast}
          </Text>
        </Animated.View>
      ) : null}

      {/* 100% Native iOS Liquid Glass Navigation Header */}
      <View
        style={{ paddingTop: insets.top + 8 }}
        className="px-5 pb-3 flex-row items-center justify-between"
      >
        <View style={{ width: 44, height: 44 }}>
          {Platform.OS === "ios" ? (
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
          ) : (
            <TouchableOpacity
              onPress={() => {
                triggerHaptic("light");
                router.back();
              }}
              activeOpacity={0.7}
              className="h-11 w-11 items-center justify-center rounded-full bg-sand/80 active:opacity-70"
            >
              <ChevronLeft size={20} color={ArchiveColors.ink} />
            </TouchableOpacity>
          )}
        </View>

        <Text className="font-serif text-lg font-semibold text-ink">
          Keepsakes
        </Text>

        <View style={{ width: 44, height: 44 }}>
          {Platform.OS === "ios" ? (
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
          ) : (
            <TouchableOpacity
              onPress={() => {
                triggerHaptic("medium");
                setIsAddModalVisible(true);
              }}
              activeOpacity={0.7}
              className="h-11 w-11 items-center justify-center rounded-full bg-sand/80 active:opacity-70"
            >
              <Plus size={20} color={ArchiveColors.ink} />
            </TouchableOpacity>
          )}
        </View>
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
          paddingTop: 20,
          paddingBottom: insets.bottom + 40,
          paddingHorizontal: 20,
        }}
      >
        <Text className="font-serif text-2xl font-normal text-ink">
          Your Keepsakes
        </Text>
        <Text className="mt-1 font-sans text-xs text-ink-secondary mb-6">
          Switch between keepsakes or update names, dates, and relationships.
        </Text>

        {/* Keepsake Cards List */}
        {isLoadingChildren ? (
          <View className="items-center justify-center py-20 px-6">
            <ActivityIndicator size="large" color={ArchiveColors.ochre} />
            <Text className="mt-4 font-serif text-base text-ink">
              Loading Keepsakes...
            </Text>
          </View>
        ) : children.length === 0 ? (
          <View className="items-center justify-center py-12 px-6">
            <LottieView
              source={ArchiveAssets.lottie.emptyChildren}
              autoPlay
              loop
              style={{ width: 180, height: 180 }}
            />
            <Text className="mt-4 text-center font-serif text-2xl text-ink">
              No Keepsakes Yet
            </Text>
            <Text className="mt-2 text-center font-sans text-sm text-ink-secondary leading-5 max-w-[280px]">
              Every memory begins with a name. Create a keepsake for your child, partner, friend, or yourself to begin chronicling chapters and voice notes.
            </Text>
            <View className="mt-6 w-full max-w-[240px]">
              <AppButton
                label="Create a Keepsake"
                shiny
                onPress={() => setIsAddModalVisible(true)}
              />
            </View>
          </View>
        ) : (
          <View className="gap-4">
            {children.map((child: ChildProfile) => {
              const isActive = child._id === activeChild?._id;
              const relType = child.relationshipType || "child";
              const ageText = getAgeDisplay(child.birthDate.isoDate, relType);
              const birthText = getFormattedBirthDate(child.birthDate.isoDate);
              const badgeLabel = getKeepsakeBadgeLabel(child);
              const viewerRole = getViewerRoleInKeepsake(child, user);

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
                        {child.avatarUrl || child.avatarUri ? (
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
                              source={{ uri: (child.avatarUrl || child.avatarUri)! }}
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
                          {relType === "self"
                            ? badgeLabel
                            : `${badgeLabel} · You: ${viewerRole}`}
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
                        {relType === "partner"
                          ? `Story Date ${birthText}`
                          : relType === "friend"
                          ? `Since ${birthText}`
                          : relType === "self"
                          ? `Started ${birthText}`
                          : `Born ${birthText}`}
                      </Text>
                    </View>

                    {!isActive && (
                      <View style={{ minWidth: 92 }}>
                        <AppButton
                          label="Set Active"
                          variant="primary"
                          size="sm"
                          fullWidth={false}
                          onPress={() => handleSetActive(child)}
                        />
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Custom Add Keepsake & Join Archive Buttons */}
        <View className="mt-6 gap-3">
          <AppButton
            label="Create Another Keepsake"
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
            label="Have an Invite Code? Join Keepsake"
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
            <View
              style={{
                paddingTop:
                  Platform.OS === "android"
                    ? Math.max(insets.top, RNStatusBar.currentHeight ?? 0, 44) + 12
                    : 24,
              }}
              className="flex-row items-center justify-between px-6 pb-4 border-b border-sand-border"
            >
              <Text className="font-serif text-2xl font-normal text-ink">
                Edit Keepsake · {editingChild.firstName}
              </Text>

              {/* Close Button */}
              <View style={{ width: 36, height: 36 }}>
                {Platform.OS === "ios" ? (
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
                ) : (
                  <TouchableOpacity
                    onPress={() => {
                      triggerHaptic("light");
                      setEditingChild(null);
                    }}
                    activeOpacity={0.7}
                    className="h-9 w-9 items-center justify-center rounded-full bg-sand/80 active:opacity-70"
                  >
                    <X size={18} color={ArchiveColors.ink} />
                  </TouchableOpacity>
                )}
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
                  disabled={isUploadingEditAvatar}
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

                  {/* Uploading Spinner Overlay */}
                  {isUploadingEditAvatar && (
                    <View
                      style={{
                        position: "absolute",
                        inset: 0,
                        borderRadius: 44,
                        backgroundColor: "rgba(37, 32, 26, 0.65)",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <ActivityIndicator size="small" color="#C5934B" />
                      <Text
                        style={{
                          color: "#F7F5F0",
                          fontSize: 10,
                          marginTop: 3,
                          fontWeight: "600",
                          letterSpacing: 0.3,
                        }}
                      >
                        Uploading
                      </Text>
                    </View>
                  )}

                  {/* Camera badge */}
                  {!isUploadingEditAvatar && (
                    <View className="absolute bottom-0 right-0 h-7 w-7 items-center justify-center rounded-full bg-espresso border-2 border-canvas shadow-xs">
                      <Camera size={13} color="#F7F5F0" />
                    </View>
                  )}
                </TouchableOpacity>

                <View className="mt-3 flex-row items-center gap-3">
                  <TouchableOpacity
                    onPress={handlePickEditAvatar}
                    disabled={isUploadingEditAvatar}
                    className={`py-1 px-3.5 rounded-full bg-sand border border-sand-border active:opacity-70 ${
                      isUploadingEditAvatar ? "opacity-50" : ""
                    }`}
                  >
                    <Text className="font-sans text-xs font-medium text-ink">
                      {isUploadingEditAvatar
                        ? "Uploading..."
                        : editAvatarUri
                        ? "Change Photo"
                        : "Upload Photo"}
                    </Text>
                  </TouchableOpacity>

                  {editAvatarUri && !isUploadingEditAvatar ? (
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

              {/* Relationship Type Selector */}
              <Text className="mt-2 mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
                Relationship
              </Text>
              <View className="mb-4 flex-row gap-2">
                {[
                  { type: "child" as const, label: "Child" },
                  { type: "partner" as const, label: "Partner" },
                  { type: "friend" as const, label: "Friend" },
                  { type: "self" as const, label: "Myself" },
                ].map((item) => (
                  <TouchableOpacity
                    key={item.type}
                    onPress={() => {
                      triggerHaptic("selection");
                      setEditRelationship(item.type);
                      if (item.type === "partner") {
                        const subj =
                          editGender === "boy" ? "Boyfriend" : "Girlfriend";
                        setEditSubjectRoleLabel(subj);
                        setEditViewerRoleLabel(
                          getReciprocalPartnerRole(subj, editGender)
                        );
                      } else if (item.type === "friend") {
                        setEditSubjectRoleLabel("Best Friend");
                        setEditViewerRoleLabel("Best Friend");
                      } else if (item.type === "self") {
                        setEditSubjectRoleLabel("Myself");
                        setEditViewerRoleLabel("Author");
                      } else {
                        setEditSubjectRoleLabel(
                          editGender === "boy" ? "Son" : "Daughter"
                        );
                        setEditViewerRoleLabel("Father");
                      }
                    }}
                    className={`flex-1 items-center justify-center rounded-xl border py-2.5 ${
                      editRelationship === item.type
                        ? "border-gold bg-gold/15"
                        : "border-sand-border bg-surface"
                    }`}
                  >
                    <Text
                      className={`font-sans text-xs font-semibold ${
                        editRelationship === item.type ? "text-[#A26D23]" : "text-ink"
                      }`}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* First Name */}
              <Text className="mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
                {editRelationship === "child"
                  ? "Child’s First Name"
                  : editRelationship === "partner"
                  ? "Partner’s First Name"
                  : editRelationship === "friend"
                  ? "Friend’s First Name"
                  : "Your First Name"}
              </Text>
              <TextInput
                value={editFirstName}
                onChangeText={setEditFirstName}
                placeholder={
                  editRelationship === "partner"
                    ? "e.g. Amara or Tunde"
                    : editRelationship === "friend"
                    ? "e.g. Alex or Jordan"
                    : editRelationship === "self"
                    ? "Your first name"
                    : "Child's first name"
                }
                placeholderTextColor="#9C9488"
                className="rounded-2xl border border-sand-border bg-surface px-4 py-3.5 font-serif text-lg text-ink"
              />

              {/* Specific Role / Pronouns */}
              {editRelationship === "partner" ? (
                <>
                  <Text className="mt-5 mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
                    Who Are They to You?
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {PARTNER_SUBJECT_ROLES.map((roleOpt) => {
                      const isSelected = editSubjectRoleLabel === roleOpt;
                      return (
                        <TouchableOpacity
                          key={roleOpt}
                          onPress={() => {
                            triggerHaptic("selection");
                            setEditSubjectRoleLabel(roleOpt);
                            const inferredGender = inferGenderFromRoleLabel(
                              roleOpt,
                              editGender
                            );
                            setEditGender(inferredGender);
                            setEditViewerRoleLabel(
                              getReciprocalPartnerRole(roleOpt, inferredGender)
                            );
                          }}
                          className={`rounded-xl border px-3.5 py-2.5 ${
                            isSelected
                              ? "border-gold bg-gold/15"
                              : "border-sand-border bg-surface"
                          }`}
                        >
                          <Text
                            className={`font-sans text-xs font-semibold ${
                              isSelected ? "text-[#A26D23]" : "text-ink"
                            }`}
                          >
                            {roleOpt}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text className="mt-5 mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
                    Your Role (What They See on Their End)
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {PARTNER_SUBJECT_ROLES.map((roleOpt) => {
                      const isSelected = editViewerRoleLabel === roleOpt;
                      return (
                        <TouchableOpacity
                          key={`viewer_${roleOpt}`}
                          onPress={() => {
                            triggerHaptic("selection");
                            setEditViewerRoleLabel(roleOpt);
                          }}
                          className={`rounded-xl border px-3.5 py-2.5 ${
                            isSelected
                              ? "border-espresso bg-espresso"
                              : "border-sand-border bg-surface"
                          }`}
                        >
                          <Text
                            className={`font-sans text-xs font-semibold ${
                              isSelected ? "text-cream" : "text-ink"
                            }`}
                          >
                            {roleOpt}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              ) : editRelationship === "friend" ? (
                <>
                  <Text className="mt-5 mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
                    Friendship Role
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {FRIEND_SUBJECT_ROLES.map((roleOpt) => {
                      const isSelected = editSubjectRoleLabel === roleOpt;
                      return (
                        <TouchableOpacity
                          key={roleOpt}
                          onPress={() => {
                            triggerHaptic("selection");
                            setEditSubjectRoleLabel(roleOpt);
                            setEditViewerRoleLabel(roleOpt);
                          }}
                          className={`flex-1 items-center justify-center rounded-xl border py-2.5 ${
                            isSelected
                              ? "border-gold bg-gold/15"
                              : "border-sand-border bg-surface"
                          }`}
                        >
                          <Text
                            className={`font-sans text-xs font-semibold ${
                              isSelected ? "text-[#A26D23]" : "text-ink"
                            }`}
                          >
                            {roleOpt}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              ) : editRelationship === "child" ? (
                <>
                  <Text className="mt-5 mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
                    Daughter or Son?
                  </Text>
                  <View className="flex-row gap-3">
                    <TouchableOpacity
                      onPress={() => {
                        triggerHaptic("selection");
                        setEditGender("girl");
                        setEditSubjectRoleLabel("Daughter");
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
                        setEditSubjectRoleLabel("Son");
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

                  <Text className="mt-5 mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
                    Your Role in {editFirstName || "Child"}’s Archive
                  </Text>
                  <View className="flex-row gap-2">
                    {CHILD_VIEWER_ROLES.map((roleOpt) => {
                      const isSelected = editViewerRoleLabel === roleOpt;
                      return (
                        <TouchableOpacity
                          key={roleOpt}
                          onPress={() => {
                            triggerHaptic("selection");
                            setEditViewerRoleLabel(roleOpt);
                          }}
                          className={`flex-1 items-center justify-center rounded-xl border py-2.5 ${
                            isSelected
                              ? "border-espresso bg-espresso"
                              : "border-sand-border bg-surface"
                          }`}
                        >
                          <Text
                            className={`font-sans text-xs font-semibold ${
                              isSelected ? "text-cream" : "text-ink"
                            }`}
                          >
                            {roleOpt}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              ) : null}

              {/* Birth Date / Anniversary */}
              <Text className="mt-5 mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
                {editRelationship === "partner"
                  ? "Anniversary or Relationship Start Date"
                  : editRelationship === "friend"
                  ? "Friendship Start Date or Birthday"
                  : "Birth Date"}
              </Text>
              <View className="mb-4">
                <DateCalendarPicker
                  value={editBirthDate}
                  onChange={setEditBirthDate}
                  showAgeBanner
                  bannerPrefix={
                    editRelationship === "partner"
                      ? "Story Date"
                      : editRelationship === "friend"
                      ? "Friends Since"
                      : "Born"
                  }
                />
              </View>

              {/* Delete Child Action if > 1 child */}
              {children.length > 1 && (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => handleDeleteChild(editingChild)}
                  disabled={isDeletingChild}
                  className="mt-6 mb-4 flex-row items-center justify-center gap-2 py-3"
                >
                  {isDeletingChild ? (
                    <ActivityIndicator size="small" color="#DC2626" />
                  ) : (
                    <Trash2 size={15} color="#DC2626" />
                  )}
                  <Text className="font-sans text-xs font-semibold text-red-600">
                    {isDeletingChild
                      ? `Deleting ${editingChild.firstName}’s Profile...`
                      : `Delete ${editingChild.firstName}’s Profile`}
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
                label={
                  isUpdatingChild
                    ? "Saving Changes..."
                    : isUploadingEditAvatar
                    ? "Uploading Photo..."
                    : "Save Changes"
                }
                variant="primary"
                size="lg"
                shiny={!isUploadingEditAvatar && !isUpdatingChild}
                loading={isUploadingEditAvatar || isUpdatingChild}
                disabled={isUploadingEditAvatar || isUpdatingChild}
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
          <View
            style={{
              paddingTop:
                Platform.OS === "android"
                  ? Math.max(insets.top, RNStatusBar.currentHeight ?? 0, 44) + 12
                  : 24,
            }}
            className="flex-row items-center justify-between px-6 pb-4 border-b border-sand-border"
          >
            <Text className="font-serif text-2xl font-normal text-ink">
              New Keepsake
            </Text>

            {/* Close Button */}
            <View style={{ width: 36, height: 36 }}>
              {Platform.OS === "ios" ? (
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
              ) : (
                <TouchableOpacity
                  onPress={() => {
                    triggerHaptic("light");
                    setIsAddModalVisible(false);
                  }}
                  activeOpacity={0.7}
                  className="h-9 w-9 items-center justify-center rounded-full bg-sand/80 active:opacity-70"
                >
                  <X size={18} color={ArchiveColors.ink} />
                </TouchableOpacity>
              )}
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
            {/* Archive Relationship Type */}
            <Text className="mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
              Who is this keepsake for?
            </Text>
            <View className="flex-row flex-wrap gap-2 mb-5">
              {[
                { type: "child" as const, label: "👶 My Child" },
                { type: "partner" as const, label: "❤️ My Partner" },
                { type: "friend" as const, label: "🤝 Close Friend" },
                { type: "self" as const, label: "📖 Myself" },
              ].map((item) => (
                <TouchableOpacity
                  key={item.type}
                  onPress={() => {
                    triggerHaptic("selection");
                    setNewRelationship(item.type);
                    if (item.type === "partner") {
                      const subj =
                        newGender === "boy" ? "Boyfriend" : "Girlfriend";
                      setNewSubjectRoleLabel(subj);
                      setNewViewerRoleLabel(
                        getReciprocalPartnerRole(subj, newGender)
                      );
                    } else if (item.type === "friend") {
                      setNewSubjectRoleLabel("Best Friend");
                      setNewViewerRoleLabel("Best Friend");
                    } else if (item.type === "self") {
                      setNewSubjectRoleLabel("Myself");
                      setNewViewerRoleLabel("Author");
                    } else {
                      setNewSubjectRoleLabel(
                        newGender === "boy" ? "Son" : "Daughter"
                      );
                      setNewViewerRoleLabel("Father");
                    }
                  }}
                  className={`px-3.5 py-2.5 rounded-xl border ${
                    newRelationship === item.type
                      ? "border-gold bg-gold/15"
                      : "border-sand-border bg-surface"
                  }`}
                >
                  <Text
                    className={`font-sans text-xs font-semibold ${
                      newRelationship === item.type ? "text-[#A26D23]" : "text-ink"
                    }`}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* First Name */}
            <Text className="mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
              {newRelationship === "child"
                ? "Child’s First Name"
                : newRelationship === "partner"
                ? "Partner’s First Name"
                : newRelationship === "friend"
                ? "Friend’s First Name"
                : "Your First Name"}
            </Text>
            <TextInput
              value={newFirstName}
              onChangeText={(txt) => {
                setNewFirstName(txt);
                if (newFirstNameError) setNewFirstNameError("");
              }}
              placeholder={
                newRelationship === "partner"
                  ? "e.g. Amara or Tunde"
                  : newRelationship === "friend"
                  ? "e.g. Alex or Jordan"
                  : "e.g. Maya or Kael"
              }
              placeholderTextColor="#9C9488"
              autoFocus
              className={`rounded-2xl border bg-surface px-4 py-3.5 font-serif text-lg text-ink ${
                newFirstNameError ? "border-terracotta" : "border-sand-border"
              }`}
            />
            {newFirstNameError ? (
              <Text className="mt-1.5 px-1 font-sans text-xs text-terracotta">
                {newFirstNameError}
              </Text>
            ) : null}

            {/* Role & Pronouns */}
            {newRelationship === "partner" ? (
              <>
                <Text className="mt-5 mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
                  Who Is Your Partner to You?
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {PARTNER_SUBJECT_ROLES.map((roleOpt) => {
                    const isSelected = newSubjectRoleLabel === roleOpt;
                    return (
                      <TouchableOpacity
                        key={roleOpt}
                        onPress={() => {
                          triggerHaptic("selection");
                          setNewSubjectRoleLabel(roleOpt);
                          const inferredGender = inferGenderFromRoleLabel(
                            roleOpt,
                            newGender
                          );
                          setNewGender(inferredGender);
                          setNewViewerRoleLabel(
                            getReciprocalPartnerRole(roleOpt, inferredGender)
                          );
                        }}
                        className={`rounded-xl border px-3.5 py-2.5 ${
                          isSelected
                            ? "border-gold bg-gold/15"
                            : "border-sand-border bg-surface"
                        }`}
                      >
                        <Text
                          className={`font-sans text-xs font-semibold ${
                            isSelected ? "text-[#A26D23]" : "text-ink"
                          }`}
                        >
                          {roleOpt}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text className="mt-5 mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
                  Your Role (What They Will See on Their End)
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {PARTNER_SUBJECT_ROLES.map((roleOpt) => {
                    const isSelected = newViewerRoleLabel === roleOpt;
                    return (
                      <TouchableOpacity
                        key={`new_viewer_${roleOpt}`}
                        onPress={() => {
                          triggerHaptic("selection");
                          setNewViewerRoleLabel(roleOpt);
                        }}
                        className={`rounded-xl border px-3.5 py-2.5 ${
                          isSelected
                            ? "border-espresso bg-espresso"
                            : "border-sand-border bg-surface"
                        }`}
                      >
                        <Text
                          className={`font-sans text-xs font-semibold ${
                            isSelected ? "text-cream" : "text-ink"
                          }`}
                        >
                          {roleOpt}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            ) : newRelationship === "friend" ? (
              <>
                <Text className="mt-5 mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
                  Friendship Role
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {FRIEND_SUBJECT_ROLES.map((roleOpt) => {
                    const isSelected = newSubjectRoleLabel === roleOpt;
                    return (
                      <TouchableOpacity
                        key={roleOpt}
                        onPress={() => {
                          triggerHaptic("selection");
                          setNewSubjectRoleLabel(roleOpt);
                          setNewViewerRoleLabel(roleOpt);
                        }}
                        className={`flex-1 items-center justify-center rounded-xl border py-2.5 ${
                          isSelected
                            ? "border-gold bg-gold/15"
                            : "border-sand-border bg-surface"
                        }`}
                      >
                        <Text
                          className={`font-sans text-xs font-semibold ${
                            isSelected ? "text-[#A26D23]" : "text-ink"
                          }`}
                        >
                          {roleOpt}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            ) : newRelationship === "child" ? (
              <>
                <Text className="mt-5 mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
                  Daughter or Son?
                </Text>
                <View className="flex-row gap-3">
                  <TouchableOpacity
                    onPress={() => {
                      triggerHaptic("selection");
                      setNewGender("girl");
                      setNewSubjectRoleLabel("Daughter");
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
                      setNewSubjectRoleLabel("Son");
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

                <Text className="mt-5 mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
                  Your Role
                </Text>
                <View className="flex-row gap-2">
                  {CHILD_VIEWER_ROLES.map((roleOpt) => {
                    const isSelected = newViewerRoleLabel === roleOpt;
                    return (
                      <TouchableOpacity
                        key={roleOpt}
                        onPress={() => {
                          triggerHaptic("selection");
                          setNewViewerRoleLabel(roleOpt);
                        }}
                        className={`flex-1 items-center justify-center rounded-xl border py-2.5 ${
                          isSelected
                            ? "border-espresso bg-espresso"
                            : "border-sand-border bg-surface"
                        }`}
                      >
                        <Text
                          className={`font-sans text-xs font-semibold ${
                            isSelected ? "text-cream" : "text-ink"
                          }`}
                        >
                          {roleOpt}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            ) : null}

            {/* Birth Date / Anniversary */}
            <Text className="mt-5 mb-2 font-mono text-xs uppercase tracking-wider text-ink-secondary">
              {newRelationship === "partner"
                ? "Anniversary or Relationship Start Date"
                : newRelationship === "friend"
                ? "Friendship Start Date or Birthday"
                : "Birth Date"}
            </Text>
            <View className="mb-4">
              <DateCalendarPicker
                value={newBirthDate}
                onChange={setNewBirthDate}
                showAgeBanner
                bannerPrefix={
                  newRelationship === "partner"
                    ? "Story Date"
                    : newRelationship === "friend"
                    ? "Friends Since"
                    : "Born"
                }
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
              label={isCreatingChild ? "Creating Keepsake..." : "Create Keepsake"}
              variant="primary"
              size="lg"
              shiny={!isCreatingChild}
              loading={isCreatingChild}
              disabled={isCreatingChild}
              onPress={handleSaveNewChild}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}
