"use client";

// Leaflet + OpenStreetMap route map. Client-only: Leaflet touches `window` on
// import, so this module is loaded through RouteMapClient with `ssr: false`.
//
// Stops are geocoded by name through Nominatim (no API key). Requests are
// serialized and spaced ~1s apart to respect Nominatim's usage policy, and
// results (including misses) are cached for the session. Geocoding failures
// never block the page — resolved stops still render.

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import L from "leaflet";

export interface RouteMapStop {
  id: string;
  name: string;
}

interface Coord {
  lat: number;
  lon: number;
}

const geocodeCache = new Map<string, Coord | null>();
let lastRequestAt = 0;

// Persist successful geocodes in localStorage so repeat visits are instant
// (Nominatim is rate-limited to ~1 req/s, so this is the main speed-up).
const GEOCODE_CACHE_KEY = "tripsplit.geocode.v1";

function hydrateGeocodeCache(): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(GEOCODE_CACHE_KEY);
    if (!raw) return;
    const stored = JSON.parse(raw) as Record<string, Coord>;
    for (const [k, v] of Object.entries(stored)) {
      if (v && Number.isFinite(v.lat) && Number.isFinite(v.lon)) {
        geocodeCache.set(k, v);
      }
    }
  } catch {
    /* ignore malformed cache */
  }
}

function persistGeocodeCache(): void {
  if (typeof window === "undefined") return;
  try {
    const stored: Record<string, Coord> = {};
    for (const [k, v] of geocodeCache) if (v) stored[k] = v;
    window.localStorage.setItem(GEOCODE_CACHE_KEY, JSON.stringify(stored));
  } catch {
    /* ignore quota/private-mode errors */
  }
}

hydrateGeocodeCache();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function geocode(name: string): Promise<Coord | null> {
  const key = name.trim().toLowerCase();
  if (!key) return null;
  if (geocodeCache.has(key)) return geocodeCache.get(key) ?? null;

  // Nominatim allows at most ~1 request/second: serialize and space requests.
  const wait = 1000 - (Date.now() - lastRequestAt);
  if (wait > 0) await sleep(wait);
  lastRequestAt = Date.now();

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(
        name
      )}`,
      { headers: { Accept: "application/json" } }
    );
    if (!res.ok) throw new Error(`Geocoder responded ${res.status}`);

    const data: unknown = await res.json();
    const hit = Array.isArray(data) ? data[0] : null;
    const lat = Number(hit?.lat);
    const lon = Number(hit?.lon);
    const coord =
      Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
    geocodeCache.set(key, coord);
    if (coord) persistGeocodeCache();
    return coord;
  } catch {
    // Cache the miss so a flaky network doesn't retry in a loop; the next page
    // load will try again.
    geocodeCache.set(key, null);
    return null;
  }
}

export default function RouteMap({ stops }: { stops: RouteMapStop[] }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<L.LayerGroup | null>(null);
  const stopsKey = stops.map((s) => `${s.id}:${s.name}`).join("|");
  const [status, setStatus] = useState<{
    key: string;
    missing: string[];
    resolvedCount: number;
  }>({ key: "", missing: [], resolvedCount: 0 });

  const isCurrent = status.key === stopsKey;
  const loading = stops.length > 0 && !isCurrent;
  const missing = isCurrent ? status.missing : [];
  const resolvedCount = isCurrent ? status.resolvedCount : 0;

  // Initialise the map once.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, { scrollWheelZoom: false });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    // Default view: India (the demo trips are there). Fits to stops once known.
    map.setView([22.5, 79], 4);

    mapRef.current = map;
    layersRef.current = L.layerGroup().addTo(map);

    // The map can start inside a collapsed <details> or resize when the layout
    // switches between mobile and desktop; keep Leaflet's canvas in sync.
    let resizeObserver: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver(() => map.invalidateSize());
      resizeObserver.observe(el);
    }

    return () => {
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
  }, []);

  // Geocode stops and draw markers + polyline whenever the stop list changes.
  useEffect(() => {
    let cancelled = false;

    async function run() {
      const resolved: { stop: RouteMapStop; coord: Coord }[] = [];
      const failed: string[] = [];

      for (const stop of stops) {
        const coord = await geocode(stop.name);
        if (cancelled) return;
        if (coord) resolved.push({ stop, coord });
        else failed.push(stop.name);
      }
      if (cancelled) return;

      const map = mapRef.current;
      const layers = layersRef.current;
      if (map && layers) {
        layers.clearLayers();

        if (resolved.length > 0) {
          const latLngs = resolved.map(
            (r) => [r.coord.lat, r.coord.lon] as [number, number]
          );

          if (latLngs.length > 1) {
            L.polyline(latLngs, {
              color: "#1e3aff",
              weight: 4,
              opacity: 0.85,
            }).addTo(layers);
          }

          resolved.forEach((r, index) => {
            const marker = L.circleMarker([r.coord.lat, r.coord.lon], {
              radius: 8,
              color: "#ffffff",
              weight: 2,
              fillColor: index === 0 ? "#cbff3c" : "#1e3aff",
              fillOpacity: 1,
            }).addTo(layers);

            // Build popup text as a text node so stop names are never parsed as
            // HTML (they are user-supplied).
            const popup = document.createElement("div");
            popup.className = "text-sm";
            popup.textContent = `${index + 1}. ${r.stop.name}`;
            marker.bindPopup(popup);
          });

          if (latLngs.length === 1) {
            map.setView(latLngs[0], 11);
          } else {
            map.fitBounds(L.latLngBounds(latLngs), {
              padding: [28, 28],
              maxZoom: 12,
            });
          }
        }

        // Leaflet needs a nudge when it was initialised inside a flex/grid card.
        setTimeout(() => {
          if (mapRef.current === map) map.invalidateSize();
        }, 0);
      }

      setStatus({ key: stopsKey, missing: failed, resolvedCount: resolved.length });
    }

    void run();

    return () => {
      cancelled = true;
    };
  }, [stops, stopsKey]);

  return (
    <div>
      <div className="relative isolate z-0 overflow-hidden rounded-2xl border border-line bg-canvas">
        <div ref={containerRef} className="h-72 w-full" aria-label="Route map" />

        {stops.length === 0 ? (
          <div className="pointer-events-none absolute inset-0 z-[1000] flex items-center justify-center bg-canvas/90 p-4 text-center text-sm text-muted">
            Add stops to see the route on a map.
          </div>
        ) : loading ? (
          <div className="pointer-events-none absolute right-3 top-3 z-[1000] rounded-full border border-line bg-surface/95 px-3 py-1 text-xs font-medium text-muted shadow-sm">
            Locating stops…
          </div>
        ) : null}
      </div>

      {!loading && missing.length > 0 ? (
        <p className="mt-2 text-xs text-muted">
          Couldn&apos;t locate{" "}
          {missing.map((name, i) => (
            <span key={`${name}-${i}`}>
              {i > 0 ? ", " : ""}
              <span className="font-medium text-ink">
                {name}
              </span>
            </span>
          ))}
          . {resolvedCount > 0 ? "Showing the stops that were found." : "Check the stop names or add a nearby city."}
        </p>
      ) : null}
    </div>
  );
}
