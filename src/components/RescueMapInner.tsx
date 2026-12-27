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
import { Layers } from "lucide-react";
import { RESOURCE_TYPE_LABELS } from "@/lib/format";
import type { RescueMapProps } from "./RescueMap";
import type { ResourceType, SeverityLevel } from "@/types/rescue";

const INDORE_CENTER: [number, number] = [22.712, 75.864];

const ZONE_COLORS: Record<SeverityLevel, { stroke: string; fill: string }> = {
  critical: { stroke: "#f87171", fill: "#ef4444" },
  high: { stroke: "#fb923c", fill: "#f97316" },
  moderate: { stroke: "#facc15", fill: "#eab308" },
  low: { stroke: "#4ade80", fill: "#22c55e" },
};

const RESOURCE_BADGE_COLORS: Record<ResourceType, { bg: string; label: string }> = {
  team: { bg: "#38bdf8", label: "T" },
  boat: { bg: "#0ea5e9", label: "B" },
  ambulance: { bg: "#f43f5e", label: "A" },
  supply: { bg: "#10b981", label: "S" },
  shelter: { bg: "#a78bfa", label: "H" },
};

function FlyToZone({ center }: { center: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.flyTo(center, 13, { duration: 0.6 });
    }
  }, [center, map]);
  return null;
}

function makeZoneLabelIcon(
  id: string,
  score: number,
  severity: SeverityLevel,
  isSilent: boolean,
  selected: boolean
) {
  const stroke = ZONE_COLORS[severity].stroke;
  const bg = selected ? "#0f172a" : "rgba(15, 23, 42, 0.9)";
  const ring = selected ? `0 0 0 2px ${stroke}, 0 4px 14px rgba(0,0,0,0.6)` : "0 2px 8px rgba(0,0,0,0.5)";
  return L.divIcon({
    className: "custom-zone-label",
    html: `<div style="background:${bg};border:1.5px solid ${stroke};color:#f8fafc;box-shadow:${ring};white-space:nowrap;" class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
      <span style="color:#cbd5e1;font-family:monospace;">${id}</span>
      <span style="color:${stroke};font-weight:700;font-family:monospace;">${score}</span>
      ${isSilent ? '<span style="color:#fbbf24;font-weight:800;">!</span>' : ""}
    </div>`,
    iconSize: [64, 24],
    iconAnchor: [32, 12],
  });
}

function makeReportIcon(lifeThreat: boolean, status: string) {
  const color = lifeThreat
    ? "#ef4444"
    : status === "verified"
    ? "#38bdf8"
    : status === "duplicate"
    ? "#c084fc"
    : "#f59e0b";
  return L.divIcon({
    className: "custom-report-marker",
    html: `<div class="relative flex h-3.5 w-3.5 items-center justify-center ${
      lifeThreat ? "marker-pulse" : ""
    }">
      <span style="background:${color};border:1.5px solid #0f172a;box-shadow:0 1px 4px rgba(0,0,0,.6);" class="block h-3 w-3 rounded-full"></span>
    </div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });
}

function makeResourceIcon(type: ResourceType, status: string) {
  const cfg = RESOURCE_BADGE_COLORS[type];
  const opacity = status === "maintenance" ? "0.5" : "1";
  return L.divIcon({
    className: "custom-resource-marker",
    html: `<div style="background:${cfg.bg};opacity:${opacity};border:1.5px solid #0f172a;color:#070c17;font-size:10px;font-weight:800;box-shadow:0 2px 6px rgba(0,0,0,0.55);" class="flex h-5 w-5 items-center justify-center rounded">${cfg.label}</div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
}

export default function RescueMapInner({
  zones,
  reports,
  resources,
  selectedZoneId,
  onSelectZone,
  heightClassName = "h-[540px]",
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
    <div className="relative flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-lg">
      {/* Compact Layer Toggles */}
      <div className="absolute right-3 top-3 z-[30] flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950/90 p-1 shadow-lg backdrop-blur">
        <span className="inline-flex items-center gap-1 px-1.5 text-[10px] font-medium text-slate-400">
          <Layers className="h-3 w-3" />
        </span>
        <button
          type="button"
          onClick={() => setShowReports((v) => !v)}
          className={`rounded px-2 py-1 text-[10px] font-semibold transition ${
            showReports
              ? "bg-sky-500 text-slate-950"
              : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          }`}
        >
          Reports ({activeReports.length})
        </button>
        <button
          type="button"
          onClick={() => setShowResources((v) => !v)}
          className={`rounded px-2 py-1 text-[10px] font-semibold transition ${
            showResources
              ? "bg-emerald-500 text-slate-950"
              : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          }`}
        >
          Units ({resources.length})
        </button>
      </div>

      {/* Map */}
      <div className={`w-full ${heightClassName}`}>
        <MapContainer
          center={INDORE_CENTER}
          zoom={12}
          scrollWheelZoom
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            className="dark-osm-tiles"
          />
          <FlyToZone center={selectedCenter} />

          {zones.map((zone) => {
            const colors = ZONE_COLORS[zone.severity];
            const isSelected = zone.id === selectedZoneId;
            return (
              <React.Fragment key={zone.id}>
                <Circle
                  center={[zone.center.lat, zone.center.lng]}
                  radius={zone.radiusMeters}
                  pathOptions={{
                    color: colors.stroke,
                    weight: isSelected ? 3 : zone.isSilentZone ? 2.5 : 1.75,
                    dashArray: zone.isSilentZone ? "6 6" : undefined,
                    fillColor: colors.fill,
                    fillOpacity: isSelected ? 0.34 : 0.2,
                  }}
                  eventHandlers={{
                    click: () => onSelectZone(zone.id),
                  }}
                />
                <Marker
                  position={[zone.center.lat, zone.center.lng]}
                  icon={makeZoneLabelIcon(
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
                icon={makeReportIcon(report.immediateLifeThreat, report.status)}
                eventHandlers={{
                  click: () => onSelectZone(report.zoneId),
                }}
              >
                <Popup>
                  <div className="min-w-[195px] space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold text-slate-400">
                        {report.id} · {report.source.toUpperCase()}
                      </span>
                      {report.immediateLifeThreat && (
                        <span className="rounded bg-red-600 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                          Life Threat
                        </span>
                      )}
                    </div>
                    <p className="font-semibold text-slate-100">{report.title}</p>
                    <p className="text-[11px] text-slate-400">{report.landmark}</p>
                    <p className="text-[11px] text-slate-300">
                      {report.peopleAffected} affected · {report.vulnerableCount} vulnerable ·{" "}
                      {(report.waterDepthCm / 100).toFixed(1)} m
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
                icon={makeResourceIcon(res.type, res.status)}
              >
                <Popup>
                  <div className="min-w-[180px] space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold text-slate-400">
                        {res.callsign}
                      </span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-200">
                        {RESOURCE_TYPE_LABELS[res.type]}
                      </span>
                    </div>
                    <p className="font-semibold text-slate-100">{res.name}</p>
                    <p className="text-[11px] text-slate-400">{res.baseName}</p>
                    <p className="text-[11px] text-slate-300">
                      Status: <strong className="capitalize">{res.status.replace("_", " ")}</strong>
                    </p>
                  </div>
                </Popup>
              </Marker>
            ))}
        </MapContainer>
      </div>

      {/* Priority Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-slate-950/90 px-3.5 py-2 text-[11px] text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Critical
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> High
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" /> Moderate
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Low
          </span>
          <span className="inline-flex items-center gap-1.5 border-l border-slate-800 pl-3">
            <span className="h-3 w-3 rounded-full border-2 border-dashed border-orange-400" />
            Silent Zone
          </span>
        </div>
        <span className="text-[10px] text-slate-500">Click any zone to inspect</span>
      </div>
    </div>
  );
}
