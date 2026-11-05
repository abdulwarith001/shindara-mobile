import { MenuAction, MenuView } from "@expo/ui/community/menu";
import { Image } from "expo-image";
import React, { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Platform,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import {
  ChevronDown,
  ChevronRight,
  CloudUpload,
  Lock,
  LogOut,
  Settings,
  Users,
} from "lucide-react-native";
import { useDispatch, useSelector } from "react-redux";
import { AppButton, triggerHaptic } from "../../components/ui/Button";
import { ChildSwitcherModal } from "../../components/ChildSwitcherModal";
import { ArchiveColors } from "../../constants/theme";
import {
  ChildProfile,
  getKeepsakeBadgeLabel,
  getViewerRoleInKeepsake,
} from "../../data/types";
import { useDeleteSessionMutation } from "../../slices/authApiSlice";
import { useGetChildrenQuery } from "../../slices/childApiSlice";
import { setActiveChild } from "../../slices/globalAuthSlice";
import { setOutboxModalOpen } from "../../slices/offlineOutboxSlice";
import { RootState } from "../../store/store";

export default function MoreScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dispatch = useDispatch();

  const user = useSelector((state: RootState) => state.globalAuth.user);
  const child = useSelector((state: RootState) => state.globalAuth.activeChild);
  const outboxItems = useSelector(
    (state: RootState) => state.offlineOutbox.items
  );
  const { data: children = [], refetch: refetchChildren } = useGetChildrenQuery();
  const [deleteSession, { isLoading: isSigningOut }] = useDeleteSessionMutation();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isChildSwitcherOpen, setIsChildSwitcherOpen] = useState(false);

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

  const childName = child?.firstName || "Keepsake";
  const parentName = user?.name || "Archivist";
  const parentRole = getViewerRoleInKeepsake(child, user);
  const keepsakeBadge = getKeepsakeBadgeLabel(child);
  const relType = child?.relationshipType || "child";

  // Sign out confirmation
  const handleSignOut = () => {
    Alert.alert(
      "Sign Out",
      `Are you sure you want to sign out of your account?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign Out",
          style: "destructive",
          onPress: async () => {
            try {
              triggerHaptic("selection");
              await deleteSession().unwrap();
            } catch {
              // Root guard in _layout handles clean redirect even if network fails
            }
          },
        },
      ]
    );
  };

  // Close account confirmation
  const handleCloseAccount = () => {
    Alert.alert(
      "Delete Account",
      `Are you sure you want to delete your account? All saved memories and data for ${childName} will be permanently removed.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete Account",
          style: "destructive",
          onPress: () => {
            router.replace("/");
          },
        },
      ]
    );
  };

  // Menu actions for native iOS Liquid Glass dropdown
  const menuActions: MenuAction[] = useMemo(() => {
    return [
      ...children.map((c: ChildProfile) => ({
        id: `child_${c._id}`,
        title: c.firstName,
        state: c._id === child?._id ? ("on" as const) : ("off" as const),
      })),
      {
        id: "manage_children",
        title: "Manage Keepsakes",
        image: "slider.horizontal.3" as MenuAction["image"],
      },
    ];
  }, [children, child?._id]);

  const handleMenuAction = ({
    nativeEvent,
  }: {
    nativeEvent: { event: string };
  }) => {
    if (nativeEvent.event === "manage_children") {
      triggerHaptic("medium");
      router.push("/children");
      return;
    }
    const childId = nativeEvent.event.replace("child_", "");
    const selectedChild = children.find((c: ChildProfile) => c._id === childId);
    if (selectedChild && childId !== child?._id) {
      triggerHaptic("selection");
      dispatch(setActiveChild(selectedChild));
      router.push("/switch-success");
    }
  };

  return (
    <View className="flex-1 bg-canvas">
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
          paddingTop: insets.top + 28,
          paddingBottom: insets.bottom + 100,
          paddingHorizontal: 20,
        }}
      >
        {/* ============================================================== */}
        {/* 1. CURRENT CHILD & NATIVE DROPDOWN SWITCHER                    */}
        {/* ============================================================== */}
        <View className="items-center pt-2 pb-4">
          {/* Active Child Avatar */}
          {child?.avatarUrl || child?.avatarUri ? (
            <View
              style={{
                width: 80,
                height: 80,
                borderRadius: 40,
                overflow: "hidden",
                borderWidth: 2,
                borderColor: ArchiveColors.ochre,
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
            <View className="h-20 w-20 items-center justify-center rounded-full border-2 border-gold bg-sand/80 shadow-xs">
              <Text className="font-serif text-3xl font-normal text-gold">
                {child?.firstName ? child.firstName.charAt(0) : "C"}
              </Text>
            </View>
          )}

          <Text className="mt-2.5 font-serif text-xl font-medium text-ink">
            {childName}
          </Text>
          {child ? (
            <View className="mt-1 rounded-full bg-sand/80 px-3 py-0.5 border border-sand-border">
              <Text className="font-mono text-[10px] uppercase tracking-wider text-ochre font-semibold">
                {keepsakeBadge}
              </Text>
            </View>
          ) : null}

          {/* Switch Keepsake Trigger (iOS Native MenuView / Android Custom Switcher) */}
          <View style={{ marginTop: 10 }}>
            {Platform.OS === "ios" ? (
              <MenuView
                title="Switch Keepsake"
                actions={menuActions}
                onPressAction={handleMenuAction}
              >
                <View className="flex-row items-center gap-1.5 rounded-full border border-sand-border bg-surface px-3.5 py-1.5">
                  <Text className="font-sans text-xs font-medium text-ink">
                    Switch keepsake
                  </Text>
                  <ChevronDown size={13} color="#9C9488" />
                </View>
              </MenuView>
            ) : (
              <TouchableOpacity
                onPress={() => {
                  triggerHaptic("selection");
                  setIsChildSwitcherOpen(true);
                }}
                activeOpacity={0.7}
                className="flex-row items-center gap-1.5 rounded-full border border-sand-border bg-surface px-3.5 py-1.5"
              >
                <Text className="font-sans text-xs font-medium text-ink">
                  Switch keepsake
                </Text>
                <ChevronDown size={13} color="#9C9488" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* ============================================================== */}
        {/* 2. PARENT PROFILE CARD                                         */}
        {/* ============================================================== */}
        <View className="mt-3">
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => {
              triggerHaptic("selection");
              router.push("/profile");
            }}
            className="flex-row items-center justify-between rounded-2xl border border-sand-border bg-surface px-4 py-3.5"
          >
            <View className="flex-row items-center gap-3.5">
              {user?.avatarUrl || user?.avatarUri ? (
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 22,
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
                <View className="h-11 w-11 items-center justify-center rounded-full bg-sand">
                  <Text className="font-serif text-base font-semibold text-ink">
                    {parentName.charAt(0)}
                  </Text>
                </View>
              )}
              <View>
                <View className="flex-row items-center gap-1.5">
                  <Text className="font-serif text-base font-semibold text-ink">
                    {parentName}
                  </Text>
                </View>
                <Text className="font-sans text-xs text-ink-secondary">
                  {parentRole}
                </Text>
              </View>
            </View>

            <View className="flex-row items-center gap-1">
              <Text className="font-sans text-xs text-gold">Edit Profile</Text>
              <ChevronRight size={15} color="#C5934B" />
            </View>
          </TouchableOpacity>
        </View>

        {/* ============================================================== */}
        {/* 3. FAMILY & MEMORIES (GROUPED CARD)                            */}
        {/* ============================================================== */}
        <View className="mt-6">
          <Text className="mb-2.5 font-mono text-xs uppercase tracking-wider text-ink-secondary px-1">
            Family & Memories
          </Text>

          <View className="rounded-2xl border border-sand-border bg-surface divide-y divide-sand-border overflow-hidden">
            {/* Co-Parents */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                triggerHaptic("selection");
                router.push("/co-parents");
              }}
              className="flex-row items-center justify-between px-4 py-4"
            >
              <View className="flex-row items-center gap-3.5">
                <View className="h-9 w-9 items-center justify-center rounded-xl bg-sand/70">
                  <Users size={17} color="#C5934B" />
                </View>
                <View>
                  <Text className="font-serif text-[15px] font-semibold text-ink">
                    {relType === "partner"
                      ? "Partner & Shared Access"
                      : relType === "friend"
                      ? "Friends & Shared Access"
                      : relType === "self"
                      ? "Trusted Access & Sharing"
                      : "Co-Parents & Family"}
                  </Text>
                  <Text className="font-sans text-xs text-ink-secondary">
                    {relType === "partner"
                      ? `Invite ${childName} or manage shared keepsake access`
                      : relType === "friend"
                      ? `Invite ${childName} or manage shared keepsake access`
                      : relType === "self"
                      ? "Invite someone special to view or contribute"
                      : "View collaborators or invite family & friends"}
                  </Text>
                </View>
              </View>

              <ChevronRight size={17} color="#9C9488" />
            </TouchableOpacity>

            {/* Locked Future Notes */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                triggerHaptic("selection");
                router.push("/future-notes");
              }}
              className="flex-row items-center justify-between px-4 py-4"
            >
              <View className="flex-row items-center gap-3.5">
                <View className="h-9 w-9 items-center justify-center rounded-xl bg-sand/70">
                  <Lock size={17} color="#C5934B" />
                </View>
                <View>
                  <Text className="font-serif text-[15px] font-semibold text-ink">
                    Locked Future Notes
                  </Text>
                  <Text className="font-sans text-xs text-ink-secondary">
                    Letters sealed until future milestones
                  </Text>
                </View>
              </View>

              <ChevronRight size={17} color="#9C9488" />
            </TouchableOpacity>

            {/* Pending Offline Uploads */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                triggerHaptic("selection");
                dispatch(setOutboxModalOpen(true));
              }}
              className="flex-row items-center justify-between px-4 py-4"
            >
              <View className="flex-row items-center gap-3.5 flex-1 mr-2">
                <View className="h-9 w-9 items-center justify-center rounded-xl bg-sand/70">
                  <CloudUpload size={17} color="#C5934B" />
                </View>
                <View className="flex-1">
                  <Text className="font-serif text-[15px] font-semibold text-ink">
                    Pending Uploads
                  </Text>
                  <Text className="font-sans text-xs text-ink-secondary">
                    {outboxItems.length > 0
                      ? `${outboxItems.length} offline ${
                          outboxItems.length === 1 ? "moment" : "moments"
                        } waiting to sync`
                      : "All chapters & moments backed up"}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center gap-2">
                <View
                  className={`rounded-full px-2.5 py-0.5 ${
                    outboxItems.length > 0
                      ? "bg-ochre-soft border border-ochre/30"
                      : "bg-emerald-500/10 border border-emerald-500/20"
                  }`}
                >
                  <Text
                    className={`font-mono text-[10px] font-semibold ${
                      outboxItems.length > 0 ? "text-ochre" : "text-emerald-700"
                    }`}
                  >
                    {outboxItems.length > 0
                      ? `${outboxItems.length} Pending`
                      : "Synced"}
                  </Text>
                </View>
                <ChevronRight size={17} color="#9C9488" />
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* ============================================================== */}
        {/* 4. SETTINGS & SECURITY (GROUPED CARD)                          */}
        {/* ============================================================== */}
        <View className="mt-6">
          <Text className="mb-2.5 font-mono text-xs uppercase tracking-wider text-ink-secondary px-1">
            Settings & Security
          </Text>

          <View className="rounded-2xl border border-sand-border bg-surface overflow-hidden">
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => {
                triggerHaptic("selection");
                router.push("/settings");
              }}
              className="flex-row items-center justify-between px-4 py-4"
            >
              <View className="flex-row items-center gap-3.5">
                <View className="h-9 w-9 items-center justify-center rounded-xl bg-sand/70">
                  <Settings size={17} color="#25201A" />
                </View>
                <View>
                  <Text className="font-serif text-[15px] font-semibold text-ink">
                    Settings
                  </Text>
                  <Text className="font-sans text-xs text-ink-secondary">
                    {Platform.OS === "ios"
                      ? "Face ID, backup & data export"
                      : "Biometrics, backup & data export"}
                  </Text>
                </View>
              </View>

              <ChevronRight size={17} color="#9C9488" />
            </TouchableOpacity>
          </View>
        </View>

        {/* ============================================================== */}
        {/* 5. ACCOUNT ACTIONS (SHINY RED SIGN OUT & DELETE)               */}
        {/* ============================================================== */}
        <View className="mt-8 gap-3">
          <AppButton
            label={isSigningOut ? "Signing Out..." : "Sign Out"}
            variant="danger"
            size="md"
            shiny={!isSigningOut}
            loading={isSigningOut}
            disabled={isSigningOut}
            leftIcon={!isSigningOut ? <LogOut size={16} color="#FFFFFF" /> : undefined}
            onPress={handleSignOut}
          />

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleCloseAccount}
            className="py-2.5 items-center"
          >
            <Text className="font-sans text-xs font-semibold text-red-600">
              Delete Account
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Android Custom Child Switcher Dropdown Modal */}
      {Platform.OS !== "ios" && (
        <ChildSwitcherModal
          visible={isChildSwitcherOpen}
          onClose={() => setIsChildSwitcherOpen(false)}
          children={children}
          activeChild={child || null}
          onSelectChild={(selectedChild) => {
            setIsChildSwitcherOpen(false);
            if (selectedChild._id !== child?._id) {
              dispatch(setActiveChild(selectedChild));
              router.push("/switch-success");
            }
          }}
          onManageChildren={() => router.push("/children")}
        />
      )}
    </View>
  );
}
