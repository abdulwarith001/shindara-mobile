/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        // Warm Heirloom Backgrounds & Surfaces (Kindred Palette)
        canvas: "#F7F5F0",
        surface: "#FFFFFF",
        sand: "#F2ECE1",
        "sand-deep": "#E6DEC8",
        espresso: "#25201A",
        "espresso-soft": "#332B22",

        // Borders & Dividers
        "stone-line": "#E8E3DA",
        "stone-dashed": "#D8D0C2",
        "sand-border": "#E8E3DA",
        "sage-line": "#C3DBC9",

        // Typography Colors
        ink: "#1E1B18",
        "ink-secondary": "#6E675F",
        "ink-muted": "#9C9488",
        cream: "#FAF7F2",
        "cream-muted": "#BFB6A8",

        // Brand & Semantic Accents
        gold: "#C5934B",
        ochre: "#C5934B",
        "ochre-soft": "#F4ECE0",
        sage: "#5D8C6D",
        "sage-tint": "#EBF3ED",
        terracotta: "#B86A5B",
        "terracotta-tint": "#F9ECE9",

        // Family & Graph Node Palette
        "node-gold": "#B5894C",
        "node-sage": "#5D8C6D",
        "node-amber": "#D4893B",
        "node-plum": "#7E638D",
        "node-blue": "#5E86A4",
        "node-clay": "#B86A5B",
      },
      fontFamily: {
        serif: ["PlayfairDisplay_700Bold", "Georgia", "serif"],
        "serif-semibold": ["PlayfairDisplay_600SemiBold", "Georgia", "serif"],
        "serif-italic": ["PlayfairDisplay_700Bold_Italic", "Georgia", "serif"],
        sans: ["DMSans_400Regular", "system-ui", "sans-serif"],
        "sans-medium": ["DMSans_500Medium", "system-ui", "sans-serif"],
        "sans-semibold": ["DMSans_600SemiBold", "system-ui", "sans-serif"],
        "sans-bold": ["DMSans_700Bold", "system-ui", "sans-serif"],
        mono: ["JetBrainsMono_400Regular", "ui-monospace", "monospace"],
        "mono-medium": ["JetBrainsMono_500Medium", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
