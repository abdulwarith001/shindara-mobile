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
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  Mail,
  MoreVertical,
  Plus,
  Send,
  Share2,
  Shield,
  Sparkles,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react-native";
import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StatusBar as RNStatusBar,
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
import { ArchiveAssets, ArchiveColors } from "../constants/theme";
import LottieView from "lottie-react-native";
import { useSelector } from "react-redux";
import {
  useCancelInviteMutation,
  useGenerateInviteMutation,
  useGetPendingInvitesQuery,
} from "../slices/inviteApiSlice";
import { useGetChildrenQuery } from "../slices/childApiSlice";
import { RootState } from "../store/store";
import {
  ChildProfile,
  FamilyInviteRole,
  FamilyMember,
  getKeepsakeBadgeLabel,
  getViewerRoleInKeepsake,
  PendingFamilyInvite,
} from "../data/types";

interface RoleOption {
  role: FamilyInviteRole;
  title: string;
  subtitle: string;
}

const INVITE_ROLES: RoleOption[] = [
  {
    role: "co_parent",
    title: "Co-Archivist / Collaborator",
    subtitle: "Full author access · Can capture moments, seal letters, and edit profiles",
  },
  {
    role: "grandparent",
    title: "Family & Friends (Contributor)",
    subtitle: "Contributor · Can share stories and view moments",
  },
  {
    role: "family_member",
    title: "Viewer",
    subtitle: "Read-only access · Can view the timeline and life books",
  },
  {
    role: "beneficiary",
    title: "Archive Recipient (Handover)",
    subtitle: "Heirloom recipient · Unlocks their personal archive and time capsule vault",
  },
];

export default function CoParentsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const user = useSelector((state: RootState) => state.globalAuth.user);
  const activeChild = useSelector((state: RootState) => state.globalAuth.activeChild);
  const { data: children = [], refetch: refetchChildren } = useGetChildrenQuery();
  const {
    data: pendingInvites = [],
    isLoading: isLoadingInvites,
    refetch: refetchInvites,
  } = useGetPendingInvitesQuery();
  const [generateInviteMutation, { isLoading: isGenerating }] = useGenerateInviteMutation();
  const [cancelInviteMutation, { isLoading: isCancelling }] = useCancelInviteMutation();

  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await Promise.all([
        refetchChildren().unwrap(),
        refetchInvites().unwrap(),
      ]);
    } catch {
      // Handled gracefully
    } finally {
      setIsRefreshing(false);
    }
  }, [isRefreshing, refetchChildren, refetchInvites]);

  // Active child resolution including populated archivistIds
  const currentChild = useMemo(() => {
    return children.find((c: any) => c._id === activeChild?._id) || activeChild;
  }, [children, activeChild]);

  const otherContributors = useMemo(() => {
    const list = (currentChild as any)?.archivistIds || [];
    return list.filter((archivist: any) => {
      const archivistId = typeof archivist === "object" ? archivist._id : archivist;
      return archivistId && archivistId !== user?._id;
    });
  }, [currentChild, user?._id]);

  const userAccessRole = (currentChild as any)?.userAccessRole || "co_parent";
  const canInvite = userAccessRole === "creator" || userAccessRole === "co_parent";

  // Invite Modal State
  const [isInviteModalVisible, setIsInviteModalVisible] = useState(false);
  const [isChildPickerVisible, setIsChildPickerVisible] = useState(false);
  const [selectedRole, setSelectedRole] = useState<FamilyInviteRole>("co_parent");
  const [selectedChildIds, setSelectedChildIds] = useState<string[]>(() =>
    activeChild ? [activeChild._id] : []
  );

  const activeChildName = currentChild?.firstName || activeChild?.firstName || "Keepsake";
  const parentName = user?.name || "Archivist";
  const relationshipType = currentChild?.relationshipType || "child";
  const viewerRoleLabel = getViewerRoleInKeepsake(currentChild, user);

  const availableInviteRoles = useMemo(() => {
    if (relationshipType === "partner" || relationshipType === "friend" || relationshipType === "self") {
      return INVITE_ROLES.filter((r) => r.role !== "beneficiary");
    }
    return INVITE_ROLES;
  }, [relationshipType]);

  // Summary of selected children for the CTA row
  const selectedChildSummary = useMemo(() => {
    if (selectedChildIds.length === 0) return "Select Keepsakes";
    const names = selectedChildIds
      .map((id) => children.find((c: ChildProfile) => c._id === id)?.firstName)
      .filter(Boolean);
    if (names.length <= 2) return names.join(" & ");
    return `${names[0]}, ${names[1]} +${names.length - 2}`;
  }, [selectedChildIds, children]);

  // Send invitation
  const handleSendInvite = async () => {
    if (selectedChildIds.length === 0) {
      Alert.alert(
        "Keepsake Required",
        "Please select at least one keepsake to grant access to."
      );
      return;
    }

    try {
      triggerHaptic("medium");
      const rolePayload =
        selectedRole === "co_parent"
          ? "Co-Parent"
          : selectedRole === "beneficiary"
          ? "Beneficiary"
          : selectedRole === "grandparent"
          ? "Contributor"
          : "Viewer";

      const res = await generateInviteMutation({
        childIds: selectedChildIds,
        childName: selectedChildSummary,
        role: rolePayload as any,
      }).unwrap();

      const newInvite = res?.invite;

      triggerHaptic("success");
      setIsInviteModalVisible(false);

      Alert.alert(
        "Invitation Code Created",
        `A bearer invite for ${selectedChildSummary}’s archive has been generated. Share it with your collaborator or relative to give them immediate access.`,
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

      if (activeChild) {
        setSelectedChildIds([activeChild._id]);
      }
    } catch (err: any) {
      triggerHaptic("warning");
      Alert.alert(
        "Invite Generation Failed",
        err?.data?.message || err?.message || "Could not generate invitation code."
      );
    }
  };

  // Share invite via native iOS Share sheet
  const handleShareInvite = async (invite: any) => {
    triggerHaptic("selection");
    try {
      const code = invite?.code || invite?.inviteCode;
      const shareCopy =
        relationshipType === "partner"
          ? `Join ${parentName} on Shindara to co-author our shared partner keepsake:\nhttps://shindara.enigmare.xyz/join/${code}`
          : relationshipType === "friend"
          ? `Join ${parentName} on Shindara to co-author our friendship keepsake:\nhttps://shindara.enigmare.xyz/join/${code}`
          : `Join ${parentName} on Shindara to help preserve ${activeChildName}’s keepsake:\nhttps://shindara.enigmare.xyz/join/${code}`;

      await Share.share({
        message: shareCopy,
        title: `Invite to ${activeChildName}’s Keepsake`,
      });
    } catch {
      // User cancelled share
    }
  };

  // Cancel pending invite
  const handleCancelInvite = (invite: any) => {
    const inviteLabel = invite.code || invite.inviteCode;
    Alert.alert(
      "Revoke Invitation",
      `Are you sure you want to revoke invitation code ${inviteLabel}? Anyone with this link will no longer be able to join.`,
      [
        { text: "Keep", style: "cancel" },
        {
          text: "Revoke",
          style: "destructive",
          onPress: async () => {
            try {
              triggerHaptic("light");
              await cancelInviteMutation({ code: invite.code }).unwrap();
              triggerHaptic("success");
            } catch (err: any) {
              triggerHaptic("warning");
              Alert.alert(
                "Unable to Revoke",
                err?.data?.message || err?.message || "Failed to cancel invitation."
              );
            }
          },
        },
      ]
    );
  };

  // Remove family member
  const handleRemoveMember = (member: FamilyMember) => {
    Alert.alert(
      "Primary Archivist",
      "As the primary archivist, your account cannot be removed from this archive."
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
          {relationshipType === "partner"
            ? "Partner & Shared Access"
            : relationshipType === "friend"
            ? "Friends & Shared Access"
            : "Collaborators & Family"}
        </Text>

        {canInvite ? (
          <View style={{ width: 44, height: 44 }}>
            {Platform.OS === "ios" ? (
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
            ) : (
              <TouchableOpacity
                onPress={() => {
                  triggerHaptic("medium");
                  setIsInviteModalVisible(true);
                }}
                activeOpacity={0.7}
                className="h-11 w-11 items-center justify-center rounded-full bg-sand/80 active:opacity-70"
              >
                <Plus size={20} color={ArchiveColors.ink} />
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={{ width: 44, height: 44 }} />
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
            Active Contributors ({(user ? 1 : 0) + otherContributors.length})
          </Text>

          <View className="gap-3">
            {user ? (
              <View className="rounded-2xl border border-sand-border bg-surface p-4">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-3.5 flex-1">
                    {user.avatarUrl || user.avatarUri ? (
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
                          source={{ uri: (user.avatarUrl || user.avatarUri)! }}
                          style={{ width: "100%", height: "100%" }}
                          contentFit="cover"
                        />
                      </View>
                    ) : (
                      <View className="h-12 w-12 items-center justify-center rounded-full bg-sand">
                        <Text className="font-serif text-lg font-semibold text-ink">
                          {user.name.charAt(0)}
                        </Text>
                      </View>
                    )}

                    <View className="flex-1 mr-2">
                      <View className="flex-row items-center gap-2 flex-wrap">
                        <Text className="font-serif text-base font-semibold text-ink">
                          {user.name}
                        </Text>
                        <View className="rounded-full bg-sand px-2 py-0.5">
                          <Text className="font-mono text-[10px] font-semibold text-[#A26D23]">
                            You
                          </Text>
                        </View>
                      </View>

                      <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                        {viewerRoleLabel} · {user.email}
                      </Text>
                    </View>
                  </View>
                </View>

                <View className="mt-3.5 flex-row items-center justify-between border-t border-sand-border pt-2.5">
                  <View className="flex-row items-center gap-1.5">
                    <Shield size={12} color="#5D8C6D" />
                    <Text className="font-mono text-[11px] text-emerald-700">
                      Primary Archivist Access
                    </Text>
                  </View>

                  <Text className="font-mono text-[10px] text-ink-muted">
                    Active
                  </Text>
                </View>
              </View>
            ) : null}

            {otherContributors.map((contributor: any) => {
              const contributorId = contributor._id ? String(contributor._id) : "";
              const contributorName = contributor.name || "Collaborator";
              const perKeepsakeRole =
                contributorId && currentChild?.memberRoleLabels?.[contributorId];
              const contributorRole =
                perKeepsakeRole || contributor.roleLabel || "Collaborator";
              const contributorAvatar = contributor.avatarUrl || contributor.avatarUri;

              return (
                <View
                  key={contributor._id || contributor.email}
                  className="rounded-2xl border border-sand-border bg-surface p-4"
                >
                  <View className="flex-row items-center justify-between">
                    <View className="flex-row items-center gap-3.5 flex-1">
                      {contributorAvatar ? (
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
                            source={{ uri: contributorAvatar }}
                            style={{ width: "100%", height: "100%" }}
                            contentFit="cover"
                          />
                        </View>
                      ) : (
                        <View className="h-12 w-12 items-center justify-center rounded-full bg-sand">
                          <Text className="font-serif text-lg font-semibold text-ink">
                            {contributorName.charAt(0)}
                          </Text>
                        </View>
                      )}

                      <View className="flex-1 mr-2">
                        <Text className="font-serif text-base font-semibold text-ink">
                          {contributorName}
                        </Text>
                        <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                          {contributorRole} {contributor.email ? `· ${contributor.email}` : ""}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View className="mt-3.5 flex-row items-center justify-between border-t border-sand-border pt-2.5">
                    <View className="flex-row items-center gap-1.5">
                      <Shield size={12} color="#5D8C6D" />
                      <Text className="font-mono text-[11px] text-emerald-700">
                        Collaborator Access
                      </Text>
                    </View>

                    <Text className="font-mono text-[10px] text-ink-muted">
                      Active
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* ============================================================== */}
        {/* 1B. HEIRLOOM BENEFICIARY (HANDOVER RECIPIENT - CHILD ONLY)     */}
        {/* ============================================================== */}
        {relationshipType === "child" && (
        <View className="mb-6">
          <Text className="mb-3 font-mono text-xs uppercase tracking-wider text-ink-secondary px-1">
            Handover Recipient (Beneficiary)
          </Text>

          {(currentChild as any)?.beneficiaryId && typeof (currentChild as any).beneficiaryId === "object" ? (
            <View className="rounded-2xl border border-ochre/30 bg-[#FAF7F2] p-4 shadow-xs">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-3.5 flex-1">
                  <View className="h-12 w-12 items-center justify-center rounded-full bg-ochre-soft/50 border border-ochre/40">
                    <Sparkles size={20} color={ArchiveColors.ochre} />
                  </View>

                  <View className="flex-1 mr-2">
                    <View className="flex-row items-center gap-2 flex-wrap">
                      <Text className="font-serif text-base font-semibold text-ink">
                        {(currentChild as any).beneficiaryId.name}
                      </Text>
                      <View className="rounded-full bg-ochre px-2 py-0.5">
                        <Text className="font-mono text-[10px] font-semibold text-cream">
                          Archive Recipient
                        </Text>
                      </View>
                    </View>

                    <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                      Keepsake Beneficiary · {(currentChild as any).beneficiaryId.email}
                    </Text>
                  </View>
                </View>
              </View>

              <View className="mt-3.5 flex-row items-center justify-between border-t border-sand-border pt-2.5">
                <View className="flex-row items-center gap-1.5">
                  <Sparkles size={12} color={ArchiveColors.ochre} />
                  <Text className="font-mono text-[11px] text-ochre font-medium">
                    Permanent Life Archive Handover Claimed
                  </Text>
                </View>

                <Text className="font-mono text-[10px] text-emerald-700 font-semibold">
                  Active
                </Text>
              </View>
            </View>
          ) : (
            <View className="rounded-2xl border border-sand-border bg-surface p-4">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-3 flex-1 mr-2">
                  <View className="h-10 w-10 items-center justify-center rounded-2xl bg-sand">
                    <Sparkles size={18} color={ArchiveColors.ochre} />
                  </View>
                  <View className="flex-1">
                    <Text className="font-serif text-sm font-bold text-ink">
                      Awaiting Future Handover
                    </Text>
                    <Text className="font-sans text-xs text-ink-secondary mt-0.5 leading-snug">
                      When {currentChild?.firstName || "your child"} comes of age, generate a dedicated Beneficiary Invite to transfer full ownership.
                    </Text>
                  </View>
                </View>

                {canInvite ? (
                  <TouchableOpacity
                    onPress={() => {
                      triggerHaptic("medium");
                      setSelectedRole("beneficiary");
                      setIsInviteModalVisible(true);
                    }}
                    className="rounded-full bg-sand px-3 py-1.5 border border-sand-border"
                  >
                    <Text className="font-sans text-xs font-semibold text-ochre">
                      Prepare
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          )}
        </View>
        )}

        {/* ============================================================== */}
        {/* 2. PENDING INVITATIONS                                         */}
        {/* ============================================================== */}
        <View className="mb-6">
          <Text className="mb-3 font-mono text-xs uppercase tracking-wider text-ink-secondary px-1">
            Pending Invitations ({isLoadingInvites ? "..." : pendingInvites.length})
          </Text>

          {isLoadingInvites ? (
            <View className="items-center justify-center py-10 px-4 rounded-2xl border border-sand-border bg-surface/40">
              <ActivityIndicator size="small" color={ArchiveColors.ochre} />
              <Text className="mt-2 text-center font-sans text-xs text-ink-secondary">
                Retrieving active invitations...
              </Text>
            </View>
          ) : pendingInvites.length > 0 ? (
            <View className="gap-3">
              {pendingInvites.map((invite) => (
                <View
                  key={invite._id || invite.code}
                  className="rounded-2xl border border-dashed border-sand-border bg-surface/70 p-4"
                >
                  <View className="flex-row items-start justify-between">
                    <View className="flex-row items-center gap-3.5 flex-1">
                      <View className="h-11 w-11 items-center justify-center rounded-full bg-sand/60 border border-sand-border">
                        <Clock size={18} color="#C5934B" />
                      </View>

                      <View className="flex-1 mr-2">
                        <Text className="font-serif text-[15px] font-semibold text-ink">
                          {invite.childName || "Bearer Invitation"}
                        </Text>
                        <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                          Single-use bearer code · Awaiting claim
                        </Text>
                        <View className="mt-1.5 flex-row items-center gap-1.5 flex-wrap">
                          <View className="rounded-full bg-sand px-2 py-0.5">
                            <Text className="font-mono text-[10px] text-[#A26D23]">
                              {invite.role || "Co-Parent"}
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
                      Code: {invite.code}
                    </Text>

                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => handleShareInvite(invite)}
                      className="flex-row items-center gap-1"
                    >
                      <Share2 size={12} color="#C5934B" />
                      <Text className="font-sans text-xs font-semibold text-ochre">
                        Share Link
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <View className="items-center justify-center py-8 px-4 rounded-2xl border border-sand-border bg-surface/40">
              <LottieView
                source={ArchiveAssets.lottie.emptyInvites}
                autoPlay
                loop
                style={{ width: 140, height: 140 }}
              />
              <Text className="mt-2 text-center font-serif text-lg text-ink">
                No Pending Invitations
              </Text>
              <Text className="mt-1 text-center font-sans text-xs text-ink-secondary leading-4 max-w-[260px]">
                Generate a secure bearer code to invite your collaborator, partner, or relative to {activeChildName}’s archive.
              </Text>
            </View>
          )}
        </View>

        {/* ============================================================== */}
        {/* 3. INVITE CTA BUTTON                                           */}
        {/* ============================================================== */}
        <View className="mt-2">
          {canInvite ? (
            <AppButton
              label="Invite Collaborator or Relative"
              variant="primary"
              shiny
              leftIcon={<Plus size={18} color={ArchiveColors.cream} />}
              onPress={() => {
                triggerHaptic("medium");
                setIsInviteModalVisible(true);
              }}
            />
          ) : (
            <View className="rounded-2xl border border-stone-line bg-surface p-4 items-center">
              <Text className="font-sans text-xs text-ink-secondary text-center">
                Only collaborators and the primary archivist can generate invitations to this archive.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* ============================================================== */}
      {/* MODAL: INVITE COLLABORATOR / FAMILY                            */}
      {/* ============================================================== */}
      <Modal
        visible={isInviteModalVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setIsInviteModalVisible(false)}
      >
        <View className="flex-1 bg-canvas">
          {/* Header */}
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
              Invite Collaborator
            </Text>

            <View style={{ width: 36, height: 36 }}>
              {Platform.OS === "ios" ? (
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
              ) : (
                <TouchableOpacity
                  onPress={() => {
                    triggerHaptic("light");
                    setIsInviteModalVisible(false);
                  }}
                  activeOpacity={0.7}
                  className="h-9 w-9 items-center justify-center rounded-full bg-sand/80 active:opacity-70"
                >
                  <X size={18} color={ArchiveColors.ink} />
                </TouchableOpacity>
              )}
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
                  No recipient email or name is needed. This invitation generates a single-use link. When your collaborator, partner, or family member opens the link, they can claim access immediately.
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
                          ? "archive selected"
                          : "archives selected"}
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
                  {availableInviteRoles.map((roleOpt) => {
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
              label={isGenerating ? "Generating One-Time Link..." : "Generate One-Time Invite Link"}
              variant="primary"
              size="lg"
              shiny
              leftIcon={<Share2 size={18} color="#FAF7F2" />}
              onPress={handleSendInvite}
              disabled={isGenerating}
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
                    Select Keepsakes
                  </Text>
                  <Text className="font-sans text-xs text-ink-secondary text-center mt-1">
                    Choose which keepsakes this collaborator will see or manage
                  </Text>
                </View>

                {/* Circular Child Items (WhatsApp Drawer Style) */}
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ paddingVertical: 8 }}
                >
                  <View className="flex-row flex-wrap justify-around">
                    {children.map((child: ChildProfile) => {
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
                            {child.avatarUrl || child.avatarUri ? (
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
                                  source={{ uri: (child.avatarUrl || child.avatarUri)! }}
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
                            {getKeepsakeBadgeLabel(child)} · {child.birthDate.year}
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
                        : "Select at least 1 keepsake"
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

