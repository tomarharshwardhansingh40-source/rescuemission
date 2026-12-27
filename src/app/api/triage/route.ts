import { NextResponse } from "next/server";
import type { ReportNeed } from "@/types/rescue";

interface TriageResult {
  mode: "gemini" | "simulated_rules";
  title: string;
  peopleAffected: number;
  vulnerableCount: number;
  waterDepthCm: number;
  immediateLifeThreat: boolean;
  needs: ReportNeed[];
  rationale: string;
}

function ruleBasedExtract(text: string): TriageResult {
  const lower = text.toLowerCase();
  const numMatch = lower.match(/(\d+)\s*(people|persons|log|residents|students|family|members|patients)/);
  const peopleAffected = numMatch ? Math.max(1, parseInt(numMatch[1], 10)) : 4;

  const vulnMatches =
    /elderly|senior|baby|infant|child|pregnant|patient|disabled|oxygen|dialysis/.test(lower);
  const vulnerableCount = vulnMatches ? Math.min(peopleAffected, Math.max(1, Math.round(peopleAffected * 0.35))) : 0;

  const immediateLifeThreat =
    /trapped|roof|oxygen|drowning|sweep|current|spark|shock|collapse|urgent|help|critical|baby/.test(lower);

  const depthMatch = lower.match(/(\d+(?:\.\d+)?)\s*(ft|feet|m|meter|cm)/);
  let waterDepthCm = 60;
  if (depthMatch) {
    const val = parseFloat(depthMatch[1]);
    if (depthMatch[2] === "m" || depthMatch[2] === "meter") waterDepthCm = Math.round(val * 100);
    else if (depthMatch[2] === "ft" || depthMatch[2] === "feet") waterDepthCm = Math.round(val * 30.48);
    else waterDepthCm = Math.round(val);
  } else if (/waist/.test(lower)) {
    waterDepthCm = 110;
  } else if (/chest/.test(lower)) {
    waterDepthCm = 140;
  } else if (/knee/.test(lower)) {
    waterDepthCm = 55;
  }

  const needs: ReportNeed[] = [];
  if (/boat|raft|float|flooded lane|current/.test(lower)) needs.push("boat");
  if (/evac|trapped|rescue|stranded|roof/.test(lower)) needs.push("evacuation");
  if (/medical|doctor|ambulance|patient|oxygen|insulin|pregnan|injur/.test(lower)) needs.push("medical");
  if (/water|drinking|thirst|paani/.test(lower)) needs.push("water");
  if (/food|ration|milk|formula|meal/.test(lower)) needs.push("food");
  if (/shelter|camp|stay/.test(lower)) needs.push("shelter");
  if (/power|electric|shock|spark|tower|battery/.test(lower)) needs.push("power");
  if (needs.length === 0) needs.push("evacuation");

  const title =
    text.trim().length > 68 ? `${text.trim().slice(0, 65)}...` : text.trim() || "SOS Flood Report";

  return {
    mode: "simulated_rules",
    title,
    peopleAffected,
    vulnerableCount,
    waterDepthCm,
    immediateLifeThreat,
    needs,
    rationale:
      "Extracted using local deterministic keyword rules (set GEMINI_API_KEY to enable Gemini extraction).",
  };
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { text?: string };
    const text = (body.text ?? "").trim();
    if (!text) {
      return NextResponse.json({ error: "Report text is required." }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash";

    if (!apiKey) {
      return NextResponse.json(ruleBasedExtract(text));
    }

    const prompt = `Extract structured flood-rescue fields from this citizen/field SOS message in Indore, India. Respond ONLY with valid JSON matching keys: title (string, <=65 chars), peopleAffected (integer >=1), vulnerableCount (integer >=0), waterDepthCm (integer >=0), immediateLifeThreat (boolean), needs (array subset of ["boat","evacuation","medical","food","water","shelter","power"]), rationale (short string).\n\nMessage: """${text}"""`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json(ruleBasedExtract(text));
    }

    const data = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!raw) {
      return NextResponse.json(ruleBasedExtract(text));
    }

    const parsed = JSON.parse(raw) as Partial<TriageResult>;
    const allowedNeeds: ReportNeed[] = [
      "boat",
      "evacuation",
      "medical",
      "food",
      "water",
      "shelter",
      "power",
    ];
    const cleanNeeds = (parsed.needs ?? []).filter((n): n is ReportNeed =>
      allowedNeeds.includes(n as ReportNeed)
    );

    const fallback = ruleBasedExtract(text);
    return NextResponse.json({
      mode: "gemini",
      title: parsed.title || fallback.title,
      peopleAffected: Math.max(1, Number(parsed.peopleAffected) || fallback.peopleAffected),
      vulnerableCount: Math.max(0, Number(parsed.vulnerableCount) || fallback.vulnerableCount),
      waterDepthCm: Math.max(0, Number(parsed.waterDepthCm) || fallback.waterDepthCm),
      immediateLifeThreat:
        typeof parsed.immediateLifeThreat === "boolean"
          ? parsed.immediateLifeThreat
          : fallback.immediateLifeThreat,
      needs: cleanNeeds.length > 0 ? cleanNeeds : fallback.needs,
      rationale: parsed.rationale || `Extracted by ${model}. Verify before dispatch.`,
    } satisfies TriageResult);
  } catch {
    return NextResponse.json(ruleBasedExtract("SOS flood report"));
  }
}
