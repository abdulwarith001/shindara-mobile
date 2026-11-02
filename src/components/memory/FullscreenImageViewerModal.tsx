import React from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import { ArchiveColors } from "../../constants/theme";
import { triggerHaptic } from "../ui";

export interface FullscreenImageViewerModalProps {
  visible: boolean;
  imageUri: string | null;
  onClose: () => void;
}

export function FullscreenImageViewerModal({
  visible,
  imageUri,
  onClose,
}: FullscreenImageViewerModalProps) {
  const insets = useSafeAreaInsets();

  if (!visible || !imageUri) {
    return null;
  }

  const handleClose = () => {
    triggerHaptic("light");
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <StatusBar style="light" />
      <View style={styles.backdrop}>
        {/* Fullscreen Photo with contain fit */}
        <Pressable style={styles.imageContainer} onPress={handleClose}>
          <Image
            source={{ uri: imageUri }}
            style={StyleSheet.absoluteFill}
            contentFit="contain"
            cachePolicy="memory-disk"
            transition={200}
          />
        </Pressable>

        {/* Floating Top Close Button */}
        <View
          style={[
            styles.topBar,
            { paddingTop: Math.max(insets.top, 20) + 8 },
          ]}
          pointerEvents="box-none"
        >
          <Pressable
            onPress={handleClose}
            hitSlop={12}
            style={styles.closeButton}
            accessibilityLabel="Close fullscreen photo"
            accessibilityRole="button"
          >
            <X size={20} color={ArchiveColors.cream} strokeWidth={2.2} />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "#050505",
    justifyContent: "center",
    alignItems: "center",
  },
  imageContainer: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    zIndex: 10,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
});

