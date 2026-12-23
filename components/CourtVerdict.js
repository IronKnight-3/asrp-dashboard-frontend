"use client";
import { useState } from "react";
import { Scale, User, FileText } from "lucide-react";
import { getSuggestion } from "@/lib/arkansasLaw";

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-lg px-2 py-1.5 text-white text-xs focus:outline-none focus:border-violet-500/50 placeholder:text-zinc-600";

export default function CourtVerdict({ warrant, charge }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ judge: "", prosecutor: "", defense: "", defendant: warrant?.subjectName || "", outcome: "", evidence: "", sentence: "" });
  const sug = charge ? getSuggestion(charge) : null;

  function autoSentence() {
    if (sug) setData((d) => ({ ...d, sentence: String(Math.round((sug.minMonths + sug.maxMonths) / 2)) }));
  }

  if (!open) return (
    <button onClick={() => setOpen(true)} className="mt-2 text-[11px] font-bold text-violet-300 hover:text-violet-200 cursor-pointer">
      ▸ Verdict & evidence
    </button>
  );

  return (
    <div className="mt-2 space-y-2 bg-black/30 rounded-xl p-3 border border-white/5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold text-violet-300 flex items-center gap-1.5"><Scale className="w-3.5 h-3.5" /> Verdict & evidence</span>
        <button onClick={() => setOpen(false)} className="text-zinc-500 hover:text-zinc-300 text-xs">✕</button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <input value={data.judge} onChange={(e) => setData({ ...data, judge: e.target.value })} placeholder="Judge" className={INPUT} />
        <input value={data.prosecutor} onChange={(e) => setData({ ...data, prosecutor: e.target.value })} placeholder="Prosecutor" className={INPUT} />
        <input value={data.defense} onChange={(e) => setData({ ...data, defense: e.target.value })} placeholder="Defense attorney" className={INPUT} />
        <input value={data.defendant} onChange={(e) => setData({ ...data, defendant: e.target.value })} placeholder="Defendant" className={INPUT} />
      </div>
      <select value={data.outcome} onChange={(e) => setData({ ...data, outcome: e.target.value })} className={INPUT}>
        <option value="">Verdict outcome...</option>
        <option value="guilty">Guilty</option>
        <option value="not_guilty">Not guilty</option>
        <option value="dismissed">Dismissed</option>
        <option value="plea_deal">Plea deal</option>
      </select>
      <div className="flex gap-2 items-center">
        <input value={data.sentence} onChange={(e) => setData({ ...data, sentence: e.target.value })} placeholder="Sentence (minutes)" className={`${INPUT} flex-1`} />
        {sug && <button onClick={autoSentence} className="px-2 py-1.5 rounded-lg bg-violet-600/80 hover:bg-violet-500 text-white text-[10px] font-bold whitespace-nowrap">Auto (Ark. law)</button>}
      </div>
      {sug && <p className="text-[10px] text-violet-300">Ark. {sug.statute} · {sug.class} · Range: {sug.minMonths}-{sug.maxMonths}m · Fine up to ${sug.fine.toLocaleString()}</p>}
      <textarea value={data.evidence} onChange={(e) => setData({ ...data, evidence: e.target.value })} placeholder="Evidence & notes" rows={3} className={INPUT} />
      <button onClick={() => { if (!data.outcome) return alert("Select a verdict outcome."); alert("Verdict logged: " + data.outcome + " - " + (data.sentence || 0) + "m"); }} className="w-full px-3 py-2 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-xs font-bold">
        Log verdict
      </button>
    </div>
  );
}
