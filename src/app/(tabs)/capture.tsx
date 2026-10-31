import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
} from "expo-audio";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useVideoPlayer, VideoView } from "expo-video";
import {
  ArrowLeft,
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
  Square,
  X,
} from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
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
  triggerHaptic,
} from "../../components/ui";
import { ArchiveColors } from "../../constants/theme";
import {
  addMomentToMemory,
  createNewMemory,
  useArchiveSession,
} from "../../data/archiveData";
import { getChildPronouns, MomentKind } from "../../data/types";

function HeirloomVideoPreview({
  uri,
  onClear,
  onChange,
}: {
  uri: string;
  onClear: () => void;
  onChange: () => void;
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
        <Text className="font-mono text-xs text-ink-muted">
          Auto-looping preview
        </Text>
      </View>
    </View>
  );
}

function RealAudioVoiceCard({
  childName,
  possessivePronoun,
  onAudioRecorded,
  onClear,
  recordedUri,
  recordedDuration,
}: {
  childName: string;
  possessivePronoun: string;
  onAudioRecorded: (uri: string, duration: number) => void;
  onClear: () => void;
  recordedUri: string | null;
  recordedDuration?: number;
}) {
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    numberOfChannels: 1,
  });
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  // Playback of recorded audio with frequent status updates
  const player = useAudioPlayer(recordedUri ?? "", { updateInterval: 80 });
  const playerStatus = useAudioPlayerStatus(player);

  useEffect(() => {
    // When audio finishes, rewind back to 0 so the play button and scrubber reset
    if (!playerStatus.playing && playerStatus.currentTime > 0) {
      const maxDuration = playerStatus.duration || recordedDuration || 1;
      if (playerStatus.currentTime >= maxDuration - 0.15) {
        player.seekTo(0);
      }
    }
  }, [playerStatus.playing, playerStatus.currentTime, playerStatus.duration, recordedDuration]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if (isRecording) {
      timer = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      setRecordingSeconds(0);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isRecording]);

  const handleStartRecording = async () => {
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Microphone Permission Needed",
          `Please grant microphone access in Settings to capture ${childName}’s voice.`
        );
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      triggerHaptic("medium");
      await recorder.prepareToRecordAsync({
        ...RecordingPresets.HIGH_QUALITY,
        numberOfChannels: 1,
      });
      recorder.record();
      setIsRecording(true);
    } catch (err: any) {
      console.error("Audio recording error:", err);
      Alert.alert(
        "Recording Error",
        err?.message || "Could not start recording. Please try again."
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
        onAudioRecorded(uri, Math.max(1, recordingSeconds));
      }
    } catch (err: any) {
      console.error("Audio stop error:", err);
      setIsRecording(false);
    }
  };

  if (recordedUri) {
    const isPlaying = playerStatus.playing;
    const duration =
      recordedDuration ||
      (playerStatus.duration ? Math.round(playerStatus.duration) : 1);
    const currentTimeSec = playerStatus.currentTime;
    const currentProgress =
      duration > 0 ? Math.min(1, Math.max(0, currentTimeSec / duration)) : 0;
    const waveformBars = [
      0.35, 0.65, 0.9, 0.55, 0.8, 0.45, 0.85, 0.7, 0.5, 0.95, 0.6, 0.35, 0.75,
      0.5,
    ];
    const activeBarIndex = Math.floor(currentProgress * waveformBars.length);

    const handleTogglePlay = async () => {
      triggerHaptic("selection");
      if (isPlaying) {
        player.pause();
      } else {
        // If we are at the end, seek back to 0 so it replays infinitely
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

    return (
      <View className="mb-4 rounded-3xl border border-stone-line bg-surface p-5">
        <View className="flex-row items-center justify-between mb-3">
          <View className="flex-row items-center">
            <View className="h-10 w-10 items-center justify-center rounded-2xl bg-ochre-soft mr-3">
              <Mic size={18} color={ArchiveColors.ochre} />
            </View>
            <View>
              <Text className="font-serif text-base text-ink">
                {possessivePronoun} Voice Recorded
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

        {/* Playback Control Bar */}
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

          {/* Dynamic Waveform Progress */}
          <View className="flex-1 flex-row items-center justify-between h-7 px-2">
            {waveformBars.map((p, idx) => {
              const isPlayed =
                isPlaying || currentProgress > 0 ? idx <= activeBarIndex : false;
              return (
                <View
                  key={idx}
                  style={{
                    height: Math.max(5, Math.round(p * 22)),
                    width: 3,
                    borderRadius: 999,
                    backgroundColor: isPlayed
                      ? ArchiveColors.ochre
                      : ArchiveColors.stoneDashed,
                  }}
                />
              );
            })}
          </View>

          <Text className="ml-2.5 font-mono text-xs text-ink-secondary">
            0:
            {String(Math.min(duration, Math.floor(currentTimeSec))).padStart(
              2,
              "0"
            )}
          </Text>
        </View>

        <Pressable
          onPress={onClear}
          className="mt-3 flex-row items-center justify-center py-1"
        >
          <RotateCcw size={13} color={ArchiveColors.ochre} />
          <Text className="ml-1.5 font-sans-bold text-xs text-ochre">
            Re-record Voice Clip
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View className="mb-4 items-center rounded-3xl border border-stone-line bg-surface p-6">
      <Pressable
        onPress={isRecording ? handleStopRecording : handleStartRecording}
        className={`h-20 w-20 items-center justify-center rounded-full active:scale-95 ${
          isRecording ? "bg-terracotta" : "bg-espresso"
        }`}
      >
        {isRecording ? (
          <Square size={24} color={ArchiveColors.cream} fill={ArchiveColors.cream} />
        ) : (
          <Mic size={32} color={ArchiveColors.cream} />
        )}
      </Pressable>

      <Text className="mt-3.5 font-serif text-lg text-ink">
        {isRecording
          ? `Recording ${childName}’s voice...`
          : `Record ${childName}’s Voice`}
      </Text>

      <Text className="mt-1 font-mono text-xs text-ink-muted">
        {isRecording
          ? `0:${String(recordingSeconds).padStart(2, "0")} · Tap square to stop`
          : `Captures ${possessivePronoun.toLowerCase()} voice for 20+ years`}
      </Text>
    </View>
  );
}

export default function CaptureScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { child, nodes } = useArchiveSession();

  // Bottom Sheet & Memory Selection
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
  const [isCreatingNewInSheet, setIsCreatingNewInSheet] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [newMemoryTitle, setNewMemoryTitle] = useState("");
  const [newMemoryLocation, setNewMemoryLocation] = useState("");

  // Active Memory & Moment State
  const [selectedMemoryId, setSelectedMemoryId] = useState<string>(
    nodes[0]?._id || ""
  );
  const [momentKind, setMomentKind] = useState<MomentKind>("quote");
  const [verbatimQuote, setVerbatimQuote] = useState("");
  const [quoteContext, setQuoteContext] = useState("");
  const [textBody, setTextBody] = useState("");

  // Real Audio Recording state
  const [pickedAudioUri, setPickedAudioUri] = useState<string | null>(null);
  const [pickedAudioDuration, setPickedAudioDuration] = useState<number | undefined>(undefined);
  const [pickedAudioContext, setPickedAudioContext] = useState("");

  // Real Media Picker state
  const [pickedImageUri, setPickedImageUri] = useState<string | null>(null);
  const [pickedImageWidth, setPickedImageWidth] = useState<number | undefined>(undefined);
  const [pickedImageHeight, setPickedImageHeight] = useState<number | undefined>(undefined);
  const [pickedImageCaption, setPickedImageCaption] = useState("");
  const [pickedVideoUri, setPickedVideoUri] = useState<string | null>(null);
  const [pickedVideoDuration, setPickedVideoDuration] = useState<number | undefined>(undefined);
  const [pickedVideoCaption, setPickedVideoCaption] = useState("");

  const pronouns = useMemo(
    () => getChildPronouns(child.gender),
    [child.gender]
  );

  const selectedMemory = useMemo(
    () => nodes.find((n) => n._id === selectedMemoryId) ?? nodes[0],
    [nodes, selectedMemoryId]
  );

  const filteredNodes = useMemo(() => {
    if (!searchQuery.trim()) return nodes;
    return nodes.filter((n) =>
      n.title.toLowerCase().includes(searchQuery.toLowerCase().trim())
    );
  }, [nodes, searchQuery]);

  const handlePickImageFromLibrary = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Photos Permission Needed",
          "Please grant photo library access in Settings to save moments to Shindara's archive."
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.95,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setPickedImageUri(asset.uri);
        setPickedImageWidth(asset.width);
        setPickedImageHeight(asset.height);
        triggerHaptic("selection");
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
          "Please grant camera access in Settings to capture moments for Shindara."
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        quality: 0.95,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setPickedImageUri(asset.uri);
        setPickedImageWidth(asset.width);
        setPickedImageHeight(asset.height);
        triggerHaptic("selection");
      }
    } catch {
      Alert.alert("Unable to open camera", "Please try again.");
    }
  };

  const handlePickVideoFromLibrary = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          "Photos Permission Needed",
          "Please grant photo library access in Settings to save videos to Shindara's archive."
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["videos"],
        allowsEditing: true,
        quality: 1,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        setPickedVideoUri(asset.uri);
        setPickedVideoDuration(
          asset.duration ? Math.round(asset.duration / 1000) : undefined
        );
        triggerHaptic("selection");
      }
    } catch {
      Alert.alert("Unable to open videos", "Please try again.");
    }
  };

  const handleCreateMemoryFromSheet = () => {
    if (!newMemoryTitle.trim()) return;
    triggerHaptic("medium");
    const created = createNewMemory(newMemoryTitle, newMemoryLocation);
    setSelectedMemoryId(created._id);
    setNewMemoryTitle("");
    setNewMemoryLocation("");
    setIsCreatingNewInSheet(false);
    setIsBottomSheetOpen(false);
  };

  const isSaveDisabled = useMemo(() => {
    if (!selectedMemoryId) return true;
    if (momentKind === "quote") return !verbatimQuote.trim();
    if (momentKind === "audio") return !pickedAudioUri;
    if (momentKind === "image") return !pickedImageUri;
    if (momentKind === "video") return !pickedVideoUri;
    if (momentKind === "text") return !textBody.trim();
    return false;
  }, [
    selectedMemoryId,
    momentKind,
    verbatimQuote,
    pickedAudioUri,
    pickedImageUri,
    pickedVideoUri,
    textBody,
  ]);

  const handleSaveMoment = () => {
    if (!selectedMemoryId || isSaveDisabled) return;
    triggerHaptic("success");

    addMomentToMemory(selectedMemoryId, {
      kind: momentKind,
      verbatimQuote:
        momentKind === "quote" && verbatimQuote.trim()
          ? verbatimQuote.trim()
          : undefined,
      quoteContext:
        momentKind === "quote" && quoteContext.trim()
          ? quoteContext.trim()
          : momentKind === "audio" && pickedAudioContext.trim()
          ? pickedAudioContext.trim()
          : undefined,
      textBody: textBody.trim() || undefined,
      caption:
        momentKind === "image"
          ? pickedImageCaption.trim() || undefined
          : momentKind === "video"
          ? pickedVideoCaption.trim() || undefined
          : momentKind === "audio"
          ? pickedAudioContext.trim() || undefined
          : undefined,
      mediaUri:
        momentKind === "image"
          ? pickedImageUri || undefined
          : momentKind === "video"
          ? pickedVideoUri || undefined
          : momentKind === "audio"
          ? pickedAudioUri || undefined
          : undefined,
      mediaWidth: momentKind === "image" ? pickedImageWidth : undefined,
      mediaHeight: momentKind === "image" ? pickedImageHeight : undefined,
      audioDurationSeconds:
        momentKind === "audio"
          ? pickedAudioDuration
          : momentKind === "video"
          ? pickedVideoDuration
          : undefined,
      waveformPeaks:
        momentKind === "audio"
          ? [0.35, 0.6, 0.85, 0.5, 0.9, 0.75, 0.4, 0.8, 0.65, 0.5]
          : undefined,
      assetKey: momentKind === "image" && !pickedImageUri ? "connected" : undefined,
    });

    setVerbatimQuote("");
    setQuoteContext("");
    setTextBody("");
    setPickedImageUri(null);
    setPickedImageWidth(undefined);
    setPickedImageHeight(undefined);
    setPickedImageCaption("");
    setPickedVideoUri(null);
    setPickedVideoDuration(undefined);
    setPickedVideoCaption("");
    setPickedAudioUri(null);
    setPickedAudioDuration(undefined);
    setPickedAudioContext("");
    router.replace("/(tabs)");
  };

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
                SAVING TO MEMORY:
              </Text>
              <Text className="mt-0.5 font-serif text-lg text-ink">
                {selectedMemory?.title || "Choose a memory..."}
              </Text>
              <Text className="mt-0.5 font-sans text-xs text-ink-muted">
                {selectedMemory?.moments.length || 0} moments in this chapter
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
                label: `${pronouns.possessiveCapitalized} Voice`,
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
                      isSelected
                        ? "font-bold text-ochre"
                        : "text-ink-secondary"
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
                label={`WHAT DID ${child.firstName.toUpperCase()} SAY?`}
                inputStyle="editorial"
                value={verbatimQuote}
                onChangeText={setVerbatimQuote}
                placeholder="e.g., Pink cold clouds!"
                autoFocus
                containerClassName="mb-4"
              />
              <AppInput
                label="CONTEXT (OPTIONAL)"
                value={quoteContext}
                onChangeText={setQuoteContext}
                placeholder="e.g., Holding her strawberry ice cream on the bench"
              />
            </View>
          ) : null}

          {/* 2. Audio Recording */}
          {momentKind === "audio" ? (
            <View className="mb-5">
              <RealAudioVoiceCard
                childName={child.firstName}
                possessivePronoun={pronouns.possessiveCapitalized}
                onAudioRecorded={(uri, duration) => {
                  setPickedAudioUri(uri);
                  setPickedAudioDuration(duration);
                }}
                onClear={() => {
                  triggerHaptic("light");
                  setPickedAudioUri(null);
                  setPickedAudioDuration(undefined);
                }}
                recordedUri={pickedAudioUri}
                recordedDuration={pickedAudioDuration}
              />

              {/* Optional Voice Note Context */}
              <AppInput
                label="VOICE NOTE CONTEXT (OPTIONAL)"
                value={pickedAudioContext}
                onChangeText={setPickedAudioContext}
                placeholder={`What was ${child.firstName} talking about?`}
              />
            </View>
          ) : null}

          {/* 3. Photo */}
          {momentKind === "image" ? (
            <View className="mb-5">
              {pickedImageUri ? (
                <View className="mb-4 overflow-hidden rounded-3xl border border-stone-line bg-surface p-3">
                  <View className="relative h-64 w-full overflow-hidden rounded-2xl bg-sand">
                    <Image
                      source={{ uri: pickedImageUri }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                    />
                    <Pressable
                      onPress={() => {
                        triggerHaptic("light");
                        setPickedImageUri(null);
                        setPickedImageWidth(undefined);
                        setPickedImageHeight(undefined);
                      }}
                      className="absolute top-3 right-3 h-8 w-8 items-center justify-center rounded-full bg-espresso/70 active:scale-95"
                    >
                      <X size={16} color={ArchiveColors.cream} />
                    </Pressable>
                  </View>

                  <View className="mt-3 flex-row items-center justify-between px-1">
                    <Pressable
                      onPress={handlePickImageFromLibrary}
                      className="flex-row items-center py-1"
                    >
                      <ImageIcon size={14} color={ArchiveColors.ochre} />
                      <Text className="ml-1.5 font-sans-bold text-xs text-ochre">
                        Choose Different Photo
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={handleTakePhotoWithCamera}
                      className="flex-row items-center py-1"
                    >
                      <Camera size={14} color={ArchiveColors.ochre} />
                      <Text className="ml-1.5 font-sans-bold text-xs text-ochre">
                        Retake
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <View className="mb-4 rounded-3xl border border-dashed border-stone-line bg-surface p-6">
                  <View className="items-center mb-4">
                    <View className="h-14 w-14 items-center justify-center rounded-2xl bg-ochre-soft">
                      <Camera size={26} color={ArchiveColors.ochre} />
                    </View>
                    <Text className="mt-3 font-serif text-lg text-ink">
                      Add a Photo
                    </Text>
                    <Text className="mt-1 font-sans text-xs text-ink-muted text-center">
                      Attach a photo of Shindara to “{selectedMemory?.title}”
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
                  onClear={() => {
                    triggerHaptic("light");
                    setPickedVideoUri(null);
                    setPickedVideoDuration(undefined);
                  }}
                  onChange={handlePickVideoFromLibrary}
                />
              ) : (
                <View className="mb-4 rounded-3xl border border-dashed border-stone-line bg-surface p-6 items-center">
                  <View className="h-14 w-14 items-center justify-center rounded-2xl bg-sand mb-3">
                    <Film size={26} color={ArchiveColors.ink} />
                  </View>
                  <Text className="font-serif text-lg text-ink">
                    Add a Video Clip
                  </Text>
                  <Text className="mt-1 font-sans text-xs text-ink-muted text-center mb-4">
                    Preserved in original uncompressed quality for 20 years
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
            label="Save Moment to Memory"
            shiny
            disabled={isSaveDisabled}
            haptic="success"
            onPress={handleSaveMoment}
            className="mb-3"
          />

          <AppButton
            label="Cancel"
            variant="secondary"
            onPress={() => {
              triggerHaptic("light");
              router.replace("/(tabs)");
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
        <View className="flex-1 bg-canvas px-6 pt-5">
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
                Select Memory Chapter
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
            <ScrollView showsVerticalScrollIndicator={false} className="flex-1 pt-2">
              <Text className="mb-5 font-sans text-xs text-ink-secondary leading-[18px]">
                Name this chapter or outing (e.g., Saturday at the Park, Grandma’s Visit). Your current moment will be saved into it.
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
                containerClassName="mb-6"
              />

              <AppButton
                label="Create Chapter & Select"
                shiny
                disabled={!newMemoryTitle.trim()}
                onPress={handleCreateMemoryFromSheet}
                className="mb-3"
              />

              <AppButton
                label="Back to Memories List"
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
                  placeholder="Search memories..."
                  placeholderTextColor={ArchiveColors.inkMuted}
                  className="ml-2 flex-1 font-sans text-sm text-ink"
                />
              </View>

              <ScrollView showsVerticalScrollIndicator={false} className="flex-1">
                {filteredNodes.map((n) => {
                  const isSelected = n._id === selectedMemoryId;
                  return (
                    <Pressable
                      key={n._id}
                      onPress={() => {
                        triggerHaptic("selection");
                        setSelectedMemoryId(n._id);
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
                          {n.moments.length} {n.moments.length === 1 ? "moment" : "moments"} · {n.displayDate}
                        </Text>
                      </View>
                      <View
                        className={`h-6 w-6 items-center justify-center rounded-full border ${
                          isSelected ? "border-ochre bg-ochre" : "border-stone-line"
                        }`}
                      >
                        {isSelected ? (
                          <Check size={13} color={ArchiveColors.cream} strokeWidth={3} />
                        ) : null}
                      </View>
                    </Pressable>
                  );
                })}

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
