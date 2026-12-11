"use client";
import { useEffect, useMemo, useState } from "react";
import {
  Crown, Server, Play, Zap, Power, RefreshCw, Users, Shield, Lock,
  Activity, Database, Bot, History, AlertTriangle, TimerReset, Eraser,
  BarChart3, ArrowUp, ArrowDown, Eye, Star, X, Trash2, Gauge, Search,
  MessagesSquare, TicketCheck, ShieldAlert, Megaphone, Ban, Check, Handshake, ExternalLink,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction } from "@/lib/dialog";
import { ROLE_LABELS, ROLE_ORDER } from "@/lib/roles";

// Ownership-only Administration panel, tabbed:
//  Overview       — ER:LC session controls, system/bot health, guild + tiers,
//                   ops counters, audit feed, danger zone.
//  Staff Activity — who has/hasn't been active (shifts + Discord) lately.
//  Marketplace    — ad queue order, approvals, grant/revoke items.
//  Quotas         — bot weekly quota requirement, progress, exemptions.
//  Discord        — lockdown, announcement sender, lock joins, message + audit logs.
//  Tickets        — response/claim analytics + ticket blacklist.
//  Analytics      — 14-day server messages / joins / voice.
//  Bot Control    — SERVER OWNER ONLY: maintenance mode, disabling
//                   commands, whole systems and ticket types.
// Every endpoint is enforced server-side; the gates here only hide UI.

const INPUT = "w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500/50";
const BTN = "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-[0.95] disabled:opacity-50";
const BTN_RED = `${BTN} bg-rose-600/15 hover:bg-rose-600 text-rose-200 hover:text-white border border-rose-600/30`;
const BTN_GHOST = `${BTN} bg-white/5 hover:bg-white/10 text-zinc-200 border border-white/10`;
const BTN_GREEN = `${BTN} bg-emerald-600/15 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-600/30`;

const fmtDateTime = (d) => (d ? new Date(d).toLocaleString() : "—");
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : "—");
const fmtMins = (m) => (m == null || isNaN(m) ? "—" : m < 60 ? `${Math.round(m)}m` : `${(m / 60).toFixed(1)}h`);
const fmtDur = (mins) => {
  const h = Math.floor((mins || 0) / 60);
  const m = Math.round((mins || 0) % 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

function TabBar({ tab, setTab, isServerOwner }) {
  const tabs = [
    { id: "overview", label: "Overview", icon: Gauge },
    { id: "activity", label: "Staff Activity", icon: Activity },
    { id: "marketplace", label: "Marketplace", icon: Megaphone },
    { id: "quotas", label: "Quotas", icon: TimerReset },
    { id: "discord", label: "Discord", icon: Server },
    { id: "tickets", label: "Tickets", icon: TicketCheck },
    { id: "partnerships", label: "Partnerships", icon: Handshake },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    ...(isServerOwner ? [{ id: "botcontrol", label: "Bot Control", icon: Bot }] : []),
  ];
  return (
    <div className="flex gap-1.5 flex-wrap">
      {tabs.map((t) => {
        const Icon = t.icon;
        const active = tab === t.id;
        return (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all active:scale-[0.97] ${
              active
                ? "bg-rose-600 text-white border-rose-500 shadow-lg shadow-rose-900/30"
                : "bg-white/5 hover:bg-white/10 text-zinc-300 border-white/10"
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {t.label}
          </button>
        );
      })}
    </div>
  );
}

export default function AdministrationPage() {
  const [role, setRole] = useState(null);
  const [isServerOwner, setIsServerOwner] = useState(false);
  const [roleChecked, setRoleChecked] = useState(false);
  const [tab, setTab] = useState("overview");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        setRole(d.role || null);
        setIsServerOwner(!!d.isServerOwner);
      })
      .catch(() => {})
      .finally(() => setRoleChecked(true));
  }, []);

  if (roleChecked && role !== "ownership") {
    return (
      <div className="card p-10 text-center">
        <Lock className="w-8 h-8 text-rose-400 mx-auto mb-3" />
        <h1 className="text-xl font-extrabold text-white">Ownership access required</h1>
        <p className="text-zinc-400 text-sm mt-2">The Administration page is restricted to the Ownership tier.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight flex items-center gap-3">
          <Crown className="w-8 h-8 text-amber-400" /> Administration
        </h1>
        <p className="text-zinc-400 mt-1">Server, staff, marketplace, quota, Discord and bot management — Ownership tier{isServerOwner ? ", Bot Control for the server owner" : ""}.</p>
      </div>
      <TabBar tab={tab} setTab={setTab} isServerOwner={isServerOwner} />
      {tab === "overview" && <OverviewTab />}
      {tab === "activity" && <StaffActivityTab />}
      {tab === "marketplace" && <MarketplaceTab />}
      {tab === "quotas" && <QuotasAdminTab />}
      {tab === "discord" && <DiscordTab isServerOwner={isServerOwner} />}
      {tab === "tickets" && <TicketsAdminTab />}
      {tab === "partnerships" && <PartnershipsTab />}
      {tab === "analytics" && <AnalyticsTab />}
      {tab === "botcontrol" && isServerOwner && <BotControlTab />}
    </div>
  );
}

// ───────────────────────── OVERVIEW ─────────────────────────
function OverviewTab() {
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

  useEffect(() => { load(); }, []);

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
      confirmText: "Clear API Caches",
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
      <div className="flex justify-end">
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

// ───────────────────────── STAFF ACTIVITY ─────────────────────────
function StaffActivityTab() {
  const [rows, setRows] = useState(null);
  const [activityAvailable, setActivityAvailable] = useState(true);
  const [filter, setFilter] = useState("all");

  const load = () => {
    apiFetch("/api/admin/staff-activity")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) { notify(d.error, "error"); setRows([]); return; }
        setRows(Array.isArray(d.rows) ? d.rows : []);
        setActivityAvailable(d.activityAvailable !== false);
      })
      .catch(() => setRows([]));
  };
  useEffect(load, []);

  const shown = useMemo(() => {
    if (!rows) return [];
    if (filter === "inactive") return rows.filter((r) => r.inactive);
    if (filter === "ingame") return rows.filter((r) => r.inGameNow);
    return rows;
  }, [rows, filter]);

  return (
    <div className="space-y-4">
      <div className="card p-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-white font-extrabold flex items-center gap-2"><Activity className="w-5 h-5 text-rose-400" /> Staff Activity — last 14 days</h2>
            <p className="text-zinc-500 text-xs mt-1">
              Shifts from the shift system + Discord messages/voice from the bot. Staff with <b className="text-rose-300">no shift and no Discord message in 7+ days</b> are flagged inactive.
            </p>
          </div>
          <div className="flex gap-1.5">
            {[["all", "Everyone"], ["inactive", "Inactive only"], ["ingame", "In-game now"]].map(([id, label]) => (
              <button key={id} onClick={() => setFilter(id)} className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${filter === id ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10"}`}>{label}</button>
            ))}
          </div>
        </div>
        {!activityAvailable && (
          <p className="mt-3 text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2 text-xs">
            Discord per-user activity is empty so far — it starts filling once the updated bot (with per-user message/voice tracking) is deployed and members talk in Discord.
          </p>
        )}
      </div>

      {rows === null ? (
        <p className="text-zinc-500 text-sm italic px-1">Loading staff activity…</p>
      ) : shown.length === 0 ? (
        <p className="text-zinc-500 text-sm italic px-1">Nobody matches this filter.</p>
      ) : (
        <div className="space-y-2">
          {shown.map((r) => (
            <div key={r.discordId} className={`card p-4 flex flex-wrap items-center gap-4 ${r.inactive ? "border-rose-500/30" : ""}`}>
              <div className="min-w-0 w-48">
                <p className="text-white font-bold truncate">{r.username}</p>
                <p className="text-zinc-500 text-[11px]">{ROLE_LABELS[r.role] || r.role} · <span className="font-mono">{r.discordId}</span></p>
              </div>
              <div className="flex gap-4 text-center text-xs">
                <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Shifts</p><p className="text-white font-extrabold tabular-nums">{r.shifts14d} · {fmtDur(r.shiftMinutes14d)}</p></div>
                <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Last shift</p><p className="text-zinc-200 font-bold">{fmtDate(r.lastShiftAt)}</p></div>
                <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Discord msgs</p><p className="text-white font-extrabold tabular-nums">{r.messages14d}</p></div>
                <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Voice</p><p className="text-white font-extrabold tabular-nums">{fmtMins(r.vcMinutes14d)}</p></div>
                <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Last msg</p><p className="text-zinc-200 font-bold">{r.lastMessageDay ? fmtDate(r.lastMessageDay + "T12:00:00Z") : "never"}</p></div>
              </div>
              <div className="ml-auto flex gap-1.5 flex-wrap">
                {r.inGameNow && <span className="px-2 py-1 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">IN-GAME NOW</span>}
                {r.inactive && <span className="px-2 py-1 rounded-md text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30 flex items-center gap-1"><ShieldAlert className="w-3 h-3" /> INACTIVE 7D+</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ───────────────────────── MARKETPLACE ─────────────────────────
function MarketplaceTab() {
  const [ads, setAds] = useState([]);
  const [posted, setPosted] = useState([]);
  const [tiers, setTiers] = useState({});
  const [viewAd, setViewAd] = useState(null);
  const [busyId, setBusyId] = useState("");
  const [mode, setMode] = useState("role"); // role | ad
  const [form, setForm] = useState({ discordId: "", gamepassId: "", robloxId: "", adContent: "", giveawayPrize: "", priority: false });
  const [revokeForm, setRevokeForm] = useState({ discordId: "", gamepassId: "" });

  const load = () => {
    apiFetch("/api/admin/marketplace/ads?status=queued,pending_review")
      .then((r) => r.json())
      .then((d) => {
        setAds(Array.isArray(d.ads) ? d.ads : []);
        if (d.tiers) setTiers(d.tiers);
      })
      .catch(() => {});
    apiFetch("/api/admin/marketplace/ads?status=posted")
      .then((r) => r.json())
      .then((d) => setPosted(Array.isArray(d.ads) ? d.ads.slice(0, 8) : []))
      .catch(() => {});
  };
  useEffect(load, []);

  const patchAd = async (id, body, msg) => {
    setBusyId(id);
    try {
      const res = await apiFetch(`/api/admin/marketplace/ads/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success) { notify(msg, "success"); load(); if (viewAd?._id === id) setViewAd(d.ad); }
      else notify(d.error || "Failed to update advertisement", "error");
    } catch (e) { notify(e.message, "error"); }
    setBusyId("");
  };
  const moveAd = async (id, direction) => {
    setBusyId(id + direction);
    try {
      const res = await apiFetch(`/api/admin/marketplace/ads/${id}/move`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ direction }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success) setAds(d.ads);
      else notify(d.error || "Could not move", "error");
    } catch (e) { notify(e.message, "error"); }
    setBusyId("");
  };
  const revokeAd = async (ad) => {
    if (!(await confirmAction({ title: "Remove this advertisement from the queue?", message: "It will be marked revoked and the bot will no longer post it.", confirmText: "Revoke", danger: true }))) return;
    patchAd(ad._id, { status: "revoked" }, "Advertisement revoked.");
  };

  const tierEntries = Object.entries(tiers);
  const roleTiers = tierEntries.filter(([, t]) => t.type === "role");
  const adTiers = tierEntries.filter(([, t]) => t.type !== "role");
  const pending = ads.filter((a) => a.status === "pending_review");
  const queued = ads.filter((a) => a.status === "queued");

  const submitGrant = async () => {
    try {
      if (mode === "role") {
        const res = await apiFetch("/api/admin/marketplace/grant-role", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ discordId: form.discordId.trim(), gamepassId: form.gamepassId }) });
        const d = await res.json().catch(() => ({}));
        if (res.ok) notify("Marketplace role granted.", "success");
        else notify(d.error || "Grant failed", "error");
      } else {
        const res = await apiFetch("/api/admin/marketplace/ads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ discordId: form.discordId.trim(), robloxId: form.robloxId.trim(), gamepassId: form.gamepassId, adContent: form.adContent, giveawayPrize: form.giveawayPrize, priority: form.priority }) });
        const d = await res.json().catch(() => ({}));
        if (res.ok) { notify("Advertisement queued.", "success"); load(); }
        else notify(d.error || "Could not queue advertisement", "error");
      }
    } catch (e) { notify(e.message, "error"); }
  };
  const submitRevokeRole = async () => {
    if (!(await confirmAction({ title: "Revoke this marketplace role?", message: "The member will immediately lose the AKSRP Plus/Premium role in Discord.", confirmText: "Revoke role", danger: true }))) return;
    try {
      const res = await apiFetch("/api/admin/marketplace/revoke-role", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ discordId: revokeForm.discordId.trim(), gamepassId: revokeForm.gamepassId }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok) notify("Marketplace role revoked.", "success");
      else notify(d.error || "Revoke failed", "error");
    } catch (e) { notify(e.message, "error"); }
  };

  const AdRow = ({ ad, i, total, showMove }) => (
    <div className="bg-black/40 border border-white/5 rounded-xl p-3.5 flex flex-wrap items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-white text-sm font-bold truncate">
          {ad.priority && <Star className="w-3.5 h-3.5 text-amber-400 inline mr-1 -mt-0.5" fill="currentColor" />}
          {ad.tierName} <span className="text-zinc-500 font-normal">· {ad.ownerName || ad.userId}</span>
        </p>
        <p className="text-zinc-400 text-xs truncate mt-0.5">{ad.tierType === "giveaway" ? `Prize: ${ad.giveawayPrize || "—"}` : ad.adContent || "—"}</p>
        <p className="text-zinc-600 text-[10px] mt-0.5">Queued {fmtDateTime(ad.queuedAt)} · Roblox ID <span className="font-mono">{ad.robloxId}</span></p>
      </div>
      <div className="flex gap-1.5 flex-wrap">
        <button onClick={() => setViewAd(ad)} className={BTN_GHOST}><Eye className="w-3.5 h-3.5" /> View advertisement</button>
        {showMove && (
          <>
            <button disabled={i === 0 || !!busyId} onClick={() => moveAd(ad._id, "up")} className={BTN_GHOST} title="Move up"><ArrowUp className="w-3.5 h-3.5" /></button>
            <button disabled={i === total - 1 || !!busyId} onClick={() => moveAd(ad._id, "down")} className={BTN_GHOST} title="Move down"><ArrowDown className="w-3.5 h-3.5" /></button>
            <button disabled={!!busyId} onClick={() => patchAd(ad._id, { priority: !ad.priority }, ad.priority ? "Priority removed." : "Marked priority — posts first.")} className={ad.priority ? `${BTN} bg-amber-500/20 text-amber-200 border border-amber-500/40` : BTN_GHOST}><Star className="w-3.5 h-3.5" /> {ad.priority ? "Priority" : "Priority"}</button>
            <button disabled={!!busyId} onClick={() => revokeAd(ad)} className={BTN_RED}><Trash2 className="w-3.5 h-3.5" /> Revoke</button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-4 items-start">
        <div className="xl:col-span-3 space-y-4">
          {pending.length > 0 && (
            <div className="card p-5 border-amber-500/20">
              <h3 className="text-white font-extrabold flex items-center gap-2 mb-1"><ShieldAlert className="w-5 h-5 text-amber-400" /> Pending Review ({pending.length})</h3>
              <p className="text-zinc-500 text-xs mb-3">Submitted by members through the bot. Approve to add them to the queue, or deny.</p>
              <div className="space-y-2">
                {pending.map((ad) => (
                  <div key={ad._id} className="bg-black/40 border border-amber-500/15 rounded-xl p-3.5 flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-white text-sm font-bold truncate">{ad.tierName} <span className="text-zinc-500 font-normal">· {ad.ownerName || ad.userId}</span></p>
                      <p className="text-zinc-400 text-xs truncate mt-0.5">{ad.tierType === "giveaway" ? `Prize: ${ad.giveawayPrize || "—"}` : ad.adContent || "—"}</p>
                    </div>
                    <div className="flex gap-1.5">
                      <button onClick={() => setViewAd(ad)} className={BTN_GHOST}><Eye className="w-3.5 h-3.5" /> View</button>
                      <button disabled={!!busyId} onClick={() => patchAd(ad._id, { status: "queued" }, "Approved and queued.")} className={BTN_GREEN}><Check className="w-3.5 h-3.5" /> Approve</button>
                      <button disabled={!!busyId} onClick={async () => { if (await confirmAction({ title: "Deny this advertisement?", confirmText: "Deny", danger: true })) patchAd(ad._id, { status: "denied" }, "Advertisement denied."); }} className={BTN_RED}><X className="w-3.5 h-3.5" /> Deny</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-white font-extrabold flex items-center gap-2"><Megaphone className="w-5 h-5 text-rose-400" /> Advertisement Queue ({queued.length})</h3>
              <button onClick={load} className={BTN_GHOST}><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
            </div>
            <p className="text-zinc-500 text-xs mb-3">This is the exact order the bot posts in — priority ads first, then oldest queued. Use the arrows to reorder.</p>
            {queued.length === 0 ? (
              <p className="text-zinc-500 text-sm italic">The queue is empty.</p>
            ) : (
              <div className="space-y-2">
                {queued.map((ad, i) => <AdRow key={ad._id} ad={ad} i={i} total={queued.length} showMove />)}
              </div>
            )}
          </div>

          {posted.length > 0 && (
            <div className="card p-5">
              <h3 className="text-white font-bold mb-3">Recently Posted</h3>
              <div className="space-y-1.5">
                {posted.map((ad) => (
                  <p key={ad._id} className="text-zinc-400 text-xs truncate">{ad.tierName} · {ad.ownerName || ad.userId} · <span className="text-zinc-500">{fmtDateTime(ad.postedAt)}</span></p>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="xl:col-span-2 space-y-4">
          <div className="card p-5">
            <h3 className="text-white font-extrabold mb-1">Grant Marketplace Item</h3>
            <p className="text-zinc-500 text-xs mb-3">Grant a purchased role instantly, or queue an advertisement on someone&apos;s behalf.</p>
            <div className="flex gap-1.5 mb-3">
              <button onClick={() => setMode("role")} className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${mode === "role" ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10"}`}>Role (Plus/Premium)</button>
              <button onClick={() => setMode("ad")} className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${mode === "ad" ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10"}`}>Queue advertisement</button>
            </div>
            <div className="space-y-2.5">
              <input className={INPUT} placeholder="Discord user ID" value={form.discordId} onChange={(e) => setForm({ ...form, discordId: e.target.value })} />
              <select className={INPUT} value={form.gamepassId} onChange={(e) => setForm({ ...form, gamepassId: e.target.value })}>
                <option value="">Select item…</option>
                {(mode === "role" ? roleTiers : adTiers).map(([id, t]) => <option key={id} value={id}>{t.name}</option>)}
              </select>
              {mode === "ad" && (
                <>
                  <input className={INPUT} placeholder="Roblox ID it was purchased on" value={form.robloxId} onChange={(e) => setForm({ ...form, robloxId: e.target.value })} />
                  <textarea className={INPUT} rows={3} placeholder="Advertisement text…" value={form.adContent} onChange={(e) => setForm({ ...form, adContent: e.target.value })} />
                  <input className={INPUT} placeholder="Giveaway prize (giveaways only)" value={form.giveawayPrize} onChange={(e) => setForm({ ...form, giveawayPrize: e.target.value })} />
                  <label className="flex items-center gap-2 text-zinc-300 text-xs font-bold"><input type="checkbox" checked={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.checked })} className="accent-rose-500" /> Priority (posts first)</label>
                </>
              )}
              <button onClick={submitGrant} className="w-full bg-rose-600 hover:bg-rose-500 text-white py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.98]">{mode === "role" ? "Grant role" : "Queue advertisement"}</button>
            </div>
          </div>

          <div className="card p-5 border-rose-500/20">
            <h3 className="text-white font-extrabold mb-3">Revoke Marketplace Role</h3>
            <div className="space-y-2.5">
              <input className={INPUT} placeholder="Discord user ID" value={revokeForm.discordId} onChange={(e) => setRevokeForm({ ...revokeForm, discordId: e.target.value })} />
              <select className={INPUT} value={revokeForm.gamepassId} onChange={(e) => setRevokeForm({ ...revokeForm, gamepassId: e.target.value })}>
                <option value="">Select role…</option>
                {roleTiers.map(([id, t]) => <option key={id} value={id}>{t.name}</option>)}
              </select>
              <button onClick={submitRevokeRole} className={`${BTN_RED} w-full justify-center py-2.5 text-sm`}>Revoke role in Discord</button>
            </div>
          </div>
        </div>
      </div>

      {viewAd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={() => setViewAd(null)}>
          <div className="card p-6 max-w-lg w-full max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 mb-3">
              <h3 className="text-white font-extrabold">{viewAd.tierName}</h3>
              <button onClick={() => setViewAd(null)} className="text-zinc-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-2 text-sm">
              <p className="text-zinc-400">Owner <span className="text-white font-bold">{viewAd.ownerName || "—"}</span> · <span className="font-mono text-zinc-300">{viewAd.userId}</span></p>
              <p className="text-zinc-400">Roblox ID <span className="font-mono text-zinc-200">{viewAd.robloxId}</span> · Status <span className="text-white font-bold capitalize">{viewAd.status}</span>{viewAd.priority ? " · Priority ★" : ""}</p>
              <p className="text-zinc-500 text-xs">Queued {fmtDateTime(viewAd.queuedAt)}{viewAd.postedAt ? ` · Posted ${fmtDateTime(viewAd.postedAt)}` : ""}</p>
              <div className="bg-black/40 border border-white/5 rounded-xl p-4">
                <p className="text-zinc-500 text-[10px] uppercase font-bold mb-1.5">Advertisement (exactly as posted)</p>
                <p className="text-zinc-100 whitespace-pre-wrap break-words">{viewAd.tierType === "giveaway" ? `Giveaway prize: ${viewAd.giveawayPrize || "—"}` : viewAd.adContent || "—"}</p>
              </div>
              {viewAd.denyReason && <p className="text-rose-300 text-xs">Deny reason: {viewAd.denyReason}</p>}
            </div>
            {viewAd.status === "queued" && (
              <div className="flex gap-1.5 mt-4 flex-wrap">
                <button disabled={!!busyId} onClick={() => patchAd(viewAd._id, { priority: !viewAd.priority }, "Updated.")} className={BTN_GHOST}><Star className="w-3.5 h-3.5" /> {viewAd.priority ? "Remove priority" : "Make priority"}</button>
                <button disabled={!!busyId} onClick={() => revokeAd(viewAd)} className={BTN_RED}><Trash2 className="w-3.5 h-3.5" /> Revoke from queue</button>
              </div>
            )}
            {viewAd.status === "pending_review" && (
              <div className="flex gap-1.5 mt-4">
                <button disabled={!!busyId} onClick={() => patchAd(viewAd._id, { status: "queued" }, "Approved and queued.")} className={BTN_GREEN}><Check className="w-3.5 h-3.5" /> Approve</button>
                <button disabled={!!busyId} onClick={async () => { if (await confirmAction({ title: "Deny this advertisement?", confirmText: "Deny", danger: true })) patchAd(viewAd._id, { status: "denied" }, "Advertisement denied."); }} className={BTN_RED}><X className="w-3.5 h-3.5" /> Deny</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ───────────────────────── QUOTAS ─────────────────────────
function QuotasAdminTab() {
  const [data, setData] = useState(null);
  const [hours, setHours] = useState("2");
  const [trainer, setTrainer] = useState("1");
  const [enabled, setEnabled] = useState(true);
  const [exemptIds, setExemptIds] = useState([]);
  const [addExempt, setAddExempt] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => {
    apiFetch("/api/admin/quotas")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) { notify(d.error, "error"); return; }
        setData(d);
        setHours(String(d.config?.weeklyQuotaHours ?? 2));
        setTrainer(String(d.config?.trainerWeeklyQuota ?? 1));
        setEnabled(d.config?.enabled !== false);
        setExemptIds(d.config?.exemptUserIds || []);
      })
      .catch(() => {});
  };
  useEffect(load, []);

  const save = async () => {
    setSaving(true);
    try {
      const res = await apiFetch("/api/admin/quotas/config", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled, weeklyQuotaHours: parseFloat(hours), trainerWeeklyQuota: parseInt(trainer, 10), exemptUserIds: exemptIds }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) notify("Quota settings saved — the bot picks them up at the next weekly sweep.", "success");
      else notify(d.error || "Save failed", "error");
    } catch (e) { notify(e.message, "error"); }
    setSaving(false);
  };

  const flagStyle = {
    met: "bg-emerald-500/15 text-emerald-300 border-emerald-500/25",
    exempt: "bg-indigo-500/15 text-indigo-300 border-indigo-500/25",
    "at-risk": "bg-rose-500/15 text-rose-300 border-rose-500/30",
    behind: "bg-amber-500/15 text-amber-300 border-amber-500/25",
  };
  const flagLabel = { met: "MET", exempt: "EXEMPT", "at-risk": "AT RISK", behind: "BEHIND" };
  const nameOf = (id) => data?.rows?.find((r) => r.discordId === id)?.username || id;

  return (
    <div className="space-y-4">
      <div className="card p-5">
        <h2 className="text-white font-extrabold flex items-center gap-2"><TimerReset className="w-5 h-5 text-rose-400" /> Weekly Quota Requirement (bot enforcement)</h2>
        <p className="text-zinc-500 text-xs mt-1 mb-4">
          This is the requirement the <b>bot</b> uses for its automatic weekly quota infractions and Friday reminders (week runs Monday 00:00 UTC). Per-person display targets live in Management → Quotas.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="bg-black/40 border border-white/5 rounded-xl p-3.5 flex items-center gap-2.5 text-sm text-zinc-200 font-bold cursor-pointer">
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="accent-rose-500 w-4 h-4" />
            Automatic quota infractions enabled
          </label>
          <div className="bg-black/40 border border-white/5 rounded-xl p-3.5">
            <p className="text-zinc-500 text-[10px] uppercase font-bold mb-1.5">Weekly shift quota (hours)</p>
            <input type="number" step="0.5" min="0.5" max="24" value={hours} onChange={(e) => setHours(e.target.value)} className={INPUT} />
          </div>
          <div className="bg-black/40 border border-white/5 rounded-xl p-3.5">
            <p className="text-zinc-500 text-[10px] uppercase font-bold mb-1.5">Trainer trainings / week</p>
            <input type="number" min="0" max="20" value={trainer} onChange={(e) => setTrainer(e.target.value)} className={INPUT} />
          </div>
        </div>

        <p className="text-zinc-400 text-xs font-bold mt-4 mb-2">Exempt from automatic quota infractions</p>
        <div className="flex flex-wrap gap-1.5 mb-2.5">
          {exemptIds.length === 0 && <span className="text-zinc-600 text-xs italic">Nobody exempt.</span>}
          {exemptIds.map((id) => (
            <span key={id} className="flex items-center gap-1.5 bg-indigo-500/15 text-indigo-200 border border-indigo-500/25 rounded-lg px-2.5 py-1 text-xs font-bold">
              {nameOf(id)} <span className="font-mono text-indigo-300/70">{id}</span>
              <button onClick={() => setExemptIds(exemptIds.filter((x) => x !== id))} className="text-indigo-200 hover:text-white"><X className="w-3.5 h-3.5" /></button>
            </span>
          ))}
        </div>
        <div className="flex gap-2 max-w-md">
          <select className={INPUT} value={addExempt} onChange={(e) => setAddExempt(e.target.value)}>
            <option value="">Add exempt staff…</option>
            {(data?.rows || []).filter((r) => !exemptIds.includes(r.discordId)).map((r) => (
              <option key={r.discordId} value={r.discordId}>{r.username} ({ROLE_LABELS[r.role] || r.role})</option>
            ))}
          </select>
          <button disabled={!addExempt} onClick={() => { setExemptIds([...exemptIds, addExempt]); setAddExempt(""); }} className={`${BTN_GHOST} shrink-0`}>Add</button>
        </div>
        <button onClick={save} disabled={saving} className="mt-4 bg-rose-600 hover:bg-rose-500 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.97] disabled:opacity-50">{saving ? "Saving…" : "Save quota settings"}</button>
      </div>

      <div className="card p-5">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
          <h3 className="text-white font-extrabold">Progress this week <span className="text-zinc-500 text-xs font-normal">(since {fmtDate(data?.weekStart)})</span></h3>
          <button onClick={load} className={BTN_GHOST}><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
        </div>
        {!data ? (
          <p className="text-zinc-500 text-sm italic">Loading quota progress…</p>
        ) : (
          <div className="space-y-2">
            {data.rows.map((r) => (
              <div key={r.discordId} className="flex flex-wrap items-center gap-3 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5">
                <div className="w-44 min-w-0">
                  <p className="text-white text-sm font-bold truncate">{r.username}</p>
                  <p className="text-zinc-500 text-[10px]">{ROLE_LABELS[r.role] || r.role} · last shift {fmtDate(r.lastShiftAt)}</p>
                </div>
                <div className="flex-1 min-w-36">
                  <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                    <div className={`h-full transition-all ${r.flag === "met" || r.flag === "exempt" ? "bg-emerald-500/80" : r.flag === "at-risk" ? "bg-rose-500/80" : "bg-amber-500/80"}`} style={{ width: `${r.percent}%` }} />
                  </div>
                </div>
                <span className="text-zinc-300 text-xs font-bold tabular-nums">{fmtDur(r.minutes)} / {fmtDur(data.targetMinutes)} · {r.percent}%</span>
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${flagStyle[r.flag] || flagStyle.behind}`}>{flagLabel[r.flag] || r.flag}</span>
              </div>
            ))}
          </div>
        )}
        <p className="text-zinc-600 text-[11px] mt-3">“At risk” = under 50% of quota with 4+ days of the week gone. Exempt staff are skipped by the bot&apos;s automatic infractions (they still show here for visibility).</p>
      </div>
    </div>
  );
}

// ───────────────────────── DISCORD ─────────────────────────
function DiscordTab({ isServerOwner }) {
  const [status, setStatus] = useState(null);
  const [channels, setChannels] = useState([]);
  const [busy, setBusy] = useState("");
  const [msgChannel, setMsgChannel] = useState("");
  const [annChannel, setAnnChannel] = useState("");
  const [annMessage, setAnnMessage] = useState("");
  const [annPing, setAnnPing] = useState("none");
  const [msgQuery, setMsgQuery] = useState("");
  const [logs, setLogs] = useState([]);
  const [auditEntries, setAuditEntries] = useState([]);

  const loadStatus = () => {
    apiFetch("/api/admin/discord/status").then((r) => r.json()).then((d) => { if (!d.error) setStatus(d); }).catch(() => {});
  };
  const loadChannels = () => {
    apiFetch("/api/admin/discord/channels").then((r) => r.json()).then((d) => setChannels(Array.isArray(d.channels) ? d.channels : [])).catch(() => {});
  };
  const loadAudit = () => {
    apiFetch("/api/admin/discord/audit-logs?limit=25").then((r) => r.json()).then((d) => setAuditEntries(Array.isArray(d.entries) ? d.entries : [])).catch(() => {});
  };
  const loadLogs = () => {
    const qs = new URLSearchParams({ limit: "100" });
    if (msgChannel) qs.set("channelId", msgChannel);
    if (msgQuery.trim()) qs.set("q", msgQuery.trim());
    apiFetch(`/api/admin/discord/message-logs?${qs}`).then((r) => r.json()).then((d) => setLogs(Array.isArray(d.logs) ? d.logs : [])).catch(() => {});
  };
  useEffect(() => { loadStatus(); loadChannels(); loadAudit(); loadLogs(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const actuator = async (key, url, body, successMsg) => {
    setBusy(key);
    try {
      const res = await apiFetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success !== false) notify(successMsg(d), "success");
      else notify(d.error || "Action failed", "error");
    } catch (e) { notify(e.message, "error"); }
    setBusy("");
    loadStatus();
  };

  const maintenanceOn = !!status?.maintenance?.enabled;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card p-5">
          <h3 className="text-white font-extrabold flex items-center gap-2"><Lock className="w-5 h-5 text-rose-400" /> Lockdown</h3>
          <p className="text-zinc-500 text-xs mt-1 mb-3">Stops everyone sending messages in all text channels (except staff-log channels). Unlocking restores the exact permissions from before.</p>
          <p className="text-zinc-300 text-xs mb-3">Snapshots saved: <b className="text-white tabular-nums">{status?.lockedChannels ?? "—"}</b> channels</p>
          <div className="flex gap-1.5 flex-wrap">
            <button disabled={!!busy} onClick={async () => { if (await confirmAction({ title: "Put the whole Discord on lockdown?", message: "Nobody will be able to send messages until you unlock. Ticket channels in the excluded category stay usable.", confirmText: "Lock down", danger: true })) actuator("lockdown-lock", "/api/admin/discord/lockdown", { action: "lock" }, (d) => `Locked ${d.modified} channels.`); }} className={BTN_RED}>Lock server</button>
            <button disabled={!!busy} onClick={async () => { if (await confirmAction({ title: "Unlock the server?", message: "Channel permissions will be restored to what they were before the lockdown.", confirmText: "Unlock", danger: true })) actuator("lockdown-unlock", "/api/admin/discord/lockdown", { action: "unlock" }, (d) => `Unlocked ${d.modified} channels.`); }} className={BTN_GREEN}>Unlock</button>
          </div>
        </div>

                <div className="card p-5">
          <h3 className="text-white font-extrabold flex items-center gap-2"><Megaphone className="w-5 h-5 text-amber-400" /> Announcement</h3>
          <p className="text-zinc-500 text-xs mt-1 mb-3">Post a message to any text channel from here. (Raid Mode moved into the bot&apos;s <span className="font-mono text-zinc-400">/lockdown raid_enable</span> command.)</p>
          <div className="space-y-2">
            <select value={annChannel} onChange={(e) => setAnnChannel(e.target.value)} className={`${INPUT}`}>
              <option value="">Pick a channel…</option>
              {channels.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}
            </select>
            <textarea value={annMessage} onChange={(e) => setAnnMessage(e.target.value)} rows={3} maxLength={2000} placeholder="Announcement text…" className={`${INPUT} resize-y`} />
            <div className="flex gap-2 items-center flex-wrap">
              <select value={annPing} onChange={(e) => setAnnPing(e.target.value)} className={`${INPUT} w-40`}>
                <option value="none">No ping</option>
                <option value="here">@here</option>
                <option value="everyone">@everyone</option>
              </select>
              <button disabled={!!busy || !annChannel || !annMessage.trim()} onClick={async () => {
                if (annPing !== "none" && !(await confirmAction({ title: `Send with ${annPing === "here" ? "@here" : "@everyone"} ping?`, message: "This will ping everyone in that channel. Continue?", confirmText: "Send announcement", danger: true }))) return;
                actuator("announce", "/api/admin/discord/announce", { channelId: annChannel, message: annMessage.trim(), ping: annPing }, () => "Announcement posted.");
                setAnnMessage("");
              }} className={BTN_RED}>Send announcement</button>
            </div>
          </div>
        </div>

<div className="card p-5">
          <h3 className="text-white font-extrabold flex items-center gap-2"><Users className="w-5 h-5 text-indigo-400" /> Lock Joins</h3>
          <p className="text-zinc-500 text-xs mt-1 mb-3">Sets the server verification level to the highest tier and deletes all invite links, so nobody new can join until you unlock.</p>
          <p className="text-xs mb-3">{status?.joinsLocked
            ? <span className="text-rose-300 font-bold">Joins LOCKED (level {status.verificationLevel})</span>
            : <span className="text-zinc-400">Joins open (level {status?.verificationLevel ?? "—"})</span>}</p>
          <div className="flex gap-1.5 flex-wrap">
            <button disabled={!!busy} onClick={async () => { if (await confirmAction({ title: "Lock joins?", message: "Verification goes to the highest level and every invite link is deleted. Your previous level is remembered and restored on unlock.", confirmText: "Lock joins", danger: true })) actuator("joins-lock", "/api/admin/discord/lock-joins", { locked: true }, (d) => `Joins locked (deleted ${d.deletedInvites} invites).`); }} className={BTN_RED}>Lock joins</button>
            <button disabled={!!busy} onClick={async () => { if (await confirmAction({ title: "Unlock joins?", message: "The previous verification level will be restored. You'll need to re-create invite links yourself.", confirmText: "Unlock joins", danger: true })) actuator("joins-unlock", "/api/admin/discord/lock-joins", { locked: false }, (d) => `Joins unlocked (level ${d.verificationLevel}).`); }} className={BTN_GREEN}>Unlock</button>
          </div>
        </div>
      </div>

      {maintenanceOn && (
        <div className="card p-4 border-amber-500/25 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          <p className="text-amber-200 text-sm font-bold">Maintenance mode is ON{status.maintenance.eta ? ` — ETA: ${status.maintenance.eta}` : ""}. The bot is replying with a maintenance embed to commands.</p>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <div className="space-y-4">
      {/* Applications open/closed */}
      <div className="card p-5">
        <h3 className="text-white font-extrabold flex items-center gap-2 mb-1"><Users className="w-5 h-5 text-rose-400" /> Applications</h3>
        <p className="text-zinc-500 text-xs mb-3">Close applications globally or per team. The bot re-renders the Discord application panel within ~60 seconds: closed teams get greyed-out <b className="text-zinc-300">Closed</b> buttons (and a “currently closed” note when everything is off), and the bot refuses to start new applications for closed teams.</p>
        <label className="flex items-center gap-2.5 text-sm text-zinc-200 font-bold mb-3 cursor-pointer">
          <input type="checkbox" checked={control.applications.enabled} onChange={(e) => setControl({ ...control, applications: { ...control.applications, enabled: e.target.checked } })} className="accent-rose-500 w-4 h-4" />
          Applications master switch {!control.applications.enabled && <span className="text-rose-300">— ALL CLOSED</span>}
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {APPLICATION_TYPE_OPTIONS.map((t) => {
            const isClosed = !control.applications.enabled || control.applications.disabledTypes.includes(t.key);
            return (
              <label key={t.key} className={`flex items-center gap-2.5 bg-black/40 border rounded-xl px-3 py-2.5 text-sm font-bold cursor-pointer ${isClosed ? "border-rose-500/30 text-rose-200" : "border-white/5 text-zinc-200"}`}>
                <input
                  type="checkbox"
                  checked={!isClosed}
                  disabled={control.applications.enabled === false}
                  onChange={(e) => {
                    const disabledTypes = e.target.checked
                      ? control.applications.disabledTypes.filter((x) => x !== t.key)
                      : [...control.applications.disabledTypes, t.key];
                    setControl({ ...control, applications: { ...control.applications, disabledTypes } });
                  }}
                  className="accent-rose-500 w-4 h-4 shrink-0"
                />
                <span className="min-w-0 flex-1 truncate">{t.label}</span>
                <span className={`text-[10px] font-bold uppercase shrink-0 ${isClosed ? "text-rose-300" : "text-emerald-300"}`}>{isClosed ? "Closed" : "Open"}</span>
              </label>
            );
          })}
        </div>
      </div>

        <div className="card p-5">
          <h3 className="text-white font-extrabold mb-1">Disable ticket types</h3>
          <p className="text-zinc-500 text-xs mb-3">Disabled types show as greyed-out “Disabled” on the Discord ticket panel (the bot edits the panel message) and opening one is refused. Existing tickets are untouched.</p>
          <div className="space-y-2">
            {ticketTypes.map((t) => (
              <label key={t} className="flex items-center gap-2.5 bg-black/40 border border-white/5 rounded-xl px-3 py-2.5 cursor-pointer">
                <input type="checkbox" checked={control.disabledTicketTypes.includes(t)} onChange={() => toggleIn("disabledTicketTypes", t)} className="accent-rose-500 w-4 h-4" />
                <span className="text-zinc-100 text-sm font-bold">{TICKET_TYPE_LABELS[t] || t}</span>
                {control.disabledTicketTypes.includes(t) && <span className="ml-auto text-rose-300 text-[10px] font-bold">DISABLED</span>}
              </label>
            ))}
          </div>
        </div>
        </div>

        <div className="space-y-4">
        {/* Disabled systems */}
        <div className="card p-5">
          <h3 className="text-white font-extrabold mb-1">Disable whole systems</h3>
          <p className="text-zinc-500 text-xs mb-3">Switching one off blocks its commands AND its buttons/panels.</p>
          <div className="space-y-2">
            {systems.map(([key, s]) => (
              <label key={key} className="flex items-start gap-2.5 bg-black/40 border border-white/5 rounded-xl p-3 cursor-pointer">
                <input type="checkbox" checked={control.disabledSystems.includes(key)} onChange={() => toggleIn("disabledSystems", key)} className="accent-rose-500 mt-0.5 w-4 h-4" />
                <span>
                  <span className="text-zinc-100 text-sm font-bold block">{s.label}{control.disabledSystems.includes(key) && <span className="ml-2 text-rose-300 text-[10px] font-bold">DISABLED</span>}</span>
                  <span className="text-zinc-500 text-[11px]">
                    {s.commands?.length ? `/${s.commands.join(", /")}` : "Buttons/panels"}{s.prefixes?.length ? ` · ${s.prefixes.join(", ")}` : ""}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </div>
        {/* Disabled commands */}
        <div className="card p-5">
          <h3 className="text-white font-extrabold mb-1">Disable individual commands <span className="text-zinc-500 text-xs font-normal">({control.disabledCommands.length} disabled)</span></h3>
          <p className="text-zinc-500 text-xs mb-3">Tick a command to make the bot refuse it with a friendly message. Fine-grained alternative to whole systems.</p>
          <div className="relative mb-3">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input className={`${INPUT} pl-9`} placeholder="Search commands…" value={cmdSearch} onChange={(e) => setCmdSearch(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-96 overflow-y-auto pr-1">
            {commands.map((c) => (
              <label key={c} className="flex items-center gap-2 bg-black/40 border border-white/5 rounded-lg px-2.5 py-2 cursor-pointer text-sm">
                <input type="checkbox" checked={control.disabledCommands.includes(c)} onChange={() => toggleIn("disabledCommands", c)} className="accent-rose-500" />
                <span className={`font-mono text-xs ${control.disabledCommands.includes(c) ? "text-rose-300" : "text-zinc-200"}`}>/{c}</span>
              </label>
            ))}
            {commands.length === 0 && <p className="text-zinc-500 text-xs italic">No commands match.</p>}
          </div>
        </div>
        </div>

      <div className="sticky bottom-4 flex items-center justify-between gap-3 bg-[#18181b]/90 backdrop-blur border border-zinc-800 rounded-2xl px-4 py-3 shadow-2xl">
        <p className="text-zinc-500 text-xs">Changes apply in the bot within ~30 seconds of saving.</p>
        <button onClick={save} disabled={saving} className="bg-rose-600 hover:bg-rose-500 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.97] disabled:opacity-50 shrink-0">{saving ? "Saving…" : "Save all bot settings"}</button>
      </div>
    </div>
  );
}
