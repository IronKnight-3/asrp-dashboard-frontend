"use client";
import { useCallback, useEffect, useState } from "react";
import { Briefcase, Scale, User, Check, X, FileText, DollarSign } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction, promptAction } from "@/lib/dialog";

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-rose-500/50 placeholder:text-zinc-600";

export default function DistrictAttorney({ division }) {
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedCase, setSelectedCase] = useState(null);
  const [pleaOffer, setPleaOffer] = useState({ charge: "", sentence: "", fine: "" });

  const load = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/cad/cases?division=${division}&da=true`);
      const d = await res.json().catch(() => ({}));
      if (!res.ok || d.error) throw new Error(d.error || "Could not load DA cases.");
      setLoadError("");
      setCases(Array.isArray(d.cases) ? d.cases : (Array.isArray(d) ? d : []));
    } catch (e) {
      setLoadError(e.message || "Could not load DA cases.");
      setCases([]);
    } finally {
      setLoading(false);
    }
  }, [division]);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(["court"], load, 30000);

  async function fileCharges(c) {
    const charges = await promptAction({ title: `File charges - ${c.defendantName}`, message: "Enter charges (comma-separated):", placeholder: "e.g., Theft, Assault, DUI", confirmText: "File charges" });
    if (!charges) return;
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/charges`, { method: "PATCH", body: JSON.stringify({ charges: charges.split(",").map((x) => x.trim()).filter(Boolean) }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Charges filed successfully.");
      load();
    } catch (e) { notify(e.message || "Failed to file charges.", "error"); }
  }

  async function offerPlea(c) {
    if (!pleaOffer.charge) return notify("Enter a charge for the plea deal.", "error");
    const ok = await confirmAction({ title: `Offer plea deal to ${c.defendantName}?`, message: `Charge: ${pleaOffer.charge}, Sentence: ${pleaOffer.sentence || 0}m, Fine: $${pleaOffer.fine || 0}. The defendant will be notified.`, confirmText: "Offer plea" });
    if (!ok) return;
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/plea`, { method: "POST", body: JSON.stringify({ charge: pleaOffer.charge, sentenceMinutes: Number(pleaOffer.sentence) || 0, fineAmount: Number(pleaOffer.fine) || 0 }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Plea deal offered. Defendant will be notified.");
      setPleaOffer({ charge: "", sentence: "", fine: "" });
      setSelectedCase(null);
      load();
    } catch (e) { notify(e.message || "Failed to offer plea.", "error"); }
  }

  async function setBail(c) {
    const amount = await promptAction({ title: `Set bail - ${c.defendantName}`, message: "Enter bail amount ($):", placeholder: "5000", confirmText: "Set bail" });
    if (!amount) return;
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/bail`, { method: "PATCH", body: JSON.stringify({ bailAmount: Number(amount) }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify(`Bail set at $${Number(amount).toLocaleString()}.`);
      load();
    } catch (e) { notify(e.message || "Failed to set bail.", "error"); }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h3 className="text-white text-sm font-extrabold flex items-center gap-2"><Briefcase size={16} className="text-amber-400" /> District Attorney ({cases.length} active cases)</h3>
      </div>

      {loading ? (
        <p className="text-zinc-500 text-sm italic">Loading DA cases...</p>
      ) : loadError ? (
        <p className="rounded-lg border border-amber-500/25 bg-amber-500/[0.05] p-3 text-sm text-amber-800">This workspace is for approved District Attorney and DA staff CAD jobs. Apply on Licenses and have staff approve the job. <a href="/licenses" className="font-bold underline">Open Licenses</a>.</p>
      ) : cases.length === 0 ? (
        <p className="text-zinc-500 text-sm italic">No cases assigned to the DA. Cases appear here when LEO files charges.</p>
      ) : (
        <div className="space-y-2">
          {cases.map((c) => (
            <div key={c._id} className="bg-black/40 border border-white/10 rounded-xl px-3.5 py-3 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-white text-sm font-bold">{c.caseNumber || "Case"} · {c.defendantName}</span>
                {c.bailAmount > 0 && <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30">Bail: ${c.bailAmount.toLocaleString()}</span>}
              </div>
              <p className="text-zinc-500 text-[11px]">
                {(c.charges || []).join(" · ") || "No charges filed"}
                {c.judgeName ? ` · Judge ${c.judgeName}` : ""}
              </p>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => fileCharges(c)} className="px-2.5 py-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-500 text-white text-[11px] font-bold">File charges</button>
                <button onClick={() => setBail(c)} className="px-2.5 py-1.5 rounded-lg bg-amber-600/80 hover:bg-amber-500 text-white text-[11px] font-bold">Set bail</button>
                <button onClick={() => setSelectedCase(c)} className="px-2.5 py-1.5 rounded-lg bg-violet-600/80 hover:bg-violet-500 text-white text-[11px] font-bold">Offer plea deal</button>
              </div>
              {selectedCase?._id === c._id && (
                <div className="mt-2 p-3 bg-black/30 rounded-lg border border-white/5 space-y-2">
                  <p className="text-white text-xs font-bold">Plea deal offer</p>
                  <div className="flex flex-wrap gap-2">
                    <input value={pleaOffer.charge} onChange={(e) => setPleaOffer({ ...pleaOffer, charge: e.target.value })} placeholder="Charge" className={`${INPUT} flex-1 min-w-[120px]`} />
                    <input type="number" value={pleaOffer.sentence} onChange={(e) => setPleaOffer({ ...pleaOffer, sentence: e.target.value })} placeholder="Sentence (min)" className={`${INPUT} !w-auto min-w-[100px]`} />
                    <input type="number" value={pleaOffer.fine} onChange={(e) => setPleaOffer({ ...pleaOffer, fine: e.target.value })} placeholder="Fine ($)" className={`${INPUT} !w-auto min-w-[100px]`} />
                    <button onClick={() => offerPlea(c)} className="px-2.5 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-bold">Send offer</button>
                    <button onClick={() => setSelectedCase(null)} className="px-2.5 py-1.5 rounded-lg bg-white/5 text-zinc-300 text-[11px] font-bold">Cancel</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
