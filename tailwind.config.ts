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
        // Warm light cream, linen, honey-bronze, and soft saffron palette
        // (red #D32F2F is strictly reserved for critical priority and Call 112)
        canvas: "#FFF9F2",
        panel: "#FFFFFF",
        ink: "#2E211D",
        muted: "#6B5B4E",
        rule: "#DFD1C2",
        linen: "#F5EBDC",
        "linen-active": "#EBD8BE",
        water: "#8F5E21",
        "water-deep": "#6B4516",
        "water-wash": "#F8EFE2",
        marigold: "#F0A13B",
        "marigold-ink": "#7D4700",
        critical: "#D32F2F",
        warning: "#F0A13B",
        "warning-ink": "#7D4700",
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
