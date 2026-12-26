"use client";
import { useCallback, useEffect, useState } from "react";
import { User, DollarSign, Scale, Check, X, FileText, Clock, Gavel } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction } from "@/lib/dialog";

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
      // Show only cases where the current user is a party (defendant, lawyer, judge, or creator).
      const mine = (d.cases || []).filter((c) => {
        if (!meId) return true;
        return [c.defendantDiscordId, c.lawyerId, c.judgeId, c.createdById].some((id) => String(id) === String(meId));
      });
      setCases((prev) => (prev.length === mine.length && prev.every((c, i) => c && c._id === (mine[i]?._id || null)) ? prev : mine));
    } catch {
      setCases([]);
    } finally {
      setLoading(false);
    }
  }, [division, meId]);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(["court"], load, 30000);

  async function postBail(c) {
    const ok = await confirmAction({ title: `Post bail - $${(c.bailAmount || 0).toLocaleString()}?`, message: "This will deduct from your bank account.", confirmText: "Post bail" });
    if (!ok) return;
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/bail/post`, { method: "POST" });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Bail posted successfully. You are released.");
      load();
    } catch (e) { notify(e.message || "Failed to post bail.", "error"); }
  }

  async function respondToPlea(c, accept) {
    const ok = await confirmAction({ title: `${accept ? "Accept" : "Decline"} plea deal?`, message: accept ? "You will be sentenced according to the plea terms." : "The case will proceed to trial.", confirmText: accept ? "Accept" : "Decline", danger: !accept });
    if (!ok) return;
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/plea/respond`, { method: "POST", body: JSON.stringify({ accept }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify(accept ? "Plea deal accepted." : "Plea deal declined.");
      load();
    } catch (e) { notify(e.message || "Failed.", "error"); }
  }

  const casesWithBail = cases.filter((c) => c.bailAmount > 0 && !c.bailPosted && c.status !== "decided");
  const casesWithPlea = cases.filter((c) => c.pleaOffer && c.pleaOffer.status === "pending");

  const inSession = cases.some((c) => c.status === "in_hearing" || (c.status === "scheduled" && c.hearingAt && new Date(c.hearingAt) <= new Date(Date.now() + 30 * 60000)));
  return (
    <div className={`space-y-4 relative rounded-2xl p-3 ${inSession ? "bg-gradient-to-br from-amber-900/20 via-zinc-900/40 to-zinc-950 border border-amber-500/30" : ""}`}>
      {inSession && <div className="absolute inset-0 -z-10 opacity-30 pointer-events-none rounded-2xl" style={{background:"radial-gradient(ellipse at top, #7f1d1d 0%, #1c1917 60%, #09090b 100%)"}} />}
      {inSession && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30">
          <Gavel size={16} className="text-amber-300" />
          <span className="text-amber-200 text-xs font-extrabold">A hearing involving you is in session</span>
        </div>
      )}
      <h3 className="text-white text-sm font-extrabold flex items-center gap-2">
        <User size={16} className="text-sky-400" /> Defendant portal
      </h3>

      {casesWithBail.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-extrabold tracking-widest text-amber-300">BAIL AVAILABLE ({casesWithBail.length})</p>
          {casesWithBail.map((c) => (
            <div key={c._id} className="bg-black/40 border border-amber-500/30 rounded-xl px-3.5 py-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-white text-sm font-bold">{c.caseNumber} · {c.defendantName}</span>
                <span className="text-amber-300 text-sm font-extrabold">${(c.bailAmount || 0).toLocaleString()}</span>
              </div>
              <button onClick={() => postBail(c)} className="px-3 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-bold">Post bail</button>
            </div>
          ))}
        </div>
      )}

      {casesWithPlea.length > 0 && (
        <div className="space-y-2">
          <p className="text-[10px] font-extrabold tracking-widest text-violet-300">PLEA DEALS OFFERED ({casesWithPlea.length})</p>
          {casesWithPlea.map((c) => (
            <div key={c._id} className="bg-black/40 border border-violet-500/30 rounded-xl px-3.5 py-3 space-y-2">
              <p className="text-white text-sm font-bold">{c.caseNumber} · {c.defendantName}</p>
              <div className="bg-violet-500/10 rounded-lg px-3 py-2 text-xs text-violet-200 space-y-1">
                <p><span className="font-bold">Charge:</span> {c.pleaOffer.charge}</p>
                <p><span className="font-bold">Sentence:</span> {c.pleaOffer.sentenceMinutes} minute(s)</p>
                <p><span className="font-bold">Fine:</span> ${c.pleaOffer.fineAmount.toLocaleString()}</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => respondToPlea(c, true)} className="px-3 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1"><Check size={12} /> Accept</button>
                <button onClick={() => respondToPlea(c, false)} className="px-3 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-500 text-white text-[11px] font-bold flex items-center gap-1"><X size={12} /> Decline</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {casesWithBail.length === 0 && casesWithPlea.length === 0 && (
        <p className="text-zinc-500 text-sm italic">No bail or plea deals pending for you.</p>
      )}
    </div>
  );
}
