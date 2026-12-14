"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import {
  formatDepth,
  formatJakarta,
  formatUTC,
  magColor,
  magRadius,
  relativeTime,
  tsunamiLabel,
} from "@/lib/geo";
import type { Quake } from "@/lib/types";
import { HOME } from "@/lib/filters";
import { SOURCES } from "@/lib/types";
import { IconCrosshair, IconExternal, IconLayers, IconMapPin } from "./icons";
import { quakeHref } from "@/lib/config";

type Basemap = "dark" | "terrain" | "satellite";

const BASEMAPS: Record<Basemap, { url: string; attribution: string; label: string }> = {
  dark: {
    url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
    label: "Gelap",
  },
  terrain: {
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution:
      'Peta &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, SRTM | Gaya &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)',
    label: "Topografi",
  },
  satellite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics",
    label: "Satelit",
  },
};

function quakeIcon(q: Quake, active: boolean, fresh: boolean) {
  const size = magRadius(q.magnitude);
  const color = magColor(q.magnitude);
  const showMag = size >= 20;
  return L.divIcon({
    className: `quake-marker${active ? " is-active" : ""}`,
    html: `
      <div style="position:relative;width:${size}px;height:${size}px" aria-hidden="true">
        ${fresh ? '<span class="pulse"></span>' : ""}
        <span style="--marker-color:${color};background:${color}${showMag ? "" : "e6"};font-size:${Math.max(
          9,
          Math.round(size / 3.1),
        )}px">${showMag ? q.magnitude.toFixed(1) : ""}</span>
      </div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

function homeIcon() {
  return L.divIcon({
    className: "",
    html: `<div style="position:relative;display:grid;place-items:center;width:18px;height:18px">
      <span style="position:absolute;inset:0;border-radius:99px;background:#22d3ee;opacity:.25;animation:pulse-ring 2.6s infinite"></span>
      <span style="width:9px;height:9px;border-radius:99px;background:#22d3ee;box-shadow:0 0 0 3px #0a0f14,0 0 12px #22d3ee"></span>
    </div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

/**
 * Leaflet tidak tahu saat container-nya disembunyikan (tab ponsel) atau berubah
 * ukuran (panel, rotasi). Komponen ini menjaga semuanya tetap konsisten:
 *  - me-render ulang ukuran lewat ResizeObserver, hanya saat container terlihat
 *  - menunda flyTo/fitBounds selama ukuran 0 (kalau tidak, Leaflet melempar
 *    "Invalid LatLng object: (NaN, NaN)")
 *  - menerapkan ulang target terakhir ketika peta kembali terlihat
 */
function MapManager({
  target,
  events,
  fitTrigger,
  onBackgroundClick,
}: {
  target: { lat: number; lon: number; zoom?: number } | null;
  events: Quake[];
  fitTrigger: number;
  onBackgroundClick: () => void;
}) {
  const map = useMap();
  const size = useRef({ w: 0, h: 0 });
  const [resizeTick, setResizeTick] = useState(0);
  const lastFit = useRef(-1);
  const fittedInitially = useRef(false);
  const lastTarget = useRef<{ lat: number; lon: number; zoom?: number } | null>(null);

  useMapEvents({ click: () => onBackgroundClick() });

  useEffect(() => {
    const el = map.getContainer();
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const wasHidden = size.current.w === 0 || size.current.h === 0;
      size.current = { w: rect.width, h: rect.height };
      if (rect.width > 0 && rect.height > 0) {
        map.invalidateSize({ animate: false });
        if (wasHidden) setResizeTick((t) => t + 1);
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [map]);

  const visible = () => size.current.w > 0 && size.current.h > 0;

  // Fokus ke gempa terpilih
  useEffect(() => {
    if (!target) return;
    lastTarget.current = target;
    if (!visible()) return;
    if (!Number.isFinite(target.lat) || !Number.isFinite(target.lon)) return;
    const currentZoom = map.getZoom();
    const zoom = target.zoom ?? (Number.isFinite(currentZoom) ? Math.max(currentZoom, 5) : 5);
    map.flyTo([target.lat, target.lon], zoom, { duration: 0.9 });
  }, [map, target, resizeTick]);

  // Tampilkan semua gempa
  useEffect(() => {
    if (!visible()) return;
    const isInitial = !fittedInitially.current;
    if (!isInitial && fitTrigger === lastFit.current) return;
    fittedInitially.current = true;
    lastFit.current = fitTrigger;

    const points = events
      .filter((e) => Number.isFinite(e.latitude) && Number.isFinite(e.longitude))
      .map((e) => [e.latitude, e.longitude] as [number, number]);
    if (!points.length) return;

    const bounds = L.latLngBounds(points);
    if (!bounds.isValid()) return;
    map.flyToBounds(bounds.pad(0.18), { duration: 0.8, maxZoom: 6 });
  }, [events, map, fitTrigger, resizeTick]);

  // Kembali dari tab lain: terapkan lagi target terakhir.
  useEffect(() => {
    if (resizeTick === 0 || !lastTarget.current) return;
    const t = lastTarget.current;
    if (!Number.isFinite(t.lat) || !Number.isFinite(t.lon)) return;
    map.flyTo([t.lat, t.lon], t.zoom ?? 5, { duration: 0.6 });
  }, [map, resizeTick]);

  return null;
}

/** Garis khatulistiwa + meridian sebagai referensi visual sederhana. */
function Graticule() {
  const lines = useMemo(() => {
    const out: [number, number][][] = [];
    for (let lat = -60; lat <= 60; lat += 30) {
      out.push([
        [-180, lat],
        [180, lat],
      ]);
    }
    for (let lon = -180; lon <= 180; lon += 30) {
      out.push([
        [lon, -85],
        [lon, 85],
      ]);
    }
    return out;
  }, []);
  return (
    <>
      {lines.map((pos, i) => (
        <Polyline key={i} positions={pos} pathOptions={{ className: "graticule-line", weight: 1 }} />
      ))}
    </>
  );
}

export interface QuakeMapProps {
  events: Quake[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  freshIds?: Set<string>;
}

export default function QuakeMap({ events, selectedId, onSelect, freshIds }: QuakeMapProps) {
  const [basemap, setBasemap] = useState<Basemap>("dark");
  const [showGraticule, setShowGraticule] = useState(true);
  const [layersOpen, setLayersOpen] = useState(false);
  const [fitTrigger, setFitTrigger] = useState(0);

  const selected = events.find((e) => e.id === selectedId) ?? null;

  const target = useMemo(
    () => (selected ? { lat: selected.latitude, lon: selected.longitude, zoom: 6 } : null),
    [selected],
  );

  const shown = useMemo(() => {
    // Batasi jumlah marker agar tetap ringan di perangkat rendah.
    const limit = 700;
    if (events.length <= limit) return events;
    return [...events].sort((a, b) => b.magnitude - a.magnitude).slice(0, limit);
  }, [events]);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-white/8">
      <MapContainer
        center={[HOME.lat, HOME.lon]}
        zoom={4}
        minZoom={2}
        maxZoom={12}
        worldCopyJump
        zoomControl={false}
        className="h-full w-full"
        preferCanvas
      >
        <TileLayer
          key={basemap}
          url={BASEMAPS[basemap].url}
          attribution={BASEMAPS[basemap].attribution}
          subdomains={basemap === "dark" ? ["a", "b", "c", "d"] : ["a", "b", "c"]}
          maxZoom={basemap === "satellite" ? 12 : 12}
        />
        {showGraticule && <Graticule />}
        <MapManager
          target={target}
          events={shown}
          fitTrigger={fitTrigger}
          onBackgroundClick={() => onSelect(null)}
        />

        {shown.map((q) => (
          <Marker
            key={q.id}
            position={[q.latitude, q.longitude]}
            icon={quakeIcon(q, q.id === selectedId, freshIds?.has(q.id) ?? false)}
            zIndexOffset={Math.round(q.magnitude * 100)}
            eventHandlers={{ click: () => onSelect(q.id) }}
            keyboard
            title={`M ${q.magnitude.toFixed(1)} — ${q.place}`}
          >
            <Tooltip direction="top" offset={[0, -6]} opacity={1} className="quake-tooltip">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className="size-1.5 rounded-full"
                    style={{ background: SOURCES[q.source].accent }}
                  />
                  <span className="font-mono text-[10px] font-semibold tracking-wide uppercase">
                    {q.source}
                  </span>
                  <span className="text-[10px] opacity-60">· {formatJakarta(q.time)}</span>
                </div>
                <div className="text-xs font-semibold leading-snug">{q.place}</div>
                <div className="flex gap-3 text-[10px] opacity-80">
                  <span>M {q.magnitude.toFixed(1)}</span>
                  <span>{formatDepth(q.depth)}</span>
                </div>
              </div>
            </Tooltip>
          </Marker>
        ))}

        {selected && (
          <CircleMarker
            center={[selected.latitude, selected.longitude]}
            radius={magRadius(selected.magnitude) + 12}
            pathOptions={{
              color: magColor(selected.magnitude),
              weight: 1.5,
              opacity: 0.7,
              fillOpacity: 0.06,
            }}
            interactive={false}
          />
        )}

        <Marker position={[HOME.lat, HOME.lon]} icon={homeIcon()} title="Lokasi acuan: Palembang">
          <Tooltip direction="top" offset={[0, -8]} opacity={1}>
            <span className="text-[10px] font-medium">Titik acuan · {HOME.name}</span>
          </Tooltip>
        </Marker>
      </MapContainer>

      {/* Kontrol kanan atas */}
      <div className="absolute top-3 right-3 z-[500] flex flex-col items-end gap-2">
        <div className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-ink-850/90 shadow-lg backdrop-blur-md">
          <button
            type="button"
            onClick={() => setFitTrigger((t) => t + 1)}
            className="focus-ring grid size-9 place-items-center text-slate-300 transition hover:bg-white/6 hover:text-white"
            title="Tampilkan semua gempa di peta"
            aria-label="Tampilkan semua gempa di peta"
          >
            <IconCrosshair className="size-4" />
          </button>
          <div className="h-px bg-white/8" />
          <button
            type="button"
            onClick={() => setLayersOpen((v) => !v)}
            className={`focus-ring grid size-9 place-items-center transition hover:bg-white/6 ${
              layersOpen ? "text-mint-300" : "text-slate-300 hover:text-white"
            }`}
            title="Lapisan peta"
            aria-label="Lapisan peta"
            aria-expanded={layersOpen}
          >
            <IconLayers className="size-4" />
          </button>
        </div>

        {layersOpen && (
          <div className="w-52 animate-fade-up rounded-xl border border-white/10 bg-ink-850/95 p-3 shadow-2xl backdrop-blur-xl">
            <p className="mb-2 text-[10px] font-semibold tracking-[0.14em] text-slate-500 uppercase">
              Jenis peta
            </p>
            <div className="grid grid-cols-3 gap-1">
              {(Object.keys(BASEMAPS) as Basemap[]).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBasemap(b)}
                  className={`focus-ring rounded-lg px-1 py-1.5 text-[10px] font-medium transition ${
                    basemap === b
                      ? "bg-mint-400/15 text-mint-300 ring-1 ring-mint-400/40"
                      : "text-slate-400 hover:bg-white/6 hover:text-slate-200"
                  }`}
                >
                  {BASEMAPS[b].label}
                </button>
              ))}
            </div>
            <label className="mt-3 flex cursor-pointer items-center justify-between gap-2 text-[11px] text-slate-300">
              Garis koordinat
              <input
                type="checkbox"
                checked={showGraticule}
                onChange={(e) => setShowGraticule(e.target.checked)}
                className="size-3.5 accent-emerald-400"
              />
            </label>
            <p className="mt-3 flex items-start gap-1.5 text-[10px] leading-relaxed text-slate-500">
              <IconMapPin className="mt-px size-3 shrink-0" />
              Titik biru = {HOME.name}, acuan jarak gempa.
            </p>
          </div>
        )}
      </div>

      {/* Legenda bawah kiri */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-[500] hidden rounded-xl border border-white/10 bg-ink-900/80 px-3 py-2 backdrop-blur-md sm:block">
        <div className="flex items-center gap-2.5">
          <span className="text-[9px] font-semibold tracking-[0.14em] text-slate-500 uppercase">
            M
          </span>
          {[
            { m: 2.5, label: "2" },
            { m: 3.5, label: "3" },
            { m: 4.5, label: "4" },
            { m: 5.5, label: "5" },
            { m: 6.5, label: "6" },
            { m: 7.5, label: "7+" },
          ].map((s) => (
            <span key={s.label} className="flex items-center gap-1">
              <span
                className="inline-block rounded-full border border-white/40"
                style={{
                  width: Math.max(8, magRadius(s.m) * 0.55),
                  height: Math.max(8, magRadius(s.m) * 0.55),
                  background: magColor(s.m),
                }}
              />
              <span className="font-mono text-[9px] text-slate-400">{s.label}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Info gempa terpilih */}
      {selected && (
        <div className="pointer-events-auto absolute bottom-3 left-1/2 z-[500] w-[min(92%,26rem)] -translate-x-1/2 animate-fade-up rounded-xl border border-white/10 bg-ink-900/92 p-3 shadow-2xl backdrop-blur-xl sm:left-auto sm:right-3 sm:translate-x-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold"
                  style={{ background: `${magColor(selected.magnitude)}22`, color: magColor(selected.magnitude) }}
                >
                  M {selected.magnitude.toFixed(1)}
                </span>
                <span className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase">
                  {SOURCES[selected.source].name}
                </span>
              </div>
              <p className="mt-1 truncate text-xs font-semibold text-slate-100">{selected.place}</p>
              <p className="text-[10px] text-slate-500">
                {formatDepth(selected.depth)} · {relativeTime(selected.time)} · {formatUTC(selected.time)}
              </p>
              <p className="mt-0.5 text-[10px] text-slate-500">{tsunamiLabel(selected)}</p>
            </div>
            <a
              href={quakeHref(selected.id)}
              className="focus-ring flex shrink-0 items-center gap-1 rounded-lg bg-mint-400/10 px-2 py-1.5 text-[10px] font-semibold text-mint-300 transition hover:bg-mint-400/20"
            >
              Detail <IconExternal className="size-3" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
