"use client";
import { useState, useEffect, useMemo, useCallback, Component } from "react";
import {
  LayoutDashboard, Clock, Users, FileWarning, Target, FileText,
  RefreshCw, Server, Shield, UserCheck, Square, Save, Plus, X, CheckCircle,
  Pencil, Ticket as TicketIcon, ExternalLink, Zap, Power, Globe, TrendingUp, Ban, Play, Lock, CalendarOff, BarChart3, Map as MapIcon, ClipboardList, Check, GraduationCap, Vote, History, Hourglass, Star, Flag, Paperclip, Upload, BookOpen, TriangleAlert, Scale
} from "lucide-react";
import { apiFetch } from "@/lib/api"
import { RANK_ROLE_IDS } from "@/lib/rankIds";
import dynamic from "next/dynamic";
const HandbookSection = dynamic(() => import("@/components/HandbookSection"), { ssr: false });
const TicketTranscriptModal = dynamic(() => import("@/components/TicketTranscriptModal"), { ssr: false });
import { notify, confirmAction, promptAction } from "@/lib/dialog";
import { useRealtime, useAutoRefresh } from "@/lib/realtime";
import { ROLE_LABELS, ROLE_ORDER } from "@/lib/roles";
import { useSavedFilter } from "@/lib/useSavedFilter";
import Select from "@/components/Select";

const BASE_BTN = "inline-flex items-center justify-center gap-2 font-bold transition-all duration-200 ease-out active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";
const BTN_PRIMARY = `${BASE_BTN} bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/30 hover:scale-[1.02]`;
const BTN_GHOST = `${BASE_BTN} bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800`;
const BTN_DISCORD = `${BASE_BTN} bg-[#5865F2]/10 hover:bg-[#5865F2] text-[#5865F2] hover:text-white border border-[#5865F2]/30`;
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";

const TABS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "tickets", label: "Tickets", icon: TicketIcon },
  { id: "duty", label: "Duty", icon: Clock },
  { id: "sessions", label: "Sessions", icon: Server },
  { id: "staff", label: "Staff", icon: Users },
  { id: "infractions", label: "Infractions", icon: FileWarning },
  { id: "infraction-appeals", label: "Infraction Appeals", icon: Scale },
  { id: "promotions", label: "Promotions", icon: TrendingUp },
  { id: "quotas", label: "Quotas", icon: Target },
  { id: "loa", label: "LOA", icon: CalendarOff },
  { id: "audit", label: "Team Audit", icon: FileText },
  { id: "heatmap", label: "Activity Heatmap", icon: TrendingUp },
  { id: "timeline", label: "Member Timeline", icon: FileText },
  { id: "applications", label: "Applications", icon: ClipboardList },
  { id: "trainings", label: "Trainings", icon: GraduationCap },
  { id: "feedback", label: "Staff Feedback", icon: Star },
  { id: "handbook", label: "Handbook", icon: BookOpen },
  { id: "onboarding", label: "Onboarding", icon: UserCheck },
  { id: "cad", label: "CAD", icon: MapIcon },
];

const GUILD_ID = "1459609014475166024"; 

function fmtDuration(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function ManagementPage() {
  const [tab, setTab] = useState("overview");
  const [role, setRole] = useState(null);
  const [staffFilter, setStaffFilter] = useState(""); // set from Staff tab -> Infractions tab
  const [pendingCounts, setPendingCounts] = useState(null);
  const [dismissedTotal, setDismissedTotal] = useState(-1);
  const [cadSub, setCadSub] = useState("calls"); // CAD hub: calls | audit (old #calls/#auditcad links land here)
  const [appSub, setAppSub] = useState("applications"); // Applications hub: applications | funnel (old #funnel links land here)

  useEffect(() => {
    fetch("/api/auth/me").then(r => r.json()).then(d => setRole(d.role)).catch(() => {});
    // Next.js swaps #hash via pushState (no hashchange event), so also poll.
    // Sidebar clicks also fire "aksrp:nav-hash" → force-apply instantly.
    let last = null;
    const applyHash = (raw, force) => {
      const h = String(raw ?? (window.location.hash || "").replace("#", ""));
      if (!force && h === last) return;
      last = h;
      const ALIAS = { funnel: ["applications", "funnel"], calls: ["cad", "calls"], auditcad: ["cad", "audit"] };
      const a = ALIAS[h];
      if (a) {
        if (a[0] === "cad") setCadSub(a[1]); else setAppSub(a[1]);
        setTab(a[0]);
      } else {
        setTab(h || "overview");
      }
    };
    const fromEvent = (e) => applyHash(e?.detail, true);
    const poll = () => applyHash();
    applyHash();
    const iv = setInterval(poll, 250);
    window.addEventListener("hashchange", poll);
    window.addEventListener("pageshow", poll);
    window.addEventListener("aksrp:nav-hash", fromEvent);
    return () => { clearInterval(iv); window.removeEventListener("hashchange", poll); window.removeEventListener("pageshow", poll); window.removeEventListener("aksrp:nav-hash", fromEvent); };
  }, []);
  const loadPendingCounts = useCallback(() => apiFetch("/api/management/pending-counts").then((r) => r.json()).then((d) => { if (!d.error) setPendingCounts(d); }).catch(() => {}), []);
  useEffect(() => { loadPendingCounts(); const iv = setInterval(loadPendingCounts, 30000); return () => clearInterval(iv); }, [loadPendingCounts]);
  useRealtime(["applications", "loa", "appeals"], loadPendingCounts);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-4 mb-2">
        <div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight">Management</h1>
          <p className="text-zinc-400 mt-1">Oversee staff, tickets, and server operations.</p>
        </div>
      </div>

      {pendingCounts && pendingCounts.total > 0 && pendingCounts.total > dismissedTotal && (
        <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-4 flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="text-rose-200 font-extrabold text-sm flex items-center gap-1.5"><Hourglass className="w-4 h-4" /> {pendingCounts.total} pending review{pendingCounts.total === 1 ? "" : "s"}:</p>
          {pendingCounts.jobs > 0 && <button onClick={() => { setTab("applications"); setAppSub("applications"); }} className="text-xs font-bold px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-100">{pendingCounts.jobs} job application{pendingCounts.jobs === 1 ? "" : "s"}</button>}
          {pendingCounts.licenses > 0 && <button onClick={() => { setTab("applications"); setAppSub("applications"); }} className="text-xs font-bold px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-100">{pendingCounts.licenses} license application{pendingCounts.licenses === 1 ? "" : "s"}</button>}
          {pendingCounts.loa > 0 && <button onClick={() => setTab("loa")} className="text-xs font-bold px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-100">{pendingCounts.loa} LOA request{pendingCounts.loa === 1 ? "" : "s"}</button>}
          {pendingCounts.appeals > 0 && <a href="/appeals" className="text-xs font-bold px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-100">{pendingCounts.appeals} appeal{pendingCounts.appeals === 1 ? "" : "s"}</a>}
          {pendingCounts.businesses > 0 && <a href="/businesses" className="text-xs font-bold px-2.5 py-1 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-100">{pendingCounts.businesses} business application{pendingCounts.businesses === 1 ? "" : "s"}</a>}
          {pendingCounts.expungements > 0 && <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-zinc-100">{pendingCounts.expungements} expungement{pendingCounts.expungements === 1 ? "" : "s"} (Judge panel in Civilian CAD)</span>}
          <button onClick={() => setDismissedTotal(pendingCounts.total)} title="Dismiss until the count changes" aria-label="Dismiss" className="ml-auto p-1.5 rounded-lg text-rose-300/70 hover:text-rose-200 hover:bg-white/5 cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto lg:flex-wrap bg-[#18181b] border border-zinc-800/80 rounded-2xl p-2 shadow-xl shadow-black/20 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none] -mx-1 px-3 lg:mx-0 lg:px-2">
        {TABS.map(t => {
          const Icon = t.icon;
          const active = tab === t.id;
          const badge = t.id === "applications" ? (pendingCounts?.jobs || 0) + (pendingCounts?.licenses || 0) : t.id === "loa" ? (pendingCounts?.loa || 0) : t.id === "infraction-appeals" ? (pendingCounts?.appeals || 0) : 0;
          return (
            <button key={t.id} onClick={() => { setTab(t.id); if (t.id === "applications") setAppSub("applications"); if (t.id === "cad") setCadSub("calls"); }} className={`flex shrink-0 whitespace-nowrap items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl text-sm font-bold transition-all duration-200 active:scale-[0.97] ${active ? "bg-rose-600 text-white shadow-lg shadow-rose-900/40" : "text-zinc-400 hover:text-white hover:bg-zinc-800"}`}> 
              <Icon className="w-4 h-4" />{t.label}{badge > 0 && <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${active ? "bg-white text-rose-600" : "bg-rose-600 text-white"}`}>{badge} pending</span>}
            </button>
          );
        })}
      </div>

      {role && !["management", "ownership"].includes(role) ? (
        <div className="bg-rose-500/10 border border-rose-500/20 rounded-2xl p-8 text-rose-400 font-bold text-center">Management access required.</div>
      ) : (
        <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-4 sm:p-6 min-h-[500px] shadow-xl shadow-black/20">
          <TabErrorBoundary key={tab}>
          {tab === "overview" && <OverviewTab onNavigate={setTab} />}
          {tab === "tickets" && <TicketsTab />}
          {tab === "duty" && <DutyTab />}
          {tab === "sessions" && <SessionsTab />}
          {tab === "staff" && <StaffTab onViewInfractions={(discordId) => { setStaffFilter(discordId); setTab("infractions"); }} />}
          {tab === "infractions" && <InfractionsTab staffFilter={staffFilter} onClearStaffFilter={() => setStaffFilter("")} />}
          {tab === "infraction-appeals" && <InfractionAppealsTab />}
          {tab === "promotions" && <PromotionsTab />}
          {tab === "quotas" && <QuotasTab />}
          {tab === "loa" && <LoaTab />}
          {tab === "audit" && <AuditTab />}
          {tab === "heatmap" && <HeatmapTab />}
          {tab === "timeline" && <TimelineTab />}
          {tab === "applications" && <ApplicationsHub sub={appSub} setSub={setAppSub} />}
          {tab === "trainings" && <TrainingsTab />}
          {tab === "feedback" && <FeedbackTab />}
          {tab === "handbook" && <HandbookSection area="management" heading="Management Handbook" description="Management-team handbooks - created and edited by Administration, readable by everyone with Management access." flush />}
          {tab === "onboarding" && <OnboardingTab />}
          {tab === "cad" && <CadHub sub={cadSub} setSub={setCadSub} />}
          </TabErrorBoundary>
        </div>
      )}
    </div>
  );
}

// ─── MERGED HUBS (Applications+Funnel, Call Analytics+CAD Audit) ───
function SubNav({ items, value, onChange }) {
  return (
    <div className="flex gap-1.5 flex-wrap mb-5">
      {items.map((it) => (
        <button key={it.id} onClick={() => onChange(it.id)} className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all active:scale-[0.97] ${value === it.id ? "bg-rose-600 text-white border-rose-500 shadow-lg shadow-rose-900/30" : "bg-white/5 hover:bg-white/10 text-zinc-300 border-white/10"}`}>{it.label}</button>
      ))}
    </div>
  );
}
function ApplicationsHub({ sub, setSub }) {
  return (
    <div>
      <SubNav items={[{ id: "applications", label: "Applications" }, { id: "funnel", label: "Application Funnel" }]} value={sub} onChange={setSub} />
      {sub === "funnel" ? <FunnelTab /> : <ApplicationsTab />}
    </div>
  );
}
function CadHub({ sub, setSub }) {
  return (
    <div>
      <SubNav items={[{ id: "calls", label: "Call Analytics" }, { id: "audit", label: "CAD Audit" }]} value={sub} onChange={setSub} />
      {sub === "audit" ? <CadAuditTab /> : <CallsTab />}
    </div>
  );
}

function OverviewTab({ onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = () => { setLoading(true); apiFetch("/api/management/overview").then(r => r.json()).then(setData).catch(e => notify(e.message, "error")).finally(() => setLoading(false)); };

  const loaAction = async (id, action) => {
    try { const r = await apiFetch(`/api/management/loa/${id}/${action}`, { method: "POST", body: JSON.stringify({}) }); const d = await r.json(); if (d.success) load(); else notify(d.error, "error"); } catch (e) { notify(e.message, "error"); }
  };
  const boloAction = async (punishmentId, action) => {
    try { const r = await apiFetch(`/api/management/bolo/${punishmentId}/${action}`, { method: "POST" }); const d = await r.json(); if (d.success) load(); else notify(d.error, "error"); } catch (e) { notify(e.message, "error"); }
  };
  useEffect(load, []);
  useAutoRefresh(["infractions", "tickets", "staff-ops", "loa", "highranks"], load, 30000);

  if (!data) return <div className="text-zinc-500 text-sm text-center py-20 animate-pulse">Loading overview...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-end"><button onClick={load} disabled={loading} className={`${BTN_GHOST} px-4 py-2 rounded-xl text-xs`}><RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Refresh Data</button></div>

      {onNavigate && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 mr-1">Quick links</span>
          {["infractions", "infraction-appeals", "tickets", "loa", "trainings", "applications", "cad", "duty"].map((id) => (
            <button key={id} onClick={() => onNavigate(id)} className={`${BTN_GHOST} px-3 py-1.5 rounded-lg text-xs capitalize`}>{id === "infraction-appeals" ? "Infraction Appeals" : id === "loa" ? "LOA" : id}</button>
          ))}
          <a href="/administration#discord" className={`${BTN_GHOST} px-3 py-1.5 rounded-lg text-xs`}>Watchdog channel (Admin) <ExternalLink className="w-3.5 h-3.5" /></a>
          <a href="/administration#automations" className={`${BTN_GHOST} px-3 py-1.5 rounded-lg text-xs`}>Automations (Admin) <ExternalLink className="w-3.5 h-3.5" /></a>
          <a href="/staff" className={`${BTN_GHOST} px-3 py-1.5 rounded-lg text-xs`}>Staff word-ban watch <ExternalLink className="w-3.5 h-3.5" /></a>
        </div>
      )}
      
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Open Tickets", value: data.openTickets, color: "text-rose-400", bg: "bg-rose-500/10 border-rose-500/20" },
          { label: "On Duty", value: data.onDuty, color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20" },
          { label: "Pending LOA", value: data.pendingLOA, color: "text-blue-400", bg: "bg-blue-500/10 border-blue-500/20" },
          { label: "Pending BOLO", value: data.pendingBOLO, color: "text-orange-400", bg: "bg-orange-500/10 border-orange-500/20" },
        ].map(c => (
          <div key={c.label} className="bg-[#09090b] border border-zinc-800 rounded-xl p-5 hover:border-zinc-700 transition-colors">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center mb-3 border ${c.bg} ${c.color}`}>
              <div className="w-2 h-2 rounded-full bg-current" />
            </div>
            <p className="text-zinc-500 text-[10px] uppercase tracking-widest font-bold">{c.label}</p>
            <p className={`${c.color} text-3xl font-extrabold mt-1 tabular-nums`}>{c.value ?? "-"}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.erlc && (
          <div className="bg-black/40 border border-white/5 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2"><Server className="w-5 h-5 text-rose-500" /><h3 className="text-white font-bold">ER:LC Live</h3></div>
              <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-1 rounded-md border ${data.erlc.isOnline ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border-rose-500/20"}`}>{data.erlc.isOnline ? "Online" : "Offline"}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
              <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Players</p><p className="text-white text-xl font-bold tabular-nums">{data.erlc.players ?? 0}<span className="text-zinc-500 text-xs">/{data.erlc.maxPlayers || 40}</span></p></div>
              <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Queue</p><p className="text-white text-xl font-bold tabular-nums">{data.erlc.queue ?? 0}</p></div>
              <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Staff</p><p className="text-white text-xl font-bold tabular-nums">{data.erlc.staff ?? 0}</p></div>
            </div>
            <div className="w-full bg-zinc-800 h-1.5 rounded-full mt-4 overflow-hidden"><div className="bg-rose-500 h-full rounded-full transition-all" style={{ width: `${Math.min(100, ((data.erlc.players ?? 0) / (data.erlc.maxPlayers || 40)) * 100)}%` }} /></div>
          </div>
        )}
        {data.discord && (
          <div className="bg-black/40 border border-white/5 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-4"><Shield className="w-5 h-5 text-indigo-500" /><h3 className="text-white font-bold">Discord Server</h3></div>
            <div className="grid grid-cols-2 gap-3 text-center">
              <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Members</p><p className="text-white text-2xl font-extrabold tabular-nums">{data.discord.memberCount ?? "-"}</p></div>
              <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Online</p><p className="text-emerald-400 text-2xl font-extrabold tabular-nums">{data.discord.onlineCount ?? "-"}</p></div>
            </div>
          </div>
        )}
      </div>

      {/* Secondary ops strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: "On Break", value: data.onBreak, color: "text-amber-400" },
          { label: "Open Infractions", value: data.activeInfractions, color: "text-rose-400" },
          { label: "Punishments Today", value: data.todayPunishments, color: "text-blue-400" },
        ].map(c => (
          <div key={c.label} className="bg-black/40 border border-white/5 rounded-xl px-4 py-3 flex items-center justify-between gap-2 min-w-0">
            <p className="text-zinc-500 text-[10px] uppercase tracking-widest font-bold truncate">{c.label}</p>
            <p className={`${c.color} text-xl font-extrabold tabular-nums shrink-0`}>{c.value ?? "-"}</p>
          </div>
        ))}
      </div>

      {/* Lower half: duty roster, review queue, recent punishments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <div className="bg-black/40 border border-white/5 rounded-xl p-5 min-w-0">
          <h3 className="text-white font-bold flex items-center gap-2 mb-4"><Clock className="w-4 h-4 text-emerald-400" /> On Duty Now ({(data.activeShiftList || []).length})</h3>
          {(data.activeShiftList || []).length === 0 ? (
            <p className="text-zinc-500 text-sm italic py-4 text-center">Nobody is on duty right now.</p>
          ) : (
            <div className="space-y-2">
              {data.activeShiftList.map(s => (
                <div key={s._id} className="flex items-center justify-between gap-3 bg-white/[0.02] border border-white/5 rounded-lg px-3 py-2.5 min-w-0">
                  <p className="text-white text-sm font-bold truncate">{s.robloxUsername || s.discordId}</p>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded border ${s.status === "break" ? "bg-amber-500/10 text-amber-400 border-amber-500/20" : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"}`}>{s.status === "break" ? "Break" : "On Duty"}</span>
                    <span className="text-zinc-500 text-xs tabular-nums">{s.startedAt ? fmtDuration(Date.now() - new Date(s.startedAt).getTime()) : ""}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-black/40 border border-white/5 rounded-xl p-5 min-w-0">
          <h3 className="text-white font-bold flex items-center gap-2 mb-4"><CheckCircle className="w-4 h-4 text-blue-400" /> Pending Review</h3>
          {(data.pendingLOAs || []).length === 0 && (data.pendingBOLOs || []).length === 0 ? (
            <p className="text-zinc-500 text-sm italic py-4 text-center">Nothing awaiting review.</p>
          ) : (
            <div className="space-y-2">
              {(data.pendingLOAs || []).map(l => (
                <div key={l._id} className="bg-white/[0.02] border border-white/5 rounded-lg px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <p className="text-sm min-w-0 truncate"><span className="text-blue-300 font-bold">LOA</span> <span className="text-white font-bold">{l.days}d</span> <span className="text-zinc-500 font-mono text-xs">{l.discordId}</span></p>
                    <div className="flex gap-1.5 shrink-0">
                      <button onClick={() => loaAction(l._id, "approve")} className="text-[11px] font-bold px-2.5 py-1 rounded-md bg-emerald-600/15 text-emerald-300 border border-emerald-600/25 hover:bg-emerald-600 hover:text-white transition-colors">Approve</button>
                      <button onClick={() => loaAction(l._id, "deny")} className="text-[11px] font-bold px-2.5 py-1 rounded-md bg-rose-600/15 text-rose-300 border border-rose-600/25 hover:bg-rose-600 hover:text-white transition-colors">Deny</button>
                    </div>
                  </div>
                  <p className="text-zinc-500 text-xs truncate mt-1">{l.reason}</p>
                </div>
              ))}
              {(data.pendingBOLOs || []).map(b => (
                <div key={b._id} className="bg-white/[0.02] border border-white/5 rounded-lg px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <p className="text-sm min-w-0 truncate"><span className="text-orange-300 font-bold">BOLO</span> <span className="text-white font-bold">{b.robloxUsername}</span></p>
                    <div className="flex gap-1.5 shrink-0">
                      <button onClick={() => boloAction(b.punishmentId, "approve")} className="text-[11px] font-bold px-2.5 py-1 rounded-md bg-emerald-600/15 text-emerald-300 border border-emerald-600/25 hover:bg-emerald-600 hover:text-white transition-colors">Approve</button>
                      <button onClick={() => boloAction(b.punishmentId, "deny")} className="text-[11px] font-bold px-2.5 py-1 rounded-md bg-rose-600/15 text-rose-300 border border-rose-600/25 hover:bg-rose-600 hover:text-white transition-colors">Deny</button>
                    </div>
                  </div>
                  <p className="text-zinc-500 text-xs truncate mt-1">{b.reason}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-black/40 border border-white/5 rounded-xl p-5 min-w-0 lg:col-span-2">
          <h3 className="text-white font-bold flex items-center gap-2 mb-4"><FileWarning className="w-4 h-4 text-amber-400" /> Recent Punishments</h3>
          {(data.recentPunishments || []).length === 0 ? (
            <p className="text-zinc-500 text-sm italic py-4 text-center">No punishments logged yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {data.recentPunishments.map(p => {
                const type = (p.type || p.action || "warning").toLowerCase();
                const chip = type === "ban" ? "bg-rose-500/10 text-rose-400 border-rose-500/20" : type === "bolo" ? "bg-orange-500/10 text-orange-400 border-orange-500/20" : type === "kick" ? "bg-amber-500/10 text-amber-400 border-amber-500/20" : "bg-blue-500/10 text-blue-400 border-blue-500/20";
                return (
                  <div key={p._id} className="flex items-center gap-3 bg-white/[0.02] border border-white/5 rounded-lg px-3 py-2.5 min-w-0">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase shrink-0 ${chip}`}>{type}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-white text-sm font-bold truncate">{p.robloxUsername || "Unknown"}</p>
                      <p className="text-zinc-500 text-xs truncate">{p.reason}</p>
                    </div>
                    <span className="text-zinc-600 text-[11px] shrink-0">{p.timestamp ? new Date(p.timestamp).toLocaleDateString() : ""}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── TICKETS TAB ───
function TicketsTab() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showClosed, setShowClosed] = useState(false);
  const [closedQ, setClosedQ] = useSavedFilter("management.closed-tickets.search", "");
  const [closedTickets, setClosedTickets] = useState([]);
  const [closedLoading, setClosedLoading] = useState(false);
  const [ticketError, setTicketError] = useState("");
  const [closedTicketError, setClosedTicketError] = useState("");
  const [transcriptTicket, setTranscriptTicket] = useState(null);

  const loadClosed = () => {
    setClosedTicketError("");
    setClosedLoading(true);
    apiFetch(`/api/management/tickets?status=closed&q=${encodeURIComponent(closedQ.trim())}`)
      .then(async r => { const d = await r.json().catch(() => ({})); if (!r.ok || d?.error) throw new Error(d?.error || `Could not load closed tickets (${r.status}).`); return d; })
      .then(d => setClosedTickets(Array.isArray(d) ? d : []))
      .catch(e => { setClosedTicketError(e.message || "Could not reach the API."); })
      .finally(() => setClosedLoading(false));
  };

  const load = () => {
    setTicketError("");
    setLoading(true);
    apiFetch("/api/management/tickets")
      .then(async r => { const d = await r.json().catch(() => ({})); if (!r.ok || d?.error) throw new Error(d?.error || `Could not load tickets (${r.status}).`); return d; })
      .then(d => setTickets(Array.isArray(d) ? d : []))
      .catch(e => { setTicketError(e.message || "Could not reach the API."); })
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); const i = setInterval(load, 30000); return () => clearInterval(i); }, []);
  useAutoRefresh(["tickets"], () => { load(); loadClosed(); }, 0);

  const closeTicket = async (t) => {
    const ok = await confirmAction({ title: `Close ticket #${t.ticketNumber || ""}?`, message: "This closes the ticket in the bot's ticket system, posts a closing note and deletes the channel after 10 seconds.", confirmText: "Close ticket", danger: true });
    if (!ok) return;
    try {
      const res = await apiFetch(`/api/management/tickets/${t._id}/close`, { method: "POST", body: JSON.stringify({ reason: "Closed via the dashboard." }) });
      const d = await res.json();
      if (d.success) { notify("Ticket closed.", "success"); setTickets(prev => prev.filter(x => x._id !== t._id)); }
      else notify(d.error || "Failed to close ticket", "error");
    } catch (e) { notify(e.message, "error"); }
  };

  const statusColor = { open: "bg-blue-500/10 text-blue-400 border-blue-500/20", claimed: "bg-purple-500/10 text-purple-400 border-purple-500/20", pending: "bg-amber-500/10 text-amber-400 border-amber-500/20" };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-white font-bold text-lg flex items-center gap-2"><TicketIcon className="w-5 h-5 text-blue-400" /> Open Tickets ({tickets.length})</h2>
        <button onClick={load} disabled={loading} className={`${BTN_GHOST} p-2 rounded-xl`}><RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /></button>
      </div>

      {ticketError && <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-200">Open tickets could not be loaded: {ticketError}. The ticket list is unavailable, not empty.</p>}

      {loading && tickets.length === 0 ? <p className="text-zinc-500 text-sm text-center py-10">Loading tickets...</p> : ticketError && tickets.length === 0 ? null : tickets.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-zinc-800 rounded-xl bg-[#09090b]">
          <TicketIcon className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
          <p className="text-zinc-500 text-sm italic">No open tickets right now.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tickets.map(t => (
            <div key={t._id || t.channelId} className="bg-[#09090b] border border-zinc-800 rounded-xl p-5 flex flex-col hover:border-zinc-700 transition-colors group">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase tracking-wider ${statusColor[t.status] || statusColor.open}`}>{t.status || 'Open'}</span>
                    {t.ticketNumber && <span className="text-zinc-500 text-xs font-mono">#{t.ticketNumber}</span>}
                  </div>
                  <p className="text-white font-bold text-sm truncate">{t.topic || t.reason || `Ticket Channel`}</p>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  {t.channelId && (
                    <a href={`https://discord.com/channels/${GUILD_ID}/${t.channelId}`} target="_blank" rel="noopener noreferrer" className={`${BTN_DISCORD} text-xs px-3 py-1.5 rounded-lg`}>
                      <ExternalLink className="w-3.5 h-3.5" /> Jump
                    </a>
                  )}
                  {t.status !== "closed" && (
                    <button onClick={() => closeTicket(t)} title="Close this ticket" className={`${BASE_BTN} bg-rose-600/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-600/30 text-xs px-3 py-1.5 rounded-lg`}>
                      <Lock className="w-3.5 h-3.5" /> Close
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-auto pt-3 border-t border-zinc-800/50 text-xs">
                <div>
                  <p className="text-zinc-500 font-bold uppercase tracking-wider mb-0.5">Opened By</p>
                  <p className="text-zinc-300 truncate font-mono">{t.openerUsername || t.userId || t.creatorId || t.openerId || 'Unknown'}</p>
                </div>
                <div>
                  <p className="text-zinc-500 font-bold uppercase tracking-wider mb-0.5">Claimed By</p>
                  <p className={`truncate font-mono ${t.claimedBy ? 'text-purple-400 font-bold' : 'text-zinc-600 italic'}`}>{t.claimedBy || 'Unclaimed'}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-white font-bold text-base flex items-center gap-2 flex-1"><FileText className="w-4 h-4 text-rose-400" /> Closed tickets &amp; transcripts</h3>
          <button onClick={() => { setShowClosed((s) => !s); if (!showClosed && closedTickets.length === 0) loadClosed(); }} className={`${BTN_GHOST} px-3 py-2 rounded-xl text-xs`}>{showClosed ? "Hide" : "Browse closed tickets"}</button>
        </div>
        {showClosed && (
          <div className="mt-4">
            <div className="flex flex-wrap gap-2 mb-3">
              <input value={closedQ} onChange={(e) => setClosedQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") loadClosed(); }} placeholder="Search closed tickets by #, opener name or ID..." className="flex-1 min-w-[220px] bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 placeholder:text-zinc-600" />
              <button onClick={loadClosed} disabled={closedLoading} className={`${BTN_PRIMARY} px-4 py-2.5 rounded-xl text-xs`}>{closedLoading ? "Searching..." : "Search"}</button>
            </div>
            <p className="mb-2 text-[10px] text-zinc-600">This search filter is saved in this browser.</p>
            {closedTicketError && <p role="alert" className="rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2 text-xs text-red-200">Closed tickets could not be loaded: {closedTicketError}.</p>}
            {closedLoading ? <p className="text-zinc-500 text-sm italic py-6 text-center">Loading closed tickets...</p>
              : closedTicketError ? null : closedTickets.length === 0 ? <p className="text-zinc-500 text-sm italic py-6 text-center">No closed tickets match.</p>
              : (
                <div className="space-y-2">
                  {closedTickets.map((t) => (
                    <div key={t._id} className="flex flex-wrap items-center gap-3 bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-3 hover:border-zinc-700 transition-colors">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-zinc-200 truncate">
                          <span className="font-mono text-zinc-500">#{t.ticketNumber ?? "-"}</span>{" "}
                          <span className="font-bold">{t.typeKey || "Ticket"}</span>{" "}
                          <span className="text-zinc-500">· {t.openerUsername || t.openerId || "Unknown"}</span>
                          {t.rating != null && <span className="text-amber-300 text-xs font-bold ml-2">Rating {t.rating}/5</span>}
                        </p>
                        <p className="text-zinc-600 text-[11px] mt-0.5">Closed {t.closedAt ? new Date(t.closedAt).toLocaleString() : "-"}{t.closeReason ? ` · ${t.closeReason}` : ""}</p>
                      </div>
                      <button onClick={() => setTranscriptTicket(t)} title="View transcript" className={`${BTN_PRIMARY} px-3 py-2 rounded-lg text-xs`}><FileText className="w-3.5 h-3.5" /> Transcript</button>
                    </div>
                  ))}
                </div>
              )}
          </div>
        )}
      </div>
      {transcriptTicket && <TicketTranscriptModal ticket={transcriptTicket} onClose={() => setTranscriptTicket(null)} />}
    </div>
  );
}

// ─── DUTY TAB ───
function DutyTab() {
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = () => { setLoading(true); apiFetch("/api/management/shifts/active").then(r => r.json()).then(d => setShifts(Array.isArray(d) ? d : [])).catch(e => notify(e.message, "error")).finally(() => setLoading(false)); };
  useEffect(() => { load(); const i = setInterval(load, 15000); return () => clearInterval(i); }, []);
  useAutoRefresh(["activity"], load, 0);

  const forceEnd = async (id) => {
    const reason = await promptAction({ title: "Force end shift?", message: "Ends this shift now, removes duty roles and posts the shift log.", placeholder: "Reason for force-end...", confirmText: "Force end", danger: true });
    if (reason === null) return;
    try {
      const r = await apiFetch(`/api/management/shifts/${id}/force-end`, { method: "POST", body: JSON.stringify({ reason: reason.trim() || "Force ended by management" }) });
      const d = await r.json(); if (d.success) load(); else notify(d.error, "error");
    } catch (e) { notify(e.message, "error"); }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-white font-bold text-lg flex items-center gap-2"><Clock className="w-5 h-5 text-blue-400" /> Active Shifts ({shifts.length})</h2>
        <button onClick={load} disabled={loading} className={`${BTN_GHOST} p-2 rounded-xl`}><RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /></button>
      </div>
      {shifts.length === 0 ? <p className="text-zinc-500 text-sm italic py-16 text-center border border-dashed border-zinc-800 rounded-xl bg-[#09090b]">No one is on duty.</p> : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {shifts.map(s => (
            <div key={s._id} className="bg-[#09090b] border border-zinc-800 rounded-xl p-4 flex items-center justify-between gap-4 hover:border-zinc-700 transition-colors">
              <div><p className="text-white text-sm font-bold">{s.robloxUsername || s.discordId}</p><p className="text-zinc-500 text-xs mt-1.5"><span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase mr-2 ${s.status === "break" ? "bg-amber-500/10 text-amber-400" : "bg-emerald-500/10 text-emerald-400"}`}>{s.status === "break" ? "Break" : "On Duty"}</span>{fmtDuration(Date.now() - new Date(s.startedAt).getTime())}</p></div>
              <div className="flex gap-2">
                <button onClick={() => setEditing(s)} className={`${BTN_GHOST} text-xs px-3 py-2 rounded-lg`}><Pencil className="w-3.5 h-3.5" /> Edit</button>
                <button onClick={() => forceEnd(s._id)} className={`${BASE_BTN} bg-rose-600/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-600/30 text-xs px-3 py-2 rounded-lg`}><Square className="w-3.5 h-3.5" /> Force end</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {editing && <ShiftEditModal shift={editing} onClose={() => setEditing(null)} onSaved={load} />}
    </div>
  );
}

// ─── STAFF TAB ───
// BUG FIX: <StaffTab /> was rendered but never defined - clicking the Staff
// tab threw a ReferenceError and took down the whole app ("Application
// error: a client-side exception"). Roster comes from GET /api/management/staff.
function StaffTab({ onViewInfractions }) {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [teamFilter, setTeamFilter] = useState("");

  useEffect(() => {
    apiFetch("/api/management/staff")
      .then(r => r.json())
      .then(d => setStaff(Array.isArray(d) ? d : []))
      .catch(e => notify(e.message, "error"))
      .finally(() => setLoading(false));
  }, []);

  const counts = useMemo(() => {
    const c = {};
    for (const s of staff) c[s.role] = (c[s.role] || 0) + 1;
    return c;
  }, [staff]);

  const filtered = staff.filter(s =>
    (!teamFilter || s.role === teamFilter) &&
    (!q || (s.username || "").toLowerCase().includes(q.toLowerCase()) || (s.discordId || "").includes(q))
  );

  const badge = {
    ownership: "bg-amber-500/10 text-amber-300 border-amber-500/25",
    management: "bg-rose-500/10 text-rose-300 border-rose-500/25",
    internal_affairs: "bg-purple-500/10 text-purple-300 border-purple-500/25",
    administration: "bg-blue-500/10 text-blue-300 border-blue-500/25",
    moderation: "bg-emerald-500/10 text-emerald-300 border-emerald-500/25",
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <h2 className="text-white font-bold text-lg flex items-center gap-2"><Users className="w-5 h-5 text-rose-400" /> Staff Roster ({filtered.length})</h2>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name or Discord ID..." className={`${INPUT} !w-64`} />
      </div>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => setTeamFilter("")} className={`text-xs px-3 py-1.5 rounded-lg font-bold transition-all ${!teamFilter ? "bg-rose-600 text-white shadow-md" : "bg-black/40 text-zinc-400 hover:text-white border border-white/5"}`}>All Teams ({staff.length})</button>
        {ROLE_ORDER.map(r => (
          <button key={r} onClick={() => setTeamFilter(r)} className={`text-xs px-3 py-1.5 rounded-lg font-bold transition-all ${teamFilter === r ? "bg-rose-600 text-white shadow-md" : "bg-black/40 text-zinc-400 hover:text-white border border-white/5"}`}>{ROLE_LABELS[r] || r} ({counts[r] || 0})</button>
        ))}
      </div>

      {loading ? <p className="text-zinc-500 text-sm text-center py-16 animate-pulse">Loading staff roster...</p> : filtered.length === 0 ? (
        <p className="text-zinc-500 text-sm italic text-center py-16 border border-dashed border-white/10 rounded-xl bg-black/40">No staff members match.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map(s => (
            <div key={s.discordId} className="bg-black/40 border border-white/5 rounded-xl p-4 flex items-center gap-3.5 hover:border-white/10 transition-colors min-w-0">
              {s.avatar ? (
                <img src={`https://cdn.discordapp.com/avatars/${s.discordId}/${s.avatar}.png`} className="w-11 h-11 rounded-full object-cover border border-white/10 shrink-0" alt="" />
              ) : (
                <div className="w-11 h-11 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-300 font-bold border border-white/10 shrink-0">{(s.username || "?")[0].toUpperCase()}</div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-white text-sm font-bold truncate">{s.username}</p>
                <p className="text-zinc-500 text-[11px] font-mono truncate">{s.discordId}{s.joinedAt ? ` · joined ${new Date(s.joinedAt).toLocaleDateString()}` : ""}</p>
              </div>
              <span className={`chip shrink-0 ${badge[s.role] || "bg-zinc-500/10 text-zinc-300 border-zinc-500/20"}`}>{ROLE_LABELS[s.role] || s.role}</span>
              <button onClick={() => onViewInfractions && onViewInfractions(s.discordId)} className={`${BTN_GHOST} text-xs px-3 py-1.5 rounded-lg shrink-0`}>Infractions</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── INFRACTIONS TAB (bot StaffInfraction system - no severity) ───
const INFRACTION_TYPE_LABELS = {
  verbal_warning: "Verbal Warning",
  warning: "Warning",
  strike: "Strike",
  suspension: "Suspension",
  investigation: "Investigation",
  demotion: "Demotion",
  termination: "Termination",
};
const INFRACTION_STATUS_STYLE = {
  active: "bg-rose-500/10 text-rose-400 border-rose-500/25",
  completed: "bg-emerald-500/10 text-emerald-400 border-emerald-500/25",
  lifted: "bg-amber-500/10 text-amber-400 border-amber-500/25",
  voided: "bg-zinc-800 text-zinc-500 border-zinc-700",
};
function ordinalShort(n) {
  const v = Number(n) || 0;
  if (!v) return "";
  const s = ["th", "st", "nd", "rd"];
  const m = v % 100;
  return v + (s[(m >= 11 && m <= 13) ? 0 : (v % 10 > 3 ? 0 : v % 10)] || "th");
}

function DiscordInfractionAppealsSection() {
  const [appeals, setAppeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [reviewFor, setReviewFor] = useState(null);
  const [reviewReason, setReviewReason] = useState("");

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const r = await apiFetch("/api/management/discord-infraction-appeals");
      const d = await r.json();
      setAppeals(d.appeals || []);
      if (!r.ok && d.error && !silent) notify(d.error, "error");
    } catch (e) { if (!silent) notify(e.message, "error"); }
    finally { if (!silent) setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useRealtime(["infractions"], () => { load(true); });
  useEffect(() => { const t = setInterval(() => load(true), 60000); return () => clearInterval(t); }, [load]);

  const submitReview = async () => {
    if (!reviewFor) return;
    setBusyId(reviewFor.appeal._id);
    try {
      const r = await apiFetch(`/api/management/discord-infraction-appeals/${reviewFor.appeal._id}/review`, { method: "POST", body: JSON.stringify({ decision: reviewFor.decision, reason: reviewReason }) });
      const d = await r.json();
      if (d.success) {
        notify(reviewFor.decision === "approve" ? `Appeal approved - DC-${reviewFor.appeal.caseNumber} lifted.` : `Appeal denied - DC-${reviewFor.appeal.caseNumber} stays as-is.`, "success");
        setReviewFor(null); setReviewReason(""); load();
      } else notify(d.error || "Review failed", "error");
    } catch (e) { notify(e.message, "error"); }
    finally { setBusyId(null); }
  };

  if (loading) return <p className="text-zinc-500 text-sm italic py-10 text-center">Loading Discord appeals...</p>;

  return (
    <div className="mt-10 pt-8 border-t border-zinc-800">
      <h3 className="text-white font-bold mb-1">Discord Staff Infraction Appeals</h3>
      <p className="text-zinc-500 text-xs mb-4 leading-relaxed">Appeals of Discord Staff infractions. Web-only - submissions and reviews post nothing to Discord (not even a DM). <b className="text-zinc-300">Approving lifts the case</b> - roles restored and the case embed updated like a manual lift. <b className="text-zinc-300">Denying</b> leaves it exactly as-is.</p>
      {appeals.length === 0 ? <p className="text-zinc-500 text-sm italic py-10 text-center border border-dashed border-zinc-800 rounded-xl">No Discord staff infraction appeals yet.</p> : (
        <div className="space-y-3">
          {appeals.map((a) => (
            <div key={a._id} className="bg-[#09090b] border border-zinc-800 rounded-xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-white text-sm font-bold">{a.staffName || a.appellantId}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded border bg-zinc-800 text-zinc-300 border-zinc-700">DC-{a.caseNumber}</span>
                  {a.infractionTypeLabel && <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-orange-500/10 text-orange-400 border-orange-500/25 uppercase">{a.infractionTypeLabel}</span>}
                  {a.infractionStatus && <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${INFRACTION_STATUS_STYLE[a.infractionStatus] || INFRACTION_STATUS_STYLE.active}`}>Infraction: {a.infractionStatus}</span>}
                </div>
                <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${a.status === "pending" ? "bg-amber-500/10 text-amber-400 border-amber-500/25" : a.status === "approved" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25" : "bg-rose-500/10 text-rose-400 border-rose-500/25"}`}>{a.status}</span>
              </div>
              <p className="text-zinc-500 text-xs mb-1">Infraction (by {a.issuerName || a.issuedById || "-"}): <span className="text-zinc-400">{a.infractionReason || "-"}</span></p>
              <p className="text-zinc-300 text-sm mb-2">{a.reason}</p>
              <p className="text-zinc-600 text-[10px]">{new Date(a.createdAt).toLocaleString()}{a.reviewedById ? ` · Reviewed by ${a.reviewedById}${a.reviewReason ? `: ${a.reviewReason}` : ""}` : ""}</p>
              {a.status === "pending" && (reviewFor?.appeal._id === a._id ? (
                <div className="mt-3 pt-3 border-t border-zinc-800">
                  <textarea value={reviewReason} onChange={(e) => setReviewReason(e.target.value)} rows={2} placeholder={reviewFor.decision === "approve" ? "Reason for approving (optional, shown on the case log)..." : "Reason for denying (stored on the appeal)..."} className={`${INPUT} mb-2`} />
                  <div className="flex gap-2">
                    <button disabled={busyId === a._id} onClick={submitReview} className={`${BASE_BTN} ${reviewFor.decision === "approve" ? "bg-emerald-600/10 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-600/30" : "bg-rose-600/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-600/30"} text-[11px] px-3 py-1.5 disabled:opacity-50`}>{busyId === a._id ? "Working..." : reviewFor.decision === "approve" ? "Confirm approval - lift infraction" : "Confirm denial"}</button>
                    <button disabled={busyId === a._id} onClick={() => { setReviewFor(null); setReviewReason(""); }} className={`${BASE_BTN} bg-zinc-600/10 hover:bg-zinc-600 text-zinc-300 hover:text-white border border-zinc-600/30 text-[11px] px-3 py-1.5`}>Cancel</button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2 mt-3 pt-3 border-t border-zinc-800">
                  <button disabled={busyId === a._id} onClick={() => { setReviewFor({ appeal: a, decision: "approve" }); setReviewReason(""); }} className={`${BASE_BTN} bg-emerald-600/10 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-600/30 text-[11px] px-3 py-1.5 disabled:opacity-50`}><CheckCircle className="w-3.5 h-3.5" /> Approve - lift infraction</button>
                  <button disabled={busyId === a._id} onClick={() => { setReviewFor({ appeal: a, decision: "deny" }); setReviewReason(""); }} className={`${BASE_BTN} bg-rose-600/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-600/30 text-[11px] px-3 py-1.5 disabled:opacity-50`}><Ban className="w-3.5 h-3.5" /> Deny</button>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function InfractionAppealsTab() {
  const [appeals, setAppeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [reviewFor, setReviewFor] = useState(null);
  const [reviewReason, setReviewReason] = useState("");

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const r = await apiFetch("/api/management/infraction-appeals");
      const d = await r.json();
      setAppeals(d.appeals || []);
      if (!r.ok && d.error && !silent) notify(d.error, "error");
    } catch (e) { if (!silent) notify(e.message, "error"); }
    finally { if (!silent) setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useRealtime(["infractions"], () => { load(true); });
  useEffect(() => { const t = setInterval(() => load(true), 60000); return () => clearInterval(t); }, [load]);

  const submitReview = async () => {
    if (!reviewFor) return;
    setBusyId(reviewFor.appeal._id);
    try {
      const r = await apiFetch(`/api/management/infraction-appeals/${reviewFor.appeal._id}/review`, { method: "POST", body: JSON.stringify({ decision: reviewFor.decision, reason: reviewReason }) });
      const d = await r.json();
      if (d.success) {
        notify(reviewFor.decision === "approve" ? `Appeal approved - Case #${reviewFor.appeal.caseNumber} lifted.` : `Appeal denied - Case #${reviewFor.appeal.caseNumber} stays as-is.`, "success");
        setReviewFor(null); setReviewReason(""); load();
      } else notify(d.error || "Review failed", "error");
    } catch (e) { notify(e.message, "error"); }
    finally { setBusyId(null); }
  };

  if (loading) return <p className="text-zinc-500 text-sm italic py-16 text-center">Loading appeals...</p>;

  return (
    <div>
      <p className="text-zinc-500 text-xs mb-4 leading-relaxed">Staff appeals of their own infractions (appealable 2+ weeks after issue). <b className="text-zinc-300">Approving lifts the infraction</b> - roles restored, embeds and log updated like a manual lift, member DM'd. <b className="text-zinc-300">Denying</b> leaves it exactly as-is and DMs the member.</p>
      {appeals.length === 0 ? <p className="text-zinc-500 text-sm italic py-16 text-center border border-dashed border-zinc-800 rounded-xl">No infraction appeals yet.</p> : (
        <div className="space-y-3">
          {appeals.map((a) => (
            <div key={a._id} className="bg-[#09090b] border border-zinc-800 rounded-xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-white text-sm font-bold">{a.staffName || a.appellantId}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded border bg-zinc-800 text-zinc-300 border-zinc-700">Case #{a.caseNumber}</span>
                  {a.infractionTypeLabel && <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-orange-500/10 text-orange-400 border-orange-500/25 uppercase">{a.infractionTypeLabel}</span>}
                  {a.infractionStatus && <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${INFRACTION_STATUS_STYLE[a.infractionStatus] || INFRACTION_STATUS_STYLE.active}`}>Infraction: {a.infractionStatus}</span>}
                </div>
                <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${a.status === "pending" ? "bg-amber-500/10 text-amber-400 border-amber-500/25" : a.status === "approved" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25" : "bg-rose-500/10 text-rose-400 border-rose-500/25"}`}>{a.status}</span>
              </div>
              <p className="text-zinc-500 text-xs mb-1">Infraction (by {a.issuerName || a.issuedById || "-"}): <span className="text-zinc-400">{a.infractionReason || "-"}</span></p>
              <p className="text-zinc-300 text-sm mb-2">{a.reason}</p>
              <p className="text-zinc-600 text-[10px]">{new Date(a.createdAt).toLocaleString()}{a.reviewedById ? ` · Reviewed by ${a.reviewedById}${a.reviewReason ? `: ${a.reviewReason}` : ""}` : ""}</p>
              {a.status === "pending" && (reviewFor?.appeal._id === a._id ? (
                <div className="mt-3 pt-3 border-t border-zinc-800">
                  <textarea value={reviewReason} onChange={(e) => setReviewReason(e.target.value)} rows={2} placeholder={reviewFor.decision === "approve" ? "Reason for approving (optional, shown on the case log)..." : "Reason for denying (sent to the member)..."} className={`${INPUT} mb-2`} />
                  <div className="flex gap-2">
                    <button disabled={busyId === a._id} onClick={submitReview} className={`${BASE_BTN} ${reviewFor.decision === "approve" ? "bg-emerald-600/10 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-600/30" : "bg-rose-600/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-600/30"} text-[11px] px-3 py-1.5 disabled:opacity-50`}>{busyId === a._id ? "Working..." : reviewFor.decision === "approve" ? "Confirm approval - lift infraction" : "Confirm denial"}</button>
                    <button disabled={busyId === a._id} onClick={() => { setReviewFor(null); setReviewReason(""); }} className={`${BASE_BTN} bg-zinc-600/10 hover:bg-zinc-600 text-zinc-300 hover:text-white border border-zinc-600/30 text-[11px] px-3 py-1.5`}>Cancel</button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2 mt-3 pt-3 border-t border-zinc-800">
                  <button disabled={busyId === a._id} onClick={() => { setReviewFor({ appeal: a, decision: "approve" }); setReviewReason(""); }} className={`${BASE_BTN} bg-emerald-600/10 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-600/30 text-[11px] px-3 py-1.5 disabled:opacity-50`}><CheckCircle className="w-3.5 h-3.5" /> Approve - lift infraction</button>
                  <button disabled={busyId === a._id} onClick={() => { setReviewFor({ appeal: a, decision: "deny" }); setReviewReason(""); }} className={`${BASE_BTN} bg-rose-600/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-600/30 text-[11px] px-3 py-1.5 disabled:opacity-50`}><Ban className="w-3.5 h-3.5" /> Deny</button>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      <DiscordInfractionAppealsSection />
    </div>
  );
}

function InfractionsTab({ staffFilter = "", onClearStaffFilter }) {
  const [rows, setRows] = useState([]);
  const [nameById, setNameById] = useState({});
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [creating, setCreating] = useState(false);
  const [analytics, setAnalytics] = useState(null);
  const [analyticsDays, setAnalyticsDays] = useState("30");

  useEffect(() => {
    apiFetch("/api/management/staff").then(r => r.json()).then(d => {
      if (Array.isArray(d)) setNameById(Object.fromEntries(d.map(s => [s.discordId, s.username])));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    setAnalytics(null);
    apiFetch(`/api/management/infraction-analytics?days=${analyticsDays}`).then(r => r.json()).then(d => { if (d && !d.error) setAnalytics(d); }).catch(() => {});
  }, [analyticsDays]);

  const load = () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (statusFilter) params.set("status", statusFilter);
    if (typeFilter) params.set("type", typeFilter);
    if (staffFilter) params.set("staffId", staffFilter);
    apiFetch(`/api/management/infractions?${params}`).then(r => r.json()).then(d => setRows(Array.isArray(d) ? d : [])).catch(e => notify(e.message, "error"));
  };
  useEffect(load, [q, statusFilter, typeFilter, staffFilter]);
  useRealtime(["infractions"], () => load());
  useEffect(() => { const t = setInterval(() => load(), 60000); return () => clearInterval(t); }, [q, statusFilter, typeFilter, staffFilter]);

  const endInfraction = async (r, status) => {
    const verb = status === "voided" ? "Void" : status === "lifted" ? "Lift" : "Complete";
    const ok = await confirmAction({
      title: `${verb} infraction #${r.caseNumber}?`,
      message: status === "voided"
        ? "This marks the case voided in the bot's infraction system (it stops counting toward strike thresholds) and restores any roles the bot stripped for it."
        : "This ends the case in the bot's infraction system and restores any roles the bot stripped for it.",
      confirmText: verb,
      danger: status === "voided",
    });
    if (!ok) return;
    try {
      const res = await apiFetch(`/api/management/infractions/${r._id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      const d = await res.json();
      if (d.success) { notify(`Infraction #${r.caseNumber} ${status}.`, "success"); load(); }
      else notify(d.error || "Failed to update infraction", "error");
    } catch (e) { notify(e.message, "error"); }
  };

  const resyncInfraction = async (r) => {
    try {
      const res = await apiFetch(`/api/management/infractions/${r._id}/resync`, { method: "POST", body: "{}" });
      const d = await res.json();
      if (d.success) notify(`Case #${r.caseNumber} Discord embeds refreshed.${d.ticketUnrestricted ? " Investigation ticket unrestricted." : ""}`, "success");
      else notify(d.error || "Resync failed", "error");
    } catch (e) { notify(e.message, "error"); }
  };

  const nameOf = (id, enriched) => enriched || nameById[id] || id;
  // Voided cases are hidden everywhere except an explicit Voided filter -
  // once voided, a case is gone from the working lists (bot parity).
  const visibleRows = statusFilter === "voided" ? rows : rows.filter(r => r.status !== "voided");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <h2 className="text-white font-bold text-lg flex items-center gap-2 flex-wrap"><FileWarning className="w-5 h-5 text-orange-400" /> Infractions ({visibleRows.length}){staffFilter && (<button onClick={onClearStaffFilter} className="inline-flex items-center gap-1 text-[11px] bg-rose-500/10 text-rose-300 border border-rose-500/25 rounded-lg px-2 py-1 hover:bg-rose-500/20 transition-colors" title="Clear staff filter">Staff: <span className="font-mono">{staffFilter}</span> <X className="w-3 h-3" /></button>)}</h2>
        <div className="flex flex-wrap gap-2">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search reason or case #..." className={`${INPUT} !w-52`} />
          <Select value={typeFilter} onChange={(v) => setTypeFilter(v)} className={`${INPUT} !w-40`}><option value="">All types</option>{Object.entries(INFRACTION_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          <Select value={statusFilter} onChange={(v) => setStatusFilter(v)} className={`${INPUT} !w-32`}><option value="">All</option><option value="active">Active</option><option value="completed">Completed</option><option value="lifted">Lifted</option><option value="voided">Voided</option></Select>
          <button onClick={() => setCreating(true)} className={`${BTN_PRIMARY} px-4 py-2 rounded-xl text-sm`}><Plus className="w-4 h-4" /> New</button>
        </div>
      </div>
      <p className="text-zinc-500 text-xs">Same records the Discord bot uses (<code className="text-zinc-400">/infractions</code>) - issuing here posts to the bot's infraction announcement + log channels and DMs the staff member. Demotions &amp; terminations stay in Discord because the bot gates them behind rank changes / management approval.</p>
      <div className="bg-[#09090b] border border-zinc-800 rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-white font-bold text-sm flex items-center gap-2"><BarChart3 className="w-4 h-4 text-orange-400" /> Infraction Analytics{analytics && <span className="text-zinc-500 font-semibold">· {analytics.total} in the last {analytics.days} days</span>}</h3>
          <Select value={analyticsDays} onChange={(v) => setAnalyticsDays(v)} className={`${INPUT} !w-36 text-xs`}>
            <option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option>
          </Select>
        </div>
        {!analytics ? <p className="text-zinc-500 text-xs italic">Loading analytics...</p> : analytics.total === 0 ? <p className="text-zinc-500 text-xs italic">No infractions in this window.</p> : (
          <>
            <div className="grid md:grid-cols-3 gap-5">
              <div>
                <p className="text-[10px] uppercase font-bold tracking-widest text-zinc-500 mb-2">By type</p>
                {analytics.byType.map(t => (
                  <div key={t.key} className="mb-2">
                    <div className="flex justify-between text-xs"><span className="text-zinc-300">{INFRACTION_TYPE_LABELS[t.key] || t.key}</span><span className="text-zinc-500 tabular-nums">{t.count}</span></div>
                    <div className="h-1.5 rounded bg-white/5 mt-1"><div className="h-full rounded bg-orange-500/80" style={{ width: `${Math.max(4, (t.count / analytics.total) * 100)}%` }} /></div>
                  </div>
                ))}
                {Object.entries(analytics.byStatus || {}).map(([k, v]) => <p key={k} className="text-[11px] text-zinc-500 mt-1 capitalize">{k}: <span className="text-zinc-300 font-semibold">{v}</span></p>)}
              </div>
              <div>
                <p className="text-[10px] uppercase font-bold tracking-widest text-zinc-500 mb-2">Most issued by</p>
                {analytics.byStaff.length === 0 ? <p className="text-zinc-600 text-xs italic">-</p> : analytics.byStaff.map(s => (
                  <div key={s.key} className="flex justify-between text-xs py-1 border-b border-white/5"><span className="text-zinc-300 truncate">{nameOf(s.key)}</span><span className="text-zinc-500 tabular-nums">{s.count}</span></div>
                ))}
              </div>
              <div>
                <p className="text-[10px] uppercase font-bold tracking-widest text-zinc-500 mb-2">Repeat offenders (2+)</p>
                {analytics.repeatOffenders.length === 0 ? <p className="text-zinc-600 text-xs italic">None in this window.</p> : analytics.repeatOffenders.map(s => (
                  <div key={s.key} className="flex justify-between text-xs py-1 border-b border-white/5"><span className="text-zinc-300 truncate">{nameOf(s.key)}</span><span className="text-rose-300 tabular-nums font-semibold">{s.count}</span></div>
                ))}
              </div>
            </div>
            <div className="mt-4">
              <p className="text-[10px] uppercase font-bold tracking-widest text-zinc-500 mb-2">Per day</p>
              <div className="flex items-end gap-[2px] h-16">
                {analytics.byDay.map(d => (
                  <div key={d.date} title={`${d.date} - ${d.count}`} className={`flex-1 rounded-t ${d.count ? "bg-orange-500/80" : "bg-white/10"}`} style={{ height: `${Math.max(4, (d.count / Math.max(1, ...analytics.byDay.map(x => x.count))) * 100)}%` }} />
                ))}
              </div>
            </div>
          </>
        )}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {visibleRows.length === 0 ? <p className="text-zinc-500 text-sm italic text-center py-16 border border-dashed border-zinc-800 rounded-xl bg-[#09090b] col-span-full">No infractions found.</p> : visibleRows.map(r => (
          <div key={r._id} className="bg-[#09090b] border border-zinc-800 rounded-xl p-4 hover:border-zinc-700 transition-colors flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-orange-500/10 text-orange-400 border-orange-500/25 uppercase">{r.typeNumber ? `${ordinalShort(r.typeNumber)} ` : ""}{(INFRACTION_TYPE_LABELS[r.type] || r.type)}</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded border bg-zinc-800 text-zinc-300 border-zinc-700">#{r.caseNumber}</span>
                <span className="text-white text-sm font-bold">{nameOf(r.userId, r.staffName)}</span>
              </div>
              <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${INFRACTION_STATUS_STYLE[r.status] || INFRACTION_STATUS_STYLE.active}`}>{r.status}</span>
            </div>
            <p className="text-zinc-400 text-sm mb-3 flex-1">{r.reason}</p>
            {(Array.isArray(r.evidenceUrls) && r.evidenceUrls.length > 0 || r.evidenceRef) && (
              <div className="flex flex-wrap items-center gap-1.5 mb-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Proof:</span>
                {[...new Set([...(r.evidenceUrls || []), ...(r.evidenceRef ? [r.evidenceRef] : [])])].map((u, i) => (
                  <a key={i} href={u} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-white/5 border border-white/10 text-sky-300 hover:bg-white/10 transition-colors"><Paperclip className="w-3 h-3" /> {i + 1}</a>
                ))}
              </div>
            )}
            {r.type === "suspension" && r.endsAt && r.status === "active" && <p className="text-amber-400/90 text-xs mb-2">Suspended until {new Date(r.endsAt).toLocaleString()}</p>}
            <div className="flex flex-wrap items-center justify-between gap-2 mt-auto pt-3 border-t border-zinc-800/50">
              <p className="text-zinc-600 text-[10px]">{new Date(r.timestamp || r.createdAt).toLocaleString()} · by {nameOf(r.issuedById, r.issuerName)}</p>
              <div className="flex gap-1.5">
                {r.status === "active" && <>
                  <button onClick={() => endInfraction(r, "lifted")} title="Lift early (end it now, case still counts)" className={`${BASE_BTN} bg-amber-600/10 hover:bg-amber-600 text-amber-400 hover:text-white border border-amber-600/30 text-[10px] px-2.5 py-1 rounded`}>Lift</button>
                  
                </>}
                <button onClick={() => resyncInfraction(r)} title="Re-render the Discord announcement + log embeds from the current case status (and unrestrict the investigation ticket if needed)" className={`${BASE_BTN} bg-zinc-600/10 hover:bg-zinc-600 text-zinc-300 hover:text-white border border-zinc-600/30 text-[10px] px-2.5 py-1 rounded`}><RefreshCw className="w-3 h-3" /> Resync</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {creating && <InfractionModal onClose={() => setCreating(false)} onCreated={load} />}
    </div>
  );
}

// ─── SHARED MODALS & HELPERS ───
function ShiftEditModal({ shift, onClose, onSaved }) {
  const [startedAt, setStartedAt] = useState(new Date(shift.startedAt).toISOString().slice(0, 16));
  const [endedAt, setEndedAt] = useState(shift.endedAt ? new Date(shift.endedAt).toISOString().slice(0, 16) : "");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const body = { reason };
      if (startedAt) body.startedAt = new Date(startedAt).toISOString();
      if (endedAt) body.endedAt = new Date(endedAt).toISOString();
      const r = await apiFetch(`/api/management/shifts/${shift._id}`, { method: "PATCH", body: JSON.stringify(body) });
      const d = await r.json(); if (d.success) { onSaved(); onClose(); } else notify(d.error, "error");
    } catch (e) { notify(e.message, "error"); }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in" onClick={onClose}>
      <div className="bg-[#18181b] border border-zinc-800 rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5"><h3 className="text-white font-bold text-lg">Edit Shift</h3><button onClick={onClose} className={`${BTN_GHOST} p-1.5 rounded-md`}><X className="w-4 h-4" /></button></div>
        <div className="space-y-4">
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Started at</label><input type="datetime-local" value={startedAt} onChange={e => setStartedAt(e.target.value)} className={INPUT} /></div>
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Ended at</label><input type="datetime-local" value={endedAt} onChange={e => setEndedAt(e.target.value)} className={INPUT} /></div>
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Reason</label><input value={reason} onChange={e => setReason(e.target.value)} placeholder="Optional" className={INPUT} /></div>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className={`${BTN_GHOST} flex-1 py-2.5 rounded-xl text-sm`}>Cancel</button>
          <button onClick={save} disabled={saving} className={`${BTN_PRIMARY} flex-1 py-2.5 rounded-xl text-sm`}><Save className="w-4 h-4" />{saving ? "Saving..." : "Save"}</button>
        </div>
      </div>
    </div>
  );
}

function InfractionModal({ onClose, onCreated }) {
  const [staffList, setStaffList] = useState([]);
  const [rankRoles, setRankRoles] = useState([]);
  const [form, setForm] = useState({ staffId: "", type: "warning", reason: "", durationDays: 3, evidenceUrls: "", blacklisted: "", newRankId: "" });
  const [evidenceFiles, setEvidenceFiles] = useState([]);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch("/api/management/staff").then(r => r.json()).then(d => Array.isArray(d) && setStaffList(d)).catch(() => {});
    apiFetch("/api/management/infraction-ranks").then(r => r.json()).then(d => Array.isArray(d) && setRankRoles(d)).catch(() => {});
  }, []);

  const uploadEvidence = async (fileList) => {
    const files = [...(fileList || [])].filter(Boolean).slice(0, 5 - evidenceFiles.length);
    if (!files.length) return;
    setUploadingEvidence(true);
    try {
      const uploaded = [];
      for (const file of files) {
        if (!/^(image|video)\//.test(file.type || "")) { notify(`"${file.name}" is not an image or video.`, "error"); continue; }
        if (file.size > 25 * 1024 * 1024) { notify(`"${file.name}" is over the 25MB limit.`, "error"); continue; }
        const dataBase64 = await new Promise((resolve, reject) => { const rd = new FileReader(); rd.onload = () => resolve(String(rd.result || "").split(",")[1] || ""); rd.onerror = reject; rd.readAsDataURL(file); });
        const r = await apiFetch("/api/evidence/upload", { method: "POST", body: JSON.stringify({ name: file.name, mime: file.type, dataBase64 }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.url) { notify(d.error || `Upload failed for ${file.name}`, "error"); continue; }
        uploaded.push({ name: d.filename || file.name, url: d.url });
      }
      if (uploaded.length) setEvidenceFiles((prev) => [...prev, ...uploaded].slice(0, 5));
    } catch (e) { notify(e.message, "error"); }
    setUploadingEvidence(false);
  };

  const save = async () => {
    if (form.type === "termination" && !["yes", "no"].includes(form.blacklisted)) return notify("For a termination, choose whether they are also blacklisted (yes or no).", "error");
    if (form.type === "demotion" && !form.newRankId) return notify("Choose the lower rank to demote them to.", "error");
    const proofUrls = [...evidenceFiles.map((f) => f.url), ...form.evidenceUrls.split(/[\s,]+/).filter(Boolean)];
    if (!proofUrls.some((u) => /^https?:\/\//i.test(u || ""))) return notify("Evidence (proof) is required - upload at least one screenshot/clip or paste a proof link.", "error");
    setSaving(true);
    try {
      const body = {
        staffId: form.staffId,
        type: form.type,
        reason: form.reason,
        evidenceUrls: proofUrls.slice(0, 5),
        ...(form.type === "suspension" ? { durationDays: Number(form.durationDays) || 3 } : {}),
        ...(form.type === "termination" ? { blacklisted: form.blacklisted === "yes" } : {}),
        ...(form.type === "demotion" ? { newRankId: form.newRankId } : {}),
      };
      const r = await apiFetch("/api/management/infractions", { method: "POST", body: JSON.stringify(body) });
      const d = await r.json();
      if (d.pendingApproval) { notify("Termination request sent to Management for approval in Discord - no roles have been changed yet."); onCreated(); onClose(); }
      else if (d.success) {
        const del = d.delivered || {};
        const failed = d.deliveryErrors && d.deliveryErrors.length ? ` Discord posting failed (${d.deliveryErrors.join(", ")}).` : "";
        notify(`Case #${d.infraction.caseNumber} created.${del.announcement ? " Announcement posted." : ""}${del.log ? " Log posted." : ""}${del.dm ? " Member DM'd." : ""}${d.ticketChannelId ? " Investigation ticket opened." : ""}${failed}`, failed ? "error" : "success");
        onCreated(); onClose();
      } else notify(d.error || "Failed to create infraction", "error");
    } catch (e) { notify(e.message, "error"); }
    setSaving(false);
  };

  const proofPresent = evidenceFiles.length > 0 || form.evidenceUrls.split(/[\s,]+/).some((u) => /^https?:\/\//i.test(u || ""));

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in" onClick={onClose}>
      <div className="bg-[#18181b] border border-zinc-800 rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5"><h3 className="text-white font-bold text-lg">New Infraction</h3><button onClick={onClose} className={`${BTN_GHOST} p-1.5 rounded-md`}><X className="w-4 h-4" /></button></div>
        <div className="space-y-4">
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Staff member</label><Select value={form.staffId} onChange={(v) => { const s = staffList.find(x => x.discordId === v); setForm({ ...form, staffId: v, staffName: s?.username || "" }); }} className={INPUT}><option value="">Select...</option>{staffList.map(s => <option key={s.discordId} value={s.discordId}>{s.username} ({s.role}){s.premium ? " · Premium" : ""}{s.booster ? " · Booster" : ""}</option>)}</Select></div>
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Type</label><Select value={form.type} onChange={(v) => setForm({ ...form, type: v })} className={INPUT}>{Object.entries(INFRACTION_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
          {form.type === "suspension" && <div><label className="text-zinc-400 text-xs font-bold block mb-2">Suspension length (days, 1-30)</label><input type="number" min="1" max="30" value={form.durationDays} onChange={e => setForm({ ...form, durationDays: e.target.value })} className={INPUT} /></div>}
          {form.type === "demotion" && <div><label className="text-zinc-400 text-xs font-bold block mb-2">New rank (must be below their current rank)</label><Select value={form.newRankId} onChange={(v) => setForm({ ...form, newRankId: v })} className={INPUT}><option value="">Select new rank...</option>{rankRoles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></div>}
          {form.type === "termination" && <div><label className="text-zinc-400 text-xs font-bold block mb-2">Also blacklist them from staff?</label><Select value={form.blacklisted} onChange={(v) => setForm({ ...form, blacklisted: v })} className={INPUT}><option value="">Choose...</option><option value="yes">Yes - blacklist</option><option value="no">No</option></Select><p className="text-zinc-600 text-[11px] mt-1">A blacklist blocks them from rejoining staff. Terminations issued by High Rank need Management approval in Discord before they apply.</p></div>}
          <p className="text-zinc-600 text-[11px] leading-relaxed">Posts to the bot's infraction announcement + log channels and DMs the staff member. Demotions swap their rank roles exactly like <code>/infraction</code> in Discord - voiding a demotion puts their old rank back.</p>
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Reason</label><textarea value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} className={`${INPUT} h-24`} /></div>
          <div>
            <label className="text-zinc-400 text-xs font-bold block mb-2">Evidence (proof) <span className="text-rose-400">*</span></label>
            <label className="flex items-center justify-center gap-2 border border-dashed border-zinc-700 hover:border-rose-500/60 rounded-xl px-3 py-3 text-xs font-bold text-zinc-300 cursor-pointer transition-colors">
              <Upload className="w-4 h-4 text-rose-400" /> {uploadingEvidence ? "Uploading..." : "Upload screenshots / clips"}
              <input type="file" accept="image/*,video/*" multiple className="hidden" disabled={uploadingEvidence} onChange={e => { uploadEvidence(e.target.files); e.target.value = ""; }} />
            </label>
            {evidenceFiles.length > 0 && (
              <div className="mt-2 space-y-1">
                {evidenceFiles.map((f) => (
                  <div key={f.url} className="flex items-center gap-2 bg-white/[0.04] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs">
                    <Paperclip className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                    <a href={f.url} target="_blank" rel="noopener noreferrer" className="text-zinc-200 truncate flex-1 hover:underline">{f.name}</a>
                    <button onClick={() => setEvidenceFiles(evidenceFiles.filter((x) => x.url !== f.url))} className="text-zinc-500 hover:text-rose-300 shrink-0" title="Remove"><X className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </div>
            )}
            <input value={form.evidenceUrls} onChange={e => setForm({ ...form, evidenceUrls: e.target.value })} placeholder="...or paste proof URLs, comma separated" className={`${INPUT} mt-2`} />
            <p className="text-zinc-600 text-[11px] mt-1.5">Required - upload at least one screenshot/clip or paste a proof link. Uploaded proof is posted spoilered in the infraction log (up to 5 files).</p>
          </div>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className={`${BTN_GHOST} flex-1 py-2.5 rounded-xl text-sm`}>Cancel</button>
          <button onClick={save} disabled={saving || uploadingEvidence || !form.staffId || !form.reason || !proofPresent} className={`${BTN_PRIMARY} flex-1 py-2.5 rounded-xl text-sm`}><Save className="w-4 h-4" />{saving ? "Saving..." : "Create"}</button>
        </div>
      </div>
    </div>
  );
}

// ─── PROMOTIONS TAB (bot Promotion system) ───
function PromotionsTab() {
  const [rows, setRows] = useState([]);
  const [nameById, setNameById] = useState({});
  const [creating, setCreating] = useState(false);

  const load = () => {
    apiFetch("/api/management/promotions").then(r => r.json()).then(d => setRows(Array.isArray(d) ? d : [])).catch(e => notify(e.message, "error"));
  };
  useEffect(() => {
    load();
    apiFetch("/api/management/staff").then(r => r.json()).then(d => {
      if (Array.isArray(d)) setNameById(Object.fromEntries(d.map(s => [s.discordId, s.username])));
    }).catch(() => {});
  }, []);
  useAutoRefresh(["promotions", "activity"], load, 30000);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <h2 className="text-white font-bold text-lg flex items-center gap-2"><TrendingUp className="w-5 h-5 text-emerald-400" /> Promotions ({rows.length})</h2>
        <button onClick={() => setCreating(true)} className={`${BTN_PRIMARY} px-4 py-2 rounded-xl text-sm`}><Plus className="w-4 h-4" /> New Promotion</button>
      </div>
      <p className="text-zinc-500 text-xs">Issuing a promotion here swaps the staff member's rank role in Discord, announces it in the promotions channel, DMs them, and stores the same Promotion record the bot's <code className="text-zinc-400">/promote</code> uses. A 7-day cooldown between promotions is enforced (Ownership can override).</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {rows.length === 0 ? <p className="text-zinc-500 text-sm italic text-center py-16 border border-dashed border-zinc-800 rounded-xl bg-[#09090b] col-span-full">No promotions recorded yet.</p> : rows.map(r => (
          <div key={r._id} className="bg-[#09090b] border border-zinc-800 rounded-xl p-4 hover:border-zinc-700 transition-colors flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-white text-sm font-bold">{r.staffName || nameById[r.discordId] || r.discordId}</span>
                <span className="text-zinc-400 text-xs">{r.oldRankName || "-"} <span className="text-emerald-400">→</span> {r.newRankName || r.newRankId}</span>
              </div>
              {r.cooldownOverridden && <span className="text-[10px] px-2 py-0.5 rounded font-bold uppercase border bg-amber-500/10 text-amber-400 border-amber-500/25">Cooldown overridden</span>}
            </div>
            <p className="text-zinc-400 text-sm mb-3 flex-1">{r.reason}</p>
            {r.notes && <p className="text-zinc-500 text-xs mb-3">{r.notes}</p>}
            <div className="flex justify-end mt-2"><button onClick={async () => { const reason = await promptAction({ title: "Void this promotion?", message: "Reverts the rank roles, deletes the announcement and removes the record.", placeholder: "Reason for voiding...", confirmText: "Void", danger: true, required: true }); if (reason === null) return; const rr = await apiFetch(`/api/management/promotions/${r._id}/void`, { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({ reason }) }); if (rr.ok) { notify("Promotion voided.", "success"); load(); } else { const d = await rr.json().catch(()=>({})); notify(d.error || "Void failed", "error"); } }} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30">Void</button></div>
            <p className="text-zinc-600 text-[10px] mt-auto pt-3 border-t border-zinc-800/50">{new Date(r.timestamp).toLocaleString()} · promoted by {r.promotedByName || nameById[r.promotedById] || r.promotedById}</p>
          </div>
        ))}
      </div>
      {creating && <PromotionModal onClose={() => setCreating(false)} onCreated={load} />}
    </div>
  );
}

function PromotionModal({ onClose, onCreated }) {
  const [staffList, setStaffList] = useState([]);
  const [roles, setRoles] = useState([]);
  const [promos, setPromos] = useState([]);
  const [form, setForm] = useState({ discordId: "", oldRankId: "", newRankId: "", reason: "", notes: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch("/api/management/staff").then(r => r.json()).then(d => Array.isArray(d) && setStaffList(d)).catch(() => {});
    apiFetch("/api/management/rank-roles").then(r => r.json()).then(d => Array.isArray(d) && setRoles(d.filter(x => RANK_ROLE_IDS.has(x.id)))).catch(e => notify(e.message, "error"));
    apiFetch("/api/management/promotions").then(r => r.json()).then(d => Array.isArray(d) && setPromos(d)).catch(() => {});
  }, []);
  const lastPromo = form.discordId ? promos.filter(p => p.discordId === form.discordId).sort((a,b) => new Date(b.timestamp)-new Date(a.timestamp))[0] : null;
  const onCooldown = !!lastPromo && (Date.now() - new Date(lastPromo.timestamp).getTime()) < 7*24*60*60*1000;
  const cooldownUntil = onCooldown ? new Date(new Date(lastPromo.timestamp).getTime() + 7*24*60*60*1000) : null;

  const save = async () => {
    setSaving(true);
    try {
      const r = await apiFetch("/api/management/promotions", { method: "POST", body: JSON.stringify(form) });
      const d = await r.json();
      if (d.success) {
        const promoFailed = d.deliveryErrors && d.deliveryErrors.length ? ` Discord posting failed (${d.deliveryErrors.join(", ")}) - check API logs.` : "";
        notify(`Promoted to ${d.promotion.newRankName}.${d.announced ? " Announced in Discord." : ""}${d.dmDelivered ? " Member DM'd." : ""}${promoFailed}`, promoFailed ? "error" : "success");
        onCreated(); onClose();
      } else notify(d.error || "Failed to issue promotion", "error");
    } catch (e) { notify(e.message, "error"); }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in" onClick={onClose}>
      <div className="bg-[#18181b] border border-zinc-800 rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5"><h3 className="text-white font-bold text-lg">New Promotion</h3><button onClick={onClose} className={`${BTN_GHOST} p-1.5 rounded-md`}><X className="w-4 h-4" /></button></div>
        <div className="space-y-4">
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Staff member</label><Select value={form.discordId} onChange={v => setForm({ ...form, discordId: v })} options={[{value:"",label:"Select..."}, ...staffList.map(s => ({value:s.discordId, label:`${s.username} (${s.role})${s.premium ? " · Premium" : ""}${s.booster ? " · Booster" : ""}`}))]} /></div>
          {onCooldown && <p className="text-amber-400 text-xs font-bold">This member was promoted on {new Date(lastPromo.timestamp).toLocaleDateString()} - still on the 7-day cooldown (until {cooldownUntil.toLocaleDateString()}). Only Ownership can override it.</p>}
          <div className="grid grid-cols-2 gap-4">
            <div><label className="text-zinc-400 text-xs font-bold block mb-2">From rank (optional)</label><Select value={form.oldRankId} onChange={v => setForm({ ...form, oldRankId: v })} options={[{value:"",label:"Auto-detect"}, ...roles.map(r => ({value:r.id,label:r.name}))]} /></div>
            <div><label className="text-zinc-400 text-xs font-bold block mb-2">To rank</label><Select value={form.newRankId} onChange={v => setForm({ ...form, newRankId: v })} options={[{value:"",label:"Select..."}, ...roles.filter(r => r.id !== form.oldRankId).map(r => ({value:r.id,label:r.name}))]} /></div>
          </div>
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Reason</label><textarea value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} className={`${INPUT} h-24`} placeholder="Why are they being promoted?" /></div>
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Notes (optional, internal)</label><input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} className={INPUT} /></div>
          <p className="text-zinc-600 text-[11px] leading-relaxed">Swaps their Discord rank role, posts to the promotions channel, and DMs them - same as the bot's <code>/promote</code>. Leave "From rank" on Auto-detect to use their current highest role. The 7-day cooldown applies unless you're Ownership.</p>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className={`${BTN_GHOST} flex-1 py-2.5 rounded-xl text-sm`}>Cancel</button>
          <button onClick={save} disabled={saving || !form.discordId || !form.newRankId || !form.reason.trim()} className={`${BTN_PRIMARY} flex-1 py-2.5 rounded-xl text-sm`}><Save className="w-4 h-4" />{saving ? "Promoting..." : "Promote"}</button>
        </div>
      </div>
    </div>
  );
}

// ─── QUOTAS TAB ───
// ─── LOA TAB ───
// Approve/deny staff Leave of Absence requests from the dashboard. The API
// mirrors the bot exactly: DB status, the Discord request message edits to
// Approved/Denied, the requester gets the LOA role (on approve) and a DM.
function LoaTab() {
  const [loas, setLoas] = useState([]);
  const [names, setNames] = useState({});
  const [loading, setLoading] = useState(true);
  const [loaView, setLoaView] = useState("list");
  const [loaMonth, setLoaMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [busyId, setBusyId] = useState(null);
  const [denyFor, setDenyFor] = useState(null);
  const [denyReason, setDenyReason] = useState("");
  const [forceFor, setForceFor] = useState(null);
  const [forceReason, setForceReason] = useState("");
  const [calExtra, setCalExtra] = useState([]);

  const load = () => {
    setLoading(true);
    Promise.all([
      apiFetch("/api/management/loa").then(r => r.json()),
      apiFetch("/api/management/staff").then(r => r.json()).catch(() => []),
    ]).then(([d, staff]) => {
      setLoas(Array.isArray(d) ? d : []);
      const m = {};
      for (const s of (Array.isArray(staff) ? staff : [])) if (s.discordId) m[s.discordId] = s.username || s.discordId;
      setNames(m);
    }).catch(e => notify(e.message, "error")).finally(() => setLoading(false));
  };
  useEffect(load, []);
  useEffect(() => { const i = setInterval(load, 30000); return () => clearInterval(i); }, []);
  useAutoRefresh(["loa"], load, 0);
  // Calendar accuracy beyond the list's latest-100 window: fetch spans for the visible month.
  useEffect(() => {
    if (loaView !== "calendar") return;
    const from = new Date(loaMonth.getFullYear(), loaMonth.getMonth(), 1).toISOString();
    const to = new Date(loaMonth.getFullYear(), loaMonth.getMonth() + 1, 0).toISOString();
    apiFetch(`/api/management/loa/calendar?from=${from}&to=${to}`).then((r) => r.json()).then((d) => { if (Array.isArray(d)) setCalExtra(d); }).catch(() => {});
  }, [loaView, loaMonth]);
  const calLoas = (() => { const seen = new Set(loas.map((l) => l._id)); const out = [...loas]; for (const l of calExtra) if (!seen.has(l._id)) out.push(l); return out; })();
  const abuseBadge = (l) => (l.loaStats && l.loaStats.count90d >= 2
    ? <span className="ml-2 align-middle text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/25">{l.loaStats.count90d} LOAs · {l.loaStats.days90d}d in 90d</span>
    : null);

  const nameOf = (id) => names[id] || id;
  const fmtD = (d) => d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "-";
  const pending = loas.filter(l => l.status === "pending");
  const active = loas.filter(l => l.status === "approved" && new Date(l.endsAt) > new Date());
  const history = loas.filter(l => l.status !== "pending" && !(l.status === "approved" && new Date(l.endsAt) > new Date()));

  const act = async (id, action) => {
    const loa = loas.find(l => l._id === id);
    if (!loa) return;
    if (action === "approve" && !(await confirmAction({ title: "Approve this LOA?", message: `Approve the ${loa.days}-day LOA for ${nameOf(loa.discordId)}? They'll receive the LOA role and a DM, and the Discord request message will update to Approved (if it was deleted, a fresh copy is posted).`, confirmText: "Approve LOA" }))) return;
    setBusyId(id);
    try {
      const r = await apiFetch(`/api/management/loa/${id}/${action}`, { method: "POST", body: JSON.stringify(action === "deny" ? { denyReason: denyReason.trim() || undefined } : {}) });
      const d = await r.json();
      if (d.success) { setLoas(prev => prev.map(x => x._id === id ? { ...x, status: action === "approve" ? "approved" : "denied" } : x)); notify(action === "approve" ? "LOA approved." : "LOA denied."); if (d.clearedDuplicates > 0) notify(`Also cleared ${d.clearedDuplicates} duplicate pending request${d.clearedDuplicates === 1 ? "" : "s"} for this staff member.`); if (d.requestMessageUpdated === false) notify("Note: the Discord request message could not be updated.", "error"); setDenyFor(null); setDenyReason(""); load(); }
      else { notify(d.error || "Action failed.", "error"); load(); }
    } catch (e) { notify(e.message, "error"); load(); } finally { setBusyId(null); }
  };

  const actForceEnd = async (id) => {
    const loa = loas.find(l => l._id === id);
    if (!loa) return;
    const reason = forceReason.trim();
    if (reason.length < 3) { notify("A reason (at least 3 characters) is required.", "error"); return; }
    if (!(await confirmAction({ title: "Force end this LOA?", message: `End ${nameOf(loa.discordId)}'s LOA now? Their LOA role will be removed, quota tracking resumes, and they will be DMed the reason.`, confirmText: "Force end LOA", danger: true }))) return;
    setBusyId(id);
    try {
      const r = await apiFetch(`/api/management/loa/${id}/force-end`, { method: "POST", body: JSON.stringify({ reason }) });
      const d = await r.json();
      if (d.success) {
        setLoas(prev => prev.map(x => x._id === id ? { ...x, endsAt: new Date().toISOString(), forceEndReason: reason } : x));
        notify("LOA force ended - the staff member has been DMed.");
        if (d.requestMessageUpdated === false) notify("Note: the Discord request message could not be updated.", "error");
        setForceFor(null); setForceReason(""); load();
      } else { notify(d.error || "Force end failed.", "error"); load(); }
    } catch (e) { notify(e.message, "error"); load(); } finally { setBusyId(null); }
  };

  const STATUS_BADGE = {
    approved: "bg-emerald-500/10 text-emerald-300 border-emerald-500/25",
    denied: "bg-rose-500/10 text-rose-300 border-rose-500/25",
    cancelled: "bg-zinc-500/10 text-zinc-400 border-zinc-500/25",
    pending: "bg-amber-500/10 text-amber-300 border-amber-500/25",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-white font-extrabold flex items-center gap-2"><CalendarOff className="w-5 h-5 text-blue-400" /> Leave of Absence</h3>
          <p className="text-zinc-500 text-xs mt-1">Approve or deny LOA requests. Decisions update the Discord request message, assign the LOA role, and DM the staff member - same as the bot&apos;s buttons.</p>
        </div>
        <div className="flex gap-1.5 shrink-0">
          <button onClick={() => setLoaView("list")} className={`px-3 py-2 rounded-xl text-xs font-bold ${loaView === "list" ? "bg-rose-600 text-white" : BTN_GHOST}`}>List</button>
          <button onClick={() => setLoaView("calendar")} className={`px-3 py-2 rounded-xl text-xs font-bold ${loaView === "calendar" ? "bg-rose-600 text-white" : BTN_GHOST}`}>Calendar</button>
        </div>
        <button onClick={load} disabled={loading} className={`${BTN_GHOST} px-3 py-2 rounded-xl text-xs`}><RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Refresh</button>
      </div>

      {loaView === "calendar" && (() => {
        const y = loaMonth.getFullYear(), m = loaMonth.getMonth();
        const first = new Date(y, m, 1);
        const startPad = first.getDay();
        const daysIn = new Date(y, m + 1, 0).getDate();
        const today = new Date(); today.setHours(0, 0, 0, 0);
        const cells = Array.from({ length: startPad }, () => null);
        for (let d = 1; d <= daysIn; d++) {
          const day = new Date(y, m, d);
          const onLoa = calLoas.filter((l) => (l.status === "approved" || l.status === "pending") && new Date(l.startsAt) <= day && new Date(l.endsAt) >= day);
          cells.push({ d: day, onLoa, today: day.getTime() === today.getTime() });
        }
        return (
          <div className="bg-black/40 border border-white/5 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <button onClick={() => setLoaMonth(new Date(y, m - 1, 1))} className={`${BTN_GHOST} px-3 py-1.5 rounded-lg text-xs`}>← Prev</button>
              <h4 className="text-white font-bold text-sm">{loaMonth.toLocaleString(undefined, { month: "long", year: "numeric" })}</h4>
              <button onClick={() => setLoaMonth(new Date(y, m + 1, 1))} className={`${BTN_GHOST} px-3 py-1.5 rounded-lg text-xs`}>Next →</button>
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-center">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="text-[11px] font-bold text-zinc-500 py-1">{d}</div>)}
              {cells.map((day, i) => day ? (
                <div key={i} className={`min-h-[76px] rounded-lg border p-1.5 text-left ${day.today ? "border-rose-500/40 bg-rose-500/5" : "border-white/5 bg-zinc-900/60"}`}>
                  <p className="text-[11px] font-bold text-zinc-400">{day.d.getDate()}</p>
                  {day.onLoa.slice(0, 3).map((l, j) => <p key={`${l._id}-${j}`} className={`truncate rounded px-1 py-0.5 text-[10px] font-bold mt-0.5 ${l.status === "pending" ? "bg-amber-500/15 text-amber-300" : "bg-blue-500/15 text-blue-300"}`} title={`${nameOf(l.discordId)} - ${l.reason || ""}`}>{nameOf(l.discordId)}</p>)}
                  {day.onLoa.length > 3 && <p className="text-[10px] text-zinc-500 mt-0.5">+{day.onLoa.length - 3} more</p>}
                </div>
              ) : <div key={i} />)}
            </div>
            <p className="text-zinc-500 text-[11px] mt-2">Blue = approved LOA · Amber = pending request. Hover a name for the reason.</p>
          </div>
        );
      })()}

      <div>
        <h4 className="text-white font-bold text-sm mb-3">Pending Review ({pending.length})</h4>
        {loading && pending.length === 0 ? <p className="text-zinc-500 text-sm italic py-8 text-center">Loading LOA requests...</p>
          : pending.length === 0 ? <p className="text-zinc-500 text-sm italic py-8 text-center">No LOA requests waiting for review.</p>
          : (
            <div className="space-y-3">
              {pending.map(l => (
                <div key={l._id} className="bg-black/40 border border-white/5 rounded-xl p-4">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="min-w-0">
                      <p className="text-sm"><span className="text-white font-extrabold">{nameOf(l.discordId)}</span>{abuseBadge(l)} <span className="text-zinc-500 font-mono text-xs">{l.discordId}</span></p>
                      <p className="text-xs text-zinc-400 mt-1">{l.days} day{l.days === 1 ? "" : "s"} · {fmtD(l.startsAt)} → {fmtD(l.endsAt)} · requested {fmtD(l.requestedAt)}</p>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button disabled={busyId === l._id} onClick={() => act(l._id, "approve")} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-600/15 text-emerald-300 border border-emerald-600/25 hover:bg-emerald-600/25 transition-all disabled:opacity-50 cursor-pointer">Approve</button>
                      <button disabled={busyId === l._id} onClick={() => { setDenyFor(denyFor === l._id ? null : l._id); setDenyReason(""); }} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-rose-600/15 text-rose-300 border border-rose-600/25 hover:bg-rose-600/25 transition-all disabled:opacity-50 cursor-pointer">Deny</button>
                    </div>
                  </div>
                  <p className="text-sm text-zinc-300 mt-2 whitespace-pre-wrap break-words">{l.reason}</p>
                  {denyFor === l._id && (
                    <div className="flex gap-2 mt-3">
                      <input value={denyReason} onChange={(e) => setDenyReason(e.target.value)} placeholder="Reason for denial (optional - shown to the staff member)" className={INPUT} />
                      <button disabled={busyId === l._id} onClick={() => act(l._id, "deny")} className="text-xs font-bold px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white shrink-0 disabled:opacity-50 cursor-pointer">Confirm deny</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
      </div>

      <div>
        <h4 className="text-white font-bold text-sm mb-3">Active LOAs ({active.length})</h4>
        {active.length === 0 ? <p className="text-zinc-500 text-sm italic py-8 text-center">No staff are on LOA right now.</p> : (
          <div className="space-y-3">
            {active.map(l => (
              <div key={l._id} className="bg-black/40 border border-white/5 rounded-xl p-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <p className="text-sm"><span className="text-white font-extrabold">{nameOf(l.discordId)}</span>{abuseBadge(l)} <span className="text-zinc-500 font-mono text-xs">{l.discordId}</span></p>
                    <p className="text-xs text-zinc-400 mt-1">{l.days} day{l.days === 1 ? "" : "s"} · {fmtD(l.startsAt)} → {fmtD(l.endsAt)}</p>
                  </div>
                  <button disabled={busyId === l._id} onClick={() => { setForceFor(forceFor === l._id ? null : l._id); setForceReason(""); }} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-rose-600/15 text-rose-300 border border-rose-600/25 hover:bg-rose-600/25 transition-all disabled:opacity-50 cursor-pointer shrink-0">Force end...</button>
                </div>
                <p className="text-sm text-zinc-300 mt-2 whitespace-pre-wrap break-words">{l.reason}</p>
                {forceFor === l._id && (
                  <div className="flex gap-2 mt-3">
                    <input value={forceReason} onChange={(e) => setForceReason(e.target.value)} placeholder="Reason for force-ending (required - sent to the staff member)" className={INPUT} />
                    <button disabled={busyId === l._id || forceReason.trim().length < 3} onClick={() => actForceEnd(l._id)} className="text-xs font-bold px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white shrink-0 disabled:opacity-50 cursor-pointer">Confirm force end</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h4 className="text-white font-bold text-sm mb-3">History</h4>
        {history.length === 0 ? <p className="text-zinc-500 text-sm italic py-8 text-center">No reviewed LOA requests yet.</p> : (
          <div className="space-y-2">
            {history.map(l => (
              <div key={l._id} className="bg-black/40 border border-white/5 rounded-xl px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
                <div className="min-w-0">
                  <p className="text-sm truncate"><span className="text-white font-bold">{nameOf(l.discordId)}</span> <span className="text-zinc-500">· {l.days}d · {fmtD(l.startsAt)} → {fmtD(l.endsAt)}</span></p>
                  <p className="text-xs text-zinc-500 truncate mt-0.5">{l.reason}{l.denyReason ? <span className="text-rose-300"> - Denied: {l.denyReason}</span> : null}{l.forceEndReason ? <span className="text-rose-300"> - Force ended: {l.forceEndReason}</span> : null}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-zinc-500 text-xs">by {nameOf(l.reviewerId)} · {fmtD(l.reviewedAt)}</span>
                  <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-1 rounded-md border ${l.forceEndReason ? STATUS_BADGE.denied : (STATUS_BADGE[l.status] || STATUS_BADGE.pending)}`}>{l.forceEndReason ? "force ended" : l.status}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function HeatmapTab() {
  const [data, setData] = useState(null);
  const [cadQ, setCadQ] = useState(null);
  const [days, setDays] = useState(30);
  const reload = () => {
    apiFetch(`/api/management/activity-heatmap?days=${days}`).then((r) => r.json()).then((d) => { if (!d.error) setData(d); }).catch(() => {});
    apiFetch(`/api/management/cad-quota?days=${days}`).then((r) => r.json()).then((d) => { if (!d.error) setCadQ(d); }).catch(() => {});
  };
  useEffect(reload, [days]);
  useAutoRefresh(["activity", "staff-ops"], reload, 30000);
  const max = data ? Math.max(1, ...data.grid.flat()) : 1;
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return (
    <div className="space-y-4">
      <div className="card p-5">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
          <h2 className="text-white font-extrabold">Staff activity heatmap</h2>
          <div className="flex gap-1.5">
            {[7, 30, 90].map((d) => (
              <button key={d} onClick={() => setDays(d)} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${days === d ? "bg-rose-600 border-rose-500 text-white" : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800"}`}>{d}d</button>
            ))}
          </div>
        </div>
        <p className="text-zinc-500 text-xs mb-3">When your team is actually active (shift clock-ins + CAD call activity) by hour of day. Dark red = busiest. Spot the quiet hours nobody covers.{data?.total != null ? ` ${data.total} events in the last ${days} days.` : ""}</p>
        {!data ? <p className="text-zinc-500 text-sm italic">Loading...</p> : (
          <div className="overflow-x-auto">
            <div className="min-w-[640px]">
              <div className="flex gap-[3px] mb-1 pl-10">
                {Array.from({ length: 24 }, (_, h) => <div key={h} className="flex-1 text-center text-[9px] text-zinc-600 font-mono">{h}</div>)}
              </div>
              {DAYS.map((label, di) => (
                <div key={label} className="flex items-center gap-[3px] mb-[3px]">
                  <span className="w-8 shrink-0 text-[10px] font-bold text-zinc-400">{label}</span>
                  {data.grid[di].map((v, h) => (
                    <div key={h} title={`${label} ${String(h).padStart(2, "0")}:00 - ${v} events`} className="flex-1 h-4 rounded-[3px] border border-white/5" style={{ backgroundColor: v ? `rgba(244,63,94,${(0.12 + 0.88 * (v / max)).toFixed(2)})` : "rgba(255,255,255,0.03)" }} />
                  ))}
                </div>
              ))}
              <div className="flex items-center gap-2 mt-2 pl-10 text-[10px] text-zinc-600"><span>Quiet</span><span className="inline-block w-16 h-2.5 rounded" style={{ background: "linear-gradient(90deg, rgba(255,255,255,0.03), rgba(244,63,94,1))" }} /><span>Busiest</span></div>
            </div>
          </div>
        )}
      </div>
      <div className="card p-5">
        <h2 className="text-white font-extrabold mb-1">CAD quota - calls handled (last {days} days)</h2>
        <p className="text-zinc-500 text-xs mb-3">Closed calls per CAD character, auto-counted from the boards. Use alongside shift quota - CAD-active staff don&apos;t need idle-time padding.</p>
        {!cadQ || !cadQ.rows?.length ? <p className="text-zinc-500 text-sm italic">No closed CAD calls in this window yet.</p> : (
          <div className="space-y-1.5">
            {cadQ.rows.slice(0, 25).map((r) => (
              <div key={r.characterId} className="flex items-center gap-3 bg-black/40 border border-white/5 rounded-xl px-3 py-2">
                <span className="text-white text-sm font-bold flex-1 truncate">{r.callsign} · {r.name}</span>
                <span className="text-[10px] uppercase font-bold text-zinc-500">{r.division}</span>
                <span className="text-rose-300 text-sm font-extrabold tabular-nums">{r.callsHandled}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ApplicationsTab() {
  const [licenses, setLicenses] = useState([]);
  const [jobApps, setJobApps] = useState([]);
  const fetchLicenses = () => apiFetch('/api/licenses?status=pending').then((r) => r.json()).then((d) => { if (Array.isArray(d?.applications)) setLicenses(d.applications); }).catch(() => {});
  const decideLicense = async (a, status) => {
    let reason = "";
    if (status === "denied") {
      reason = await promptAction({ title: "Deny license application?", message: "The applicant gets this reason by DM.", placeholder: "Reason for denying...", confirmText: "Deny", danger: true, required: true });
      if (!reason) return;
    }
    const res = await apiFetch(`/api/licenses/${a._id}`, { method: "PATCH", body: JSON.stringify({ status, reason }) });
    const d = await res.json().catch(() => ({}));
    if (d.error) return notify(d.error, "error");
    notify(status === "approved" ? "License approved - applicant DM'd and CAD characters flagged." : "License application denied - applicant DM'd.");
    fetchLicenses();
  };
  const fetchJobs = () => apiFetch('/api/jobs?status=pending').then((r) => r.json()).then((d) => { if (Array.isArray(d?.applications)) setJobApps(d.applications); }).catch(() => {});
  const decideJob = async (a, status) => {
    let reason = "";
    if (status === "denied") {
      reason = await promptAction({ title: "Deny job application?", message: "The applicant gets this reason by DM.", placeholder: "Reason for denying...", confirmText: "Deny", danger: true, required: true });
      if (!reason) return;
    }
    const res = await apiFetch(`/api/jobs/${a._id}`, { method: "PATCH", body: JSON.stringify({ status, reason }) });
    const d = await res.json().catch(() => ({}));
    if (d.error) return notify(d.error, "error");
    notify(status === "approved" ? "Job approved - applicant DM'd, job set on their civilian CAD character(s)." : "Job application denied - applicant DM'd.");
    fetchJobs();
  };
  useEffect(() => { fetchLicenses(); fetchJobs(); }, []);
  useAutoRefresh(["economy"], () => { fetchLicenses(); fetchJobs(); }, 30000);
  const card = (title, count, onRefresh, emptyText, rows, decide) => (
    <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-bold text-white flex items-center gap-2"><Shield className="w-4 h-4 text-rose-400" /> {title} <span className="text-zinc-500 font-normal">({count} pending)</span></h2>
        <button onClick={onRefresh} title="Refresh" className="p-1.5 rounded-lg bg-zinc-800/70 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors"><RefreshCw className="w-3.5 h-3.5" /></button>
      </div>
      <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
        {rows.length === 0 ? (
          <p className="text-zinc-500 text-sm italic py-4 text-center">{emptyText}</p>
        ) : rows.map((a) => (
          <div key={a._id} className="bg-[#09090b] p-4 rounded-xl border border-zinc-800">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="text-white text-sm font-bold capitalize">{a.label}</span>
              <span className="text-zinc-500 text-xs">{a.robloxName || "-"}{a.characterName ? ` · ${a.characterName}` : ""} · {a.createdAt ? new Date(a.createdAt).toLocaleDateString() : ""}</span>
              <span className="text-zinc-600 text-[11px] font-mono">{a.discordId}</span>
            </div>
            {a.reason && <p className="text-zinc-400 text-xs mb-2">{a.reason}</p>}
            <div className="flex gap-2">
              <button onClick={() => decide(a, "approved")} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-xs font-bold"><Check className="w-3.5 h-3.5" /> Approve</button>
              <button onClick={() => decide(a, "denied")} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-500 text-white text-xs font-bold"><X className="w-3.5 h-3.5" /> Deny</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
  return (
    <div className="space-y-5">
      <p className="text-zinc-400 text-sm">Pending civilian license and job applications. Approving DMs the applicant and flags the license/job on their CAD character(s); denying asks for a reason that's sent to them too.</p>
      {card("License Applications", licenses.length, fetchLicenses, "No pending license applications.", licenses.map((a) => ({ ...a, label: `${a.type} license` })), decideLicense)}
      {card("Civilian Job Applications", jobApps.length, fetchJobs, "No pending job applications.", jobApps.map((a) => ({ ...a, label: String(a.job || "").replace(/_/g, " ") })), decideJob)}
    </div>
  );
}

function OnboardingTab() {
  const [data, setData] = useState(null);
  const [q, setQ] = useState("");
  const loadOnboarding = () => {
    apiFetch("/api/management/onboarding").then((r) => r.json()).then((d) => {
      if (d.error) { notify(d.error, "error"); setData({ members: [], counts: {} }); return; }
      setData(d);
    }).catch(() => setData({ members: [], counts: {} }));
  };
  useEffect(loadOnboarding, []);
  useAutoRefresh(["trainings", "activity"], loadOnboarding, 30000);
  if (!data) return <div className="card p-5"><p className="text-zinc-500 text-sm italic">Loading onboarding...</p></div>;
  const STAGES = ["Not verified", "Verified", "Training attended", "Passed training", "First shift done", "Established"];
  const chipCls = ["bg-zinc-500/15 text-zinc-400 border-zinc-500/30", "bg-sky-500/15 text-sky-300 border-sky-500/30", "bg-amber-500/15 text-amber-300 border-amber-500/30", "bg-violet-500/15 text-violet-300 border-violet-500/30", "bg-emerald-500/15 text-emerald-300 border-emerald-500/30", "bg-emerald-500/25 text-emerald-200 border-emerald-500/50"];
  const fmtD = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short" }) : "-");
  const members = (data.members || []).filter((m) => !q.trim() || (m.username || "").toLowerCase().includes(q.trim().toLowerCase()) || String(m.discordId).includes(q.trim()));
  return (
    <div className="space-y-4">
      <div className="card p-5">
        <h2 className="text-white font-extrabold flex items-center gap-2"><UserCheck className="w-5 h-5 text-emerald-300" /> Staff Onboarding</h2>
        <p className="text-zinc-500 text-xs mt-1">Every tracked staff member tracked through the pipeline: Roblox verified → training attended → passed → first shift → established (30 days since first shift, or 14+ shifts). Amber badges mark anyone who has not progressed in 7+ days.</p>
        <div className="flex flex-wrap gap-2 mt-3 items-center">
          {STAGES.map((s, i) => <span key={s} className={`text-[11px] font-bold rounded-full border px-2.5 py-1 ${chipCls[i]}`}>{s}: {data.counts?.[i] || 0}</span>)}
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by name or ID..." className={`${INPUT} !w-56 ml-auto`} />
        </div>
      </div>
      <div className="card p-5">
        {members.length ? members.map((m) => (
          <div key={m.discordId} className="flex flex-wrap items-center gap-3 bg-black/40 border border-white/5 rounded-xl px-4 py-3 mb-2">
            <div className="flex-1 min-w-[160px]">
              <p className="text-zinc-100 font-bold text-sm">{m.username || m.discordId}</p>
              <p className="text-zinc-500 text-[11px]">Verified {fmtD(m.verifiedAt)} · Trained {fmtD(m.attendedAt)} · Passed {fmtD(m.passedAt)} · First shift {fmtD(m.firstShiftAt)} · {m.shiftsCount} shifts</p>
            </div>
            <span className="flex items-center gap-1 shrink-0">{[1, 2, 3, 4, 5].map((n) => <span key={n} className={`w-5 h-1.5 rounded-full ${m.stage >= n ? "bg-rose-400" : "bg-zinc-700"}`} />)}</span>
            <span className={`text-[11px] font-bold rounded-full border px-2.5 py-1 shrink-0 ${chipCls[m.stage]}`}>{STAGES[m.stage]}</span>
            {m.stuckDays !== null && m.stuckDays >= 7 && <span className="text-[11px] font-bold rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/40 px-2.5 py-1 shrink-0">Stuck {m.stuckDays}d</span>}
          </div>
        )) : <p className="text-zinc-600 text-sm italic">No staff members match.</p>}
      </div>
    </div>
  );
}

function FeedbackStars({ avg }) {
  return (
    <span className="flex items-center gap-0.5 shrink-0">
      {[1, 2, 3, 4, 5].map((s) => <Star key={s} className={`w-3.5 h-3.5 ${avg && s <= Math.round(avg) ? "text-amber-300 fill-amber-300" : "text-zinc-600"}`} />)}
    </span>
  );
}

function FeedbackTab() {
  const [staff, setStaff] = useState(null);
  const [flaggedCount, setFlaggedCount] = useState(0);
  const [openId, setOpenId] = useState(null);
  const [detail, setDetail] = useState(null);
  const loadFeedback = () => {
    apiFetch("/api/management/feedback").then((r) => r.json()).then((d) => {
      if (d.error) { setStaff([]); notify(d.error, "error"); return; }
      setStaff(d.staff || []); setFlaggedCount(d.flaggedCount || 0);
    }).catch(() => setStaff([]));
  };
  useEffect(loadFeedback, []);
  useAutoRefresh(["highranks"], loadFeedback, 30000);
  async function toggle(row) {
    if (openId === row.discordId) { setOpenId(null); setDetail(null); return; }
    setOpenId(row.discordId); setDetail(null);
    try {
      const r = await apiFetch(`/api/management/feedback/${row.discordId}`);
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { notify(d.error || "Could not load feedback.", "error"); return; }
      setDetail(d);
    } catch { notify("Could not load feedback.", "error"); }
  }
  if (staff === null) return <div className="card p-5"><p className="text-zinc-500 text-sm italic">Loading feedback...</p></div>;
  return (
    <div className="space-y-4">
      <div className="card p-5">
        <h2 className="text-white font-extrabold flex items-center gap-2"><Star className="w-5 h-5 text-amber-300" /> Staff Feedback</h2>
        <p className="text-zinc-500 text-xs mt-1">Anonymous ratings from the bot&apos;s <span className="font-mono text-zinc-300">/feedback</span> command. Submitters are never shown. Staff flagged in red have 3+ ratings in the last 30 days averaging 2.5 or lower - worth a check-in.</p>
        <div className="flex flex-wrap gap-2 mt-3">
          <span className="text-[11px] font-bold rounded-full bg-white/5 border border-white/10 px-2.5 py-1 text-zinc-200">Staff with feedback: {staff.length}</span>
          <span className="text-[11px] font-bold rounded-full bg-rose-500/15 border border-rose-500/30 px-2.5 py-1 text-rose-300 inline-flex items-center gap-1"><Flag className="w-3 h-3" /> Flagged: {flaggedCount}</span>
        </div>
      </div>
      <div className="card p-5">
        {staff.length ? staff.map((s) => (
          <div key={s.discordId} className="mb-2 last:mb-0">
            <button onClick={() => toggle(s)} className={`w-full text-left flex flex-wrap items-center gap-3 bg-black/40 hover:bg-white/5 border rounded-xl px-4 py-3 transition-all ${s.flagged ? "border-rose-500/40" : "border-white/5"}`}>
              <span className="text-zinc-100 font-bold text-sm flex-1 min-w-[140px]">{s.name}</span>
              {s.flagged && <span className="inline-flex items-center gap-1 text-[11px] font-bold rounded-full bg-rose-500/20 text-rose-200 border border-rose-500/50 px-2.5 py-1"><Flag className="w-3.5 h-3.5" /> Flagged</span>}
              <FeedbackStars avg={s.avg30d} />
              <span className="text-zinc-400 text-xs font-bold shrink-0">{s.avg30d !== null && s.avg30d !== undefined ? Number(s.avg30d).toFixed(1) : "-"} · 30d</span>
              <span className="text-zinc-500 text-xs shrink-0">{s.count30d} in 30d · {s.count} total</span>
            </button>
            {openId === s.discordId && (
              <div className="mt-2 ml-2 mr-1 space-y-2">
                {!detail ? <p className="text-zinc-500 text-sm italic px-2 py-1">Loading feedback...</p>
                  : (detail.recent || []).length ? (detail.recent || []).map((f, i) => (
                    <div key={i} className="flex items-start gap-2.5 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5">
                      <span className={`inline-flex items-center gap-1 text-[11px] font-bold rounded-full px-2 py-0.5 shrink-0 mt-0.5 ${Number(f.rating) <= 2 ? "bg-rose-500/15 text-rose-300" : Number(f.rating) === 3 ? "bg-amber-500/15 text-amber-300" : "bg-emerald-500/15 text-emerald-300"}`}><Star className="w-3 h-3" />{f.rating}/5</span>
                      <div className="min-w-0">
                        <p className="text-sm text-zinc-200">{f.note}</p>
                        <p className="text-zinc-500 text-[11px]">{new Date(f.timestamp).toLocaleString(undefined, { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}</p>
                      </div>
                    </div>
                  )) : <p className="text-zinc-600 text-sm italic px-2 py-1">No written feedback.</p>}
              </div>
            )}
          </div>
        )) : <p className="text-zinc-600 text-sm italic">No staff feedback yet. It collects automatically when members use /feedback in Discord.</p>}
      </div>
    </div>
  );
}

function TrainingsTab() {
  const [trainees, setTrainees] = useState([]);
  const [trainings, setTrainings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [sel, setSel] = useState(null);
  const [detail, setDetail] = useState(null);
  const load = () => {
    setLoading(true);
    Promise.all([
      apiFetch("/api/management/trainings/trainees").then((r) => r.json()).catch(() => ({})),
      apiFetch("/api/management/trainings").then((r) => r.json()).catch(() => ({})),
    ]).then(([a, b]) => {
      if (a.error || b.error) { setDenied(true); return; }
      setTrainees(Array.isArray(a.trainees) ? a.trainees : []);
      setTrainings(Array.isArray(b.trainings) ? b.trainings : []);
    }).finally(() => setLoading(false));
  };
  useEffect(load, []);
  useAutoRefresh(["trainings"], load, 30000);
  const openTrainee = (id) => {
    if (sel === id) { setSel(null); setDetail(null); return; }
    setSel(id); setDetail(null);
    apiFetch(`/api/management/trainings/user/${id}`).then((r) => r.json()).then((d) => { if (!d.error) setDetail(d); }).catch(() => {});
  };
  const fd = (v) => v ? new Date(v).toLocaleDateString() : "-";
  if (denied) return <div className="bg-rose-500/10 border border-rose-500/20 rounded-2xl p-8 text-rose-400 font-bold text-center">Training Team or management access required to view trainings.</div>;
  const trainedCount = trainees.filter((t) => t.trained).length;
  const shiftCount = trainees.filter((t) => t.firstShiftDone).length;
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-white font-extrabold flex items-center gap-2"><GraduationCap className="w-5 h-5 text-rose-400" /> Staff Trainings</h3>
          <p className="text-zinc-500 text-xs mt-1">Mirror of the bot&apos;s /training hosting system. Onboarding = pass training → first shift. Click a trainee for their full history.</p>
        </div>
        <button onClick={load} disabled={loading} className={`${BTN_GHOST} px-3 py-2 rounded-xl text-xs`}><RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Refresh</button>
      </div>
      <div className="grid sm:grid-cols-3 gap-3">
        <div className="bg-black/40 border border-white/5 rounded-xl p-4"><p className="text-zinc-500 text-[11px] font-bold uppercase tracking-widest">Trainees tracked</p><p className="text-white text-2xl font-extrabold mt-1">{trainees.length}</p></div>
        <div className="bg-black/40 border border-white/5 rounded-xl p-4"><p className="text-zinc-500 text-[11px] font-bold uppercase tracking-widest">Training passed</p><p className="text-emerald-300 text-2xl font-extrabold mt-1">{trainedCount}</p></div>
        <div className="bg-black/40 border border-white/5 rounded-xl p-4"><p className="text-zinc-500 text-[11px] font-bold uppercase tracking-widest">First shift done</p><p className="text-blue-300 text-2xl font-extrabold mt-1">{shiftCount}</p></div>
      </div>
      {loading && trainees.length === 0 ? <p className="text-zinc-500 text-sm italic py-8 text-center">Loading trainings...</p> : (
      <>
      <div>
        <h4 className="text-white font-bold text-sm mb-3">Trainees ({trainees.length})</h4>
        {trainees.length === 0 ? <p className="text-zinc-500 text-sm italic py-6 text-center">No members currently hold the Trainee role.</p> : (
          <div className="space-y-2">
            {trainees.map((t) => (
              <div key={t.discordId} className={`rounded-xl border p-3.5 cursor-pointer transition-all ${sel === t.discordId ? "bg-rose-500/5 border-rose-500/30" : "bg-black/40 border-white/5 hover:border-white/15"}`} onClick={() => openTrainee(t.discordId)}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-white font-extrabold text-sm">{t.username || t.robloxName || t.discordId}</span>
                  {t.robloxName && t.username ? <span className="text-zinc-500 text-xs">· {t.robloxName}</span> : null}
                  <span className="text-zinc-600 text-[11px] font-mono">{t.discordId}</span>
                  <span className={`ml-auto text-[10px] font-bold rounded-full border px-2 py-0.5 ${t.trained ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" : "bg-white/5 text-zinc-400 border-white/10"}`}>Training {t.trained ? "Passed" : "Pending"}</span>
                  <span className={`text-[10px] font-bold rounded-full border px-2 py-0.5 ${t.firstShiftDone ? "bg-blue-500/15 text-blue-300 border-blue-500/30" : "bg-white/5 text-zinc-400 border-white/10"}`}>First shift {t.firstShiftDone ? `${fd(t.firstShiftAt)}` : "None yet"}</span>
                </div>
                <p className="text-zinc-500 text-xs mt-1">Trainings attended: {t.trainings} · Passed: {t.passes} · Last training: {fd(t.lastTrainingAt)}</p>
                {sel === t.discordId && (
                  <div className="mt-3 border-t border-white/5 pt-3 space-y-2" onClick={(e) => e.stopPropagation()}>
                    {!detail ? <p className="text-zinc-500 text-xs italic">Loading history...</p> : (
                      <>
                        {(detail.asTrainee || []).length === 0 ? <p className="text-zinc-500 text-xs italic">No training sessions on record.</p> : (detail.asTrainee || []).map((s) => (
                          <div key={s._id} className="text-xs text-zinc-400">
                            <span className="text-zinc-200 font-bold">{fd(s.startAt)}</span> with trainer {s.trainerName || s.trainerId} - <span className={s.result === "pass" ? "text-emerald-300 font-bold" : s.result === "fail" ? "text-red-300 font-bold" : "text-zinc-500"}>{s.result || "no result yet"}</span>
                            {s.scores && Object.keys(s.scores).length > 0 ? <span className="text-zinc-500"> · Driving {s.scores.driving ?? "-"} · SPaG {s.scores.spag ?? "-"} · Modcalls {s.scores.modcallHandling ?? "-"} · Professionalism {s.scores.professionalism ?? "-"}</span> : null}
                            {s.notes ? <span className="block text-zinc-500 italic mt-0.5">"{s.notes}"</span> : null}
                          </div>
                        ))}
                        {(detail.asTrainer || []).length > 0 && <p className="text-zinc-400 text-xs pt-1">Has hosted {detail.asTrainer.length} training(s).</p>}
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      <div>
        <h4 className="text-white font-bold text-sm mb-3">Recent sessions ({trainings.length})</h4>
        {trainings.length === 0 ? <p className="text-zinc-500 text-sm italic py-6 text-center">No training sessions recorded yet.</p> : (
          <div className="space-y-2">
            {trainings.slice(0, 25).map((t) => {
              const passes = t.attendees.filter((a) => a.result === "pass").length;
              const fails = t.attendees.filter((a) => a.result === "fail").length;
              return (
                <div key={t._id} className="bg-black/40 border border-white/5 rounded-xl px-4 py-3 flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-white font-bold">{fd(t.startAt)}</span>
                  <span className="text-zinc-400">Trainer: <span className="text-zinc-200 font-semibold">{t.trainerName || t.trainerId}</span></span>
                  <span className="text-zinc-500 text-xs">{t.attendees.length}/{t.capacity} trainees · <span className="text-emerald-300">{passes} passed</span> · <span className="text-red-300">{fails} failed</span></span>
                  <span className={`ml-auto text-[10px] font-bold uppercase rounded-full border px-2 py-0.5 ${t.status === "completed" ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/25" : t.status === "cancelled" ? "bg-red-500/15 text-red-300 border-red-500/25" : "bg-amber-500/15 text-amber-300 border-amber-500/25"}`}>{t.status}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
      </>
      )}
    </div>
  );
}

function CadAuditTab() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const load = () => {
    setLoading(true);
    apiFetch("/api/management/cad-audit?limit=150").then((r) => r.json()).then((d) => { if (!d.error && Array.isArray(d.entries)) setEntries(d.entries); }).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(load, []);
  useAutoRefresh([], load);
  const metaText = (m) => {
    if (!m || typeof m !== "object") return "";
    return Object.entries(m).filter(([, v]) => v !== null && v !== undefined && v !== "").map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`).join(" · ");
  };
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-white font-extrabold flex items-center gap-2"><History className="w-5 h-5 text-rose-400" /> CAD Audit Log</h3>
          <p className="text-zinc-500 text-xs mt-1">Who did what in CAD - warrant signings, jailings/releases, fine payments, panics, expungements.</p>
        </div>
        <button onClick={load} disabled={loading} className={`${BTN_GHOST} px-3 py-2 rounded-xl text-xs`}><RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Refresh</button>
      </div>
      {loading && entries.length === 0 ? <p className="text-zinc-500 text-sm italic py-8 text-center">Loading audit log...</p>
        : entries.length === 0 ? <p className="text-zinc-500 text-sm italic py-8 text-center">No CAD audit entries yet.</p> : (
          <div className="space-y-1.5">
            {entries.map((e) => (
              <div key={e._id} className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-black/40 border border-white/5 rounded-lg px-3.5 py-2 text-xs">
                <span className="text-zinc-500 tabular-nums">{e.timestamp ? new Date(e.timestamp).toLocaleString() : "-"}</span>
                <span className="font-mono font-bold text-rose-300">{e.action}</span>
                <span className="text-zinc-500 font-mono">{String(e.actorId || "").slice(-6)}</span>
                <span className="text-zinc-400 break-words">{metaText(e.meta)}</span>
              </div>
            ))}
          </div>
        )}
    </div>
  );
}

function CallsTab() {
  const [data, setData] = useState(null);
  const [days, setDays] = useState(90);
  const reload = () => {
    apiFetch(`/api/management/call-heatmap?days=${days}`).then((r) => r.json()).then((d) => { if (!d.error) setData(d); }).catch(() => {});
  };
  useEffect(() => { setData(null); reload(); }, [days]);
  useAutoRefresh(["cad:le", "cad:fd", "cad:dot", "cad:civ"], reload, 30000);
  if (!data) return <div className="text-zinc-500 text-sm italic p-6">Loading call analytics...</div>;
  const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const max = Math.max(1, ...data.matrix.flat());
  const placeMax = Math.max(1, ...(data.places || []).map((p) => p.count));
  const typeMax = Math.max(1, ...(data.types || []).map((t) => t.count));
  const RangeBtn = ({ d, label }) => (
    <button onClick={() => setDays(d)} className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all active:scale-[0.95] ${days === d ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 hover:bg-white/10 text-zinc-300 border-white/10"}`}>{label}</button>
  );
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-white font-extrabold text-lg">CAD Call Analytics</h2>
          <p className="text-zinc-500 text-xs mt-1">{data.total} calls in the last {data.days} days - when and where calls happen, so staffing matches demand.</p>
        </div>
        <div className="flex gap-1.5">
          <RangeBtn d={30} label="30d" /><RangeBtn d={90} label="90d" /><RangeBtn d={180} label="180d" /><RangeBtn d={365} label="1y" />
        </div>
      </div>
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-4 overflow-x-auto">
        <p className="text-zinc-400 text-xs font-bold mb-3">Calls by day × hour (darker = busier)</p>
        <div className="min-w-[720px]">
          <div className="grid gap-[3px]" style={{ gridTemplateColumns: "42px repeat(24, 1fr)" }}>
            <div />
            {Array.from({ length: 24 }, (_, h) => <div key={h} className="text-center text-[10px] text-zinc-600 tabular-nums">{h % 3 === 0 ? h : ""}</div>)}
            {DOW.map((dow, d) => (
              <>
                <div key={`l${d}`} className="text-[11px] font-bold text-zinc-400 flex items-center">{dow}</div>
                {data.matrix[d].map((n, h) => (
                  <div key={`${d}-${h}`} title={`${dow} ${String(h).padStart(2, "0")}:00 - ${n} call${n === 1 ? "" : "s"}`} className="h-6 rounded-[4px] border border-white/5" style={{ backgroundColor: n ? `rgba(225,29,72,${0.12 + 0.85 * (n / max)})` : "rgba(255,255,255,0.03)" }} />
                ))}
              </>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          {Object.entries(data.divisions || {}).map(([div, n]) => (
            <span key={div} className="text-[11px] font-bold rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-zinc-300 uppercase">{div}: {n}</span>
          ))}
        </div>
      </div>
      <div className="grid lg:grid-cols-2 gap-5">
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-4">
          <p className="text-zinc-300 font-bold text-sm mb-3">Busiest locations</p>
          {data.places?.length ? data.places.map((p) => (
            <div key={p.location} className="mb-2.5">
              <div className="flex justify-between text-xs mb-1"><span className="text-zinc-200 font-semibold truncate mr-2">{p.location}</span><span className="text-zinc-500 tabular-nums">{p.count}</span></div>
              <div className="h-1.5 rounded-full bg-white/5 overflow-hidden"><div className="h-full rounded-full bg-rose-500" style={{ width: `${Math.round((p.count / placeMax) * 100)}%` }} /></div>
            </div>
          )) : <p className="text-zinc-600 text-sm italic">No calls yet.</p>}
        </div>
        <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-4">
          <p className="text-zinc-300 font-bold text-sm mb-3">Most common call types</p>
          {data.types?.length ? data.types.map((t) => (
            <div key={t.type} className="mb-2.5">
              <div className="flex justify-between text-xs mb-1"><span className="text-zinc-200 font-semibold truncate mr-2">{t.type}</span><span className="text-zinc-500 tabular-nums">{t.count}</span></div>
              <div className="h-1.5 rounded-full bg-white/5 overflow-hidden"><div className="h-full rounded-full bg-rose-500" style={{ width: `${Math.round((t.count / typeMax) * 100)}%` }} /></div>
            </div>
          )) : <p className="text-zinc-600 text-sm italic">No calls yet.</p>}
        </div>
      </div>
    </div>
  );
}

function FunnelTab() {
  const [f, setF] = useState(null);
  const loadFunnel = () => { apiFetch("/api/management/funnel").then((r) => r.json()).then((d) => { if (!d.error) setF(d); }).catch(() => {}); };
  useEffect(loadFunnel, []);
  useAutoRefresh(["highranks"], loadFunnel, 30000);
  const humanize = (k) => String(k).replace(/_/g, " ".replace(" ", " ")).replace(/\b\w/g, (c) => c.toUpperCase());
  const fmtH = (h) => (h == null ? "-" : h < 1 ? `${Math.round(h * 60)}m` : h < 48 ? `${h.toFixed(1)}h` : `${(h / 24).toFixed(1)}d`);
  const table = (title, rows, labelOf) => (
    <div className="card p-5 space-y-3">
      <h2 className="text-white font-extrabold">{title}</h2>
      {!rows || rows.length === 0 ? <p className="text-zinc-500 text-sm italic">No applications yet in this funnel.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[620px]">
            <thead><tr className="text-zinc-500 text-[11px] uppercase tracking-wide border-b border-white/5">
              <th className="py-2 pr-3">Type</th><th className="py-2 pr-3">Total</th><th className="py-2 pr-3">Approved</th><th className="py-2 pr-3">Denied</th><th className="py-2 pr-3">Pending</th><th className="py-2 pr-3">Approval rate</th><th className="py-2">Median decision time</th>
            </tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="border-b border-white/5">
                  <td className="py-2 pr-3 text-zinc-100 font-bold">{labelOf ? labelOf(r.key) : humanize(r.key)}</td>
                  <td className="py-2 pr-3 text-zinc-300">{r.total}</td><td className="py-2 pr-3 text-emerald-300">{r.approved}</td><td className="py-2 pr-3 text-red-300">{r.denied}</td><td className="py-2 pr-3 text-amber-300">{r.pending}</td>
                  <td className="py-2 pr-3"><span className="inline-flex items-center gap-2"><span className="w-20 h-1.5 rounded-full bg-zinc-800 overflow-hidden inline-block"><span className="block h-full bg-rose-500" style={{ width: `${r.approvalRate || 0}%` }} /></span><span className="text-zinc-300 tabular-nums">{r.approvalRate || 0}%</span></span></td>
                  <td className="py-2 text-zinc-300 tabular-nums">{fmtH(r.medianDecisionHours)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
  if (!f) return <p className="text-zinc-500 text-sm italic">Loading funnel...</p>;
  return (
    <div className="space-y-4">
      {table("License applications", f.licenses, null)}
      {table("Job applications", f.jobs, (k) => humanize(k))}
      <p className="text-zinc-600 text-xs">Approval rate excludes pending applications. Median decision time is across decided applications only.</p>
    </div>
  );
}

function TimelineTab() {
  const [id, setId] = useState("");
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  async function search() {
    if (!/^\d{17,20}$/.test(id.trim())) return notify("Enter a valid Discord user ID.", "error");
    setBusy(true);
    try {
      const r = await apiFetch(`/api/management/timeline/${id.trim()}`);
      const d = await r.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      setRes(d);
    } catch (e) { notify(e.message || "Search failed.", "error"); }
    finally { setBusy(false); }
  }
  return (
    <div className="space-y-4">
      <div className="card p-5">
        <h2 className="text-white font-extrabold mb-1">Member timeline</h2>
        <p className="text-zinc-500 text-xs mb-3">Everything touching one Discord user across the whole panel - moderation cases, ER:LC punishments they issued, appeals, tickets, LOA, partnerships, suggestions, reports and licenses. Indispensable for ban appeals and staff disputes.</p>
        <div className="flex flex-wrap gap-2 max-w-xl">
          <input value={id} onChange={(e) => setId(e.target.value.replace(/[^\d]/g, "").slice(0, 20))} onKeyDown={(e) => { if (e.key === "Enter") search(); }} placeholder="Discord user ID" inputMode="numeric" className={`${INPUT} flex-1`} />
          <button disabled={busy} onClick={search} className={BTN_PRIMARY + " px-4 py-2.5 rounded-xl text-sm"}>{busy ? "Searching..." : "Search"}</button>
        </div>
      </div>
      {res && (
        <div className="card p-5">
          <h3 className="text-white font-extrabold mb-3">{res.entries.length} event(s) for <span className="font-mono text-rose-300">{res.discordId}</span></h3>
          {res.entries.length === 0 ? <p className="text-zinc-500 text-sm italic">Nothing on file for this user.</p> : (
            <div className="space-y-2">
              {res.entries.map((e, i) => (
                <div key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5">
                  <span className="text-zinc-500 text-[11px] font-mono shrink-0">{e.at ? new Date(e.at).toLocaleString() : "-"}</span>
                  <span className="text-[10px] font-bold uppercase rounded-full bg-rose-500/10 text-rose-300 border border-rose-500/25 px-1.5 py-0.5">{e.type}</span>
                  <span className="text-white text-sm font-bold">{e.label}</span>
                  {e.detail && <span className="text-zinc-400 text-xs">{String(e.detail).slice(0, 160)}</span>}
                  {e.status && <span className="ml-auto text-[11px] text-zinc-500 capitalize">{e.status}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function QuotasTab() {
  const [period, setPeriod] = useState("weekly");
  const [data, setData] = useState(null);

  const load = () => { apiFetch(`/api/management/quotas?period=${period}`).then(r => r.json()).then(setData).catch(e => notify(e.message, "error")); };
  useEffect(load, [period]);
  useAutoRefresh(["activity", "loa"], load, 30000);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <h2 className="text-white font-bold text-lg flex items-center gap-2"><Target className="w-5 h-5 text-emerald-400" /> Quotas</h2>
        <div className="flex gap-1 bg-[#09090b] p-1 rounded-xl border border-zinc-800">{[ "daily", "weekly", "monthly" ].map(p => (<button key={p} onClick={() => setPeriod(p)} className={`text-xs px-4 py-1.5 rounded-lg font-bold uppercase tracking-wider transition-all ${period === p ? "bg-rose-600 text-white shadow-md" : "text-zinc-400 hover:text-white hover:bg-zinc-800"}`}>{p}</button>))}</div>
      </div>
      <p className="text-zinc-500 text-xs">Same quota target for all staff - it cannot be edited per member here. The single quota is set in Administration &rarr; Quotas.</p>
      {Array.isArray(data?.quotas) && data.quotas.some(q => q.atRisk) && (
        <div className="border border-rose-500/40 bg-rose-500/5 rounded-xl p-4">
          <h3 className="text-rose-300 font-bold text-sm flex items-center gap-2"><TriangleAlert className="w-4 h-4" /> At quota risk this {period} ({data.quotas.filter(q => q.atRisk).length})</h3>
          <p className="text-zinc-400 text-xs mt-1">Behind the pace needed to hit target by the end of the {period}. Consider a nudge before it turns into an auto-infraction.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-3">
            {data.quotas.filter(q => q.atRisk).map(q => (
              <div key={q.discordId} className="bg-[#09090b] border border-zinc-800 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-white text-sm font-bold truncate">{q.username || q.discordId}</p>
                  <p className="text-zinc-500 text-xs">{q.completedMinutes}m / {q.targetMinutes}m · last shift {q.lastShiftAt ? new Date(q.lastShiftAt).toLocaleDateString() : "never this period"}</p>
                </div>
                <span className="text-rose-400 font-bold text-sm shrink-0">{q.percent}%</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {!data || !Array.isArray(data.quotas) ? <p className="text-zinc-500 text-sm text-center py-10">Loading...</p> : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.quotas.length === 0 && <p className="text-zinc-500 text-sm italic text-center py-16 border border-dashed border-zinc-800 rounded-xl bg-[#09090b] col-span-full">No completed shifts this period.</p>}
          {data.quotas.map(q => (
            <div key={q.discordId} className="bg-[#09090b] border border-zinc-800 rounded-xl p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="min-w-0"><p className="text-white text-sm font-bold truncate">{q.username || q.discordId}</p>{q.username && <p className="text-zinc-600 text-[10px] font-mono truncate">{q.discordId}</p>}</div>
                <span className="text-xs text-zinc-400 shrink-0">Target: {q.targetMinutes}m</span>
              </div>
              <div className="w-full bg-[#18181b] rounded-full h-2.5 mb-2 overflow-hidden border border-zinc-800"><div className={`h-full rounded-full transition-all duration-500 ${q.percent >= 100 ? "bg-emerald-500" : q.percent >= 50 ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: `${q.percent}%` }} /></div>
              <p className="text-zinc-500 text-xs">{q.completedMinutes}m / {q.targetMinutes}m · <span className={q.percent >= 100 ? "text-emerald-400 font-bold" : "text-zinc-400"}>{q.percent}%</span> · {q.shifts} shifts</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── AUDIT TAB ───
function AuditTab() {
  const [logs, setLogs] = useState([]);
  const loadAudit = () => { apiFetch("/api/management/audit?limit=200").then(r => r.json()).then(d => setLogs(Array.isArray(d) ? d : [])).catch(e => notify(e.message, "error")); };
  useEffect(loadAudit, []);
  useAutoRefresh(["audit"], loadAudit, 30000);
  return (
    <div>
      <h2 className="text-white font-bold text-lg flex items-center gap-2 mb-6"><FileText className="w-5 h-5 text-purple-400" /> Audit Log ({logs.length})</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {logs.map(l => (
          <div key={l._id} className="bg-[#09090b] border border-zinc-800 rounded-lg p-3 text-xs hover:border-zinc-700 transition-colors">
            <div className="flex items-center justify-between mb-1"><span className="text-purple-400 font-mono font-bold">{l.action}</span><span className="text-zinc-600">{new Date(l.timestamp).toLocaleString()}</span></div>
            <p className="text-zinc-400"><span className="text-white font-semibold">{l.actorId}</span><span className="text-zinc-600 mx-1">→</span>{l.targetType}:{l.targetId}</p>
          </div>
        ))}
        {logs.length === 0 && <p className="text-zinc-500 text-sm italic text-center py-10 col-span-full">No actions logged.</p>}
      </div>
    </div>
  );
}

// ─── SESSIONS TAB ───
// Live ER:LC status + Start/Boost/Shutdown (same endpoints as the
// Administration page), bot session-vote/panel state, shift-based session
// analytics, and best session times computed from staff timezones
// (each staff member sets theirs in Personal Settings).
// Never let one tab's bad data white-screen the whole page: show the error
// inline with a retry instead (keyed by tab, so switching away resets it).
class TabErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { console.error("[Management tab error]", error); }
  render() {
    if (this.state.error) {
      return (
        <div className="bg-[#09090b] border border-rose-500/25 rounded-2xl p-6 text-center">
          <p className="text-rose-300 font-bold mb-1">This section hit an error</p>
          <p className="text-zinc-500 text-sm mb-4 break-words">{String(this.state.error?.message || this.state.error)}</p>
          <button onClick={() => this.setState({ error: null })} className={`${BTN_PRIMARY} px-4 py-2 rounded-xl text-sm`}>Retry</button>
        </div>
      );
    }
    return this.props.children;
  }
}

function SessionsTab() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);

  const [voteOpen, setVoteOpen] = useState(false);
  const [voteBusy, setVoteBusy] = useState(false);
  const [voteForm, setVoteForm] = useState({ requiredVotes: "", title: "", body: "", notificationRoleId: "" });

  const submitVote = async () => {
    const requiredVotes = Math.round(Number(voteForm.requiredVotes));
    if (!Number.isInteger(requiredVotes) || requiredVotes < 1 || requiredVotes > 500) return notify("Enter how many votes are required (1-500).", "error");
    setVoteBusy(true);
    try {
      const r = await apiFetch("/api/management/session-vote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requiredVotes }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return notify(d.error || "Could not post the session vote.", "error");
      notify(`Session vote posted - ${requiredVotes} votes required to start.`);
      setVoteOpen(false);
      setVoteForm({ requiredVotes: "", title: "", body: "", notificationRoleId: "" });
      load();
    } catch (e) { notify(e.message, "error"); } finally { setVoteBusy(false); }
  };

  const closeVote = async (sessionId) => {
    if (!(await confirmAction({ title: "Close this session vote?", message: "The vote message is deleted from Discord and the vote ends without starting the session.", confirmText: "Close vote", danger: true }))) return;
    setBusy("vote-close");
    try {
      const r = await apiFetch(`/api/management/session-vote/${sessionId}/close`, { method: "POST" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return notify(d.error || "Could not close the vote.", "error");
      notify("Session vote closed.");
      load();
    } catch (e) { notify(e.message, "error"); } finally { setBusy(""); }
  };

  const load = () => { setLoading(true); apiFetch("/api/management/session-insights").then(r => r.json()).then(d => { if (d.error) notify(d.error, "error"); else setData(d); }).catch(e => notify(e.message, "error")).finally(() => setLoading(false)); };
  useEffect(() => { load(); }, []);
  useAutoRefresh(["staff-ops", "activity"], load, 30000);

  const action = async (name) => {
    if (name === "shutdown" && !(await confirmAction({ title: "Shut down the session?", message: "This sends :shutdown to the ER:LC server. Active shifts auto-end after 15 minutes.", confirmText: "Shut down", danger: true }))) return;
    setBusy(name);
    try {
      const r = await apiFetch(`/api/admin/session/${name}`, { method: "POST" });
      const d = await r.json().catch(() => ({}));
      if (d.success || r.ok) { notify(`Session ${name} executed!`); setTimeout(load, 1500); }
      else notify(d.error || "Request failed", "error");
    } catch (e) { notify(e.message || "Failed to execute session command", "error"); }
    setBusy("");
  };

  if (loading && !data) return <p className="text-zinc-500 text-sm italic text-center py-10">Loading session data...</p>;
  if (!data) return <p className="text-zinc-500 text-sm italic text-center py-10">No session data available.</p>;

  const { erlc, panel, botPanel, activeVote, recentBotVotes, shiftActivity, timezone } = data;
  const best = timezone?.bestWindow;
  // Defensive: a shape mismatch from the API must degrade to empty lists,
  // never throw during render.
  const hourlyCounts = Array.isArray(timezone?.hourlyCounts) ? timezone.hourlyCounts : [];
  const byTimezone = Array.isArray(timezone?.byTimezone) ? timezone.byTimezone : [];
  const staffRows = Array.isArray(timezone?.staff) ? timezone.staff : [];
  const byDay = Array.isArray(shiftActivity?.byDay) ? shiftActivity.byDay : [];
  const voterCount = Array.isArray(activeVote?.voters) ? activeVote.voters.length : 0;
  const staffCount = typeof timezone?.staffCount === "number" ? timezone.staffCount : staffRows.filter((s) => s?.kind !== "member").length;
  const memberCount = typeof timezone?.memberCount === "number" ? timezone.memberCount : staffRows.filter((s) => s?.kind === "member").length;
  const maxHourly = Math.max(1, ...hourlyCounts, 0);
  const inBestWindow = (h) => best && [best.startUtcHour, (best.startUtcHour + 1) % 24, (best.startUtcHour + 2) % 24].includes(h);
  const fmtHourLocal = (utcHour) => {
    const now = new Date();
    const ref = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), utcHour));
    try { return new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(ref); } catch { return `${String(utcHour).padStart(2, "0")}:00`; }
  };
  const maxDayMinutes = Math.max(1, ...byDay.map(d => d?.minutes || 0), 0);
  const withinWindow = (s) => s.localHour === null || s.localHour === undefined ? false : (s.activeEnd > s.activeStart ? (s.localHour >= s.activeStart && s.localHour < s.activeEnd) : (s.localHour >= s.activeStart || s.localHour < s.activeEnd));

  const controlBtn = "flex-1 inline-flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";

  return (
    <div className="space-y-5">
      {/* Live status + controls */}
      <div className="bg-[#09090b] border border-zinc-800 rounded-2xl p-5">
        <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
          <h3 className="text-white font-bold flex items-center gap-2"><Server className="w-5 h-5 text-rose-400" /> ER:LC Session</h3>
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-widest border flex items-center gap-1.5 ${erlc?.isOnline ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border-rose-500/20"}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${erlc?.isOnline ? "bg-emerald-400 animate-pulse" : "bg-rose-400"}`} />
              {erlc?.isOnline ? "Online" : "Offline"}
            </span>
            <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-widest border bg-white/5 text-zinc-300 border-white/10" title="Dashboard panel override">Dash: {panel?.statusOverride || "auto"}</span>
            <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-widest border bg-white/5 text-zinc-300 border-white/10" title="Bot /session panel override">Bot: {botPanel ? (botPanel.statusOverride || "auto") : "no DB record"}</span>
            <button onClick={load} className="bg-white/5 hover:bg-white/10 border border-white/10 text-white p-1.5 rounded-lg transition-all active:scale-95" title="Refresh"><RefreshCw className="w-4 h-4" /></button>
          </div>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm mb-5">
          <span className="text-zinc-400">Players <span className="text-white font-bold">{erlc?.players ?? "-"}/{erlc?.maxPlayers ?? "-"}</span></span>
          <span className="text-zinc-400">Queue <span className="text-white font-bold">{erlc?.queue ?? "-"}</span></span>
          <span className="text-zinc-400">Staff in-game <span className="text-white font-bold">{erlc?.staff ?? "-"}</span></span>
          <span className="text-zinc-400">Join code <span className="text-white font-mono font-bold">{erlc?.joinCode ?? "-"}</span></span>
          <span className="text-zinc-400">On duty now <span className="text-white font-bold">{shiftActivity?.onDutyNow ?? 0}</span></span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => action("start")} disabled={!!busy} className={`${controlBtn} bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-900/30`}><Play className="w-4 h-4" /> {busy === "start" ? "Starting..." : "Start Session"}</button>
          <button onClick={() => action("boost")} disabled={!!busy} className={`${controlBtn} bg-amber-600 hover:bg-amber-500 text-white shadow-lg shadow-amber-900/30`}><Zap className="w-4 h-4" /> {busy === "boost" ? "Boosting..." : "Boost"}</button>
          <button onClick={() => action("shutdown")} disabled={!!busy} className={`${controlBtn} bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/40`}><Power className="w-4 h-4" /> {busy === "shutdown" ? "Shutting down..." : "Shutdown"}</button>
          <button onClick={() => setVoteOpen(true)} disabled={!!busy || !!activeVote} title={activeVote ? "A session vote is already active" : "Post a session vote in the sessions channel"} className={`${controlBtn} bg-sky-600 hover:bg-sky-500 text-white shadow-lg shadow-sky-900/30`}><Vote className="w-4 h-4" /> Session Vote</button>
        </div>
        {activeVote && (
          <div className="mt-4 bg-zinc-900 border border-zinc-800 rounded-xl p-4 text-sm">
            <div className="flex items-center justify-between gap-2 mb-1">
              <p className="text-zinc-300 font-bold">Active session vote</p>
              {activeVote.sessionId && <button onClick={() => closeVote(activeVote.sessionId)} disabled={busy === "vote-close"} className="rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-[11px] font-bold text-red-300 hover:bg-red-500/20 disabled:opacity-50 cursor-pointer">{busy === "vote-close" ? "Closing..." : "Close vote"}</button>}
            </div>
            {activeVote.title && <p className="text-zinc-400 text-xs mb-1">{String(activeVote.title).replace(/^#+\s*/, "")}</p>}
            <p className="text-zinc-500 text-xs mb-2">{voterCount} / {activeVote.requiredVotes || "?"} votes</p>
            <div className="h-2 bg-zinc-800 rounded-full overflow-hidden"><div className="h-full bg-rose-500 rounded-full transition-all" style={{ width: `${activeVote.requiredVotes ? Math.min(100, (voterCount / activeVote.requiredVotes) * 100) : 0}%` }} /></div>
          </div>
        )}
      </div>

      {voteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70" onClick={() => !voteBusy && setVoteOpen(false)}>
          <div className="w-full max-w-lg rounded-2xl border border-zinc-700 bg-zinc-900 p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-white font-bold flex items-center gap-2 mb-1"><Vote className="w-5 h-5 text-sky-400" /> New session vote</h3>
            <p className="text-zinc-500 text-xs mb-4">Posts the preset session vote embed (same as <span className="text-zinc-300 font-bold">/session vote</span>) in the sessions channel, pinging the preset session notification role. When the required votes are reached, the bot announces the session startup and DMs every voter. Only the required vote count can be configured - everything else is preset in the bot.</p>
            <div className="space-y-3">
              <label className="block text-xs font-bold text-zinc-300">Votes required *
                <input type="number" min="1" max="500" value={voteForm.requiredVotes} onChange={(e) => setVoteForm({ ...voteForm, requiredVotes: e.target.value })} placeholder="e.g. 15" className="mt-1 w-full rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-2 text-sm text-white outline-none focus:border-sky-500" />
              </label>
            </div>
            <div className="flex gap-2 mt-5">
              <button onClick={() => setVoteOpen(false)} disabled={voteBusy} className="flex-1 rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm font-bold text-zinc-200 hover:bg-zinc-700 disabled:opacity-50 cursor-pointer">Cancel</button>
              <button onClick={submitVote} disabled={voteBusy} className="flex-1 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer">{voteBusy ? "Posting..." : "Post session vote"}</button>
            </div>
          </div>
        </div>
      )}

      {/* Best session times (from staff timezones) */}
      <div className="bg-[#09090b] border border-zinc-800 rounded-2xl p-5">
        <h3 className="text-white font-bold flex items-center gap-2 mb-1"><Globe className="w-5 h-5 text-rose-400" /> Best session times</h3>
        <p className="text-zinc-500 text-xs mb-4">Based on the timezones + active hours {timezone?.total || 0} people set ({staffCount} staff{memberCount > 0 ? ` + ${memberCount} members` : ""}). Bars = people available per UTC hour.</p>
        {(timezone?.total || 0) === 0 ? (
          <p className="text-zinc-500 text-sm italic py-4">Nobody has set a timezone yet - staff can do it via the gear icon in the sidebar → Personal Settings, members via the Play page. Suggestions appear here once a few have.</p>
        ) : (
          <>
            {best && (
              <div className="bg-rose-500/10 border border-rose-500/25 rounded-xl px-4 py-3 mb-4 text-sm">
                <span className="text-rose-300 font-bold">Best 3-hour window: {String(best.startUtcHour).padStart(2, "0")}:00-{String(best.endUtcHour).padStart(2, "0")}:00 UTC</span>
                <span className="text-zinc-400"> ({fmtHourLocal(best.startUtcHour)}-{fmtHourLocal(best.endUtcHour)} your time) - averaging {best.avgCount} people available{best.maxCount ? `, peak ${best.maxCount}` : ""}.</span>
              </div>
            )}
            <div className="flex items-end gap-[2px] h-24 mb-1">
              {hourlyCounts.map((c, h) => (
                <div key={h} title={`${String(h).padStart(2, "0")}:00 UTC - ${c} people available`} className={`flex-1 rounded-t-md transition-all ${inBestWindow(h) ? "bg-rose-500" : "bg-zinc-700 hover:bg-zinc-600"}`} style={{ height: `${Math.max(6, (c / maxHourly) * 100)}%` }} />
              ))}
            </div>
            <div className="flex justify-between text-[10px] text-zinc-600 font-mono mb-4"><span>00 UTC</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
            <div className="flex flex-wrap gap-1.5 mb-4">
              {byTimezone.map(tz => (
                <span key={String(tz?.timezone ?? "")} className="text-[11px] font-bold bg-white/5 border border-white/10 text-zinc-300 rounded-lg px-2 py-1">{String(tz?.timezone ?? "").replace(/_/g, " ")} · {tz?.count}</span>
              ))}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {staffRows.map(s => (
                <div key={s.discordId} className="flex items-center justify-between gap-2 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="text-zinc-100 font-bold truncate">{s.preferredName || s.username}{s.preferredName && <span className="text-zinc-500 font-semibold"> · @{s.username}</span>}{s.kind === "member" && <span className="ml-2 text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/25 align-middle">Member</span>}</p>
                    <p className="text-zinc-500">{String(s.timezone ?? "").replace(/_/g, " ")} · active {String(s.activeStart).padStart(2, "0")}:00-{String(s.activeEnd).padStart(2, "0")}:00</p>
                  </div>
                  <span className={`shrink-0 font-mono font-bold ${withinWindow(s) ? "text-emerald-400" : "text-zinc-500"}`}>{s.localNow} now</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Session analytics (shift activity proxy) */}
      <div className="bg-[#09090b] border border-zinc-800 rounded-2xl p-5">
        <h3 className="text-white font-bold flex items-center gap-2 mb-4"><Clock className="w-5 h-5 text-rose-400" /> Session analytics</h3>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm mb-4">
          <span className="text-zinc-400">Shifts (7d) <span className="text-white font-bold">{shiftActivity?.last7DaysShifts ?? 0}</span></span>
          <span className="text-zinc-400">Shift time (7d) <span className="text-white font-bold">{fmtDuration((shiftActivity?.last7DaysMinutes || 0) * 60000)}</span></span>
          <span className="text-zinc-400">Bot session votes (30d) <span className="text-white font-bold">{recentBotVotes ?? 0}</span></span>
        </div>
        <div className="space-y-1.5">
          {byDay.map(d => (
            <div key={d.date} className="flex items-center gap-3 text-xs">
              <span className="text-zinc-500 font-mono w-24 shrink-0">{d.date}</span>
              <div className="flex-1 h-4 bg-zinc-900 border border-zinc-800 rounded-md overflow-hidden"><div className="h-full bg-rose-500/70 rounded-md transition-all" style={{ width: `${(d.minutes / maxDayMinutes) * 100}%` }} /></div>
              <span className="text-zinc-400 w-36 shrink-0 text-right">{d.shifts} shift{d.shifts === 1 ? "" : "s"} · {fmtDuration(d.minutes * 60000)}</span>
            </div>
          ))}
        </div>
        <p className="text-zinc-600 text-[11px] mt-3">Staff shift activity per day - busiest days are usually session days. Bot vote totals only count when the bot stores sessions in MongoDB.</p>
      </div>
    </div>
  );
}
