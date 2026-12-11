"use client";
import { useEffect, useState } from "react";
import { Crown, Server, Play, Zap, Power, RefreshCw, Users, Shield, Lock } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction } from "@/lib/dialog";

// Ownership-only server controls. The API enforces MGMT_ROLES on these
// session endpoints server-side; this gate just avoids rendering controls
// the signed-in user can't use. (Was a "Coming next" placeholder stub.)
export default function AdministrationPage() {
  const [role, setRole] = useState(null);
  const [status, setStatus] = useState(null);
  const [stats, setStats] = useState(null);
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);

  const load = () => {
    Promise.all([
      apiFetch("/api/admin/session/status").then((r) => r.json()).catch(() => null),
      apiFetch("/api/stats/dashboard").then((r) => r.json()).catch(() => null),
    ]).then(([s, d]) => {
      setStatus(s && !s.error ? s : null);
      setStats(d && !d.error ? d : null);
      setLoading(false);
    });
  };

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setRole(d.role || null)).catch(() => {});
    load();
  }, []);

  const sessionAction = async (action) => {
    if (action === "shutdown" && !(await confirmAction({ title: "Shut down the ER:LC server?", message: "Active shifts will be auto-ended after 15 minutes.", confirmText: "Shut down", danger: true }))) return;
    setBusy(action);
    try {
      const res = await apiFetch(`/api/admin/session/${action}`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (data.success || res.ok) {
        notify(`Session ${action} executed!`);
        setTimeout(load, 1500);
      } else {
        notify(`Error: ${data.error || "request failed"}`);
      }
    } catch (err) {
      notify(err.message || "Failed to execute session command");
    }
    setBusy("");
  };

  if (role && role !== "ownership") {
    return (
      <div className="card p-10 text-center">
        <Lock className="w-8 h-8 text-rose-400 mx-auto mb-3" />
        <h1 className="text-xl font-extrabold text-white">Ownership access required</h1>
        <p className="text-zinc-400 text-sm mt-2">The Administration page is restricted to the Ownership tier.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight flex items-center gap-3">
          <Crown className="w-8 h-8 text-amber-400" /> Administration
        </h1>
        <p className="text-zinc-400 mt-1">Server session controls and guild overview — Ownership tier.</p>
      </div>

      {/* ER:LC session status + controls */}
      <div className="card p-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-rose-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative flex items-center justify-between flex-wrap gap-3 mb-6">
          <h2 className="text-lg font-bold text-white flex items-center gap-2"><Server className="w-5 h-5 text-rose-500" /> ER:LC Server Session</h2>
          <div className="flex items-center gap-2">
            <span className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-widest border flex items-center gap-2 ${status?.isOnline ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border-rose-500/20"}`}>
              <span className={`w-2 h-2 rounded-full ${status?.isOnline ? "bg-emerald-400 animate-pulse" : "bg-rose-400"}`} />
              {loading ? "Checking…" : status?.isOnline ? "Online" : "Offline"}
            </span>
            <button onClick={load} className="bg-white/5 hover:bg-white/10 border border-white/10 text-white p-2 rounded-lg transition-all active:scale-[0.95]" title="Refresh">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="relative grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: "Players", value: status ? `${status.players ?? 0}/${status.maxPlayers || 40}` : "—" },
            { label: "Queue", value: status?.queue ?? "—" },
            { label: "Staff In-Game", value: status?.staff ?? "—" },
            { label: "Join Code", value: status?.joinCode || "—", mono: true },
          ].map((c) => (
            <div key={c.label} className="bg-black/40 border border-white/5 p-4 rounded-xl min-w-0">
              <p className="text-zinc-500 text-[10px] uppercase font-bold mb-1">{c.label}</p>
              <p className={`text-xl font-extrabold text-white truncate ${c.mono ? "font-mono text-rose-400 tracking-wider" : "tabular-nums"}`}>{c.value}</p>
            </div>
          ))}
        </div>

        <div className="relative flex flex-wrap gap-3">
          <button onClick={() => sessionAction("start")} disabled={!!busy} className="flex items-center gap-2 bg-rose-600 hover:bg-rose-500 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-all shadow-lg shadow-rose-900/30 active:scale-[0.97] disabled:opacity-50">
            <Play className="w-4 h-4" /> {busy === "start" ? "Starting…" : "Start Session"}
          </button>
          <button onClick={() => sessionAction("boost")} disabled={!!busy} className="flex items-center gap-2 bg-amber-600/15 hover:bg-amber-600 text-amber-300 hover:text-white border border-amber-600/25 px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.97] disabled:opacity-50">
            <Zap className="w-4 h-4" /> {busy === "boost" ? "Boosting…" : "Boost Player Count"}
          </button>
          <button onClick={() => sessionAction("shutdown")} disabled={!!busy} className="flex items-center gap-2 bg-white/5 hover:bg-rose-600 text-white border border-white/10 px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.97] disabled:opacity-50">
            <Power className="w-4 h-4" /> {busy === "shutdown" ? "Shutting down…" : "Shutdown Server"}
          </button>
        </div>
      </div>

      {/* Guild overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-6">
          <h3 className="text-white font-bold flex items-center gap-2 mb-4"><Users className="w-5 h-5 text-indigo-400" /> Discord Guild</h3>
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="bg-black/40 border border-white/5 rounded-xl p-4">
              <p className="text-zinc-500 text-[10px] uppercase font-bold">Members</p>
              <p className="text-white text-2xl font-extrabold tabular-nums mt-1">{stats?.memberCount ?? "—"}</p>
            </div>
            <div className="bg-black/40 border border-white/5 rounded-xl p-4">
              <p className="text-zinc-500 text-[10px] uppercase font-bold">Online</p>
              <p className="text-emerald-400 text-2xl font-extrabold tabular-nums mt-1">{stats?.onlineCount ?? "—"}</p>
            </div>
          </div>
        </div>
        <div className="card p-6">
          <h3 className="text-white font-bold flex items-center gap-2 mb-4"><Shield className="w-5 h-5 text-emerald-400" /> Operations</h3>
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="bg-black/40 border border-white/5 rounded-xl p-4">
              <p className="text-zinc-500 text-[10px] uppercase font-bold">Active Shifts</p>
              <p className="text-white text-2xl font-extrabold tabular-nums mt-1">{stats?.activeShifts ?? "—"}</p>
            </div>
            <div className="bg-black/40 border border-white/5 rounded-xl p-4">
              <p className="text-zinc-500 text-[10px] uppercase font-bold">Punishments Today</p>
              <p className="text-white text-2xl font-extrabold tabular-nums mt-1">{stats?.todayPunishments ?? "—"}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
