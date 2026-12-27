"use client";
import { useEffect, useState } from "react";
import { Gavel, RefreshCw, Scale, FileText, Users, Shield, BookOpen, Clock, ChevronDown, ChevronRight } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction, promptAction } from "@/lib/dialog";
import CourtCases from "@/components/CourtCases";
import CourtCalendar from "@/components/CourtCalendar";
import CourtAppeals from "@/components/CourtAppeals";
import DefendantPortal from "@/components/DefendantPortal";
import JurySelection from "@/components/JurySelection";
import CourtTranscripts from "@/components/CourtTranscripts";
import CivilCourt from "@/components/CivilCourt";

import Select from "@/components/Select";
import { ARKANSAS_CHARGES } from "@/lib/arkansasLaw";
const INPUT = "w-full bg-zinc-900/60 border border-zinc-700 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-amber-500/60 placeholder:text-zinc-500";
const CHARGES = [...new Map(ARKANSAS_CHARGES.map((item) => [item.charge, `${item.charge} (Ark. Code § ${item.statute})`])).values(), "Failure to appear (ER:LC RP)", "Other (ER:LC RP)"];

export default function CourtPage() {
  const [cadJob, setCadJob] = useState(null);
  useEffect(() => { try { const r = localStorage.getItem("aksrp-cad-character"); if (r) setCadJob(JSON.parse(r)?.job || null); } catch {} }, []);
  const canSeeTranscripts = cadJob === "judge" || cadJob === "lawyer" || cadJob === "district_attorney" || cadJob === "das_office";
  const [pending, setPending] = useState([]);
  const [notJudge, setNotJudge] = useState(false);
  const [courtInSession, setCourtInSession] = useState(false);
  const [canManageCourt, setCanManageCourt] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sel, setSel] = useState({});
  const [division, setDivision] = useState("le");
  const [backlog, setBacklog] = useState(null);
  const [view, setView] = useState("cases");
  const [courtPeople, setCourtPeople] = useState({ judges: [], lawyers: [], prosecutors: [] });
  const [hearingModal, setHearingModal] = useState(null);
  const [hearingSaving, setHearingSaving] = useState(false);

  const load = async (div = division) => {
    setLoading(true);
    try {
      const [p, b] = await Promise.all([
        apiFetch(`/api/cad/warrants/pending?division=${div}`).then((r) => r.json()).catch(() => ({})),
        apiFetch(`/api/cad/court/backlog?division=${div}`).then((r) => r.json()).catch(() => ({})),
      ]);
      const session = await apiFetch(`/api/cad/court/session?division=${div}`).then((r) => r.json()).catch(() => ({}));
      setCourtInSession(!!session.active);
      setCanManageCourt(!!session.canManage);
      if (p.error || b.error) { setNotJudge(true); setPending([]); setBacklog(null); }
      else { setNotJudge(false); setPending(p.warrants || []); setBacklog(b); }
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [division]);
  useAutoRefresh(["court"], () => load(), 30000);
  useEffect(() => {
    let active = true;
    apiFetch(`/api/cad/court/people?division=${division}`).then((r) => r.json()).then((d) => {
      if (active && !d.error) setCourtPeople({ judges: d.judges || [], lawyers: d.lawyers || [], prosecutors: d.prosecutors || [] });
    }).catch(() => { if (active) setCourtPeople({ judges: [], lawyers: [], prosecutors: [] }); });
    return () => { active = false; };
  }, [division]);

  async function toggleCourtSession() {
    try {
      const res = await apiFetch("/api/cad/court/session", { method: "PATCH", body: JSON.stringify({ division, active: !courtInSession }) });
      const data = await res.json().catch(() => ({}));
      if (data.error) throw new Error(data.error);
      setCourtInSession(!!data.active);
      notify(data.active ? "Court session opened for this division." : "Court session ended.");
    } catch (e) { notify(e.message || "Could not update the court session.", "error"); }
  }

  async function decide(w, decision) {
    const charge = sel[w._id]?.charge || "";
    const minutes = Number(sel[w._id]?.minutes || 0);
    let reason = "";
    if (decision === "deny") {
      reason = await promptAction({ title: `Deny warrant - ${w.subjectName}?`, message: "The requesting officer gets this reason by DM.", placeholder: "Reason for denying...", confirmText: "Deny warrant", danger: true, required: true });
      if (!reason) return;
    } else {
      const ok = await confirmAction({ title: `Sign warrant - ${w.subjectName}?`, message: minutes > 0 ? `It becomes active now and ${w.subjectName} is sentenced to ${minutes} minute(s) in jail.` : "It becomes active immediately.", confirmText: "Sign warrant" });
      if (!ok) return;
    }
    const res = await apiFetch(`/api/cad/warrants/${w._id}/sign`, { method: "PATCH", body: JSON.stringify({ decision, reason, charge, sentenceMinutes: minutes, hearingAt: sel[w._id]?.hearing ? new Date(sel[w._id].hearing).toISOString() : null, notes: sel[w._id]?.notes || null }) });
    const d = await res.json().catch(() => ({}));
    if (d.error) return notify(d.error, "error");
    notify(decision === "deny" ? "Warrant denied." : "Warrant signed and active.");
    load();
  }

  function setHearing(w) {
    const now = new Date(Date.now() + 60 * 60 * 1000);
    const localDate = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    setHearingModal({ warrant: w, hearingAt: w.hearingAt ? localDate(new Date(w.hearingAt)) : localDate(now), judgeId: "", lawyerId: "", prosecutorId: "" });
  }

  async function saveHearing() {
    if (!hearingModal?.hearingAt) return notify("Choose the hearing date and time.", "error");
    if (!hearingModal.judgeId) return notify("Assign a judge before scheduling this hearing.", "error");
    if (!hearingModal.prosecutorId) return notify("Assign a district attorney before scheduling this hearing.", "error");
    setHearingSaving(true);
    try {
      const { warrant, hearingAt, judgeId, lawyerId, prosecutorId } = hearingModal;
      const res = await apiFetch(`/api/cad/warrants/${warrant._id}/hearing`, { method: "PATCH", body: JSON.stringify({ hearingAt: new Date(hearingAt).toISOString(), judgeId, lawyerId, prosecutorId }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || d.error) throw new Error(d.error || "Could not schedule hearing.");
      notify(`Hearing scheduled for ${warrant.subjectName} with the assigned court team.`);
      setHearingModal(null);
      load();
    } catch (e) { notify(e.message || "Could not schedule hearing.", "error"); }
    finally { setHearingSaving(false); }
  }

  async function clearHearing(w) {
    const res = await apiFetch(`/api/cad/warrants/${w._id}/hearing`, { method: "PATCH", body: JSON.stringify({ hearingAt: null }) });
    const d = await res.json().catch(() => ({}));
    if (d.error) return notify(d.error, "error");
    notify(`Hearing cleared for ${w.subjectName}.`);
    load();
  }

  const backlogRow = (w, tone) => (
    <div key={w._id} className={`flex flex-wrap items-center gap-2 bg-zinc-900/40 rounded-lg px-3.5 py-2.5 border ${tone}`}>
      <div className="flex-1 min-w-[190px]">
        <p className="text-white text-sm font-bold">{w.subjectName}</p>
        <p className="text-zinc-500 text-[11px]">{w.issuedByName ? `Requested by ${w.issuedByName} · ` : ""}{w.createdAt ? new Date(w.createdAt).toLocaleDateString() : ""}{w.reason ? ` · ${w.reason}` : ""}</p>
      </div>
      {w.hearingAt ? <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1"><Scale className="w-3.5 h-3.5" /> {new Date(w.hearingAt).toLocaleString()}</span> : <span className="text-[11px] font-bold text-zinc-500">No hearing scheduled</span>}
      {w.expiresAt && <span className="text-[11px] text-zinc-500">expires {new Date(w.expiresAt).toLocaleDateString()}</span>}
      <span className="flex items-center gap-1.5 ml-auto">
        <button onClick={() => setHearing(w)} className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold">{w.hearingAt ? "Edit hearing" : "Set hearing"}</button>
        {w.hearingAt && <button onClick={() => clearHearing(w)} className="px-2 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 text-[11px] font-bold">Clear</button>}
      </span>
    </div>
  );

  const views = [
    { key: "cases", label: "Cases & warrants" },
    { key: "civil", label: "Civil claims" },
    { key: "calendar", label: "Calendar" },
    { key: "appeals", label: "Appeals" },
    { key: "defendant", label: "Defendant portal" },
    { key: "jury", label: "Jury" },
    ...(canSeeTranscripts ? [{ key: "transcripts", label: "Transcripts" }] : []),
  ];

  return (
    <div className="court-page min-h-screen bg-zinc-950 text-zinc-100">
      <header className="relative overflow-hidden border-b border-white/10 bg-gradient-to-br from-zinc-900 via-zinc-900 to-rose-950/30 text-white">
        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-11">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-7">
            <div className="flex items-center gap-5">
              <div className="shrink-0 w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border border-rose-400/20 bg-rose-500/10 flex items-center justify-center text-rose-300"><Gavel className="w-7 h-7 sm:w-8 sm:h-8" /></div>
              <div>
                <p className="text-[10px] sm:text-xs font-bold tracking-[.22em] text-rose-300 uppercase">ER:LC roleplay · Justice system</p>
                <h1 className="mt-1 text-3xl sm:text-4xl font-bold tracking-tight">Court</h1>
                <p className="mt-1 text-sm text-zinc-400">{division === "le" ? "Criminal docket · Law enforcement division" : division === "fd" ? "Criminal docket · Fire and EMS division" : "Criminal docket · Transportation division"}</p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <label className="block min-w-[210px]">
                <span className="block mb-1.5 text-[10px] tracking-[.18em] text-zinc-400 uppercase font-bold">Court docket</span>
                <Select value={division} onChange={(v) => setDivision(v)} className="w-full bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-rose-400/60">
                  <option value="le">Law enforcement</option>
                  <option value="fd">Fire / EMS</option>
                  <option value="dot">Transportation</option>
                </Select>
              </label>
              <div className="flex gap-2">
                {canManageCourt && <button onClick={toggleCourtSession} className={`inline-flex items-center gap-2 px-3 py-2.5 rounded-lg border text-xs font-bold transition ${courtInSession ? "border-emerald-300/30 bg-emerald-400/10 text-emerald-100" : "border-white/15 bg-white/5 text-blue-100/75 hover:bg-white/10"}`}>
                  {courtInSession ? <><span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" /> Session in progress · End</> : <><Scale className="w-4 h-4 text-rose-300" /> Open court session</>}
                </button>}
                <button onClick={() => load()} aria-label="Refresh court docket" className="px-3 py-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-white transition"><RefreshCw className="w-4 h-4" /></button>
              </div>
            </div>
          </div>
          <div className="mt-7 pt-4 border-t border-white/10 flex flex-wrap items-center gap-x-7 gap-y-2 text-[10px] tracking-[.16em] text-zinc-400 uppercase font-bold">
            <span>Criminal docket</span><span className="text-rose-400">•</span><span>Case filings</span><span className="text-rose-400">•</span><span>Hearings &amp; rulings</span><span className="text-rose-400">•</span><span>Code references</span>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
        <>
            {notJudge && <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-xs text-zinc-300">Warrant review and session controls are limited to judges and court management. Court staff assignments are shown inside each case. Apply for Judge or DA civilian jobs in <a href="/licenses" className="font-bold text-amber-300 underline">Licenses</a>.</div>}
            {pending.length > 0 && (
              <div className="court-content rounded-xl border border-zinc-800 bg-zinc-900/60 shadow-sm p-5 space-y-3">
                <h2 className="text-zinc-200 font-bold text-sm tracking-widest uppercase">Warrant applications awaiting review ({pending.length})</h2>
                {pending.map((w) => (
                  <div key={w._id} className="bg-zinc-900/40 border border-red-500/30 rounded-lg p-4 space-y-2">
                    <div>
                      <p className="text-white font-bold">{w.subjectName}</p>
                      <p className="text-zinc-500 text-[11px]">Requested by {w.issuedByName || "-"} · {w.createdAt ? new Date(w.createdAt).toLocaleDateString() : ""}{w.reason ? ` · ${w.reason}` : ""}</p>
                    </div>
                    <div className="flex flex-wrap gap-2 items-center">
                      <Select value={sel[w._id]?.charge || ""} onChange={(v) => setSel({ ...sel, [w._id]: { ...sel[w._id], charge: v } })} className={`${INPUT} w-full sm:max-w-[200px]`}>
                        <option value="">Charge (optional)...</option>
                        {CHARGES.map((c) => <option key={c} value={c}>{c}</option>)}
                      </Select>
                      <input value={sel[w._id]?.minutes || ""} onChange={(e) => setSel({ ...sel, [w._id]: { ...sel[w._id], minutes: e.target.value.replace(/[^\d]/g, "").slice(0, 5) } })} inputMode="numeric" placeholder="Sentence (min)" className={`${INPUT} w-full sm:max-w-[140px]`} />
                      <input type="datetime-local" value={sel[w._id]?.hearing || ""} onChange={(e) => setSel({ ...sel, [w._id]: { ...sel[w._id], hearing: e.target.value } })} className={`${INPUT} w-full sm:max-w-[200px]`} />
                      <input value={sel[w._id]?.notes || ""} onChange={(e) => setSel({ ...sel, [w._id]: { ...sel[w._id], notes: e.target.value } })} placeholder="Notes" className={`${INPUT} w-full sm:max-w-[200px]`} />
                      <button onClick={() => decide(w, "sign")} className="px-3 py-2 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-xs font-bold">Sign</button>
                      <button onClick={() => decide(w, "deny")} className="px-3 py-2 rounded-lg bg-red-600/80 hover:bg-red-500 text-white text-xs font-bold">Deny</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {backlog && (
              <div className="court-content bg-zinc-900/60 border border-zinc-800 rounded-xl p-5 space-y-3">
                <h2 className="text-zinc-200 font-bold text-sm tracking-widest uppercase" >Backlog</h2>
                <div className="flex flex-wrap gap-1.5">
                  <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-zinc-800 text-zinc-200">Pending {backlog.counts?.pending ?? 0}</span>
                  <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-amber-500/15 text-amber-200">Upcoming {backlog.counts?.upcoming ?? 0}</span>
                  <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-red-500/15 text-red-200">Overdue {backlog.counts?.overdue ?? 0}</span>
                  <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-zinc-800 text-zinc-300">No hearing {backlog.counts?.noHearing ?? 0}</span>
                  <span className="text-[11px] font-bold px-2 py-1 rounded-lg bg-amber-500/15 text-amber-200">Expiring {backlog.counts?.expiring ?? 0}</span>
                </div>
                {["overdueHearings", "upcomingHearings", "activeNoHearing", "expiringSoon"].map((key) => {
                  const list = backlog[key] || [];
                  if (list.length === 0) return null;
                  const label = key === "overdueHearings" ? "Overdue" : key === "upcomingHearings" ? "Upcoming" : key === "activeNoHearing" ? "No hearing set" : "Expiring soon";
                  const tone = key === "overdueHearings" ? "border-red-500/30" : key === "expiringSoon" ? "border-amber-500/30" : "border-zinc-700";
                  return (
                    <div key={key} className="space-y-2">
                      <h3 className="text-zinc-300 text-xs font-bold tracking-widest uppercase">{label} ({list.length})</h3>
                      {list.map((w) => backlogRow(w, tone))}
                    </div>
                  );
                })}
              </div>
            )}
          </>

        {/* View tabs */}
        <div className="flex gap-1 border-b border-white/10 pb-2 overflow-x-auto">
          {views.map((v) => (
            <button key={v.key} onClick={() => setView(v.key)} className={`px-4 py-2.5 text-xs font-bold tracking-wider uppercase whitespace-nowrap border-b-2 transition ${view === v.key ? "border-rose-400 text-rose-300" : "border-transparent text-zinc-400 hover:text-white"}`}>
              {v.label}
            </button>
          ))}
        </div>

        <div className="court-content rounded-xl border border-zinc-800 bg-zinc-900/60 shadow-xl shadow-black/10 p-4 sm:p-6">
          {view === "cases" && <CourtCases division={division} />}
          {view === "civil" && <CivilCourt division={division} />}
          {view === "calendar" && <CourtCalendar division={division} />}
          {view === "appeals" && <CourtAppeals division={division} />}
          {view === "defendant" && <DefendantPortal division={division} />}
          {view === "jury" && <JurySelection division={division} />}
          {view === "transcripts" && canSeeTranscripts && <CourtTranscripts division={division} />}
        </div>
      </div>
      {hearingModal && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-zinc-950/75 p-4 backdrop-blur-md" onClick={() => setHearingModal(null)}>
          <section role="dialog" aria-modal="true" aria-labelledby="schedule-court-hearing-title" onClick={(e) => e.stopPropagation()} className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-zinc-900 via-zinc-900 to-rose-950/30 shadow-2xl shadow-black/50">
            <header className="border-b border-white/10 px-5 py-4"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-rose-300">Court calendar</p><h2 id="schedule-court-hearing-title" className="mt-1 text-xl font-bold text-white">Schedule hearing</h2><p className="mt-1 text-sm text-zinc-400">{hearingModal.warrant.subjectName} · {hearingModal.warrant.reason || "Warrant hearing"}</p></header>
            <div className="space-y-4 p-5">
              <label className="block space-y-1.5"><span className="text-xs font-bold text-zinc-300">Date and time</span><input type="datetime-local" value={hearingModal.hearingAt} onChange={(e) => setHearingModal({ ...hearingModal, hearingAt: e.target.value })} className={INPUT} /></label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1.5"><span className="block text-xs font-bold text-zinc-300">Presiding judge <span className="text-rose-300">Required</span></span><Select value={hearingModal.judgeId} onChange={(v) => setHearingModal({ ...hearingModal, judgeId: v })} className={INPUT}><option value="">Choose judge...</option>{courtPeople.judges.map((p) => <option key={p.discordId} value={p.discordId}>{p.name}</option>)}</Select></label>
                <label className="space-y-1.5"><span className="block text-xs font-bold text-zinc-300">District attorney <span className="text-rose-300">Required</span></span><Select value={hearingModal.prosecutorId} onChange={(v) => setHearingModal({ ...hearingModal, prosecutorId: v })} className={INPUT}><option value="">Choose prosecutor...</option>{courtPeople.prosecutors.map((p) => <option key={p.discordId} value={p.discordId}>{p.name}</option>)}</Select></label>
                <label className="space-y-1.5 sm:col-span-2"><span className="block text-xs font-bold text-zinc-300">Defense lawyer <span className="font-normal text-zinc-500">Optional</span></span><Select value={hearingModal.lawyerId} onChange={(v) => setHearingModal({ ...hearingModal, lawyerId: v })} className={INPUT}><option value="">No lawyer assigned</option>{courtPeople.lawyers.map((p) => <option key={p.discordId} value={p.discordId}>{p.name}</option>)}</Select></label>
              </div>
              {(!courtPeople.judges.length || !courtPeople.prosecutors.length) && <p className="rounded-lg border border-amber-400/20 bg-amber-400/5 p-3 text-xs text-amber-200">A judge and district attorney need approved civilian jobs before this hearing can be scheduled.</p>}
            </div>
            <footer className="flex justify-end gap-2 border-t border-white/10 bg-black/10 px-5 py-4"><button type="button" onClick={() => setHearingModal(null)} className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-zinc-300 hover:bg-white/10">Cancel</button><button type="button" onClick={saveHearing} disabled={hearingSaving || !courtPeople.judges.length || !courtPeople.prosecutors.length} className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-50">{hearingSaving ? "Scheduling..." : "Schedule hearing"}</button></footer>
          </section>
        </div>
      )}
    </div>
  );
}
