"use client";
import { useEffect, useState } from "react";
import {
  Crown, Server, Play, Zap, Power, RefreshCw, Users, Shield, Lock,
  Activity, Database, Bot, History, AlertTriangle, TimerReset, Eraser,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction } from "@/lib/dialog";
import { ROLE_LABELS, ROLE_ORDER } from "@/lib/roles";

// Ownership-only Administration panel: ER:LC session controls, system/bot
// health, guild + staff-tier overview, ops counters, recent audit activity,
// and a danger zone. Every endpoint used here is enforced server-side
// (session actions = Management+, the rest = Ownership only); the role gate
// below just avoids rendering controls the signed-in user can't use.
export default function AdministrationPage() {
  const [role, setRole] = useState(null);
  const [roleChecked, setRoleChecked] = useState(false);
  const [status, setStatus] = useState(null);
  const [stats, setStats] = useState(null);
  const [overview, setOverview] = useState(null);
  const [audit, setAudit] = useState([]);
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);

  const load = () => {
    Promise.all([
      apiFetch("/api/admin/session/status").then((r) => r.json()).catch(() => null),
      apiFetch("/api/stats/dashboard").then((r) => r.json()).catch(() => null),
      apiFetch("/api/admin/overview").then((r) => r.json()).catch(() => null),
      apiFetch("/api/management/audit?limit=15").then((r) => r.json()).catch(() => null),
    ]).then(([s, d, o, a]) => {
      setStatus(s && !s.error ? s : null);
      setStats(d && !d.error ? d : null);
      setOverview(o && !o.error ? o : null);
      setAudit(Array.isArray(a) ? a : []);
      setLoading(false);
    });
  };

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setRole(d.role || null)).catch(() => {}).finally(() => setRoleChecked(true));
    load();
  }, []);

  const sessionAction = async (action) => {
    if (action === "shutdown" && !(await confirmAction({ title: "Shut down the ER:LC server?", message: "Active shifts will be auto-ended after 15 minutes.", confirmText: "Shut down", danger: true }))) return;
    setBusy(action);
    try {
      const res = await apiFetch(`/api/admin/session/${action}`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (data.success || res.ok) {
        notify(`Session ${action} executed!`, "success");
        setTimeout(load, 1500);
      } else {
        notify(data.error || "Session request failed", "error");
      }
    } catch (err) {
      notify(err.message || "Failed to execute session command", "error");
    }
    setBusy("");
  };

  const endAllShifts = async () => {
    if (!(await confirmAction({
      title: "End ALL active shifts?",
      message: "Every on-duty and on-break shift will be ended immediately, duty roles removed, and the shift log posted. This cannot be undone.",
      confirmText: "End all shifts",
      danger: true,
    }))) return;
    setBusy("end-all");
    try {
      const res = await apiFetch("/api/admin/shifts/end-all", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (data.success) { notify(`Ended ${data.ended} shift${data.ended === 1 ? "" : "s"}.`, "success"); load(); }
      else notify(data.error || "Failed to end shifts", "error");
    } catch (e) { notify(e.message, "error"); }
    setBusy("");
  };

  const clearCaches = async () => {
    if (!(await confirmAction({
      title: "Clear API caches?",
      message: "The staff-list and guild-roles caches will be rebuilt on next use. Use this after changing Discord roles so the dashboard picks it up immediately.",
      confirmText: "Clear caches",
      danger: true,
    }))) return;
    setBusy("cache");
    try {
      const res = await apiFetch("/api/admin/cache/clear", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (data.success) { notify("Caches cleared — they'll rebuild on next use.", "success"); load(); }
      else notify(data.error || "Failed to clear caches", "error");
    } catch (e) { notify(e.message, "error"); }
    setBusy("");
  };

  if (roleChecked && role !== "ownership") {
    return (
      <div className="card p-10 text-center">
        <Lock className="w-8 h-8 text-rose-400 mx-auto mb-3" />
        <h1 className="text-xl font-extrabold text-white">Ownership access required</h1>
        <p className="text-zinc-400 text-sm mt-2">The Administration page is restricted to the Ownership tier.</p>
      </div>
    );
  }

  const fmtUptime = (sec) => {
    if (sec == null) return "—";
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    if (d) return `${d}d ${h}h`;
    if (h) return `${h}h ${m}m`;
    return `${m}m`;
  };

  const system = overview?.system;
  const tierCounts = overview?.staffTiers || {};
  const tierEntries = ROLE_ORDER.filter((r) => tierCounts[r] != null).map((r) => [r, tierCounts[r]]);
  const maxTier = Math.max(1, ...tierEntries.map(([, n]) => n));

  const opCounters = [
    { label: "Active Shifts", value: stats?.activeShifts ?? overview?.counts?.activeShifts },
    { label: "Punishments Today", value: stats?.todayPunishments },
    { label: "Open Tickets", value: overview?.counts?.openTickets },
    { label: "Active Infractions", value: overview?.counts?.activeInfractions },
    { label: "Pending LOA", value: overview?.counts?.pendingLOA },
    { label: "Pending BOLOs", value: overview?.counts?.pendingBOLO },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <Crown className="w-8 h-8 text-amber-400" /> Administration
          </h1>
          <p className="text-zinc-400 mt-1">Server session controls, system health, guild overview and danger zone — Ownership tier.</p>
        </div>
        <button onClick={load} className="bg-white/5 hover:bg-white/10 border border-white/10 text-white p-2 rounded-lg transition-all active:scale-[0.95]" title="Refresh everything">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* ER:LC session status + controls */}
      <div className="card p-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-rose-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative flex items-center justify-between flex-wrap gap-3 mb-6">
          <h2 className="text-lg font-bold text-white flex items-center gap-2"><Server className="w-5 h-5 text-rose-500" /> ER:LC Server Session</h2>
          <span className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-widest border flex items-center gap-2 ${status?.isOnline ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border-rose-500/20"}`}>
            <span className={`w-2 h-2 rounded-full ${status?.isOnline ? "bg-emerald-400 animate-pulse" : "bg-rose-400"}`} />
            {loading ? "Checking…" : status?.isOnline ? "Online" : "Offline"}
          </span>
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

      {/* System / bot health + Operations */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-6">
          <h3 className="text-white font-bold flex items-center gap-2 mb-4"><Activity className="w-5 h-5 text-emerald-400" /> Dashboard API &amp; Bot</h3>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-zinc-500 flex items-center gap-2"><TimerReset className="w-4 h-4" /> API uptime</span>
              <span className="text-white font-bold tabular-nums">{fmtUptime(system?.uptimeSec)}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-zinc-500 flex items-center gap-2"><Database className="w-4 h-4" /> MongoDB</span>
              <span className={`font-bold ${system?.mongo === "connected" ? "text-emerald-400" : "text-rose-400"}`}>{system?.mongo || "—"}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-zinc-500 flex items-center gap-2"><Bot className="w-4 h-4" /> Discord bot token</span>
              <span className="text-white font-bold">{overview?.bot ? `${overview.bot.username} ✓` : "—"}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-zinc-500">Memory / Node</span>
              <span className="text-zinc-300 tabular-nums">{system ? `${system.memoryMB} MB · ${system.node}` : "—"}</span>
            </div>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="text-white font-bold flex items-center gap-2 mb-4"><Shield className="w-5 h-5 text-emerald-400" /> Operations</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-center">
            {opCounters.map((c) => (
              <div key={c.label} className="bg-black/40 border border-white/5 rounded-xl p-3">
                <p className="text-zinc-500 text-[10px] uppercase font-bold">{c.label}</p>
                <p className="text-white text-xl font-extrabold tabular-nums mt-1">{c.value ?? "—"}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Guild + staff tiers */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-6">
          <h3 className="text-white font-bold flex items-center gap-2 mb-4"><Users className="w-5 h-5 text-indigo-400" /> Discord Guild</h3>
          <div className="flex items-center gap-3 mb-4 min-w-0">
            {overview?.guild?.icon
              ? <img src={overview.guild.icon} alt="" className="w-12 h-12 rounded-2xl border border-white/10 shrink-0" />
              : <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0"><Server className="w-5 h-5 text-zinc-400" /></div>}
            <div className="min-w-0">
              <p className="text-white font-extrabold truncate">{overview?.guild?.name || stats?.serverName || "—"}</p>
              <p className="text-zinc-500 text-xs">Members <span className="text-zinc-200 font-bold tabular-nums">{overview?.guild?.memberCount ?? stats?.memberCount ?? "—"}</span> · Online <span className="text-emerald-400 font-bold tabular-nums">{overview?.guild?.onlineCount ?? stats?.onlineCount ?? "—"}</span></p>
            </div>
          </div>
          <div className="space-y-2">
            {tierEntries.length === 0 && <p className="text-zinc-500 text-xs italic">Staff tier counts unavailable (cache cold — open Management → Staff once, or they appear here on refresh).</p>}
            {tierEntries.map(([tier, n]) => (
              <div key={tier} className="flex items-center gap-3">
                <span className="text-zinc-400 text-xs font-bold w-32 truncate">{ROLE_LABELS[tier] || tier}</span>
                <div className="flex-1 h-2 rounded-full bg-white/5 overflow-hidden">
                  <div className="h-full rounded-full bg-rose-500/70 transition-all" style={{ width: `${Math.max(4, Math.round((n / maxTier) * 100))}%` }} />
                </div>
                <span className="text-white text-xs font-bold tabular-nums w-8 text-right">{n}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent audit activity */}
        <div className="card p-6">
          <h3 className="text-white font-bold flex items-center gap-2 mb-4"><History className="w-5 h-5 text-amber-400" /> Recent Audit Activity</h3>
          {audit.length === 0 ? (
            <p className="text-zinc-500 text-sm italic">No audit entries yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {audit.map((a) => (
                <div key={a._id} className="flex items-start justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="text-zinc-200 font-bold truncate">{a.action}</p>
                    <p className="text-zinc-500 text-[11px] truncate">{a.targetType} · <span className="font-mono">{String(a.targetId || "").slice(0, 18)}</span> · by <span className="font-mono">{String(a.actorId || "").slice(0, 10)}…</span></p>
                  </div>
                  <span className="text-zinc-600 text-[10px] tabular-nums shrink-0">{new Date(a.timestamp).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Danger zone */}
      <div className="card p-6 border-rose-500/20 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-rose-500/5 rounded-full blur-3xl pointer-events-none" />
        <h3 className="relative text-white font-bold flex items-center gap-2 mb-1"><AlertTriangle className="w-5 h-5 text-rose-400" /> Danger Zone</h3>
        <p className="relative text-zinc-500 text-xs mb-5">Irreversible bulk actions. Both are audit-logged and announced in the shift log where relevant.</p>
        <div className="relative flex flex-wrap gap-3">
          <button onClick={endAllShifts} disabled={!!busy} className="flex items-center gap-2 bg-rose-600/15 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-600/30 px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.97] disabled:opacity-50">
            <TimerReset className="w-4 h-4" /> {busy === "end-all" ? "Ending…" : "End All Active Shifts"}
          </button>
          <button onClick={clearCaches} disabled={!!busy} className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-zinc-200 border border-white/10 px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.97] disabled:opacity-50">
            <Eraser className="w-4 h-4" /> {busy === "cache" ? "Clearing…" : "Clear API Caches"}
          </button>
        </div>
      </div>
    </div>
  );
}
