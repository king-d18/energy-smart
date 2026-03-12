"use client";

import { divIcon } from "leaflet";
import { useEffect, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMapEvents } from "react-leaflet";

import type { ZoneDemand } from "@/lib/types";
import { formatDemand } from "@/lib/utils";

const cityCenter: [number, number] = [12.9716, 77.5946];
const defaultZoom = 12.2;

const beaconPalette = {
  low: { color: "#5de4c7", rgb: "93,228,199" },
  medium: { color: "#f5c26b", rgb: "245,194,107" },
  high: { color: "#ff6f7d", rgb: "255,111,125" },
} as const;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function MapZoomTracker({ onZoomChange }: { onZoomChange: (zoom: number) => void }) {
  const map = useMapEvents({
    zoomend() {
      onZoomChange(map.getZoom());
    },
  });

  useEffect(() => {
    onZoomChange(map.getZoom());
  }, [map, onZoomChange]);

  return null;
}

function demandBeacon(zone: ZoneDemand, options: { isSelected: boolean; zoomLevel: number }) {
  const palette = beaconPalette[zone.status];
  const zoomBoost = Math.max(0, options.zoomLevel - defaultZoom);
  const isZoomedFocus = options.isSelected && options.zoomLevel >= 13.4;
  const coreSize = clamp(
    (24 + zone.demand / 4.4) * (options.isSelected ? 1.16 + zoomBoost * 0.08 : 1 + zoomBoost * 0.03),
    30,
    options.isSelected ? 78 : 58
  );
  const waveSize = coreSize * (options.isSelected ? 3.6 + zoomBoost * 0.42 : 1.95 + zoomBoost * 0.08);
  const containerSize = Math.ceil(Math.max(coreSize * 3.6, waveSize + coreSize));
  const delayBase = (zone.demand % 7) / 12;
  const waveDurationSeconds = options.isSelected ? Math.max(4.8 - zoomBoost * 0.12, 4.05) : 3.2;
  const pulseDurationSeconds = options.isSelected ? Math.max(2.5 - zoomBoost * 0.08, 2.1) : 1.9;
  const brightness = options.isSelected ? 1.18 + zoomBoost * 0.07 + (isZoomedFocus ? 0.18 : 0) : 0.98;
  const waveOpacity = options.isSelected ? 0.34 + Math.min(zoomBoost * 0.03, 0.18) : 0.18;
  const ringOpacity = options.isSelected ? 0.94 : 0.76;
  const haloOpacity = options.isSelected ? 0.44 + Math.min(zoomBoost * 0.03, 0.16) : 0.22;
  const iconClassName = ["zone-beacon", options.isSelected ? "zone-beacon--selected" : "", isZoomedFocus ? "zone-beacon--zoomed" : ""]
    .filter(Boolean)
    .join(" ");

  return divIcon({
    className: "zone-beacon-wrapper",
    html: `
      <div
        class="${iconClassName}"
        style="
          --beacon-container:${containerSize}px;
          --beacon-core-size:${coreSize}px;
          --beacon-wave-size:${waveSize}px;
          --beacon-color:${palette.color};
          --beacon-rgb:${palette.rgb};
          --beacon-brightness:${brightness};
          --beacon-wave-opacity:${waveOpacity};
          --beacon-ring-opacity:${ringOpacity};
          --beacon-halo-opacity:${haloOpacity};
          --beacon-pulse-duration:${pulseDurationSeconds.toFixed(2)}s;
          --beacon-wave-duration:${waveDurationSeconds.toFixed(2)}s;
          --beacon-delay:${delayBase.toFixed(2)}s;
          --beacon-wave-delay-1:${delayBase.toFixed(2)}s;
          --beacon-wave-delay-2:${(delayBase + waveDurationSeconds / 3).toFixed(2)}s;
          --beacon-wave-delay-3:${(delayBase + (waveDurationSeconds * 2) / 3).toFixed(2)}s;
        "
      >
        <span class="zone-beacon__shadow"></span>
        <span class="zone-beacon__pulse"></span>
        <span class="zone-beacon__ring"></span>
        <span class="zone-beacon__wave zone-beacon__wave--first"></span>
        <span class="zone-beacon__wave zone-beacon__wave--second"></span>
        <span class="zone-beacon__wave zone-beacon__wave--third"></span>
        <span class="zone-beacon__core"></span>
      </div>
    `,
    iconSize: [containerSize, containerSize],
    iconAnchor: [containerSize / 2, containerSize / 2],
    popupAnchor: [0, -coreSize * 0.72],
  });
}

export function LeafletMap({
  zones,
  selectedZone,
  onZoneSelect,
}: {
  zones: ZoneDemand[];
  selectedZone?: string;
  onZoneSelect?: (zone: string) => void;
}) {
  const [zoomLevel, setZoomLevel] = useState(defaultZoom);

  return (
    <MapContainer
      center={cityCenter}
      zoom={defaultZoom}
      minZoom={11.5}
      zoomSnap={0.25}
      zoomDelta={0.5}
      wheelPxPerZoomLevel={110}
      scrollWheelZoom
      className="h-full w-full"
    >
      <MapZoomTracker onZoomChange={setZoomLevel} />
      <TileLayer
        attribution='Imagery &copy; <a href="https://www.esri.com/">Esri</a>'
        url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        className="map-shell__imagery"
      />
      <TileLayer
        attribution='Labels &copy; <a href="https://www.esri.com/">Esri</a>'
        url="https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}"
        className="map-shell__transport"
        opacity={0.92}
      />
      <TileLayer
        attribution='Places &copy; <a href="https://www.esri.com/">Esri</a>'
        url="https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
        className="map-shell__labels"
        opacity={0.86}
      />
      {zones.map((zone) => {
        const isSelected = zone.zone === selectedZone;

        return (
          <Marker
            key={zone.zone}
            position={[zone.lat, zone.lng]}
            icon={demandBeacon(zone, { isSelected, zoomLevel })}
            zIndexOffset={isSelected ? 1200 : 0}
            eventHandlers={{
              click: () => onZoneSelect?.(zone.zone),
            }}
          >
            <Popup>
              <div className="space-y-1">
                <p className="font-semibold text-white">{zone.zone}</p>
                <p>{formatDemand(zone.demand)}</p>
                <p>Efficiency: {zone.efficiency.toFixed(1)}%</p>
                <p className="capitalize">Status: {zone.status}</p>
              </div>
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
