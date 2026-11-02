import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { Pause, Play } from "lucide-react-native";
import { ArchiveColors } from "../../constants/theme";
import { triggerHaptic } from "../ui";

export const DEFAULT_DETAIL_WAVEFORM_PEAKS = [
  0.35, 0.65, 0.9, 0.55, 0.8, 0.45, 0.85, 0.7, 0.5, 0.95, 0.6, 0.4, 0.75, 0.55,
];

export function DetailAudioPlayer({
  uri,
  peaks = DEFAULT_DETAIL_WAVEFORM_PEAKS,
  durationSeconds = 14,
}: {
  uri?: string;
  peaks?: number[];
  durationSeconds?: number;
}) {
  const bars =
    peaks && peaks.length > 0 ? peaks : DEFAULT_DETAIL_WAVEFORM_PEAKS;
  const player = useAudioPlayer(uri ?? "", { updateInterval: 80 });
  const playerStatus = useAudioPlayerStatus(player);
  const [isPlayingSimulated, setIsPlayingSimulated] = useState(false);
  const [simulatedBar, setSimulatedBar] = useState(0);

  const isRealAudio = Boolean(uri);
  const isPlaying = isRealAudio ? playerStatus.playing : isPlayingSimulated;

  const duration =
    durationSeconds ||
    (playerStatus.duration ? Math.round(playerStatus.duration) : 14);

  const currentProgress =
    isRealAudio && duration > 0
      ? Math.min(1, Math.max(0, playerStatus.currentTime / duration))
      : 0;

  const activeBarIndex = isRealAudio
    ? Math.floor(currentProgress * bars.length)
    : simulatedBar;

  useEffect(() => {
    if (isRealAudio && !playerStatus.playing && playerStatus.currentTime > 0) {
      const maxDur = playerStatus.duration || duration;
      if (playerStatus.currentTime >= maxDur - 0.15) {
        player.seekTo(0);
      }
    }
  }, [
    isRealAudio,
    playerStatus.playing,
    playerStatus.currentTime,
    playerStatus.duration,
    duration,
  ]);

  useEffect(() => {
    if (isRealAudio || !isPlaying) return;
    const interval = setInterval(() => {
      setSimulatedBar((prev) => {
        if (prev >= bars.length - 1) {
          setIsPlayingSimulated(false);
          return 0;
        }
        return prev + 1;
      });
    }, 280);
    return () => clearInterval(interval);
  }, [isRealAudio, isPlaying, bars.length]);

  const togglePlay = async () => {
    triggerHaptic("selection");
    if (isRealAudio) {
      if (isPlaying) {
        player.pause();
      } else {
        if (
          playerStatus.currentTime >= duration - 0.2 ||
          (playerStatus.duration &&
            playerStatus.currentTime >= playerStatus.duration - 0.2)
        ) {
          await player.seekTo(0);
        }
        player.play();
      }
    } else {
      setIsPlayingSimulated((prev) => !prev);
    }
  };

  return (
    <View className="mt-3 flex-row items-center rounded-2xl bg-sand/50 p-3.5">
      <Pressable
        onPress={togglePlay}
        className="mr-3.5 h-11 w-11 items-center justify-center rounded-full bg-espresso active:scale-95"
      >
        {isPlaying ? (
          <Pause
            size={17}
            color={ArchiveColors.cream}
            fill={ArchiveColors.cream}
          />
        ) : (
          <Play
            size={17}
            color={ArchiveColors.cream}
            fill={ArchiveColors.cream}
            style={{ marginLeft: 2 }}
          />
        )}
      </Pressable>

      <View className="flex-1 flex-row items-center justify-between h-9 px-1">
        {bars.map((p, idx) => {
          const isPlayed =
            isPlaying || currentProgress > 0 ? idx <= activeBarIndex : false;
          return (
            <Pressable
              key={idx}
              hitSlop={6}
              onPress={async () => {
                triggerHaptic("selection");
                if (isRealAudio && duration > 0) {
                  const targetSec = (idx / (bars.length - 1)) * duration;
                  await player.seekTo(targetSec);
                }
              }}
              className="py-1 items-center justify-center"
            >
              <View
                style={{
                  height: Math.max(6, Math.round(p * 28)),
                  width: 3.5,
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

      <Text className="ml-3 font-mono-medium text-xs text-ink-secondary">
        0:
        {String(
          Math.min(duration, Math.floor(playerStatus.currentTime || 0))
        ).padStart(2, "0")}
      </Text>
    </View>
  );
}
