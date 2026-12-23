"use client";
import { useEffect, useState } from "react";
import { Shield, AlertTriangle, Check, Clock, User, Calendar } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction, promptAction } from "@/lib/dialog";

export default function ProbationTracking({ division }) {
  const [probations, setProbations] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/cad/probation?division=${division}`);
      const d = await res.json().catch(() => ({}));
      setProbations(Array.isArray(d.probations) ? d.probations.map(p => ({ ...p.probation, _id: p._id, defendantName: p.defendantName, caseNumber: p.caseNumber, charge: (p.charges || []).join(", ") })) : (Array.isArray(d) ? d : []));
    } catch {
      setProbations([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [division, load]);
  useAutoRefresh(["court"], load, 30000);

  async function flagViolation(p) {
    const reason = await promptAction({ title: `Flag violation - ${p.defendantName}`, message: "Describe the probation violation:", placeholder: "e.g., Failed drug test, missed check-in...", confirmText: "Flag violation", required: true });
    if (!reason) return;
    try {
      const res = await apiFetch(`/api/cad/probation/${p._id}/violation`, { method: "POST", body: JSON.stringify({ reason }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Violation flagged. Case updated.");
      load();
    } catch (e) { notify(e.message || "Failed to flag violation.", "error"); }
  }

  async function completeProbation(p) {
    const ok = await confirmAction({ title: `Complete probation - ${p.defendantName}?`, message: "Mark this probation as successfully completed.", confirmText: "Complete" });
    if (!ok) return;
    try {
      const res = await apiFetch(`/api/cad/probation/${p._id}/complete`, { method: "PATCH" });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Probation completed successfully.");
      load();
    } catch (e) { notify(e.message || "Failed.", "error"); }
  }

  return (
    <div className="space-y-4">
      <h3 className="text-white text-sm font-extrabold flex items-center gap-2">
        <Shield size={16} className="text-amber-400" /> Probation tracking ({probations.length})
      </h3>
      {loading ? (
        <p className="text-zinc-500 text-sm italic">Loading probation records...</p>
      ) : probations.length === 0 ? (
        <p className="text-zinc-500 text-sm italic">No active probation cases. Probation is assigned when a judge sentences with probation terms.</p>
      ) : (
        <div className="space-y-2">
          {probations.map((p) => {
            const expired = p.endsAt && new Date(p.endsAt).getTime() < Date.now();
            const violations = p.violations || [];
            return (
              <div key={p._id} className={`bg-black/40 border rounded-xl px-3.5 py-3 space-y-2 ${expired ? "border-rose-500/30" : "border-white/10"}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`text-[10px] font-bold uppercase rounded-full border px-1.5 py-0.5 ${p.status === "completed" ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" : p.status === "violated" ? "bg-red-500/15 text-red-300 border-red-500/30" : "bg-amber-500/15 text-amber-300 border-amber-500/30"}`}>
                    {p.status || "active"}
                  </span>
                  <span className="text-white text-sm font-bold">{p.defendantName}</span>
                  {p.caseNumber && <span className="text-zinc-500 text-[11px]">({p.caseNumber})</span>}
                </div>
                <p className="text-zinc-500 text-[11px]">
                  {p.charge || "Probation"} · Started {p.startedAt ? new Date(p.startedAt).toLocaleDateString() : "-"}
                  {p.endsAt ? ` · Ends ${new Date(p.endsAt).toLocaleDateString()}` : ""}
                  {p.probationOfficer ? ` · Officer: ${p.probationOfficer}` : ""}
                </p>
                {violations.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-red-300 text-[11px] font-bold">Violations ({violations.length}):</p>
                    {violations.map((v, i) => (
                      <p key={i} className="text-red-200 text-[10px] bg-red-500/10 rounded-lg px-2 py-1">
                        {v.reason} · {v.flaggedAt ? new Date(v.flaggedAt).toLocaleDateString() : ""}
                        {v.flaggedBy ? ` by ${v.flaggedBy}` : ""}
                      </p>
                    ))}
                  </div>
                )}
                {p.status === "active" && (
                  <div className="flex gap-2">
                    <button onClick={() => flagViolation(p)} className="px-2.5 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-500 text-white text-[11px] font-bold">Flag violation</button>
                    <button onClick={() => completeProbation(p)} className="px-2.5 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-bold">Complete probation</button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
EOF
echo "Created"