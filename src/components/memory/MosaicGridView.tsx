import React from "react";
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Image } from "expo-image";
import { Play, Quote, Volume2 } from "lucide-react-native";
import { ArchiveColors } from "../../constants/theme";
import { MomentItem } from "../../data/types";
import { formatMomentDate } from "./MomentNovelLeaf";

export interface MosaicGridViewProps {
  moments: MomentItem[];
  screenWidth: number;
  topInset: number;
  bottomInset: number;
  hasMoreMoments: boolean;
  isFetchingMoments: boolean;
  onEndReached: () => void;
  onSelectMoment: (index: number) => void;
  refreshControl?: React.ReactElement;
}

export function MosaicGridView({
  moments,
  screenWidth,
  topInset,
  bottomInset,
  hasMoreMoments,
  isFetchingMoments,
  onEndReached,
  onSelectMoment,
  refreshControl,
}: MosaicGridViewProps) {
  const cardWidth = (screenWidth - 48) / 2;

  return (
    <FlatList
      data={moments}
      numColumns={2}
      keyExtractor={(item) => `grid_${item._id}`}
      columnWrapperStyle={{ justifyContent: "space-between" }}
      contentContainerStyle={{
        paddingTop: topInset + 68,
        paddingBottom: bottomInset + 40,
        paddingHorizontal: 18,
      }}
      refreshControl={refreshControl}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.5}
      ListFooterComponent={
        hasMoreMoments && isFetchingMoments ? (
          <View className="py-6 items-center w-full">
            <ActivityIndicator size="small" color={ArchiveColors.ochre} />
          </View>
        ) : undefined
      }
      renderItem={({ item: moment, index }) => {
        const mediaSourceUri = moment.mediaUrl || moment.mediaUri;

        return (
          <TouchableOpacity
            key={moment._id}
            activeOpacity={0.88}
            onPress={() => onSelectMoment(index)}
            style={{ width: cardWidth }}
            className="mb-4 overflow-hidden rounded-2xl bg-surface p-2 shadow-xs"
          >
            {/* Photo / Video Thumbnail */}
            {moment.kind === "image" || moment.kind === "video" ? (
              <View className="h-36 w-full overflow-hidden rounded-xl bg-sand">
                {mediaSourceUri ? (
                  <Image
                    source={{ uri: mediaSourceUri }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                  />
                ) : null}
                {moment.kind === "video" ? (
                  <View className="absolute bottom-2 right-2 rounded-full bg-espresso/70 p-1">
                    <Play
                      size={10}
                      color={ArchiveColors.cream}
                      fill={ArchiveColors.cream}
                    />
                  </View>
                ) : null}
              </View>
            ) : moment.kind === "quote" ? (
              <View className="h-36 w-full items-center justify-center rounded-xl bg-ochre-soft/40 p-3">
                <Quote
                  size={18}
                  color={ArchiveColors.ochre}
                  className="mb-1"
                />
                <Text
                  numberOfLines={3}
                  className="font-serif-italic text-xs text-ink text-center"
                >
                  “{moment.verbatimQuote}”
                </Text>
              </View>
            ) : moment.kind === "audio" ? (
              <View className="h-36 w-full items-center justify-center rounded-xl bg-sand/60 p-3">
                <Volume2
                  size={20}
                  color={ArchiveColors.ochre}
                  className="mb-1.5"
                />
                <Text className="font-mono text-[10px] text-ink-secondary">
                  Voice Capsule
                </Text>
              </View>
            ) : (
              <View className="h-36 w-full justify-center rounded-xl bg-sand/30 p-3">
                <Text
                  numberOfLines={4}
                  className="font-serif text-xs text-ink leading-4"
                >
                  {moment.textBody}
                </Text>
              </View>
            )}

            <View className="mt-2 px-1">
              <Text numberOfLines={1} className="font-sans text-[11px] text-ink">
                {moment.caption ||
                  moment.verbatimQuote ||
                  moment.quoteContext ||
                  moment.textBody ||
                  "Moment"}
              </Text>
              <Text className="font-mono text-[9px] text-ink-muted">
                {formatMomentDate(moment.occurredAt, moment.createdAt)}
              </Text>
            </View>
          </TouchableOpacity>
        );
      }}
    />
  );
}

