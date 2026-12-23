"use client";
import { useEffect, useState } from "react";
import { Scale, Gavel, Check, X, FileText } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction, promptAction } from "@/lib/dialog";

export default function CourtAppeals({ division }) {
  const [appeals, setAppeals] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/cad/cases?division=${division}`);
      const d = await res.json().catch(() => ({}));
      const withAppeals = (d.cases || []).filter((c) => c.appeal);
      setAppeals(withAppeals);
    } catch {
      setAppeals([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [division, load]);
  useAutoRefresh(["court"], load, 30000);

  async function reviewAppeal(c, decision) {
    let note = "";
    if (decision !== "upheld") {
      note = await promptAction({ title: `Review appeal - ${c.caseNumber}`, message: "Add a note (optional):", placeholder: "Reason for decision...", confirmText: "Submit" });
    }
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/appeal/review`, { method: "PATCH", body: JSON.stringify({ decision, note }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify(`Appeal ${decision} for case ${c.caseNumber}.`);
      load();
    } catch (e) { notify(e.message || "Failed to review appeal.", "error"); }
  }

  return (
    <div className="space-y-4">
      <h3 className="text-white text-sm font-extrabold flex items-center gap-2">
        <Scale size={16} className="text-amber-400" /> Appeals ({appeals.length})
      </h3>
      {loading ? (
        <p className="text-zinc-500 text-sm italic">Loading appeals...</p>
      ) : appeals.length === 0 ? (
        <p className="text-zinc-500 text-sm italic">No appeals filed. Defendants can appeal decided cases.</p>
      ) : (
        <div className="space-y-2">
          {appeals.map((c) => (
            <div key={c._id} className="bg-black/40 border border-white/10 rounded-xl px-3.5 py-3 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-[10px] font-bold uppercase rounded-full border px-1.5 py-0.5 ${c.appeal.status === "pending" ? "bg-amber-500/15 text-amber-300 border-amber-500/30" : c.appeal.decision === "upheld" ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" : c.appeal.decision === "overturned" ? "bg-red-500/15 text-red-300 border-red-500/30" : "bg-violet-500/15 text-violet-300 border-violet-500/30"}`}>
                  {c.appeal.status === "pending" ? "Pending review" : (c.appeal.decision || "Reviewed").replace(/_/g, " ")}
                </span>
                <span className="text-white text-sm font-bold">{c.caseNumber} · {c.defendantName}</span>
              </div>
              <p className="text-zinc-500 text-[11px]">Appeal reason: {c.appeal.reason}</p>
              <p className="text-zinc-500 text-[11px]">Filed by {c.appeal.filedBy} on {new Date(c.appeal.filedAt).toLocaleString()}</p>
              {c.appeal.status === "pending" && (
                <div className="flex gap-2">
                  <button onClick={() => reviewAppeal(c, "upheld")} className="px-2.5 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-bold">Uphold</button>
                  <button onClick={() => reviewAppeal(c, "overturned")} className="px-2.5 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-500 text-white text-[11px] font-bold">Overturn</button>
                  <button onClick={() => reviewAppeal(c, "modified")} className="px-2.5 py-1.5 rounded-lg bg-violet-600/80 hover:bg-violet-500 text-white text-[11px] font-bold">Modify</button>
                </div>
              )}
              {c.appeal.status === "reviewed" && c.appeal.note && (
                <p className="text-zinc-400 text-[11px]">Judge note: {c.appeal.note}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
EOF
echo "Created CourtAppeals"