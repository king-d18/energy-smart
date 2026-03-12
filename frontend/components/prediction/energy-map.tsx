"use client";

import dynamic from "next/dynamic";

import type { ZoneDemand } from "@/lib/types";

const LeafletMap = dynamic(() => import("@/components/prediction/leaflet-map").then((mod) => mod.LeafletMap), {
  ssr: false,
  loading: () => <div className="flex h-full min-h-[340px] items-center justify-center text-slate-500">Loading map...</div>,
});

export function EnergyMap({
  zones,
  selectedZone,
  onZoneSelect,
}: {
  zones: ZoneDemand[];
  selectedZone?: string;
  onZoneSelect?: (zone: string) => void;
}) {
  return (
    <div className="map-shell h-[360px] overflow-hidden rounded-[28px] border border-white/8 bg-slate-950/60 lg:h-[440px]">
      <LeafletMap zones={zones} selectedZone={selectedZone} onZoneSelect={onZoneSelect} />
    </div>
  );
}
