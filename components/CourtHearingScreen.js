"use client";
import { useEffect, useState } from "react";
import { X, Scale, CheckCircle2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction, promptAction } from "@/lib/dialog";
import Select from "@/components/Select";

const INPUT = "w-full bg-zinc-900/60 border border-zinc-700 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-amber-500/60 placeholder:text-zinc-500";
const OUTCOME_LABEL = { guilty: "Guilty", not_guilty: "Not guilty", dismissed: "Dismissed" };
const fmt = (d) => (d ? new Date(d).toLocaleString() : "-");

export default function CourtHearingScreen({ c, cadJob: cadJobProp, viewerRole = null, liveSession = false, onClose, onRefresh }) {
  const [storedJob] = useState(() => { try { const r = localStorage.getItem("aksrp-cad-character"); return r ? JSON.parse(r)?.job || null : cadJobProp; } catch { return cadJobProp; } });
  const cadJob = storedJob;
  const [tab, setTab] = useState("overview");
  const [note, setNote] = useState("");
  const isJudge = viewerRole ? viewerRole === "judge" : cadJob === "judge";
  const isLawyer = viewerRole ? viewerRole === "defense" : cadJob === "lawyer";
  const isDA = viewerRole ? viewerRole === "prosecution" : cadJob === "district_attorney" || cadJob === "das_office";
  const isDefendant = viewerRole === "defendant";
  const isWitness = viewerRole === "witness";
  const isJuror = viewerRole === "juror";
  const canSubmitEvidence = !isJuror;
  const [noteVisibility, setNoteVisibility] = useState("team");

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event) => { if (event.key === "Escape") onClose?.(); };
    window.addEventListener("keydown", onKeyDown);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", onKeyDown); };
  }, [onClose]);
  const [verdict, setVerdict] = useState({ outcome: "guilty", sentenceMinutes: "", fineAmount: "", licensePoints: "", note: "" });
  const [verdictBusy, setVerdictBusy] = useState(false);
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [evidenceLabel, setEvidenceLabel] = useState("");
  const [evidenceBusy, setEvidenceBusy] = useState(false);

  const tabs = [
    { key: "overview", label: "Overview", show: true },
    { key: "evidence", label: "Evidence", show: true },
    { key: "witnesses", label: "Witnesses", show: true },
    { key: "statements", label: "Statements", show: true },
    { key: "verdict", label: "Verdict", show: isJudge || isDA || isDefendant },
    { key: "notes", label: isWitness ? "Witness notes" : isLawyer ? "Defense notes" : isDA ? "Prosecution notes" : isJudge ? "Judge notes" : "Notes", show: !isJuror },
  ].filter((t) => t.show);

  async function addNote() {
    if (!note.trim()) return;
    try {
      await apiFetch(`/api/cad/cases/${c._id}/notes`, { method: "POST", body: JSON.stringify({ text: note.trim(), visibility: noteVisibility }) });
      notify("Note added.");
      setNote("");
      onRefresh();
    } catch (e) { notify(e.message || "Failed.", "error"); }
  }

  async function submitVerdict() {
    if (!isJudge || verdictBusy) return;
    const ok = await confirmAction({ title: `Record verdict for ${c.caseNumber || "this case"}?`, message: `${verdict.outcome.replace(/_/g, " ")}. This applies immediately and closes the live hearing.`, confirmText: "Record verdict", danger: verdict.outcome === "guilty" });
    if (!ok) return;
    setVerdictBusy(true);
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/verdict`, { method: "PATCH", body: JSON.stringify({ outcome: verdict.outcome, sentenceMinutes: Number(verdict.sentenceMinutes) || 0, fineAmount: Number(verdict.fineAmount) || 0, licensePoints: Number(verdict.licensePoints) || 0, note: verdict.note.trim() }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) throw new Error(data.error || "Could not record verdict.");
      notify("Verdict recorded.");
      await onRefresh?.();
    } catch (e) { notify(e.message || "Could not record verdict.", "error"); }
    finally { setVerdictBusy(false); }
  }

  async function submitEvidence(e) {
    e.preventDefault();
    if (!/^https:\/\//i.test(evidenceUrl.trim())) return notify("Evidence links must start with https://", "error");
    setEvidenceBusy(true);
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/evidence`, { method: "POST", body: JSON.stringify({ url: evidenceUrl.trim(), label: evidenceLabel.trim() }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) throw new Error(data.error || "Could not add evidence.");
      setEvidenceUrl(""); setEvidenceLabel("");
      notify("Evidence added to the case record.");
      await onRefresh?.();
    } catch (e2) { notify(e2.message || "Could not add evidence.", "error"); }
    finally { setEvidenceBusy(false); }
  }

  async function endHearing() {
    if (!isJudge) return;
    const ok = await confirmAction({ title: `End hearing ${c.caseNumber || ""}?`, message: "This closes the live workspace. The case stays open until a verdict is recorded.", confirmText: "End hearing" });
    if (!ok) return;
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/hearing/end`, { method: "PATCH" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) throw new Error(data.error || "Could not end hearing.");
      notify("Hearing ended.");
      await onRefresh?.();
    } catch (e) { notify(e.message || "Could not end hearing.", "error"); }
  }

  async function addWitness() {
    const name = await promptAction({ title: "Add witness", message: "Witness name:", placeholder: "Name...", confirmText: "Add", required: true });
    if (!name) return;
    try {
      await apiFetch(`/api/cad/cases/${c._id}/subpoena`, { method: "POST", body: JSON.stringify({ witnessName: name }) });
      notify("Witness subpoena issued.");
      onRefresh();
    } catch (e) { notify(e.message || "Failed.", "error"); }
  }

  async function addVictimStatement() {
    const text = await promptAction({ title: "Victim statement", message: "Enter statement:", placeholder: "Statement...", confirmText: "Submit", required: true });
    if (!text) return;
    try {
      await apiFetch(`/api/cad/cases/${c._id}/victim-statement`, { method: "PATCH", body: JSON.stringify({ text }) });
      notify("Statement added.");
      onRefresh();
    } catch (e) { notify(e.message || "Failed.", "error"); }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-gradient-to-br from-zinc-950/80 via-zinc-950/75 to-rose-950/35 p-3 backdrop-blur-md sm:p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="court-hearing-title" className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-zinc-900/98 via-zinc-900/96 to-[#21131b]/95 shadow-2xl shadow-black/50" onClick={(e) => e.stopPropagation()}>
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-rose-400/70 to-transparent" />
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-700 bg-zinc-900/80">
          <div>
            <p className="flex items-center gap-2 text-[10px] font-bold tracking-[.2em] text-rose-300 uppercase"><Scale size={14} /> {liveSession ? "Court is in session" : "Court hearing workspace"}</p>
            <h2 id="court-hearing-title" className="mt-1 text-lg font-bold text-white">{c.caseNumber || "Case"} · {c.defendantName}</h2>
            <p className="text-xs text-zinc-400">{(c.charges || []).join(" · ") || "No charges"} · <span className="capitalize">{String(viewerRole || cadJob || "participant").replace(/_/g, " ")}</span></p>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300"><X size={20} /></button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-white/10 bg-black/10 px-4 overflow-x-auto sm:px-6">
          {tabs.map((t) => (
            <button key={t.key} onClick={() => setTab(t.key)} className={`px-3 py-3 text-xs font-bold tracking-wider uppercase whitespace-nowrap border-b-2 transition ${tab === t.key ? "border-rose-400 text-rose-300" : "border-transparent text-zinc-400 hover:text-white"}`}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 sm:p-6">
          {tab === "overview" && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="bg-zinc-800/40 rounded-lg px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1">Defendant</p>
                  <p className="text-white font-bold">{c.defendantName}</p>
                </div>
                <div className="bg-zinc-800/40 rounded-lg px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1">Status</p>
                  <p className="text-white font-bold">{c.status}</p>
                </div>
                <div className="bg-zinc-800/40 rounded-lg px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1">Judge</p>
                  <p className="text-white font-bold">{c.judgeName || "Unassigned"}</p>
                </div>
                <div className="bg-zinc-800/40 rounded-lg px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1">Prosecutor</p>
                  <p className="text-white font-bold">{c.prosecutorName || "Unassigned"}</p>
                </div>
                <div className="bg-zinc-800/40 rounded-lg px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1">Lawyer</p>
                  <p className="text-white font-bold">{c.lawyerName || "Unassigned"}</p>
                </div>
                <div className="bg-zinc-800/40 rounded-lg px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1">Hearing</p>
                  <p className="text-white font-bold">{fmt(c.hearingAt)}</p>
                </div>
              </div>
              {c.reason && (
                <div className="bg-zinc-800/40 rounded-lg px-4 py-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1">Summary / Arrest notes</p>
                  <p className="text-zinc-200 text-sm">{c.reason}</p>
                </div>
              )}
              {isJudge && liveSession && <div className="flex justify-end border-t border-white/10 pt-3"><button onClick={endHearing} className="inline-flex items-center gap-2 rounded-lg border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-200 hover:bg-rose-500/20"><X size={14} />End live hearing</button></div>}
            </div>
          )}

          {tab === "evidence" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3"><h3 className="text-zinc-300 text-xs font-bold tracking-widest uppercase">Evidence submitted ({(c.evidence || []).length})</h3><span className="rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[10px] font-bold uppercase text-zinc-400">Case record</span></div>
              {canSubmitEvidence && <form onSubmit={submitEvidence} className="grid gap-2 rounded-xl border border-white/10 bg-black/15 p-3 sm:grid-cols-[1fr_1.5fr_auto]"><input value={evidenceLabel} onChange={(e) => setEvidenceLabel(e.target.value)} maxLength={160} placeholder="Evidence title" className={INPUT} /><input value={evidenceUrl} onChange={(e) => setEvidenceUrl(e.target.value)} type="url" placeholder="https:// evidence link" className={INPUT} /><button disabled={evidenceBusy} className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{evidenceBusy ? "Adding..." : "Add evidence"}</button></form>}
              {(c.evidence || []).length === 0 ? <p className="text-zinc-600 text-xs italic">No evidence submitted yet.</p> : (
                <div className="space-y-2">
                  {(c.evidence || []).map((e, i) => (
                    <div key={i} className="flex flex-wrap items-center gap-2 bg-zinc-800/40 border border-zinc-700 rounded-lg px-4 py-3 text-xs">
                      <span className="text-[10px] font-bold uppercase rounded-full border px-1.5 py-0.5 bg-amber-500/15 text-amber-300 border-amber-500/30">{e.side}</span>
                      <a href={e.url} target="_blank" rel="noopener noreferrer" className="text-amber-300 font-semibold hover:underline break-all flex-1">{e.label || "Evidence link"}</a>
                      <span className="text-zinc-500 text-[10px]">{e.byName || ""} · {fmt(e.at)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "witnesses" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-zinc-300 text-xs font-bold tracking-widest uppercase" style={{ fontFamily: "Georgia, serif" }}>Witnesses &amp; subpoenas ({(c.subpoenas || []).length})</h3>
                {(isJudge || isDA) && <button onClick={addWitness} className="px-3 py-1.5 rounded-lg bg-amber-600/80 hover:bg-amber-500 text-white text-[11px] font-bold">Issue subpoena</button>}
              </div>
              {(c.subpoenas || []).length === 0 ? <p className="text-zinc-600 text-xs italic">No witnesses subpoenaed.</p> : (
                <div className="space-y-2">
                  {(c.subpoenas || []).map((s, i) => (
                    <div key={i} className="bg-zinc-800/40 border border-zinc-700 rounded-lg px-4 py-3 text-xs">
                      <p className="text-white font-bold">{s.witnessName}</p>
                      <p className="text-zinc-500 text-[10px]">Status: {s.status || "issued"} · {fmt(s.at)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "statements" && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-zinc-300 text-xs font-bold tracking-widest uppercase" style={{ fontFamily: "Georgia, serif" }}>Victim statements ({(c.victimStatements || []).length})</h3>
                {!isJuror && <button onClick={addVictimStatement} className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold">Add statement</button>}
              </div>
              {(c.victimStatements || []).length === 0 ? <p className="text-zinc-600 text-xs italic">No victim statements.</p> : (
                <div className="space-y-2">
                  {(c.victimStatements || []).map((v, i) => (
                    <div key={i} className="bg-zinc-800/40 border border-zinc-700 rounded-lg px-4 py-3 text-xs text-zinc-200">
                      <p>{v.text}</p>
                      <p className="text-zinc-500 text-[10px] mt-1">{v.byName || ""} · {fmt(v.at)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "verdict" && (
            <div className="space-y-3">
              <h3 className="text-zinc-300 text-xs font-bold tracking-widest uppercase">{isJudge ? "Judge ruling" : "Verdict"}</h3>
              {c.status === "decided" && c.verdict ? (
                <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-4 py-3 text-xs text-zinc-200">
                  <span className="font-bold text-emerald-300">{OUTCOME_LABEL[c.verdict.outcome] || c.verdict.outcome}</span>
                  {c.verdict.sentenceMinutes ? ` · ${c.verdict.sentenceMinutes}m jail` : ""}
                  {c.verdict.fineAmount ? ` · $${Number(c.verdict.fineAmount).toLocaleString()} fine` : ""}
                  <p className="text-zinc-500 text-[10px] mt-1">By {c.verdict.byName} · {fmt(c.verdict.at)}</p>
                </div>
              ) : (
                isJudge ? <form onSubmit={(e) => { e.preventDefault(); submitVerdict(); }} className="space-y-3 rounded-xl border border-rose-400/15 bg-rose-500/5 p-4">
                  <p className="text-sm font-bold text-white">Record the court’s ruling</p>
                  <label className="block space-y-1"><span className="text-[11px] font-bold text-zinc-400">Outcome</span><Select value={verdict.outcome} onChange={(value) => setVerdict({ ...verdict, outcome: value })} buttonClassName="!bg-zinc-900/60 !border-zinc-700 !rounded-lg !px-3 !py-2.5 focus:!border-amber-500/60"><option value="guilty">Guilty</option><option value="not_guilty">Not guilty</option><option value="dismissed">Dismissed</option></Select></label>
                  <div className="grid grid-cols-3 gap-2"><label className="space-y-1"><span className="text-[11px] text-zinc-400">Jail minutes · max 12</span><input inputMode="numeric" value={verdict.sentenceMinutes} onChange={(e) => setVerdict({ ...verdict, sentenceMinutes: e.target.value.replace(/[^\d]/g, "").slice(0, 2) })} className={INPUT} /></label><label className="space-y-1"><span className="text-[11px] text-zinc-400">Fine ($)</span><input inputMode="numeric" value={verdict.fineAmount} onChange={(e) => setVerdict({ ...verdict, fineAmount: e.target.value.replace(/[^\d]/g, "").slice(0, 9) })} className={INPUT} /></label><label className="space-y-1"><span className="text-[11px] text-zinc-400">License points</span><input inputMode="numeric" value={verdict.licensePoints} onChange={(e) => setVerdict({ ...verdict, licensePoints: e.target.value.replace(/[^\d]/g, "").slice(0, 3) })} className={INPUT} /></label></div>
                  <textarea rows={3} maxLength={1000} value={verdict.note} onChange={(e) => setVerdict({ ...verdict, note: e.target.value })} placeholder="Ruling notes for the case record" className={INPUT} />
                  <button disabled={verdictBusy} className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-xs font-bold text-white disabled:opacity-50"><CheckCircle2 size={15} />{verdictBusy ? "Recording..." : "Record verdict"}</button>
                </form> : <p className="text-zinc-400 text-xs">{isDA ? "The judge records the final ruling here. You can continue adding prosecution evidence and notes." : "The judge has not recorded a verdict yet."}</p>
              )}
            </div>
          )}

          {tab === "notes" && (
            <div className="space-y-3">
              <h3 className="text-zinc-300 text-xs font-bold tracking-widest uppercase">{isWitness ? "Your witness notes" : isLawyer ? "Defense notes" : isDA ? "Prosecution notes" : isJudge ? "Judge notes" : "Case notes"}</h3>
              <div className="flex gap-2">
                <input className={`${INPUT} flex-1`} placeholder="Add a note..." value={note} onChange={(e) => setNote(e.target.value)} />
                <button onClick={addNote} className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold">Add</button>
              </div>
              { !isWitness && <label className="inline-flex items-center gap-2 text-[11px] text-zinc-400">Share with all case participants <input type="checkbox" checked={noteVisibility === "shared"} onChange={(e) => setNoteVisibility(e.target.checked ? "shared" : "team")} className="accent-rose-500" /></label> }
              {(c.notes || []).length === 0 ? <p className="text-zinc-600 text-xs italic">No notes yet.</p> : (
                <div className="space-y-2">
                  {(c.notes || []).map((n, i) => (
                    <div key={i} className="bg-zinc-800/40 border border-zinc-700 rounded-lg px-4 py-3 text-xs text-zinc-200">
                      <p>{n.text}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-500">{n.byName || ""} · {n.role || ""} · {fmt(n.at)}<span className={`rounded-full border px-1.5 py-0.5 font-bold uppercase ${n.visibility === "shared" ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300" : "border-white/10 bg-white/5 text-zinc-400"}`}>{n.visibility === "shared" ? "Shared" : "Private"}</span></p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
