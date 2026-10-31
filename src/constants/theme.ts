/**
 * Centralized Design System Tokens & Asset Registry
 * Matches the Kindred Warm Heritage aesthetic configured in tailwind.config.js
 */

export const ArchiveColors = {
  // Surfaces
  canvas: "#F7F5F0",
  surface: "#FFFFFF",
  sand: "#F2ECE1",
  sandDeep: "#E6DEC8",
  espresso: "#25201A",
  espressoSoft: "#332B22",

  // Borders
  stoneLine: "#E8E3DA",
  stoneDashed: "#D8D0C2",
  sageLine: "#C3DBC9",

  // Typography
  ink: "#1E1B18",
  inkSecondary: "#6E675F",
  inkMuted: "#9C9488",
  cream: "#FAF7F2",
  creamMuted: "#BFB6A8",

  // Brand Accents
  ochre: "#C5934B",
  ochreSoft: "#F4ECE0",
  sage: "#5D8C6D",
  sageTint: "#EBF3ED",
  terracotta: "#B86A5B",
  terracottaTint: "#F9ECE9",

  // Graph & Avatar Nodes
  nodes: {
    gold: "#B5894C",
    sage: "#5D8C6D",
    amber: "#D4893B",
    plum: "#7E638D",
    blue: "#5E86A4",
    clay: "#B86A5B",
  },
} as const;

export const ArchiveFonts = {
  serifBold: "PlayfairDisplay_700Bold",
  serifSemiBold: "PlayfairDisplay_600SemiBold",
  serifBoldItalic: "PlayfairDisplay_700Bold_Italic",
  sansRegular: "DMSans_400Regular",
  sansMedium: "DMSans_500Medium",
  sansSemiBold: "DMSans_600SemiBold",
  sansBold: "DMSans_700Bold",
  monoRegular: "JetBrainsMono_400Regular",
  monoMedium: "JetBrainsMono_500Medium",
} as const;

export const ArchiveAssets = {
  appIcon: require("../../assets/images/icon.png"),
  splashIcon: require("../../assets/images/splash-icon.png"),
  onboarding: {
    hero: require("../../assets/images/onboarding/onboarding-hero.jpg"),
    connected: require("../../assets/images/onboarding/onboarding-connected.jpg"),
  },
  samplePhotos: {
    mallAtrium:
      "https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=900&q=80",
    carSeat:
      "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=900&q=80",
    mallWalk:
      "https://images.unsplash.com/photo-1536640712-4d4c36ff0e4e?auto=format&fit=crop&w=900&q=80",
    firstIceCream:
      "https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?auto=format&fit=crop&w=900&q=80",
    sleepingDrive:
      "https://images.unsplash.com/photo-1519689680058-324335c77eba?auto=format&fit=crop&w=900&q=80",
    firstSteps:
      "https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?auto=format&fit=crop&w=900&q=80",
  },
} as const;

