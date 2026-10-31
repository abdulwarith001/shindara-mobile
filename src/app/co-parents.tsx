import { Button as SwiftUIButton, Host } from "@expo/ui/swift-ui";
import {
  buttonBorderShape,
  buttonStyle,
  controlSize,
  labelStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import {
  Baby,
  Check,
  ChevronRight,
  Clock,
  Heart,
  Mail,
  MoreVertical,
  Plus,
  Send,
  Share2,
  Shield,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react-native";
import React, { useMemo, useState } from "react";
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, {
  FadeIn,
  FadeOut,
  SlideInDown,
  SlideOutDown,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppButton, AppInput, triggerHaptic } from "../components/ui";
import { ArchiveColors } from "../constants/theme";
import {
  cancelInvite,
  inviteFamilyMember,
  removeFamilyMember,
  useArchiveSession,
} from "../data/archiveData";
import { FamilyInviteRole, FamilyMember, PendingFamilyInvite } from "../data/types";

interface RoleOption {
  role: FamilyInviteRole;
  title: string;
  subtitle: string;
}

const INVITE_ROLES: RoleOption[] = [
  {
    role: "co_parent",
    title: "Co-Parent",
    subtitle: "Full author access · Can capture moments, seal letters, and edit profiles",
  },
  {
    role: "grandparent",
    title: "Grandparent / Relative",
    subtitle: "Family contributor · Can share stories and view moments",
  },
  {
    role: "family_member",
    title: "Viewer",
    subtitle: "Read-only access · Can view the timeline and life books",
  },
];

export default function CoParentsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const session = useArchiveSession();

  // Invite Modal State
  const [isInviteModalVisible, setIsInviteModalVisible] = useState(false);
  const [isChildPickerVisible, setIsChildPickerVisible] = useState(false);
  const [selectedRole, setSelectedRole] = useState<FamilyInviteRole>("co_parent");
  const [selectedChildIds, setSelectedChildIds] = useState<string[]>([
    session.child._id,
  ]);
  const [isSending, setIsSending] = useState(false);

  // Summary of selected children for the CTA row
  const selectedChildSummary = useMemo(() => {
    if (selectedChildIds.length === 0) return "Select Children";
    const names = selectedChildIds
      .map((id) => session.children.find((c) => c._id === id)?.firstName)
      .filter(Boolean);
    if (names.length <= 2) return names.join(" & ");
    return `${names[0]}, ${names[1]} +${names.length - 2}`;
  }, [selectedChildIds, session.children]);

  // Send invitation
  const handleSendInvite = async () => {
    if (selectedChildIds.length === 0) {
      Alert.alert(
        "Child Archive Required",
        "Please select at least one child archive to grant access to."
      );
      return;
    }

    setIsSending(true);
    triggerHaptic("medium");

    const newInvite = inviteFamilyMember({
      role: selectedRole,
      childIds: selectedChildIds,
    });

    triggerHaptic("success");
    setIsSending(false);
    setIsInviteModalVisible(false);

    // Offer to share invite link immediately
    const childNamesText = newInvite.childNames?.join(" & ") || session.child.firstName;
    Alert.alert(
      "Invitation Link Created",
      `A one-time invite for ${childNamesText}’s archive has been generated. Share it with your co-parent or relative to give them access.`,
      [
        {
          text: "Done",
          style: "cancel",
        },
        {
          text: "Share Link",
          onPress: () => handleShareInvite(newInvite),
        },
      ]
    );

    setSelectedRole("co_parent");
    setSelectedChildIds([session.child._id]);
  };

  // Share invite via native iOS Share sheet
  const handleShareInvite = async (invite: PendingFamilyInvite) => {
    triggerHaptic("selection");
    try {
      await Share.share({
        message: `Join ${session.currentParent.name} on Shindara to help preserve ${session.child.firstName}’s childhood archive:\nhttps://shindara.app/join/${invite.inviteCode}`,
        title: `Invite to ${session.child.firstName}’s Archive`,
      });
    } catch {
      // User cancelled share
    }
  };

  // Cancel pending invite
  const handleCancelInvite = (invite: PendingFamilyInvite) => {
    const inviteLabel = invite.name || `code ${invite.inviteCode}`;
    Alert.alert(
      "Cancel Invitation",
      `Are you sure you want to cancel the invitation for ${inviteLabel}?`,
      [
        { text: "Keep", style: "cancel" },
        {
          text: "Cancel Invite",
          style: "destructive",
          onPress: () => {
            triggerHaptic("light");
            cancelInvite(invite._id);
          },
        },
      ]
    );
  };

  // Remove family member
  const handleRemoveMember = (member: FamilyMember) => {
    Alert.alert(
      "Remove Contributor",
      `Are you sure you want to remove ${member.name} from ${session.child.firstName}’s archive? They will no longer have access to captured memories.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            triggerHaptic("medium");
            removeFamilyMember(member._id);
          },
        },
      ]
    );
  };

  return (
    <View className="flex-1 bg-canvas">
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
          Co-Parents & Family
        </Text>

        <View style={{ width: 44, height: 44 }}>
          <Host style={{ width: 44, height: 44 }}>
            <SwiftUIButton
              label="Invite"
              systemImage="plus"
              onPress={() => {
                triggerHaptic("medium");
                setIsInviteModalVisible(true);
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
          paddingTop: 16,
          paddingBottom: insets.bottom + 40,
          paddingHorizontal: 20,
        }}
      >
        {/* ============================================================== */}
        {/* 1. ACTIVE ARCHIVE CONTRIBUTORS                                */}
        {/* ============================================================== */}
        <View className="mb-6">
          <Text className="mb-3 font-mono text-xs uppercase tracking-wider text-ink-secondary px-1">
            Active Contributors ({session.familyMembers.length})
          </Text>

          <View className="gap-3">
            {session.familyMembers.map((member) => {
              const isCurrentUser = member._id === session.currentParent._id;

              return (
                <View
                  key={member._id}
                  className="rounded-2xl border border-sand-border bg-surface p-4"
                >
                  <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center gap-3.5 flex-1">
                      {member.avatarUri ? (
                        <View
                          style={{
                            width: 48,
                            height: 48,
                            borderRadius: 24,
                            overflow: "hidden",
                            backgroundColor: ArchiveColors.sand,
                          }}
                        >
                          <Image
                            source={{ uri: member.avatarUri }}
                            style={{ width: "100%", height: "100%" }}
                            contentFit="cover"
                          />
                        </View>
                      ) : (
                        <View className="h-12 w-12 items-center justify-center rounded-full bg-sand">
                          <Text className="font-serif text-lg font-semibold text-ink">
                            {member.name.charAt(0)}
                          </Text>
                        </View>
                      )}

                      <View className="flex-1 mr-2">
                        <View className="flex-row items-center gap-2 flex-wrap">
                          <Text className="font-serif text-base font-semibold text-ink">
                            {member.name}
                          </Text>
                          {isCurrentUser && (
                            <View className="rounded-full bg-sand px-2 py-0.5">
                              <Text className="font-mono text-[10px] font-semibold text-[#A26D23]">
                                You
                              </Text>
                            </View>
                          )}
                        </View>

                        <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                          {member.roleTitle} · {member.email}
                        </Text>
                      </View>
                    </View>

                    {!isCurrentUser && (
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => handleRemoveMember(member)}
                        className="p-2 -mr-2 active:opacity-60"
                      >
                        <Trash2 size={16} color="#B86A5B" />
                      </TouchableOpacity>
                    )}
                  </View>

                  <View className="mt-3.5 flex-row items-center justify-between border-t border-sand-border pt-2.5">
                    <View className="flex-row items-center gap-1.5">
                      <Shield size={12} color="#5D8C6D" />
                      <Text className="font-mono text-[11px] text-emerald-700">
                        Full Author Access
                      </Text>
                    </View>

                    <Text className="font-mono text-[10px] text-ink-muted">
                      Member since {new Date(member.joinedAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* ============================================================== */}
        {/* 2. PENDING INVITATIONS                                         */}
        {/* ============================================================== */}
        {session.pendingInvites.length > 0 && (
          <View className="mb-6">
            <Text className="mb-3 font-mono text-xs uppercase tracking-wider text-ink-secondary px-1">
              Pending Invitations ({session.pendingInvites.length})
            </Text>

            <View className="gap-3">
              {session.pendingInvites.map((invite) => (
                <View
                  key={invite._id}
                  className="rounded-2xl border border-dashed border-sand-border bg-surface/70 p-4"
                >
                  <View className="flex-row items-start justify-between">
                    <View className="flex-row items-center gap-3.5 flex-1">
                      <View className="h-11 w-11 items-center justify-center rounded-full bg-sand/60 border border-sand-border">
                        <Clock size={18} color="#C5934B" />
                      </View>

                      <View className="flex-1 mr-2">
                        <Text className="font-serif text-[15px] font-semibold text-ink">
                          {invite.name || "One-Time Invite"}
                        </Text>
                        <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                          {invite.email || "Single-use link · Awaiting claim"}
                        </Text>
                        <View className="mt-1.5 flex-row items-center gap-1.5 flex-wrap">
                          <View className="rounded-full bg-sand px-2 py-0.5">
                            <Text className="font-mono text-[10px] text-[#A26D23]">
                              {invite.roleLabel}
                            </Text>
                          </View>
                          <View className="rounded-full bg-sand/60 border border-sand-border px-2 py-0.5">
                            <Text className="font-mono text-[10px] text-ink-muted">
                              Access: {invite.childNames?.join(", ") || "Selected Child"}
                            </Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => handleCancelInvite(invite)}
                      className="p-1.5 -mr-1.5 active:opacity-60"
                    >
                      <X size={16} color="#9C9488" />
                    </TouchableOpacity>
                  </View>

                  <View className="mt-3.5 flex-row items-center justify-between border-t border-sand-border/70 pt-2.5">
                    <Text className="font-mono text-[10px] text-ink-muted">
                      Code: {invite.inviteCode}
                    </Text>

                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => handleShareInvite(invite)}
                      className="flex-row items-center gap-1 py-0.5 px-2.5 rounded-full bg-sand/80 active:opacity-70"
                    >
                      <Share2 size={11} color="#C5934B" />
                      <Text className="font-sans text-xs font-medium text-ink">
                        Share Link
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* ============================================================== */}
        {/* 3. INVITE CTA BUTTON                                           */}
        {/* ============================================================== */}
        <View className="mt-2">
          <AppButton
            label="Invite Another Co-Parent or Relative"
            variant="primary"
            shiny
            leftIcon={<Plus size={18} color={ArchiveColors.cream} />}
            onPress={() => {
              triggerHaptic("medium");
              setIsInviteModalVisible(true);
            }}
          />
        </View>
      </ScrollView>

      {/* ============================================================== */}
      {/* MODAL: INVITE FAMILY MEMBER                                     */}
      {/* ============================================================== */}
      <Modal
        visible={isInviteModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setIsInviteModalVisible(false)}
      >
        <View className="flex-1 bg-canvas">
          {/* Header */}
          <View className="flex-row items-center justify-between px-6 pt-6 pb-4 border-b border-sand-border">
            <Text className="font-serif text-2xl font-normal text-ink">
              Invite Family
            </Text>

            <View style={{ width: 36, height: 36 }}>
              <Host style={{ width: 36, height: 36 }}>
                <SwiftUIButton
                  label="Close"
                  systemImage="xmark"
                  onPress={() => {
                    triggerHaptic("light");
                    setIsInviteModalVisible(false);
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

          {/* Form */}
          <ScrollView
            className="flex-1"
            contentContainerStyle={{
              paddingHorizontal: 24,
              paddingTop: 24,
              paddingBottom: 24,
            }}
            showsVerticalScrollIndicator={false}
          >
            <View className="gap-5">
              {/* One-Time Invite Explainer Banner */}
              <View className="rounded-2xl border border-sand-border bg-surface p-4">
                <View className="flex-row items-center gap-2.5 mb-1.5">
                  <Shield size={16} color="#C5934B" />
                  <Text className="font-serif text-sm font-semibold text-ink">
                    One-Time Bearer Link
                  </Text>
                </View>
                <Text className="font-sans text-xs leading-5 text-ink-secondary">
                  No recipient email or name is needed. This invitation generates a single-use link. When your co-parent or relative opens the link, they can claim access immediately.
                </Text>
              </View>

              {/* Grant Access To Selector CTA Row */}
              <View>
                <Text className="mb-2 font-sans-semibold text-[11px] uppercase tracking-[1.5px] text-ink-muted">
                  Grant Access To
                </Text>

                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => {
                    triggerHaptic("selection");
                    setIsChildPickerVisible(true);
                  }}
                  className="flex-row items-center justify-between rounded-2xl border border-stone-line bg-surface p-4"
                >
                  <View className="flex-row items-center gap-3.5 flex-1 mr-2">
                    <View className="h-10 w-10 items-center justify-center rounded-xl bg-sand/80 border border-sand-border">
                      <Baby size={18} color="#C5934B" />
                    </View>
                    <View className="flex-1">
                      <Text className="font-serif text-base font-semibold text-ink">
                        {selectedChildSummary}
                      </Text>
                      <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                        {selectedChildIds.length}{" "}
                        {selectedChildIds.length === 1
                          ? "child archive selected"
                          : "child archives selected"}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center gap-1">
                    <Text className="font-sans text-xs font-semibold text-gold">
                      Choose
                    </Text>
                    <ChevronRight size={15} color="#C5934B" />
                  </View>
                </TouchableOpacity>
              </View>

              {/* Role Options */}
              <View>
                <Text className="mb-2.5 font-sans-semibold text-[11px] uppercase tracking-[1.5px] text-ink-muted">
                  Archive Role & Permissions
                </Text>

                <View className="gap-2.5">
                  {INVITE_ROLES.map((roleOpt) => {
                    const isSelected = selectedRole === roleOpt.role;

                    return (
                      <TouchableOpacity
                        key={roleOpt.role}
                        activeOpacity={0.7}
                        onPress={() => {
                          triggerHaptic("selection");
                          setSelectedRole(roleOpt.role);
                        }}
                        className={`rounded-2xl border p-4 ${
                          isSelected
                            ? "bg-surface border-espresso"
                            : "bg-surface/60 border-sand-border"
                        }`}
                      >
                        <View className="flex-row items-center justify-between mb-1">
                          <Text
                            className={`font-serif text-base ${
                              isSelected ? "font-semibold text-ink" : "text-ink"
                            }`}
                          >
                            {roleOpt.title}
                          </Text>
                          <View
                            className={`h-5 w-5 items-center justify-center rounded-full border ${
                              isSelected
                                ? "border-espresso bg-espresso"
                                : "border-stone-line bg-surface"
                            }`}
                          >
                            {isSelected && <Check size={11} color="#FAF7F2" />}
                          </View>
                        </View>

                        <Text className="font-sans text-xs leading-4 text-ink-secondary">
                          {roleOpt.subtitle}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>
          </ScrollView>

          {/* Fixed Bottom Action Bar (No top border) */}
          <View
            style={{
              paddingBottom: Math.max(insets.bottom, 24),
            }}
            className="px-6 pt-3 bg-canvas"
          >
            <AppButton
              label={isSending ? "Generating One-Time Link..." : "Generate One-Time Invite Link"}
              variant="primary"
              size="lg"
              shiny
              leftIcon={<Share2 size={18} color="#FAF7F2" />}
              onPress={handleSendInvite}
              disabled={isSending}
            />
          </View>

          {/* ============================================================== */}
          {/* NATIVE SMOOTH BOTTOM DRAWER: CHILD SELECTION                   */}
          {/* ============================================================== */}
          {isChildPickerVisible && (
            <View style={StyleSheet.absoluteFill} className="justify-end z-50">
              {/* Backdrop Scrim */}
              <Animated.View
                entering={FadeIn.duration(200)}
                exiting={FadeOut.duration(150)}
                style={StyleSheet.absoluteFill}
                className="bg-black/50"
              >
                <Pressable
                  onPress={() => {
                    triggerHaptic("light");
                    setIsChildPickerVisible(false);
                  }}
                  style={StyleSheet.absoluteFill}
                />
              </Animated.View>

              {/* Bottom Sheet Drawer */}
              <Animated.View
                entering={SlideInDown.springify().damping(22).stiffness(240)}
                exiting={SlideOutDown.duration(200)}
                className="rounded-t-[32px] bg-surface pt-3 px-6 shadow-2xl border-t border-sand-border"
                style={{
                  maxHeight: "80%",
                  paddingBottom: Math.max(insets.bottom, 24),
                }}
              >
                {/* Drag Grabber */}
                <View className="h-1.5 w-12 rounded-full bg-sand-border self-center mb-4" />

                {/* Header */}
                <View className="mb-5">
                  <Text className="font-serif text-xl font-semibold text-ink text-center">
                    Select Children
                  </Text>
                  <Text className="font-sans text-xs text-ink-secondary text-center mt-1">
                    Choose which children this person will see or manage
                  </Text>
                </View>

                {/* Circular Child Items (WhatsApp Drawer Style) */}
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ paddingVertical: 8 }}
                >
                  <View className="flex-row flex-wrap justify-around">
                    {session.children.map((child) => {
                      const isChecked = selectedChildIds.includes(child._id);

                      return (
                        <TouchableOpacity
                          key={child._id}
                          activeOpacity={0.7}
                          onPress={() => {
                            triggerHaptic("selection");
                            setSelectedChildIds((prev) =>
                              prev.includes(child._id)
                                ? prev.filter((id) => id !== child._id)
                                : [...prev, child._id]
                            );
                          }}
                          className="items-center mb-5"
                          style={{ width: "30%" }}
                        >
                          {/* Circular Avatar with Checkmark Overlay */}
                          <View className="relative mb-2">
                            {child.avatarUri ? (
                              <View
                                style={{
                                  width: 64,
                                  height: 64,
                                  borderRadius: 32,
                                  overflow: "hidden",
                                  borderWidth: isChecked ? 2.5 : 1.5,
                                  borderColor: isChecked
                                    ? ArchiveColors.ochre
                                    : "#E8E3DA",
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
                                style={{
                                  width: 64,
                                  height: 64,
                                  borderRadius: 32,
                                  alignItems: "center",
                                  justifyContent: "center",
                                  borderWidth: isChecked ? 2.5 : 1.5,
                                  borderColor: isChecked
                                    ? ArchiveColors.ochre
                                    : "#E8E3DA",
                                  backgroundColor: isChecked
                                    ? "#F4ECE0"
                                    : ArchiveColors.sand,
                                }}
                              >
                                <Text
                                  className={`font-serif text-2xl ${
                                    isChecked
                                      ? "text-gold font-semibold"
                                      : "text-ink"
                                  }`}
                                >
                                  {child.firstName.charAt(0)}
                                </Text>
                              </View>
                            )}

                            {isChecked && (
                              <View className="absolute -top-1 -right-1 h-6 w-6 items-center justify-center rounded-full bg-espresso border-2 border-surface shadow-xs">
                                <Check size={11} color="#FAF7F2" strokeWidth={3} />
                              </View>
                            )}
                          </View>

                          <Text
                            numberOfLines={1}
                            className={`font-serif text-sm text-center ${
                              isChecked
                                ? "font-semibold text-ink"
                                : "font-normal text-ink"
                            }`}
                          >
                            {child.firstName}
                          </Text>
                          <Text
                            numberOfLines={1}
                            className="font-mono text-[10px] text-ink-muted text-center mt-0.5"
                          >
                            {child.gender === "boy" ? "Son" : "Daughter"} · {child.birthDate.year}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>

                {/* Confirm Button */}
                <View className="pt-3">
                  <AppButton
                    label={
                      selectedChildIds.length > 0
                        ? `Done (${selectedChildIds.length} Selected)`
                        : "Select at least 1 child"
                    }
                    variant="primary"
                    size="lg"
                    shiny
                    disabled={selectedChildIds.length === 0}
                    onPress={() => {
                      triggerHaptic("medium");
                      setIsChildPickerVisible(false);
                    }}
                  />
                </View>
              </Animated.View>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}

