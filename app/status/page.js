"use client";
import { useCallback, useEffect, useState } from "react";
import { Activity, Clock, Database, Gamepad2, RefreshCw, Server, Users, ListOrdered } from "lucide-react";

// Public status page — no login required. Shows dashboard API health,
// database connection and the live ER:LC server (players / queue).
const API = process.env.NEXT_PUBLIC_API_URL || "https://asrp-dashboard-api.onrender.com";

function fmtUptime(sec) {
  if (typeof sec !== "number") return "—";
  const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}
function Row({ icon: Icon, label, value, ok }) {
  return (
    <div className="flex items-center justify-between gap-3 bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-3">
      <span className="flex items-center gap-2 text-zinc-400 text-sm"><Icon className="w-4 h-4 text-rose-400" /> {label}</span>
      <span className={`text-sm font-bold ${ok === true ? "text-emerald-400" : ok === false ? "text-rose-400" : "text-white"}`}>{value}</span>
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

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  const erlc = data?.erlc;
  return (
    <main className="text-white relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-rose-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="relative w-full max-w-xl mx-auto px-4 pt-12 pb-16 space-y-4">
        <div className="text-center">
          <img src="/logo.svg" alt="Arkansas State Roleplay" className="w-16 h-16 mx-auto mb-3 rounded-2xl" />
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center justify-center gap-2"><Activity className="w-6 h-6 text-rose-500" /> Server Status</h1>
          <p className="text-zinc-400 text-sm mt-1">Arkansas State Roleplay — live systems check</p>
        </div>

        <div className="bg-[#18181b]/80 backdrop-blur-2xl border border-zinc-800 rounded-2xl p-5 space-y-2.5 shadow-2xl">
          <Row icon={Server} label="Dashboard API" value={loading ? "Checking…" : data ? "Online" : "Unreachable"} ok={data ? true : error ? false : undefined} />
          <Row icon={Clock} label="API uptime" value={fmtUptime(data?.apiUptimeSec)} />
          <Row icon={Activity} label="Bot uptime (30d)" value={data?.botUptime30d != null ? `${data.botUptime30d}%` : "—"} ok={data?.botUptime30d != null ? data.botUptime30d >= 99 : undefined} />
          <Row icon={Database} label="Database" value={data ? (data.mongoConnected ? "Connected" : "Disconnected") : "—"} ok={data?.mongoConnected} />
          <Row icon={Gamepad2} label="ER:LC server" value={loading ? "Checking…" : erlc ? (erlc.name || "Online") : "Offline / no session"} ok={erlc ? true : data ? false : undefined} />
          <Row icon={Users} label="Players" value={erlc && erlc.players != null ? `${erlc.players}${erlc.maxPlayers != null ? ` / ${erlc.maxPlayers}` : ""}` : "—"} />
          <Row icon={ListOrdered} label="In queue" value={erlc && erlc.queue != null ? String(erlc.queue) : "—"} />
          {error && <p className="text-rose-400 text-sm text-center pt-1">{error}</p>}
          <div className="flex items-center justify-between pt-2">
            <span className="text-zinc-500 text-xs">{data?.at ? `Checked ${new Date(data.at).toLocaleString()}` : ""}</span>
            <button onClick={load} className="inline-flex items-center gap-1.5 text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white px-3 py-1.5 rounded-lg transition-all active:scale-95 cursor-pointer">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>
        </div>
        <p className="text-center text-zinc-600 text-xs">Auto-refreshes every 30 seconds.</p>
      </div>
    </main>
  );
}
