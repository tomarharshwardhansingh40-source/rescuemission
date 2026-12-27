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
        canvas: "#E9EEF0",
        panel: "#FFFFFF",
        ink: "#14232B",
        muted: "#4A5D67",
        rule: "#C9D4D9",
        water: "#2F6F8F",
        critical: "#C62828",
        warning: "#E8A317",
        "warning-ink": "#8C5E00",
      },
      fontFamily: {
        sans: [
          "var(--font-barlow)",
          "var(--font-noto-devanagari)",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        display: [
          "var(--font-barlow-condensed)",
          "var(--font-noto-devanagari)",
          "system-ui",
          "sans-serif",
        ],
      },
      borderRadius: {
        sm: "2px",
        DEFAULT: "3px",
        md: "4px",
      },
    },
  },
  plugins: [],
};

export default config;
