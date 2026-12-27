"use client";
import { useEffect, useState } from "react";
import { Gavel, RefreshCw, Scale, FileText, Users, Shield, BookOpen, Clock, ChevronDown, ChevronRight, Landmark } from "lucide-react";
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

  async function setHearing(w) {
    const v = sel[w._id]?.hearing || "";
    if (!v) return notify("Pick a hearing date/time first.", "error");
    const res = await apiFetch(`/api/cad/warrants/${w._id}/hearing`, { method: "PATCH", body: JSON.stringify({ hearingAt: new Date(v).toISOString() }) });
    const d = await res.json().catch(() => ({}));
    if (d.error) return notify(d.error, "error");
    notify(`Hearing scheduled for ${w.subjectName}. Open the session when the courtroom is ready.`);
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
    <div key={w._id} className={`flex flex-wrap items-center gap-2 bg-zinc-900/40 rounded-lg px-3.5 py-2.5 border ${tone}`}>
      <div className="flex-1 min-w-[190px]">
        <p className="text-white text-sm font-bold">{w.subjectName}</p>
        <p className="text-zinc-500 text-[11px]">{w.issuedByName ? `Requested by ${w.issuedByName} · ` : ""}{w.createdAt ? new Date(w.createdAt).toLocaleDateString() : ""}{w.reason ? ` · ${w.reason}` : ""}</p>
      </div>
      {w.hearingAt ? <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1"><Scale className="w-3.5 h-3.5" /> {new Date(w.hearingAt).toLocaleString()}</span> : <span className="text-[11px] font-bold text-zinc-500">No hearing scheduled</span>}
      {w.expiresAt && <span className="text-[11px] text-zinc-500">expires {new Date(w.expiresAt).toLocaleDateString()}</span>}
      <span className="flex items-center gap-1.5 ml-auto">
        <input type="datetime-local" value={sel[w._id]?.hearing || ""} onChange={(e) => setSel({ ...sel, [w._id]: { ...sel[w._id], hearing: e.target.value } })} className="bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-zinc-100 text-xs" />
        <button onClick={() => setHearing(w)} className="px-2 py-1 rounded-lg bg-amber-600/80 hover:bg-amber-500 text-white text-[11px] font-bold">Set hearing</button>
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
    <div className="court-page min-h-screen bg-[#eee9df] text-[#182b40]">
      <header className="relative overflow-hidden border-b-4 border-[#b99458] bg-[#132b45] text-[#fffdf8]">
        <div className="court-hero-glow absolute inset-0 pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 py-8 sm:py-11">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-7">
            <div className="flex items-center gap-5">
              <div className="court-seal shrink-0 w-[76px] h-[76px] sm:w-[92px] sm:h-[92px] rounded-full border border-[#d7bd85] flex items-center justify-center">
                <div className="w-[62px] h-[62px] sm:w-[76px] sm:h-[76px] rounded-full border border-[#d7bd85]/70 flex flex-col items-center justify-center text-[#e2c98e]">
                  <Landmark className="w-7 h-7 sm:w-8 sm:h-8" strokeWidth={1.4} />
                  <span className="text-[7px] sm:text-[8px] tracking-[.18em] font-bold mt-0.5">ARKANSAS</span>
                </div>
              </div>
              <div>
                <p className="text-[10px] sm:text-xs font-bold tracking-[.28em] text-[#e2c98e] uppercase">State of Arkansas · ER:LC Roleplay</p>
                <h1 className="mt-1 text-3xl sm:text-4xl font-bold tracking-tight" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>Circuit Court</h1>
                <p className="mt-1 text-sm text-blue-100/70">{division === "le" ? "Criminal docket · Law enforcement division" : division === "fd" ? "Criminal docket · Fire and EMS division" : "Criminal docket · Transportation division"}</p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <label className="block min-w-[210px]">
                <span className="block mb-1.5 text-[10px] tracking-[.18em] text-blue-100/65 uppercase font-bold">Court docket</span>
                <Select value={division} onChange={(v) => setDivision(v)} className="w-full bg-[#1d3a59] border border-[#47617a] rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-[#d7bd85]">
                  <option value="le">Law enforcement</option>
                  <option value="fd">Fire / EMS</option>
                  <option value="dot">Transportation</option>
                </Select>
              </label>
              <div className="flex gap-2">
                {canManageCourt && <button onClick={toggleCourtSession} className={`inline-flex items-center gap-2 px-3 py-2.5 rounded-lg border text-xs font-bold transition ${courtInSession ? "border-emerald-300/30 bg-emerald-400/10 text-emerald-100" : "border-white/15 bg-white/5 text-blue-100/75 hover:bg-white/10"}`}>
                  {courtInSession ? <><span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" /> Session in progress · End</> : <><Scale className="w-4 h-4 text-[#e2c98e]" /> Open court session</>}
                </button>}
                <button onClick={() => load()} aria-label="Refresh court docket" className="px-3 py-2.5 rounded-lg bg-[#1d3a59] hover:bg-[#294b6c] border border-[#47617a] text-white transition"><RefreshCw className="w-4 h-4" /></button>
              </div>
            </div>
          </div>
          <div className="mt-7 pt-4 border-t border-white/10 flex flex-wrap items-center gap-x-7 gap-y-2 text-[10px] tracking-[.16em] text-blue-100/65 uppercase font-bold">
            <span>Criminal docket</span><span className="text-[#d7bd85]">•</span><span>Case filings</span><span className="text-[#d7bd85]">•</span><span>Hearings &amp; rulings</span><span className="text-[#d7bd85]">•</span><span>Arkansas Code references</span>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
        <>
            {notJudge && <div className="rounded-lg border border-[#d8d0c0] bg-[#fffdf8] px-4 py-3 text-xs text-[#526276]">Warrant review and session controls are limited to judges and court management. Court staff assignments are shown inside each case. Apply for Judge or DA civilian jobs in <a href="/licenses" className="font-bold text-[#765522] underline">Licenses</a>.</div>}
            {pending.length > 0 && (
              <div className="court-content rounded-xl border border-[#d8d0c0] bg-[#fffdf8] shadow-sm p-5 space-y-3">
                <h2 className="text-[#193653] font-bold text-sm tracking-widest uppercase" style={{ fontFamily: "Georgia, serif" }}>Warrant applications awaiting review ({pending.length})</h2>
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
                <h2 className="text-zinc-200 font-bold text-sm tracking-widest uppercase" style={{ fontFamily: "Georgia, serif" }}>Backlog</h2>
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
        <div className="flex gap-1 border-b border-[#cfc5b2] pb-2 overflow-x-auto">
          {views.map((v) => (
            <button key={v.key} onClick={() => setView(v.key)} className={`px-4 py-2.5 text-xs font-bold tracking-wider uppercase whitespace-nowrap border-b-2 transition ${view === v.key ? "border-[#a9803d] text-[#765522]" : "border-transparent text-[#687586] hover:text-[#203a56]"}`}>
              {v.label}
            </button>
          ))}
        </div>

        <div className="court-content rounded-xl border border-[#d8d0c0] bg-[#fffdf8] shadow-[0_8px_24px_rgba(27,39,54,.06)] p-4 sm:p-6">
          {view === "cases" && <CourtCases division={division} />}
          {view === "civil" && <CivilCourt division={division} />}
          {view === "calendar" && <CourtCalendar division={division} />}
          {view === "appeals" && <CourtAppeals division={division} />}
          {view === "defendant" && <DefendantPortal division={division} />}
          {view === "jury" && <JurySelection division={division} />}
          {view === "transcripts" && canSeeTranscripts && <CourtTranscripts division={division} />}
        </div>
      </div>
      <style jsx global>{`
        .court-page { background-image: linear-gradient(135deg, rgba(255,255,255,.28), transparent 42%); }
        .court-hero-glow { background: radial-gradient(ellipse at 85% 15%, rgba(201,166,96,.18), transparent 37%), linear-gradient(115deg, transparent 50%, rgba(255,255,255,.025) 50%); }
        .court-seal { background: radial-gradient(circle, rgba(208,178,115,.13), rgba(11,30,50,.55) 72%); box-shadow: inset 0 0 0 5px rgba(215,189,133,.06), 0 5px 18px rgba(0,0,0,.18); }
        .court-content :global([class*="bg-zinc-950"]), .court-content :global([class*="bg-zinc-900"]) { background-color: #f7f4ed !important; }
        .court-content :global([class*="bg-zinc-800"]), .court-content :global([class*="bg-zinc-700"]) { background-color: #ebe6da !important; }
        .court-content :global([class*="bg-black/40"]), .court-content :global([class*="bg-black/50"]) { background-color: #f2eee5 !important; }
        .court-content :global([class*="border-zinc-800"]), .court-content :global([class*="border-zinc-700"]) { border-color: #d7cebd !important; }
        .court-content :global(.text-white:not(button)), .court-content :global([class*="text-zinc-100"]), .court-content :global([class*="text-zinc-200"]), .court-content :global([class*="text-zinc-300"]) { color: #20364e !important; }
        .court-content :global([class*="text-zinc-500"]), .court-content :global([class*="text-zinc-600"]) { color: #687586 !important; }
        .court-content :global(input), .court-content :global(select), .court-content :global(textarea) { color: #20364e; }
        .court-content :global(input::placeholder), .court-content :global(textarea::placeholder) { color: #8a9099; }
        .court-content :global(a.text-amber-300) { color: #765522 !important; }
      `}</style>
    </div>
  );
}
