import React from "react";
import {
  Keyboard,
  Platform,
  Pressable,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { Button as SwiftUIButton, Host } from "@expo/ui/swift-ui";
import {
  buttonBorderShape,
  buttonStyle,
  controlSize,
  labelStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { MenuView, MenuAction } from "@expo/ui/community/menu";
import {
  BookOpen,
  ChevronLeft,
  Filter,
  LayoutGrid,
  MoreVertical,
  Search,
  X,
} from "lucide-react-native";
import { ArchiveColors } from "../../constants/theme";
import { triggerHaptic } from "../ui";

export interface ChapterHeaderProps {
  viewMode: "novel" | "grid";
  onToggleViewMode: () => void;
  onBack: () => void;
  onOpenMenu: () => void;
  isSearchActive: boolean;
  setIsSearchActive: (active: boolean) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  filterKind: string;
  setFilterKind: (kind: string) => void;
  filterMenuActions: MenuAction[];
  topInset: number;
}

export function ChapterHeader({
  viewMode,
  onToggleViewMode,
  onBack,
  onOpenMenu,
  isSearchActive,
  setIsSearchActive,
  searchQuery,
  setSearchQuery,
  filterKind,
  setFilterKind,
  filterMenuActions,
  topInset,
}: ChapterHeaderProps) {
  const handleFilterMenuAction = ({
    nativeEvent,
  }: {
    nativeEvent: { event: string };
  }) => {
    triggerHaptic("selection");
    setFilterKind(nativeEvent.event);
  };

  return (
    <View
      style={{
        position: "absolute",
        top: topInset,
        left: 0,
        right: 0,
        zIndex: 50,
        paddingHorizontal: 20,
        paddingBottom: 8,
      }}
    >
      {!isSearchActive ? (
        <View className="flex-row items-center justify-between">
          {/* Back Button (iOS Native SwiftUIButton / Android Circular Button) */}
          <View style={{ width: 42, height: 42 }}>
            {Platform.OS === "ios" ? (
              <Host style={{ width: 42, height: 42 }}>
                <SwiftUIButton
                  label="Back"
                  systemImage="chevron.left"
                  onPress={() => {
                    triggerHaptic("light");
                    onBack();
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
                  onBack();
                }}
                activeOpacity={0.7}
                className="h-[42px] w-[42px] items-center justify-center rounded-full bg-sand/80 active:opacity-70"
              >
                <ChevronLeft size={20} color={ArchiveColors.ink} />
              </TouchableOpacity>
            )}
          </View>

          {/* Actions: View Toggle + Search Button + 3-Dots Menu */}
          <View className="flex-row items-center gap-2">
            {/* Single Icon View Toggle: Grid when in Novel, Book when in Grid */}
            <View style={{ width: 42, height: 42 }}>
              {Platform.OS === "ios" ? (
                <Host style={{ width: 42, height: 42 }}>
                  <SwiftUIButton
                    label={
                      viewMode === "novel" ? "Switch to Grid" : "Switch to Novel"
                    }
                    systemImage={
                      viewMode === "novel" ? "square.grid.2x2" : "book.pages"
                    }
                    onPress={() => {
                      triggerHaptic("selection");
                      onToggleViewMode();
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
                    triggerHaptic("selection");
                    onToggleViewMode();
                  }}
                  activeOpacity={0.7}
                  className="h-[42px] w-[42px] items-center justify-center rounded-full bg-sand/80 active:opacity-70"
                >
                  {viewMode === "novel" ? (
                    <LayoutGrid size={18} color={ArchiveColors.ink} />
                  ) : (
                    <BookOpen size={18} color={ArchiveColors.ink} />
                  )}
                </TouchableOpacity>
              )}
            </View>

            {/* Dedicated Search Button */}
            <View style={{ width: 42, height: 42 }}>
              {Platform.OS === "ios" ? (
                <Host style={{ width: 42, height: 42 }}>
                  <SwiftUIButton
                    label="Search"
                    systemImage="magnifyingglass"
                    onPress={() => {
                      triggerHaptic("light");
                      setIsSearchActive(true);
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
                    setIsSearchActive(true);
                  }}
                  activeOpacity={0.7}
                  className="h-[42px] w-[42px] items-center justify-center rounded-full bg-sand/80 active:opacity-70"
                >
                  <Search size={18} color={ArchiveColors.ink} />
                </TouchableOpacity>
              )}
            </View>

            {/* Chapter Actions 3-Dots Button */}
            <TouchableOpacity
              onPress={onOpenMenu}
              activeOpacity={0.7}
              className="h-[42px] w-[42px] items-center justify-center rounded-full bg-sand/80 active:opacity-70"
            >
              <MoreVertical size={18} color={ArchiveColors.ink} />
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <Animated.View
          entering={FadeIn.duration(200)}
          className="flex-row items-center gap-2"
        >
          {/* Search Input */}
          <View className="flex-1 flex-row items-center rounded-2xl bg-surface px-3.5 py-2.5">
            <Search size={16} color={ArchiveColors.stoneLine} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search moments..."
              placeholderTextColor={ArchiveColors.stoneLine}
              autoFocus
              returnKeyType="search"
              onSubmitEditing={() => Keyboard.dismiss()}
              className="ml-2 flex-1 font-sans text-sm text-ink"
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery("")}>
                <X size={14} color={ArchiveColors.stoneLine} />
              </Pressable>
            )}
          </View>

          {/* Native Filter Dropdown Trigger */}
          <MenuView
            title="Filter by Type"
            actions={filterMenuActions}
            onPressAction={handleFilterMenuAction}
          >
            <View
              className={`h-10 w-10 items-center justify-center rounded-2xl ${
                filterKind !== "all" ? "bg-espresso" : "bg-surface"
              }`}
            >
              <Filter
                size={16}
                color={
                  filterKind !== "all"
                    ? ArchiveColors.cream
                    : ArchiveColors.inkSecondary
                }
              />
            </View>
          </MenuView>

          {/* Cancel Button */}
          <TouchableOpacity
            onPress={() => {
              triggerHaptic("light");
              Keyboard.dismiss();
              setIsSearchActive(false);
              setSearchQuery("");
              setFilterKind("all");
            }}
            className="px-2 py-2"
          >
            <Text className="font-sans-semibold text-xs text-ochre">Cancel</Text>
          </TouchableOpacity>
        </Animated.View>
      )}
    </View>
  );
}

