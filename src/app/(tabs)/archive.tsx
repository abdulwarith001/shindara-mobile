import { MenuAction, MenuView } from "@expo/ui/community/menu";
import { Image } from "expo-image";
import React, { useMemo } from "react";
import {
  Alert,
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
  Layers,
  Lock,
  LogOut,
  Settings,
  Users,
} from "lucide-react-native";
import {
  setActiveChild,
  useArchiveSession,
} from "../../data/archiveData";
import { AppButton, triggerHaptic } from "../../components/ui/Button";
import { ArchiveColors } from "../../constants/theme";

export default function MoreScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const session = useArchiveSession();

  // Navigation handlers for subpages
  const handleFeaturePress = (featureTitle: string) => {
    Alert.alert(
      featureTitle,
      `The ${featureTitle} page will open here once built.`
    );
  };

  // Sign out confirmation
  const handleSignOut = () => {
    Alert.alert(
      "Sign Out",
      `Are you sure you want to sign out of ${session.child.firstName}’s account?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign Out",
          style: "destructive",
          onPress: () => {
            router.replace("/");
          },
        },
      ]
    );
  };

  // Close account confirmation
  const handleCloseAccount = () => {
    Alert.alert(
      "Delete Account",
      `Are you sure you want to delete your account? All saved memories and data for ${session.child.firstName} will be permanently removed.`,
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
      ...session.children.map((c) => ({
        id: `child_${c._id}`,
        title: c.firstName,
        state: c._id === session.child._id ? ("on" as const) : ("off" as const),
      })),
      {
        id: "manage_children",
        title: "Manage Children...",
        image: "slider.horizontal.3" as MenuAction["image"],
      },
      {
        id: "join_archive",
        title: "Join with Invite Code...",
        image: "envelope.badge" as MenuAction["image"],
      },
    ];
  }, [session.children, session.child._id]);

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
    if (nativeEvent.event === "join_archive") {
      triggerHaptic("medium");
      router.push("/join-archive");
      return;
    }
    const childId = nativeEvent.event.replace("child_", "");
    if (childId !== session.child._id) {
      triggerHaptic("selection");
      setActiveChild(childId);
      router.push("/switch-success");
    }
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScrollView
        showsVerticalScrollIndicator={false}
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
          {session.child.avatarUri ? (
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
                source={{ uri: session.child.avatarUri }}
                style={{ width: "100%", height: "100%" }}
                contentFit="cover"
              />
            </View>
          ) : (
            <View className="h-20 w-20 items-center justify-center rounded-full border-2 border-gold bg-sand/80 shadow-xs">
              <Text className="font-serif text-3xl font-normal text-gold">
                {session.child.firstName.charAt(0)}
              </Text>
            </View>
          )}

          <Text className="mt-2.5 font-serif text-xl font-medium text-ink">
            {session.child.firstName}
          </Text>

          {/* Switch Child Native Liquid Glass Dropdown Trigger */}
          <MenuView
            title="Switch Child"
            actions={menuActions}
            onPressAction={handleMenuAction}
          >
            <View className="mt-2.5 flex-row items-center gap-1.5 rounded-full border border-sand-border bg-surface px-3.5 py-1.5">
              <Text className="font-sans text-xs font-medium text-ink">
                Switch child
              </Text>
              <ChevronDown size={13} color="#9C9488" />
            </View>
          </MenuView>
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
              {session.currentParent.avatarUri ? (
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
                    source={{ uri: session.currentParent.avatarUri }}
                    style={{ width: "100%", height: "100%" }}
                    contentFit="cover"
                  />
                </View>
              ) : (
                <View className="h-11 w-11 items-center justify-center rounded-full bg-sand">
                  <Text className="font-serif text-base font-semibold text-ink">
                    {session.currentParent.name.charAt(0)}
                  </Text>
                </View>
              )}
              <View>
                <View className="flex-row items-center gap-1.5">
                  <Text className="font-serif text-base font-semibold text-ink">
                    {session.currentParent.name}
                  </Text>
                </View>
                <Text className="font-sans text-xs text-ink-secondary">
                  {session.currentParent.roleTitle}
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
                    Co-Parents
                  </Text>
                  <Text className="font-sans text-xs text-ink-secondary">
                    View co-parents or invite family members
                  </Text>
                </View>
              </View>

              <ChevronRight size={17} color="#9C9488" />
            </TouchableOpacity>

            {/* Locked Future Notes */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => handleFeaturePress("Locked Future Notes")}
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

            {/* Memory List */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => handleFeaturePress("Memory List")}
              className="flex-row items-center justify-between px-4 py-4"
            >
              <View className="flex-row items-center gap-3.5">
                <View className="h-9 w-9 items-center justify-center rounded-xl bg-sand/70">
                  <Layers size={17} color="#C5934B" />
                </View>
                <View>
                  <Text className="font-serif text-[15px] font-semibold text-ink">
                    Memory List
                  </Text>
                  <Text className="font-sans text-xs text-ink-secondary">
                    Browse all captured chapters & timeline
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center gap-2">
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
              onPress={() => handleFeaturePress("Settings")}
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
                    Face ID, backup & data export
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
            label="Sign Out"
            variant="danger"
            size="md"
            shiny
            leftIcon={<LogOut size={16} color="#FFFFFF" />}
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
    </View>
  );
}
