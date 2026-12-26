"use client";
import { useState } from "react";
import { X, Scale, FileText, Users, Gavel, BookOpen, MessageSquare, Shield, Eye } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction, promptAction } from "@/lib/dialog";

const INPUT = "w-full bg-zinc-900/60 border border-zinc-700 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-amber-500/60 placeholder:text-zinc-500";
const OUTCOME_LABEL = { guilty: "Guilty", not_guilty: "Not guilty", dismissed: "Dismissed" };
const fmt = (d) => (d ? new Date(d).toLocaleString() : "-");

export default function CourtHearingScreen({ c, cadJob: cadJobProp, onClose, onRefresh }) {
  const [cadJob] = useState(() => { try { const r = localStorage.getItem("aksrp-cad-character"); return r ? JSON.parse(r)?.job || null : cadJobProp; } catch { return cadJobProp; } });
  const [tab, setTab] = useState("overview");
  const [note, setNote] = useState("");
  const isJudge = cadJob === "judge";
  const isLawyer = cadJob === "lawyer";
  const isDA = cadJob === "district_attorney" || cadJob === "das_office";
  const isDefendant = false;

  const tabs = [
    { key: "overview", label: "Overview", show: true },
    { key: "evidence", label: "Evidence", show: true },
    { key: "witnesses", label: "Witnesses", show: true },
    { key: "statements", label: "Statements", show: true },
    { key: "verdict", label: "Verdict", show: isJudge || isDA },
    { key: "notes", label: "Notes", show: isJudge || isLawyer || isDA },
  ].filter((t) => t.show);

  async function addNote() {
    if (!note.trim()) return;
    try {
      await apiFetch(`/api/cad/cases/${c._id}/notes`, { method: "POST", body: JSON.stringify({ text: note.trim(), role: cadJob }) });
      notify("Note added.");
      setNote("");
      onRefresh();
    } catch (e) { notify(e.message || "Failed.", "error"); }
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
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-zinc-900 border border-zinc-700 rounded-2xl w-full max-w-5xl max-h-[90vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-700 bg-zinc-900/80">
          <div>
            <p className="text-xs font-bold tracking-[0.3em] text-amber-400/80 uppercase" style={{ fontFamily: "Georgia, serif" }}>Court Hearing</p>
            <h2 className="text-lg font-bold text-white" style={{ fontFamily: "Georgia, serif" }}>{c.caseNumber || "Case"} · {c.defendantName}</h2>
            <p className="text-xs text-zinc-500">{(c.charges || []).join(" · ") || "No charges"}</p>
          </div>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-300"><X size={20} /></button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-zinc-700 px-6 overflow-x-auto">
          {tabs.map((t) => (
            <button key={t.key} onClick={() => setTab(t.key)} className={`px-4 py-2.5 text-xs font-bold tracking-wider uppercase whitespace-nowrap border-b-2 transition ${tab === t.key ? "border-amber-400 text-amber-300" : "border-transparent text-zinc-500 hover:text-zinc-300"}`}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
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
            </div>
          )}

          {tab === "evidence" && (
            <div className="space-y-3">
              <h3 className="text-zinc-300 text-xs font-bold tracking-widest uppercase" style={{ fontFamily: "Georgia, serif" }}>Evidence submitted ({(c.evidence || []).length})</h3>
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
                <button onClick={addVictimStatement} className="px-3 py-1.5 rounded-lg bg-amber-600/80 hover:bg-amber-500 text-white text-[11px] font-bold">Add statement</button>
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
              <h3 className="text-zinc-300 text-xs font-bold tracking-widest uppercase" style={{ fontFamily: "Georgia, serif" }}>Verdict</h3>
              {c.status === "decided" && c.verdict ? (
                <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-4 py-3 text-xs text-zinc-200">
                  <span className="font-bold text-emerald-300">{OUTCOME_LABEL[c.verdict.outcome] || c.verdict.outcome}</span>
                  {c.verdict.sentenceMinutes ? ` · ${c.verdict.sentenceMinutes}m jail` : ""}
                  {c.verdict.fineAmount ? ` · $${Number(c.verdict.fineAmount).toLocaleString()} fine` : ""}
                  <p className="text-zinc-500 text-[10px] mt-1">By {c.verdict.byName} · {fmt(c.verdict.at)}</p>
                </div>
              ) : (
                <p className="text-zinc-600 text-xs italic">No verdict recorded yet. Use the verdict controls in the case card.</p>
              )}
            </div>
          )}

          {tab === "notes" && (
            <div className="space-y-3">
              <h3 className="text-zinc-300 text-xs font-bold tracking-widest uppercase" style={{ fontFamily: "Georgia, serif" }}>Court notes</h3>
              <div className="flex gap-2">
                <input className={`${INPUT} flex-1`} placeholder="Add a note..." value={note} onChange={(e) => setNote(e.target.value)} />
                <button onClick={addNote} className="px-3 py-2 rounded-lg bg-amber-600/80 hover:bg-amber-500 text-white text-[11px] font-bold">Add</button>
              </div>
              {(c.notes || []).length === 0 ? <p className="text-zinc-600 text-xs italic">No notes yet.</p> : (
                <div className="space-y-2">
                  {(c.notes || []).map((n, i) => (
                    <div key={i} className="bg-zinc-800/40 border border-zinc-700 rounded-lg px-4 py-3 text-xs text-zinc-200">
                      <p>{n.text}</p>
                      <p className="text-zinc-500 text-[10px] mt-1">{n.byName || ""} · {n.role || ""} · {fmt(n.at)}</p>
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