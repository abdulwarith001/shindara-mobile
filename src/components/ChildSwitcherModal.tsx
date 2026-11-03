import React from "react";
import {
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, Plus, SlidersHorizontal, X } from "lucide-react-native";
import { ArchiveColors } from "../constants/theme";
import { ChildProfile } from "../data/types";
import { triggerHaptic } from "./ui";

export interface ChildSwitcherModalProps {
  visible: boolean;
  onClose: () => void;
  children: ChildProfile[];
  activeChild: ChildProfile | null;
  onSelectChild: (child: ChildProfile) => void;
  onManageChildren: () => void;
}

export function ChildSwitcherModal({
  visible,
  onClose,
  children,
  activeChild,
  onSelectChild,
  onManageChildren,
}: ChildSwitcherModalProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={{
          flex: 1,
          backgroundColor: "rgba(0, 0, 0, 0.45)",
          justifyContent: "flex-end",
        }}
        activeOpacity={1}
        onPress={onClose}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={{
            backgroundColor: "#FAF7F2",
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            paddingHorizontal: 20,
            paddingTop: 20,
            paddingBottom: Math.max(insets.bottom, 24),
            maxHeight: "80%",
          }}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <View className="flex-row items-center justify-between pb-3.5 border-b border-sand-border">
            <View>
              <Text className="font-serif text-xl font-bold text-ink">
                Switch Keepsake
              </Text>
              <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                Select a keepsake to view
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                triggerHaptic("light");
                onClose();
              }}
              activeOpacity={0.7}
              className="h-9 w-9 items-center justify-center rounded-full bg-sand/80 active:opacity-70"
            >
              <X size={18} color={ArchiveColors.ink} />
            </TouchableOpacity>
          </View>

          {/* Children List */}
          <ScrollView
            className="mt-2"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingVertical: 6 }}
          >
            {children.map((child) => {
              const isActive = child._id === activeChild?._id;
              const avatarUri = child.avatarUrl || child.avatarUri;
              const birthYear = child.birthDate?.year;

              return (
                <TouchableOpacity
                  key={child._id}
                  onPress={() => {
                    triggerHaptic("selection");
                    onSelectChild(child);
                  }}
                  activeOpacity={0.7}
                  className={`flex-row items-center justify-between p-3.5 my-1.5 rounded-2xl border ${
                    isActive
                      ? "border-ochre bg-sand/60"
                      : "border-sand-border bg-surface"
                  }`}
                >
                  <View className="flex-row items-center gap-3.5 flex-1 pr-3">
                    {/* Avatar */}
                    {avatarUri ? (
                      <View className="h-12 w-12 rounded-full overflow-hidden border border-sand-border bg-sand">
                        <Image
                          source={{ uri: avatarUri }}
                          style={{ width: "100%", height: "100%" }}
                          contentFit="cover"
                        />
                      </View>
                    ) : (
                      <View className="h-12 w-12 rounded-full items-center justify-center bg-sand/80 border border-gold/40">
                        <Text className="font-serif text-lg font-semibold text-gold">
                          {child.firstName ? child.firstName.charAt(0) : "C"}
                        </Text>
                      </View>
                    )}

                    {/* Name & Details */}
                    <View className="flex-1">
                      <Text className="font-serif text-[17px] font-semibold text-ink">
                        {child.firstName}
                      </Text>
                      <Text className="font-sans text-xs text-ink-secondary mt-0.5">
                        {child.relationshipType === "partner"
                          ? child.gender === "boy" || child.gender === "male"
                            ? "Partner · Boyfriend"
                            : "Partner · Girlfriend"
                          : child.relationshipType === "friend"
                          ? "Close Friend"
                          : child.relationshipType === "self"
                          ? "Personal Keepsake"
                          : birthYear
                          ? `${child.gender === "boy" ? "Son" : "Daughter"} · Born ${birthYear}`
                          : "Keepsake"}
                      </Text>
                    </View>
                  </View>

                  {/* Active Indicator Checkmark */}
                  {isActive ? (
                    <View className="h-7 w-7 rounded-full bg-ochre items-center justify-center">
                      <Check size={16} color="#FFFFFF" strokeWidth={2.5} />
                    </View>
                  ) : (
                    <View className="h-7 w-7 rounded-full border border-sand-border" />
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Manage or Add Children Footer Button */}
          <TouchableOpacity
            onPress={() => {
              triggerHaptic("medium");
              onClose();
              onManageChildren();
            }}
            activeOpacity={0.75}
            className="flex-row items-center justify-center py-3.5 mt-3 rounded-2xl bg-sand/80 border border-sand-border active:opacity-70 gap-2"
          >
            <SlidersHorizontal size={16} color={ArchiveColors.ink} />
            <Text className="font-sans-medium text-sm text-ink">
              Manage Keepsakes
            </Text>
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

