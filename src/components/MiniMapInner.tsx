"use client";

import React from "react";
import L from "leaflet";
import { Circle, MapContainer, Marker, TileLayer } from "react-leaflet";
import type { MiniMapProps } from "./MiniMap";

function makeDotIcon(colorHex: string) {
  return L.divIcon({
    className: "mini-map-dot",
    html: `<span style="display:block;width:7px;height:7px;border-radius:2px;background:${colorHex};border:1px solid #FFFFFF;outline:1px solid #14232B;"></span>`,
    iconSize: [7, 7],
    iconAnchor: [3.5, 3.5],
  });
}

export default function MiniMapInner({
  center,
  radiusMeters = 600,
  colorHex,
  points = [],
  dashed = false,
}: MiniMapProps) {
  const zoom = radiusMeters > 2000 ? 11 : radiusMeters > 1000 ? 12 : 13;

  return (
    <div className="pointer-events-none h-full w-full">
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={zoom}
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
        <Circle
          center={[center.lat, center.lng]}
          radius={radiusMeters}
          pathOptions={{
            color: colorHex,
            weight: 2,
            dashArray: dashed ? "5 5" : undefined,
            fillColor: colorHex,
            fillOpacity: 0.2,
          }}
        />
        {points.slice(0, 12).map((pt, i) => (
          <Marker key={i} position={[pt.lat, pt.lng]} icon={makeDotIcon(colorHex)} />
        ))}
      </MapContainer>
    </div>
  );
}
