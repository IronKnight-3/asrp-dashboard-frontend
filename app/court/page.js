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
const INPUT = "w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2.5 text-white text-sm font-mono focus:outline-none focus:border-amber-500/60 placeholder:text-zinc-600";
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
  const isStaff = cadJob === "judge" || cadJob === "district_attorney" || cadJob === "das_office" || cadJob === "lawyer";
  const isDA = cadJob === "district_attorney" || cadJob === "das_office";
  const [pending, setPending] = useState([]);
  const [history, setHistory] = useState([]);
  const [notJudge, setNotJudge] = useState(false);
  const [courtInSession, setCourtInSession] = useState(false);
  const [courtTab, setCourtTab] = useState("criminal");
  useEffect(() => { try { setCourtInSession(localStorage.getItem("aksrp-court-session") === "1"); } catch {} }, []);
  function toggleCourtSession() { const next = !courtInSession; setCourtInSession(next); try { localStorage.setItem("aksrp-court-session", next ? "1" : "0"); } catch {} notify(next ? "Court is now in session." : "Court is now out of session."); }
  const [loading, setLoading] = useState(true);
  const [sel, setSel] = useState({});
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
    <div key={w._id} className={`flex flex-wrap items-center gap-2 bg-black/40 rounded-lg px-3.5 py-2.5 border ${tone}`}>
      <div className="flex-1 min-w-[190px]">
        <p className="text-white text-sm font-bold">{w.subjectName}</p>
        <p className="text-zinc-500 text-[11px]">{w.issuedByName ? `Requested by ${w.issuedByName} · ` : ""}{w.createdAt ? new Date(w.createdAt).toLocaleDateString() : ""}{w.reason ? ` · ${w.reason}` : ""}</p>
      </div>
      {w.hearingAt ? <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1"><Scale className="w-3.5 h-3.5" /> {new Date(w.hearingAt).toLocaleString()}</span> : <span className="text-[11px] font-bold text-zinc-500">No hearing scheduled</span>}
      {w.expiresAt && <span className="text-[11px] text-zinc-500">expires {new Date(w.expiresAt).toLocaleDateString()}</span>}
      <span className="flex items-center gap-1.5 ml-auto">
        <input type="datetime-local" value={sel[w._id]?.hearing || ""} onChange={(e) => setSel({ ...sel, [w._id]: { ...sel[w._id], hearing: e.target.value } })} className="bg-black/60 border border-white/15 rounded-lg px-2 py-1 text-zinc-100 text-xs font-mono" />
        <button onClick={() => setHearing(w)} className="px-2 py-1 rounded-lg bg-amber-600/80 hover:bg-amber-500 text-white text-[11px] font-bold">Set hearing</button>
        {w.hearingAt && <button onClick={() => clearHearing(w)} className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 text-[11px] font-bold">Clear</button>}
      </span>
    </div>
  );
  const backlogSection = (title, list, tone, empty) => (
    <div className="space-y-2">
      <h3 className="text-zinc-300 text-xs font-bold tracking-widest uppercase">{title} ({list.length})</h3>
      {list.length === 0 ? <p className="text-zinc-600 text-xs italic">{empty}</p> : list.map((w) => backlogRow(w, tone))}
    </div>
  );

  const tabs = [
    { key: "criminal", label: "Criminal", show: isStaff },
    { key: "civil", label: "Civil", show: isStaff },
    { key: "mywarrants", label: "My warrants", show: true },
    { key: "da", label: "District attorney", show: isDA },
    { key: "calendar", label: "Calendar", show: true },
    { key: "appeals", label: "Appeals", show: true },
    { key: "probation", label: "Probation", show: isStaff },
    { key: "restitution", label: "Restitution", show: isStaff },
    { key: "defendant", label: "Defendant portal", show: true },
    { key: "jury", label: "Jury", show: isStaff },
    { key: "transcripts", label: "Transcripts", show: canSeeTranscripts },
  ].filter((t) => t.show);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-100 font-mono">
      {/* Header bar */}
      <div className="border-b border-zinc-800 bg-black/60 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <Gavel className="w-6 h-6 text-amber-400" />
            <div>
              <p className="text-[10px] font-bold tracking-[0.3em] text-amber-400/70 uppercase">State of Arkansas</p>
              <h1 className="text-lg font-bold text-white tracking-tight" style={{ fontFamily: "Georgia, serif" }}>
                {division.toUpperCase()} Division Court
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold border ${courtInSession ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/40" : "bg-zinc-800/60 text-zinc-400 border-zinc-700"}`}>
              <span className={`w-2 h-2 rounded-full ${courtInSession ? "bg-emerald-400 animate-pulse" : "bg-zinc-500"}`} />
              {courtInSession ? "IN SESSION" : "CLOSED"}
            </div>
            <Select value={division} onChange={(v) => setDivision(v)} className={`${INPUT} w-full sm:w-[180px]`}>
              <option value="le">Law Enforcement</option>
              <option value="fd">Fire / EMS</option>
              <option value="dot">DOT</option>
            </Select>
            <button onClick={toggleCourtSession} className={`px-3 py-2 rounded-lg text-xs font-bold border ${courtInSession ? "bg-red-600/80 hover:bg-red-500 border-red-500/50 text-white" : "bg-emerald-600/80 hover:bg-emerald-500 border-emerald-500/50 text-white"}`}>
              {courtInSession ? "End session" : "Start session"}
            </button>
            <button onClick={() => load()} className="px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 text-xs font-bold">
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {notJudge ? (
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-6 text-zinc-400 text-sm">
            Access restricted to characters with the <span className="text-zinc-100 font-bold">Judge</span> job (or LE heads / management). Apply on the <a href="/licenses" className="text-amber-400 font-bold hover:underline">Licenses page</a>.
          </div>
        ) : (
          <>
            {pending.length > 0 && (
              <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 space-y-3">
                <h2 className="text-zinc-200 font-bold text-sm tracking-widest uppercase">Waiting for signature ({pending.length})</h2>
                {pending.map((w) => (
                  <div key={w._id} className="bg-black/40 border border-red-500/30 rounded-lg p-3 space-y-2">
                    <div>
                      <p className="text-white font-bold">{w.subjectName}</p>
                      <p className="text-zinc-500 text-[11px]">Requested by {w.issuedByName || "-"} · {w.createdAt ? new Date(w.createdAt).toLocaleString() : ""}{w.reason ? ` · ${w.reason}` : ""}</p>
                    </div>
                    <div className="flex flex-wrap gap-2 items-center">
                      <Select value={sel[w._id]?.charge || ""} onChange={(v) => setSel({ ...sel, [w._id]: { ...sel[w._id], charge: v } })} className={`${INPUT} w-full sm:max-w-[200px]`}>
                        <option value="">Charge (optional)...</option>
                        {CHARGES.map((c) => <option key={c} value={c}>{c}</option>)}
                      </Select>
                      <input value={sel[w._id]?.minutes || ""} onChange={(e) => setSel({ ...sel, [w._id]: { ...sel[w._id], minutes: e.target.value.replace(/[^\d]/g, "").slice(0, 5) } })} inputMode="numeric" placeholder="Sentence (min)" className={`${INPUT} w-full sm:max-w-[140px]`} />
                      <input type="datetime-local" value={sel[w._id]?.hearing || ""} onChange={(e) => setSel({ ...sel, [w._id]: { ...sel[w._id], hearing: e.target.value } })} className={`${INPUT} w-full sm:max-w-[200px]`} />
                      <input value={sel[w._id]?.notes || ""} onChange={(e) => setSel({ ...sel, [w._id]: { ...sel[w._id], notes: e.target.value } })} placeholder="Notes / evidence" className={`${INPUT} w-full sm:max-w-[200px]`} />
                      <button onClick={() => decide(w, "sign")} className="px-3 py-2 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-xs font-bold">Sign</button>
                      <button onClick={() => decide(w, "deny")} className="px-3 py-2 rounded-lg bg-red-600/80 hover:bg-red-500 text-white text-xs font-bold">Deny</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {backlog && (
              <div className="bg-zinc-900/60 border border-zinc-800 rounded-xl p-4 space-y-3">
                <h2 className="text-zinc-200 font-bold text-sm tracking-widest uppercase">Backlog</h2>
                <div className="flex flex-wrap gap-1.5">
                  <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-zinc-800 text-zinc-200">Pending {backlog.counts?.pending ?? 0}</span>
                  <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-violet-500/15 text-violet-200">Upcoming {backlog.counts?.upcoming ?? 0}</span>
                  <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-red-500/15 text-red-200">Overdue {backlog.counts?.overdue ?? 0}</span>
                  <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-zinc-800 text-zinc-300">No hearing {backlog.counts?.noHearing ?? 0}</span>
                  <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-amber-500/15 text-amber-200">Expiring {backlog.counts?.expiring ?? 0}</span>
                </div>
                {backlogSection("Overdue", backlog.overdueHearings || [], "border-red-500/30", "Nothing overdue.")}
                {backlogSection("Upcoming", backlog.upcomingHearings || [], "border-violet-500/25", "No hearings scheduled.")}
                {backlogSection("No hearing", backlog.activeNoHearing || [], "border-zinc-700", "All active warrants have hearing dates.")}
                {backlogSection("Expiring soon", backlog.expiringSoon || [], "border-amber-500/30", "None expiring.")}
              </div>
            )}
          </>
        )}

        {/* Tab bar */}
        <div className="flex gap-1 border-b border-zinc-800 pb-2 overflow-x-auto">
          {tabs.map((t) => (
            <button key={t.key} onClick={() => setCourtTab(t.key)} className={`px-3 py-2 text-xs font-bold tracking-wider uppercase whitespace-nowrap border-b-2 transition ${courtTab === t.key ? "border-amber-400 text-amber-300" : "border-transparent text-zinc-500 hover:text-zinc-300"}`}>
              {t.label}
            </button>
          ))}
        </div>

        <div className="bg-zinc-900/40 border border-zinc-800 rounded-xl p-4">
          {courtTab === "criminal" ? <CourtCases division={division} /> :
           courtTab === "civil" ? <CivilCourt division={division} /> :
           courtTab === "mywarrants" ? <MyWarrants division={division} /> :
           courtTab === "da" ? <DistrictAttorney division={division} /> :
           courtTab === "calendar" ? <CourtCalendar division={division} /> :
           courtTab === "appeals" ? <CourtAppeals division={division} /> :
           courtTab === "probation" ? <ProbationTracking division={division} /> :
           courtTab === "restitution" ? <RestitutionOrders division={division} /> :
           courtTab === "defendant" ? <DefendantPortal division={division} /> :
           courtTab === "jury" ? <JurySelection division={division} /> :
           courtTab === "transcripts" && canSeeTranscripts ? <CourtTranscripts division={division} /> :
           <CourtCases division={division} />}
        </div>
      </div>
    </div>
  );
}