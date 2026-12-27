import { NextResponse } from "next/server";
import type { ReportNeed, SeverityLevel } from "@/types/rescue";

const ALLOWED_NEEDS: readonly ReportNeed[] = [
  "boat",
  "evacuation",
  "medical",
  "food",
  "water",
  "shelter",
  "power",
] as const;

const ALLOWED_URGENCY: readonly SeverityLevel[] = [
  "critical",
  "high",
  "moderate",
  "low",
] as const;

export interface ExistingReportRef {
  id: string;
  title: string;
  description?: string;
  peopleAffected?: number;
}

export interface ValidatedTriageResponse {
  mode: "gemini" | "fallback";
  model: string;
  language: "hindi" | "english" | "hinglish" | "unknown";
  people: number;
  vulnerablePeople: number;
  needs: ReportNeed[];
  urgency: SeverityLevel;
  possibleDuplicate: {
    isDuplicate: boolean;
    matchedReportId: string | null;
    reason: string;
  };
  summary: string;
  note: string;
}

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    language: {
      type: "STRING",
      enum: ["hindi", "english", "hinglish", "unknown"],
      description: "Detected language of the SOS message.",
    },
    people: {
      type: "INTEGER",
      description: "Total number of people affected (minimum 1).",
    },
    vulnerablePeople: {
      type: "INTEGER",
      description:
        "Count of children, infants, elderly, pregnant women, disabled, or ill people (0 to people).",
    },
    needs: {
      type: "ARRAY",
      items: {
        type: "STRING",
        enum: ["boat", "evacuation", "medical", "food", "water", "shelter", "power"],
      },
      description: "Required rescue or relief resources.",
    },
    urgency: {
      type: "STRING",
      enum: ["critical", "high", "moderate", "low"],
      description:
        "critical if immediate threat to life, trapped in rising/deep water, oxygen/medical emergency, or infants/elderly at acute risk.",
    },
    possibleDuplicate: {
      type: "OBJECT",
      properties: {
        isDuplicate: { type: "BOOLEAN" },
        matchedReportId: {
          type: "STRING",
          description: "Matching existing report ID, or empty string if none.",
        },
        reason: { type: "STRING" },
      },
      required: ["isDuplicate", "matchedReportId", "reason"],
    },
    summary: {
      type: "STRING",
      description: "Concise English summary (<= 75 characters) for the control room.",
    },
  },
  required: [
    "language",
    "people",
    "vulnerablePeople",
    "needs",
    "urgency",
    "possibleDuplicate",
    "summary",
  ],
};

function detectLanguage(text: string): ValidatedTriageResponse["language"] {
  if (/[\u0900-\u097F]/.test(text)) return "hindi";
  const lower = text.toLowerCase();
  if (
    /\b(log|paani|pani|bahut|phanse|phase|phas|madad|bacche|bujurg|chhat|naav|khana|dawai|ghar|andar|badh|raha|hain|nahi|urgent|bachao)\b/.test(
      lower
    )
  ) {
    return "hinglish";
  }
  return /[a-z]/i.test(text) ? "english" : "unknown";
}

function findSimpleDuplicate(
  message: string,
  existingReports: ExistingReportRef[]
): ValidatedTriageResponse["possibleDuplicate"] {
  if (existingReports.length === 0) {
    return { isDuplicate: false, matchedReportId: null, reason: "No existing reports in zone." };
  }

  const tokenize = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 4 && !["need", "help", "with", "near", "from", "have", "that"].includes(w))
    );

  const msgTokens = tokenize(message);
  if (msgTokens.size === 0) {
    return { isDuplicate: false, matchedReportId: null, reason: "No duplicate match detected." };
  }

  let bestId: string | null = null;
  let bestScore = 0;

  for (const rep of existingReports) {
    const repTokens = tokenize(`${rep.title} ${rep.description ?? ""}`);
    let overlap = 0;
    for (const t of msgTokens) {
      if (repTokens.has(t)) overlap++;
    }
    const ratio = overlap / Math.max(1, Math.min(msgTokens.size, repTokens.size));
    if (overlap >= 3 && ratio > bestScore && ratio >= 0.45) {
      bestScore = ratio;
      bestId = rep.id;
    }
  }

  if (bestId) {
    return {
      isDuplicate: true,
      matchedReportId: bestId,
      reason: `Possible overlap with existing report ${bestId} (${Math.round(
        bestScore * 100
      )}% keyword match).`,
    };
  }

  return { isDuplicate: false, matchedReportId: null, reason: "No duplicate match detected." };
}

function ruleBasedFallback(
  message: string,
  existingReports: ExistingReportRef[],
  reasonNote: string,
  model: string
): ValidatedTriageResponse {
  const lower = message.toLowerCase();
  const numMatch = message.match(
    /(\d+)\s*(people|persons|log|residents|students|family|members|patients|लोग|सदस्य|मरीज|बच्चे)/i
  );
  const people = numMatch ? Math.max(1, Math.min(500, parseInt(numMatch[1], 10))) : 4;

  const hasVuln =
    /elderly|senior|baby|infant|child|kid|pregnant|patient|disabled|oxygen|dialysis|bacche|bujurg|bimaar|बच्च|बुजुर्ग|गर्भवती|मरीज|शिशु/.test(
      lower
    );
  const vulnerablePeople = hasVuln
    ? Math.min(people, Math.max(1, Math.round(people * 0.4)))
    : 0;

  const isCritical =
    /trapped|roof|drowning|oxygen|sweep|current|spark|shock|collapse|phanse|phase|chhat|bachao|फंसे|छत|डूब|करंट|मदद|तुरंत/.test(
      lower
    );
  const isHigh = /waist|chest|urgent|medical|pregnant|elderly|flooded|गहरा|गंभीर|अस्पताल/.test(
    lower
  );

  const urgency: SeverityLevel = isCritical
    ? "critical"
    : isHigh
    ? "high"
    : people >= 15
    ? "moderate"
    : "low";

  const needs: ReportNeed[] = [];
  if (/boat|raft|naav|नाव|कश्ती/.test(lower)) needs.push("boat");
  if (/evac|trapped|rescue|stranded|roof|phanse|phase|chhat|फंसे|छत|निकाल/.test(lower))
    needs.push("evacuation");
  if (
    /medical|doctor|ambulance|patient|oxygen|insulin|pregnan|injur|dawai|hospital|दवाई|मरीज|डॉक्टर|एम्बुलेंस|अस्पताल/.test(
      lower
    )
  ) {
    needs.push("medical");
  }
  if (/water|drinking|thirst|paani|pani|पानी|पेयजल/.test(lower)) needs.push("water");
  if (/food|ration|milk|formula|meal|khana|राशन|खाना|दूध/.test(lower)) needs.push("food");
  if (/shelter|camp|stay|आश्रय|शरण/.test(lower)) needs.push("shelter");
  if (/power|electric|shock|spark|tower|battery|bijli|बिजली|करंट/.test(lower))
    needs.push("power");
  if (needs.length === 0) needs.push("evacuation");

  const summary =
    message.length > 72 ? `${message.slice(0, 69)}...` : message;

  return {
    mode: "fallback",
    model,
    language: detectLanguage(message),
    people,
    vulnerablePeople,
    needs,
    urgency,
    possibleDuplicate: findSimpleDuplicate(message, existingReports),
    summary,
    note: reasonNote,
  };
}

function validateGeminiOutput(
  raw: unknown,
  fallback: ValidatedTriageResponse,
  validReportIds: Set<string>,
  model: string
): ValidatedTriageResponse {
  if (!raw || typeof raw !== "object") return fallback;
  const obj = raw as Record<string, unknown>;

  const lang = obj.language;
  const language: ValidatedTriageResponse["language"] =
    lang === "hindi" || lang === "english" || lang === "hinglish" || lang === "unknown"
      ? lang
      : fallback.language;

  const rawPeople = Number(obj.people);
  const people = Number.isFinite(rawPeople) && rawPeople >= 1
    ? Math.min(1000, Math.round(rawPeople))
    : fallback.people;

  const rawVuln = Number(obj.vulnerablePeople);
  const vulnerablePeople = Number.isFinite(rawVuln) && rawVuln >= 0
    ? Math.min(people, Math.round(rawVuln))
    : fallback.vulnerablePeople;

  const rawNeeds = Array.isArray(obj.needs) ? obj.needs : [];
  const needs = Array.from(
    new Set(
      rawNeeds.filter(
        (n): n is ReportNeed =>
          typeof n === "string" && (ALLOWED_NEEDS as readonly string[]).includes(n)
      )
    )
  );

  const rawUrgency = obj.urgency;
  const urgency: SeverityLevel =
    typeof rawUrgency === "string" &&
    (ALLOWED_URGENCY as readonly string[]).includes(rawUrgency)
      ? (rawUrgency as SeverityLevel)
      : fallback.urgency;

  let possibleDuplicate = fallback.possibleDuplicate;
  if (obj.possibleDuplicate && typeof obj.possibleDuplicate === "object") {
    const dup = obj.possibleDuplicate as Record<string, unknown>;
    const matched =
      typeof dup.matchedReportId === "string" && dup.matchedReportId.trim() !== ""
        ? dup.matchedReportId.trim()
        : null;
    const isValidMatch = matched !== null && validReportIds.has(matched);
    const isDuplicate = Boolean(dup.isDuplicate) && isValidMatch;
    possibleDuplicate = {
      isDuplicate,
      matchedReportId: isDuplicate ? matched : null,
      reason:
        typeof dup.reason === "string" && dup.reason.trim()
          ? dup.reason.trim()
          : isDuplicate
          ? `Matches existing report ${matched}.`
          : "No duplicate match detected.",
    };
  }

  const summary =
    typeof obj.summary === "string" && obj.summary.trim()
      ? obj.summary.trim().slice(0, 80)
      : fallback.summary;

  return {
    mode: "gemini",
    model,
    language,
    people,
    vulnerablePeople,
    needs: needs.length > 0 ? needs : fallback.needs,
    urgency,
    possibleDuplicate,
    summary,
    note: `Analyzed by ${model}. Verify before dispatch.`,
  };
}

export async function POST(req: Request) {
  let message = "";
  let zoneName = "Indore district";
  let existingReports: ExistingReportRef[] = [];

  try {
    const body = (await req.json()) as {
      message?: string;
      text?: string; // backwards compatibility
      zoneName?: string;
      existingReports?: ExistingReportRef[];
    };
    message = (body.message ?? body.text ?? "").trim();
    if (typeof body.zoneName === "string" && body.zoneName.trim()) {
      zoneName = body.zoneName.trim();
    }
    if (Array.isArray(body.existingReports)) {
      existingReports = body.existingReports
        .filter((r) => r && typeof r.id === "string" && typeof r.title === "string")
        .slice(0, 12);
    }
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!message) {
    return NextResponse.json({ error: "SOS message is required." }, { status: 400 });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

  if (!apiKey) {
    return NextResponse.json(
      ruleBasedFallback(
        message,
        existingReports,
        "GEMINI_API_KEY is not set — returned local Hindi/English/Hinglish fallback.",
        model
      )
    );
  }

  const fallback = ruleBasedFallback(
    message,
    existingReports,
    "Gemini request unavailable — returned local Hindi/English/Hinglish fallback.",
    model
  );
  const validReportIds = new Set(existingReports.map((r) => r.id));

  const existingSummary =
    existingReports.length > 0
      ? existingReports
          .map(
            (r) =>
              `- ${r.id}: ${r.title} (${r.peopleAffected ?? "?"} people)${
                r.description ? ` — ${r.description.slice(0, 110)}` : ""
              }`
          )
          .join("\n")
      : "None";

  const prompt = [
    `You are a flood rescue intake parser for ${zoneName}, Indore, India.`,
    "The SOS message may be in Hindi (Devanagari), English, or Hinglish (Hindi written in Latin letters).",
    "Extract accurate rescue triage fields and check whether it appears to be a duplicate of any existing report below.",
    "Never invent a matchedReportId that is not listed below. If not a duplicate, set isDuplicate=false and matchedReportId=\"\".",
    "",
    "Existing reports in this zone:",
    existingSummary,
    "",
    `Incoming SOS message: """${message}"""`,
  ].join("\n");

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
            responseSchema: RESPONSE_SCHEMA,
          },
        }),
        signal: AbortSignal.timeout(12000),
      }
    );

    if (!res.ok) {
      return NextResponse.json({
        ...fallback,
        note: `Gemini API returned HTTP ${res.status} — used local fallback safely.`,
      });
    }

    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return NextResponse.json(fallback);
    }

    const parsedJson = JSON.parse(rawText) as unknown;
    return NextResponse.json(
      validateGeminiOutput(parsedJson, fallback, validReportIds, model)
    );
  } catch {
    return NextResponse.json(fallback);
  }
}
