"use client";
import { useCallback, useEffect, useState } from "react";
import { FileText, Printer, Copy, Clock, Scale } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify } from "@/lib/dialog";

export default function CourtTranscripts({ division }) {
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/cad/cases?division=${division}`);
      const d = await res.json().catch(() => ({}));
      setCases((d.cases || []).filter((c) => c.status === "decided" || c.status === "settled"));
    } catch {
      setCases([]);
    } finally {
      setLoading(false);
    }
  }, [division]);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(["court"], load, 30000);

  function generateTranscript(c) {
    const lines = [];
    lines.push("═══════════════════════════════════════");
    lines.push("          COURT TRANSCRIPT");
    lines.push("═══════════════════════════════════════");
    lines.push("");
    lines.push(`Case Number: ${c.caseNumber || "N/A"}`);
    lines.push(`Case Type: ${c.caseType || "Criminal"}`);
    lines.push(`Division: ${c.division || "N/A"}`);
    lines.push(`Status: ${c.status || "N/A"}`);
    lines.push("");
    lines.push("───────────────────────────────────────");
    lines.push("PARTIES");
    lines.push("───────────────────────────────────────");
    lines.push(`Defendant: ${c.defendantName || "Unknown"}`);
    if (c.plaintiffName) lines.push(`Plaintiff: ${c.plaintiffName}`);
    lines.push(`Judge: ${c.judgeName || "Unassigned"}`);
    if (c.prosecutorName) lines.push(`Prosecutor: ${c.prosecutorName}`);
    if (c.defenseAttorneyName) lines.push(`Defense Attorney: ${c.defenseAttorneyName}`);
    lines.push("");
    lines.push("───────────────────────────────────────");
    lines.push("CHARGES");
    lines.push("───────────────────────────────────────");
    if (c.charges && c.charges.length > 0) {
      c.charges.forEach((ch, i) => lines.push(`${i + 1}. ${ch}`));
    } else {
      lines.push("No charges filed.");
    }
    lines.push("");
    if (c.evidence && c.evidence.length > 0) {
      lines.push("───────────────────────────────────────");
      lines.push("EVIDENCE");
      lines.push("───────────────────────────────────────");
      c.evidence.forEach((e, i) => {
        lines.push(`${i + 1}. ${e.type || "Evidence"}: ${e.description || ""}`);
        if (e.fileUrl) lines.push(`   File: ${e.fileUrl}`);
      });
      lines.push("");
    }
    if (c.events && c.events.length) {
      lines.push("───────────────────────────────────────");
      lines.push("EVENT LOG");
      lines.push("───────────────────────────────────────");
      c.events.forEach((e) => lines.push(`${new Date(e.at).toLocaleString()} - ${e.type}${e.outcome ? " (" + e.outcome + ")" : ""}`));
      lines.push("");
    }
    lines.push("───────────────────────────────────────");
    lines.push("VERDICT");
    lines.push("───────────────────────────────────────");
    if (c.verdict) {
      lines.push(`Outcome: ${c.verdict.outcome || "N/A"}`);
      if (c.verdict.sentenceMinutes) lines.push(`Sentence: ${c.verdict.sentenceMinutes} minutes`);
      if (c.verdict.fineAmount) lines.push(`Fine: $${Number(c.verdict.fineAmount).toLocaleString()}`);
      if (c.verdict.probationMonths) lines.push(`Probation: ${c.verdict.probationMonths} months`);
      if (c.verdict.note) lines.push(`Note: ${c.verdict.note}`);
      lines.push(`Decided by: ${c.verdict.byName || "N/A"}`);
      if (c.verdict.at) lines.push(`Date: ${new Date(c.verdict.at).toLocaleString()}`);
    } else {
      lines.push("No verdict recorded.");
    }
    lines.push("");
    if (c.appeal) {
      lines.push("───────────────────────────────────────");
      lines.push("APPEAL");
      lines.push("───────────────────────────────────────");
      lines.push(`Reason: ${c.appeal.reason}`);
      lines.push(`Filed by: ${c.appeal.filedBy}`);
      lines.push(`Status: ${c.appeal.status}`);
      if (c.appeal.decision) lines.push(`Decision: ${c.appeal.decision}`);
      if (c.appeal.note) lines.push(`Judge note: ${c.appeal.note}`);
      lines.push("");
    }
    lines.push("═══════════════════════════════════════");
    lines.push(`Generated: ${new Date().toLocaleString()}`);
    lines.push("═══════════════════════════════════════");
    return lines.join("\n");
  }

  function copyTranscript(c) {
    const text = generateTranscript(c);
    navigator.clipboard.writeText(text).then(() => notify("Transcript copied to clipboard.")).catch(() => notify("Failed to copy.", "error"));
  }

  function printTranscript(c) {
    const text = generateTranscript(c);
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<pre style="font-family: monospace; font-size: 12px; white-space: pre-wrap; padding: 20px;">${text.replace(/</g, "&lt;")}</pre>`);
    w.document.close();
    w.print();
  }

  return (
    <div className="space-y-4">
      <h3 className="text-white text-sm font-extrabold flex items-center gap-2">
        <FileText size={16} className="text-zinc-400" /> Court transcripts ({cases.length})
      </h3>
      {loading ? (
        <p className="text-zinc-500 text-sm italic">Loading cases...</p>
      ) : cases.length === 0 ? (
        <p className="text-zinc-500 text-sm italic">No decided cases available for transcripts.</p>
      ) : (
        <div className="space-y-2">
          {cases.map((c) => (
            <div key={c._id} className="bg-zinc-900/40 border border-zinc-700 rounded-xl px-3.5 py-3 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <span className="text-white text-sm font-bold">{c.caseNumber} · {c.defendantName}</span>
                  <span className="text-zinc-500 text-[11px] ml-2">{c.caseType || "Criminal"} · {c.status}</span>
                </div>
                <div className="flex gap-1.5">
                  <button onClick={() => setSelected(selected?._id === c._id ? null : c)} className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-bold">
                    {selected?._id === c._id ? "Hide" : "View"}
                  </button>
                  <button onClick={() => copyTranscript(c)} className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-bold flex items-center gap-1">
                    <Copy size={11} /> Copy
                  </button>
                  <button onClick={() => printTranscript(c)} className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-bold flex items-center gap-1">
                    <Printer size={11} /> Print
                  </button>
                </div>
              </div>
              {selected?._id === c._id && (
                <pre className="bg-[#09090b] border border-zinc-800 rounded-lg p-3 text-[10px] text-zinc-300 font-mono whitespace-pre-wrap max-h-96 overflow-auto">
                  {generateTranscript(c)}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
