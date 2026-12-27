import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);

function loadTs(relPath) {
  const full = path.resolve(relPath);
  const src = fs.readFileSync(full, "utf8");
  const transpiled = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText;
  const mod = { exports: {} };
  const req = (id) => {
    if (id.startsWith("@/")) return loadTs(`src/${id.slice(2)}.ts`);
    return require(id);
  };
  new Function("require", "module", "exports", transpiled)(req, mod, mod.exports);
  return mod.exports;
}

const graph = loadTs("src/lib/region-graph.ts");
const {
  DEMO_REGION_POLYGONS,
  INITIAL_REGION_LINKS,
  findConnectedPath,
  getNeighbourIds,
} = graph;

// 1. All 8 demo regions have valid polygons and exist in link references
const regionIds = new Set(DEMO_REGION_POLYGONS.map((p) => p.zoneId));
assert.equal(regionIds.size, 8, "Expected 8 demo regions");
for (const link of INITIAL_REGION_LINKS) {
  assert.ok(regionIds.has(link.from), `Unknown from region ${link.from}`);
  assert.ok(regionIds.has(link.to), `Unknown to region ${link.to}`);
}

// 2. Same-region path returns 0 hops
const same = findConnectedPath("Z-01", "Z-01", INITIAL_REGION_LINKS);
assert.equal(same.reachable, true);
assert.equal(same.hops, 0);

// 3. Z-07 (Sirpur) has only unverified + blocked links initially => Cut off
const sirpur = findConnectedPath("Z-01", "Z-07", INITIAL_REGION_LINKS);
assert.equal(sirpur.reachable, false);
assert.equal(sirpur.statusText, "Cut off: needs boat or air");

// 4. Blocking direct Z-01 <-> Z-08 forces detour via Z-06
const linksBlockedDirect = INITIAL_REGION_LINKS.map((l) =>
  l.id === "L-1-8" ? { ...l, status: "blocked" } : l
);
const detour = findConnectedPath("Z-01", "Z-08", linksBlockedDirect);
assert.equal(detour.reachable, true);
assert.deepEqual(detour.pathZoneIds, ["Z-01", "Z-06", "Z-08"]);
assert.equal(detour.hops, 2);

// 5. Opening Z-07 <-> Z-01 reconnects Sirpur immediately
const linksReopened = INITIAL_REGION_LINKS.map((l) =>
  l.id === "L-7-1" ? { ...l, status: "open" } : l
);
const reconnected = findConnectedPath("Z-01", "Z-07", linksReopened);
assert.equal(reconnected.reachable, true);
assert.deepEqual(reconnected.pathZoneIds, ["Z-01", "Z-07"]);

// 6. Blocking all links around Z-05 cuts off Rau
const linksCutRau = INITIAL_REGION_LINKS.map((l) =>
  l.from === "Z-05" || l.to === "Z-05" ? { ...l, status: "blocked" } : l
);
const cutRau = findConnectedPath("Z-01", "Z-05", linksCutRau);
assert.equal(cutRau.reachable, false);
assert.equal(cutRau.statusText, "Cut off: needs boat or air");

// 7. Neighbour lookup includes blocked/unverified direct neighbours
const z7Neighbours = getNeighbourIds("Z-07", INITIAL_REGION_LINKS).sort();
assert.deepEqual(z7Neighbours, ["Z-01", "Z-05"]);

console.log("ALL 7 REGION GRAPH & PATHFINDING TESTS PASSED");
