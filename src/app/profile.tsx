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
  Mail,
  User,
} from "lucide-react-native";
import React, { useState } from "react";
import {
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
import { AppButton, AppInput, triggerHaptic } from "../components/ui";
import { ArchiveColors } from "../constants/theme";
import {
  updateParentProfile,
  useArchiveSession,
} from "../data/archiveData";
import { ArchivistRole } from "../data/types";

interface RoleOption {
  role: ArchivistRole;
  roleTitle: "Father" | "Mother" | "Guardian";
  shortLabel: "Dad" | "Mom" | "Guardian";
  label: string;
}

const ROLES: RoleOption[] = [
  { role: "dad", roleTitle: "Father", shortLabel: "Dad", label: "Father" },
  { role: "mom", roleTitle: "Mother", shortLabel: "Mom", label: "Mother" },
  {
    role: "guardian",
    roleTitle: "Guardian",
    shortLabel: "Guardian",
    label: "Guardian",
  },
];

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const session = useArchiveSession();

  const [name, setName] = useState(session.currentParent.name);
  const [email, setEmail] = useState(session.currentParent.email);
  const [selectedRole, setSelectedRole] = useState<RoleOption>(() => {
    return (
      ROLES.find((r) => r.role === session.currentParent.role) || ROLES[0]
    );
  });
  const [avatarUri, setAvatarUri] = useState<string | undefined>(
    session.currentParent.avatarUri
  );
  const [isSaving, setIsSaving] = useState(false);

  // Pick new avatar image from camera roll
  const handlePickAvatar = async () => {
    triggerHaptic("light");
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });

      if (!result.canceled && result.assets && result.assets[0]) {
        setAvatarUri(result.assets[0].uri);
        triggerHaptic("selection");
      }
    } catch {
      Alert.alert(
        "Photo Library Error",
        "Unable to access the photo library. Please check app permissions in Settings."
      );
    }
  };

  // Remove avatar photo
  const handleRemoveAvatar = () => {
    triggerHaptic("light");
    setAvatarUri(undefined);
  };

  // Save changes
  const handleSave = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      Alert.alert("Name Required", "Please enter your name.");
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      Alert.alert("Email Required", "Please enter your email address.");
      return;
    }

    setIsSaving(true);
    triggerHaptic("medium");

    updateParentProfile({
      name: trimmedName,
      email: trimmedEmail,
      role: selectedRole.role,
      roleTitle: selectedRole.roleTitle,
      shortLabel: selectedRole.shortLabel,
      avatarUri: avatarUri,
    });

    triggerHaptic("success");
    setIsSaving(false);
    router.back();
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      className="flex-1 bg-canvas"
    >
      {/* 100% Native iOS Liquid Glass Header Bar (Borderless) */}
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

            {/* Camera badge */}
            <View
              className="absolute bottom-0 right-0 h-8 w-8 items-center justify-center rounded-full bg-espresso border-2 border-canvas shadow-xs"
            >
              <Camera size={14} color="#F7F5F0" />
            </View>
          </TouchableOpacity>

          <View className="mt-3.5 flex-row items-center gap-3">
            <Pressable
              onPress={handlePickAvatar}
              className="py-1 px-3.5 rounded-full bg-sand active:opacity-70 border border-sand-border"
            >
              <Text className="font-sans text-xs font-medium text-ink">
                {avatarUri ? "Change Photo" : "Upload Photo"}
              </Text>
            </Pressable>

            {avatarUri ? (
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
            <Text className="mb-2.5 font-sans-semibold text-[11px] uppercase tracking-[1.5px] text-ink-muted">
              Role in Archive
            </Text>
            <View className="flex-row items-center gap-2.5">
              {ROLES.map((roleOpt) => {
                const isSelected = selectedRole.role === roleOpt.role;
                return (
                  <TouchableOpacity
                    key={roleOpt.role}
                    activeOpacity={0.7}
                    onPress={() => {
                      triggerHaptic("selection");
                      setSelectedRole(roleOpt);
                    }}
                    className={`flex-1 flex-row items-center justify-center py-3 rounded-xl border ${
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
            onChangeText={setEmail}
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
            label={isSaving ? "Saving..." : "Save Changes"}
            variant="primary"
            shiny
            onPress={handleSave}
            disabled={isSaving}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

