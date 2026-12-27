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
        // Explicit theme tokens backed by CSS variables in globals.css
        espresso: "var(--color-espresso)",
        sienna: "var(--color-sienna)",
        "sienna-deep": "var(--color-sienna-deep)",
        saffron: "var(--color-saffron)",
        "saffron-deep": "var(--color-saffron-deep)",
        cream: "var(--color-cream)",
        resolved: "var(--color-resolved)",
        "resolved-wash": "var(--color-resolved-wash)",
        moderate: "var(--color-moderate)",
        sand: "var(--color-low)",
        unverified: "var(--color-unverified)",

        // Existing semantic utility mappings (keeps layout & markup untouched)
        canvas: "var(--color-cream)",
        panel: "var(--color-white)",
        ink: "var(--color-espresso)",
        muted: "var(--color-muted)",
        rule: "var(--color-rule)",
        linen: "var(--color-low)",
        "linen-active": "var(--color-saffron)",
        water: "var(--color-sienna)",
        "water-deep": "var(--color-sienna-deep)",
        "water-wash": "var(--color-sienna-wash)",
        marigold: "var(--color-saffron)",
        "marigold-ink": "var(--color-espresso)",
        critical: "var(--color-critical)",
        "critical-wash": "var(--color-critical-wash)",
        warning: "var(--color-saffron)",
        "warning-ink": "var(--color-espresso)",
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
