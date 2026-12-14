"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Map as MapIcon, Play, Pause, RefreshCw, Flame, Clock3 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify } from "@/lib/dialog";
import ZoomMap from "@/components/ZoomMap";

// Official ER:LC postals map (api.erlc.gg, 5355x5355) - same backdrop as
// the CAD live map. Override with NEXT_PUBLIC_CAD_MAP_URL.
const CAD_MAP_SRC = process.env.NEXT_PUBLIC_CAD_MAP_URL || "https://api.erlc.gg/maps/fall_postals.png";
// LocationX/LocationZ are absolute pixels on the 5355x5355 image
// (origin top-left), not centred ±2677.5 - see cad/page.js.
const ERLC_MAP_SIZE = 5355;
const playerXY = (p) => ({
  x: Math.min(800, Math.max(0, (Number(p.x) / ERLC_MAP_SIZE) * 800)),
  y: Math.min(500, Math.max(0, (Number(p.z) / ERLC_MAP_SIZE) * 500)),
});
const RANGES = [
  { h: 1, label: "Last hour" },
  { h: 6, label: "Last 6 hours" },
  { h: 24, label: "Last 24 hours" },
  { h: 72, label: "Last 3 days" },
  { h: 168, label: "Last 7 days" },
];
const fmt = (d) => (d ? new Date(d).toLocaleString() : "-");

export default function MapHistoryPage() {
  const [hours, setHours] = useState(24);
  const [samples, setSamples] = useState(null);
  const [gaps, setGaps] = useState([]);
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [heatmap, setHeatmap] = useState(null);
  const [showHeat, setShowHeat] = useState(false);
  const [error, setError] = useState("");
  const [mapImgOk, setMapImgOk] = useState(true);

  const load = useCallback(async () => {
    setError("");
    try {
      const r = await apiFetch(`/api/cad/map/history?hours=${hours}`);
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { setError(d.error || "Could not load map history."); setSamples([]); setGaps([]); return; }
      const s = Array.isArray(d.samples) ? d.samples : [];
      setSamples(s);
      setGaps(Array.isArray(d.gaps) ? d.gaps : []);
      setIdx(Math.max(0, s.length - 1));
      setPlaying(false);
    } catch (e) {
      setError(e.message || "Could not load map history.");
      setSamples([]);
    }
  }, [hours]);
  useEffect(() => { load(); }, [load]);
  useAutoRefresh(["staff-ops"], () => { if (!playing) load(); }, 30000);

  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => {
      setIdx((i) => {
        if (i >= (samples?.length || 1) - 1) { setPlaying(false); return i; }
        return i + 1;
      });
    }, 450);
    return () => clearInterval(t);
  }, [playing, samples]);

  const loadHeat = async () => {
    if (showHeat) { setShowHeat(false); return; }
    try {
      const r = await apiFetch(`/api/cad/map/heatmap?hours=${hours}&cell=150`);
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { notify(d.error || "Could not load the heatmap.", "error"); return; }
      setHeatmap(d);
      setShowHeat(true);
    } catch (e) {
      notify(e.message || "Could not load the heatmap.", "error");
    }
  };

  const current = useMemo(() => {
    if (!samples || !samples.length) return null;
    return samples[Math.min(idx, samples.length - 1)];
  }, [samples, idx]);

  const cellW = heatmap ? (heatmap.cell / ERLC_MAP_SIZE) * 800 : 0;
  const cellH = heatmap ? (heatmap.cell / ERLC_MAP_SIZE) * 500 : 0;

  return (
    <div className="space-y-6 animate-fade-in max-w-5xl">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight flex items-center gap-3"><MapIcon className="w-8 h-8 text-rose-400" /> Map History</h1>
          <p className="text-zinc-400 mt-1">Player positions are sampled every minute while the ER:LC server is online (kept for 7 days). Scrub the timeline to replay patrol movement, or flip on the heatmap to see where the server lives.</p>
        </div>
        <button onClick={load} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-bold"><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
      </div>

      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error}</div>}

      <div className="flex flex-wrap items-center gap-2">
        {RANGES.map((r) => (
          <button key={r.h} onClick={() => setHours(r.h)} className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${hours === r.h ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-400 border-white/10 hover:bg-white/10"}`}>{r.label}</button>
        ))}
        <button onClick={loadHeat} className={`ml-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${showHeat ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10"}`}>
          <Flame size={13} /> {showHeat ? "Heatmap on" : "Show heatmap"}
        </button>
      </div>

      <div className="card p-4 space-y-3">
        <div className="relative rounded-2xl border border-white/10 bg-zinc-950/70 overflow-hidden">
          <ZoomMap>
            {({ scale }) => (
              <>
                {mapImgOk ? (
                  <>
                    <image href={CAD_MAP_SRC} x="0" y="0" width="800" height="500" preserveAspectRatio="none" onError={(e) => { const t = e.currentTarget; if (t.getAttribute('href') !== '/erlc-map.jpg') t.setAttribute('href', '/erlc-map.jpg'); else setMapImgOk(false); }} />
                    <rect x="0" y="0" width="800" height="500" fill="#000000" opacity="0.18" pointerEvents="none" />
                  </>
                ) : (
                  <>
                    {Array.from({ length: 9 }, (_, i) => <line key={`v${i}`} x1={100 * i} y1="0" x2={100 * i} y2="500" stroke="#ffffff" strokeOpacity="0.04" />)}
                    {Array.from({ length: 6 }, (_, i) => <line key={`h${i}`} x1="0" y1={100 * i} x2="800" y2={100 * i} stroke="#ffffff" strokeOpacity="0.04" />)}
                    <path d="M0,310 C200,270 420,350 800,285" stroke="#1d4ed8" strokeWidth="10" fill="none" opacity="0.35" />
                    <path d="M60,480 C260,340 480,300 740,120" stroke="#3f3f46" strokeWidth="3" fill="none" />
                    <path d="M0,140 C300,180 520,120 800,200" stroke="#3f3f46" strokeWidth="3" fill="none" />
                  </>
                )}
                {showHeat && heatmap && (heatmap.cells || []).map((c, i) => {
                  const cx = (Number(c.x) / ERLC_MAP_SIZE) * 800 - cellW / 2;
                  const cy = (Number(c.z) / ERLC_MAP_SIZE) * 500 - cellH / 2;
                  const intensity = heatmap.max ? c.count / heatmap.max : 0;
                  return <rect key={i} x={cx} y={cy} width={cellW} height={cellH} fill="#f43f5e" opacity={0.06 + intensity * 0.5} />;
                })}
                {!showHeat && (current?.points || []).map((p, i) => {
                  const xy = playerXY(p);
                  return (
                    <g key={i}>
                      <title>{p.n}</title>
                      <circle cx={xy.x} cy={xy.y} r={4 / scale} fill="#e2e8f0" fillOpacity="0.9" stroke="#000" strokeOpacity="0.5" strokeWidth={0.75 / scale} />
                    </g>
                  );
                })}
              </>
            )}
          </ZoomMap>
        </div>
        <p className="text-[11px] text-zinc-500">Scroll or pinch to zoom into the postals/streets map, drag to pan. Double-click zooms in on a spot.</p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => { if (!playing && samples && idx >= samples.length - 1) setIdx(0); setPlaying((v) => !v); }}
            disabled={!samples || samples.length < 2}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition disabled:opacity-40"
          >
            {playing ? <Pause size={13} /> : <Play size={13} />} {playing ? "Pause" : "Play"}
          </button>
          <input
            type="range"
            min={0}
            max={Math.max(0, (samples?.length || 1) - 1)}
            value={Math.min(idx, Math.max(0, (samples?.length || 1) - 1))}
            disabled={!samples || samples.length < 2}
            onChange={(e) => { setPlaying(false); setIdx(Number(e.target.value)); }}
            className="flex-1 min-w-[180px] accent-rose-500"
          />
          <span className="text-xs text-zinc-400 tabular-nums shrink-0">
            {current ? `${fmt(current.at)} · ${(current.points || []).length} players` : "-"}
          </span>
        </div>
        <p className="text-zinc-500 text-[11px]">
          {samples === null ? "Loading recorded positions..." : samples.length === 0
            ? "No recorded positions in this window yet. Sampling runs every minute while the server is online, and history is kept for 7 days - check back after some sessions."
            : `${samples.length} samples · ${fmt(samples[0].at)} → ${fmt(samples[samples.length - 1].at)}${showHeat && heatmap ? ` · heatmap from ${heatmap.samplesUsed} samples` : ""}`}
        </p>
      </div>

      <div className="card p-5 space-y-2">
        <h2 className="text-white font-extrabold flex items-center gap-2"><Clock3 size={16} className="text-rose-400" /> Coverage gaps</h2>
        {samples === null ? (
          <p className="text-zinc-500 text-sm italic">Loading...</p>
        ) : gaps.length === 0 ? (
          <p className="text-zinc-500 text-sm italic">Continuous coverage - no gaps over 5 minutes in this window.</p>
        ) : (
          gaps.map((g, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 bg-black/40 border border-rose-500/20 rounded-xl px-3.5 py-2.5 text-sm">
              <span className="text-rose-200 font-bold">{fmt(g.from)} → {fmt(g.to)}</span>
              <span className="text-zinc-500 text-xs">{g.minutes} min with no recorded positions (server offline or empty)</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
