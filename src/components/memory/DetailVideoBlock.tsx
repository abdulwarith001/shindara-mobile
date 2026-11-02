import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useVideoPlayer, VideoView } from "expo-video";

export function DetailVideoBlock({
  uri,
  caption,
  context,
  height = 440,
}: {
  uri: string;
  caption?: string;
  context?: string;
  height?: number;
}) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
  });

  const displayText = caption || context;

  return (
    <View className="overflow-hidden rounded-[32px] bg-espresso">
      <View style={{ height }} className="w-full bg-espresso">
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          nativeControls
          allowsPictureInPicture
          contentFit="cover"
        />
      </View>
      {displayText ? (
        <View className="p-4 bg-surface">
          <Text className="font-sans text-sm text-ink leading-[22px]">
            {displayText}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

