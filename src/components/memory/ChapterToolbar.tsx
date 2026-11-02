import React from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Button as SwiftUIButton, ControlGroup, Host } from "@expo/ui/swift-ui";
import {
  buttonStyle,
  controlSize,
  labelStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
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
            Leaf {currentPageIndex} of {totalMomentsCount}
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

      {/* Right Action Plane (Single Liquid Glass Capsule) */}
      {hasActions ? (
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
      ) : null}
    </View>
  );
}

