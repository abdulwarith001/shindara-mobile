import React, { useEffect } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import * as Linking from "expo-linking";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  FileArchive,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react-native";
import { ArchiveColors } from "../constants/theme";
import {
  useGetExportStatusQuery,
  useRequestExportMutation,
} from "../slices/exportApiSlice";
import { AppButton, triggerHaptic } from "./ui/Button";

interface ExportHeirloomModalProps {
  visible: boolean;
  onClose: () => void;
  childId: string;
  childName: string;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

export function ExportHeirloomModal({
  visible,
  onClose,
  childId,
  childName,
}: ExportHeirloomModalProps) {
  // Query status with responsive polling
  const { data: exportData, refetch, isFetching } = useGetExportStatusQuery(
    childId,
    {
      skip: !childId || !visible,
      pollingInterval: 1500, // Polls every 1.5s when modal is open
    }
  );

  // Immediately refetch whenever modal becomes visible
  useEffect(() => {
    if (visible && childId) {
      refetch();
    }
  }, [visible, childId, refetch]);

  const [requestExport, { isLoading: isRequesting }] =
    useRequestExportMutation();

  const job = exportData?.data;
  const isProcessing =
    job?.status === "pending" || job?.status === "processing";
  const isCompleted = job?.status === "completed";
  const isFailed = job?.status === "failed";

  const handleStartExport = async () => {
    triggerHaptic("medium");
    try {
      await requestExport(childId).unwrap();
      triggerHaptic("success");
    } catch (err: any) {
      triggerHaptic("warning");
      Alert.alert(
        "Export Request Failed",
        err?.data?.message || err?.message || "Could not start archive export."
      );
    }
  };

  const handleDownload = async () => {
    if (!job?.downloadUrl) {
      Alert.alert("Notice", "Download link is not available yet.");
      return;
    }

    triggerHaptic("success");
    try {
      const canOpen = await Linking.canOpenURL(job.downloadUrl);
      if (canOpen) {
        await Linking.openURL(job.downloadUrl);
      } else {
        await Linking.openURL(job.downloadUrl);
      }
    } catch {
      Alert.alert(
        "Download Error",
        "Could not open the download link in browser. Please try again."
      );
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end bg-black/60">
        <View className="max-h-[88%] rounded-t-3xl border-t border-sand-border bg-canvas px-6 pt-5 pb-9 shadow-2xl">
          {/* Header */}
          <View className="flex-row items-center justify-between pb-4 border-b border-sand-border/70">
            <View className="flex-row items-center gap-2.5">
              <View className="h-9 w-9 items-center justify-center rounded-xl bg-gold/15">
                <FileArchive size={19} color={ArchiveColors.ochre} />
              </View>
              <View>
                <Text className="font-serif text-lg font-semibold text-ink">
                  Digital Heirloom Vault
                </Text>
                <Text className="font-sans text-xs text-ink-secondary">
                  {childName}’s Keepsake Archive
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => {
                triggerHaptic("light");
                onClose();
              }}
              className="h-8 w-8 items-center justify-center rounded-full bg-sand/70"
            >
              <X size={17} color={ArchiveColors.ink} />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            className="mt-4"
            contentContainerStyle={{ paddingBottom: 20 }}
          >
            {/* ============================================================== */}
            {/* STATE 1: PROCESSING                                            */}
            {/* ============================================================== */}
            {isProcessing && (
              <View className="items-center py-4">
                <View
                  style={{
                    backgroundColor: ArchiveColors.ochreSoft,
                    borderColor: ArchiveColors.stoneDashed,
                  }}
                  className="h-16 w-16 items-center justify-center rounded-2xl border"
                >
                  <Download size={28} color={ArchiveColors.ochre} />
                </View>

                <Text className="mt-4 font-serif text-xl font-medium text-ink text-center">
                  Compiling Heirloom Archive...
                </Text>
                <Text className="mt-1 font-sans text-xs text-ink-secondary text-center px-4">
                  {job?.progressStage || "Processing media and markdown files..."}
                </Text>

                {/* Progress Bar */}
                <View className="mt-5 w-full">
                  <View className="flex-row justify-between mb-1.5">
                    <Text className="font-mono text-xs text-ink-secondary">
                      Compilation Progress
                    </Text>
                    <Text
                      style={{ color: ArchiveColors.ochre }}
                      className="font-mono text-xs font-semibold"
                    >
                      {job?.progress || 0}%
                    </Text>
                  </View>
                  <View
                    style={{
                      height: 10,
                      width: "100%",
                      borderRadius: 9999,
                      backgroundColor: ArchiveColors.sand,
                      overflow: "hidden",
                      borderWidth: 1,
                      borderColor: ArchiveColors.stoneLine,
                    }}
                  >
                    <View
                      style={{
                        width: `${Math.max(5, Math.min(100, job?.progress || 5))}%`,
                        height: "100%",
                        borderRadius: 9999,
                        backgroundColor: ArchiveColors.ochre,
                      }}
                    />
                  </View>
                </View>

                {/* Background Task Reassurance Box */}
                <View className="mt-6 w-full rounded-2xl border border-sand-border bg-surface p-4">
                  <View className="flex-row items-start gap-3">
                    <Clock size={16} color={ArchiveColors.ochre} className="mt-0.5" />
                    <View className="flex-1">
                      <Text className="font-sans text-xs font-semibold text-ink">
                        Runs Asynchronously in the Background
                      </Text>
                      <Text className="mt-1 font-sans text-xs text-ink-secondary leading-relaxed">
                        All images, videos, and uncompressed voice notes are being compiled into a complete archive and prepared for direct download.
                      </Text>
                      <Text
                        style={{ color: ArchiveColors.ochre }}
                        className="mt-2 font-sans text-[11px] font-medium"
                      >
                        ✓ You can safely close the app or navigate away; your download will be ready here when you return.
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            )}

            {/* ============================================================== */}
            {/* STATE 2: COMPLETED & READY FOR DOWNLOAD                        */}
            {/* ============================================================== */}
            {isCompleted && (
              <View className="py-2">
                <View className="items-center py-2">
                  <View className="h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/10 border border-emerald-500/30">
                    <CheckCircle2 size={34} color="#059669" />
                  </View>
                  <Text className="mt-3 font-serif text-xl font-medium text-ink text-center">
                    Heirloom Archive Ready
                  </Text>
                  <Text className="mt-1 font-sans text-xs text-ink-secondary text-center">
                    Compiled and ready for direct download
                  </Text>
                </View>

                {/* Archive Manifest Card */}
                <View className="mt-4 rounded-2xl border border-sand-border bg-surface p-4 divide-y divide-sand-border/60">
                  <View className="pb-3 flex-row items-center justify-between">
                    <Text className="font-sans text-xs text-ink-secondary">
                      File Name
                    </Text>
                    <Text
                      numberOfLines={1}
                      className="font-mono text-xs font-semibold text-ink max-w-[200px]"
                    >
                      {job?.zipFileName}
                    </Text>
                  </View>

                  <View className="py-2.5 flex-row items-center justify-between">
                    <Text className="font-sans text-xs text-ink-secondary">
                      Total Package Size
                    </Text>
                    <Text
                      style={{ color: ArchiveColors.ochre }}
                      className="font-mono text-xs font-semibold"
                    >
                      {formatBytes(job?.fileSizeBytes)}
                    </Text>
                  </View>

                  <View className="py-2.5 flex-row items-center justify-between">
                    <Text className="font-sans text-xs text-ink-secondary">
                      Memories Preserved
                    </Text>
                    <Text className="font-mono text-xs text-ink">
                      {job?.totalMemories} memories ({job?.totalMoments} moments)
                    </Text>
                  </View>

                  <View className="py-2.5 flex-row items-center justify-between">
                    <Text className="font-sans text-xs text-ink-secondary">
                      Media Attachments
                    </Text>
                    <Text className="font-mono text-xs text-ink">
                      {job?.totalMediaFiles} original files
                    </Text>
                  </View>

                  <View className="pt-2.5 flex-row items-center justify-between">
                    <Text className="font-sans text-xs text-ink-secondary">
                      Storage Expiry
                    </Text>
                    <Text className="font-mono text-[11px] text-ink-muted">
                      Available to download for 7 days
                    </Text>
                  </View>
                </View>

                {/* Primary Download Button */}
                <View className="mt-6 gap-3">
                  <AppButton
                    label="Download Archive (.zip)"
                    variant="primary"
                    size="lg"
                    shiny
                    leftIcon={<Download size={18} color="#FFFFFF" />}
                    onPress={handleDownload}
                  />

                  {/* Re-compile Fresh Button */}
                  <TouchableOpacity
                    onPress={handleStartExport}
                    disabled={isRequesting}
                    className="flex-row items-center justify-center gap-1.5 py-2.5"
                  >
                    <RefreshCw size={13} color="#9C9488" />
                    <Text className="font-sans text-xs text-ink-secondary">
                      {isRequesting
                        ? "Starting new export..."
                        : "Re-compile fresh export"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* ============================================================== */}
            {/* STATE 3: FAILED                                                */}
            {/* ============================================================== */}
            {isFailed && (
              <View className="items-center py-4">
                <View className="h-16 w-16 items-center justify-center rounded-2xl bg-red-500/10 border border-red-500/30">
                  <AlertCircle size={32} color="#DC2626" />
                </View>
                <Text className="mt-3 font-serif text-xl font-medium text-ink text-center">
                  Compilation Interrupted
                </Text>
                <Text className="mt-1 font-sans text-xs text-red-600 text-center px-4">
                  {job?.errorMessage ||
                    "Could not compile the complete archive. Please verify your connection and try again."}
                </Text>

                <View className="mt-6 w-full">
                  <AppButton
                    label="Retry Compilation"
                    variant="primary"
                    size="md"
                    onPress={handleStartExport}
                    loading={isRequesting}
                  />
                </View>
              </View>
            )}

            {/* ============================================================== */}
            {/* STATE 4: IDLE (NO EXPORT YET)                                  */}
            {/* ============================================================== */}
            {!isProcessing && !isCompleted && !isFailed && (
              <View className="py-2">
                <View className="rounded-2xl border border-sand-border bg-surface p-4">
                  <View className="flex-row items-center gap-2 mb-2">
                    <Sparkles size={16} color={ArchiveColors.ochre} />
                    <Text className="font-serif text-sm font-semibold text-ink">
                      What is in your Heirloom Package?
                    </Text>
                  </View>
                  <Text className="font-sans text-xs text-ink-secondary leading-relaxed">
                    A self-describing, permanent ZIP archive designed to outlive cloud services and proprietary apps for 20+ years.
                  </Text>

                  <View className="mt-4 gap-2.5">
                    <View className="flex-row items-center gap-2">
                      <View
                        style={{ backgroundColor: ArchiveColors.ochre }}
                        className="h-1.5 w-1.5 rounded-full"
                      />
                      <Text className="font-sans text-xs text-ink">
                        Bit-for-bit uncompressed original photos & videos
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-2">
                      <View
                        style={{ backgroundColor: ArchiveColors.ochre }}
                        className="h-1.5 w-1.5 rounded-full"
                      />
                      <Text className="font-sans text-xs text-ink">
                        High-fidelity voice notes (.m4a) & spoken word audio
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-2">
                      <View
                        style={{ backgroundColor: ArchiveColors.ochre }}
                        className="h-1.5 w-1.5 rounded-full"
                      />
                      <Text className="font-sans text-xs text-ink">
                        Human-readable Markdown sidecars with YAML frontmatter
                      </Text>
                    </View>
                    <View className="flex-row items-center gap-2">
                      <View
                        style={{ backgroundColor: ArchiveColors.ochre }}
                        className="h-1.5 w-1.5 rounded-full"
                      />
                      <Text className="font-sans text-xs text-ink">
                        Direct high-speed download ready whenever needed
                      </Text>
                    </View>
                  </View>
                </View>

                {/* Start Button */}
                <View className="mt-6">
                  <AppButton
                    label="Compile Heirloom Archive (.zip)"
                    variant="primary"
                    size="lg"
                    shiny
                    loading={isRequesting}
                    leftIcon={<FileArchive size={18} color="#FFFFFF" />}
                    onPress={handleStartExport}
                  />
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

