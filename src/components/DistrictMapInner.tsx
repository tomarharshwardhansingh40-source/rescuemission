"use client";

import React, { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import Link from "next/link";
import {
  Circle,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
} from "react-leaflet";
import { NEED_LABELS, RESOURCE_TYPE_LABELS } from "@/lib/format";
import { PRIORITY_META, shortZoneLabel } from "@/lib/ui";
import type { DistrictMapProps } from "./DistrictMap";
import type { GeoPoint, ResourceType } from "@/types/rescue";

const INDORE_CENTER: [number, number] = [22.712, 75.862];

function FocusController({ center }: { center: GeoPoint | null }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.flyTo([center.lat, center.lng], 13.5, { duration: 0.45 });
    }
  }, [center, map]);
  return null;
}

function makeAreaTag(label: string, colorHex: string, selected: boolean) {
  const bg = selected ? "#14232B" : "#FFFFFF";
  const fg = selected ? "#FFFFFF" : colorHex;
  const border = selected ? "#14232B" : colorHex;
  return L.divIcon({
    className: "survey-zone-tag",
    html: `<div class="survey-zone-tag-inner" style="background:${bg};border:1.5px solid ${border};color:${fg};font-weight:700;font-size:11px;">${label}</div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function makeUnitIcon(type: ResourceType, status: string) {
  const bg =
    type === "shelter"
      ? "#14232B"
      : type === "boat" || type === "ambulance"
      ? "#2F6F8F"
      : type === "team"
      ? "#14232B"
      : "#4A5D67";
  const letter =
    type === "shelter"
      ? "H"
      : type === "boat"
      ? "B"
      : type === "ambulance"
      ? "A"
      : type === "team"
      ? "T"
      : "S";
  const opacity = status === "maintenance" ? "0.45" : "1";
  return L.divIcon({
    className: "survey-resource-pin",
    html: `<div style="width:18px;height:18px;background:${bg};opacity:${opacity};color:#FFFFFF;border:1px solid #FFFFFF;border-radius:2px;display:flex;align-items:center;justify-content:center;font-family:var(--font-barlow-condensed),sans-serif;font-size:11px;font-weight:700;">${letter}</div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

export default function DistrictMapInner({
  zones,
  problemAreas,
  resources,
  focusCenter,
  selectedAreaId,
  distanceKm,
}: DistrictMapProps) {
  const [showAreas, setShowAreas] = useState(true);
  const [showSilent, setShowSilent] = useState(true);
  const [showShelters, setShowShelters] = useState(true);
  const [showUnits, setShowUnits] = useState(true);

  const silentZones = useMemo(
    () => zones.filter((z) => z.isSilentZone || z.hazardSeverity >= 70),
    [zones]
  );
  const shelters = useMemo(
    () => resources.filter((r) => r.type === "shelter"),
    [resources]
  );
  const units = useMemo(
    () => resources.filter((r) => r.type !== "shelter"),
    [resources]
  );

  return (
    <div className="flex w-full flex-col overflow-hidden rounded-sm border border-rule bg-panel">
      {/* Flat layer toggle bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-panel px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 font-medium text-muted">Layers:</span>
          <button
            type="button"
            onClick={() => setShowAreas((v) => !v)}
            className={`rounded-sm border px-2.5 py-1 font-medium ${
              showAreas
                ? "border-critical bg-[#FBEAEA] text-critical"
                : "border-rule bg-panel text-muted hover:bg-canvas"
            }`}
          >
            Problem areas ({problemAreas.length})
          </button>
          <button
            type="button"
            onClick={() => setShowSilent((v) => !v)}
            className={`rounded-sm border px-2.5 py-1 font-medium ${
              showSilent
                ? "border-warning bg-[#FDF5E1] text-warning-ink"
                : "border-rule bg-panel text-muted hover:bg-canvas"
            }`}
          >
            Silent zones ({silentZones.length})
          </button>
          <button
            type="button"
            onClick={() => setShowShelters((v) => !v)}
            className={`rounded-sm border px-2.5 py-1 font-medium ${
              showShelters
                ? "border-ink bg-ink text-panel"
                : "border-rule bg-panel text-muted hover:bg-canvas"
            }`}
          >
            Shelters ({shelters.length})
          </button>
          <button
            type="button"
            onClick={() => setShowUnits((v) => !v)}
            className={`rounded-sm border px-2.5 py-1 font-medium ${
              showUnits
                ? "border-water bg-water text-panel"
                : "border-rule bg-panel text-muted hover:bg-canvas"
            }`}
          >
            Units ({units.length})
          </button>
        </div>
        <span className="text-[11px] tabular-nums text-muted">
          Cluster radius: {distanceKm} km
        </span>
      </div>

      {/* Large District Map — explicit height prevents Leaflet 0px flex collapse */}
      <div className="h-[440px] w-full sm:h-[540px] lg:h-[calc(100vh-210px)] lg:min-h-[480px]">
        <MapContainer
          center={focusCenter ? [focusCenter.lat, focusCenter.lng] : INDORE_CENTER}
          zoom={focusCenter ? 13.5 : 12.5}
          zoomSnap={0.5}
          scrollWheelZoom
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            className="survey-osm-tiles"
          />
          <FocusController center={focusCenter} />

          {/* Silent zones */}
          {showSilent &&
            silentZones.map((zone) => (
              <React.Fragment key={`s-${zone.id}`}>
                <Circle
                  center={[zone.center.lat, zone.center.lng]}
                  radius={zone.radiusMeters}
                  pathOptions={{
                    color: "#E8A317",
                    weight: 2,
                    dashArray: "6 6",
                    fillColor: "#E8A317",
                    fillOpacity: 0.12,
                  }}
                >
                  <Popup>
                    <div className="min-w-[190px] space-y-1 text-xs text-ink">
                      <p className="font-semibold text-warning-ink">
                        Silent hazard zone · Check required
                      </p>
                      <p className="font-semibold">{zone.name}</p>
                      <p className="text-muted">
                        Pop. at risk: {zone.populationAtRisk} · Wait{" "}
                        {zone.minutesWithoutHelp} min
                      </p>
                      <Link
                        href="/silent"
                        className="inline-block text-water underline"
                      >
                        Open silent zones page
                      </Link>
                    </div>
                  </Popup>
                </Circle>
              </React.Fragment>
            ))}

          {/* Grouped problem areas */}
          {showAreas &&
            problemAreas.map((area) => {
              const meta = PRIORITY_META[area.priority];
              const isSelected = area.id === selectedAreaId;
              return (
                <React.Fragment key={area.id}>
                  <Circle
                    center={[area.center.lat, area.center.lng]}
                    radius={area.radiusMeters}
                    pathOptions={{
                      color: isSelected ? "#14232B" : meta.barHex,
                      weight: isSelected ? 3 : 1.75,
                      fillColor: meta.barHex,
                      fillOpacity: isSelected ? 0.28 : 0.18,
                    }}
                  >
                    <Popup>
                      <div className="min-w-[200px] space-y-1 text-xs text-ink">
                        <p className="font-display font-bold text-muted">
                          {area.id} · {shortZoneLabel(area.zoneId)}
                        </p>
                        <p className="font-semibold">
                          {NEED_LABELS[area.problemType]} ({area.reportCount} report
                          {area.reportCount > 1 ? "s" : ""})
                        </p>
                        <p className="tabular-nums text-muted">
                          {area.peopleAffected} people affected · {meta.label}
                        </p>
                        <p className="text-ink">{area.nextAction}</p>
                        <Link
                          href={`/zones/${area.zoneId}`}
                          className="inline-block text-water underline"
                        >
                          Open {shortZoneLabel(area.zoneId)}
                        </Link>
                      </div>
                    </Popup>
                  </Circle>
                  {isSelected && (
                    <Marker
                      position={[area.center.lat, area.center.lng]}
                      zIndexOffset={1000}
                      icon={makeAreaTag(
                        `${NEED_LABELS[area.problemType]} · ${area.reportCount} · ${area.peopleAffected}p`,
                        meta.textHex,
                        true
                      )}
                    />
                  )}
                </React.Fragment>
              );
            })}

          {/* Shelters */}
          {showShelters &&
            shelters.map((sh) => (
              <Marker
                key={sh.id}
                position={[sh.location.lat, sh.location.lng]}
                zIndexOffset={300}
                icon={makeUnitIcon("shelter", sh.status)}
              >
                <Popup>
                  <div className="space-y-0.5 text-xs text-ink">
                    <p className="font-semibold">{sh.name}</p>
                    <p className="text-muted">
                      Shelter · Capacity {sh.capacity} {sh.capacityUnit}
                    </p>
                  </div>
                </Popup>
              </Marker>
            ))}

          {/* Units */}
          {showUnits &&
            units.map((u) => (
              <Marker
                key={u.id}
                position={[u.location.lat, u.location.lng]}
                zIndexOffset={220}
                icon={makeUnitIcon(u.type, u.status)}
              >
                <Popup>
                  <div className="space-y-0.5 text-xs text-ink">
                    <p className="font-semibold">{u.name}</p>
                    <p className="text-muted">
                      {RESOURCE_TYPE_LABELS[u.type]} ·{" "}
                      <span className="capitalize">{u.status.replace("_", " ")}</span>
                    </p>
                    <p className="text-muted">{u.baseName}</p>
                  </div>
                </Popup>
              </Marker>
            ))}
        </MapContainer>
      </div>

      {/* Simple text legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-rule bg-panel px-3 py-1.5 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5 text-ink">
          <span className="h-2.5 w-2.5 rounded-sm bg-critical" /> Critical area
        </span>
        <span className="inline-flex items-center gap-1.5 text-ink">
          <span className="h-2.5 w-2.5 rounded-sm bg-warning" /> High / silent zone
        </span>
        <span className="inline-flex items-center gap-1.5 text-ink">
          <span className="h-2.5 w-2.5 rounded-sm bg-water" /> Moderate / Boat / Ambulance
        </span>
        <span className="inline-flex items-center gap-1.5 text-ink">
          <span className="h-2.5 w-2.5 rounded-sm bg-ink" /> Shelter / Team
        </span>
      </div>
    </div>
  );
}
