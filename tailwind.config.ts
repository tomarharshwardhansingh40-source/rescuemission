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
        // Waterline palette (preserving semantic utility names across existing pages)
        canvas: "#F4F8F7",
        panel: "#FFFFFF",
        ink: "#0D2021",
        muted: "#455D5E",
        rule: "#C7D3D2",
        water: "#0F3D3E",
        "water-deep": "#082425",
        "water-wash": "#E3ECEC",
        marigold: "#F2A900",
        "marigold-ink": "#7A5300",
        critical: "#C62828",
        warning: "#F2A900",
        "warning-ink": "#7A5300",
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
