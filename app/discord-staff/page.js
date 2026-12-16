"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Gavel, RefreshCw, ShieldAlert, CheckCircle2, XCircle, Clock, Ban, UserMinus, Hammer, Eye, Search, History, UserRound, TriangleAlert, BookOpen, Paperclip, FileWarning, Plus, X, Upload, Save, Scale, TrendingUp } from "lucide-react";
import AppealInfractionSelect from "@/components/AppealInfractionSelect";
import { apiFetch } from "@/lib/api"
import { RANK_ROLE_IDS } from "@/lib/rankIds";
import Select from "@/components/Select";
import HandbookSection from "@/components/HandbookSection";
import VcTranscriptsSection from "@/components/VcTranscriptsSection";
import { notify, confirmAction, promptAction } from "@/lib/dialog";
import { useRealtime } from "@/lib/realtime";

// Discord Staff page - visible to the Administration tier + holders of the
// Discord Staff role (1459609014865236030). Only Ownership and the appeal
// reviewer roles (1482018691439923374 / 1482018254158565416 /
// 1482018777347395766) can approve/deny appeals; everyone else with access
// is read-only here. The API enforces both gates server-side.
const TYPE_LABELS = { ban: "Ban appeal", kick: "Kick appeal", ticket_blacklist: "Ticket blacklist appeal", other: "User report" };
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const BTN = "inline-flex items-center justify-center gap-2 font-bold transition-all duration-200 ease-out active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";
// Solid action buttons matching the rest of this page (the translucent
// management-style variants read as inconsistent here).
const BTN_APPROVE = "bg-emerald-600 hover:bg-emerald-500 text-white";
const BTN_DENY = "bg-rose-600 hover:bg-rose-500 text-white";
const BTN_CANCEL = "bg-zinc-800 hover:bg-zinc-700 text-zinc-200";

function StatusBadge({ status }) {
  if (status === "approved") return <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border uppercase bg-emerald-500/10 text-emerald-400 border-emerald-500/20"><CheckCircle2 className="w-3 h-3" /> Approved</span>;
  if (status === "denied") return <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border uppercase bg-rose-500/10 text-rose-400 border-rose-500/20"><XCircle className="w-3 h-3" /> Denied</span>;
  return <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border uppercase bg-amber-500/10 text-amber-400 border-amber-500/20"><Clock className="w-3 h-3" /> Pending</span>;
}

const ACTION_META = {
  ban: { label: "BAN", icon: Ban, cls: "bg-rose-500/10 text-rose-400 border-rose-500/20" },
  unban: { label: "UNBAN", icon: CheckCircle2, cls: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
  kick: { label: "KICK", icon: UserMinus, cls: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
  timeout: { label: "TIMEOUT", icon: Hammer, cls: "bg-purple-500/10 text-purple-400 border-purple-500/20" },
  timeout_removed: { label: "TIMEOUT REMOVED", icon: Clock, cls: "bg-zinc-500/10 text-zinc-400 border-zinc-500/20" },
};

export default function DiscordStaffPage() {
  const [checked, setChecked] = useState(false);
  const [canView, setCanView] = useState(false);
  const [canReview, setCanReview] = useState(false);
  const [canReviewErlc, setCanReviewErlc] = useState(false);
  const [canManage, setCanManage] = useState(false);
  const [banReqCount, setBanReqCount] = useState(0);
  const [appeals, setAppeals] = useState([]);
  const [statusFilter, setStatusFilter] = useState("pending");
  const [loading, setLoading] = useState(true);
  const [moderations, setModerations] = useState([]);
  const [modsError, setModsError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [reviewNote, setReviewNote] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [reportPunishment, setReportPunishment] = useState("warn");
  const [reportDuration, setReportDuration] = useState("86400000");
  useEffect(() => { if (selected) { setReportPunishment("warn"); setReportDuration("86400000"); } }, [selected?._id]);
  const [reviewError, setReviewError] = useState("");
  const [lookupInput, setLookupInput] = useState("");
  const [lookupData, setLookupData] = useState(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [appealCounts, setAppealCounts] = useState(null);
  const [appealSearch, setAppealSearch] = useState("");
  const [subTab, setSubTab] = useState("review");
  const [dsAppealOpen, setDsAppealOpen] = useState(false);

  // Sidebar deep-links (/discord-staff#handbook etc.): Next.js swaps
  // #hash via pushState (no hashchange event), so also poll.
  useEffect(() => {
    const VALID = ["review", "infractions", "promotions", "banrequests", "handbook"];
    let last = null;
    const applyHash = (raw, force) => {
      const h = String(raw ?? (window.location.hash || "").replace("#", ""));
      if (!force && h === last) return;
      last = h;
      if (h && VALID.includes(h)) setSubTab(h);
    };
    const fromEvent = (e) => applyHash(e?.detail, true);
    const poll = () => applyHash();
    applyHash();
    const iv = setInterval(poll, 300);
    window.addEventListener("hashchange", poll);
    window.addEventListener("pageshow", poll);
    window.addEventListener("aksrp:nav-hash", fromEvent);
    return () => { clearInterval(iv); window.removeEventListener("hashchange", poll); window.removeEventListener("pageshow", poll); window.removeEventListener("aksrp:nav-hash", fromEvent); };
  }, []);

  const doLookup = async (overrideId) => {
    const id = String(overrideId || lookupInput || "").trim();
    if (!id) return;
    setLookupLoading(true); setLookupError(""); setLookupData(null);
    try {
      const r = await apiFetch(`/api/discord-staff/lookup?userId=${encodeURIComponent(id)}`);
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { setLookupError(d.error || "Lookup failed."); return; }
      setLookupData(d);
    } catch (e) { setLookupError(e.message || "Lookup failed."); }
    finally { setLookupLoading(false); }
  };

  const loadAppeals = (silent = false) => {
    if (!silent) setLoading(true);
    apiFetch(`/api/discord-staff/appeals?status=${statusFilter}`)
      .then((r) => r.json())
      .then((d) => {
        setAppeals(Array.isArray(d.appeals) ? d.appeals : []);
        if (d.counts) setAppealCounts(d.counts);
        if (typeof d.canReviewAppeals === "boolean") setCanReview(d.canReviewAppeals);
        if (typeof d.canReviewErlcAppeals === "boolean") setCanReviewErlc(d.canReviewErlcAppeals);
      })
      .catch(() => {})
      .finally(() => { if (!silent) setLoading(false); });
  };
  const loadModerations = () => {
    apiFetch("/api/discord-staff/moderations")
      .then(async (r) => { const d = await r.json().catch(() => null); if (!r.ok) throw new Error(d?.error || `Request failed (${r.status})`); return d; })
      .then((d) => { setModerations(Array.isArray(d) ? d : []); setModsError(null); })
      .catch((e) => setModsError(e.message || "Could not load moderations."));
  };

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        const view = !!d.canViewDiscordStaff || d.role === "administration" || d.role === "ownership";
        setCanView(view);
        setCanReview(!!d.canReviewAppeals || d.role === "ownership");
        setCanReviewErlc(!!d.canReviewErlcAppeals || !!d.canReviewAppeals || d.role === "ownership");
        setCanManage(!!d.canManageDiscordStaff || !!d.canReviewAppeals || d.role === "administration" || d.role === "ownership");
      })
      .catch(() => {})
      .finally(() => setChecked(true));
  }, []);

  const loadBanReqCount = () => {
    apiFetch("/api/discord-staff/ban-requests").then((r) => r.json()).then((d) => { if (d && !d.error) setBanReqCount(Number(d.pendingCount) || 0); }).catch(() => {});
  };

  useEffect(() => { if (canReview) loadBanReqCount(); }, [canReview]);

  useEffect(() => {
    if (canView) { loadAppeals(); loadModerations(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canView, statusFilter]);

  // Live-refresh the appeals/reports queue so new user reports appear
  // without a manual reload (skipped while a report modal is open).
  useEffect(() => {
    if (!canView) return;
    const iv = setInterval(() => { if (!selected) loadAppeals(true); }, 30000);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canView, statusFilter, selected?._id]);

  const review = async (status) => {
    if (!selected) return;
    const isReport = selected.type === "other";
    const verb = status === "approved" ? (isReport ? "Action report" : "Approve") : (isReport ? "Dismiss" : "Deny");
    const punLabel = { warn: "warn", timeout: `timeout (${reportDuration === "3600000" ? "1 hour" : reportDuration === "21600000" ? "6 hours" : reportDuration === "604800000" ? "7 days" : "24 hours"})`, kick: "kick", ban: "ban" }[reportPunishment] || "warn";
    const effectNote = status === "approved" && selected.type === "ban"
      ? " Approving will unban this user from the Discord server."
      : status === "approved" && selected.type === "ticket_blacklist"
        ? " Approving will remove them from the ticket blacklist."
        : status === "approved" && isReport
          ? ` Approving will ${punLabel} ${selected.reportedUser || "the reported user"}, DM them, and write it to the real punishment logs.`
          : "";
    if (!(await confirmAction({ title: `${verb} this ${isReport ? "report" : "appeal"}?`, message: `${isReport ? "The reporter" : "The appellant"} will be DM'd the outcome.${effectNote}`, confirmText: verb, danger: status === "denied" }))) return;
    setReviewing(true); setReviewError("");
    try {
      const res = await apiFetch(`/api/discord-staff/appeals/${selected._id}`, { method: "PATCH", body: JSON.stringify({ status, note: reviewNote, ...(isReport && status === "approved" ? { punishment: reportPunishment, durationMs: Number(reportDuration) } : {}) }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success) {
        notify(`${isReport ? (status === "approved" ? "Report actioned" : "Report dismissed") : `Appeal ${status}`}${d.effects && d.effects.length ? ` - ${d.effects.join(", ")}` : ""}.`, "success");
        // Update the list immediately (and re-fetch to confirm), so a
        // decided appeal never lingers in the Pending view looking stuck.
        setAppeals((prev) => statusFilter === "pending" ? prev.filter((a) => a._id !== selected._id) : prev.map((a) => a._id === selected._id ? { ...a, status } : a));
        setSelected(null);
        setReviewNote("");
        loadAppeals();
      } else {
        setReviewError(d.error || "Failed to review appeal");
        notify(d.error || "Failed to review appeal", "error");
      }
    } catch (e) {
      setReviewError(e.message || "Failed to review appeal");
      notify(e.message, "error");
    } finally {
      setReviewing(false);
    }
  };

  const visibleAppeals = (() => {
    const q = appealSearch.trim().toLowerCase();
    if (!q) return appeals;
    return appeals.filter((a) => [a.discordUsername, a.robloxUsername, a.reportedUser, a.discordId, a.caseNumber ? `#${a.caseNumber}` : "", String(a.caseNumber || ""), TYPE_LABELS[a.type] || a.type, a.status].some((v) => String(v || "").toLowerCase().includes(q)));
  })();
  if (!checked) return <p className="text-zinc-500 text-sm italic py-10 text-center">Checking access...</p>;
  if (!canView) {
    return (
      <div className="card p-8 max-w-lg mx-auto text-center mt-10">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto mb-3" />
        <h1 className="text-white font-extrabold text-lg mb-1">Discord Staff only</h1>
        <p className="text-zinc-500 text-sm">This page is locked to Administration and holders of the Discord Staff role. If you think you should have access, let Ownership know.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-white text-2xl font-extrabold flex items-center gap-2.5"><Gavel className="w-6 h-6 text-rose-400" /> Discord Staff</h1>
        <p className="text-zinc-500 text-sm mt-1">
          Ban/kick/blacklist appeals submitted on the public <span className="text-zinc-300 font-bold">/appeals</span> page, plus recent Discord moderations and a user mod-history lookup.
          {!canReview && !canReviewErlc && <span className="text-amber-300/90"> You have view-only access - only Ownership and the appeal reviewer roles can approve or deny.</span>}
        </p>
      </div>

      <div className="flex gap-1.5 flex-wrap">
        <button onClick={() => setSubTab("review")} className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer inline-flex items-center gap-1.5 ${subTab === "review" ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10"}`}><Gavel className="w-3.5 h-3.5" /> Appeals &amp; user reports</button>
        <button onClick={() => setSubTab("infractions")} className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer inline-flex items-center gap-1.5 ${subTab === "infractions" ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10"}`}><FileWarning className="w-3.5 h-3.5" /> Infractions</button>
        <button onClick={() => setSubTab("promotions")} className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer inline-flex items-center gap-1.5 ${subTab === "promotions" ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10"}`}><TrendingUp className="w-3.5 h-3.5" /> Promotions</button>
        {canReview && <button onClick={() => setSubTab("banrequests")} className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer inline-flex items-center gap-1.5 ${subTab === "banrequests" ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10"}`}><ShieldAlert className="w-3.5 h-3.5" /> Ban requests{banReqCount > 0 && <span className="bg-amber-400 text-black text-[10px] font-black px-1.5 py-px rounded-full leading-none">{banReqCount}</span>}</button>}
        <button onClick={() => setSubTab("handbook")} className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer inline-flex items-center gap-1.5 ${subTab === "handbook" ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10"}`}><BookOpen className="w-3.5 h-3.5" /> Handbook</button>
      </div>

      {subTab === "review" && (
      <>
      <div className="card p-5">
        <h2 className="text-white font-extrabold flex items-center gap-2 mb-1"><Search className="w-4 h-4 text-rose-400" /> User lookup</h2>
        <p className="text-zinc-500 text-xs mb-3">Check a user before you decide: account age, server membership + roles, bot mod-case history, prior appeals, ticket blacklist and any active ER:LC ban. Paste an ID or a mention.</p>
        <div className="flex gap-2">
          <input value={lookupInput} onChange={(e) => setLookupInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") doLookup(); }} placeholder="Discord user ID or <@...> mention" className={`${INPUT} font-mono`} />
          <button onClick={() => doLookup()} disabled={lookupLoading} className={`${BTN} bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white px-4 py-2.5 rounded-xl text-sm shrink-0`}><Search className="w-4 h-4" /> {lookupLoading ? "Looking..." : "Look up"}</button>
        </div>
        {lookupError && <p className="text-rose-300 text-xs bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2 mt-3">{lookupError}</p>}
        {lookupData && (
          <div className="mt-4 space-y-4">
            <div className="flex items-center gap-3 flex-wrap">
              {lookupData.user?.avatar ? (
                <img src={`https://cdn.discordapp.com/avatars/${lookupData.userId}/${lookupData.user.avatar}.png?size=64`} alt="" className="w-11 h-11 rounded-full border border-white/10" />
              ) : (
                <span className="w-11 h-11 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-zinc-400"><UserRound className="w-5 h-5" /></span>
              )}
              <div className="min-w-0">
                <p className="text-white font-extrabold truncate">{lookupData.user?.globalName || lookupData.user?.username || "Unknown user"} {lookupData.user?.bot && <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/25 align-middle">Bot</span>}</p>
                <p className="text-zinc-500 text-xs truncate">{lookupData.user?.username ? `@${lookupData.user.username} · ` : ""}<span className="font-mono">{lookupData.userId}</span></p>
              </div>
              <span className={`ml-auto inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${lookupData.member?.inGuild ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-zinc-500/10 text-zinc-400 border-zinc-500/20"}`}>{lookupData.member?.inGuild ? "In server" : "Not in server"}</span>
            </div>
            <p className="text-zinc-500 text-xs">
              Account created <span className="text-zinc-200 font-semibold">{lookupData.accountCreatedAt ? new Date(lookupData.accountCreatedAt).toLocaleDateString() : "-"}</span>
              {lookupData.member?.joinedAt ? <> · Joined <span className="text-zinc-200 font-semibold">{new Date(lookupData.member.joinedAt).toLocaleDateString()}</span></> : null}
              {" · Roblox: "}{lookupData.verification ? <span className="text-zinc-200 font-semibold">{lookupData.verification.robloxUsername || lookupData.verification.robloxId || "linked"}</span> : <span className="text-zinc-600">not linked</span>}
            </p>
            {lookupData.member?.roleNames?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {lookupData.member.roleNames.slice(0, 14).map((rn) => <span key={rn} className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-zinc-300">{rn}</span>)}
                {lookupData.member.roleNames.length > 14 && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-zinc-500">+{lookupData.member.roleNames.length - 14} more</span>}
              </div>
            )}
            {lookupData.blacklist && (
              <p className="flex items-start gap-2 text-amber-300 text-xs bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2"><TriangleAlert className="w-4 h-4 shrink-0" /><span>Ticket-blacklisted{lookupData.blacklist.reason ? ` - ${lookupData.blacklist.reason}` : ""}{lookupData.blacklist.blacklistedBy ? <> by <span className="font-mono">&lt;@{lookupData.blacklist.blacklistedBy}&gt;</span></> : ""}{lookupData.blacklist.at ? ` · ${new Date(lookupData.blacklist.at).toLocaleString()}` : ""}</span></p>
            )}
            {(lookupData.erlcBans || []).map((b) => (
              <p key={b.punishmentId} className="flex items-start gap-2 text-rose-300 text-xs bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2"><Ban className="w-4 h-4 shrink-0" /><span>Active ER:LC ban <span className="font-mono">{b.punishmentId}</span>{b.reason ? ` - ${b.reason}` : ""}{b.timestamp ? ` · ${new Date(b.timestamp).toLocaleString()}` : ""}</span></p>
            ))}
            <div>
              <h3 className="text-zinc-300 text-xs font-bold uppercase tracking-widest mb-2 flex items-center gap-1.5"><History className="w-3.5 h-3.5 text-rose-400" /> Mod history ({lookupData.modCases?.length || 0})</h3>
              {(lookupData.modCases || []).length === 0 ? (
                <p className="text-zinc-600 text-xs italic">No mod cases on record for this user.</p>
              ) : (
                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                  {lookupData.modCases.map((c, i) => (
                    <div key={c.caseId ? String(c.caseId) : i} className="flex items-center gap-2.5 bg-black/40 border border-white/5 rounded-lg px-3 py-2 text-xs">
                      <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-zinc-200 shrink-0">{c.action}</span>
                      {c.caseId ? <span className="font-mono text-zinc-500 shrink-0">#{c.caseId}</span> : null}
                      <span className="text-zinc-300 truncate flex-1">{c.reason || "No reason recorded"}</span>
                      {c.moderatorId ? <span className="font-mono text-zinc-500 shrink-0">&lt;@{c.moderatorId}&gt;</span> : null}
                      <span className="text-zinc-600 shrink-0">{c.timestamp ? new Date(c.timestamp).toLocaleString() : ""}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {(lookupData.appeals || []).length > 0 && (
              <div>
                <h3 className="text-zinc-300 text-xs font-bold uppercase tracking-widest mb-2">Appeal history ({lookupData.appeals.length})</h3>
                <div className="space-y-1.5">
                  {lookupData.appeals.map((a) => (
                    <div key={a._id} className="flex items-center gap-2.5 bg-black/40 border border-white/5 rounded-lg px-3 py-2 text-xs">
                      <span className="text-zinc-200 font-semibold">{TYPE_LABELS[a.type] || a.type}</span>
                      {a.caseNumber ? <span className="font-mono text-zinc-500">case #{a.caseNumber}</span> : null}
                      <span className="ml-auto text-zinc-600">{a.createdAt ? new Date(a.createdAt).toLocaleString() : ""}</span>
                      <StatusBadge status={a.status} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <VcTranscriptsSection />

      <div className="card p-5">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
          <h2 className="text-white font-extrabold flex items-center gap-2"><Scale2 /> Appeals &amp; user reports</h2>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex gap-1 bg-black/40 border border-white/5 rounded-xl p-1">
              {["pending", "approved", "denied", "all"].map((s) => (
                <button key={s} onClick={() => setStatusFilter(s)} className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-all ${statusFilter === s ? "bg-rose-600 text-white" : "text-zinc-400 hover:text-white"}`}>{s}</button>
              ))}
            </div>
            <button onClick={() => setDsAppealOpen(true)} className={`${BTN} bg-amber-600 hover:bg-amber-500 text-white px-4 py-2 rounded-xl text-sm`}><Scale className="w-4 h-4" /> Appeal an Infraction</button>
            <button onClick={() => { loadAppeals(); loadModerations(); }} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300" title="Refresh"><RefreshCw className="w-4 h-4" /></button>
          </div>
        </div>
        {appealCounts && (
          <div className="flex flex-wrap gap-2 mb-4">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300"><Clock className="w-3.5 h-3.5" /> {appealCounts.pending} pending</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300"><CheckCircle2 className="w-3.5 h-3.5" /> {appealCounts.approved} approved</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-300"><XCircle className="w-3.5 h-3.5" /> {appealCounts.denied} denied</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-zinc-300"><Gavel className="w-3.5 h-3.5" /> {appealCounts.total} total</span>
          </div>
        )}
        <div className="relative mb-3">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input value={appealSearch} onChange={(e) => setAppealSearch(e.target.value)} placeholder="Search appeals by username, Roblox name, case # or ID..." className={`${INPUT} pl-10`} />
        </div>
        {loading ? (
          <p className="text-zinc-500 text-sm italic py-6 text-center">Loading appeals...</p>
        ) : visibleAppeals.length === 0 ? (
          <p className="text-zinc-500 text-sm italic py-6 text-center">{appealSearch.trim() ? "No appeals match your search." : <>No {statusFilter === "all" ? "" : `${statusFilter} `}appeals right now.</>}</p>
        ) : (
          <div className="space-y-2">
            {visibleAppeals.map((a) => (
              <button key={a._id} onClick={() => { setSelected(a); setReviewNote(""); setReviewError(""); }} className="w-full flex items-center gap-3 bg-black/40 border border-white/5 rounded-xl px-4 py-3 hover:border-white/15 transition-colors text-left">
                <div className="min-w-0 flex-1">
                  <p className="text-white text-sm font-bold truncate">
                    {TYPE_LABELS[a.type] || a.type}
                    <span className="text-zinc-500 font-normal"> · @{a.discordUsername}</span>
                    {a.caseNumber ? <span className="text-zinc-500 font-mono font-normal"> · case #{a.caseNumber}</span> : null}
                  </p>
                  <p className="text-zinc-500 text-[11px] truncate">{a.whyBanned || a.statement}</p>
                </div>
                <StatusBadge status={a.status} />
                <Eye className="w-4 h-4 text-zinc-500 shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>

      {canManage && <DsInfractionAppealsReview />}

      <div className="card p-5">
        <h2 className="text-white font-extrabold mb-1 flex items-center gap-2"><Hammer className="w-5 h-5 text-rose-400" /> Recent Discord Moderations</h2>
        <p className="text-zinc-500 text-xs mb-4">Bans, unbans, kicks and timeouts from the Discord audit log and bot case records.</p>
        {moderations.length === 0 ? (
          modsError ? (
            <p className="text-rose-400 text-sm py-6 text-center">Couldn’t load moderations: {modsError}</p>
          ) : (
            <p className="text-zinc-500 text-sm italic py-6 text-center">No recent moderations found.</p>
          )
        ) : (
          <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
            {moderations.map((m) => {
              const meta = ACTION_META[m.action] || ACTION_META.timeout;
              const Icon = meta.icon;
              return (
                <div key={m.id} className="flex items-center gap-3 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5">
                  <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border shrink-0 ${meta.cls}`}><Icon className="w-3 h-3" /> {meta.label}</span>
                  <p className="text-zinc-300 text-xs min-w-0 flex-1 truncate">
                    <span className="font-bold text-zinc-100">{m.executorName}</span> → <span className="font-bold text-zinc-100">{m.targetName}</span>
                    {m.reason ? <span className="text-zinc-500"> · {m.reason}</span> : null}
                  </p>
                  <span className="text-zinc-600 text-[11px] shrink-0">{m.at ? new Date(m.at).toLocaleString() : ""}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>


      </>
      )}

      {subTab === "infractions" && <DsInfractionsTab canManage={canManage} />}
      {subTab === "promotions" && <DsPromotionsTab canManage={canManage} />}
      {subTab === "banrequests" && canReview && <DsBanRequestsTab onChanged={() => loadBanReqCount()} />}
      {dsAppealOpen && <DsInfractionAppealModal onClose={() => setDsAppealOpen(false)} />}
      {subTab === "handbook" && <HandbookSection area="discordstaff" heading="Discord Staff Handbook" description="Discord Staff handbooks - created and edited by Administration, readable by everyone with Discord Staff access." />}

      {selected && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={() => setSelected(null)}>
          <div className="card p-6 w-full max-w-2xl shadow-2xl max-h-[88vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 mb-3">
              <h3 className="text-white font-extrabold">{TYPE_LABELS[selected.type] || selected.type}</h3>
              <StatusBadge status={selected.status} />
            </div>
            <div className="space-y-1.5 text-sm mb-4">
              <p className="text-zinc-400">{selected.type === "other" ? "Reported by" : "Appellant"}: <span className="text-zinc-100 font-bold">&lt;@{selected.discordId}&gt;</span> <span className="font-mono text-zinc-500">@{selected.discordUsername} · {selected.discordId}</span></p>
              {selected.reportedUser && <p className="text-zinc-400">Reported user: <span className="text-zinc-100 font-bold">{selected.reportedUser}</span></p>}
              {selected.robloxUsername && <p className="text-zinc-400">Roblox: <span className="text-zinc-100 font-bold">{selected.robloxUsername}</span></p>}
              {selected.caseNumber && <p className="text-zinc-400">Case: <span className="font-mono text-zinc-100">#{selected.caseNumber}</span></p>}
              <p className="text-zinc-500 text-xs">Submitted {selected.createdAt ? new Date(selected.createdAt).toLocaleString() : ""}</p>
            </div>
            <p className="text-zinc-500 text-xs mb-3">Discord account created: <span className="text-zinc-200 font-bold">{selected.discordAccountCreatedAt ? new Date(selected.discordAccountCreatedAt).toLocaleDateString() : "-"}</span></p>
            <button onClick={() => { const id = selected.discordId; setSelected(null); setLookupInput(id); doLookup(id); }} className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-300 hover:text-rose-200 mb-4 transition-colors"><History className="w-3.5 h-3.5" /> View mod history for this user</button>
            {selected.latestModCase ? (
              <div className="bg-amber-500/[0.06] border border-amber-500/20 rounded-xl p-4 mb-4">
                <p className="text-amber-300 text-[10px] font-bold uppercase tracking-widest mb-1">Mod case on record</p>
                <p className="text-zinc-200 text-sm">Case <span className="font-mono font-bold">{selected.latestModCase.caseId}</span> ({selected.latestModCase.action}){selected.latestModCase.moderatorId ? <> by <span className="font-mono">&lt;@{selected.latestModCase.moderatorId}&gt;</span></> : ""}{selected.latestModCase.timestamp ? <> · {new Date(selected.latestModCase.timestamp).toLocaleString()}</> : ""}</p>
                <p className="text-zinc-300 text-sm mt-1 whitespace-pre-wrap break-words">"{selected.latestModCase.reason}"</p>
              </div>
            ) : (
              <p className="text-zinc-500 text-xs mb-4 italic">No matching mod case found for this user in the bot records.</p>
            )}
            {selected.blacklistSnapshot && (
              <p className="text-zinc-400 text-xs mb-4">Ticket blacklist: {selected.blacklistSnapshot.reason || "no reason recorded"}{selected.blacklistSnapshot.blacklistedBy ? <> by <span className="font-mono">&lt;@{selected.blacklistSnapshot.blacklistedBy}&gt;</span></> : ""}</p>
            )}
            {selected.whyBanned ? (
              <div className="space-y-3 mb-4">
                <div>
                  <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest mb-1.5">{selected.type === "other" ? "What happened?" : "Why were you banned?"}</p>
                  <div className="bg-black/40 border border-white/5 rounded-xl p-4"><p className="text-zinc-200 text-sm whitespace-pre-wrap break-words">{selected.whyBanned}</p></div>
                </div>
                <div>
                  <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest mb-1.5">{selected.type === "other" ? "When did it happen?" : "When were you banned?"}</p>
                  <p className="text-zinc-200 text-sm">{selected.bannedWhen || "Not specified"}</p>
                </div>
                {selected.type !== "other" && selected.whatWouldYouDo && (
                  <div>
                    <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest mb-1.5">What would you do if somebody else does it?</p>
                    <div className="bg-black/40 border border-white/5 rounded-xl p-4"><p className="text-zinc-200 text-sm whitespace-pre-wrap break-words">{selected.whatWouldYouDo}</p></div>
                  </div>
                )}
                {selected.statement && (
                  <div>
                    <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest mb-1.5">Anything else</p>
                    <div className="bg-black/40 border border-white/5 rounded-xl p-4"><p className="text-zinc-200 text-sm whitespace-pre-wrap break-words">{selected.statement}</p></div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest mb-1.5">Statement</p>
                <div className="bg-black/40 border border-white/5 rounded-xl p-4 mb-4">
                  <p className="text-zinc-200 text-sm whitespace-pre-wrap break-words">{selected.statement}</p>
                </div>
              </>
            )}
            {Array.isArray(selected.evidenceUrls) && selected.evidenceUrls.length > 0 && (
              <div className="mb-4">
                <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest mb-1.5">Evidence (proof)</p>
                <div className="flex flex-wrap gap-1.5">
                  {selected.evidenceUrls.map((u, i) => (
                    <a key={i} href={u} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-sky-300 hover:bg-white/10 transition-colors"><Paperclip className="w-3 h-3" /> Proof {i + 1}</a>
                  ))}
                </div>
              </div>
            )}
            {selected.status !== "pending" ? (
              <p className="text-zinc-500 text-xs">
                Reviewed by <span className="font-mono text-zinc-300">&lt;@{selected.reviewedBy}&gt;</span>{selected.reviewedAt ? ` · ${new Date(selected.reviewedAt).toLocaleString()}` : ""}
                {selected.reviewNote ? <><br />Note: <span className="text-zinc-300">{selected.reviewNote}</span></> : null}
              </p>
            ) : (canReview || (selected.type === "erlc_ban" && canReviewErlc)) ? (
              <div className="space-y-3">
                {reviewError && <p className="text-rose-300 text-xs bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">{reviewError}</p>}
                <textarea value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} rows={3} maxLength={1000} placeholder="Review note (optional - included in the DM to the appellant)" className={`${INPUT} resize-y`} />
                {selected.type === "other" && (
                  <div className="bg-amber-500/[0.06] border border-amber-500/20 rounded-xl p-3 space-y-2">
                    <p className="text-amber-300 text-[10px] font-bold uppercase tracking-widest">Punishment if approved</p>
                    <div className="flex gap-2 flex-wrap">
                      <select value={reportPunishment} onChange={(e) => setReportPunishment(e.target.value)} className="flex-1 min-w-[140px] bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-rose-500/50">
                        <option value="warn">Warn</option>
                        <option value="timeout">Timeout</option>
                        <option value="kick">Kick</option>
                        <option value="ban">Ban</option>
                      </select>
                      {reportPunishment === "timeout" && (
                        <select value={reportDuration} onChange={(e) => setReportDuration(e.target.value)} className="bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-rose-500/50">
                          <option value="3600000">1 hour</option>
                          <option value="21600000">6 hours</option>
                          <option value="86400000">24 hours</option>
                          <option value="604800000">7 days</option>
                        </select>
                      )}
                    </div>
                    <p className="text-zinc-500 text-[11px]">Approving applies this punishment to {selected.reportedUser || "the reported user"}, DMs them, and writes it to the real punishment/mod logs.</p>
                  </div>
                )}
                <div className="flex gap-2">
                  <button onClick={() => review("approved")} disabled={reviewing} className={`${BTN} bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2.5 rounded-xl text-sm flex-1`}><CheckCircle2 className="w-4 h-4" /> {reviewing ? "Working..." : selected.type === "other" ? "Action report" : "Approve"}</button>
                  <button onClick={() => review("denied")} disabled={reviewing} className={`${BTN} bg-rose-600 hover:bg-rose-500 text-white px-4 py-2.5 rounded-xl text-sm flex-1`}><XCircle className="w-4 h-4" /> {selected.type === "other" ? "Dismiss" : "Deny"}</button>
                </div>
                {selected.type === "ban" && <p className="text-zinc-600 text-[11px]">Approving unbans this user from the Discord server and removes the ban record.</p>}
                {selected.type === "erlc_ban" && <p className="text-zinc-600 text-[11px]">Approving lifts the in-game ER:LC ban automatically and removes the ban record.</p>}
                {selected.type === "ticket_blacklist" && <p className="text-zinc-600 text-[11px]">Approving removes them from the ticket blacklist.</p>}
              </div>
            ) : (
              <p className="text-amber-300/90 text-xs bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">View-only: only Ownership and the appeal reviewer roles can approve or deny this appeal{selected.type === "erlc_ban" ? " (ER:LC ban appeals can also be decided by High Rank+)" : ""}.</p>
            )}
            <button onClick={() => setSelected(null)} className="w-full mt-4 bg-white/5 hover:bg-white/10 text-zinc-200 py-2.5 rounded-xl text-sm font-bold">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Scale2() {
  return <span className="text-rose-400 font-black text-lg leading-none">§</span>;
}

// ─── Discord Staff infractions / promotions / ban requests ───
// Mirrors of the normal staff systems (same types + rules, banner-less
// embeds to the Discord Staff log channel, logs on the website).
const DS_TYPE_LABELS = {
  verbal_warning: "Verbal Warning",
  warning: "Warning",
  strike: "Strike",
  suspension: "Suspension",
  investigation: "Investigation",
  demotion: "Demotion",
};
const DS_STATUS_STYLE = {
  active: "bg-rose-500/10 text-rose-400 border-rose-500/25",
  completed: "bg-emerald-500/10 text-emerald-400 border-emerald-500/25",
  lifted: "bg-amber-500/10 text-amber-400 border-amber-500/25",
  voided: "bg-zinc-800 text-zinc-500 border-zinc-700",
};
const dsFmtD = (d) => (d ? new Date(d).toLocaleString() : "-");
function dsOrdinal(n) {
  const v = Number(n) || 0;
  if (!v) return "";
  const s = ["th", "st", "nd", "rd"];
  const m = v % 100;
  return v + (s[(m >= 11 && m <= 13) ? 0 : (v % 10 > 3 ? 0 : v % 10)] || "th");
}
const DS_MODAL_WRAP = "fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in";
const DS_MODAL_BOX = "bg-[#18181b] border border-zinc-800 rounded-2xl p-6 w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto";

function DsMemberVerify({ memberId, setMemberId, memberInfo, setMemberInfo }) {
  const [roster, setRoster] = useState(null);
  const [rosterError, setRosterError] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    let alive = true;
    apiFetch("/api/discord-staff/roster")
      .then(async (r) => { const d = await r.json().catch(() => null); if (!r.ok) throw new Error(d?.error || `Request failed (${r.status})`); return d; })
      .then((d) => { if (alive) setRoster(Array.isArray(d) ? d : (Array.isArray(d?.members) ? d.members : [])); })
      .catch((e) => { if (!alive) return; setRoster([]); setRosterError(e.message || "Could not load the Discord Staff roster."); });
    return () => { alive = false; };
  }, []);
  const byId = {};
  for (const m of roster || []) byId[String(m.userId || m.id)] = m;
  const selectedId = memberInfo ? String(memberInfo.userId || memberId || "") : String(memberId || "");
  const q = search.trim().toLowerCase();
  const visible = (roster || []).filter((m) => !q || [m.globalName, m.username, m.rankName, String(m.userId || m.id)].some((v) => String(v || "").toLowerCase().includes(q)) || (selectedId && String(m.userId || m.id) === selectedId));
  const choose = (id) => {
    setMemberId(id);
    setRosterError("");
    if (!id) { setMemberInfo(null); return; }
    const entry = byId[id];
    if (!entry) { setMemberInfo(null); return; }
    const user = entry.user || { id: String(entry.userId || entry.id), username: entry.username || null, global_name: entry.globalName || null, globalName: entry.globalName || null, avatar: entry.avatar || null };
    setMemberInfo({ ...entry, userId: String(entry.userId || entry.id), user, isDiscordStaff: true });
  };
  const name = memberInfo?.user?.globalName || memberInfo?.user?.global_name || memberInfo?.globalName || memberInfo?.user?.username || memberInfo?.username || null;
  const username = memberInfo?.user?.username || memberInfo?.username || null;
  const rankName = memberInfo?.rankName || memberInfo?.dsRankName || null;
  return (
    <div>
      <label className="text-zinc-400 text-xs font-bold block mb-2">Discord Staff member (roster only)</label>
      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search roster by name, rank or ID..." className={`${INPUT} mb-2`} disabled={roster === null} />
      <select value={selectedId} onChange={(e) => choose(e.target.value)} className={INPUT} disabled={roster === null}>
        <option value="">{roster === null ? "Loading Discord Staff roster..." : rosterError ? "Roster unavailable" : roster.length ? "Select a Discord Staff member..." : "No Discord Staff members found"}</option>
        {visible.map((m) => {
          const id = String(m.userId || m.id);
          const labelName = m.globalName || m.username || id;
          return <option key={id} value={id}>{m.rankName ? `${labelName} - ${m.rankName}` : labelName}</option>;
        })}
      </select>
      {rosterError && <p className="text-rose-400 text-xs mt-2">{rosterError}</p>}
      {memberInfo && (
        <div className="flex items-center gap-2.5 mt-2.5 bg-emerald-500/[0.06] border border-emerald-500/20 rounded-xl px-3 py-2">
          <span className="text-emerald-300 text-xs font-bold truncate">{name || memberInfo.userId}{name && username ? <span className="text-zinc-500 font-normal"> · @{username}</span> : null}</span>
          <span className="text-emerald-400 text-[10px] font-black uppercase tracking-wider ml-auto shrink-0">{rankName ? `${rankName}` : "Discord Staff"}</span>
        </div>
      )}
    </div>
  );
}

// Appeal-an-infraction picker + form, shared by the Appeals & user
// reports tab (everyone with Discord Staff access can open it; the API
// only ever lists and accepts appeals for the caller's own cases).
function DsInfractionAppealModal({ onClose }) {
  const [appealData, setAppealData] = useState(null);
  const [appealError, setAppealError] = useState("");
  const [appealForm, setAppealForm] = useState({ infractionId: "", reason: "" });
  const [appealBusy, setAppealBusy] = useState(false);

  const loadAppeals = async () => {
    try {
      const r = await apiFetch("/api/staff/discord-infraction-appeals");
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Could not load your infractions.");
      setAppealData(d);
      setAppealError("");
    } catch (e) { setAppealError(e.message || "Could not load your infractions."); }
  };
  useEffect(() => { loadAppeals(); }, []);
  useRealtime(["infractions"], () => { loadAppeals(); });

  const submitAppeal = async () => {
    setAppealBusy(true);
    try {
      const r = await apiFetch("/api/staff/discord-infraction-appeals", { method: "POST", body: JSON.stringify({ infractionId: appealForm.infractionId, reason: appealForm.reason }) });
      const d = await r.json().catch(() => ({}));
      if (d.success) {
        notify("Appeal submitted - Discord Staff high ranks have been pinged in the Discord Staff log channel and will review it here.", "success");
        setAppealForm({ infractionId: "", reason: "" });
        loadAppeals();
      } else notify(d.error || "Could not submit appeal", "error");
    } catch (e) { notify(e.message || "Could not submit appeal", "error"); }
    finally { setAppealBusy(false); }
  };

  return (
    <div className={DS_MODAL_WRAP} onClick={onClose}>
      <div className={DS_MODAL_BOX} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between mb-1">
          <h3 className="text-white text-lg font-bold">Appeal a Discord Staff infraction</h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-white cursor-pointer"><X className="w-4 h-4" /></button>
        </div>
        <p className="text-zinc-500 text-xs leading-relaxed mb-4">Pick one of your Discord Staff infractions and explain why it should be lifted. Appeals open <b className="text-zinc-300">{appealData?.appealMinDays === 0 ? "immediately" : `${appealData?.appealMinDays ?? 14} day${(appealData?.appealMinDays ?? 14) === 1 ? "" : "s"} after`}</b> the infraction was issued and are reviewed by Discord Staff high ranks in the Appeals &amp; user reports tab - approving lifts it (and puts a demoted rank back), denying leaves it as-is. Submitting only pings the reviewer roles in the Discord Staff log channel.</p>
        {!appealData ? (
          appealError ? (
            <div className="mb-4">
              <p className="text-rose-400 text-sm mb-3">Could not load your infractions: {appealError}</p>
              <button onClick={loadAppeals} className={`${BTN} bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-2 rounded-xl text-sm`}>Try again</button>
            </div>
          ) : <p className="text-zinc-500 text-sm italic mb-4">Loading your infractions...</p>
        ) : (<>
          <label className="text-zinc-400 text-xs font-bold block mb-2">Infraction</label>
          {(appealData.infractions || []).length === 0 ? <p className="text-zinc-500 text-sm italic mb-4">You have no active Discord Staff infractions to appeal.</p> : (
            <AppealInfractionSelect options={appealData.infractions || []} value={appealForm.infractionId} pendingIds={new Set((appealData.appeals || []).filter((a) => a.status === "pending").map((a) => String(a.infractionId)))} onChange={(id) => setAppealForm({ ...appealForm, infractionId: id })} />
          )}
          <label className="text-zinc-400 text-xs font-bold block mb-2">Why should this be appealed?</label>
          <textarea value={appealForm.reason} onChange={(e) => setAppealForm({ ...appealForm, reason: e.target.value })} rows={4} placeholder="Explain the circumstances - what happened, what has changed since, and why it should be lifted..." className={`${INPUT} mb-4`} />
          <button disabled={appealBusy || !appealForm.infractionId || appealForm.reason.trim().length < 10} onClick={submitAppeal} className="w-full bg-amber-600 hover:bg-amber-500 text-white py-3 rounded-xl font-bold transition-all disabled:opacity-40">{appealBusy ? "Submitting..." : "Submit appeal"}</button>
          {(appealData.appeals || []).length > 0 && (
            <div className="mt-6">
              <p className="text-zinc-400 text-xs font-bold uppercase tracking-widest mb-3">Your appeals</p>
              <div className="space-y-2">
                {appealData.appeals.map((a) => (
                  <div key={a._id} className="bg-[#09090b] border border-zinc-800 rounded-xl p-3">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-white text-sm font-bold">DC-{a.caseNumber}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${a.status === "pending" ? "bg-amber-500/10 text-amber-400 border-amber-500/25" : a.status === "approved" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25" : "bg-rose-500/10 text-rose-400 border-rose-500/25"}`}>{a.status}</span>
                    </div>
                    <p className="text-zinc-400 text-xs line-clamp-2">{a.reason}</p>
                    <p className="text-zinc-600 text-[10px] mt-1">{new Date(a.createdAt).toLocaleString()}{a.reviewReason ? ` - Reviewer note: ${a.reviewReason}` : ""}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>)}
      </div>
    </div>
  );
}

function DsInfractionAppealsReview({ onReviewed }) {
  const [appeals, setAppeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [reviewFor, setReviewFor] = useState(null);
  const [reviewReason, setReviewReason] = useState("");

  const pendingIdsRef = useRef(null);
  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const r = await apiFetch("/api/management/discord-infraction-appeals");
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Could not load Discord Staff appeals.");
      const rows = Array.isArray(d.appeals) ? d.appeals : [];
      const pendingIds = new Set(rows.filter((x) => x.status === "pending").map((x) => String(x._id)));
      if (silent && pendingIdsRef.current) {
        const fresh = [...pendingIds].filter((id) => !pendingIdsRef.current.has(id));
        if (fresh.length) notify(`${fresh.length === 1 ? "A new Discord Staff infraction appeal" : `${fresh.length} new Discord Staff infraction appeals`} needs review in Appeals & user reports.`, "success");
      }
      pendingIdsRef.current = pendingIds;
      setAppeals(rows);
      setLoadError("");
    } catch (e) {
      if (!silent) setLoadError(e.message || "Could not load Discord Staff appeals.");
    } finally { if (!silent) setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useRealtime(["infractions"], () => { load(true); });
  useEffect(() => { const t = setInterval(() => load(true), 60000); return () => clearInterval(t); }, [load]);

  const submitReview = async () => {
    if (!reviewFor) return;
    setBusyId(reviewFor.appeal._id);
    try {
      const r = await apiFetch(`/api/management/discord-infraction-appeals/${reviewFor.appeal._id}/review`, { method: "POST", body: JSON.stringify({ decision: reviewFor.decision, reason: reviewReason }) });
      const d = await r.json().catch(() => ({}));
      if (d.success) {
        notify(reviewFor.decision === "approve" ? `Appeal approved - DC-${reviewFor.appeal.caseNumber} lifted.` : `Appeal denied - DC-${reviewFor.appeal.caseNumber} stays as-is.`, "success");
        setReviewFor(null);
        setReviewReason("");
        load();
        if (onReviewed) onReviewed();
      } else notify(d.error || "Review failed", "error");
    } catch (e) { notify(e.message, "error"); }
    finally { setBusyId(null); }
  };

  const sortedAppeals = [...appeals].sort((a, b) => {
    const rank = (x) => (x.status === "pending" ? 0 : 1);
    return rank(a) - rank(b) || new Date(b.createdAt) - new Date(a.createdAt);
  });

  if (loading) return <p className="text-zinc-500 text-sm italic py-10 text-center border border-dashed border-zinc-800 rounded-xl bg-[#09090b]">Loading Discord Staff appeals...</p>;

  return (
    <div className="card p-5">
      <h2 className="text-white font-extrabold mb-1 flex items-center gap-2"><Scale className="w-5 h-5 text-amber-400" /> Discord Staff Infraction Appeals - Review</h2>
      <p className="text-zinc-500 text-xs mb-4 leading-relaxed">Appeals submitted from the Appeal an Infraction button above and the staff page - submitting pings the reviewer roles in the Discord Staff log channel, and the review itself happens here. <b className="text-zinc-300">Approving lifts the case</b> - roles are restored (a demoted rank goes back too) and the case embed updates like a manual lift. <b className="text-zinc-300">Denying</b> leaves it exactly as-is.</p>
      {loadError ? (
        <p className="text-rose-400 text-sm text-center py-10 border border-dashed border-zinc-800 rounded-xl bg-[#09090b]">Could not load Discord Staff appeals: {loadError}</p>
      ) : sortedAppeals.length === 0 ? (
        <p className="text-zinc-500 text-sm italic py-10 text-center border border-dashed border-zinc-800 rounded-xl bg-[#09090b]">No Discord Staff infraction appeals yet.</p>
      ) : (
        <div className="space-y-3">
          {sortedAppeals.map((a) => (
            <div key={a._id} className="bg-[#09090b] border border-zinc-800 rounded-xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-white text-sm font-bold">{a.staffName || a.appellantId}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded border bg-zinc-800 text-zinc-300 border-zinc-700">DC-{a.caseNumber}</span>
                  {a.infractionTypeLabel && <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-orange-500/10 text-orange-400 border-orange-500/25 uppercase">{a.infractionTypeLabel}</span>}
                  {a.infractionStatus && <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${DS_STATUS_STYLE[a.infractionStatus] || DS_STATUS_STYLE.active}`}>Infraction: {a.infractionStatus}</span>}
                </div>
                <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${a.status === "pending" ? "bg-amber-500/10 text-amber-400 border-amber-500/25" : a.status === "approved" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25" : "bg-rose-500/10 text-rose-400 border-rose-500/25"}`}>{a.status}</span>
              </div>
              <p className="text-zinc-500 text-xs mb-1">Infraction (by {a.issuerName || a.issuedById || "-"}): <span className="text-zinc-400">{a.infractionReason || "-"}</span></p>
              <p className="text-zinc-300 text-sm mb-2">{a.reason}</p>
              <p className="text-zinc-600 text-[10px]">{new Date(a.createdAt).toLocaleString()}{a.reviewedById ? ` - Reviewed by ${a.reviewedById}${a.reviewReason ? `: ${a.reviewReason}` : ""}` : ""}</p>
              {a.status === "pending" && (reviewFor?.appeal._id === a._id ? (
                <div className="mt-3 pt-3 border-t border-zinc-800">
                  <textarea value={reviewReason} onChange={(e) => setReviewReason(e.target.value)} rows={2} placeholder={reviewFor.decision === "approve" ? "Reason for approving (optional, shown on the case log)..." : "Reason for denying (stored on the appeal)..."} className={`${INPUT} mb-2`} />
                  <div className="flex flex-wrap gap-2">
                    <button disabled={busyId === a._id} onClick={submitReview} className={`${BTN} ${reviewFor.decision === "approve" ? BTN_APPROVE : BTN_DENY} px-4 py-2 rounded-xl text-sm`}>{busyId === a._id ? "Working..." : reviewFor.decision === "approve" ? "Confirm approval - lift infraction" : "Confirm denial"}</button>
                    <button disabled={busyId === a._id} onClick={() => { setReviewFor(null); setReviewReason(""); }} className={`${BTN} ${BTN_CANCEL} px-4 py-2 rounded-xl text-sm`}>Cancel</button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-zinc-800">
                  <button disabled={busyId === a._id || (a.infractionStatus && a.infractionStatus !== "active")} title={a.infractionStatus && a.infractionStatus !== "active" ? "This infraction is no longer active, so it cannot be lifted" : "Approve and lift the infraction"} onClick={() => { setReviewFor({ appeal: a, decision: "approve" }); setReviewReason(""); }} className={`${BTN} ${BTN_APPROVE} px-4 py-2 rounded-xl text-sm`}><CheckCircle2 className="w-3.5 h-3.5" /> Approve - lift infraction</button>
                  <button disabled={busyId === a._id} onClick={() => { setReviewFor({ appeal: a, decision: "deny" }); setReviewReason(""); }} className={`${BTN} ${BTN_DENY} px-4 py-2 rounded-xl text-sm`}><Ban className="w-3.5 h-3.5" /> Deny</button>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function DsInfractionsTab({ canManage }) {
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState(null);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = (silent = false) => {
    if (!silent) setLoading(true);
    apiFetch("/api/discord-staff/infractions")
      .then(async (r) => { const d = await r.json().catch(() => null); if (!r.ok) throw new Error(d?.error || `Request failed (${r.status})`); return d; })
      .then((d) => { setRows(Array.isArray(d.infractions) ? d.infractions : []); setStats(d.stats || null); setError(""); })
      .catch((e) => { if (!silent) setError(e.message || "Could not load infractions."); })
      .finally(() => { if (!silent) setLoading(false); });
  };
  useEffect(() => { load(); }, []);
  useRealtime(["infractions"], () => load(true));
  useEffect(() => { const t = setInterval(() => load(true), 60000); return () => clearInterval(t); }, []);

  const endInfraction = async (r, status) => {
    const verb = status === "voided" ? "Void" : status === "lifted" ? "Lift" : "Complete";
    const ok = await confirmAction({
      title: `${verb} Discord Staff infraction DC-${r.caseNumber}?`,
      message: status === "voided"
        ? "This marks the case voided (it stops counting toward the member's record) and restores any Discord Staff roles stripped for it. The log embed in the Discord Staff channel updates too."
        : "This ends the case and restores any Discord Staff roles stripped for it. The log embed in the Discord Staff channel updates too.",
      confirmText: verb,
      danger: status === "voided",
    });
    if (!ok) return;
    try {
      const res = await apiFetch(`/api/discord-staff/infractions/${r._id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      const d = await res.json().catch(() => ({}));
      if (d.success) { notify(`Infraction DC-${r.caseNumber} ${status}.`, "success"); load(); }
      else notify(d.error || "Failed to update infraction", "error");
    } catch (e) { notify(e.message, "error"); }
  };

  const visibleRows = rows.filter((r) => {
    if (statusFilter === "voided") { if (r.status !== "voided") return false; }
    else if (r.status === "voided") return false;
    if (statusFilter && statusFilter !== "voided" && r.status !== statusFilter) return false;
    if (typeFilter && r.type !== typeFilter) return false;
    if (q.trim()) {
      const hay = `${r.caseNumber} dc-${r.caseNumber} ${r.reason || ""} ${r.userId} ${r.userName || ""}`.toLowerCase();
      if (!hay.includes(q.trim().toLowerCase())) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-white font-bold text-lg flex items-center gap-2"><FileWarning className="w-5 h-5 text-orange-400" /> Infractions ({visibleRows.length})</h2>
        <div className="flex flex-wrap gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search reason, case # or member..." className={`${INPUT} !w-56`} />
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className={`${INPUT} !w-40`}><option value="">All types</option>{Object.entries(DS_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={`${INPUT} !w-32`}><option value="">All</option><option value="active">Active</option><option value="completed">Completed</option><option value="lifted">Lifted</option><option value="voided">Voided</option></select>
          {canManage && <button onClick={() => setCreating(true)} className={`${BTN} bg-rose-600 hover:bg-rose-500 text-white px-4 py-2 rounded-xl text-sm`}><Plus className="w-4 h-4" /> New</button>}
        </div>
      </div>
      <p className="text-zinc-600 text-[11px]">Same types and rules as normal staff infractions. Embeds (no banners) go to the Discord Staff log channel and the member is DM'd; full records live here. Suspension / investigation strips Discord Staff roles until the case ends. Demotions swap their Discord Staff rank role - voiding one puts the old rank back. To appeal an infraction, use the Appeal an Infraction button in Appeals &amp; user reports.</p>
      {stats && (
        <div className="flex flex-wrap gap-2">
          {[["Active", stats.active, "text-rose-300 border-rose-500/25 bg-rose-500/10"], ["Completed", stats.completed, "text-emerald-300 border-emerald-500/25 bg-emerald-500/10"], ["Lifted", stats.lifted, "text-amber-300 border-amber-500/25 bg-amber-500/10"], ["Voided", stats.voided, "text-zinc-400 border-zinc-700 bg-zinc-800/60"], ["Total", stats.total, "text-zinc-200 border-white/10 bg-white/5"]].map(([label, val, cls]) => (
            <span key={label} className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border ${cls}`}>{label}: <span className="tabular-nums">{val}</span></span>
          ))}
        </div>
      )}
      {loading ? (
        <p className="text-zinc-500 text-sm italic text-center py-16 border border-dashed border-zinc-800 rounded-xl bg-[#09090b]">Loading infractions...</p>
      ) : error ? (
        <p className="text-rose-400 text-sm text-center py-16 border border-dashed border-zinc-800 rounded-xl bg-[#09090b]">Couldn’t load infractions: {error}</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {visibleRows.length === 0 ? <p className="text-zinc-500 text-sm italic text-center py-16 border border-dashed border-zinc-800 rounded-xl bg-[#09090b] col-span-full">No infractions found.</p> : visibleRows.map((r) => (
            <div key={r._id} className="bg-[#09090b] border border-zinc-800 rounded-xl p-4 hover:border-zinc-700 transition-colors flex flex-col">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-orange-500/10 text-orange-400 border-orange-500/25 uppercase">{r.typeNumber ? `${dsOrdinal(r.typeNumber)} ` : ""}{DS_TYPE_LABELS[r.type] || r.type}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded border bg-zinc-800 text-zinc-300 border-zinc-700">DC-{r.caseNumber}</span>
                  <span className="text-white text-sm font-bold">{r.userName || r.userId}</span>
                </div>
                <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${DS_STATUS_STYLE[r.status] || DS_STATUS_STYLE.active}`}>{r.status}</span>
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
              {r.type === "suspension" && r.endsAt && r.status === "active" && <p className="text-amber-400/90 text-xs mb-2">Suspended until {dsFmtD(r.endsAt)}</p>}
              {r.type === "demotion" && <p className="text-amber-400/90 text-xs mb-2">Demoted: {r.oldRankName || r.oldRankId || "Unknown"} -&gt; {r.newRankName || r.newRankId || "Unknown"}</p>}
              <div className="flex flex-wrap items-center justify-between gap-2 mt-auto pt-3 border-t border-zinc-800/50">
                <p className="text-zinc-600 text-[10px]">{dsFmtD(r.timestamp || r.createdAt)} · by {r.issuerName || r.issuedById}</p>
                {canManage && r.status === "active" && (
                  <div className="flex gap-1.5">
                    {r.type === "investigation" && <button onClick={() => endInfraction(r, "completed")} title="Complete the investigation" className={`${BTN} ${BTN_APPROVE} text-[10px] px-2.5 py-1 rounded-lg`}><CheckCircle2 className="w-3 h-3" /> Complete</button>}
                    <button onClick={() => endInfraction(r, "lifted")} title="Lift early (end it now, case still counts)" className={`${BTN} bg-amber-600 hover:bg-amber-500 text-white text-[10px] px-2.5 py-1 rounded-lg`}>Lift</button>
                    <button onClick={() => endInfraction(r, "voided")} title="Void - as if it never happened" className={`${BTN} ${BTN_DENY} text-[10px] px-2.5 py-1 rounded-lg`}><Ban className="w-3 h-3" /> Void</button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {creating && <DsInfractionModal onClose={() => setCreating(false)} onCreated={load} />}
    </div>
  );
}

function DsInfractionModal({ onClose, onCreated }) {
  const [memberId, setMemberId] = useState("");
  const [memberInfo, setMemberInfo] = useState(null);
  const [rankRoles, setRankRoles] = useState([]);
  const [form, setForm] = useState({ type: "warning", reason: "", durationDays: 3, evidenceUrls: "", newRankId: "" });
  const [evidenceFiles, setEvidenceFiles] = useState([]);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => { apiFetch("/api/discord-staff/rank-roles").then((r) => r.json()).then((d) => Array.isArray(d) && setRankRoles(d.filter(x => RANK_ROLE_IDS.has(x.id)))).catch(() => {}); }, []);

  const uploadEvidence = async (fileList) => {
    // Discord Staff evidence is stored on the dashboard only - files are
    // kept as data URLs on the case and are NEVER uploaded to Discord.
    const files = [...(fileList || [])].filter(Boolean).slice(0, 5 - evidenceFiles.length);
    if (!files.length) return;
    setUploadingEvidence(true);
    try {
      const uploaded = [];
      for (const file of files) {
        if (!/^(image|video)\//.test(file.type || "")) { notify(`"${file.name}" is not an image or video.`, "error"); continue; }
        if (file.size > 2 * 1024 * 1024) { notify(`"${file.name}" is over the 2MB limit - Discord Staff evidence is stored on the dashboard only, so use small screenshots or paste a link for larger files.`, "error"); continue; }
        const dataUrl = await new Promise((resolve, reject) => { const rd = new FileReader(); rd.onload = () => resolve(String(rd.result || "")); rd.onerror = reject; rd.readAsDataURL(file); });
        if (!dataUrl.startsWith("data:")) continue;
        uploaded.push({ name: file.name, url: dataUrl });
      }
      if (uploaded.length) setEvidenceFiles((prev) => [...prev, ...uploaded].slice(0, 5));
    } catch (e) { notify(e.message, "error"); }
    setUploadingEvidence(false);
  };

  const save = async () => {
    setSaving(true);
    try {
      const body = {
        staffId: String(memberId).trim(),
        type: form.type,
        reason: form.reason,
        evidenceUrls: [...evidenceFiles.map((f) => f.url), ...form.evidenceUrls.split(/[\s,]+/).filter(Boolean)].slice(0, 5),
        ...(form.type === "suspension" ? { durationDays: Number(form.durationDays) || 3 } : {}),
        ...(form.type === "demotion" ? { newRankId: form.newRankId } : {}),
      };
      const r = await apiFetch("/api/discord-staff/infractions", { method: "POST", body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      if (d.success) {
        const del = d.delivered || {};
        const failed = d.deliveryErrors && d.deliveryErrors.length ? ` Discord posting failed (${d.deliveryErrors.join(", ")}).` : "";
        notify(`Case DC-${d.infraction.caseNumber} created.${del.announcement ? " Posted to the Discord Staff log channel." : ""}${del.dm ? " Member DM'd." : ""}${failed}`, failed ? "error" : "success");
        onCreated(); onClose();
      } else notify(d.error || "Failed to create infraction", "error");
    } catch (e) { notify(e.message, "error"); }
    setSaving(false);
  };

  return (
    <div className={DS_MODAL_WRAP} onClick={onClose}>
      <div className={DS_MODAL_BOX} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5"><h3 className="text-white font-bold text-lg">New Discord Staff Infraction</h3><button onClick={onClose} className="p-1.5 rounded-md text-zinc-400 hover:text-white"><X className="w-4 h-4" /></button></div>
        <div className="space-y-4">
          <DsMemberVerify memberId={memberId} setMemberId={setMemberId} memberInfo={memberInfo} setMemberInfo={setMemberInfo} />
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Type</label><select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={INPUT}>{Object.entries(DS_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          {form.type === "suspension" && <div><label className="text-zinc-400 text-xs font-bold block mb-2">Suspension length (days, 1-30)</label><input type="number" min="1" max="30" value={form.durationDays} onChange={(e) => setForm({ ...form, durationDays: e.target.value })} className={INPUT} /></div>}
          {form.type === "demotion" && <div><label className="text-zinc-400 text-xs font-bold block mb-2">New rank (must be below their current rank)</label><select value={form.newRankId} onChange={(e) => setForm({ ...form, newRankId: e.target.value })} className={INPUT}><option value="">Select new rank...</option>{rankRoles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>}
          <p className="text-zinc-600 text-[11px] leading-relaxed">Posts a banner-less embed to the Discord Staff log channel and DMs the member - same rules as normal staff infractions. Demotions swap their Discord Staff rank role (no banners, like every Discord Staff embed); voiding a demotion puts their old rank back.</p>
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Reason</label><textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className={`${INPUT} h-24`} /></div>
          <div>
            <label className="text-zinc-400 text-xs font-bold block mb-2">Evidence (proof)</label>
            <label className="flex items-center justify-center gap-2 border border-dashed border-zinc-700 hover:border-rose-500/60 rounded-xl px-3 py-3 text-xs font-bold text-zinc-300 cursor-pointer transition-colors">
              <Upload className="w-4 h-4 text-rose-400" /> {uploadingEvidence ? "Attaching..." : "Attach screenshots / clips (dashboard only)"}
              <input type="file" accept="image/*,video/*" multiple className="hidden" disabled={uploadingEvidence} onChange={(e) => { uploadEvidence(e.target.files); e.target.value = ""; }} />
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
            <input value={form.evidenceUrls} onChange={(e) => setForm({ ...form, evidenceUrls: e.target.value })} placeholder="...or paste proof URLs, comma separated" className={`${INPUT} mt-2`} />
            <p className="text-zinc-600 text-[11px] mt-1.5">Attached files stay on the dashboard only - never uploaded to Discord (max 2MB each, up to 5). Proof links you paste still show in the log embed.</p>
          </div>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className={`${BTN} flex-1 py-2.5 rounded-xl text-sm bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200`}>Cancel</button>
          <button onClick={save} disabled={saving || uploadingEvidence || !memberInfo || !form.reason || (form.type === "demotion" && !form.newRankId)} className={`${BTN} flex-1 py-2.5 rounded-xl text-sm bg-rose-600 hover:bg-rose-500 text-white`}><Save className="w-4 h-4" />{saving ? "Saving..." : "Create"}</button>
        </div>
      </div>
    </div>
  );
}

function DsPromotionsTab({ canManage }) {
  const [rows, setRows] = useState([]);
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = () => {
    setLoading(true);
    apiFetch("/api/discord-staff/promotions")
      .then(async (r) => { const d = await r.json().catch(() => null); if (!r.ok) throw new Error(d?.error || `Request failed (${r.status})`); return d; })
      .then((d) => { setRows(Array.isArray(d) ? d : []); setError(""); })
      .catch((e) => setError(e.message || "Could not load promotions."))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-white font-bold text-lg flex items-center gap-2"><TrendingUp className="w-5 h-5 text-emerald-400" /> Promotions ({rows.length})</h2>
        {canManage && <button onClick={() => setCreating(true)} className={`${BTN} bg-rose-600 hover:bg-rose-500 text-white px-4 py-2 rounded-xl text-sm`}><Plus className="w-4 h-4" /> New promotion</button>}
      </div>
      <p className="text-zinc-600 text-[11px]">Same flow as normal staff promotions: the role is swapped in Discord, a banner-less embed goes to the Discord Staff log channel, the member is DM'd, and the 7-day promotion cooldown applies (Ownership can override).</p>
      {loading ? (
        <p className="text-zinc-500 text-sm italic text-center py-16 border border-dashed border-zinc-800 rounded-xl bg-[#09090b]">Loading promotions...</p>
      ) : error ? (
        <p className="text-rose-400 text-sm text-center py-16 border border-dashed border-zinc-800 rounded-xl bg-[#09090b]">Couldn’t load promotions: {error}</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {rows.length === 0 ? <p className="text-zinc-500 text-sm italic text-center py-16 border border-dashed border-zinc-800 rounded-xl bg-[#09090b] col-span-full">No Discord Staff promotions yet.</p> : rows.map((r) => (
            <div key={r._id} className="bg-[#09090b] border border-zinc-800 rounded-xl p-4 hover:border-zinc-700 transition-colors">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="text-white text-sm font-bold">{r.staffName || r.discordId}</span>
                <span className="text-zinc-500 text-xs">promoted</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-white/5 text-zinc-300 border-white/10">{r.oldRankName || "None"}</span>
                <span className="text-zinc-600">→</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-emerald-500/10 text-emerald-300 border-emerald-500/25">{r.newRankName}</span>
                {r.cooldownOverridden && <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-amber-500/10 text-amber-300 border-amber-500/25">Cooldown overridden</span>}
              </div>
              <p className="text-zinc-400 text-sm mb-2">{r.reason}</p>
              {r.notes && <p className="text-zinc-500 text-xs mb-2">Notes: {r.notes}</p>}
              <p className="text-zinc-600 text-[10px]">{dsFmtD(r.timestamp)} · by {r.promoterName || r.promotedById}</p>
            </div>
          ))}
        </div>
      )}
      {creating && <DsPromotionModal onClose={() => setCreating(false)} onCreated={load} />}
    </div>
  );
}

function DsPromotionModal({ onClose, onCreated }) {
  const [memberId, setMemberId] = useState("");
  const [memberInfo, setMemberInfo] = useState(null);
  const [rankRoles, setRankRoles] = useState([]);
  const [form, setForm] = useState({ newRankId: "", oldRankId: "", reason: "", notes: "" });
  const [saving, setSaving] = useState(false);
  useEffect(() => { apiFetch("/api/discord-staff/rank-roles").then((r) => r.json()).then((d) => Array.isArray(d) && setRankRoles(d.filter(x => RANK_ROLE_IDS.has(x.id)))).catch(() => {}); }, []);
  const save = async () => {
    setSaving(true);
    try {
      const r = await apiFetch("/api/discord-staff/promotions", { method: "POST", body: JSON.stringify({ discordId: String(memberId).trim(), newRankId: form.newRankId, ...(form.oldRankId ? { oldRankId: form.oldRankId } : {}), reason: form.reason, notes: form.notes }) });
      const d = await r.json().catch(() => ({}));
      if (d.success) {
        const failed = d.deliveryErrors && d.deliveryErrors.length ? ` Discord posting failed (${d.deliveryErrors.join(", ")}).` : "";
        notify(`Promoted to ${d.promotion.newRankName}.${d.announced ? " Posted to the Discord Staff log channel." : ""}${d.dmDelivered ? " Member DM'd." : ""}${failed}`, failed ? "error" : "success");
        onCreated(); onClose();
      } else notify(d.error || "Failed to create promotion", "error");
    } catch (e) { notify(e.message, "error"); }
    setSaving(false);
  };
  return (
    <div className={DS_MODAL_WRAP} onClick={onClose}>
      <div className={DS_MODAL_BOX} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5"><h3 className="text-white font-bold text-lg">New Discord Staff Promotion</h3><button onClick={onClose} className="p-1.5 rounded-md text-zinc-400 hover:text-white"><X className="w-4 h-4" /></button></div>
        <div className="space-y-4">
          <DsMemberVerify memberId={memberId} setMemberId={setMemberId} memberInfo={memberInfo} setMemberInfo={setMemberInfo} />
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">New rank</label><select value={form.newRankId} onChange={(e) => setForm({ ...form, newRankId: e.target.value })} className={INPUT}><option value="">Select new rank...</option>{rankRoles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Previous rank <span className="text-zinc-600 font-normal">(blank = auto-detect from their current Discord Staff roles)</span></label><select value={form.oldRankId} onChange={(e) => setForm({ ...form, oldRankId: e.target.value })} className={INPUT}><option value="">Auto-detect</option>{rankRoles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Reason</label><textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className={`${INPUT} h-24`} placeholder="Why are they being promoted?" /></div>
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Notes <span className="text-zinc-600 font-normal">(optional)</span></label><input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={INPUT} placeholder="Anything else worth recording..." /></div>
          <p className="text-zinc-600 text-[11px] leading-relaxed">Swaps the role in Discord immediately, posts a banner-less embed to the Discord Staff log channel and DMs the member. 7-day cooldown between promotions (Ownership can override).</p>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className={`${BTN} flex-1 py-2.5 rounded-xl text-sm bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200`}>Cancel</button>
          <button onClick={save} disabled={saving || !memberInfo || !form.newRankId || !form.reason} className={`${BTN} flex-1 py-2.5 rounded-xl text-sm bg-rose-600 hover:bg-rose-500 text-white`}><Save className="w-4 h-4" />{saving ? "Saving..." : "Promote"}</button>
        </div>
      </div>
    </div>
  );
}

function DsBanRequestsTab({ onChanged }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState(null);
  const load = () => {
    setLoading(true);
    apiFetch("/api/discord-staff/ban-requests")
      .then(async (r) => { const d = await r.json().catch(() => null); if (!r.ok) throw new Error(d?.error || `Request failed (${r.status})`); return d; })
      .then((d) => { setRows(Array.isArray(d.requests) ? d.requests : []); setError(""); })
      .catch((e) => setError(e.message || "Could not load ban requests."))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);
  const visible = rows.filter((r) => {
    if (!q.trim()) return true;
    const hay = `${r.caseId} ${r.userId} ${r.targetName || ""} ${r.reason || ""} ${r.requestedByName || ""}`.toLowerCase();
    return hay.includes(q.trim().toLowerCase());
  });
  const decide = async (req, decision) => {
    const reason = await promptAction(decision === "approve"
      ? { title: "Approve ban request", message: `Approve the ban for ${req.targetName || req.userId} (Case ${req.caseId})? They get the ban DM with the appeals link first, then they are banned - exactly like the bot. Enter the official ban reason:`, placeholder: "Official reason for this ban...", confirmText: "Approve & ban", required: true, danger: true }
      : { title: "Deny ban request", message: `Deny the ban request for ${req.targetName || req.userId} (Case ${req.caseId})? The case is removed and the Discord embed is updated. Enter the reason for denial:`, placeholder: "Reason this ban request is being denied...", confirmText: "Deny request", required: true, danger: true });
    if (!reason) return;
    try {
      const r = await apiFetch(`/api/discord-staff/ban-requests/${encodeURIComponent(req.caseId)}/decide`, { method: "POST", body: JSON.stringify({ decision, reason }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.success) { notify(d.error || "Could not decide this ban request.", "error"); return; }
      notify(decision === "approve" ? `Case ${req.caseId} approved - user banned (DM sent first).` : `Case ${req.caseId} denied.`, "success");
      setSelected(null);
      load();
      if (onChanged) onChanged();
    } catch (e) { notify(e.message, "error"); }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-white font-bold text-lg flex items-center gap-2 flex-wrap"><ShieldAlert className="w-5 h-5 text-rose-400" /> Ban requests ({visible.length})</h2>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search user, case ID or reason..." className={`${INPUT} !w-64`} />
      </div>
      <p className="text-zinc-600 text-[11px]">Submitted in Discord via <span className="text-zinc-400">/ban-request</span>. Approving DMs the user the ban notice with the appeals link, then bans them, and edits the Discord embed - same as the bot buttons. Denying removes the case and updates the embed.</p>
      {loading ? (
        <p className="text-zinc-500 text-sm italic text-center py-16 border border-dashed border-zinc-800 rounded-xl bg-[#09090b]">Loading ban requests...</p>
      ) : error ? (
        <p className="text-rose-400 text-sm text-center py-16 border border-dashed border-zinc-800 rounded-xl bg-[#09090b]">Couldn’t load ban requests: {error}</p>
      ) : (
        <div className="space-y-2.5">
          {visible.length === 0 ? <p className="text-zinc-500 text-sm italic text-center py-16 border border-dashed border-zinc-800 rounded-xl bg-[#09090b]">No pending ban requests.</p> : visible.map((r) => (
            <div key={r.caseId} className="bg-[#09090b] border border-zinc-800 rounded-xl p-4 hover:border-zinc-700 transition-colors flex flex-wrap items-center gap-3">
              {r.targetAvatar && <img src={r.targetAvatar} alt="" className="w-11 h-11 rounded-full border border-white/10 shrink-0" loading="lazy" />}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-white text-sm font-bold truncate">{r.targetName || r.userId}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded border bg-zinc-800 text-zinc-300 border-zinc-700">{r.caseId}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded border uppercase bg-amber-500/10 text-amber-400 border-amber-500/25">Pending</span>
                  {!r.messageFound && <span className="text-[10px] font-bold px-2 py-0.5 rounded border uppercase bg-rose-500/10 text-rose-400 border-rose-500/25" title="Its Discord message could not be located - decide in Discord">Not in channel scan</span>}
                </div>
                <p className="text-zinc-400 text-sm mt-1 break-words">{r.reason}</p>
                <p className="text-zinc-600 text-[10px] mt-1">{dsFmtD(r.timestamp)} · requested by {r.requestedByName || r.requestedById || "unknown"} · <span className="font-mono">{r.userId}</span></p>
              </div>
              <button onClick={() => setSelected(r)} className={`${BTN} bg-rose-600 hover:bg-rose-500 text-white px-4 py-2 rounded-xl text-xs shrink-0`}>Review</button>
            </div>
          ))}
        </div>
      )}
      {selected && <DsBanRequestModal req={selected} onClose={() => setSelected(null)} onDecide={decide} />}
    </div>
  );
}

function DsBanRequestModal({ req, onClose, onDecide }) {
  const [infoOpen, setInfoOpen] = useState(false);
  const [info, setInfo] = useState(null);
  const [infoLoading, setInfoLoading] = useState(false);
  const [infoError, setInfoError] = useState("");
  const [deciding, setDeciding] = useState(false);
  const loadInfo = async () => {
    setInfoOpen(true);
    if (info || infoLoading) return;
    setInfoLoading(true); setInfoError("");
    try {
      const r = await apiFetch(`/api/discord-staff/lookup?userId=${encodeURIComponent(req.userId)}`);
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { setInfoError(d.error || "User info failed to load."); return; }
      setInfo(d);
    } catch (e) { setInfoError(e.message || "User info failed to load."); }
    finally { setInfoLoading(false); }
  };
  const doDecide = async (decision) => { setDeciding(true); await onDecide(req, decision); setDeciding(false); };
  return (
    <div className={DS_MODAL_WRAP} onClick={onClose}>
      <div className="bg-[#18181b] border border-zinc-800 rounded-2xl p-6 w-full max-w-2xl shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            {req.targetAvatar && <img src={req.targetAvatar} alt="" className="w-12 h-12 rounded-full border border-white/10" />}
            <div className="min-w-0">
              <h3 className="text-white font-extrabold truncate">{req.targetName || req.userId}</h3>
              <p className="text-zinc-500 text-xs font-mono">{req.userId} · Case <span className="text-zinc-300">{req.caseId}</span></p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md text-zinc-400 hover:text-white shrink-0"><X className="w-4 h-4" /></button>
        </div>
        <div className="space-y-1.5 text-sm mb-4">
          <p className="text-zinc-400">Requested by: <span className="text-zinc-100 font-bold">{req.requestedByName || req.requestedById || "unknown"}</span></p>
          <p className="text-zinc-400">Submitted: <span className="text-zinc-100 font-bold">{dsFmtD(req.timestamp)}</span></p>
          <p className="text-zinc-400">Submitted reason:</p>
          <p className="text-zinc-200 text-sm bg-white/[0.03] border border-white/[0.06] rounded-xl p-3 whitespace-pre-wrap break-words">"{req.reason}"</p>
        </div>
        {req.evidenceUrl && (
          <div className="mb-4">
            <p className="text-zinc-400 text-xs font-bold mb-2">Evidence</p>
            <a href={req.evidenceUrl} target="_blank" rel="noopener noreferrer" className="block rounded-xl overflow-hidden border border-white/10 hover:border-rose-500/50 transition-colors">
              <img src={req.evidenceUrl} alt="Ban request evidence" className="w-full max-h-80 object-contain bg-black/40" loading="lazy" />
            </a>
          </div>
        )}
        {!infoOpen ? (
          <button onClick={loadInfo} className={`${BTN} bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 px-4 py-2 rounded-xl text-xs mb-4`}><UserRound className="w-3.5 h-3.5" /> User info</button>
        ) : (
          <div className="border border-white/10 rounded-2xl p-4 mb-4 bg-black/30">
            <p className="text-zinc-300 text-xs font-black uppercase tracking-widest mb-3">User info</p>
            {infoLoading ? <p className="text-zinc-500 text-sm italic">Loading user info...</p> : infoError ? <p className="text-rose-400 text-sm">{infoError}</p> : info && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div><p className="text-zinc-600 text-[10px] font-bold uppercase tracking-wider">Username</p><p className="text-zinc-100 font-bold break-words">{info.user?.globalName || info.user?.username || "-"}{info.user?.username ? <span className="text-zinc-500 font-normal"> @{info.user.username}</span> : null}</p></div>
                  <div><p className="text-zinc-600 text-[10px] font-bold uppercase tracking-wider">Account created</p><p className="text-zinc-100 font-bold">{info.accountCreatedAt ? new Date(info.accountCreatedAt).toLocaleDateString() : "-"}</p></div>
                  <div><p className="text-zinc-600 text-[10px] font-bold uppercase tracking-wider">Joined server</p><p className="text-zinc-100 font-bold">{info.member?.inGuild ? (info.member.joinedAt ? new Date(info.member.joinedAt).toLocaleDateString() : "Yes") : <span className="text-amber-300">Not in this server</span>}</p></div>
                  <div><p className="text-zinc-600 text-[10px] font-bold uppercase tracking-wider">Messages tracked</p><p className="text-zinc-100 font-bold tabular-nums">{Number(info.messageCount) || 0}</p></div>
                  <div><p className="text-zinc-600 text-[10px] font-bold uppercase tracking-wider">Roblox linked</p><p className="text-zinc-100 font-bold break-words">{info.verification?.robloxUsername || info.verification?.robloxId || "None"}</p></div>
                  <div><p className="text-zinc-600 text-[10px] font-bold uppercase tracking-wider">Prior appeals</p><p className="text-zinc-100 font-bold tabular-nums">{(info.appeals || []).length}</p></div>
                </div>
                {info.member?.roleNames?.length > 0 && (
                  <div>
                    <p className="text-zinc-600 text-[10px] font-bold uppercase tracking-wider mb-1.5">Roles held ({info.member.roleNames.length})</p>
                    <div className="flex flex-wrap gap-1.5">{info.member.roleNames.map((n) => <span key={n} className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 text-zinc-200">{n}</span>)}</div>
                  </div>
                )}
                {info.blacklist && <p className="text-rose-300 text-xs bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2">Ticket blacklisted{info.blacklist.reason ? `: ${info.blacklist.reason}` : ""}</p>}
                {(info.erlcBans || []).length > 0 && <p className="text-amber-300 text-xs bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2">Active ER:LC ban{(info.erlcBans || []).length > 1 ? "s" : ""}: {info.erlcBans.map((b) => b.punishmentId).join(", ")}</p>}
                <div>
                  <p className="text-zinc-600 text-[10px] font-bold uppercase tracking-wider mb-1.5">Mod cases ({(info.modCases || []).length})</p>
                  {(info.modCases || []).length === 0 ? <p className="text-zinc-500 text-sm italic">No mod cases on record.</p> : (
                    <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                      {(info.modCases || []).slice(0, 8).map((c, i) => (
                        <div key={c.caseId + "-" + i} className="bg-white/[0.03] border border-white/[0.06] rounded-lg px-3 py-2 text-xs">
                          <span className="font-mono text-zinc-200 font-bold">{c.caseId}</span> <span className="text-rose-300 font-bold uppercase">{c.action}</span><span className="text-zinc-600"> · {dsFmtD(c.timestamp)}</span>
                          <p className="text-zinc-400 mt-0.5 break-words">{c.reason}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-2.5">
          <button onClick={() => doDecide("approve")} disabled={deciding} className={`${BTN} bg-emerald-600 hover:bg-emerald-500 text-white px-5 py-2.5 rounded-xl text-sm flex-1`}><CheckCircle2 className="w-4 h-4" /> Approve &amp; ban</button>
          <button onClick={() => doDecide("deny")} disabled={deciding} className={`${BTN} bg-rose-600 hover:bg-rose-500 text-white px-5 py-2.5 rounded-xl text-sm flex-1`}><Ban className="w-4 h-4" /> Deny request</button>
          <button onClick={onClose} disabled={deciding} className={`${BTN} bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 px-5 py-2.5 rounded-xl text-sm`}>Close</button>
        </div>
        {!req.messageFound && <p className="text-amber-300/90 text-xs mt-3">Note: this request's Discord message couldn't be located in the channel scan, so deciding here will be refused - decide it in Discord instead.</p>}
      </div>
    </div>
  );
}
