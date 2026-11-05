import React from "react";
import { ActivityIndicator, Platform, Text, TouchableOpacity, View } from "react-native";
import { Button as SwiftUIButton, ControlGroup, Host } from "@expo/ui/swift-ui";
import {
  buttonStyle,
  controlSize,
  labelStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { Share2, SlidersHorizontal, Trash2 } from "lucide-react-native";
import { ArchiveColors } from "../../constants/theme";
import { triggerHaptic } from "../ui";

export interface ChapterToolbarProps {
  currentLeafType?: "prologue" | "moment" | "loading";
  currentPageIndex: number;
  totalMomentsCount: number;
  bottomInset: number;
  canEdit?: boolean;
  canDelete?: boolean;
  onShare?: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function ChapterToolbar({
  currentLeafType,
  currentPageIndex,
  totalMomentsCount,
  bottomInset,
  canEdit = true,
  canDelete = true,
  onShare,
  onEdit,
  onDelete,
}: ChapterToolbarProps) {
  const isReadyLeaf = currentLeafType === "prologue" || currentLeafType === "moment";
  const buttonCount =
    (onShare && isReadyLeaf ? 1 : 0) +
    (canEdit && isReadyLeaf ? 1 : 0) +
    (canDelete && isReadyLeaf ? 1 : 0);
  const hasActions = buttonCount > 0;
  const capsuleWidth = Math.max(46, buttonCount * 46);
  return (
    <View
      style={{
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        paddingBottom: Math.max(bottomInset, 12),
        paddingTop: 12,
        paddingHorizontal: 20,
        backgroundColor: "rgba(250, 247, 242, 0.92)",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        zIndex: 45,
      }}
    >
      {/* Left Status / Page Indicator */}
      {currentLeafType === "prologue" ? (
        <View className="flex-row items-center">
          <View className="h-2 w-2 rounded-full bg-ochre mr-2" />
          <Text className="font-mono-medium text-xs uppercase tracking-wider text-ochre">
            Chapter Cover
          </Text>
        </View>
      ) : currentLeafType === "moment" ? (
        <View className="flex-row items-center">
          <Text className="font-mono-medium text-xs uppercase tracking-wider text-ink-muted">
            Moment {currentPageIndex} of {totalMomentsCount}
          </Text>
        </View>
      ) : (
        <View className="flex-row items-center">
          <ActivityIndicator size="small" color={ArchiveColors.ochre} />
          <Text className="ml-2 font-mono text-xs text-ink-muted">
            Unfolding...
          </Text>
        </View>
      )}

      {/* Right Action Plane (Single Liquid Glass Capsule on iOS, Parchment Capsule on Android) */}
      {hasActions ? (
        Platform.OS === "ios" ? (
          <View style={{ width: capsuleWidth, height: 38 }}>
            <Host style={{ width: capsuleWidth, height: 38 }}>
              <ControlGroup
                modifiers={[
                  buttonStyle("glass"),
                  controlSize("regular"),
                ]}
              >
                {onShare && (
                  <SwiftUIButton
                    label="Share"
                    systemImage="square.and.arrow.up"
                    onPress={() => {
                      triggerHaptic("selection");
                      onShare();
                    }}
                    modifiers={[
                      labelStyle("iconOnly"),
                      tint(ArchiveColors.ink),
                    ]}
                  />
                )}
                {canEdit && (
                  <SwiftUIButton
                    label="Edit"
                    systemImage="slider.horizontal.3"
                    onPress={() => {
                      triggerHaptic("selection");
                      onEdit();
                    }}
                    modifiers={[
                      labelStyle("iconOnly"),
                      tint(ArchiveColors.ink),
                    ]}
                  />
                )}
                {canDelete && (
                  <SwiftUIButton
                    label="Delete"
                    systemImage="trash"
                    role="destructive"
                    onPress={() => {
                      triggerHaptic("warning");
                      onDelete();
                    }}
                    modifiers={[
                      labelStyle("iconOnly"),
                    ]}
                  />
                )}
              </ControlGroup>
            </Host>
          </View>
        ) : (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: "rgba(235, 230, 222, 0.9)",
              borderRadius: 20,
              paddingHorizontal: 4,
              paddingVertical: 3,
              gap: 4,
            }}
          >
            {onShare && (
              <TouchableOpacity
                onPress={() => {
                  triggerHaptic("selection");
                  onShare();
                }}
                activeOpacity={0.7}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Share2 size={18} color={ArchiveColors.ink} />
              </TouchableOpacity>
            )}
            {canEdit && (
              <TouchableOpacity
                onPress={() => {
                  triggerHaptic("selection");
                  onEdit();
                }}
                activeOpacity={0.7}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <SlidersHorizontal size={18} color={ArchiveColors.ink} />
              </TouchableOpacity>
            )}
            {canDelete && (
              <TouchableOpacity
                onPress={() => {
                  triggerHaptic("warning");
                  onDelete();
                }}
                activeOpacity={0.7}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Trash2 size={18} color="#DC2626" />
              </TouchableOpacity>
            )}
          </View>
        )
      ) : null}
    </View>
  );
}

