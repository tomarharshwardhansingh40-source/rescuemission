import type {
  AlertStatus,
  ReportNeed,
  ResourceStatus,
  ResourceType,
  SeverityLevel,
  VerificationStatus,
} from "@/types/rescue";

export const SEVERITY_STYLES: Record<
  SeverityLevel,
  {
    label: string;
    bg: string;
    text: string;
    border: string;
    dot: string;
    hex: string;
    fillHex: string;
  }
> = {
  critical: {
    label: "Critical",
    bg: "bg-red-50",
    text: "text-red-700",
    border: "border-red-200",
    dot: "bg-red-600",
    hex: "#dc2626",
    fillHex: "#ef4444",
  },
  high: {
    label: "High",
    bg: "bg-orange-50",
    text: "text-orange-700",
    border: "border-orange-200",
    dot: "bg-orange-500",
    hex: "#ea580c",
    fillHex: "#f97316",
  },
  moderate: {
    label: "Moderate",
    bg: "bg-amber-50",
    text: "text-amber-700",
    border: "border-amber-200",
    dot: "bg-amber-500",
    hex: "#ca8a04",
    fillHex: "#eab308",
  },
  low: {
    label: "Low",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    border: "border-emerald-200",
    dot: "bg-emerald-500",
    hex: "#16a34a",
    fillHex: "#22c55e",
  },
};

export const REPORT_STATUS_STYLES: Record<
  VerificationStatus,
  { label: string; className: string }
> = {
  verified: {
    label: "Verified",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  unverified: {
    label: "Unverified",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  duplicate: {
    label: "Duplicate",
    className: "bg-purple-50 text-purple-700 border-purple-200",
  },
  merged: {
    label: "Merged",
    className: "bg-slate-100 text-slate-600 border-slate-200",
  },
};

export const RESOURCE_STATUS_STYLES: Record<
  ResourceStatus,
  { label: string; className: string }
> = {
  available: {
    label: "Available",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  assigned: {
    label: "Assigned",
    className: "bg-sky-50 text-sky-700 border-sky-200",
  },
  en_route: {
    label: "En Route",
    className: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  deployed: {
    label: "Deployed",
    className: "bg-slate-900 text-white border-slate-900",
  },
  returning: {
    label: "Returning",
    className: "bg-sky-50 text-sky-700 border-sky-200",
  },
  maintenance: {
    label: "Maintenance",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

export const ALERT_STATUS_STYLES: Record<
  AlertStatus,
  { label: string; className: string }
> = {
  pending: {
    label: "Pending",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  delivered: {
    label: "Delivered",
    className: "bg-sky-50 text-sky-700 border-sky-200",
  },
  acknowledged: {
    label: "Acknowledged",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  escalated: {
    label: "Escalated",
    className: "bg-red-600 text-white border-red-600",
  },
};

export const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = {
  team: "Rescue Team",
  boat: "Boat",
  ambulance: "Ambulance",
  supply: "Supply",
  shelter: "Shelter",
};

export const NEED_LABELS: Record<ReportNeed, string> = {
  boat: "Boat",
  evacuation: "Evacuation",
  medical: "Medical",
  food: "Food",
  water: "Water",
  shelter: "Shelter",
  power: "Power",
};

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const diffSec = Math.round((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60 && diffSec >= -60) return "just now";
  const diffMin = Math.round(diffSec / 60);
  if (diffMin > 0 && diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr > 0 && diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "short",
  });
}

export function formatTimeIST(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleTimeString("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
  });
}
