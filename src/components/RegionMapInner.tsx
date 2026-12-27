"use client";

import React, { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polygon,
  Polyline,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import {
  DEMO_REGION_POLYGONS,
  INITIAL_REGION_LINKS,
  findNearestUnitAndPath,
  getNeighbourIds,
  type LinkStatus,
  type RegionLink,
} from "@/lib/region-graph";
import { PRIORITY_META, shortZoneLabel } from "@/lib/ui";
import { SEMANTIC_COLORS } from "@/lib/color-tokens";
import { RESOURCE_TYPE_LABELS } from "@/lib/format";
import type { RegionMapProps } from "./RegionMap";
import type { GeoPoint } from "@/types/rescue";

const INDORE_CENTER: [number, number] = [22.708, 75.862];

const LINK_STYLE: Record<
  LinkStatus,
  { color: string; dashArray?: string; label: string; weight: number }
> = {
  open: { color: SEMANTIC_COLORS.resolvedSolid, label: "Open", weight: 2.8 },
  blocked: { color: SEMANTIC_COLORS.criticalSolid, dashArray: "6 5", label: "Blocked", weight: 2.8 },
  unverified: { color: SEMANTIC_COLORS.unverifiedSolid, dashArray: "2 6", label: "Unverified", weight: 2.8 },
};

function ZoomWatcher({ onZoom }: { onZoom: (z: number) => void }) {
  const map = useMapEvents({
    zoomend: () => onZoom(map.getZoom()),
  });
  useEffect(() => {
    onZoom(map.getZoom());
  }, [map, onZoom]);
  return null;
}

function PanToCenter({
  center,
  zoom = 12.5,
}: {
  center: GeoPoint | null;
  zoom?: number;
}) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.flyTo([center.lat, center.lng], zoom, { duration: 0.4 });
    }
  }, [center, zoom, map]);
  return null;
}

function getPolygonCentroid(vertices: [number, number][]): [number, number] {
  if (vertices.length === 0) return INDORE_CENTER;
  let lat = 0;
  let lng = 0;
  for (const [y, x] of vertices) {
    lat += y;
    lng += x;
  }
  return [lat / vertices.length, lng / vertices.length];
}

function FitPolygonsOnMount({
  enabled,
}: {
  enabled: boolean;
}) {
  const map = useMap();
  const fittedRef = React.useRef(false);
  useEffect(() => {
    if (!enabled || fittedRef.current) return;
    fittedRef.current = true;
    const allPts: [number, number][] = DEMO_REGION_POLYGONS.flatMap((p) => p.vertices);
    if (allPts.length > 0) {
      map.fitBounds(L.latLngBounds(allPts), {
        padding: [28, 28],
        maxZoom: 12.5,
      });
    }
  }, [enabled, map]);
  return null;
}

function makeRegionLabel(
  zoneId: string,
  name: string,
  priorityLabel: string,
  colorHex: string,
  isSelected: boolean,
  isFaded: boolean,
  showName: boolean,
  compactCodeOnly: boolean
) {
  const shortNum = zoneId.replace(/^Z-0?/, "Z");
  const shortName = name.split("&")[0].split("/")[0].trim();
  const bg = isSelected ? SEMANTIC_COLORS.accentSolid : SEMANTIC_COLORS.bgSurface;
  const fg = isSelected ? SEMANTIC_COLORS.textOnAccent : colorHex;
  const titleColor = isSelected ? SEMANTIC_COLORS.textOnAccent : SEMANTIC_COLORS.textPrimary;
  const opacity = isFaded ? 0.3 : 1;

  if (compactCodeOnly && !isSelected) {
    return L.divIcon({
      className: "survey-zone-tag",
      html: `<div class="survey-zone-tag-inner" style="transform:translate(-50%,-50%);background:${bg};border:1.5px solid ${SEMANTIC_COLORS.borderStrong};opacity:${opacity};padding:1px 5px;white-space:nowrap;">
        <span style="font-weight:800;font-size:10px;color:${fg};">${shortNum}</span>
      </div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
  }

  if (!showName) {
    return L.divIcon({
      className: "survey-zone-tag",
      html: `<div class="survey-zone-tag-inner" style="transform:translate(-50%,-50%);background:${bg};border:${
        isSelected ? "2px" : "1.5px"
      } solid ${SEMANTIC_COLORS.borderStrong};opacity:${opacity};padding:2px 6px;gap:4px;align-items:center;white-space:nowrap;">
        <span style="font-weight:800;font-size:11px;color:${titleColor};">${shortNum}</span>
        <span style="font-weight:700;font-size:10px;color:${fg};">${priorityLabel}</span>
      </div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
  }

  return L.divIcon({
    className: "survey-zone-tag",
    html: `<div class="survey-zone-tag-inner" style="transform:translate(-50%,-50%);background:${bg};border:${
      isSelected ? "2px" : "1.5px"
    } solid ${SEMANTIC_COLORS.borderStrong};opacity:${opacity};padding:3px 7px;gap:2px;flex-direction:column;align-items:flex-start;white-space:nowrap;">
      <div style="display:flex;align-items:center;gap:5px;">
        <span style="font-weight:800;font-size:12px;color:${titleColor};">${shortNum}</span>
        <span style="font-weight:700;font-size:11px;color:${fg};">${priorityLabel}</span>
      </div>
      <span style="font-weight:600;font-size:11px;color:${titleColor};line-height:1.1;">${shortName}</span>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

const SHORT_REGION_NAMES: Record<string, string> = {
  "Z-01": "Rajwada",
  "Z-02": "Khajrana",
  "Z-03": "Bhawarkua",
  "Z-04": "Pipliyahana",
  "Z-05": "Rau Bypass",
  "Z-06": "Vijay Nagar",
  "Z-07": "Sirpur",
  "Z-08": "Palasia",
};

function makeLinkLabelIcon(status: LinkStatus, faded: boolean) {
  const text = status === "blocked" ? "Blocked" : "Unverified";
  const color =
    status === "blocked" ? SEMANTIC_COLORS.criticalSolid : SEMANTIC_COLORS.unverifiedSolid;
  const bg =
    status === "blocked" ? SEMANTIC_COLORS.criticalSubtle : SEMANTIC_COLORS.bgSurface;
  const border =
    status === "blocked" ? SEMANTIC_COLORS.criticalSolid : SEMANTIC_COLORS.unverifiedSolid;
  return L.divIcon({
    className: "survey-zone-tag",
    html: `<div style="transform:translate(-50%,-50%);background:${bg};border:1px solid ${border};color:${color};font-size:9px;font-weight:700;padding:0px 3px;line-height:1.3;border-radius:2px;white-space:nowrap;opacity:${
      faded ? 0.25 : 1
    };">${text}</div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export default function RegionMapInner({
  variant = "full",
  zones,
  reports = [],
  resources = [],
  selectedZoneId = null,
  onSelectZone,
  focusZoneId,
  focusCenter = null,
  heightClassName,
  showInspector = true,
  showLinkControls = false,
}: RegionMapProps) {
  const isMini = variant === "mini";

  const [viewMode, setViewMode] = useState<"map" | "connections">("map");
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(
    isMini ? focusZoneId ?? null : selectedZoneId
  );
  const [links, setLinks] = useState<RegionLink[]>(INITIAL_REGION_LINKS);
  const [zoom, setZoom] = useState(isMini ? 11.8 : 11.8);
  const [osrmRoutes, setOsrmRoutes] = useState<
    Array<{
      id: string;
      label: string;
      distanceKm: number;
      durationMin: number;
      coordinates: [number, number][];
      statusLabel: string;
    }>
  >([]);
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(null);
  const [osrmLoading, setOsrmLoading] = useState(false);
  const [osrmMessage, setOsrmMessage] = useState<string | null>(null);

  const activeId = isMini
    ? focusZoneId ?? null
    : selectedZoneId !== undefined && onSelectZone
    ? selectedZoneId
    : internalSelectedId;

  const selectRegion = (id: string) => {
    if (isMini) return;
    if (onSelectZone) onSelectZone(id);
    else setInternalSelectedId(id);
  };

  const zoneById = useMemo(() => new Map(zones.map((z) => [z.id, z])), [zones]);
  const polyById = useMemo(
    () => new Map(DEMO_REGION_POLYGONS.map((p) => [p.zoneId, p])),
    []
  );
  const centroidById = useMemo(
    () =>
      new Map(
        DEMO_REGION_POLYGONS.map((p) => [p.zoneId, getPolygonCentroid(p.vertices)])
      ),
    []
  );

  const activeNeighbours = useMemo(
    () => (activeId ? new Set(getNeighbourIds(activeId, links)) : new Set<string>()),
    [activeId, links]
  );

  const activeZone = activeId ? zoneById.get(activeId) ?? null : null;

  const unitInfo = useMemo(() => {
    if (!activeZone || resources.length === 0) return null;
    return findNearestUnitAndPath(activeZone, zones, resources, links);
  }, [activeZone, zones, resources, links]);

  // Clear stale OSRM routes whenever the active region changes
  useEffect(() => {
    setOsrmRoutes([]);
    setSelectedRouteId(null);
    setOsrmMessage(null);
  }, [activeId]);

  const loadOsrmRoutes = async () => {
    if (!activeZone || !unitInfo?.unit) return;
    setOsrmLoading(true);
    setOsrmMessage(null);
    try {
      const qs = new URLSearchParams({
        fromLat: String(unitInfo.unit.location.lat),
        fromLng: String(unitInfo.unit.location.lng),
        toLat: String(activeZone.center.lat),
        toLng: String(activeZone.center.lng),
      });
      const res = await fetch(`/api/routes?${qs.toString()}`);
      const data = await res.json();
      const loaded = Array.isArray(data?.routes) ? data.routes.slice(0, 3) : [];
      setOsrmRoutes(loaded);
      setSelectedRouteId(loaded[0]?.id ?? null);
      setOsrmMessage(
        data?.message ??
          "All OSRM road routes are unverified. Confirm safety before dispatch."
      );
    } catch {
      setOsrmRoutes([]);
      setSelectedRouteId(null);
      setOsrmMessage(
        "Could not reach live OSRM routing right now. No fake routes generated."
      );
    } finally {
      setOsrmLoading(false);
    }
  };

  const pathEdges = useMemo(() => {
    const set = new Set<string>();
    if (!unitInfo?.path.reachable) return set;
    const ids = unitInfo.path.pathZoneIds;
    for (let i = 0; i < ids.length - 1; i++) {
      const a = ids[i];
      const b = ids[i + 1];
      set.add(`${a}|${b}`);
      set.add(`${b}|${a}`);
    }
    return set;
  }, [unitInfo]);

  const cycleLinkStatus = (linkId: string) => {
    setLinks((prev) =>
      prev.map((l) => {
        if (l.id !== linkId) return l;
        const next: LinkStatus =
          l.status === "open"
            ? "blocked"
            : l.status === "blocked"
            ? "unverified"
            : "open";
        return { ...l, status: next };
      })
    );
  };

  const activeLinksForSelection = useMemo(() => {
    if (!activeId) return [];
    return links.filter((l) => l.from === activeId || l.to === activeId);
  }, [activeId, links]);

  // Mini map: show only the focus region and its direct neighbours
  const visiblePolygons = useMemo(() => {
    if (!isMini || !activeId) return DEMO_REGION_POLYGONS;
    return DEMO_REGION_POLYGONS.filter(
      (p) => p.zoneId === activeId || activeNeighbours.has(p.zoneId)
    );
  }, [isMini, activeId, activeNeighbours]);

  const visibleLinks = useMemo(() => {
    if (!isMini || !activeId) return links;
    return links.filter((l) => l.from === activeId || l.to === activeId);
  }, [isMini, activeId, links]);

  const miniCenter = useMemo<[number, number]>(() => {
    if (activeZone) return [activeZone.center.lat, activeZone.center.lng];
    return INDORE_CENTER;
  }, [activeZone]);

  // Markers stay hidden at overview zoom to avoid clutter; appear when zoomed in >= 13
  const showDetailMarkers = !isMini && zoom >= 13;

  // --- MINI VARIANT ---
  if (isMini) {
    return (
      <div className="pointer-events-none h-full w-full overflow-hidden border-b border-rule bg-sand">
        <MapContainer
          center={miniCenter}
          zoom={11.5}
          dragging={false}
          scrollWheelZoom={false}
          doubleClickZoom={false}
          zoomControl={false}
          touchZoom={false}
          boxZoom={false}
          keyboard={false}
          attributionControl={false}
          className="h-full w-full"
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            className="survey-osm-tiles"
          />
          {visiblePolygons.map((poly) => {
            const z = zoneById.get(poly.zoneId);
            if (!z) return null;
            const meta = PRIORITY_META[z.severity];
            const isFocus = poly.zoneId === activeId;
            return (
              <Polygon
                key={poly.zoneId}
                positions={poly.vertices}
                pathOptions={{
                  color: SEMANTIC_COLORS.borderStrong,
                  weight: isFocus ? 2.5 : 1.25,
                  fillColor: meta.barHex,
                  fillOpacity: isFocus ? 0.42 : 0.25,
                }}
              />
            );
          })}
          {visibleLinks.map((link) => {
            const a = centroidById.get(link.from);
            const b = centroidById.get(link.to);
            if (!a || !b) return null;
            const st = LINK_STYLE[link.status];
            return (
              <Polyline
                key={link.id}
                positions={[a, b]}
                pathOptions={{
                  color: st.color,
                  weight: 2,
                  dashArray: st.dashArray,
                }}
              />
            );
          })}
        </MapContainer>
      </div>
    );
  }

  // --- FULL VARIANT ---
  const mapHeight = heightClassName ?? "h-[380px] sm:h-[460px] lg:h-[520px]";

  return (
    <div className="flex w-full flex-col overflow-hidden rounded-sm border border-rule bg-panel">
      {/* Top toolbar: Map / Connections switch + disclaimer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-panel px-3 py-2 text-xs">
        <div className="inline-flex overflow-hidden rounded-sm border border-rule bg-canvas">
          <button
            type="button"
            onClick={() => setViewMode("map")}
            className={`px-3 py-1.5 font-semibold transition-colors ${
              viewMode === "map"
                ? "bg-water text-panel"
                : "text-ink hover:bg-water-wash"
            }`}
          >
            Map
          </button>
          <button
            type="button"
            onClick={() => setViewMode("connections")}
            className={`px-3 py-1.5 font-semibold transition-colors ${
              viewMode === "connections"
                ? "bg-water text-panel"
                : "text-ink hover:bg-water-wash"
            }`}
          >
            Connections
          </button>
        </div>

        <span className="text-[11px] text-muted">
          Boundaries: Demo, not official · Links: Demo connections, not verified roads
        </span>
      </div>

      {/* Main viewport: Geographic Map OR Network Connections SVG */}
      {viewMode === "map" ? (
        <div className={`relative w-full ${mapHeight}`}>
          <MapContainer
            center={focusCenter ? [focusCenter.lat, focusCenter.lng] : INDORE_CENTER}
            zoom={focusCenter ? 13 : 11.5}
            zoomSnap={0.5}
            scrollWheelZoom
            className="h-full w-full"
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              className="survey-osm-tiles"
            />
            <ZoomWatcher onZoom={setZoom} />
            <FitPolygonsOnMount enabled={!focusCenter && !activeZone} />
            <PanToCenter
              center={
                focusCenter ??
                (activeZone ? activeZone.center : null)
              }
              zoom={focusCenter ? 13 : activeZone ? 12.5 : 12}
            />

            {/* Shared-border region polygons */}
            {DEMO_REGION_POLYGONS.map((poly) => {
              const zone = zoneById.get(poly.zoneId);
              if (!zone) return null;
              const meta = PRIORITY_META[zone.severity];
              const isSelected = poly.zoneId === activeId;
              const isNeighbour = activeNeighbours.has(poly.zoneId);
              const isFaded = activeId !== null && !isSelected && !isNeighbour;
              const centroid = centroidById.get(poly.zoneId) ?? [
                zone.center.lat,
                zone.center.lng,
              ];
              const showFullName = isSelected || zoom >= 12.5;

              return (
                <React.Fragment key={poly.zoneId}>
                  <Polygon
                    positions={poly.vertices}
                    pathOptions={{
                      color: SEMANTIC_COLORS.borderStrong,
                      weight: isSelected ? 3 : isNeighbour ? 2 : 1.5,
                      dashArray: zone.isSilentZone ? "5 5" : undefined,
                      fillColor: meta.barHex,
                      fillOpacity: isSelected ? 0.48 : isNeighbour ? 0.34 : isFaded ? 0.12 : 0.28,
                      opacity: isFaded ? 0.3 : 1,
                    }}
                    eventHandlers={{
                      click: () => selectRegion(poly.zoneId),
                    }}
                  />
                  <Marker
                    position={centroid}
                    zIndexOffset={isSelected ? 1000 : isNeighbour ? 800 : 600}
                    icon={makeRegionLabel(
                      zone.id,
                      zone.name,
                      meta.label,
                      meta.textHex,
                      isSelected,
                      isFaded,
                      showFullName,
                      zoom < 11.5
                    )}
                    eventHandlers={{
                      click: () => selectRegion(poly.zoneId),
                    }}
                  />
                </React.Fragment>
              );
            })}

            {/* Connection links between neighbouring regions */}
            {links.map((link) => {
              const a = centroidById.get(link.from);
              const b = centroidById.get(link.to);
              if (!a || !b) return null;
              const st = LINK_STYLE[link.status];
              const isOnPath = pathEdges.has(`${link.from}|${link.to}`);
              const touchesActive =
                activeId !== null && (link.from === activeId || link.to === activeId);
              const isFaded = activeId !== null && !touchesActive && !isOnPath;
              const mid: [number, number] = [
                (a[0] + b[0]) / 2,
                (a[1] + b[1]) / 2,
              ];

              return (
                <React.Fragment key={link.id}>
                  <Polyline
                    positions={[a, b]}
                    pathOptions={{
                      color: isOnPath ? SEMANTIC_COLORS.accentSolid : st.color,
                      weight: isOnPath ? 5 : st.weight,
                      dashArray: isOnPath ? undefined : st.dashArray,
                      opacity: isFaded ? 0.2 : 0.95,
                    }}
                    eventHandlers={{
                      click: () => cycleLinkStatus(link.id),
                    }}
                  >
                    <Popup>
                      <div className="space-y-1 text-xs text-ink">
                        <p className="font-semibold">
                          {shortZoneLabel(link.from)} ↔ {shortZoneLabel(link.to)}
                        </p>
                        <p className="text-muted">{link.label}</p>
                        <p>
                          Status: <strong>{st.label}</strong>
                        </p>
                        <button
                          type="button"
                          onClick={() => cycleLinkStatus(link.id)}
                          className="rounded-sm border border-water bg-water px-2 py-1 text-xs text-panel"
                        >
                          Change link status
                        </button>
                      </div>
                    </Popup>
                  </Polyline>
                  {(link.status === "blocked" || link.status === "unverified") &&
                    (zoom >= 11.5 || touchesActive) && (
                      <Marker
                        position={mid}
                        zIndexOffset={700}
                        icon={makeLinkLabelIcon(link.status, isFaded)}
                        eventHandlers={{
                          click: () => cycleLinkStatus(link.id),
                        }}
                      />
                    )}
                </React.Fragment>
              );
            })}

            {/* Real OSRM road route alternatives (up to 3), always marked Unverified */}
            {osrmRoutes.map((route, idx) => {
              const isSelected = route.id === selectedRouteId;
              const palette = [
                SEMANTIC_COLORS.accentSolid,
                SEMANTIC_COLORS.highSolid,
                SEMANTIC_COLORS.unverifiedSolid,
              ];
              const color = palette[idx % palette.length];
              return (
                <Polyline
                  key={route.id}
                  positions={route.coordinates}
                  pathOptions={{
                    color,
                    weight: isSelected ? 4.5 : 2.5,
                    dashArray: "7 5",
                    opacity: isSelected ? 0.95 : 0.55,
                  }}
                  eventHandlers={{
                    click: () => setSelectedRouteId(route.id),
                  }}
                >
                  <Popup>
                    <div className="space-y-1 text-xs text-ink">
                      <p className="font-semibold">
                        {route.label} · {route.statusLabel}
                      </p>
                      <p className="tabular-nums text-muted">
                        {route.distanceKm} km · ~{route.durationMin} min drive
                      </p>
                      <p className="text-[11px] text-marigold-ink">
                        Check flood, debris, and bridge safety before dispatch.
                      </p>
                    </div>
                  </Popup>
                </Polyline>
              );
            })}

            {/* Few markers until zoomed in (>= 13) */}
            {showDetailMarkers &&
              reports
                .filter((r) => r.status !== "merged")
                .map((r) => (
                  <CircleMarker
                    key={r.id}
                    center={[r.location.lat, r.location.lng]}
                    radius={4.5}
                    pathOptions={{
                      color: SEMANTIC_COLORS.bgSurface,
                      weight: 1,
                      fillColor: r.immediateLifeThreat
                        ? SEMANTIC_COLORS.criticalSolid
                        : SEMANTIC_COLORS.accentSolid,
                      fillOpacity: 1,
                    }}
                  >
                    <Popup>
                      <div className="text-xs text-ink">
                        <p className="font-semibold">{r.title}</p>
                        <p className="text-muted">{r.peopleAffected} people</p>
                      </div>
                    </Popup>
                  </CircleMarker>
                ))}

            {showDetailMarkers &&
              resources.map((res) => (
                <CircleMarker
                  key={res.id}
                  center={[res.location.lat, res.location.lng]}
                  radius={5.5}
                  pathOptions={{
                    color: SEMANTIC_COLORS.borderStrong,
                    weight: 1.5,
                    fillColor:
                      res.status === "available"
                        ? SEMANTIC_COLORS.resolvedSolid
                        : SEMANTIC_COLORS.unverifiedSolid,
                    fillOpacity: 1,
                  }}
                >
                  <Popup>
                    <div className="text-xs text-ink">
                      <p className="font-semibold">{res.name}</p>
                      <p className="text-muted">
                        {RESOURCE_TYPE_LABELS[res.type]} · {res.status}
                      </p>
                    </div>
                  </Popup>
                </CircleMarker>
              ))}
          </MapContainer>
        </div>
      ) : (
        /* CLEAN INTERACTIVE NETWORK DIAGRAM */
        <div className={`w-full overflow-hidden bg-canvas p-3 ${mapHeight}`}>
          <svg
            viewBox="-2 4 104 92"
            preserveAspectRatio="xMidYMid meet"
            className="h-full w-full"
            role="img"
            aria-label="Network diagram of Indore demo regions and connections"
          >
            {/* Edges */}
            {links.map((link) => {
              const p1 = polyById.get(link.from)?.networkPos;
              const p2 = polyById.get(link.to)?.networkPos;
              if (!p1 || !p2) return null;
              const st = LINK_STYLE[link.status];
              const isOnPath = pathEdges.has(`${link.from}|${link.to}`);
              const touches =
                activeId !== null && (link.from === activeId || link.to === activeId);
              const opacity = activeId !== null && !touches && !isOnPath ? 0.18 : 1;
              const mx = (p1.x + p2.x) / 2;
              const my = (p1.y + p2.y) / 2;

              return (
                <g
                  key={link.id}
                  style={{ opacity, cursor: "pointer" }}
                  onClick={() => cycleLinkStatus(link.id)}
                >
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={isOnPath ? SEMANTIC_COLORS.accentSolid : st.color}
                    strokeWidth={isOnPath ? 1.5 : 0.75}
                    strokeDasharray={
                      isOnPath
                        ? undefined
                        : link.status === "blocked"
                        ? "2 1.5"
                        : link.status === "unverified"
                        ? "0.8 1.5"
                        : undefined
                    }
                  />
                  {(link.status === "blocked" || link.status === "unverified") && (
                    <g transform={`translate(${mx}, ${my})`}>
                      <rect
                        x={-5.8}
                        y={-2.0}
                        width={11.6}
                        height={4.0}
                        rx={0.7}
                        fill={
                          link.status === "blocked"
                            ? SEMANTIC_COLORS.criticalSubtle
                            : SEMANTIC_COLORS.bgSurface
                        }
                        stroke={
                          link.status === "blocked"
                            ? SEMANTIC_COLORS.criticalSolid
                            : SEMANTIC_COLORS.unverifiedSolid
                        }
                        strokeWidth={0.35}
                      />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="1.9"
                        fontWeight="700"
                        fill={
                          link.status === "blocked"
                            ? SEMANTIC_COLORS.criticalSolid
                            : SEMANTIC_COLORS.unverifiedSolid
                        }
                      >
                        {st.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Nodes */}
            {DEMO_REGION_POLYGONS.map((poly) => {
              const z = zoneById.get(poly.zoneId);
              if (!z) return null;
              const meta = PRIORITY_META[z.severity];
              const isSelected = poly.zoneId === activeId;
              const isNeighbour = activeNeighbours.has(poly.zoneId);
              const faded = activeId !== null && !isSelected && !isNeighbour;
              const shortNum = z.id.replace(/^Z-0?/, "Z");
              const shortName =
                SHORT_REGION_NAMES[z.id] ??
                z.name.split("&")[0].split("/")[0].trim().split(" ")[0];

              return (
                <g
                  key={poly.zoneId}
                  transform={`translate(${poly.networkPos.x}, ${poly.networkPos.y})`}
                  style={{ opacity: faded ? 0.25 : 1, cursor: "pointer" }}
                  onClick={() => selectRegion(poly.zoneId)}
                >
                  <rect
                    x={-10}
                    y={-5.5}
                    width={20}
                    height={11}
                    rx={1.2}
                    fill={isSelected ? SEMANTIC_COLORS.accentSolid : meta.barHex}
                    stroke={SEMANTIC_COLORS.borderStrong}
                    strokeWidth={isSelected ? 0.95 : 0.65}
                  />
                  <text
                    y={-1.4}
                    textAnchor="middle"
                    fontSize="2.5"
                    fontWeight="800"
                    fill={isSelected ? SEMANTIC_COLORS.textOnAccent : meta.onSolidHex}
                  >
                    {shortNum} · {meta.label}
                  </text>
                  <text
                    y={2.1}
                    textAnchor="middle"
                    fontSize="2.2"
                    fontWeight="600"
                    fill={isSelected ? SEMANTIC_COLORS.textOnAccent : meta.onSolidHex}
                  >
                    {shortName}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {/* Simple legend */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-rule bg-panel px-3 py-1.5 text-[11px] text-muted">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5 text-resolved">
            <span className="h-[3px] w-4 bg-resolved" /> Open link
          </span>
          <span className="inline-flex items-center gap-1.5 text-critical">
            <span className="h-0 w-4 border-t-2 border-dashed border-critical" /> Blocked
          </span>
          <span className="inline-flex items-center gap-1.5 text-unverified">
            <span className="h-0 w-4 border-t-2 border-dotted border-unverified" /> Unverified
          </span>
          {!showDetailMarkers && viewMode === "map" && (
            <span className="text-muted">Zoom in for unit &amp; report pins</span>
          )}
        </div>
        <span>Click a region to highlight neighbours</span>
      </div>

      {/* Selected region details + connected path + link status toggles */}
      {showInspector && activeZone && (
        <div className="space-y-2.5 border-t border-rule bg-canvas px-3.5 py-3 text-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-0.5">
              <p className="font-display text-base font-bold text-ink">
                {shortZoneLabel(activeZone.id)} · {activeZone.name}{" "}
                <span
                  className={`ml-1 rounded-sm border px-1.5 py-[1px] text-[11px] font-semibold ${
                    PRIORITY_META[activeZone.severity].badgeClass
                  }`}
                >
                  {PRIORITY_META[activeZone.severity].label}
                </span>
              </p>
              <p className="tabular-nums text-muted">
                People at risk: <strong className="text-ink">{activeZone.estimatedPeopleAffected}</strong>{" "}
                · Nearest free unit:{" "}
                <strong className="text-ink">
                  {unitInfo?.unit
                    ? `${unitInfo.unit.name} (${unitInfo.distanceKm} km)`
                    : "None free"}
                </strong>
              </p>
            </div>

            <div className="text-left sm:text-right">
              {unitInfo?.path.reachable ? (
                <p className="font-semibold text-water">
                  Path:{" "}
                  {unitInfo.path.pathZoneIds.map((id) => shortZoneLabel(id)).join(" → ")}
                </p>
              ) : (
                <p className="rounded-sm border border-critical bg-critical-subtle px-2 py-1 font-bold text-critical">
                  Cut off: needs boat or air
                </p>
              )}
            </div>
          </div>

          {unitInfo?.unit && viewMode === "map" && (
            <div className="space-y-2 border-t border-rule pt-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={loadOsrmRoutes}
                  disabled={osrmLoading}
                  className="rounded-sm border border-water bg-panel px-2.5 py-1 text-[11px] font-semibold text-water hover:bg-water-wash disabled:opacity-50"
                >
                  {osrmLoading
                    ? "Loading OSRM routes..."
                    : "Load road routes (OSRM, unverified)"}
                </button>
                {osrmRoutes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setOsrmRoutes([]);
                      setSelectedRouteId(null);
                      setOsrmMessage(null);
                    }}
                    className="text-[11px] text-muted underline hover:text-ink"
                  >
                    Clear routes
                  </button>
                )}
              </div>

              {osrmRoutes.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {osrmRoutes.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSelectedRouteId(r.id)}
                      className={`rounded-sm border px-2 py-1 text-[11px] font-medium tabular-nums ${
                        r.id === selectedRouteId
                          ? "border-marigold bg-high-subtle text-marigold-ink"
                          : "border-rule bg-panel text-ink hover:bg-water-wash"
                      }`}
                    >
                      {r.label}: {r.distanceKm} km · ~{r.durationMin}m (Unverified)
                    </button>
                  ))}
                </div>
              )}

              {osrmMessage && (
                <p className="text-[11px] text-muted">{osrmMessage}</p>
              )}
            </div>
          )}

          {showLinkControls && activeLinksForSelection.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-rule pt-2">
              <span className="mr-1 text-[11px] font-medium text-muted">
                Toggle demo links:
              </span>
              {activeLinksForSelection.map((link) => {
                const other = link.from === activeZone.id ? link.to : link.from;
                const st = LINK_STYLE[link.status];
                return (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => cycleLinkStatus(link.id)}
                    className={`rounded-sm border px-2 py-1 text-[11px] font-semibold ${
                      link.status === "blocked"
                        ? "border-critical bg-critical-subtle text-critical"
                        : link.status === "unverified"
                        ? "border-unverified bg-panel text-unverified"
                        : "border-resolved bg-resolved-wash text-resolved"
                    }`}
                  >
                    ↔ {shortZoneLabel(other)}: {st.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
