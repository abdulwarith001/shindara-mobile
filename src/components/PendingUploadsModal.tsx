import React from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar as RNStatusBar,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDispatch, useSelector } from "react-redux";
import { Button as SwiftUIButton, Host } from "@expo/ui/swift-ui";
import {
  buttonBorderShape,
  buttonStyle,
  controlSize,
  labelStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  CloudOff,
  CloudUpload,
  FileText,
  Film,
  Mic,
  Quote,
  RefreshCw,
  Trash2,
  Wifi,
  X,
} from "lucide-react-native";
import { RootState } from "../store/store";
import { ArchiveColors } from "../constants/theme";
import { AppButton, triggerHaptic } from "./ui";
import {
  OfflineOutboxItem,
  removeOutboxItem,
  retryFailedOutboxItems,
  setOutboxModalOpen,
  updateOutboxItem,
} from "../slices/offlineOutboxSlice";
import { deletePersistedOfflineMediaFile } from "../services/OfflineOutbox";

interface PendingUploadsModalProps {
  onTriggerSyncNow: () => void;
}

function getKindMeta(item: OfflineOutboxItem) {
  switch (item.kind) {
    case "image":
      return {
        Icon: Camera,
        label: "Photo Moment",
        preview: item.caption || "High-resolution photo",
      };
    case "video":
      return {
        Icon: Film,
        label: "Video Moment",
        preview: item.caption || "Video clip",
      };
    case "audio":
      return {
        Icon: Mic,
        label: "Voice Note",
        preview:
          item.quoteContext ||
          item.caption ||
          `${item.audioDurationSeconds || 1}s voice recording`,
      };
    case "quote":
      return {
        Icon: Quote,
        label: "Verbatim Quote",
        preview: item.verbatimQuote ? `“${item.verbatimQuote}”` : "Quote",
      };
    case "text":
    default:
      return {
        Icon: FileText,
        label: "Story Moment",
        preview: item.textBody || "Written story",
      };
  }
}

export function PendingUploadsModal({
  onTriggerSyncNow,
}: PendingUploadsModalProps) {
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const { items, isSyncing, isOnline, isModalOpen } = useSelector(
    (state: RootState) => state.offlineOutbox
  );

  const handleClose = () => {
    triggerHaptic("light");
    dispatch(setOutboxModalOpen(false));
  };

  const handleRemoveItem = (item: OfflineOutboxItem) => {
    triggerHaptic("warning");
    Alert.alert(
      "Remove Pending Upload?",
      `Are you sure you want to discard this unsynced ${
        item.kind === "image"
          ? "photo"
          : item.kind === "audio"
          ? "voice note"
          : item.kind === "video"
          ? "video"
          : "moment"
      } from “${item.chapterTitle}”?`,
      [
        { text: "Keep in Queue", style: "cancel" },
        {
          text: "Discard",
          style: "destructive",
          onPress: async () => {
            await deletePersistedOfflineMediaFile(item.localMediaUri);
            dispatch(removeOutboxItem(item.id));
            triggerHaptic("light");
          },
        },
      ]
    );
  };

  const handleRetrySingle = (item: OfflineOutboxItem) => {
    triggerHaptic("selection");
    dispatch(
      updateOutboxItem({
        id: item.id,
        changes: {
          status: "pending",
          errorMessage: undefined,
          stageLabel: "Queued for retry",
        },
      })
    );
    onTriggerSyncNow();
  };

  const handleSyncAll = () => {
    triggerHaptic("medium");
    dispatch(retryFailedOutboxItems());
    onTriggerSyncNow();
  };

  return (
    <Modal
      visible={isModalOpen}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={handleClose}
    >
      <View className="flex-1 bg-canvas">
        {/* Top Header */}
        <View
          style={{
            paddingTop:
              Platform.OS === "android"
                ? Math.max(insets.top, RNStatusBar.currentHeight ?? 0, 44) + 12
                : 22,
          }}
          className="flex-row items-center justify-between px-6 pb-4 border-b border-sand-border"
        >
          <View className="flex-row items-center gap-2.5">
            <View className="h-9 w-9 items-center justify-center rounded-xl bg-ochre-soft">
              <CloudUpload size={19} color={ArchiveColors.ochre} />
            </View>
            <View>
              <Text className="font-serif text-xl font-semibold text-ink">
                Pending Uploads
              </Text>
              <Text className="font-sans text-xs text-ink-secondary">
                Offline outbox & background sync queue
              </Text>
            </View>
          </View>

          <View style={{ width: 36, height: 36 }}>
            {Platform.OS === "ios" ? (
              <Host style={{ width: 36, height: 36 }}>
                <SwiftUIButton
                  label="Close"
                  systemImage="xmark"
                  onPress={handleClose}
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
                onPress={handleClose}
                activeOpacity={0.7}
                className="h-9 w-9 items-center justify-center rounded-full bg-sand/80"
              >
                <X size={18} color={ArchiveColors.ink} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Network Status Banner */}
        <View className="px-6 pt-4">
          <View
            className={`flex-row items-center justify-between rounded-2xl border px-4 py-3 ${
              isOnline
                ? "border-emerald-600/25 bg-emerald-500/10"
                : "border-ochre/40 bg-ochre-soft/60"
            }`}
          >
            <View className="flex-row items-center gap-2.5 flex-1">
              {isOnline ? (
                <Wifi size={16} color="#059669" />
              ) : (
                <CloudOff size={16} color={ArchiveColors.ochre} />
              )}
              <View className="flex-1">
                <Text
                  className={`font-sans text-xs font-semibold ${
                    isOnline ? "text-emerald-800" : "text-ink"
                  }`}
                >
                  {isOnline
                    ? "Connected · Background Auto-Sync Active"
                    : "Offline Mode · Saved Safely on Device"}
                </Text>
                <Text className="font-sans text-[11px] text-ink-secondary mt-0.5">
                  {isOnline
                    ? "Queued moments upload automatically in the background."
                    : "Your moments are stored on your phone and will upload automatically as soon as internet returns."}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Queue List */}
        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 24,
            paddingTop: 16,
            paddingBottom: 32,
            flexGrow: 1,
          }}
        >
          {items.length === 0 ? (
            <View className="flex-1 items-center justify-center py-14 px-6">
              <View className="h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 border border-emerald-500/25 mb-4">
                <CheckCircle2 size={30} color="#059669" />
              </View>
              <Text className="font-serif text-2xl font-semibold text-ink text-center">
                All Moments Backed Up
              </Text>
              <Text className="mt-2 font-sans text-xs text-ink-secondary text-center leading-5 max-w-[260px]">
                You have no pending offline uploads. Any chapters or moments you capture without internet will appear here until synced.
              </Text>
            </View>
          ) : (
            <View className="gap-3">
              {items.map((item) => {
                const { Icon, label, preview } = getKindMeta(item);
                const isItemSyncing = item.status === "syncing";
                const isItemFailed = item.status === "failed";

                return (
                  <View
                    key={item.id}
                    className="rounded-2xl border border-sand-border bg-surface p-4"
                  >
                    <View className="flex-row items-start justify-between">
                      <View className="flex-row items-center gap-3.5 flex-1 mr-2">
                        {item.kind === "image" && item.localMediaUri ? (
                          <View
                            style={{
                              width: 52,
                              height: 52,
                              borderRadius: 14,
                              overflow: "hidden",
                              backgroundColor: ArchiveColors.sand,
                            }}
                          >
                            <Image
                              source={{ uri: item.localMediaUri }}
                              style={{ width: "100%", height: "100%" }}
                              contentFit="cover"
                            />
                          </View>
                        ) : (
                          <View className="h-[52px] w-[52px] items-center justify-center rounded-2xl bg-ochre-soft/70 border border-sand-border">
                            <Icon size={20} color={ArchiveColors.ochre} />
                          </View>
                        )}

                        <View className="flex-1">
                          <View className="flex-row items-center gap-1.5 flex-wrap">
                            <Text className="font-mono text-[10px] uppercase tracking-wider text-ochre font-semibold">
                              {label}
                            </Text>
                            <Text className="font-sans text-[10px] text-ink-muted">
                              · {item.childName}
                            </Text>
                          </View>

                          <Text
                            numberOfLines={1}
                            className="font-serif text-base font-semibold text-ink mt-0.5"
                          >
                            {preview}
                          </Text>

                          <Text
                            numberOfLines={1}
                            className="font-sans text-xs text-ink-secondary mt-0.5"
                          >
                            Chapter: “{item.chapterTitle}”
                          </Text>
                        </View>
                      </View>

                      {!isItemSyncing && (
                        <Pressable
                          onPress={() => handleRemoveItem(item)}
                          hitSlop={8}
                          className="p-1.5 rounded-full bg-sand/70 active:opacity-70"
                        >
                          <Trash2 size={14} color={ArchiveColors.terracotta} />
                        </Pressable>
                      )}
                    </View>

                    {/* Status Footer */}
                    <View className="mt-3 pt-2.5 border-t border-sand-border/70 flex-row items-center justify-between">
                      <View className="flex-row items-center gap-2 flex-1 mr-2">
                        {isItemSyncing ? (
                          <>
                            <ActivityIndicator
                              size="small"
                              color={ArchiveColors.ochre}
                            />
                            <Text className="font-mono text-[11px] text-ochre font-medium">
                              {item.stageLabel || "Uploading to cloud..."}
                            </Text>
                          </>
                        ) : isItemFailed ? (
                          <>
                            <AlertCircle
                              size={13}
                              color={ArchiveColors.terracotta}
                            />
                            <Text
                              numberOfLines={1}
                              className="font-sans text-[11px] text-terracotta flex-1"
                            >
                              {item.errorMessage || "Upload interrupted"}
                            </Text>
                          </>
                        ) : (
                          <>
                            <CloudOff size={13} color="#9C9488" />
                            <Text className="font-mono text-[11px] text-ink-secondary">
                              {item.stageLabel || "Waiting for network"}
                            </Text>
                          </>
                        )}
                      </View>

                      {isItemFailed && (
                        <TouchableOpacity
                          onPress={() => handleRetrySingle(item)}
                          activeOpacity={0.7}
                          className="flex-row items-center gap-1 rounded-full bg-ochre-soft px-3 py-1"
                        >
                          <RefreshCw size={11} color={ArchiveColors.ochre} />
                          <Text className="font-sans text-xs font-semibold text-ochre">
                            Retry
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>

        {/* Bottom Action Bar */}
        <View
          style={{
            paddingBottom: Math.max(insets.bottom, 24),
          }}
          className="px-6 pt-3 bg-canvas border-t border-sand-border/60"
        >
          {items.length > 0 ? (
            <AppButton
              label={
                isSyncing
                  ? "Uploading Queued Moments..."
                  : `Sync ${items.length} Pending ${
                      items.length === 1 ? "Moment" : "Moments"
                    } Now`
              }
              variant="primary"
              size="lg"
              shiny
              loading={isSyncing}
              disabled={isSyncing}
              onPress={handleSyncAll}
            />
          ) : (
            <AppButton
              label="Done"
              variant="secondary"
              size="lg"
              onPress={handleClose}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

