import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import {
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  FileText,
  Film,
  ImageIcon,
  Mic,
  Pause,
  Play,
  Plus,
  Quote,
  RotateCcw,
  Search,
  Shield,
  Square,
  X,
} from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AppButton,
  AppInput,
  ChapterItemSkeleton,
  triggerHaptic,
} from "../../components/ui";
import { ArchiveColors } from "../../constants/theme";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "../../store/store";
import { getChildPronouns, MomentKind, MemoryNode } from "../../data/types";
import {
  enqueueOutboxItems,
  OfflineOutboxItem,
  PendingOfflineChapter,
} from "../../slices/offlineOutboxSlice";
import { persistOfflineMediaFile } from "../../services/OfflineOutbox";
import {
  DEFAULT_MEDIA_LIMITS,
  validatePhotoLimit,
  validateVideoLimit,
  uploadAudioToR2,
  uploadPhotoToR2,
  uploadVideoToR2,
} from "../../services/MediaUploader";
import {
  useGetR2PresignedUrlMutation,
  useConfirmR2UploadMutation,
  useGetMediaConfigQuery,
  useDeleteMediaMutation,
  ConfirmR2UploadResponse,
} from "../../slices/mediaApiSlice";
import {
  useGetMemoriesQuery,
  useCreateMemoryMutation,
  useCreateMomentMutation,
} from "../../slices/memoryApiSlice";
import {
  DateCalendarPicker,
  CalendarDateValue,
} from "../../components/ui/DateCalendarPicker";

function UploadStatusPill({
  isUploading,
  uploaded,
  error,
  onRetry,
}: {
  isUploading: boolean;
  uploaded: boolean;
  error?: string | null;
  onRetry?: () => void;
}) {
  if (isUploading) {
    return <ActivityIndicator size="small" color={ArchiveColors.ochre} />;
  }

  if (error) {
    return (
      <Pressable onPress={onRetry} className="p-1 active:opacity-70">
        <RotateCcw size={13} color={ArchiveColors.terracotta} />
      </Pressable>
    );
  }

  if (uploaded) {
    return <Check size={14} color={ArchiveColors.sage} />;
  }

  return null;
}

function HeirloomVideoPreview({
  uri,
  onClear,
  onChange,
  isUploading = false,
  isUploaded = false,
  uploadError = null,
  onRetryUpload,
}: {
  uri: string;
  onClear: () => void;
  onChange: () => void;
  isUploading?: boolean;
  isUploaded?: boolean;
  uploadError?: string | null;
  onRetryUpload?: () => void;
}) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.play();
  });

  return (
    <View className="mb-4 overflow-hidden rounded-3xl border border-stone-line bg-surface p-3">
      <View className="relative h-64 w-full overflow-hidden rounded-2xl bg-espresso">
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          nativeControls
          allowsPictureInPicture
          contentFit="cover"
        />
        <Pressable
          onPress={onClear}
          className="absolute top-3 right-3 h-8 w-8 items-center justify-center rounded-full bg-espresso/70 active:scale-95 z-10"
        >
          <X size={16} color={ArchiveColors.cream} />
        </Pressable>
      </View>

      <View className="mt-3 flex-row items-center justify-between px-1">
        <Pressable onPress={onChange} className="flex-row items-center py-1">
          <Film size={14} color={ArchiveColors.ochre} />
          <Text className="ml-1.5 font-sans-bold text-xs text-ochre">
            Choose Another Video
          </Text>
        </Pressable>

        <UploadStatusPill
          isUploading={isUploading}
          uploaded={isUploaded}
          error={uploadError}
          onRetry={onRetryUpload}
        />
      </View>
    </View>
  );
}

function normalizeDb(metering?: number): number {
  if (metering === undefined || metering === null || isNaN(metering)) return 0.14;
  // Decibel range: -50 dB (quiet / whisper) to 0 dB (peak volume)
  const minDb = -50;
  const clamped = Math.max(minDb, Math.min(0, metering));
  const normalized = (clamped - minDb) / -minDb; // 0 to 1
  return Math.max(0.12, Math.min(1.0, Math.round(normalized * 100) / 100));
}

function downsampleWaveform(samples: number[], targetCount = 16): number[] {
  if (!samples || samples.length === 0) {
    return [0.35, 0.65, 0.85, 0.55, 0.75, 0.45, 0.8, 0.6, 0.9, 0.5, 0.7, 0.4, 0.65, 0.45, 0.75, 0.5];
  }
  if (samples.length <= targetCount) {
    const result = [...samples];
    while (result.length < targetCount) {
      result.push(samples[result.length % samples.length]);
    }
    return result;
  }
  const blockSize = samples.length / targetCount;
  const peaks: number[] = [];
  for (let i = 0; i < targetCount; i++) {
    const start = Math.floor(i * blockSize);
    const end = Math.floor((i + 1) * blockSize);
    const slice = samples.slice(start, end);
    const maxVal = Math.max(...slice);
    peaks.push(Math.max(0.12, Math.min(1.0, Math.round(maxVal * 100) / 100)));
  }
  return peaks;
}

function RealAudioVoiceCard({
  childName,
  possessivePronoun,
  onAudioRecorded,
  onClear,
  recordedUri,
  recordedDuration,
  waveformPeaks,
  audioMaxDurationSeconds = DEFAULT_MEDIA_LIMITS.audioMaxDurationSeconds,
  isUploading = false,
  isUploaded = false,
  uploadError = null,
  onRetryUpload,
}: {
  childName: string;
  possessivePronoun: string;
  onAudioRecorded: (uri: string, duration: number, waveformPeaks?: number[]) => void;
  onClear: () => void;
  recordedUri: string | null;
  recordedDuration?: number;
  waveformPeaks?: number[];
  audioMaxDurationSeconds?: number;
  isUploading?: boolean;
  isUploaded?: boolean;
  uploadError?: string | null;
  onRetryUpload?: () => void;
}) {
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    numberOfChannels: 1,
    isMeteringEnabled: true,
  });
  const recorderState = useAudioRecorderState(recorder, 80);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [liveMeteringSamples, setLiveMeteringSamples] = useState<number[]>([]);

  // Playback of recorded audio with frequent status updates
  const player = useAudioPlayer(recordedUri ?? "", { updateInterval: 80 });
  const playerStatus = useAudioPlayerStatus(player);

  // Collect real-time metering samples during active recording
  useEffect(() => {
    if (isRecording && recorderState.isRecording) {
      const sample = normalizeDb(recorderState.metering);
      setLiveMeteringSamples((prev) => [...prev, sample]);
    }
  }, [isRecording, recorderState.isRecording, recorderState.metering]);

  useEffect(() => {
    // When audio finishes, rewind back to 0 so the play button and scrubber reset
    if (!playerStatus.playing && playerStatus.currentTime > 0) {
      const maxDuration = playerStatus.duration || recordedDuration || 1;
      if (playerStatus.currentTime >= maxDuration - 0.15) {
        player.seekTo(0);
      }
    }
  }, [
    playerStatus.playing,
    playerStatus.currentTime,
    playerStatus.duration,
    recordedDuration,
  ]);

  const handleStartRecording = async () => {
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Microphone Permission Needed",
          `Please grant microphone access in Settings to capture ${childName}’s voice.`,
        );
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      triggerHaptic("medium");
      setLiveMeteringSamples([]);
      await recorder.prepareToRecordAsync({
        ...RecordingPresets.HIGH_QUALITY,
        numberOfChannels: 1,
        isMeteringEnabled: true,
      });
      recorder.record();
      setIsRecording(true);
    } catch (err: any) {
      console.error("Audio recording error:", err);
      Alert.alert(
        "Recording Error",
        err?.message || "Could not start recording. Please try again.",
      );
    }
  };

  const handleStopRecording = async () => {
    try {
      triggerHaptic("success");
      await recorder.stop();
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
      setIsRecording(false);
      const uri = recorder.uri;
      if (uri) {
        const finalPeaks = downsampleWaveform(liveMeteringSamples, 16);
        onAudioRecorded(uri, Math.max(1, recordingSeconds), finalPeaks);
      }
    } catch (err: any) {
      console.error("Audio stop error:", err);
      setIsRecording(false);
    }
  };

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if (isRecording) {
      timer = setInterval(() => {
        setRecordingSeconds((prev) => {
          const next = prev + 1;
          if (next >= audioMaxDurationSeconds) {
            handleStopRecording();
            const maxMins = Math.round(audioMaxDurationSeconds / 60);
            Alert.alert(
              "Recording Limit Reached",
              `Heirloom voice memories are limited to ${maxMins} minutes to preserve key moments.`,
            );
            return audioMaxDurationSeconds;
          }
          return next;
        });
      }, 1000);
    } else {
      setRecordingSeconds(0);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isRecording]);

  // Rolling live visualizer bars for real-time recording feedback
  const rollingLiveBars = useMemo(() => {
    const desired = 24;
    if (liveMeteringSamples.length === 0) {
      return Array(desired).fill(0.14);
    }
    const lastSamples = liveMeteringSamples.slice(-desired);
    if (lastSamples.length < desired) {
      const padding = Array(desired - lastSamples.length).fill(0.14);
      return [...padding, ...lastSamples];
    }
    return lastSamples;
  }, [liveMeteringSamples]);

  const currentMagnitude = liveMeteringSamples.length > 0
    ? liveMeteringSamples[liveMeteringSamples.length - 1]
    : 0.14;

  if (recordedUri) {
    const isPlaying = playerStatus.playing;
    const duration =
      recordedDuration ||
      (playerStatus.duration ? Math.round(playerStatus.duration) : 1);
    const currentTimeSec = playerStatus.currentTime;
    const currentProgress =
      duration > 0 ? Math.min(1, Math.max(0, currentTimeSec / duration)) : 0;
    const finalBars =
      waveformPeaks && waveformPeaks.length > 0
        ? waveformPeaks
        : [0.35, 0.65, 0.9, 0.55, 0.8, 0.45, 0.85, 0.7, 0.5, 0.95, 0.6, 0.35, 0.75, 0.5];
    const activeBarIndex = Math.floor(currentProgress * finalBars.length);

    const handleTogglePlay = async () => {
      triggerHaptic("selection");
      if (isPlaying) {
        player.pause();
      } else {
        if (
          currentTimeSec >= duration - 0.2 ||
          (playerStatus.duration &&
            currentTimeSec >= playerStatus.duration - 0.2)
        ) {
          await player.seekTo(0);
        }
        player.play();
      }
    };

    const handleScrubBar = async (index: number) => {
      triggerHaptic("selection");
      if (duration > 0) {
        const targetSec = (index / (finalBars.length - 1)) * duration;
        await player.seekTo(targetSec);
      }
    };

    return (
      <View className="mb-4 rounded-3xl border border-stone-line bg-surface p-5">
        <View className="flex-row items-center justify-between mb-3">
          <View className="flex-row items-center">
            <View className="h-10 w-10 items-center justify-center rounded-2xl bg-ochre-soft mr-3">
              <Mic size={18} color={ArchiveColors.ochre} />
            </View>
            <View>
              <Text className="font-serif text-base text-ink">
                Voice Note Recorded
              </Text>
              <Text className="font-mono text-xs text-ink-muted">
                0:{String(duration).padStart(2, "0")} duration
              </Text>
            </View>
          </View>

          <Pressable
            onPress={onClear}
            className="h-8 w-8 items-center justify-center rounded-full bg-sand active:scale-95"
          >
            <X size={15} color={ArchiveColors.ink} />
          </Pressable>
        </View>

        {/* Playback Control Bar with Interactive Scrubbing */}
        <View className="flex-row items-center rounded-2xl bg-canvas p-3 border border-stone-line">
          <Pressable
            onPress={handleTogglePlay}
            className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-espresso active:scale-95"
          >
            {isPlaying ? (
              <Pause
                size={15}
                color={ArchiveColors.cream}
                fill={ArchiveColors.cream}
              />
            ) : (
              <Play
                size={15}
                color={ArchiveColors.cream}
                fill={ArchiveColors.cream}
                style={{ marginLeft: 2 }}
              />
            )}
          </Pressable>

          {/* Interactive Waveform Scrubbing */}
          <View className="flex-1 flex-row items-center justify-between h-8 px-1">
            {finalBars.map((p, idx) => {
              const isPlayed =
                isPlaying || currentProgress > 0
                  ? idx <= activeBarIndex
                  : false;
              return (
                <Pressable
                  key={idx}
                  hitSlop={6}
                  onPress={() => handleScrubBar(idx)}
                  className="py-1 items-center justify-center"
                >
                  <View
                    style={{
                      height: Math.max(6, Math.round(p * 24)),
                      width: 3.2,
                      borderRadius: 999,
                      backgroundColor: isPlayed
                        ? ArchiveColors.ochre
                        : ArchiveColors.stoneDashed,
                    }}
                  />
                </Pressable>
              );
            })}
          </View>

          <Text className="ml-2.5 font-mono text-xs text-ink-secondary">
            0:
            {String(Math.min(duration, Math.floor(currentTimeSec))).padStart(
              2,
              "0",
            )}
          </Text>
        </View>

        <View className="mt-3 flex-row items-center justify-between">
          <Pressable
            onPress={onClear}
            className="flex-row items-center py-1"
          >
            <RotateCcw size={13} color={ArchiveColors.ochre} />
            <Text className="ml-1.5 font-sans-bold text-xs text-ochre">
              Re-record Voice Clip
            </Text>
          </Pressable>

          <UploadStatusPill
            isUploading={isUploading}
            uploaded={isUploaded}
            error={uploadError}
            onRetry={onRetryUpload}
          />
        </View>
      </View>
    );
  }

  return (
    <View className="mb-4 items-center rounded-3xl border border-stone-line bg-surface p-6">
      {/* Live Pulsing Aura & Record Button */}
      <View className="relative items-center justify-center">
        {isRecording && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              width: 84 + Math.round(currentMagnitude * 32),
              height: 84 + Math.round(currentMagnitude * 32),
              borderRadius: 999,
              backgroundColor: "rgba(197, 147, 75, 0.22)",
            }}
          />
        )}
        <Pressable
          onPress={isRecording ? handleStopRecording : handleStartRecording}
          className={`h-20 w-20 items-center justify-center rounded-full active:scale-95 ${
            isRecording ? "bg-terracotta" : "bg-espresso"
          }`}
        >
          {isRecording ? (
            <Square
              size={24}
              color={ArchiveColors.cream}
              fill={ArchiveColors.cream}
            />
          ) : (
            <Mic size={32} color={ArchiveColors.cream} />
          )}
        </Pressable>
      </View>

      <Text className="mt-3.5 font-serif text-lg text-ink">
        {isRecording ? "Recording voice note..." : "Record a Voice Note"}
      </Text>

      {/* Live Animated Rolling Waveform while Recording */}
      {isRecording ? (
        <View className="mt-3 w-full px-2">
          <View className="h-10 w-full flex-row items-center justify-between rounded-2xl bg-canvas px-3 border border-stone-line">
            {rollingLiveBars.map((val, idx) => (
              <View
                key={idx}
                style={{
                  height: Math.max(5, Math.round(val * 28)),
                  width: 3.2,
                  borderRadius: 999,
                  backgroundColor:
                    idx >= rollingLiveBars.length - 4
                      ? ArchiveColors.terracotta
                      : ArchiveColors.ochre,
                }}
              />
            ))}
          </View>
        </View>
      ) : null}

      <Text className="mt-2 font-mono text-xs text-ink-muted">
        {isRecording
          ? `${Math.floor(recordingSeconds / 60)}:${String(recordingSeconds % 60).padStart(2, "0")} / ${Math.floor(audioMaxDurationSeconds / 60)}:00 · Tap square to stop`
          : "Tap to record uncompressed voice heirloom"}
      </Text>
    </View>
  );
}

const MAX_BATCH_PHOTOS = 20;

function formatDateTitle(date: Date): string {
  const months = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const m = months[date.getMonth()];
  const d = date.getDate();
  const y = date.getFullYear();
  const nth = (n: number) => {
    if (n > 3 && n < 21) return "th";
    switch (n % 10) {
      case 1:
        return "st";
      case 2:
        return "nd";
      case 3:
        return "rd";
      default:
        return "th";
    }
  };
  return `${m} ${d}${nth(d)}, ${y}`;
}

export default function CaptureScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dispatch = useDispatch();
  const params = useLocalSearchParams<{ memoryId?: string }>();
  const child = useSelector((state: RootState) => state.globalAuth.activeChild);
  const isOnline = useSelector(
    (state: RootState) => state.offlineOutbox.isOnline
  );
  const isViewer =
    child?.userAccessRole === "viewer" || child?.isReadOnly === true;
  const { data: memoriesData, isLoading: isLoadingNodes } = useGetMemoriesQuery(
    { childId: child?._id || "", limit: 50 },
    { skip: !child?._id },
  );
  const nodes = memoriesData?.items || [];

  const [createMemory, { isLoading: isCreatingMemory }] =
    useCreateMemoryMutation();
  const [createMoment, { isLoading: isCreatingMoment }] =
    useCreateMomentMutation();

  // Bottom Sheet & Memory Selection
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
  const [isCreatingNewInSheet, setIsCreatingNewInSheet] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [newMemoryTitle, setNewMemoryTitle] = useState("");
  const [newMemoryLocation, setNewMemoryLocation] = useState("");

  const today = useMemo(() => new Date(), []);
  const [newMemoryDate, setNewMemoryDate] = useState<CalendarDateValue>({
    year: today.getFullYear(),
    monthIndex: today.getMonth(),
    day: today.getDate(),
  });
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Active Memory & Moment State (defaults to "" = auto-create chapter by date)
  const [selectedMemoryId, setSelectedMemoryId] = useState<string>(
    params.memoryId || ""
  );
  const [pendingCustomChapter, setPendingCustomChapter] =
    useState<PendingOfflineChapter | null>(null);

  useEffect(() => {
    if (params.memoryId) {
      setSelectedMemoryId(params.memoryId);
      setPendingCustomChapter(null);
    }
  }, [params.memoryId]);
  const [momentKind, setMomentKind] = useState<MomentKind>("quote");
  const [verbatimQuote, setVerbatimQuote] = useState("");
  const [quoteContext, setQuoteContext] = useState("");
  const [textBody, setTextBody] = useState("");

  // Real Audio Recording state
  const [pickedAudioUri, setPickedAudioUri] = useState<string | null>(null);
  const [pickedAudioDuration, setPickedAudioDuration] = useState<
    number | undefined
  >(undefined);
  const [pickedAudioPeaks, setPickedAudioPeaks] = useState<
    number[] | undefined
  >(undefined);
  const [pickedAudioContext, setPickedAudioContext] = useState("");

  // Real Media Picker state
  interface SelectedPhotoItem {
    id: string;
    uri: string;
    width?: number;
    height?: number;
    fileSize?: number;
    mimeType?: string;
    fileName?: string;
    isUploading?: boolean;
    uploaded?: ConfirmR2UploadResponse | null;
    uploadError?: string | null;
  }
  const [pickedPhotos, setPickedPhotos] = useState<SelectedPhotoItem[]>([]);
  const [focusedPhotoIndex, setFocusedPhotoIndex] = useState(0);
  const [pickedImageUri, setPickedImageUri] = useState<string | null>(null);
  const [pickedImageWidth, setPickedImageWidth] = useState<number | undefined>(
    undefined,
  );
  const [pickedImageHeight, setPickedImageHeight] = useState<
    number | undefined
  >(undefined);
  const [pickedImageSize, setPickedImageSize] = useState<number | undefined>(
    undefined,
  );
  const [pickedImageCaption, setPickedImageCaption] = useState("");
  const [pickedVideoUri, setPickedVideoUri] = useState<string | null>(null);
  const [pickedVideoDuration, setPickedVideoDuration] = useState<
    number | undefined
  >(undefined);
  const [pickedVideoSize, setPickedVideoSize] = useState<number | undefined>(
    undefined,
  );
  const [pickedVideoCaption, setPickedVideoCaption] = useState("");

  // Media Uploading & Progress
  const [getR2PresignedUrl] = useGetR2PresignedUrlMutation();
  const [confirmR2Upload] = useConfirmR2UploadMutation();
  const [deleteMedia] = useDeleteMediaMutation();
  const { data: mediaConfig } = useGetMediaConfigQuery();
  const limits = mediaConfig?.limits || DEFAULT_MEDIA_LIMITS;
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");

  // Persistent Upload References for Zero Orphan Files
  const [uploadedAudio, setUploadedAudio] =
    useState<ConfirmR2UploadResponse | null>(null);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [audioUploadError, setAudioUploadError] = useState<string | null>(null);

  const [uploadedImage, setUploadedImage] =
    useState<ConfirmR2UploadResponse | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);

  const [uploadedVideo, setUploadedVideo] =
    useState<ConfirmR2UploadResponse | null>(null);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [videoUploadError, setVideoUploadError] = useState<string | null>(null);

  const uploadBatchPhoto = async (
    photoId: string,
    uri: string,
    sizeBytes?: number,
    mimeType?: string,
    fileName?: string,
  ) => {
    if (!isOnline) return;
    setPickedPhotos((prev) =>
      prev.map((p) =>
        p.id === photoId ? { ...p, isUploading: true, uploadError: null } : p,
      ),
    );
    try {
      const res = await uploadPhotoToR2({
        fileUri: uri,
        sizeBytes,
        mimeType,
        fileName,
        childId: child?._id,
        limits,
        getR2PresignedUrl: (req) => getR2PresignedUrl(req).unwrap(),
        confirmR2Upload: (req) => confirmR2Upload(req).unwrap(),
      });

      setPickedPhotos((prev) => {
        const stillPresent = prev.some((p) => p.id === photoId);
        if (!stillPresent) {
          // If removed while uploading, immediately purge from cloud storage
          if (res.fileKey) {
            deleteMedia({ fileKey: res.fileKey }).catch(() => {});
          }
          return prev;
        }
        return prev.map((p) =>
          p.id === photoId
            ? { ...p, isUploading: false, uploaded: res, uploadError: null }
            : p,
        );
      });
    } catch (err: any) {
      setPickedPhotos((prev) =>
        prev.map((p) =>
          p.id === photoId
            ? {
                ...p,
                isUploading: false,
                uploadError:
                  err?.data?.message ||
                  err?.message ||
                  "Failed to preserve photo",
              }
            : p,
        ),
      );
    }
  };

  const uploadAudioImmediately = async (uri: string, duration: number) => {
    if (uploadedAudio?.fileKey) {
      deleteMedia({ fileKey: uploadedAudio.fileKey }).catch(() => {});
    }
    setUploadedAudio(null);
    setAudioUploadError(null);
    if (!isOnline) {
      setIsUploadingAudio(false);
      return;
    }
    setIsUploadingAudio(true);
    try {
      const res = await uploadAudioToR2({
        fileUri: uri,
        durationSeconds: duration || 1,
        childId: child?._id,
        limits,
        getR2PresignedUrl: (req) => getR2PresignedUrl(req).unwrap(),
        confirmR2Upload: (req) => confirmR2Upload(req).unwrap(),
      });
      setUploadedAudio(res);
    } catch (err: any) {
      setAudioUploadError(
        err?.data?.message || err?.message || "Failed to preserve voice recording",
      );
    } finally {
      setIsUploadingAudio(false);
    }
  };

  const uploadImageImmediately = async (
    uri: string,
    sizeBytes?: number,
    mimeType?: string,
    fileName?: string,
  ) => {
    if (uploadedImage?.fileKey) {
      deleteMedia({ fileKey: uploadedImage.fileKey }).catch(() => {});
    }
    setUploadedImage(null);
    setImageUploadError(null);
    if (!isOnline) {
      setIsUploadingImage(false);
      return;
    }
    setIsUploadingImage(true);
    try {
      const res = await uploadPhotoToR2({
        fileUri: uri,
        sizeBytes,
        mimeType,
        fileName,
        childId: child?._id,
        limits,
        getR2PresignedUrl: (req) => getR2PresignedUrl(req).unwrap(),
        confirmR2Upload: (req) => confirmR2Upload(req).unwrap(),
      });
      setUploadedImage(res);
    } catch (err: any) {
      setImageUploadError(
        err?.data?.message || err?.message || "Failed to preserve photo",
      );
    } finally {
      setIsUploadingImage(false);
    }
  };

  const uploadVideoImmediately = async (
    uri: string,
    duration: number,
    sizeBytes?: number,
  ) => {
    if (uploadedVideo?.fileKey) {
      deleteMedia({ fileKey: uploadedVideo.fileKey }).catch(() => {});
    }
    setUploadedVideo(null);
    setVideoUploadError(null);
    if (!isOnline) {
      setIsUploadingVideo(false);
      return;
    }
    setIsUploadingVideo(true);
    try {
      const res = await uploadVideoToR2({
        fileUri: uri,
        durationSeconds: duration || 1,
        sizeBytes,
        childId: child?._id,
        limits,
        getR2PresignedUrl: (req) => getR2PresignedUrl(req).unwrap(),
        confirmR2Upload: (req) => confirmR2Upload(req).unwrap(),
      });
      setUploadedVideo(res);
    } catch (err: any) {
      setVideoUploadError(
        err?.data?.message || err?.message || "Failed to preserve video",
      );
    } finally {
      setIsUploadingVideo(false);
    }
  };

  const handleClearAudio = () => {
    triggerHaptic("light");
    if (uploadedAudio?.fileKey) {
      const keyToDelete = uploadedAudio.fileKey;
      deleteMedia({ fileKey: keyToDelete }).catch(() => {});
    }
    setPickedAudioUri(null);
    setPickedAudioDuration(undefined);
    setPickedAudioPeaks(undefined);
    setUploadedAudio(null);
    setIsUploadingAudio(false);
    setAudioUploadError(null);
  };

  const handleRemovePhoto = (index: number) => {
    triggerHaptic("light");
    const photoToRemove = pickedPhotos[index];
    if (photoToRemove?.uploaded?.fileKey) {
      deleteMedia({ fileKey: photoToRemove.uploaded.fileKey }).catch(() => {});
    }

    setPickedPhotos((prev) => {
      const next = prev.filter((_, i) => i !== index);
      if (next.length === 0) {
        setPickedImageUri(null);
        setPickedImageSize(undefined);
        setFocusedPhotoIndex(0);
      } else {
        const nextIndex = Math.min(focusedPhotoIndex, next.length - 1);
        setFocusedPhotoIndex(nextIndex);
        setPickedImageUri(next[nextIndex].uri);
        setPickedImageSize(next[nextIndex].fileSize);
      }
      return next;
    });
  };

  const handleClearImage = () => {
    triggerHaptic("light");
    for (const p of pickedPhotos) {
      if (p.uploaded?.fileKey) {
        deleteMedia({ fileKey: p.uploaded.fileKey }).catch(() => {});
      }
    }
    if (uploadedImage?.fileKey) {
      const keyToDelete = uploadedImage.fileKey;
      deleteMedia({ fileKey: keyToDelete }).catch(() => {});
    }
    setPickedPhotos([]);
    setFocusedPhotoIndex(0);
    setPickedImageUri(null);
    setPickedImageWidth(undefined);
    setPickedImageHeight(undefined);
    setPickedImageSize(undefined);
    setUploadedImage(null);
    setIsUploadingImage(false);
    setImageUploadError(null);
  };

  const handleClearVideo = () => {
    triggerHaptic("light");
    if (uploadedVideo?.fileKey) {
      const keyToDelete = uploadedVideo.fileKey;
      deleteMedia({ fileKey: keyToDelete }).catch(() => {});
    }
    setPickedVideoUri(null);
    setPickedVideoDuration(undefined);
    setPickedVideoSize(undefined);
    setUploadedVideo(null);
    setIsUploadingVideo(false);
    setVideoUploadError(null);
  };

  const pronouns = useMemo(
    () => getChildPronouns(child?.gender || "girl"),
    [child?.gender],
  );

  const childName = child?.firstName || "Keepsake";
  const relationshipType = child?.relationshipType || "child";

  const todayDateTitle = useMemo(() => formatDateTitle(new Date()), []);

  const existingTodayDateChapter = useMemo(
    () =>
      nodes.find(
        (n: MemoryNode) =>
          n.title.trim().toLowerCase() === todayDateTitle.trim().toLowerCase()
      ) ?? null,
    [nodes, todayDateTitle]
  );

  const selectedMemory = useMemo(
    () => nodes.find((n: MemoryNode) => n._id === selectedMemoryId) ?? null,
    [nodes, selectedMemoryId],
  );

  const filteredNodes = useMemo(() => {
    const baseList = existingTodayDateChapter
      ? nodes.filter((n: MemoryNode) => n._id !== existingTodayDateChapter._id)
      : nodes;
    if (!searchQuery.trim()) return baseList;
    return baseList.filter((n: MemoryNode) =>
      n.title.toLowerCase().includes(searchQuery.toLowerCase().trim()),
    );
  }, [nodes, searchQuery, existingTodayDateChapter]);

  const handlePickImageFromLibrary = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Photos Permission Needed",
          "Please grant photo library access in Settings to save moments to Shindara's archive.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: MAX_BATCH_PHOTOS,
        quality: 0.95,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const newItems: SelectedPhotoItem[] = [];
        for (const asset of result.assets) {
          if (asset.fileSize) {
            try {
              validatePhotoLimit(asset.fileSize, limits);
            } catch (err: any) {
              Alert.alert("Photo Exceeds Limit", err.message);
              continue;
            }
          }
          const id = `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
          newItems.push({
            id,
            uri: asset.uri,
            width: asset.width,
            height: asset.height,
            fileSize: asset.fileSize,
            mimeType: asset.mimeType,
            fileName: asset.fileName ?? undefined,
            isUploading: true,
            uploaded: null,
            uploadError: null,
          });
        }

        if (newItems.length > 0) {
          setPickedPhotos((prev) => [...prev, ...newItems].slice(0, MAX_BATCH_PHOTOS));
          setPickedImageUri(newItems[0].uri);
          setPickedImageWidth(newItems[0].width);
          setPickedImageHeight(newItems[0].height);
          setPickedImageSize(newItems[0].fileSize);
          setFocusedPhotoIndex(0);
          triggerHaptic("selection");

          // Start uploading all newly picked photos immediately in background
          for (const item of newItems) {
            uploadBatchPhoto(
              item.id,
              item.uri,
              item.fileSize,
              item.mimeType,
              item.fileName,
            );
          }
        }
      }
    } catch {
      Alert.alert("Unable to open photos", "Please try again.");
    }
  };

  const handleTakePhotoWithCamera = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Camera Permission Needed",
          "Please grant camera access in Settings to capture moments for Shindara.",
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        quality: 0.95,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        if (asset.fileSize) {
          try {
            validatePhotoLimit(asset.fileSize, limits);
          } catch (err: any) {
            Alert.alert("Photo Exceeds Limit", err.message);
            return;
          }
        }
        const id = `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
        const item: SelectedPhotoItem = {
          id,
          uri: asset.uri,
          width: asset.width,
          height: asset.height,
          fileSize: asset.fileSize,
          mimeType: asset.mimeType,
          fileName: asset.fileName ?? undefined,
          isUploading: true,
          uploaded: null,
          uploadError: null,
        };
        setPickedPhotos((prev) => [...prev, item].slice(0, MAX_BATCH_PHOTOS));
        setPickedImageUri(asset.uri);
        setPickedImageWidth(asset.width);
        setPickedImageHeight(asset.height);
        setPickedImageSize(asset.fileSize);
        triggerHaptic("selection");
        uploadBatchPhoto(
          item.id,
          item.uri,
          item.fileSize,
          item.mimeType,
          item.fileName,
        );
      }
    } catch {
      Alert.alert("Unable to open camera", "Please try again.");
    }
  };

  const handlePickVideoFromLibrary = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Photos Permission Needed",
          "Please grant photo library access in Settings to save videos to Shindara's archive.",
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["videos"],
        allowsEditing: true,
        quality: 1,
        videoMaxDuration: limits.videoMaxDurationSeconds,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const durationSec = asset.duration
          ? Math.round(asset.duration / 1000)
          : 0;
        const fileSize = asset.fileSize;

        try {
          validateVideoLimit(durationSec, fileSize, limits);
        } catch (err: any) {
          Alert.alert("Video Exceeds Limit", err.message);
          return;
        }

        setPickedVideoUri(asset.uri);
        setPickedVideoDuration(durationSec || undefined);
        setPickedVideoSize(fileSize);
        triggerHaptic("selection");
        uploadVideoImmediately(asset.uri, durationSec, fileSize);
      }
    } catch {
      Alert.alert("Unable to open videos", "Please try again.");
    }
  };

  const handleCreateMemoryFromSheet = async () => {
    if (!newMemoryTitle.trim() || !child?._id) return;
    triggerHaptic("medium");
    const occurredAt = new Date(
      Date.UTC(
        newMemoryDate.year,
        newMemoryDate.monthIndex,
        newMemoryDate.day,
        12,
        0,
        0,
      ),
    ).toISOString();

    try {
      const created = await createMemory({
        childId: child._id,
        title: newMemoryTitle.trim(),
        locationName: newMemoryLocation.trim() || undefined,
        occurredAt,
      }).unwrap();

      setSelectedMemoryId(created._id);
      setPendingCustomChapter(null);
      setNewMemoryTitle("");
      setNewMemoryLocation("");
      setShowDatePicker(false);
      setIsCreatingNewInSheet(false);
      setIsBottomSheetOpen(false);
    } catch {
      // Offline fallback: stage custom chapter locally so user can still capture into it offline
      const offlineChapter: PendingOfflineChapter = {
        tempId: `offline_chapter_${Date.now()}`,
        title: newMemoryTitle.trim(),
        locationName: newMemoryLocation.trim() || undefined,
        occurredAt,
      };
      setSelectedMemoryId("");
      setPendingCustomChapter(offlineChapter);
      setNewMemoryTitle("");
      setNewMemoryLocation("");
      setShowDatePicker(false);
      setIsCreatingNewInSheet(false);
      setIsBottomSheetOpen(false);
      triggerHaptic("success");
    }
  };

  const isMediaUploadingActive = useMemo(() => {
    if (momentKind === "audio") return isUploadingAudio;
    if (momentKind === "image") {
      return pickedPhotos.length > 0
        ? pickedPhotos.some((p) => p.isUploading)
        : isUploadingImage;
    }
    if (momentKind === "video") return isUploadingVideo;
    return false;
  }, [
    momentKind,
    isUploadingAudio,
    isUploadingImage,
    pickedPhotos,
    isUploadingVideo,
  ]);

  const isSaveDisabled = useMemo(() => {
    if (isMediaUploadingActive) return true;
    if (momentKind === "quote") return !verbatimQuote.trim();
    if (momentKind === "audio") return !pickedAudioUri;
    if (momentKind === "image") {
      if (pickedPhotos.length === 0 && !pickedImageUri) return true;
      if (pickedPhotos.length > 0) {
        return pickedPhotos.some((p) => p.isUploading);
      }
      return false;
    }
    if (momentKind === "video") return !pickedVideoUri;
    if (momentKind === "text") return !textBody.trim();
    return false;
  }, [
    isMediaUploadingActive,
    momentKind,
    verbatimQuote,
    pickedAudioUri,
    pickedPhotos,
    pickedImageUri,
    pickedVideoUri,
    textBody,
  ]);

  const resetCaptureForm = () => {
    setVerbatimQuote("");
    setQuoteContext("");
    setTextBody("");
    setPickedPhotos([]);
    setFocusedPhotoIndex(0);
    setPickedImageUri(null);
    setPickedImageWidth(undefined);
    setPickedImageHeight(undefined);
    setPickedImageSize(undefined);
    setPickedImageCaption("");
    setPickedVideoUri(null);
    setPickedVideoDuration(undefined);
    setPickedVideoSize(undefined);
    setPickedVideoCaption("");
    setPickedAudioUri(null);
    setPickedAudioDuration(undefined);
    setPickedAudioPeaks(undefined);
    setPickedAudioContext("");
    setUploadedAudio(null);
    setIsUploadingAudio(false);
    setAudioUploadError(null);
    setUploadedImage(null);
    setIsUploadingImage(false);
    setImageUploadError(null);
    setUploadedVideo(null);
    setIsUploadingVideo(false);
    setVideoUploadError(null);
  };

  const enqueueMomentOffline = async (
    resolvedMemoryId?: string,
    resolvedChapterTitle?: string
  ) => {
    if (!child?._id) return;
    const nowIso = new Date().toISOString();
    const fallbackDateTitle = formatDateTitle(new Date());
    const effectiveMemoryId =
      resolvedMemoryId ||
      (!pendingCustomChapter && existingTodayDateChapter
        ? existingTodayDateChapter._id
        : undefined);
    const pendingChapterPayload: PendingOfflineChapter | undefined =
      effectiveMemoryId
        ? undefined
        : pendingCustomChapter || {
            tempId: `offline_auto_${child._id}_${fallbackDateTitle.replace(/\s+/g, "_")}`,
            title: fallbackDateTitle,
            occurredAt: nowIso,
          };

    const finalChapterTitle =
      resolvedChapterTitle ||
      selectedMemory?.title ||
      (!pendingCustomChapter && existingTodayDateChapter?.title) ||
      pendingChapterPayload?.title ||
      fallbackDateTitle;

    const queuedItems: OfflineOutboxItem[] = [];

    if (momentKind === "image") {
      const photosList =
        pickedPhotos.length > 0
          ? pickedPhotos
          : pickedImageUri
          ? [
              {
                id: "single",
                uri: pickedImageUri,
                fileSize: pickedImageSize,
                width: pickedImageWidth,
                height: pickedImageHeight,
                mimeType: "image/jpeg",
                fileName: "photo.jpg",
              },
            ]
          : [];

      for (let i = 0; i < photosList.length; i++) {
        const p = photosList[i];
        const itemId = `outbox_${Date.now()}_${i}_${Math.random()
          .toString(36)
          .slice(2, 7)}`;
        const durableUri = await persistOfflineMediaFile(
          p.uri,
          itemId,
          "jpg"
        );
        queuedItems.push({
          id: itemId,
          childId: child._id,
          childName,
          memoryId: effectiveMemoryId || undefined,
          pendingChapter: pendingChapterPayload,
          chapterTitle: finalChapterTitle,
          kind: "image",
          caption: pickedImageCaption.trim() || undefined,
          localMediaUri: durableUri,
          mediaSizeBytes: p.fileSize,
          mediaMimeType: p.mimeType || "image/jpeg",
          mediaFileName: p.fileName || "photo.jpg",
          mediaWidth: p.width,
          mediaHeight: p.height,
          occurredAt: nowIso,
          createdAt: nowIso,
          status: "pending",
          stageLabel: "Waiting for network",
          retryCount: 0,
        });
      }
    } else if (momentKind === "audio") {
      const itemId = `outbox_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 7)}`;
      const durableUri = await persistOfflineMediaFile(
        pickedAudioUri,
        itemId,
        "m4a"
      );
      queuedItems.push({
        id: itemId,
        childId: child._id,
        childName,
        memoryId: effectiveMemoryId || undefined,
        pendingChapter: pendingChapterPayload,
        chapterTitle: finalChapterTitle,
        kind: "audio",
        caption: pickedAudioContext.trim() || undefined,
        quoteContext: pickedAudioContext.trim() || undefined,
        audioDurationSeconds: pickedAudioDuration || 1,
        waveformPeaks: pickedAudioPeaks,
        localMediaUri: durableUri,
        occurredAt: nowIso,
        createdAt: nowIso,
        status: "pending",
        stageLabel: "Waiting for network",
        retryCount: 0,
      });
    } else if (momentKind === "video") {
      const itemId = `outbox_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 7)}`;
      const durableUri = await persistOfflineMediaFile(
        pickedVideoUri,
        itemId,
        "mp4"
      );
      queuedItems.push({
        id: itemId,
        childId: child._id,
        childName,
        memoryId: effectiveMemoryId || undefined,
        pendingChapter: pendingChapterPayload,
        chapterTitle: finalChapterTitle,
        kind: "video",
        caption: pickedVideoCaption.trim() || undefined,
        audioDurationSeconds: pickedVideoDuration || 1,
        localMediaUri: durableUri,
        mediaSizeBytes: pickedVideoSize,
        occurredAt: nowIso,
        createdAt: nowIso,
        status: "pending",
        stageLabel: "Waiting for network",
        retryCount: 0,
      });
    } else {
      const itemId = `outbox_${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 7)}`;
      queuedItems.push({
        id: itemId,
        childId: child._id,
        childName,
        memoryId: effectiveMemoryId || undefined,
        pendingChapter: pendingChapterPayload,
        chapterTitle: finalChapterTitle,
        kind: momentKind,
        verbatimQuote:
          momentKind === "quote" ? verbatimQuote.trim() : undefined,
        quoteContext:
          momentKind === "quote"
            ? quoteContext.trim() || undefined
            : undefined,
        textBody: momentKind === "text" ? textBody.trim() : undefined,
        occurredAt: nowIso,
        createdAt: nowIso,
        status: "pending",
        stageLabel: "Waiting for network",
        retryCount: 0,
      });
    }

    dispatch(enqueueOutboxItems(queuedItems));
    triggerHaptic("success");
    resetCaptureForm();

    router.push({
      pathname: "/moment-success",
      params: {
        memoryId: effectiveMemoryId || pendingChapterPayload?.tempId || "",
        kind: momentKind,
        chapterTitle: finalChapterTitle,
        queuedOffline: "1",
      },
    });
  };

  const handleSaveMoment = async () => {
    if (
      isSaveDisabled ||
      isUploading ||
      isMediaUploadingActive ||
      isCreatingMoment
    )
      return;

    if (!child?._id) {
      Alert.alert(
        "Keepsake Required",
        "Please select a keepsake before preserving moments."
      );
      return;
    }

    let targetMemoryId =
      selectedMemoryId ||
      (!pendingCustomChapter && existingTodayDateChapter
        ? existingTodayDateChapter._id
        : "");
    let targetChapterTitle =
      selectedMemory?.title ||
      pendingCustomChapter?.title ||
      existingTodayDateChapter?.title;

    if (!isOnline) {
      await enqueueMomentOffline(targetMemoryId || undefined, targetChapterTitle);
      return;
    }

    setIsUploading(true);

    try {
      if (!targetMemoryId) {
        const chapterTitleToCreate =
          pendingCustomChapter?.title || formatDateTitle(new Date());
        const chapterLocationToCreate = pendingCustomChapter?.locationName;
        const chapterOccurredAt =
          pendingCustomChapter?.occurredAt || new Date().toISOString();

        setUploadStatus(`Creating chapter “${chapterTitleToCreate}”...`);
        const createdMemory = await createMemory({
          childId: child._id,
          title: chapterTitleToCreate,
          locationName: chapterLocationToCreate,
          occurredAt: chapterOccurredAt,
        }).unwrap();
        targetMemoryId = createdMemory._id;
        targetChapterTitle = createdMemory.title;
        setPendingCustomChapter(null);
      }

      let mediaResult: ConfirmR2UploadResponse | null = null;

      if (momentKind === "audio") {
        mediaResult = uploadedAudio;
        if (!mediaResult && pickedAudioUri) {
          setUploadStatus("Uploading recording...");
          mediaResult = await uploadAudioToR2({
            fileUri: pickedAudioUri,
            durationSeconds: pickedAudioDuration || 1,
            childId: child?._id,
            limits,
            getR2PresignedUrl: (req) => getR2PresignedUrl(req).unwrap(),
            confirmR2Upload: (req) => confirmR2Upload(req).unwrap(),
          });
          setUploadedAudio(mediaResult);
        }
      } else if (momentKind === "image") {
        const photosToUpload =
          pickedPhotos.length > 0
            ? pickedPhotos
            : pickedImageUri
            ? [
                {
                  id: "single",
                  uri: pickedImageUri,
                  fileSize: pickedImageSize,
                  width: pickedImageWidth,
                  height: pickedImageHeight,
                  mimeType: "image/jpeg",
                  fileName: "photo.jpg",
                  uploaded: uploadedImage,
                },
              ]
            : [];

        if (photosToUpload.length === 0) {
          Alert.alert("No Photo Selected", "Please select a photo to preserve.");
          return;
        }

        for (let i = 0; i < photosToUpload.length; i++) {
          const photo = photosToUpload[i];
          setUploadStatus(
            photosToUpload.length > 1
              ? `Preserving photo ${i + 1} of ${photosToUpload.length}...`
              : "Uploading photo...",
          );

          let currentResult =
            (photo as any).uploaded ||
            (photosToUpload.length === 1 && uploadedImage ? uploadedImage : null);

          if (!currentResult) {
            currentResult = await uploadPhotoToR2({
              fileUri: photo.uri,
              sizeBytes: photo.fileSize,
              mimeType: (photo as any).mimeType,
              fileName: (photo as any).fileName,
              childId: child?._id,
              limits,
              getR2PresignedUrl: (req) => getR2PresignedUrl(req).unwrap(),
              confirmR2Upload: (req) => confirmR2Upload(req).unwrap(),
            });
          }

          await createMoment({
            memoryId: targetMemoryId,
            kind: "image",
            caption: pickedImageCaption.trim() || undefined,
            mediaKey: currentResult.fileKey,
            mediaUrl: currentResult.publicUrl,
            mediaSizeBytes: currentResult.sizeBytes,
            mediaMimeType: currentResult.mimeType,
            mediaWidth: photo.width,
            mediaHeight: photo.height,
            occurredAt: new Date().toISOString(),
          }).unwrap();
        }

        triggerHaptic("success");
        const currentChapterTitle =
          targetChapterTitle || selectedMemory?.title || "Chapter";

        resetCaptureForm();

        router.push({
          pathname: "/moment-success",
          params: {
            memoryId: targetMemoryId,
            kind: "image",
            chapterTitle: currentChapterTitle,
          },
        });
        return;
      } else if (momentKind === "video") {
        mediaResult = uploadedVideo;
        if (!mediaResult && pickedVideoUri) {
          setUploadStatus("Uploading video...");
          mediaResult = await uploadVideoToR2({
            fileUri: pickedVideoUri,
            durationSeconds: pickedVideoDuration || 1,
            sizeBytes: pickedVideoSize,
            childId: child?._id,
            limits,
            getR2PresignedUrl: (req) => getR2PresignedUrl(req).unwrap(),
            confirmR2Upload: (req) => confirmR2Upload(req).unwrap(),
          });
          setUploadedVideo(mediaResult);
        }
      }

      await createMoment({
        memoryId: targetMemoryId,
        kind: momentKind,
        caption:
          momentKind === "video"
            ? pickedVideoCaption.trim() || undefined
            : momentKind === "audio"
            ? pickedAudioContext.trim() || undefined
            : undefined,
        verbatimQuote:
          momentKind === "quote"
            ? verbatimQuote.trim()
            : undefined,
        quoteContext:
          momentKind === "quote"
            ? quoteContext.trim() || undefined
            : momentKind === "audio"
            ? pickedAudioContext.trim() || undefined
            : undefined,
        textBody: momentKind === "text" ? textBody.trim() : undefined,
        audioDurationSeconds:
          momentKind === "audio" ? pickedAudioDuration || 1 : undefined,
        waveformPeaks:
          momentKind === "audio" && pickedAudioPeaks && pickedAudioPeaks.length > 0
            ? pickedAudioPeaks
            : undefined,
        mediaKey: mediaResult?.fileKey,
        mediaUrl: mediaResult?.publicUrl,
        mediaSizeBytes: mediaResult?.sizeBytes,
        mediaMimeType: mediaResult?.mimeType,
        mediaWidth: undefined,
        mediaHeight: undefined,
        occurredAt: new Date().toISOString(),
      }).unwrap();

      triggerHaptic("success");
      const currentChapterTitle =
        targetChapterTitle || selectedMemory?.title || "Chapter";

      resetCaptureForm();

      router.push({
        pathname: "/moment-success",
        params: {
          memoryId: targetMemoryId,
          kind: momentKind,
          chapterTitle: currentChapterTitle,
        },
      });
    } catch {
      // Seamlessly queue into Offline Outbox whenever network or upload fails
      await enqueueMomentOffline(targetMemoryId, targetChapterTitle);
    } finally {
      setIsUploading(false);
      setUploadStatus("");
    }
  };

  if (isViewer) {
    return (
      <View
        style={{
          paddingTop: insets.top + 40,
          paddingBottom: insets.bottom + 100,
        }}
        className="flex-1 bg-canvas items-center justify-center px-6"
      >
        <View className="h-16 w-16 items-center justify-center rounded-2xl bg-ochre-soft border border-stone-line mb-4">
          <Shield size={30} color={ArchiveColors.ochre} />
        </View>
        <Text className="font-serif text-2xl font-semibold text-ink text-center">
          Family Viewer Mode
        </Text>
        <Text className="mt-2.5 font-sans text-sm text-ink-secondary text-center leading-relaxed max-w-[280px]">
          You have read-only access to {childName}’s archive. You can explore memories, listen to voice notes, and read childhood quotes from the Home timeline.
        </Text>
        <View className="mt-6 w-full max-w-[220px]">
          <AppButton
            label="Explore Timeline"
            variant="primary"
            size="md"
            onPress={() => router.replace("/(tabs)/home")}
          />
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ paddingTop: insets.top + 10 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      className="flex-1 bg-canvas"
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: 22,
          paddingBottom: insets.bottom + 120,
        }}
      >
        <Animated.View entering={FadeIn.duration(300)}>
          {/* Dedicated Memory Selector Card */}
          <Pressable
            onPress={() => {
              triggerHaptic("selection");
              setIsBottomSheetOpen(true);
            }}
            className="mb-5 flex-row items-center justify-between rounded-3xl border border-stone-line bg-surface p-4 active:bg-sand/30"
          >
            <View className="flex-1 pr-2">
              <Text className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                SAVING TO CHAPTER:
              </Text>
              <Text className="mt-0.5 font-serif text-lg text-ink font-semibold">
                {selectedMemory
                  ? selectedMemory.title
                  : pendingCustomChapter
                  ? `${pendingCustomChapter.title}`
                  : todayDateTitle}
              </Text>
              <Text className="mt-0.5 font-sans text-xs text-ochre">
                {selectedMemory
                  ? `${selectedMemory.moments?.length || 0} ${
                      (selectedMemory.moments?.length || 0) === 1
                        ? "moment"
                        : "moments"
                    }`
                  : pendingCustomChapter
                  ? "Offline chapter"
                  : existingTodayDateChapter
                  ? `Today’s chapter · ${
                      existingTodayDateChapter.moments?.length || 0
                    } ${
                      (existingTodayDateChapter.moments?.length || 0) === 1
                        ? "moment"
                        : "moments"
                    }`
                  : "Today’s chapter · Auto-created"}
              </Text>
            </View>
            <View className="rounded-full bg-sand px-3 py-1.5 flex-row items-center">
              <Text className="font-sans-bold text-xs text-ochre mr-1">
                Change
              </Text>
              <ChevronRight size={14} color={ArchiveColors.ochre} />
            </View>
          </Pressable>

          {/* Moment Type Selector Pills */}
          <Text className="mb-3 font-sans-semibold text-[11px] uppercase tracking-[1.5px] text-ink-muted">
            CHOOSE MOMENT TYPE
          </Text>
          <View className="mb-5 flex-row flex-wrap justify-between">
            {[
              { id: "quote" as const, label: "Quote", icon: Quote },
              {
                id: "audio" as const,
                label: "Voice Note",
                icon: Mic,
              },
              { id: "image" as const, label: "Photo", icon: Camera },
              { id: "video" as const, label: "Video", icon: Film },
              { id: "text" as const, label: "Story Text", icon: FileText },
            ].map((item) => {
              const Icon = item.icon;
              const isSelected = momentKind === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    triggerHaptic("selection");
                    setMomentKind(item.id);
                  }}
                  className={`mb-2 w-[18.5%] items-center justify-center rounded-2xl py-3 border ${
                    isSelected
                      ? "bg-ochre-soft border-ochre"
                      : "bg-surface border-stone-line"
                  }`}
                >
                  <Icon
                    size={18}
                    color={
                      isSelected ? ArchiveColors.ochre : ArchiveColors.inkMuted
                    }
                  />
                  <Text
                    className={`mt-1 font-sans text-[10px] ${
                      isSelected ? "font-bold text-ochre" : "text-ink-secondary"
                    }`}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* =============================================================== */}
          {/* Dynamic Moment Form Inputs                                      */}
          {/* =============================================================== */}

          {/* 1. Quote */}
          {momentKind === "quote" ? (
            <View className="mb-5">
              <AppInput
                label={
                  relationshipType === "self"
                    ? "PERSONAL QUOTE OR REFLECTION"
                    : relationshipType === "partner" || relationshipType === "friend"
                    ? "MEMORABLE QUOTE OR WORDS"
                    : `WHAT DID ${childName.toUpperCase()} SAY?`
                }
                inputStyle="editorial"
                value={verbatimQuote}
                onChangeText={setVerbatimQuote}
                placeholder={
                  relationshipType === "partner"
                    ? "e.g., Meet me under the streetlights at 8"
                    : relationshipType === "friend"
                    ? "e.g., We are definitely getting lost"
                    : relationshipType === "self"
                    ? "e.g., Peace begins when expectation ends"
                    : "e.g., Pink cold clouds!"
                }
                autoFocus
                containerClassName="mb-4"
              />
              <AppInput
                label="CONTEXT (OPTIONAL)"
                value={quoteContext}
                onChangeText={setQuoteContext}
                placeholder={
                  relationshipType === "partner"
                    ? "e.g., Laughing in the rain after dinner"
                    : relationshipType === "friend"
                    ? "e.g., Road trip along the coast"
                    : relationshipType === "self"
                    ? "e.g., Morning walk by the water"
                    : "e.g., Holding her strawberry ice cream on the bench"
                }
              />
            </View>
          ) : null}

          {/* 2. Audio Recording */}
          {momentKind === "audio" ? (
            <View className="mb-5">
              <RealAudioVoiceCard
                childName={childName}
                possessivePronoun={pronouns.possessiveCapitalized}
                audioMaxDurationSeconds={limits.audioMaxDurationSeconds}
                onAudioRecorded={(uri, duration, peaks) => {
                  setPickedAudioUri(uri);
                  setPickedAudioDuration(duration);
                  setPickedAudioPeaks(peaks);
                  uploadAudioImmediately(uri, duration);
                }}
                onClear={handleClearAudio}
                recordedUri={pickedAudioUri}
                recordedDuration={pickedAudioDuration}
                waveformPeaks={pickedAudioPeaks}
                isUploading={isUploadingAudio}
                isUploaded={!!uploadedAudio}
                uploadError={audioUploadError}
                onRetryUpload={() =>
                  pickedAudioUri &&
                  uploadAudioImmediately(
                    pickedAudioUri,
                    pickedAudioDuration || 1,
                  )
                }
              />

              {/* Optional Voice Note Context */}
              <AppInput
                label="VOICE NOTE CONTEXT (OPTIONAL)"
                value={pickedAudioContext}
                onChangeText={setPickedAudioContext}
                placeholder={
                  relationshipType === "self"
                    ? "What inspired this voice note?"
                    : `What is this voice note about?`
                }
              />
            </View>
          ) : null}

          {/* 3. Photo */}
          {momentKind === "image" ? (
            <View className="mb-5">
              {pickedPhotos.length > 0 || pickedImageUri ? (
                <View className="mb-4 overflow-hidden rounded-3xl border border-stone-line bg-surface p-3">
                  <View className="relative h-64 w-full overflow-hidden rounded-2xl bg-sand">
                    <Image
                      source={{
                        uri:
                          pickedPhotos[focusedPhotoIndex]?.uri ||
                          pickedImageUri ||
                          "",
                      }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                    />

                    {pickedPhotos.length > 1 ? (
                      <View className="absolute top-3 left-3 rounded-full bg-espresso/80 px-3 py-1">
                        <Text className="font-sans-bold text-[11px] text-cream">
                          {focusedPhotoIndex + 1} of {pickedPhotos.length}
                        </Text>
                      </View>
                    ) : null}

                    <Pressable
                      onPress={
                        pickedPhotos.length > 1
                          ? () => handleRemovePhoto(focusedPhotoIndex)
                          : handleClearImage
                      }
                      className="absolute top-3 right-3 h-8 w-8 items-center justify-center rounded-full bg-espresso/70 active:scale-95"
                    >
                      <X size={16} color={ArchiveColors.cream} />
                    </Pressable>
                  </View>

                  {/* Thumbnail Strip when multiple photos */}
                  {pickedPhotos.length > 1 ? (
                    <View className="mt-3">
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 8, paddingHorizontal: 2 }}
                      >
                        {pickedPhotos.map((photo, index) => {
                          const isFocused = index === focusedPhotoIndex;
                          return (
                            <Pressable
                              key={photo.id || `${photo.uri}-${index}`}
                              onPress={() => {
                                triggerHaptic("selection");
                                setFocusedPhotoIndex(index);
                                setPickedImageUri(photo.uri);
                              }}
                              className="relative"
                            >
                              <View
                                style={{
                                  width: 60,
                                  height: 60,
                                  borderRadius: 14,
                                  overflow: "hidden",
                                  borderWidth: isFocused ? 2.5 : 1,
                                  borderColor: isFocused
                                    ? ArchiveColors.ochre
                                    : ArchiveColors.stoneLine,
                                }}
                              >
                                <Image
                                  source={{ uri: photo.uri }}
                                  style={StyleSheet.absoluteFill}
                                  contentFit="cover"
                                />

                                {/* Individual Photo Upload Overlay */}
                                {photo.isUploading ? (
                                  <View className="absolute inset-0 items-center justify-center bg-espresso/50">
                                    <ActivityIndicator size="small" color={ArchiveColors.cream} />
                                  </View>
                                ) : photo.uploadError ? (
                                  <Pressable
                                    onPress={() =>
                                      uploadBatchPhoto(photo.id, photo.uri, photo.fileSize)
                                    }
                                    className="absolute inset-0 items-center justify-center bg-terracotta/60"
                                  >
                                    <RotateCcw size={14} color="#FAF7F2" />
                                  </Pressable>
                                ) : photo.uploaded ? (
                                  <View className="absolute bottom-1 right-1 h-4 w-4 items-center justify-center rounded-full bg-sage/90">
                                    <Check size={9} color="#FAF7F2" strokeWidth={3} />
                                  </View>
                                ) : null}
                              </View>
                              <Pressable
                                onPress={() => handleRemovePhoto(index)}
                                className="absolute -top-1 -right-1 h-5 w-5 items-center justify-center rounded-full bg-espresso active:scale-95 z-10"
                              >
                                <X size={11} color={ArchiveColors.cream} />
                              </Pressable>
                            </Pressable>
                          );
                        })}

                        {pickedPhotos.length < MAX_BATCH_PHOTOS ? (
                          <Pressable
                            onPress={handlePickImageFromLibrary}
                            className="h-[60px] w-[60px] items-center justify-center rounded-2xl border border-dashed border-ochre/60 bg-ochre-soft/50"
                          >
                            <Plus size={18} color={ArchiveColors.ochre} />
                            <Text className="text-[9px] font-sans-bold text-ochre mt-0.5">
                              Add
                            </Text>
                          </Pressable>
                        ) : null}
                      </ScrollView>
                    </View>
                  ) : null}

                  <View className="mt-3 flex-row items-center justify-between px-1">
                    <View className="flex-row items-center">
                      <Pressable
                        onPress={handlePickImageFromLibrary}
                        className="flex-row items-center py-1 mr-3"
                      >
                        <ImageIcon size={14} color={ArchiveColors.ochre} />
                        <Text className="ml-1.5 font-sans-bold text-xs text-ochre">
                          {pickedPhotos.length > 1 ? "Add More" : "Change"}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={handleTakePhotoWithCamera}
                        className="flex-row items-center py-1"
                      >
                        <Camera size={14} color={ArchiveColors.ochre} />
                        <Text className="ml-1.5 font-sans-bold text-xs text-ochre">
                          Take Photo
                        </Text>
                      </Pressable>
                    </View>

                    {pickedPhotos.length > 1 ? (
                      <View className="flex-row items-center">
                        {pickedPhotos.some((p) => p.isUploading) ? (
                          <View className="flex-row items-center">
                            <ActivityIndicator
                              size="small"
                              color={ArchiveColors.ochre}
                              style={{ marginRight: 5 }}
                            />
                            <Text className="font-sans-bold text-[11px] text-ink-muted">
                              {pickedPhotos.filter((p) => !!p.uploaded).length}/
                              {pickedPhotos.length} preserved
                            </Text>
                          </View>
                        ) : pickedPhotos.some((p) => p.uploadError) ? (
                          <Pressable
                            onPress={() => {
                              for (const p of pickedPhotos) {
                                if (p.uploadError) {
                                  uploadBatchPhoto(p.id, p.uri, p.fileSize);
                                }
                              }
                            }}
                            className="flex-row items-center py-0.5 px-1"
                          >
                            <RotateCcw size={12} color={ArchiveColors.terracotta} />
                            <Text className="ml-1 font-sans text-xs text-terracotta">
                              Retry failed
                            </Text>
                          </Pressable>
                        ) : (
                          <View className="flex-row items-center">
                            <Check size={13} color={ArchiveColors.sage} />
                            <Text className="ml-1 font-sans text-xs text-sage">
                              All {pickedPhotos.length} preserved
                            </Text>
                          </View>
                        )}
                      </View>
                    ) : (
                      <UploadStatusPill
                        isUploading={
                          pickedPhotos.length === 1 && pickedPhotos[0]?.isUploading
                            ? true
                            : isUploadingImage
                        }
                        uploaded={
                          pickedPhotos.length === 1 && pickedPhotos[0]?.uploaded
                            ? true
                            : !!uploadedImage
                        }
                        error={
                          pickedPhotos.length === 1 && pickedPhotos[0]?.uploadError
                            ? pickedPhotos[0].uploadError
                            : imageUploadError
                        }
                        onRetry={() => {
                          if (pickedPhotos.length === 1 && pickedPhotos[0]) {
                            uploadBatchPhoto(
                              pickedPhotos[0].id,
                              pickedPhotos[0].uri,
                              pickedPhotos[0].fileSize,
                            );
                          } else if (pickedImageUri) {
                            uploadImageImmediately(
                              pickedImageUri,
                              pickedImageSize,
                            );
                          }
                        }}
                      />
                    )}
                  </View>
                </View>
              ) : (
                <View className="mb-4 rounded-3xl border border-dashed border-stone-line bg-surface p-6">
                  <View className="items-center mb-4">
                    <View className="h-14 w-14 items-center justify-center rounded-2xl bg-ochre-soft">
                      <Camera size={26} color={ArchiveColors.ochre} />
                    </View>
                    <Text className="mt-3 font-serif text-lg text-ink">
                      Add Photos
                    </Text>
                    <Text className="mt-1 font-sans text-xs text-ink-muted">
                      Select up to {MAX_BATCH_PHOTOS} photos from your library
                    </Text>
                  </View>

                  <View className="flex-row">
                    <Pressable
                      onPress={handlePickImageFromLibrary}
                      className="flex-1 mr-2 flex-row items-center justify-center rounded-2xl bg-sand py-3.5 px-3 active:opacity-80"
                    >
                      <ImageIcon size={16} color={ArchiveColors.ink} />
                      <Text className="ml-2 font-sans-bold text-xs text-ink">
                        Photo Library
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={handleTakePhotoWithCamera}
                      className="flex-1 flex-row items-center justify-center rounded-2xl bg-sand py-3.5 px-3 active:opacity-80"
                    >
                      <Camera size={16} color={ArchiveColors.ink} />
                      <Text className="ml-2 font-sans-bold text-xs text-ink">
                        Take Photo
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}

              <AppInput
                label="PHOTO CAPTION (OPTIONAL)"
                value={pickedImageCaption}
                onChangeText={setPickedImageCaption}
                placeholder="What was happening in this photo?"
              />
            </View>
          ) : null}

          {/* 4. Video */}
          {momentKind === "video" ? (
            <View className="mb-5">
              {pickedVideoUri ? (
                <HeirloomVideoPreview
                  uri={pickedVideoUri}
                  onClear={handleClearVideo}
                  onChange={handlePickVideoFromLibrary}
                  isUploading={isUploadingVideo}
                  isUploaded={!!uploadedVideo}
                  uploadError={videoUploadError}
                  onRetryUpload={() =>
                    pickedVideoUri &&
                    uploadVideoImmediately(
                      pickedVideoUri,
                      pickedVideoDuration || 1,
                      pickedVideoSize,
                    )
                  }
                />
              ) : (
                <View className="mb-4 rounded-3xl border border-dashed border-stone-line bg-surface p-6 items-center">
                  <View className="h-14 w-14 items-center justify-center rounded-2xl bg-sand mb-3">
                    <Film size={26} color={ArchiveColors.ink} />
                  </View>
                  <Text className="font-serif text-lg mb-4 text-ink">
                    Add a Video Clip
                  </Text>

                  <Pressable
                    onPress={handlePickVideoFromLibrary}
                    className="w-full flex-row items-center justify-center rounded-2xl bg-sand py-3.5 px-4 active:opacity-80"
                  >
                    <Film size={16} color={ArchiveColors.ink} />
                    <Text className="ml-2 font-sans-bold text-xs text-ink">
                      Select Video from Library
                    </Text>
                  </Pressable>
                </View>
              )}

              <AppInput
                label="VIDEO CAPTION (OPTIONAL)"
                value={pickedVideoCaption}
                onChangeText={setPickedVideoCaption}
                placeholder="What was happening in this video?"
              />
            </View>
          ) : null}

          {/* 5. Story Text */}
          {momentKind === "text" ? (
            <View className="mb-5">
              <AppInput
                label="MOMENT STORY / NOTE"
                value={textBody}
                onChangeText={setTextBody}
                placeholder="Write the story of what happened..."
                multiline
                numberOfLines={4}
                style={{ minHeight: 90, textAlignVertical: "top" }}
                autoFocus
              />
            </View>
          ) : null}

          {/* Action Buttons */}
          <AppButton
            label="Save Moment to Chapter"
            shiny
            loading={isUploading || isMediaUploadingActive || isCreatingMoment}
            disabled={
              isSaveDisabled ||
              isUploading ||
              isMediaUploadingActive ||
              isCreatingMoment
            }
            haptic="success"
            onPress={handleSaveMoment}
            className="mb-3"
          />

          <AppButton
            label="Cancel"
            variant="secondary"
            onPress={() => {
              triggerHaptic("light");
              router.replace("/(tabs)/home");
            }}
          />
        </Animated.View>
      </ScrollView>

      {/* =============================================================== */}
      {/* NATIVE APPLE BOTTOM SHEET MODAL (MEMORY PICKER / CREATOR)       */}
      {/* =============================================================== */}
      <Modal
        visible={isBottomSheetOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => {
          setIsCreatingNewInSheet(false);
          setIsBottomSheetOpen(false);
        }}
      >
        <View
          style={{
            paddingTop:
              Platform.OS === "android"
                ? Math.max(insets.top, RNStatusBar.currentHeight ?? 0, 44) + 12
                : 20,
          }}
          className="flex-1 bg-canvas px-6"
        >
          {/* Header */}
          <View className="mb-4 flex-row items-center justify-between">
            {isCreatingNewInSheet ? (
              <Pressable
                onPress={() => {
                  triggerHaptic("light");
                  setIsCreatingNewInSheet(false);
                }}
                className="flex-row items-center"
              >
                <ArrowLeft size={18} color={ArchiveColors.ink} />
                <Text className="ml-2 font-serif text-xl text-ink">
                  New Chapter
                </Text>
              </Pressable>
            ) : (
              <Text className="font-serif text-2xl text-ink">
                Select Chapter
              </Text>
            )}

            <Pressable
              onPress={() => {
                triggerHaptic("light");
                setIsCreatingNewInSheet(false);
                setIsBottomSheetOpen(false);
              }}
              className="h-8 w-8 items-center justify-center rounded-full bg-sand"
            >
              <X size={16} color={ArchiveColors.ink} />
            </Pressable>
          </View>

          {isCreatingNewInSheet ? (
            /* Inline New Memory Creator */
            <ScrollView
              showsVerticalScrollIndicator={false}
              className="flex-1 pt-2"
            >
              <Text className="mb-5 font-sans text-xs text-ink-secondary leading-[18px]">
                Name this chapter or outing (e.g., Saturday at the Park,
                Grandma’s Visit). Your current moment will be saved into it.
              </Text>

              <AppInput
                label="CHAPTER NAME"
                inputStyle="editorial"
                value={newMemoryTitle}
                onChangeText={setNewMemoryTitle}
                placeholder="e.g., Saturday Trip to the Courtyard"
                autoFocus
                containerClassName="mb-4"
              />

              <AppInput
                label="LOCATION (OPTIONAL)"
                value={newMemoryLocation}
                onChangeText={setNewMemoryLocation}
                placeholder="e.g., Courtyard, Home, Granny’s House"
                containerClassName="mb-4"
              />

              {/* Date Occurred Picker */}
              <View className="mb-6">
                <Text className="mb-2 font-mono text-[10px] tracking-wider text-ink-muted uppercase">
                  DATE OCCURRED
                </Text>
                <Pressable
                  onPress={() => {
                    triggerHaptic("selection");
                    setShowDatePicker((prev) => !prev);
                  }}
                  className="flex-row items-center justify-between rounded-2xl border border-stone-line bg-surface p-3.5"
                >
                  <View className="flex-row items-center">
                    <Calendar size={16} color={ArchiveColors.ochre} />
                    <Text className="ml-2.5 font-sans-medium text-sm text-ink">
                      {new Date(
                        Date.UTC(
                          newMemoryDate.year,
                          newMemoryDate.monthIndex,
                          newMemoryDate.day,
                        ),
                      ).toLocaleDateString(undefined, {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </Text>
                  </View>
                  <Text className="font-sans text-xs text-ochre">
                    {showDatePicker ? "Done" : "Change Date"}
                  </Text>
                </Pressable>

                {showDatePicker && (
                  <View className="mt-2.5 overflow-hidden rounded-2xl border border-stone-line bg-surface p-2">
                    <DateCalendarPicker
                      value={newMemoryDate}
                      onChange={(val) => {
                        setNewMemoryDate(val);
                      }}
                      showAgeBanner={false}
                      years={Array.from(
                        { length: 15 },
                        (_, i) => new Date().getFullYear() - 10 + i,
                      )}
                    />
                  </View>
                )}
              </View>

              <AppButton
                label="Create Chapter & Select"
                shiny
                loading={isCreatingMemory}
                disabled={!newMemoryTitle.trim() || isCreatingMemory}
                onPress={handleCreateMemoryFromSheet}
                className="mb-3"
              />

              <AppButton
                label="Back to Chapters List"
                variant="secondary"
                onPress={() => setIsCreatingNewInSheet(false)}
              />
            </ScrollView>
          ) : (
            /* Search & Select List */
            <>
              <View className="mb-4 flex-row items-center rounded-2xl bg-surface px-3.5 py-2.5 border border-stone-line">
                <Search size={16} color={ArchiveColors.inkMuted} />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search chapters..."
                  placeholderTextColor={ArchiveColors.inkMuted}
                  className="ml-2 flex-1 font-sans text-sm text-ink"
                />
              </View>

              <ScrollView
                showsVerticalScrollIndicator={false}
                className="flex-1"
              >
                {/* Auto-create or reuse chapter by date option */}
                <Pressable
                  onPress={() => {
                    triggerHaptic("selection");
                    setSelectedMemoryId("");
                    setPendingCustomChapter(null);
                    setIsBottomSheetOpen(false);
                  }}
                  className={`mb-2.5 flex-row items-center justify-between rounded-2xl border p-4 ${
                    !selectedMemoryId ||
                    selectedMemoryId === existingTodayDateChapter?._id
                      ? "border-ochre bg-ochre-soft"
                      : "border-stone-line bg-surface"
                  }`}
                >
                  <View className="flex-1 pr-3">
                    <View className="flex-row items-center">
                      <Calendar size={15} color={ArchiveColors.ochre} />
                      <Text className="ml-2 font-serif text-base font-semibold text-ink">
                        {todayDateTitle}
                      </Text>
                    </View>
                    <Text className="mt-0.5 font-sans text-xs text-ochre">
                      {existingTodayDateChapter
                        ? `Today’s chapter · ${
                            existingTodayDateChapter.moments?.length || 0
                          } ${
                            (existingTodayDateChapter.moments?.length || 0) ===
                            1
                              ? "moment"
                              : "moments"
                          }`
                        : "Today’s chapter · Auto-created"}
                    </Text>
                  </View>
                  <View
                    className={`h-6 w-6 items-center justify-center rounded-full border ${
                      !selectedMemoryId ||
                      selectedMemoryId === existingTodayDateChapter?._id
                        ? "border-ochre bg-ochre"
                        : "border-stone-line bg-canvas"
                    }`}
                  >
                    {!selectedMemoryId ||
                    selectedMemoryId === existingTodayDateChapter?._id ? (
                      <Check
                        size={13}
                        color={ArchiveColors.cream}
                        strokeWidth={3}
                      />
                    ) : null}
                  </View>
                </Pressable>

                {isLoadingNodes && nodes.length === 0 ? (
                  <View className="pt-1">
                    <ChapterItemSkeleton />
                    <ChapterItemSkeleton />
                    <ChapterItemSkeleton />
                  </View>
                ) : (
                  filteredNodes.map((n: MemoryNode) => {
                    const isSelected = n._id === selectedMemoryId;
                    return (
                      <Pressable
                        key={n._id}
                        onPress={() => {
                          triggerHaptic("selection");
                          setSelectedMemoryId(n._id);
                          setPendingCustomChapter(null);
                          setIsBottomSheetOpen(false);
                        }}
                        className={`mb-2.5 flex-row items-center justify-between rounded-2xl border p-4 ${
                          isSelected
                            ? "border-ochre bg-ochre-soft"
                            : "border-stone-line bg-surface"
                        }`}
                      >
                        <View className="flex-1 pr-3">
                          <Text className="font-serif text-base text-ink">
                            {n.title}
                          </Text>
                          <Text className="mt-0.5 font-sans text-xs text-ink-secondary">
                            {n.moments?.length || 0}{" "}
                            {(n.moments?.length || 0) === 1
                              ? "moment"
                              : "moments"}{" "}
                            · {n.displayDate}
                          </Text>
                        </View>
                        <View
                          className={`h-6 w-6 items-center justify-center rounded-full border ${
                            isSelected
                              ? "border-ochre bg-ochre"
                              : "border-stone-line"
                          }`}
                        >
                          {isSelected ? (
                            <Check
                              size={13}
                              color={ArchiveColors.cream}
                              strokeWidth={3}
                            />
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })
                )}

                {/* Quick Action: Create New Memory */}
                <Pressable
                  onPress={() => {
                    triggerHaptic("medium");
                    setIsCreatingNewInSheet(true);
                  }}
                  className="mt-2 mb-8 flex-row items-center justify-center rounded-2xl bg-surface border border-dashed border-ochre p-4 active:opacity-80"
                >
                  <Plus size={16} color={ArchiveColors.ochre} />
                  <Text className="ml-2 font-sans-bold text-sm text-ochre">
                    + Create Brand New Chapter
                  </Text>
                </Pressable>
              </ScrollView>
            </>
          )}
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}
