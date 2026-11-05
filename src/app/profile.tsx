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
import { useRouter } from "expo-router";
import {
  Camera,
  Check,
  ChevronLeft,
  Mail,
  User,
} from "lucide-react-native";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import { AppButton, AppInput, triggerHaptic } from "../components/ui";
import { ArchiveColors } from "../constants/theme";
import { useUpdateProfileMutation } from "../slices/authApiSlice";
import { setActiveChild, setAuthenticatedUser } from "../slices/globalAuthSlice";
import { useGetCloudinarySignatureMutation } from "../slices/mediaApiSlice";
import { uploadImageToCloudinary } from "../services/MediaUploader";
import { RootState } from "../store/store";
import {
  ArchivistRole,
  getViewerRoleInKeepsake,
  RelationshipType,
} from "../data/types";

interface RoleOption {
  role: ArchivistRole;
  roleTitle: string;
  shortLabel: string;
  label: string;
}

const ROLE_OPTIONS_BY_RELATIONSHIP: Record<RelationshipType, RoleOption[]> = {
  partner: [
    { role: "boyfriend", roleTitle: "Boyfriend", shortLabel: "Boyfriend", label: "Boyfriend" },
    { role: "girlfriend", roleTitle: "Girlfriend", shortLabel: "Girlfriend", label: "Girlfriend" },
    { role: "husband", roleTitle: "Husband", shortLabel: "Husband", label: "Husband" },
    { role: "wife", roleTitle: "Wife", shortLabel: "Wife", label: "Wife" },
    { role: "fiance", roleTitle: "Fiancé", shortLabel: "Fiancé", label: "Fiancé" },
    { role: "fiancee", roleTitle: "Fiancée", shortLabel: "Fiancée", label: "Fiancée" },
    { role: "partner", roleTitle: "Partner", shortLabel: "Partner", label: "Partner" },
  ],
  friend: [
    { role: "best_friend", roleTitle: "Best Friend", shortLabel: "Best Friend", label: "Best Friend" },
    { role: "close_friend", roleTitle: "Close Friend", shortLabel: "Close Friend", label: "Close Friend" },
    { role: "friend", roleTitle: "Friend", shortLabel: "Friend", label: "Friend" },
  ],
  self: [
    { role: "author", roleTitle: "Author", shortLabel: "Author", label: "Author" },
    { role: "myself", roleTitle: "Myself", shortLabel: "Myself", label: "Myself" },
  ],
  child: [
    { role: "dad", roleTitle: "Father", shortLabel: "Dad", label: "Father" },
    { role: "mom", roleTitle: "Mother", shortLabel: "Mom", label: "Mother" },
    { role: "guardian", roleTitle: "Guardian", shortLabel: "Guardian", label: "Guardian" },
    { role: "family", roleTitle: "Family", shortLabel: "Family", label: "Family" },
  ],
  family: [
    { role: "dad", roleTitle: "Father", shortLabel: "Dad", label: "Father" },
    { role: "mom", roleTitle: "Mother", shortLabel: "Mom", label: "Mother" },
    { role: "guardian", roleTitle: "Guardian", shortLabel: "Guardian", label: "Guardian" },
    { role: "family", roleTitle: "Family", shortLabel: "Family", label: "Family" },
  ],
};

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dispatch = useDispatch();

  const user = useSelector((state: RootState) => state.globalAuth.user);
  const activeChild = useSelector(
    (state: RootState) => state.globalAuth.activeChild
  );
  const [updateProfileMutation, { isLoading: isUpdating }] = useUpdateProfileMutation();
  const [getCloudinarySignature] = useGetCloudinarySignatureMutation();

  const relationshipType: RelationshipType =
    activeChild?.relationshipType || "child";
  const roleOptions =
    ROLE_OPTIONS_BY_RELATIONSHIP[relationshipType] ||
    ROLE_OPTIONS_BY_RELATIONSHIP.child;

  const [name, setName] = useState(user?.name || "");
  const [email] = useState(user?.email || "");
  const [selectedRole, setSelectedRole] = useState<RoleOption>(() => {
    const effectiveRole = getViewerRoleInKeepsake(activeChild, user);
    return (
      roleOptions.find(
        (r) =>
          r.roleTitle.toLowerCase() === effectiveRole.toLowerCase() ||
          r.role === effectiveRole.toLowerCase()
      ) || roleOptions[0]
    );
  });
  const [avatarUri, setAvatarUri] = useState<string | undefined>(
    user?.avatarUrl || user?.avatarUri
  );
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  // Pick new avatar image from camera roll and upload directly to Cloudinary
  const handlePickAvatar = async () => {
    if (isUploadingAvatar) return;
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
        const previousAvatar = avatarUri;
        const localUri = pickedAsset.uri;

        // Preview locally and immediately enter uploading state to lock saving
        setAvatarUri(localUri);
        setIsUploadingAvatar(true);
        triggerHaptic("selection");

        try {
          const sig = await getCloudinarySignature({
            folder: "shindara/avatars/parents",
          }).unwrap();

          const uploadRes = await uploadImageToCloudinary({
            fileUri: localUri,
            base64: pickedAsset.base64 || undefined,
            signatureData: sig,
            fileName: `parent_${user?._id || "user"}.jpg`,
            mimeType: pickedAsset.mimeType || "image/jpeg",
          });

          // Permanent CDN URL
          setAvatarUri(uploadRes.publicUrl);
          triggerHaptic("success");
        } catch (uploadErr: any) {
          console.error("Cloudinary avatar upload error:", uploadErr);
          triggerHaptic("warning");
          // Revert to previous confirmed avatar so local temporary URI is not persisted
          setAvatarUri(previousAvatar);
          Alert.alert(
            "Upload Failed",
            uploadErr?.message || "Could not upload image to cloud storage. Please try again."
          );
        } finally {
          setIsUploadingAvatar(false);
        }
      }
    } catch (err: any) {
      console.error("ImagePicker error:", err);
      Alert.alert(
        "Photo Library Error",
        "Unable to access the photo library. Please check app permissions in Settings."
      );
    }
  };

  // Remove avatar photo
  const handleRemoveAvatar = () => {
    if (isUploadingAvatar) return;
    triggerHaptic("light");
    setAvatarUri(undefined);
  };

  // Save changes
  const handleSave = async () => {
    if (isUploadingAvatar) {
      Alert.alert("Upload in Progress", "Please wait for your profile photo to finish uploading.");
      return;
    }

    if (avatarUri && !avatarUri.startsWith("http")) {
      Alert.alert("Upload Pending", "Your photo is still uploading or failed. Please wait or select again.");
      return;
    }

    const trimmedName = name.trim();
    if (!trimmedName) {
      Alert.alert("Name Required", "Please enter your name.");
      return;
    }

    try {
      await updateProfileMutation({
        name: trimmedName,
        roleLabel: selectedRole.roleTitle,
        avatarUrl: avatarUri,
        childId: activeChild?._id,
      }).unwrap();

      if (user) {
        dispatch(
          setAuthenticatedUser({
            user: {
              ...user,
              name: trimmedName,
              role: selectedRole.role,
              roleTitle: selectedRole.roleTitle,
              roleLabel: selectedRole.roleTitle,
              shortLabel: selectedRole.shortLabel,
              avatarUrl: avatarUri,
              avatarUri: avatarUri,
            },
          })
        );
      }

      if (activeChild) {
        const uid = user?._id ? String(user._id) : "";
        dispatch(
          setActiveChild({
            ...activeChild,
            viewerRoleLabel: selectedRole.roleTitle,
            memberRoleLabels: {
              ...(activeChild.memberRoleLabels || {}),
              ...(uid ? { [uid]: selectedRole.roleTitle } : {}),
            },
          })
        );
      }

      triggerHaptic("success");
      router.back();
    } catch (err: any) {
      triggerHaptic("warning");
      Alert.alert(
        "Update Failed",
        err?.data?.message || err?.message || "Failed to update profile."
      );
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-canvas"
    >
      {/* 100% Native iOS Liquid Glass Header Bar (Borderless) */}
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
          Profile
        </Text>

        {/* Empty placeholder to balance header flex layout */}
        <View style={{ width: 44, height: 44 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: 16,
          paddingBottom: insets.bottom + 40,
          paddingHorizontal: 20,
        }}
      >
        {/* ============================================================== */}
        {/* 1. AVATAR SECTION                                              */}
        {/* ============================================================== */}
        <View className="items-center pb-8 pt-2">
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handlePickAvatar}
            disabled={isUploadingAvatar}
            className="relative"
            style={{ width: 96, height: 96 }}
          >
            {avatarUri ? (
              <View
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: 48,
                  overflow: "hidden",
                  borderWidth: 2,
                  borderColor: ArchiveColors.ochre,
                  backgroundColor: ArchiveColors.sand,
                }}
              >
                <Image
                  source={{ uri: avatarUri }}
                  style={{ width: "100%", height: "100%" }}
                  contentFit="cover"
                />
              </View>
            ) : (
              <View
                style={{
                  width: 96,
                  height: 96,
                  borderRadius: 48,
                  borderWidth: 2,
                  borderColor: ArchiveColors.ochre,
                  backgroundColor: ArchiveColors.sand,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text className="font-serif text-4xl text-gold">
                  {name ? name.charAt(0).toUpperCase() : "P"}
                </Text>
              </View>
            )}

            {/* Uploading Spinner Overlay */}
            {isUploadingAvatar && (
              <View
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: 48,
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
                    marginTop: 4,
                    fontWeight: "600",
                    letterSpacing: 0.3,
                  }}
                >
                  Uploading
                </Text>
              </View>
            )}

            {/* Camera badge */}
            {!isUploadingAvatar && (
              <View
                className="absolute bottom-0 right-0 h-8 w-8 items-center justify-center rounded-full bg-espresso border-2 border-canvas shadow-xs"
              >
                <Camera size={14} color="#F7F5F0" />
              </View>
            )}
          </TouchableOpacity>

          <View className="mt-3.5 flex-row items-center gap-3">
            <Pressable
              onPress={handlePickAvatar}
              disabled={isUploadingAvatar}
              className={`py-1 px-3.5 rounded-full bg-sand border border-sand-border active:opacity-70 ${
                isUploadingAvatar ? "opacity-50" : ""
              }`}
            >
              <Text className="font-sans text-xs font-medium text-ink">
                {isUploadingAvatar
                  ? "Uploading..."
                  : avatarUri
                  ? "Change Photo"
                  : "Upload Photo"}
              </Text>
            </Pressable>

            {avatarUri && !isUploadingAvatar ? (
              <Pressable
                onPress={handleRemoveAvatar}
                className="py-1 px-2.5 rounded-full active:opacity-70"
              >
                <Text className="font-sans text-xs text-terracotta">
                  Remove
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* ============================================================== */}
        {/* 2. FORM DETAILS                                                */}
        {/* ============================================================== */}
        <View className="gap-6">
          <AppInput
            label="Full Name"
            value={name}
            onChangeText={setName}
            placeholder="Your name"
            leftIcon={<User size={18} color="#9C9488" />}
          />

          {/* Role Selector */}
          <View className="rounded-2xl border border-stone-line bg-surface p-4">
            <Text className="mb-1 font-sans-semibold text-[11px] uppercase tracking-[1.5px] text-ink-muted">
              {relationshipType === "partner" || relationshipType === "friend"
                ? `Your Role with ${activeChild?.firstName || "Them"}`
                : relationshipType === "self"
                ? "Your Role in Personal Keepsake"
                : `Your Role in ${
                    activeChild?.firstName
                      ? `${activeChild.firstName}’s`
                      : "This"
                  } Keepsake`}
            </Text>
            <Text className="mb-3 font-sans text-xs text-ink-secondary">
              {relationshipType === "partner"
                ? "How you appear on moments, chapters, and your partner’s shared view"
                : relationshipType === "friend"
                ? "How you appear on shared memories and chapters with your friend"
                : "How your name is attributed when you preserve chapters and moments"}
            </Text>
            <View className="flex-row flex-wrap items-center gap-2">
              {roleOptions.map((roleOpt) => {
                const isSelected =
                  selectedRole.roleTitle === roleOpt.roleTitle;
                return (
                  <TouchableOpacity
                    key={roleOpt.roleTitle}
                    activeOpacity={0.7}
                    onPress={() => {
                      triggerHaptic("selection");
                      setSelectedRole(roleOpt);
                    }}
                    className={`flex-row items-center justify-center px-3.5 py-2.5 rounded-xl border ${
                      isSelected
                        ? "bg-espresso border-espresso"
                        : "bg-canvas border-sand-border"
                    }`}
                  >
                    {isSelected && (
                      <Check
                        size={13}
                        color="#F7F5F0"
                        style={{ marginRight: 5 }}
                      />
                    )}
                    <Text
                      className={`font-sans text-xs font-medium ${
                        isSelected ? "text-cream" : "text-ink"
                      }`}
                    >
                      {roleOpt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <AppInput
            label="Email Address"
            value={email}
            editable={false}
            placeholder="parent@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            leftIcon={<Mail size={18} color="#9C9488" />}
          />
        </View>

        {/* ============================================================== */}
        {/* 3. SAVE BUTTON                                                 */}
        {/* ============================================================== */}
        <View className="mt-10">
          <AppButton
            label={isUploadingAvatar ? "Uploading Photo..." : "Save Changes"}
            variant="primary"
            shiny={!isUploadingAvatar}
            loading={isUpdating || isUploadingAvatar}
            onPress={handleSave}
            disabled={isUpdating || isUploadingAvatar}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

