"use client";
import { useCallback, useEffect, useState } from "react";
import { Activity, Clock, Database, Gamepad2, RefreshCw, Server, Users, ListOrdered, Rocket, CalendarDays } from "lucide-react";
import { useRealtime } from "@/lib/realtime";

// Public status page - no login required. Shows dashboard API health,
// database connection, the live ER:LC server (players / queue), a
// 24h player-count chart, an 84-day bot uptime heatmap and recent
// bot deploys. Live via the realtime bus (public `status` topic);
// falls back to a 30s poll when the socket is unavailable.
const API = process.env.NEXT_PUBLIC_API_URL || "https://asrp-dashboard-api.onrender.com";

function fmtUptime(sec) {
  if (typeof sec !== "number") return "-";
  const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}
const fmtTime = (d) => (d ? new Date(d).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "");
const fmtDay = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short" }) : "");

function Row({ icon: Icon, label, value, ok }) {
  return (
    <div className="flex items-center justify-between gap-3 bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-3">
      <span className="flex items-center gap-2 text-zinc-400 text-sm"><Icon className="w-4 h-4 text-rose-400" /> {label}</span>
      <span className={`text-sm font-bold ${ok === true ? "text-emerald-400" : ok === false ? "text-rose-400" : "text-white"}`}>{value}</span>
    </div>
  );
}

function PlayerChart({ history }) {
  const pts = (history || []).filter((h) => h.online);
  if (pts.length < 2) return <p className="text-zinc-500 text-sm italic py-6 text-center">Not enough player data in the last 24 hours yet - samples are taken every minute while the server is up.</p>;
  const W = 640, H = 180, PAD = 8;
  const max = Math.max(10, ...pts.map((p) => p.players || 0), ...pts.map((p) => p.queue || 0));
  const X = (i) => PAD + (i / (pts.length - 1)) * (W - PAD * 2);
  const Y = (v) => H - PAD - (v / max) * (H - PAD * 2 - 14);
  const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${X(i).toFixed(1)},${Y(p.players || 0).toFixed(1)}`).join(" ");
  const area = `${line} L${X(pts.length - 1).toFixed(1)},${H - PAD} L${X(0).toFixed(1)},${H - PAD} Z`;
  const qline = pts.map((p, i) => `${i === 0 ? "M" : "L"}${X(i).toFixed(1)},${Y(p.queue || 0).toFixed(1)}`).join(" ");
  const last = pts[pts.length - 1];
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Player count over the last 24 hours">
        <defs>
          <linearGradient id="plgrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fb7185" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#fb7185" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1={PAD} x2={W - PAD} y1={H - PAD - f * (H - PAD * 2 - 14)} y2={H - PAD - f * (H - PAD * 2 - 14)} stroke="#27272a" strokeWidth="1" />
        ))}
        <path d={area} fill="url(#plgrad)" />
        <path d={line} fill="none" stroke="#fb7185" strokeWidth="2" strokeLinejoin="round" />
        <path d={qline} fill="none" stroke="#34d399" strokeWidth="1.5" strokeDasharray="4 3" opacity="0.8" />
        <circle cx={X(pts.length - 1)} cy={Y(last.players || 0)} r="3.5" fill="#fb7185" />
      </svg>
      <div className="flex items-center justify-between text-[11px] text-zinc-500 mt-1">
        <span>{fmtTime(pts[0].at)} · peak {max}</span>
        <span className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-0.5 bg-rose-400 inline-block" /> Players</span>
          <span className="inline-flex items-center gap-1"><span className="w-2.5 h-0.5 bg-emerald-400 inline-block" /> Queue</span>
        </span>
        <span>{fmtTime(last.at)}</span>
      </div>
    </div>
  );
}

function heatColor(pct) {
  if (pct == null) return "bg-zinc-800";
  if (pct >= 99.9) return "bg-emerald-400";
  if (pct >= 99) return "bg-emerald-500/70";
  if (pct >= 95) return "bg-amber-400";
  if (pct >= 80) return "bg-orange-500";
  return "bg-rose-500";
}

function UptimeHeatmap({ days }) {
  const byDate = new Map((days || []).map((d) => [d.date, d.pct]));
  const cells = [];
  const today = new Date();
  for (let i = 83; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const pct = byDate.has(key) ? byDate.get(key) : null;
    cells.push(
      <span key={key} title={`${key} - ${pct == null ? "no data" : `${pct}% up`}`} className={`w-3 h-3 rounded-[3px] ${heatColor(pct)}`} />
    );
  }
  return (
    <div>
      <div className="flex flex-wrap gap-[3px]">{cells}</div>
      <div className="flex items-center justify-between text-[11px] text-zinc-500 mt-2">
        <span>Bot uptime · last 84 days</span>
        <span className="flex items-center gap-1">Less {[null, 99.95, 99.5, 97, 85, 50].map((p, i) => <span key={i} className={`w-3 h-3 rounded-[3px] ${heatColor(p)}`} />)} More</span>
      </div>
    </div>
  );
}

export default function StatusPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API}/api/status`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Status check failed");
      setData(d); setError("");
    } catch (e) { setError(e.message || "Could not reach the status service"); }
    finally { setLoading(false); }
  }, []);

  useRealtime(["status"], load);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  const erlc = data?.erlc;
  return (
    <main className="text-white relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-rose-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="relative w-full max-w-3xl mx-auto px-4 pt-12 pb-16 space-y-4">
        <div className="text-center">
          <img src="/logo.svg" alt="Arkansas State Roleplay" className="w-16 h-16 mx-auto mb-3 rounded-2xl" />
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center justify-center gap-2"><Activity className="w-6 h-6 text-rose-500" /> Server Status</h1>
          <p className="text-zinc-400 text-sm mt-1">Arkansas State Roleplay - live systems check</p>
        </div>

        <div className="bg-[#18181b]/80 backdrop-blur-2xl border border-zinc-800 rounded-2xl p-5 space-y-2.5 shadow-2xl">
          <Row icon={Server} label="Dashboard API" value={loading ? "Checking..." : data ? "Online" : "Unreachable"} ok={data ? true : error ? false : undefined} />
          <Row icon={Clock} label="API uptime" value={fmtUptime(data?.apiUptimeSec)} />
          <Row icon={Activity} label="Bot uptime (30d)" value={data?.botUptime30d != null ? `${data.botUptime30d}%` : "-"} ok={data?.botUptime30d != null ? data.botUptime30d >= 99 : undefined} />
          <Row icon={Database} label="Database" value={data ? (data.mongoConnected ? "Connected" : "Disconnected") : "-"} ok={data?.mongoConnected} />
          <Row icon={Gamepad2} label="ER:LC server" value={loading ? "Checking..." : erlc ? (erlc.name || "Online") : "Offline / no session"} ok={erlc ? true : data ? false : undefined} />
          <Row icon={Users} label="Players" value={erlc && erlc.players != null ? `${erlc.players}${erlc.maxPlayers != null ? ` / ${erlc.maxPlayers}` : ""}` : "-"} />
          <Row icon={ListOrdered} label="In queue" value={erlc && erlc.queue != null ? String(erlc.queue) : "-"} />
          {error && <p className="text-rose-400 text-sm text-center pt-1">{error}</p>}
          <div className="flex items-center justify-between pt-2">
            <span className="text-zinc-500 text-xs">{data?.at ? `Checked ${new Date(data.at).toLocaleString()}` : ""}</span>
            <button onClick={load} className="inline-flex items-center gap-1.5 text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white px-3 py-1.5 rounded-lg transition-all active:scale-95 cursor-pointer">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>
        </div>

        <div className="bg-[#18181b]/80 backdrop-blur-2xl border border-zinc-800 rounded-2xl p-5 shadow-2xl">
          <h2 className="text-white font-extrabold flex items-center gap-2 mb-3"><Activity className="w-4 h-4 text-rose-400" /> Players - last 24 hours</h2>
          <PlayerChart history={data?.playerHistory} />
        </div>

        <div className="bg-[#18181b]/80 backdrop-blur-2xl border border-zinc-800 rounded-2xl p-5 shadow-2xl">
          <h2 className="text-white font-extrabold flex items-center gap-2 mb-3"><CalendarDays className="w-4 h-4 text-rose-400" /> Uptime history</h2>
          <UptimeHeatmap days={data?.uptimeHeatmap} />
        </div>

        {data?.recentDeploys?.length > 0 && (
          <div className="bg-[#18181b]/80 backdrop-blur-2xl border border-zinc-800 rounded-2xl p-5 shadow-2xl">
            <h2 className="text-white font-extrabold flex items-center gap-2 mb-3"><Rocket className="w-4 h-4 text-rose-400" /> Recent bot deploys</h2>
            <div className="space-y-1.5">
              {data.recentDeploys.map((d, i) => (
                <div key={i} className="flex items-center justify-between bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-sm">
                  <span className="text-zinc-400">{d.at ? `${fmtDay(d.at)} · ${fmtTime(d.at)}` : "-"}</span>
                  <span className="font-mono text-zinc-300">{d.version || d.commit || "unknown"}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="text-center text-zinc-600 text-xs">Live updates as things change · auto-refreshes every 30 seconds.</p>
      </div>
    </main>
  );
}
