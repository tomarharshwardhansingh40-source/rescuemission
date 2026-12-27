import { NextResponse } from "next/server";
import { isRequestFromOfficer } from "@/lib/officer-auth";
import {
  OFFICER_FUNCTION_DECLARATIONS,
  PUBLIC_FUNCTION_DECLARATIONS,
  buildOfficerFallback,
  detectsLifeRisk,
  detectsOtherPeoplesDataRequest,
  executeOfficerTool,
  executePublicTool,
  type HelpDeskMode,
  type OfficerSnapshot,
  type PendingAction,
} from "@/lib/helpdesk-tools";

// Simple in-memory rate limiter per IP (15 requests per 60s window)
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT = 15;
const rateBuckets = new Map<string, number[]>();

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const hits = (rateBuckets.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (hits.length >= RATE_LIMIT) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((RATE_WINDOW_MS - (now - hits[0])) / 1000)
    );
    rateBuckets.set(ip, hits);
    return { allowed: false, retryAfterSec };
  }
  hits.push(now);
  rateBuckets.set(ip, hits);
  return { allowed: true, retryAfterSec: 0 };
}

interface ChatTurn {
  role: "user" | "assistant";
  text: string;
}

interface GeminiPart {
  text?: string;
  functionCall?: { name: string; args?: Record<string, unknown> };
  functionResponse?: { name: string; response: Record<string, unknown> };
  thoughtSignature?: string;
}

interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

const OFFICER_SYSTEM = [
  "You are the RescueMission Help desk assistant for Indore district emergency officers.",
  "Supported disaster types: flood, earthquake, cyclone, landslide, fire, building collapse, heatwave, and industrial accident.",
  "Keep replies short, plain, and factual (max 4 short sentences, no emojis, no filler).",
  "Always call the provided app functions to read facts. NEVER invent numbers, distances, names, or ETAs.",
  "Only teams, boats, ambulances, supplies, and shelters exist in the inventory — if asked about helicopters or drones, say that data/unit is not available.",
  "If a zone or unit is not found or data is missing, state that plainly.",
  "Never say a silent zone is safe.",
  "Any dispatch or alert change must be proposed via suggest_allocation_and_route or draft_alert so the officer clicks Confirm.",
  "If the user asks something impossible or outside Indore demo data (like weather in another city or deleting complaints), decline plainly.",
].join(" ");

const PUBLIC_SYSTEM = [
  "You are the RescueMission public Help desk for Indore district emergency help.",
  "You support Hindi (Devanagari), English, and Hinglish — reply in the same language the user used.",
  "Supported disaster types: flood, earthquake, cyclone, landslide, fire, building collapse, heatwave, and industrial accident.",
  "Keep replies very short and calm (1 to 3 sentences, no emojis).",
  "STRICT PRIVACY: NEVER reveal other people's names, phone numbers, addresses, reports, or complaints. Refuse such requests plainly.",
  "If life is at risk, tell the person to call 112 FIRST.",
  "To take a help report, ask ONE question at a time until you know: (1) area from list_zone_names, (2) emergency type & what happened, and (3) how many people need help.",
  "Once you have those details, call prepare_help_report (including disasterType) so the user can confirm before submitting.",
].join(" ");

export async function POST(req: Request) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local";

  const rl = checkRateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        mode: "rate_limited",
        reply: `Too many requests. Please wait ${rl.retryAfterSec} seconds and try again.`,
        showCall112: false,
        pendingActions: [],
      },
      { status: 429 }
    );
  }

  let body: {
    mode?: HelpDeskMode;
    message?: string;
    history?: ChatTurn[];
    snapshot?: OfficerSnapshot;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const mode: HelpDeskMode = body.mode === "officer" ? "officer" : "public";
  const message = (body.message ?? "").trim().slice(0, 800);
  if (!message) {
    return NextResponse.json({ error: "Message is required." }, { status: 400 });
  }

  // Strictly block unauthenticated callers from officer Help desk tools & actions
  if (mode === "officer" && !(await isRequestFromOfficer(req))) {
    return NextResponse.json(
      {
        mode: "unauthorized",
        reply: "Officer login is required for officer Help desk actions.",
        showCall112: detectsLifeRisk(message),
        pendingActions: [],
      },
      { status: 401 }
    );
  }

  const showCall112 = detectsLifeRisk(message);
  const history = Array.isArray(body.history)
    ? body.history
        .filter(
          (t) =>
            t &&
            (t.role === "user" || t.role === "assistant") &&
            typeof t.text === "string"
        )
        .slice(-10)
    : [];

  // Server-enforced privacy guard in public mode (runs BEFORE calling Gemini)
  if (mode === "public" && detectsOtherPeoplesDataRequest(message)) {
    return NextResponse.json({
      mode: "server_guard",
      reply:
        "I cannot share other people's personal details, reports, or complaints. I can help you submit your own help request or tell you to use Track my report with your ID.",
      showCall112,
      pendingActions: [],
    });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const pendingActions: PendingAction[] = [];

  const officerSnapshot: OfficerSnapshot =
    mode === "officer" && body.snapshot && Array.isArray(body.snapshot.zones)
      ? {
          zones: body.snapshot.zones.slice(0, 12),
          reports: Array.isArray(body.snapshot.reports)
            ? body.snapshot.reports.slice(0, 120)
            : [],
          resources: Array.isArray(body.snapshot.resources)
            ? body.snapshot.resources.slice(0, 60)
            : [],
        }
      : { zones: [], reports: [], resources: [] };

  if (!apiKey) {
    const reply =
      mode === "officer"
        ? buildOfficerFallback(message, officerSnapshot, pendingActions, "GEMINI_API_KEY not set")
        : `${showCall112 ? "Call 112 immediately if life is at risk. " : ""}The AI helper is currently unavailable. Please use the I need help form directly to submit your report.`;
    return NextResponse.json({ mode: "fallback", reply, showCall112, pendingActions });
  }

  const tools = [
    {
      functionDeclarations:
        mode === "officer"
          ? OFFICER_FUNCTION_DECLARATIONS
          : PUBLIC_FUNCTION_DECLARATIONS,
    },
  ];

  const contents: GeminiContent[] = [
    ...history.map((turn) => ({
      role: turn.role === "assistant" ? ("model" as const) : ("user" as const),
      parts: [{ text: turn.text.slice(0, 600) }],
    })),
    { role: "user", parts: [{ text: message }] },
  ];

  try {
    for (let step = 0; step < 3; step++) {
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
            systemInstruction: {
              parts: [{ text: mode === "officer" ? OFFICER_SYSTEM : PUBLIC_SYSTEM }],
            },
            contents,
            tools,
            generationConfig: { temperature: 0.15, maxOutputTokens: 320 },
          }),
          signal: AbortSignal.timeout(12000),
        }
      );

      if (!res.ok) {
        const reply =
          mode === "officer"
            ? buildOfficerFallback(
                message,
                officerSnapshot,
                pendingActions,
                `HTTP ${res.status}`
              )
            : /[\u0900-\u097F]/.test(message)
            ? `${showCall112 ? "जान का खतरा हो तो तुरंत 112 पर कॉल करें। " : ""}AI सहायक अभी उपलब्ध नहीं है (HTTP ${res.status})। कृपया सीधे 'I need help' फॉर्म का उपयोग करें।`
            : `${showCall112 ? "Call 112 immediately if life is at risk. " : ""}The AI helper is temporarily unavailable (HTTP ${res.status}). Please use the I need help form directly.`;
        return NextResponse.json({
          mode: "fallback",
          reply,
          showCall112,
          pendingActions,
        });
      }

      const data = (await res.json()) as {
        candidates?: { content?: { role?: string; parts?: GeminiPart[] } }[];
      };
      const parts = data.candidates?.[0]?.content?.parts ?? [];
      const calls = parts.filter((p) => p.functionCall);

      if (calls.length === 0) {
        const text = parts
          .map((p) => p.text ?? "")
          .join("\n")
          .trim();
        return NextResponse.json({
          mode: "gemini",
          model,
          reply:
            text ||
            "I could not find enough data to answer that. Please ask about Indore flood zones or use the form directly.",
          showCall112,
          pendingActions,
        });
      }

      // Preserve exact model turn (including any thoughtSignature) per Gemini REST docs
      contents.push({ role: "model", parts });

      const responseParts: GeminiPart[] = calls.map((part) => {
        const fnName = part.functionCall!.name;
        const fnArgs = part.functionCall!.args ?? {};
        const result =
          mode === "officer"
            ? executeOfficerTool(fnName, fnArgs, officerSnapshot, pendingActions)
            : executePublicTool(fnName, fnArgs, pendingActions);
        return {
          functionResponse: {
            name: fnName,
            response: result,
          },
        };
      });

      contents.push({ role: "user", parts: responseParts });
    }

    return NextResponse.json({
      mode: "gemini",
      model,
      reply:
        "I prepared the requested action below. Please review and press Confirm to continue.",
      showCall112,
      pendingActions,
    });
  } catch {
    const reply =
      mode === "officer"
        ? buildOfficerFallback(message, officerSnapshot, pendingActions, "connection timeout")
        : `${showCall112 ? "Call 112 immediately if life is at risk. " : ""}The AI helper could not respond right now. Please use the I need help form directly.`;
    return NextResponse.json({
      mode: "fallback",
      reply,
      showCall112,
      pendingActions,
    });
  }
}
