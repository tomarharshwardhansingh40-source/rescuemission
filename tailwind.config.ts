import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Maroon, saffron, and cream design system (preserving semantic utility names)
        canvas: "#FFF9F2",
        panel: "#FFFFFF",
        ink: "#2E211D",
        muted: "#695650",
        rule: "#DFD1C8",
        water: "#6E1F28",
        "water-deep": "#4A131A",
        "water-wash": "#F3E6E7",
        marigold: "#F08A24",
        "marigold-ink": "#8A4500",
        critical: "#D32F2F",
        warning: "#F08A24",
        "warning-ink": "#8A4500",
      },
      fontFamily: {
        sans: [
          "var(--font-hind)",
          "var(--font-anek-devanagari)",
          "system-ui",
          "sans-serif",
        ],
        display: [
          "var(--font-anek-latin)",
          "var(--font-anek-devanagari)",
          "system-ui",
          "sans-serif",
        ],
      },
      borderRadius: {
        sm: "3px",
        DEFAULT: "4px",
        md: "6px",
      },
    },
  },
  plugins: [],
};

export default config;
