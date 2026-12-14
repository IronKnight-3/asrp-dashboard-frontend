"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Users, Shield, AlertTriangle, Activity, Server, ArrowRight, Zap, Play, FileWarning, Trophy, Siren, DollarSign, ShieldCheck, Landmark } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { isMgmt } from "@/lib/roles";

function relTime(d) {
  const t = new Date(d).getTime();
  if (!Number.isFinite(t)) return "";
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return "Just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

// How many times the home page has mounted in this SPA session. The
// Personal Settings landing preference only applies on the FIRST mount
// (fresh login / opening the site) - never when the user clicks the
// Dashboard sidebar item mid-session, or they'd be bounced straight
// back to their landing page and could never reach the dashboard.
let _homeMounts = 0;

const TYPE_DOT = { ban: "bg-rose-500", bolo: "bg-orange-500", kick: "bg-amber-500", warning: "bg-blue-500", warn: "bg-blue-500" };
const TYPE_LABEL = { ban: "Ban logged", bolo: "BOLO created", kick: "Kick logged", warning: "Warning issued", warn: "Warning issued" };

export default function Home() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [stats, setStats] = useState(null);
  const [erlcStats, setErlcStats] = useState(null);
  const [statusData, setStatusData] = useState(null);
  const [hist, setHist] = useState(null);
  const [recent, setRecent] = useState([]);
  const [boards, setBoards] = useState(null);
  const [onDuty, setOnDuty] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.user) {
          // Non-staff members don't get the staff dashboard landing - Play only.
          if (data.role === "member") { router.replace("/play"); return; }
          // Personal Settings landing page (this browser) - first mount
          // of the session only, and never after an explicit Dashboard
          // sidebar click (flag set by the sidebar).
          _homeMounts += 1;
          let explicitHome = false;
          try { explicitHome = sessionStorage.getItem("aksrp-explicit-home") === "1"; if (explicitHome) sessionStorage.removeItem("aksrp-explicit-home"); } catch {}
          try { const lp = localStorage.getItem("aksrp-pref-landing"); if (!explicitHome && _homeMounts <= 1 && lp && ["/play", "/my-staff", "/staff"].includes(lp)) { router.replace(lp); return; } } catch {}
          setUser(data.user);
          setRole(data.role || null);
          Promise.all([
            apiFetch("/api/stats/dashboard").then((r) => r.json()).catch(() => null),
            apiFetch("/api/admin/session/status").then((r) => r.json()).catch(() => null),
            apiFetch("/api/erlc/punishments").then((r) => r.json()).catch(() => []),
          ]).then(([s, e, p]) => {
            setStats(s);
            setErlcStats(e && !e.error ? e : null);
            setRecent(Array.isArray(p) ? p.slice(0, 5) : []);
            setLoading(false);
          });
        } else setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const loadLive = () => {
    apiFetch("/api/status").then((r) => r.json()).then((d) => { if (d && !d.error) setStatusData(d); }).catch(() => {});
    apiFetch("/api/status/history?hours=24").then((r) => r.json()).then((d) => { if (d && !d.error && Array.isArray(d.samples) && d.samples.length >= 2) setHist(d); }).catch(() => {});
    apiFetch("/api/leaderboards").then((r) => r.json()).then((d) => { if (d && !d.error) setBoards(d); }).catch(() => {});
    apiFetch("/api/staff/on-duty").then((r) => r.json()).then((d) => { if (d && !d.error) setOnDuty(d.onDuty || []); }).catch(() => {});
  };
  useEffect(() => {
    loadLive();
    // Keep the ER:LC widget live instead of frozen at page load.
    const iv = setInterval(() => {
      apiFetch("/api/admin/session/status").then((r) => r.json()).then((e) => { if (e && !e.error) setErlcStats(e); }).catch(() => {});
    }, 15000);
    return () => clearInterval(iv);
  }, []);
  useAutoRefresh(["status", "staff-ops", "activity", "economy", "leaderboard"], loadLive, 30000);

  if (loading) return null;

  const players = erlcStats?.players ?? 0;
  const maxPlayers = erlcStats?.maxPlayers || 40;
  const mgmt = isMgmt(role);

  return (
    <div className="space-y-6">
      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-3xl border border-white/5 bg-gradient-to-br from-zinc-900 via-zinc-900/80 to-rose-950/30 p-6 md:p-7">
        <div className="absolute -top-24 -right-16 w-72 h-72 bg-rose-600/15 rounded-full blur-3xl pointer-events-none" />
        <div className="relative flex items-center justify-between flex-wrap gap-4">
          <div className="min-w-0">
            <p className="text-rose-400 text-[11px] font-bold uppercase tracking-[0.2em] mb-1">Arkansas State Roleplay</p>
            <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight">Dashboard</h1>
            <p className="text-zinc-400 mt-1">Welcome back, <span className="text-white font-semibold">{user?.global_name || user?.username}</span>.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button onClick={() => router.push("/staff")} className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-white px-4 py-2.5 rounded-xl text-sm font-bold transition-all border border-white/10 active:scale-[0.97]">
              <Play className="w-4 h-4 text-emerald-400" /> Start Shift
            </button>
            {mgmt && (
              <button onClick={() => router.push("/management")} className="flex items-center gap-2 bg-rose-600 hover:bg-rose-500 text-white px-4 py-2.5 rounded-xl text-sm font-bold transition-all shadow-lg shadow-rose-900/30 active:scale-[0.97]">
                <Zap className="w-4 h-4" /> Management
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Top Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          { label: "Discord Members", value: stats?.memberCount, sub: stats?.onlineCount != null ? `${stats.onlineCount} online` : null, icon: Users, color: "text-blue-400", bg: "bg-blue-500/10 border-blue-500/20" },
          { label: "Active Shifts", value: stats?.activeShifts, sub: stats?.onlineStaff != null ? `${stats.onlineStaff} on duty now` : null, icon: Shield, color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20" },
          { label: "Today's Punishments", value: stats?.todayPunishments, sub: null, icon: AlertTriangle, color: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/20" },
          { label: "Online Staff", value: stats?.onlineStaff, sub: null, icon: Activity, color: "text-purple-400", bg: "bg-purple-500/10 border-purple-500/20" },
        ].map((s) => (
          <div key={s.label} className="card card-hover p-5 relative overflow-hidden min-w-0">
            <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-white/5 to-transparent rounded-bl-full pointer-events-none" />
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 border ${s.bg} ${s.color}`}>
              <s.icon className="w-5 h-5" />
            </div>
            <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest truncate">{s.label}</p>
            <p className="text-3xl font-extrabold text-white mt-1 tabular-nums">{s.value ?? 0}{s.sub && <span className="text-zinc-500 text-xs font-semibold ml-2">{s.sub}</span>}</p>
          </div>
        ))}
      </div>

      {boards && (boards.units?.length || boards.earners?.length || boards.compliant?.length || boards.richest?.length) && (
        <div className="card p-5">
          <h2 className="text-white font-extrabold mb-1 flex items-center gap-2"><Trophy className="w-5 h-5 text-amber-300" /> Leaderboards</h2>
          <p className="text-zinc-500 text-xs mb-1.5">Busiest units (7 days) · top earners, most compliant and richest (30 days).</p>
          <p className="mb-4"><a href="/leaderboard" className="text-rose-300 text-xs font-bold hover:text-rose-200 transition-colors">View the full staff leaderboard →</a></p>
          <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {[
              { title: "Busiest units", icon: Siren, sub: "calls handled · 7d", rows: boards.units, fmt: (r) => `${r.count} calls` },
              { title: "Top earners", icon: DollarSign, sub: "income · 30d", rows: boards.earners, fmt: (r) => `$${Number(r.total).toLocaleString()}` },
              { title: "Most compliant", icon: ShieldCheck, sub: "fines paid · 30d", rows: boards.compliant, fmt: (r) => `${r.count} paid` },
              { title: "Richest players", icon: Landmark, sub: "current balance", rows: boards.richest, fmt: (r) => `$${Number(r.balance).toLocaleString()}` },
            ].map((col) => (
              <div key={col.title} className="bg-black/40 border border-white/5 rounded-xl p-3.5">
                <p className="text-white text-xs font-extrabold flex items-center gap-1.5"><col.icon className="w-4 h-4 text-rose-400" /> {col.title}</p>
                <p className="text-zinc-600 text-[10px] mb-2 uppercase tracking-wider font-bold">{col.sub}</p>
                {col.rows?.length ? col.rows.map((r, i) => (
                  <div key={i} className="flex items-center gap-2 text-sm py-1">
                    <span className={`font-extrabold w-5 shrink-0 ${i === 0 ? "text-amber-300" : i === 1 ? "text-zinc-300" : i === 2 ? "text-amber-600" : "text-zinc-600"}`}>{i + 1}</span>
                    <span className="text-zinc-200 font-semibold truncate flex-1">{r.name}</span>
                    <span className="text-zinc-500 text-xs font-bold shrink-0">{col.fmt(r)}</span>
                  </div>
                )) : <p className="text-zinc-600 text-xs italic py-2">No data yet.</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {onDuty !== null && (
        <div className="card p-5">
          <h2 className="text-white font-extrabold mb-1 flex items-center gap-2"><Users className="w-5 h-5 text-rose-400" /> On Duty Now <span className="text-zinc-500 text-sm font-bold">({onDuty.length})</span></h2>
          <p className="text-zinc-500 text-xs mb-4">Staff currently 10-8 in the CAD, plus anyone on an active bot shift.</p>
          {onDuty.length ? (
            <div className="flex flex-wrap gap-2">
              {onDuty.map((p) => (
                <span key={p.discordId + (p.callsign || "")} className="inline-flex items-center gap-2 bg-black/40 border border-white/5 rounded-full pl-3 pr-2.5 py-1.5 text-xs">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  <span className="text-white font-bold">{p.callsign ? `${p.callsign} · ` : ""}{p.name}</span>
                  <span className={`text-[10px] font-bold rounded-full px-1.5 py-0.5 uppercase ${p.division === "le" ? "bg-sky-500/15 text-sky-300" : p.division === "fd" ? "bg-rose-500/15 text-rose-300" : p.division === "dot" ? "bg-amber-500/15 text-amber-300" : "bg-zinc-500/15 text-zinc-400"}`}>{p.division === "le" ? "LEO" : p.division === "fd" ? "FD" : p.division === "dot" ? "DOT" : p.source === "shift" ? "Bot shift" : "Staff"}</span>
                  {p.since && <span className="text-zinc-500">since {new Date(p.since).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>}
                </span>
              ))}
            </div>
          ) : <p className="text-zinc-600 text-sm italic">Nobody is on duty right now.</p>}
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left Column (2/3 width) */}
        <div className="lg:col-span-2 space-y-6 min-w-0">

          {/* ER:LC Status Panel */}
          {statusData && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-zinc-400 bg-[#18181b] border border-zinc-800/80 rounded-2xl px-4 py-3">
              <span className="flex items-center gap-2 font-bold text-zinc-200"><span className={`w-2 h-2 rounded-full ${statusData.mongoConnected ? "bg-emerald-400 animate-pulse" : "bg-rose-400"}`} /> System status</span>
              <span>API online · uptime {Math.floor((statusData.apiUptimeSec || 0) / 3600)}h {Math.floor(((statusData.apiUptimeSec || 0) % 3600) / 60)}m</span>
              <span>Database {statusData.mongoConnected ? "connected" : "offline"}</span>
              <span>ER:LC queue {statusData.erlc?.queue ?? "-"}</span>
              <span>Checked {statusData.at ? new Date(statusData.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}</span>
            </div>
          )}
          {hist && (
        <div className="bg-[#18181b] border border-white/10 rounded-2xl px-4 py-3">
          <div className="flex items-baseline justify-between flex-wrap gap-2">
            <span className="text-white text-sm font-bold">Server uptime - last 24h</span>
            <span className="text-zinc-500 text-xs">Online <span className="text-emerald-300 font-bold">{hist.onlinePct}%</span> · avg <span className="text-zinc-200 font-bold">{hist.avgPlayers}</span> players</span>
          </div>
          <svg viewBox="0 0 300 60" preserveAspectRatio="none" className="w-full h-14 mt-2">
            <polyline points={hist.samples.map((s, i) => `${((i / (hist.samples.length - 1)) * 300).toFixed(1)},${(58 - Math.min(1, (s.players || 0) / 40) * 52).toFixed(1)}`).join(" ")} fill="none" stroke="#fb7185" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
          </svg>
          <p className="text-zinc-600 text-[11px] mt-1">Sampler records every minute (online = bot panel logic). Thin area fills in as the day goes on.</p>
        </div>
      )}

      {erlcStats && (
            <div className="card p-6 relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-64 h-64 bg-rose-500/5 rounded-full blur-3xl group-hover:bg-rose-500/10 transition-colors pointer-events-none" />

              <div className="flex items-center justify-between mb-6 relative z-10 gap-3 flex-wrap">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Server className="w-5 h-5 text-rose-500" /> ER:LC Live Server
                </h2>
                <span className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-widest border flex items-center gap-2 ${erlcStats.isOnline ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border-rose-500/20"}`}>
                  <span className={`w-2 h-2 rounded-full ${erlcStats.isOnline ? "bg-emerald-400 animate-pulse" : "bg-rose-400"}`} />
                  {erlcStats.isOnline ? "Online" : "Offline"}
                </span>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 relative z-10">
                <div className="bg-black/40 border border-white/5 p-4 rounded-xl min-w-0">
                  <p className="text-zinc-500 text-[10px] uppercase font-bold mb-1">Players</p>
                  <p className="text-2xl font-extrabold text-white tabular-nums truncate">{players}<span className="text-zinc-500 text-sm">/{maxPlayers}</span></p>
                  <div className="w-full bg-zinc-800 h-1.5 rounded-full mt-3 overflow-hidden">
                    <div className="bg-rose-500 h-1.5 rounded-full transition-all" style={{ width: `${Math.min(100, Math.max(0, (players / maxPlayers) * 100))}%` }} />
                  </div>
                </div>
                <div className="bg-black/40 border border-white/5 p-4 rounded-xl min-w-0">
                  <p className="text-zinc-500 text-[10px] uppercase font-bold mb-1">Queue</p>
                  <p className="text-2xl font-extrabold text-white tabular-nums">{erlcStats.queue ?? 0}</p>
                  <div className="w-full bg-zinc-800 h-1.5 rounded-full mt-3 overflow-hidden">
                    <div className="bg-amber-500 h-1.5 rounded-full transition-all" style={{ width: `${Math.min(100, ((erlcStats.queue ?? 0) / 15) * 100)}%` }} />
                  </div>
                </div>
                <div className="bg-black/40 border border-white/5 p-4 rounded-xl min-w-0">
                  <p className="text-zinc-500 text-[10px] uppercase font-bold mb-1">Staff In-Game</p>
                  <p className="text-2xl font-extrabold text-white tabular-nums">{erlcStats.staffInGame ?? erlcStats.staff ?? 0}</p>
                </div>
                <div className="bg-black/40 border border-white/5 p-4 rounded-xl min-w-0">
                  <p className="text-zinc-500 text-[10px] uppercase font-bold mb-1">Join Code</p>
                  <p className="text-xl font-extrabold text-rose-400 font-mono tracking-wider mt-1 truncate">{erlcStats.joinCode || "N/A"}</p>
                </div>
              </div>
            </div>
          )}

          {/* Quick Access Buttons */}
          <div className={`grid grid-cols-1 gap-4 ${mgmt ? "sm:grid-cols-2" : ""}`}>
            <button onClick={() => router.push("/staff")} className="group relative overflow-hidden card card-hover p-6 text-left hover:border-emerald-500/40 hover:shadow-[0_0_30px_rgba(16,185,129,0.08)]">
              <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/0 to-emerald-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
              <Shield className="w-8 h-8 text-emerald-500 mb-4 group-hover:scale-110 transition-transform" />
              <h3 className="text-white font-bold text-lg">Staff Panel</h3>
              <p className="text-zinc-500 text-sm mt-1">Manage shifts & log punishments</p>
              <ArrowRight className="w-5 h-5 text-emerald-500 absolute bottom-6 right-6 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
            </button>

            {mgmt && (
              <button onClick={() => router.push("/management")} className="group relative overflow-hidden card card-hover p-6 text-left hover:border-rose-500/40 hover:shadow-[0_0_30px_rgba(225,29,72,0.08)]">
                <div className="absolute inset-0 bg-gradient-to-r from-rose-500/0 to-rose-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                <Activity className="w-8 h-8 text-rose-500 mb-4 group-hover:scale-110 transition-transform" />
                <h3 className="text-white font-bold text-lg">Management</h3>
                <p className="text-zinc-500 text-sm mt-1">Server sessions & LOA approvals</p>
                <ArrowRight className="w-5 h-5 text-rose-500 absolute bottom-6 right-6 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
              </button>
            )}
          </div>
        </div>

        {/* Right Column (1/3 width) */}
        <div className="space-y-6 min-w-0">
          <div className="card p-5">
            <h3 className="text-white font-bold mb-4 flex items-center gap-2">
              <FileWarning className="w-4 h-4 text-amber-500" /> Recent Activity
            </h3>
            {recent.length === 0 ? (
              <p className="text-zinc-500 text-sm italic py-3">No punishments logged yet.</p>
            ) : (
              <div className="space-y-4 relative before:absolute before:inset-0 before:ml-[11px] before:-translate-x-px before:h-full before:w-0.5 before:bg-gradient-to-b before:from-zinc-800 before:via-zinc-800 before:to-transparent">
                {recent.map((r) => {
                  const type = (r.type || r.action || "warning").toLowerCase();
                  return (
                    <div key={r._id} className="relative flex items-start gap-4">
                      <div className="w-6 h-6 rounded-full bg-zinc-800 border-2 border-zinc-900 flex items-center justify-center shrink-0 z-10">
                        <div className={`w-2 h-2 rounded-full ${TYPE_DOT[type] || "bg-zinc-400"}`} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-white text-sm font-medium truncate">{TYPE_LABEL[type] || "Punishment logged"} - <span className="text-zinc-300">{r.robloxUsername || r.targetUsername || "Unknown"}</span></p>
                        <p className="text-zinc-500 text-xs">{relTime(r.timestamp || r.createdAt)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {mgmt && (
              <button onClick={() => router.push("/management")} className="w-full mt-6 bg-white/[0.03] hover:bg-white/10 border border-white/5 text-white text-xs font-bold py-2 rounded-lg transition-colors">
                View Audit Log
              </button>
            )}
          </div>

          <div className="bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 rounded-2xl p-5 relative overflow-hidden">
             <div className="absolute top-0 right-0 p-4 opacity-10">
               <Shield className="w-24 h-24" />
             </div>
             <h3 className="text-white font-bold mb-1 relative z-10">System Status</h3>
             <p className="text-zinc-400 text-xs mb-4 relative z-10">{!statusData ? "Checking services..." : statusData.botOnline ? `All backend services are operational.${statusData.botUptime30d != null ? ` Bot uptime ${statusData.botUptime30d}% (30d).` : ""}` : "The API is responding, but the Discord bot appears to be offline."}</p>
             {!statusData ? (
               <div className="flex items-center gap-2 text-xs font-bold text-zinc-400 bg-white/[0.04] w-fit px-3 py-1.5 rounded-lg border border-white/10 relative z-10">
                 <span className="w-2 h-2 rounded-full bg-zinc-500" /> Checking...
               </div>
             ) : statusData.botOnline ? (
               <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 bg-emerald-500/10 w-fit px-3 py-1.5 rounded-lg border border-emerald-500/20 relative z-10">
                 <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> API & Bot Online
               </div>
             ) : (
               <div className="flex items-center flex-wrap gap-2 text-xs font-bold text-rose-400 bg-rose-500/10 w-fit px-3 py-1.5 rounded-lg border border-rose-500/20 relative z-10">
                 <span className="w-2 h-2 rounded-full bg-rose-400" /> Bot Offline{statusData.botHeartbeatAt ? <span className="text-rose-300/70 font-semibold">· last seen {new Date(statusData.botHeartbeatAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span> : null}
               </div>
             )}
          </div>
        </div>
      </div>
    </div>
  );
}
