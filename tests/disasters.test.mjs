import { createRequire } from "module";
const require = createRequire(import.meta.url);
const assert = require("assert");
const path = require("path");
const fs = require("fs");
const ts = require("typescript");

function loadTs(relPath) {
  const full = path.join(process.cwd(), relPath);
  const src = fs.readFileSync(full, "utf8");
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  });
  const mod = { exports: {} };
  const customRequire = (id) => {
    if (id.startsWith("@/")) {
      const target = path.join("src", id.slice(2) + ".ts");
      return loadTs(target);
    }
    return require(id);
  };
  const fn = new Function("require", "module", "exports", outputText);
  fn(customRequire, mod, mod.exports);
  return mod.exports;
}

const { DISASTER_TYPES, DISASTER_CONFIGS, getDisasterScoringWeights } = loadTs(
  "src/lib/disasters.ts"
);
const { calculateZoneScore } = loadTs("src/lib/scoring.ts");

// 1. All 8 required disaster types exist
const expected = [
  "flood",
  "earthquake",
  "cyclone",
  "landslide",
  "fire",
  "building_collapse",
  "heatwave",
  "industrial_accident",
];
assert.deepStrictEqual(DISASTER_TYPES, expected);

// 2. Each disaster has questions, resource guidance, preferred resources, and weights summing to 1.0
for (const dt of DISASTER_TYPES) {
  const cfg = DISASTER_CONFIGS[dt];
  assert.ok(cfg.label && cfg.hindi, `Missing labels for ${dt}`);
  assert.ok(cfg.questions.length >= 2, `Expected >=2 questions for ${dt}`);
  assert.ok(cfg.preferredResources.length >= 3, `Expected >=3 preferred resources for ${dt}`);
  assert.ok(cfg.resourceGuidance.length > 10, `Missing guidance for ${dt}`);
  const sum = Object.values(cfg.scoringWeights).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(sum - 1) < 0.001, `Weights for ${dt} sum to ${sum}, expected 1.0`);
}

// 3. Fire weights threat higher than flood; heatwave weights vulnerable higher; landslide weights access higher
assert.ok(
  getDisasterScoringWeights("fire").immediateThreatToLife >
    getDisasterScoringWeights("flood").immediateThreatToLife
);
assert.ok(
  getDisasterScoringWeights("heatwave").vulnerablePeople >
    getDisasterScoringWeights("flood").vulnerablePeople
);
assert.ok(
  getDisasterScoringWeights("landslide").isolationAndAccess >
    getDisasterScoringWeights("flood").isolationAndAccess
);

// 4. calculateZoneScore explains non-flood disaster weights in reasons
const mockZone = {
  id: "Z-T",
  name: "Test Zone",
  wardRange: "Ward 1",
  center: { lat: 22.71, lng: 75.86 },
  radiusMeters: 500,
  populationAtRisk: 100,
  hazardSeverity: 60,
  forecastTrend: "steady",
  rainfallMmPerHr: 0,
  accessDifficulty: "moderate",
  accessScore: 50,
  accessNotes: "Test",
  minutesWithoutHelp: 30,
  isSilentZone: false,
  lastVerifiedAt: new Date().toISOString(),
};
const fireResult = calculateZoneScore(mockZone, [
  {
    id: "R-T1",
    zoneId: "Z-T",
    disasterType: "fire",
    title: "Warehouse fire",
    description: "Smoke visible",
    reporterName: "Demo",
    reporterPhone: "Demo",
    source: "app",
    location: { lat: 22.71, lng: 75.86 },
    landmark: "Test",
    peopleAffected: 10,
    vulnerableCount: 2,
    needs: ["evacuation", "medical"],
    waterDepthCm: 0,
    immediateLifeThreat: true,
    status: "verified",
    confidence: 95,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
]);
assert.strictEqual(fireResult.severity, "critical");
assert.ok(
  fireResult.scoreBreakdown.reasons.some((r) => r.includes("Fire priority weights")),
  "Expected Fire priority weights reason"
);

console.log("ALL 4 MULTI-DISASTER TESTS PASSED");
