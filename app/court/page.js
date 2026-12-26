"use client";
import { useEffect, useState } from "react";
import { Gavel, Check, X, RefreshCw, Scale } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction, promptAction } from "@/lib/dialog";
import CourtCases from "@/components/CourtCases";
import CivilCourt from "@/components/CivilCourt";
import MyWarrants from "@/components/MyWarrants";
import DistrictAttorney from "@/components/DistrictAttorney";
import CourtCalendar from "@/components/CourtCalendar";
import CourtAppeals from "@/components/CourtAppeals";
import ProbationTracking from "@/components/ProbationTracking";
import RestitutionOrders from "@/components/RestitutionOrders";
import DefendantPortal from "@/components/DefendantPortal";
import JurySelection from "@/components/JurySelection";
import CourtTranscripts from "@/components/CourtTranscripts";
import CourtVerdict from "@/components/CourtVerdict";
import { getSuggestion } from "@/lib/arkansasLaw";

import Select from "@/components/Select";
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-rose-500/50 placeholder:text-zinc-600";
const CHARGES = [
  "Failure to appear", "Evading arrest", "Resisting arrest", "Assault on an officer", "Felony speeding", "Reckless driving", "DUI", "Criminal mischief", "Disorderly conduct",
  "Aggravated assault (Ark. Code 5-13-204)", "Battery 2nd degree (5-13-202)", "Battery 3rd degree (5-13-203)", "Terroristic threatening (5-13-301)",
  "Robbery (5-12-102)", "Aggravated robbery (5-12-103)", "Theft of property (5-36-103)", "Theft by receiving (5-36-106)", "Burglary (5-39-201)", "Residential burglary (5-39-201)",
  "Criminal trespass (5-39-203)", "Breaking or entering (5-39-202)", "Arson (5-38-301)", "Criminal mischief 1st (5-38-203)",
  "Possession of controlled substance (5-64-401)", "Possession with intent to deliver (5-64-401)", "Delivery of controlled substance (5-64-401)", "DWI (5-65-103)",
  "Public intoxication (5-71-212)", "Disorderly conduct (5-71-207)", "Obstructing governmental operations (5-54-102)", "Fleeing (5-54-125)",
  "Kidnapping (5-11-102)", "False imprisonment (5-11-103)", "Endangering welfare of minor (5-27-205)", "Domestic battery (5-26-303)",
  "Stalking (5-71-229)", "Harassment (5-71-208)", "Terroristic act (5-13-310)", "Murder 1st degree (5-10-102)", "Murder 2nd degree (5-10-103)",
  "Manslaughter (5-10-104)", "Negligent homicide (5-10-105)", "Other"
];

export default function CourtPage() {
  const [cadJob, setCadJob] = useState(null);
  useEffect(() => { try { const r = localStorage.getItem("aksrp-cad-character"); if (r) setCadJob(JSON.parse(r)?.job || null); } catch {} }, []);
  const canSeeTranscripts = cadJob === "judge" || cadJob === "lawyer" || cadJob === "district_attorney" || cadJob === "das_office";
  const isJudge = cadJob === "judge";
  const isDA = cadJob === "district_attorney" || cadJob === "das_office";
  const isLawyer = cadJob === "lawyer";
  const isStaff = isJudge || isDA || isLawyer;
  const [pending, setPending] = useState([]);
  const [history, setHistory] = useState([]);
  const [notJudge, setNotJudge] = useState(false);
  const [courtInSession, setCourtInSession] = useState(false);
  const [courtTab, setCourtTab] = useState("criminal");
  useEffect(() => { try { setCourtInSession(localStorage.getItem("aksrp-court-session") === "1"); } catch {} }, []);
  function toggleCourtSession() { const next = !courtInSession; setCourtInSession(next); try { localStorage.setItem("aksrp-court-session", next ? "1" : "0"); } catch {} notify(next ? "Court is now in session." : "Court is now out of session."); }
  const [loading, setLoading] = useState(true);
  const [sel, setSel] = useState({}); // warrantId -> {charge, minutes}
  const [division, setDivision] = useState("le");
  const [backlog, setBacklog] = useState(null);

  const load = async (div = division) => {
    setLoading(true);
    try {
      const [p, h, b] = await Promise.all([
        apiFetch(`/api/cad/warrants/pending?division=${div}`).then((r) => r.json()).catch(() => ({})),
        apiFetch(`/api/cad/warrants?division=${div}&status=history`).then((r) => r.json()).catch(() => ({})),
        apiFetch(`/api/cad/court/backlog?division=${div}`).then((r) => r.json()).catch(() => ({})),
      ]);
      if (p.error || b.error) { setNotJudge(true); setPending([]); setBacklog(null); }
      else { setNotJudge(false); setPending(p.warrants || []); setBacklog(b); }
      setHistory(h.warrants || []);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [division]);
  useAutoRefresh(["court"], () => load(), 30000);

  async function decide(w, decision) {
    const charge = sel[w._id]?.charge || "";
    const minutes = Number(sel[w._id]?.minutes || 0);
    let reason = "";
    if (decision === "deny") {
      reason = await promptAction({ title: `Deny warrant - ${w.subjectName}?`, message: "The requesting officer gets this reason by DM.", placeholder: "Reason for denying...", confirmText: "Deny warrant", danger: true, required: true });
      if (!reason) return;
    } else {
      const ok = await confirmAction({ title: `Sign warrant - ${w.subjectName}?`, message: minutes > 0 ? `It becomes active now and ${w.subjectName} is sentenced to ${minutes} minute(s) in jail (${charge || w.reason || "court sentence"}).` : "It becomes active immediately on calls and record checks.", confirmText: "Sign warrant" });
      if (!ok) return;
    }
    const res = await apiFetch(`/api/cad/warrants/${w._id}/sign`, { method: "PATCH", body: JSON.stringify({ decision, reason, charge, sentenceMinutes: minutes, hearingAt: sel[w._id]?.hearing ? new Date(sel[w._id].hearing).toISOString() : null, notes: sel[w._id]?.notes || null }) });
    const d = await res.json().catch(() => ({}));
    if (d.error) return notify(d.error, "error");
    notify(decision === "deny" ? "Warrant denied - officer DM'd." : d.sentence ? `Warrant signed - ${w.subjectName} jailed for ${minutes} minute(s).` : "Warrant signed and active.");
    load();
  }

  async function setHearing(w) {
    const v = sel[w._id]?.hearing || "";
    if (!v) return notify("Pick a hearing date/time first.", "error");
    const res = await apiFetch(`/api/cad/warrants/${w._id}/hearing`, { method: "PATCH", body: JSON.stringify({ hearingAt: new Date(v).toISOString() }) });
    const d = await res.json().catch(() => ({}));
    if (d.error) return notify(d.error, "error");
    notify(`Hearing set for ${w.subjectName} - they get a DM reminder.`);
    load();
  }

  async function clearHearing(w) {
    const res = await apiFetch(`/api/cad/warrants/${w._id}/hearing`, { method: "PATCH", body: JSON.stringify({ hearingAt: null }) });
    const d = await res.json().catch(() => ({}));
    if (d.error) return notify(d.error, "error");
    notify(`Hearing cleared for ${w.subjectName}.`);
    load();
  }

  const backlogRow = (w, tone) => (
    <div key={w._id} className={`flex flex-wrap items-center gap-2 bg-black/40 rounded-xl px-3.5 py-2.5 border ${tone}`}>
      <div className="flex-1 min-w-[190px]">
        <p className="text-white text-sm font-extrabold">{w.subjectName}</p>
        <p className="text-zinc-500 text-[11px]">{w.issuedByName ? `Requested by ${w.issuedByName} \u00b7 ` : ""}{w.createdAt ? new Date(w.createdAt).toLocaleDateString() : ""}{w.reason ? ` \u00b7 ${w.reason}` : ""}</p>
      </div>
      {w.hearingAt ? <span className="text-[11px] font-bold text-violet-300 flex items-center gap-1"><Scale className="w-3.5 h-3.5" /> {new Date(w.hearingAt).toLocaleString()}</span> : <span className="text-[11px] font-bold text-zinc-500">No hearing scheduled</span>}
      {w.expiresAt && <span className="text-[11px] text-zinc-500">expires {new Date(w.expiresAt).toLocaleDateString()}</span>}
      <span className="flex items-center gap-1.5 ml-auto">
        <input type="datetime-local" value={sel[w._id]?.hearing || ""} onChange={(e) => setSel({ ...sel, [w._id]: { ...sel[w._id], hearing: e.target.value } })} className="bg-[#09090b] border border-zinc-800 rounded-lg px-2 py-1 text-zinc-100 text-xs" />
        <button onClick={() => setHearing(w)} className="px-2 py-1 rounded-lg bg-violet-600/80 hover:bg-violet-500 text-white text-[11px] font-bold">Set hearing</button>
        {w.hearingAt && <button onClick={() => clearHearing(w)} className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 text-[11px] font-bold">Clear</button>}
      </span>
    </div>
  );
  const backlogSection = (title, list, tone, empty) => (
    <div className="space-y-2">
      <h3 className="text-white text-sm font-extrabold">{title} ({list.length})</h3>
      {list.length === 0 ? <p className="text-zinc-600 text-xs italic">{empty}</p> : list.map((w) => backlogRow(w, tone))}
    </div>
  );

  return (
    <div className={`space-y-6 animate-fade-in max-w-4xl relative rounded-2xl p-1 ${courtInSession ? "ring-2 ring-emerald-500/40" : "ring-1 ring-zinc-800/60"}`}>
      <div className="absolute inset-0 -z-10 opacity-40 pointer-events-none rounded-3xl" style={{background:"radial-gradient(ellipse at top, #7f1d1d 0%, #1c1917 50%, #09090b 100%)"}} />
      <div className="absolute inset-0 -z-10 opacity-20 pointer-events-none" style={{backgroundImage:"repeating-linear-gradient(45deg, transparent 0 12px, rgba(255,255,255,0.04) 12px 13px)"}} />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-48 -z-10 opacity-30 pointer-events-none blur-3xl" style={{background:"radial-gradient(circle, #f59e0b 0%, transparent 70%)"}} />
      <img src="https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/Courtroom_interior.jpg/1280px-Courtroom_interior.jpg" alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} className="absolute inset-0 -z-10 w-full h-full object-cover opacity-[0.18] pointer-events-none" />
      <svg className="absolute inset-0 -z-10 w-full h-full opacity-[0.07] pointer-events-none" viewBox="0 0 800 400" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="320" width="800" height="80" fill="#5c3a1e" />
        <rect x="320" y="200" width="160" height="120" fill="#3f2a14" />
        <rect x="300" y="180" width="200" height="20" fill="#7c5a2e" />
        <rect x="100" y="120" width="40" height="200" fill="#3f2a14" />
        <rect x="660" y="120" width="40" height="200" fill="#3f2a14" />
        <rect x="60" y="100" width="60" height="20" fill="#7c5a2e" />
        <rect x="680" y="100" width="60" height="20" fill="#7c5a2e" />
        <circle cx="400" cy="100" r="30" fill="none" stroke="#f59e0b" strokeWidth="2" />
        <text x="400" y="108" textAnchor="middle" fill="#f59e0b" fontSize="14" fontFamily="Georgia, serif">AR</text>
      </svg>
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <p className="text-[10px] font-bold tracking-[0.3em] text-amber-300/80 uppercase mb-1" style={{fontFamily:"Georgia, serif"}}>State of Arkansas · {division.toUpperCase()} Division Court</p>
          <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight flex items-center gap-3" style={{fontFamily:"Georgia, serif"}}><Gavel className="w-8 h-8 text-amber-400" /> Courtroom</h1>
          <div className={`mt-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold border ${courtInSession ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" : "bg-zinc-500/15 text-zinc-400 border-zinc-500/30"}`}>
            <span className={`w-2 h-2 rounded-full ${courtInSession ? "bg-emerald-400 animate-pulse" : "bg-zinc-500"}`} />
            {courtInSession ? "Court in session" : "Court not in session"}
          </div>
          <p className="text-zinc-400 mt-1">Warrant requests from LEO land here for a judge&apos;s signature. Signing can include charges and an immediate jail sentence.</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={division} onChange={(v) => setDivision(v)} className={`${INPUT} w-full sm:max-w-[190px]`}>
            <option value="le">Law Enforcement court</option>
            <option value="fd">Fire / EMS court</option>
            <option value="dot">DOT court</option>
          </Select>
          <button onClick={() => { const next = !courtInSession; setCourtInSession(next); try { localStorage.setItem("aksrp-court-session", next ? "1" : "0"); } catch {} notify(next ? "Court is now in session." : "Court is now out of session."); }} className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-bold min-h-[44px] ${courtInSession ? "bg-emerald-600/80 hover:bg-emerald-500 border-emerald-500/50 text-white" : "bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-zinc-300"}`}>{courtInSession ? "End session" : "Start session"}</button>
          <button onClick={() => load()} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-bold"><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
        </div>
      </div>

      {courtInSession && (
        <div className="relative overflow-hidden rounded-2xl border border-amber-500/40 bg-gradient-to-br from-amber-900/30 via-zinc-900 to-zinc-950 p-5 flex flex-wrap items-center gap-4 shadow-[0_0_40px_rgba(245,158,11,0.15)]">
          <div className="absolute -top-6 -right-6 w-32 h-32 rounded-full bg-amber-500/10 blur-2xl pointer-events-none" />
          <div className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_12px_rgba(52,211,153,0.8)]" />
            <Gavel className="w-8 h-8 text-amber-300" />
          </div>
          <div className="flex-1 min-w-[200px]">
            <p className="text-amber-200 text-lg font-extrabold tracking-tight">COURT IN SESSION</p>
            <p className="text-zinc-300 text-xs">Arkansas State Roleplay · {division.toUpperCase()} Division · Active docket. Verdicts rendered here apply to the defendant's record.</p>
          </div>
          <button onClick={toggleCourtSession} className="px-4 py-2 rounded-xl bg-red-600/80 hover:bg-red-500 text-white text-xs font-bold border border-red-500/50">End session</button>
        </div>
      )}

      {notJudge ? (
        <div className="card p-5 text-zinc-400 text-sm">Only characters with the <span className="text-zinc-100 font-bold">Judge</span> job (or LE heads / management) can access the court docket. Apply for Judge on the <a href="/licenses" className="text-rose-300 font-bold hover:underline">Licenses page</a> - staff approve applications.</div>
      ) : (
        <div className="card p-5 space-y-3">
          <h2 className="text-white font-extrabold">Waiting for signature ({pending.length})</h2>
          {loading ? <p className="text-zinc-500 text-sm italic">Loading docket...</p> : pending.length === 0 ? (
            <p className="text-zinc-500 text-sm italic">No warrant requests waiting. LEO can request warrants from the Record check panel on the LEO CAD board.</p>
          ) : pending.map((w) => (
            <div key={w._id} className="bg-black/40 border border-red-500/20 rounded-xl p-4 space-y-3">
              <div>
                <p className="text-white font-extrabold">{w.subjectName}</p>
                <p className="text-zinc-500 text-xs">Requested by {w.issuedByName || "-"} · {w.createdAt ? new Date(w.createdAt).toLocaleString() : ""}{w.reason ? ` · ${w.reason}` : ""}</p>
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                <Select value={sel[w._id]?.charge || ""} onChange={(v) => setSel({ ...sel, [w._id]: { ...sel[w._id], charge: v } })} className={`${INPUT} w-full sm:max-w-[220px]`}>
                  <option value="">Charge (optional)...</option>
                  {CHARGES.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
                {sel[w._id]?.charge && getSuggestion(sel[w._id].charge) && (
                  <span className="text-[10px] text-violet-300 font-bold bg-violet-500/10 border border-violet-500/30 rounded-lg px-2 py-1">Ark. {getSuggestion(sel[w._id].charge).statute} · {getSuggestion(sel[w._id].charge).class} · Suggested: {getSuggestion(sel[w._id].charge).minMonths}-{getSuggestion(sel[w._id].charge).maxMonths}m jail · Fine up to ${getSuggestion(sel[w._id].charge).fine.toLocaleString()}</span>
                )}
                <input value={sel[w._id]?.minutes || ""} onChange={(e) => setSel({ ...sel, [w._id]: { ...sel[w._id], minutes: e.target.value.replace(/[^\d]/g, "").slice(0, 5) } })} inputMode="numeric" placeholder="Sentence (minutes, 0 = none)" className={`${INPUT} w-full sm:max-w-[210px]`} />
                {sel[w._id]?.charge && getSuggestion(sel[w._id].charge) && (
                  <button onClick={() => { const s = getSuggestion(sel[w._id].charge); setSel({ ...sel, [w._id]: { ...sel[w._id], minutes: String(Math.round((s.minMonths + s.maxMonths) / 2)) } }); }} className="px-2 py-1 rounded-lg bg-violet-600/80 hover:bg-violet-500 text-white text-[10px] font-bold" title="Auto-fill suggested sentence (midpoint of Arkansas range)">Auto-suggest</button>
                )}
                <input type="datetime-local" value={sel[w._id]?.hearing || ""} onChange={(e) => setSel({ ...sel, [w._id]: { ...sel[w._id], hearing: e.target.value } })} className={`${INPUT} w-full sm:max-w-[220px]`} title="Court hearing date/time (optional)" />
                <input value={sel[w._id]?.notes || ""} onChange={(e) => setSel({ ...sel, [w._id]: { ...sel[w._id], notes: e.target.value } })} placeholder="Judge notes / evidence" className={`${INPUT} w-full sm:max-w-[220px]`} />
                <button onClick={() => decide(w, "sign")} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600/80 hover:bg-emerald-500 text-white text-xs font-bold"><Check className="w-3.5 h-3.5" /> Sign warrant</button>
                <button onClick={() => decide(w, "deny")} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-600/80 hover:bg-red-500 text-white text-xs font-bold"><X className="w-3.5 h-3.5" /> Deny</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {!notJudge && backlog && (
        <div className="card p-5 space-y-4">
          <div>
            <h2 className="text-white font-extrabold">Court backlog</h2>
            <div className="flex flex-wrap gap-1.5 mt-2">
              <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-zinc-200">Pending signature {backlog.counts?.pending ?? 0}</span>
              <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-violet-500/15 border border-violet-500/30 text-violet-200">Upcoming hearings {backlog.counts?.upcoming ?? 0}</span>
              <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-200">Overdue hearings {backlog.counts?.overdue ?? 0}</span>
              <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-zinc-300">No hearing {backlog.counts?.noHearing ?? 0}</span>
              <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-200">Expiring ≤72h {backlog.counts?.expiring ?? 0}</span>
              <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-zinc-300">Active warrants {backlog.counts?.active ?? 0}</span>
            </div>
          </div>
          {backlogSection("Overdue hearings", backlog.overdueHearings || [], "border-rose-500/30", "Nothing overdue - every scheduled hearing is upcoming or cleared.")}
          {backlogSection("Upcoming hearings", backlog.upcomingHearings || [], "border-violet-500/25", "No hearings scheduled.")}
          {backlogSection("Active warrants without a hearing", backlog.activeNoHearing || [], "border-white/10", "Every active warrant has a hearing date.")}
          {backlogSection("Expiring within 72 hours", backlog.expiringSoon || [], "border-amber-500/30", "No warrants expire soon.")}
        </div>
      )}

      <div className="card p-5 space-y-3">
        <h2 className="text-white font-extrabold">Decided warrants</h2>
        {history.length === 0 ? <p className="text-zinc-500 text-sm italic">Nothing decided yet.</p> : history.map((w) => (
          <div key={w._id} className="flex flex-wrap items-center gap-2 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5">
            <span className={`text-[10px] font-bold uppercase rounded-full border px-1.5 py-0.5 ${w.status === "denied" ? "bg-red-500/15 text-red-300 border-red-500/30" : w.status === "expired" ? "bg-amber-500/15 text-amber-300 border-amber-500/30" : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"}`}>{w.status === "denied" ? "Denied" : w.status === "expired" ? "Expired" : "Signed"}</span>
            <span className="text-white text-sm font-bold">{w.subjectName}</span>
            <span className="text-zinc-500 text-xs">{w.status === "denied" ? w.denyReason || "No reason given" : w.reason || "Signed"}</span>
            {w.hearingAt && <span className="text-[11px] font-bold text-violet-300 flex items-center gap-1"><Scale className="w-3.5 h-3.5" /> Hearing {new Date(w.hearingAt).toLocaleString()}</span>}
            {w.status === "active" && w.expiresAt && <span className="text-[11px] text-zinc-500">expires {new Date(w.expiresAt).toLocaleDateString()}</span>}
            {w.status === "active" && (
              <span className="flex items-center gap-1.5 ml-auto">
                <input type="datetime-local" value={sel[w._id]?.hearing || ""} onChange={(e) => setSel({ ...sel, [w._id]: { ...sel[w._id], hearing: e.target.value } })} className="bg-[#09090b] border border-zinc-800 rounded-lg px-2 py-1 text-zinc-100 text-xs" />
                <button onClick={() => setHearing(w)} className="px-2 py-1 rounded-lg bg-violet-600/80 hover:bg-violet-500 text-white text-[11px] font-bold">Set hearing</button>
              </span>
            )}
            <span className="text-zinc-600 text-[11px]">by {w.signedByName || "-"} · {w.signedAt ? new Date(w.signedAt).toLocaleString() : ""}</span>
            <CourtVerdict warrant={w} charge={sel[w._id]?.charge || w.reason} onLogged={() => load()} />
          </div>
        ))}
      </div>

      <div className="relative">
        <div className="flex gap-2 mb-3 overflow-x-auto pb-2 scrollbar-thin" style={{scrollbarWidth:'thin'}}>
          <span className="sr-only">Court sections</span>
        <button onClick={() => setCourtTab("criminal")} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${courtTab === "criminal" ? "bg-rose-600/80 text-white" : "bg-zinc-900 text-zinc-300 border border-zinc-800"}`}>Criminal court</button>
        <button onClick={() => setCourtTab("civil")} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${courtTab === "civil" ? "bg-violet-600/80 text-white" : "bg-zinc-900 text-zinc-300 border border-zinc-800"}`}>Civil court</button>
        <button onClick={() => setCourtTab("mywarrants")} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${courtTab === "mywarrants" ? "bg-sky-600/80 text-white" : "bg-zinc-900 text-zinc-300 border border-zinc-800"}`}>My warrants</button>
        {(cadJob === "district_attorney" || cadJob === "judge" || cadJob === "lawyer") && <button onClick={() => setCourtTab("da")} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${courtTab === "da" ? "bg-amber-600/80 text-white" : "bg-zinc-900 text-zinc-300 border border-zinc-800"}`}>District Attorney</button>}
        <button onClick={() => setCourtTab("calendar")} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${courtTab === "calendar" ? "bg-cyan-600/80 text-white" : "bg-zinc-900 text-zinc-300 border border-zinc-800"}`}>Calendar</button>
        <button onClick={() => setCourtTab("appeals")} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${courtTab === "appeals" ? "bg-orange-600/80 text-white" : "bg-zinc-900 text-zinc-300 border border-zinc-800"}`}>Appeals</button>
        <button onClick={() => setCourtTab("probation")} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${courtTab === "probation" ? "bg-amber-600/80 text-white" : "bg-zinc-900 text-zinc-300 border border-zinc-800"}`}>Probation</button>
        <button onClick={() => setCourtTab("restitution")} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${courtTab === "restitution" ? "bg-emerald-600/80 text-white" : "bg-zinc-900 text-zinc-300 border border-zinc-800"}`}>Restitution</button>
        <button onClick={() => setCourtTab("defendant")} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${courtTab === "defendant" ? "bg-sky-600/80 text-white" : "bg-zinc-900 text-zinc-300 border border-zinc-800"}`}>Defendant portal</button>
        <button onClick={() => setCourtTab("jury")} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${courtTab === "jury" ? "bg-purple-600/80 text-white" : "bg-zinc-900 text-zinc-300 border border-zinc-800"}`}>Jury</button>
        {canSeeTranscripts && <button onClick={() => setCourtTab("transcripts")} className={`px-3 py-1.5 rounded-lg text-xs font-bold ${courtTab === "transcripts" ? "bg-zinc-600/80 text-white" : "bg-zinc-900 text-zinc-300 border border-zinc-800"}`}>Transcripts</button>}
      </div>
      </div>
      {courtTab === "criminal" ? <CourtCases division={division} /> : courtTab === "civil" ? <CivilCourt division={division} /> : courtTab === "mywarrants" ? <MyWarrants division={division} /> : courtTab === "da" ? <DistrictAttorney division={division} /> : courtTab === "calendar" ? <CourtCalendar division={division} /> : courtTab === "appeals" ? <CourtAppeals division={division} /> : courtTab === "probation" ? <ProbationTracking division={division} /> : courtTab === "restitution" ? <RestitutionOrders division={division} /> : courtTab === "defendant" ? <DefendantPortal division={division} /> : courtTab === "jury" ? <JurySelection division={division} /> : courtTab === "transcripts" && canSeeTranscripts ? <CourtTranscripts division={division} /> : <CourtCases division={division} />}
    </div>
  );
}
