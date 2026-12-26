"use client";
import { useCallback, useEffect, useState } from "react";
import { User, DollarSign, Scale, Check, X, FileText, Clock } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction } from "@/lib/dialog";

const INPUT = "w-full bg-zinc-900/60 border border-zinc-700 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-amber-500/60 placeholder:text-zinc-500";

export default function DefendantPortal({ division }) {
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [meId, setMeId] = useState(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch("/api/me/role").then((r) => r.json()).then((d) => { if (!cancelled) setMeId(d?.discordId || null); }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/cad/cases?division=${division}`);
      const d = await res.json().catch(() => ({}));
      const all = Array.isArray(d.cases) ? d.cases : [];
      const mine = meId ? all.filter((c) => [c.defendantDiscordId, c.lawyerId, c.judgeId, c.createdById].some((id) => String(id) === String(meId))) : all;
      setCases(mine);
    } catch {
      setCases([]);
    } finally {
      setLoading(false);
    }
  }, [division, meId]);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(["court"], load, 30000);

  async function postBail(c) {
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/bail/post`, { method: "POST" });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Bail posted.");
      load();
    } catch (e) { notify(e.message || "Failed.", "error"); }
  }

  async function respondPlea(c, accept) {
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/plea/respond`, { method: "POST", body: JSON.stringify({ accept }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify(accept ? "Plea accepted." : "Plea declined.");
      load();
    } catch (e) { notify(e.message || "Failed.", "error"); }
  }

  if (loading) return <p className="text-zinc-500 text-sm italic">Loading your cases...</p>;
  if (cases.length === 0) return <p className="text-zinc-500 text-sm italic">No cases found for you in this division.</p>;

  return (
    <div className="space-y-3">
      <h3 className="text-zinc-300 text-xs font-bold tracking-widest uppercase flex items-center gap-2" style={{ fontFamily: "Georgia, serif" }}>
        <User size={14} className="text-sky-400" /> Defendant portal
      </h3>
      {cases.map((c) => (
        <div key={c._id} className="bg-zinc-900/60 border border-zinc-800 rounded-lg px-4 py-3 space-y-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <span className="text-white text-sm font-bold">{c.caseNumber || "Case"} · {c.defendantName}</span>
            <span className="text-[10px] font-bold uppercase rounded-full border px-2 py-0.5 bg-zinc-800 text-zinc-300 border-zinc-700">{c.status}</span>
          </div>
          <p className="text-zinc-500 text-[11px]">{(c.charges || []).join(" · ") || "No charges"}</p>
          <p className="text-zinc-500 text-[11px]">Judge: {c.judgeName || "Unassigned"} · Lawyer: {c.lawyerName || "Unassigned"}</p>
          {c.bailAmount > 0 && !c.bailPosted && c.status !== "decided" && (
            <div className="flex items-center gap-2">
              <span className="text-amber-300 text-sm font-bold">Bail: ${c.bailAmount.toLocaleString()}</span>
              <button onClick={() => postBail(c)} className="px-3 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-bold">Post bail</button>
            </div>
          )}
          {c.pleaOffer && c.pleaOffer.status === "pending" && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2 space-y-2">
              <p className="text-amber-200 text-xs font-bold">Plea offer: {c.pleaOffer.charge} · {c.pleaOffer.sentenceMinutes}m jail · ${c.pleaOffer.fineAmount} fine</p>
              <div className="flex gap-2">
                <button onClick={() => respondPlea(c, true)} className="px-3 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-bold">Accept</button>
                <button onClick={() => respondPlea(c, false)} className="px-3 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-500 text-white text-[11px] font-bold">Decline</button>
              </div>
            </div>
          )}
          {c.status === "decided" && c.verdict && (
            <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-lg px-3 py-2 text-xs text-zinc-200">
              <span className="font-bold text-emerald-300">{c.verdict.outcome?.replace("_", " ")}</span>
              {c.verdict.sentenceMinutes ? ` · ${c.verdict.sentenceMinutes}m jail` : ""}
              {c.verdict.fineAmount ? ` · $${Number(c.verdict.fineAmount).toLocaleString()} fine` : ""}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}