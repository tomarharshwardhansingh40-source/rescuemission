"use client";

import React, { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import {
  Circle,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import { RESOURCE_TYPE_LABELS } from "@/lib/format";
import type { RescueMapProps } from "./RescueMap";
import type { ResourceType, SeverityLevel } from "@/types/rescue";

// Framed tightly on Indore urban flood zones so labels spread clearly
const INDORE_CENTER: [number, number] = [22.712, 75.862];

const MAP_PRIORITY_COLORS: Record<
  SeverityLevel,
  { stroke: string; fill: string; text: string; label: string }
> = {
  critical: { stroke: "#C62828", fill: "#C62828", text: "#C62828", label: "Critical" },
  high: { stroke: "#E8A317", fill: "#E8A317", text: "#8C5E00", label: "High" },
  moderate: { stroke: "#2F6F8F", fill: "#2F6F8F", text: "#2F6F8F", label: "Moderate" },
  low: { stroke: "#4A5D67", fill: "#4A5D67", text: "#4A5D67", label: "Low" },
};

const RESOURCE_BADGES: Record<ResourceType, { bg: string; label: string }> = {
  team: { bg: "#14232B", label: "T" },
  boat: { bg: "#2F6F8F", label: "B" },
  ambulance: { bg: "#2F6F8F", label: "A" },
  supply: { bg: "#4A5D67", label: "S" },
  shelter: { bg: "#14232B", label: "H" },
};

function FlyToZone({ center }: { center: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.flyTo(center, 13.5, { duration: 0.45 });
    }
  }, [center, map]);
  return null;
}

function makeZoneTagIcon(
  id: string,
  score: number,
  severity: SeverityLevel,
  isSilent: boolean,
  selected: boolean
) {
  const c = MAP_PRIORITY_COLORS[severity];
  const border = selected ? "#14232B" : c.stroke;
  const borderWidth = selected ? "2px" : "1.5px";
  const bg = selected ? "#14232B" : "#FFFFFF";
  const idColor = selected ? "#FFFFFF" : "#14232B";
  const metaColor = selected ? "#FFFFFF" : c.text;
  const zoneNum = id.replace(/^Z-0?/, "Z");
  const checkChip = isSilent
    ? `<span style="color:#8C5E00;background:#FDF5E1;border:1px solid #E8A317;padding:0 3px;font-size:10px;font-weight:600;border-radius:2px;">Check</span>`
    : "";

  return L.divIcon({
    className: "survey-zone-tag",
    html: `<div class="survey-zone-tag-inner" style="background:${bg};border:${borderWidth} solid ${border};">
      <span style="color:${idColor};font-weight:700;font-size:12px;">${zoneNum}</span>
      <span style="color:${metaColor};font-weight:700;font-size:12px;">${score}</span>
      <span style="color:${metaColor};font-weight:600;font-size:11px;">${c.label}</span>
      ${checkChip}
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function makeReportDotIcon(lifeThreat: boolean, status: string) {
  const color = lifeThreat
    ? "#C62828"
    : status === "verified"
    ? "#2F6F8F"
    : status === "duplicate"
    ? "#4A5D67"
    : "#E8A317";
  return L.divIcon({
    className: "survey-report-dot",
    html: `<span style="display:block;width:8px;height:8px;border-radius:2px;background:${color};border:1px solid #FFFFFF;outline:1px solid #14232B;"></span>`,
    iconSize: [8, 8],
    iconAnchor: [4, 4],
  });
}

function makeResourceSquareIcon(type: ResourceType, status: string) {
  const cfg = RESOURCE_BADGES[type];
  const opacity = status === "maintenance" ? "0.45" : "1";
  const ring =
    status === "en_route" || status === "deployed"
      ? "outline:2px solid #2F6F8F;outline-offset:1px;"
      : "";
  return L.divIcon({
    className: "survey-resource-pin",
    html: `<div style="width:16px;height:16px;background:${cfg.bg};opacity:${opacity};color:#FFFFFF;border:1px solid #FFFFFF;${ring}border-radius:2px;display:flex;align-items:center;justify-content:center;font-family:var(--font-barlow-condensed),system-ui,sans-serif;font-size:10px;font-weight:700;">${cfg.label}</div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

export default function RescueMapInner({
  zones,
  reports,
  resources,
  selectedZoneId,
  onSelectZone,
  heightClassName = "h-[46vh] min-h-[300px] lg:h-full",
}: RescueMapProps) {
  const [showReports, setShowReports] = useState(true);
  const [showResources, setShowResources] = useState(true);

  const selectedCenter = useMemo<[number, number] | null>(() => {
    if (!selectedZoneId) return null;
    const z = zones.find((item) => item.id === selectedZoneId);
    return z ? [z.center.lat, z.center.lng] : null;
  }, [selectedZoneId, zones]);

  const activeReports = useMemo(
    () => reports.filter((r) => r.status !== "merged"),
    [reports]
  );

  return (
    <div className="relative flex h-full w-full min-w-0 flex-col overflow-hidden bg-[#DFE6E9]">
      {/* Layer controls strip (flat, crisp, no blur) */}
      <div className="absolute right-2 top-2 z-[30] flex max-w-[calc(100%-56px)] flex-wrap items-center gap-1 rounded-sm border border-rule bg-panel p-0.5">
        <button
          type="button"
          onClick={() => setShowReports((v) => !v)}
          className={`rounded-sm border px-2 py-1 text-[11px] font-medium transition-colors ${
            showReports
              ? "border-water bg-water text-panel"
              : "border-transparent text-muted hover:bg-canvas hover:text-ink"
          }`}
        >
          Reports ({activeReports.length})
        </button>
        <button
          type="button"
          onClick={() => setShowResources((v) => !v)}
          className={`rounded-sm border px-2 py-1 text-[11px] font-medium transition-colors ${
            showResources
              ? "border-ink bg-ink text-panel"
              : "border-transparent text-muted hover:bg-canvas hover:text-ink"
          }`}
        >
          Units ({resources.length})
        </button>
      </div>

      {/* Map canvas */}
      <div className={`w-full min-w-0 ${heightClassName}`}>
        <MapContainer
          center={INDORE_CENTER}
          zoom={12.5}
          zoomSnap={0.5}
          scrollWheelZoom
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            className="survey-osm-tiles"
          />
          <FlyToZone center={selectedCenter} />

          {zones.map((zone) => {
            const c = MAP_PRIORITY_COLORS[zone.severity];
            const isSelected = zone.id === selectedZoneId;
            return (
              <React.Fragment key={zone.id}>
                <Circle
                  center={[zone.center.lat, zone.center.lng]}
                  radius={zone.radiusMeters}
                  pathOptions={{
                    color: isSelected ? "#14232B" : c.stroke,
                    weight: isSelected ? 2.5 : zone.isSilentZone ? 2 : 1.5,
                    dashArray: zone.isSilentZone ? "5 5" : undefined,
                    fillColor: c.fill,
                    fillOpacity: isSelected ? 0.25 : zone.severity === "critical" ? 0.16 : 0.1,
                  }}
                  eventHandlers={{
                    click: () => onSelectZone(zone.id),
                  }}
                />
                {/* High zIndexOffset keeps zone tags crisp and legible above pins */}
                <Marker
                  position={[zone.center.lat, zone.center.lng]}
                  zIndexOffset={isSelected ? 1000 : zone.severity === "critical" ? 800 : 600}
                  icon={makeZoneTagIcon(
                    zone.id,
                    zone.score,
                    zone.severity,
                    zone.isSilentZone,
                    isSelected
                  )}
                  eventHandlers={{
                    click: () => onSelectZone(zone.id),
                  }}
                />
              </React.Fragment>
            );
          })}

          {showReports &&
            activeReports.map((report) => (
              <Marker
                key={report.id}
                position={[report.location.lat, report.location.lng]}
                zIndexOffset={150}
                icon={makeReportDotIcon(report.immediateLifeThreat, report.status)}
                eventHandlers={{
                  click: () => onSelectZone(report.zoneId),
                }}
              >
                <Popup>
                  <div className="min-w-[180px] space-y-1 text-xs text-ink">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xs font-semibold tabular-nums text-muted">
                        {report.id} · {report.source}
                      </span>
                      {report.immediateLifeThreat && (
                        <span className="rounded-sm border border-critical bg-critical px-1.5 py-0.5 text-[11px] font-semibold text-panel">
                          Life threat
                        </span>
                      )}
                    </div>
                    <p className="font-semibold leading-snug">{report.title}</p>
                    <p className="text-muted">{report.landmark}</p>
                    <p className="tabular-nums text-ink">
                      {report.peopleAffected} people · {report.vulnerableCount} vulnerable ·{" "}
                      {(report.waterDepthCm / 100).toFixed(1)} m water
                    </p>
                  </div>
                </Popup>
              </Marker>
            ))}

          {showResources &&
            resources.map((res) => (
              <Marker
                key={res.id}
                position={[res.location.lat, res.location.lng]}
                zIndexOffset={220}
                icon={makeResourceSquareIcon(res.type, res.status)}
              >
                <Popup>
                  <div className="min-w-[170px] space-y-1 text-xs text-ink">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-semibold tabular-nums text-muted">
                        {res.callsign}
                      </span>
                      <span className="rounded-sm border border-rule bg-canvas px-1.5 py-0.5 text-[11px] text-ink">
                        {RESOURCE_TYPE_LABELS[res.type]}
                      </span>
                    </div>
                    <p className="font-semibold">{res.name}</p>
                    <p className="text-muted">{res.baseName}</p>
                    <p>
                      Status:{" "}
                      <strong className="capitalize">
                        {res.status.replace("_", " ")}
                      </strong>
                    </p>
                  </div>
                </Popup>
              </Marker>
            ))}
        </MapContainer>
      </div>

      {/* Survey Map Legend Bar */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-rule bg-panel px-3 py-1.5 text-[11px] text-muted sm:text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5 text-ink">
            <span className="h-2.5 w-2.5 rounded-sm bg-critical" />
            Critical
          </span>
          <span className="inline-flex items-center gap-1.5 text-ink">
            <span className="h-2.5 w-2.5 rounded-sm bg-warning" />
            High
          </span>
          <span className="inline-flex items-center gap-1.5 text-ink">
            <span className="h-2.5 w-2.5 rounded-sm bg-water" />
            Moderate
          </span>
          <span className="inline-flex items-center gap-1.5 text-ink">
            <span className="h-2.5 w-2.5 rounded-sm bg-muted" />
            Low
          </span>
          <span className="inline-flex items-center gap-1.5 text-ink">
            <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-warning" />
            Silent zone
          </span>
        </div>
        <div className="hidden items-center gap-2 text-[11px] text-muted md:flex">
          <span>T Team</span>
          <span>B Boat</span>
          <span>A Ambulance</span>
          <span>S Supply</span>
          <span>H Shelter</span>
        </div>
      </div>
    </div>
  );
}
