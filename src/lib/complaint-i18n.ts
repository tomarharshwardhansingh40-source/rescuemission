import type { ComplaintCategory, ComplaintStatus } from "@/types/rescue";

export type ComplaintLang = "en" | "hi";

export const COMPLAINT_CATEGORIES: {
  id: ComplaintCategory;
  en: string;
  hi: string;
}[] = [
  { id: "no_help", en: "No help arrived", hi: "कोई मदद नहीं पहुंची" },
  { id: "delayed_response", en: "Delayed response", hi: "देरी से जवाब मिला" },
  { id: "rude_behaviour", en: "Rude behaviour", hi: "अभद्र व्यवहार" },
  { id: "unfair_distribution", en: "Unfair distribution", hi: "अनुचित वितरण" },
  { id: "other", en: "Other", hi: "अन्य" },
];

export const COMPLAINT_DEPARTMENTS: { value: string; en: string; hi: string }[] = [
  {
    value: "District Flood Rescue Control",
    en: "District Flood Rescue Control",
    hi: "जिला बाढ़ बचाव नियंत्रण",
  },
  {
    value: "Food & Relief Supply Cell",
    en: "Food & Relief Supply Cell",
    hi: "खाद्य एवं राहत आपूर्ति सेल",
  },
  {
    value: "Medical & 108 Ambulance",
    en: "Medical & 108 Ambulance",
    hi: "चिकित्सा एवं 108 एम्बुलेंस",
  },
  {
    value: "Municipal Drainage & Power",
    en: "Municipal Drainage & Power",
    hi: "नगर निगम जल निकासी एवं बिजली",
  },
  {
    value: "Shelter & Camp Management",
    en: "Shelter & Camp Management",
    hi: "आश्रय एवं शिविर प्रबंधन",
  },
  { value: "Other department", en: "Other department", hi: "अन्य विभाग" },
];

export const COMPLAINT_STATUS_LABELS: Record<
  ComplaintStatus,
  { en: string; hi: string }
> = {
  received: { en: "Received", hi: "प्राप्त" },
  under_review: { en: "Under review", hi: "समीक्षाधीन" },
  replied: { en: "Replied", hi: "जवाब दिया गया" },
  closed: { en: "Closed", hi: "बंद" },
};

export const COMPLAINT_STATUS_ORDER: ComplaintStatus[] = [
  "received",
  "under_review",
  "replied",
  "closed",
];

export function getCategoryLabel(cat: ComplaintCategory, lang: ComplaintLang): string {
  const item = COMPLAINT_CATEGORIES.find((c) => c.id === cat);
  return item ? item[lang] : cat;
}
