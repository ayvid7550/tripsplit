"use client";

// Client-only wrapper around the Leaflet map. `ssr: false` cannot be used from
// a Server Component, so the route page renders this thin client component and
// the map itself is code-split and loaded in the browser only.

import dynamic from "next/dynamic";
import type { RouteMapStop } from "./RouteMap";

const RouteMap = dynamic(() => import("./RouteMap"), {
  ssr: false,
  loading: () => (
    <div className="h-72 w-full animate-pulse rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800" />
  ),
});

export default function RouteMapClient({ stops }: { stops: RouteMapStop[] }) {
  return <RouteMap stops={stops} />;
}
