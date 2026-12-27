/**
 * Single source of truth for resolved semantic color values used inside
 * imperative renderers (Leaflet Canvas/SVG, Recharts/bar fills, SVG diagrams).
 * Mirrors the Tier 2 semantic CSS variables defined in src/app/globals.css.
 */
export const SEMANTIC_COLORS = {
  bgPage: "#FBFAF9",
  bgSurface: "#FFFFFF",
  bgSunken: "#F4F1F2",
  bgSidebar: "#211C1E",
  textPrimary: "#211C1E",
  textSecondary: "#675F62",
  textInverse: "#FBFAF9",
  textOnAccent: "#FFFFFF",
  textOnCritical: "#FFFFFF",
  textOnHigh: "#211C1E",
  textOnModerate: "#211C1E",
  textOnResolved: "#FFFFFF",
  textOnLow: "#211C1E",
  borderStrong: "#211C1E",
  accentSolid: "#7A2E5D",
  accentSubtle: "#F8EEF4",
  criticalSolid: "#C42B1C",
  criticalSubtle: "#FDECE9",
  highSolid: "#F28C28",
  highSubtle: "#FEF3E6",
  moderateSolid: "#F4D35E",
  moderateSubtle: "#FDF7DF",
  resolvedSolid: "#2F6B45",
  resolvedSubtle: "#EBF4EE",
  lowSolid: "#E5E0E2",
  lowSubtle: "#F4F1F2",
  unverifiedSolid: "#5E5659",
} as const;
