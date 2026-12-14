"use client";
import { useState, useEffect } from "react";
import { CalendarOff, ArrowLeft } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction } from "@/lib/dialog";
import Link from "next/link";

export default function LOAPage() {
  const [loas, setLoas] = useState([]);
  const [days, setDays] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [loaTemplate, setLoaTemplate] = useState("");
  const [coverage, setCoverage] = useState(null);
  const [endingId, setEndingId] = useState(null);

  const fetchLoas = () => { apiFetch('/api/staff/loa/me').then(r => r.json()).then(setLoas).catch(() => {}); };
  useEffect(() => { fetchLoas(); }, []);
  useEffect(() => { apiFetch('/api/me/preferences').then((r) => r.json()).then((p) => setLoaTemplate(p?.loaTemplate || "")).catch(() => {}); }, []);
  // Coverage warning: how many staff are already out during the chosen window.
  const loadCoverage = () => {
    const d = parseInt(days, 10);
    if (!Number.isInteger(d) || d < 7) { setCoverage(null); return; }
    apiFetch(`/api/staff/loa/coverage?days=${d}`).then((r) => r.json()).then((c) => { if (!c.error) setCoverage(c); }).catch(() => {});
  };
  useEffect(loadCoverage, [days]);
  useAutoRefresh(["loa"], () => { fetchLoas(); loadCoverage(); }, 30000);

  const endLoaEarly = async (loa) => {
    if (!(await confirmAction({ title: "End your LOA early?", message: "You'll be marked as returned now: the LOA role is removed and quota tracking resumes. This shows on your LOA record." }))) return;
    setEndingId(loa._id);
    try {
      const res = await apiFetch(`/api/staff/loa/${loa._id}/end`, { method: "POST", body: JSON.stringify({}) });
      const d = await res.json();
      if (d.success) { notify("Welcome back - your LOA has ended."); fetchLoas(); }
      else notify(d.error || "Could not end LOA.", "error");
    } catch (e) { notify(e.message, "error"); }
    setEndingId(null);
  };

  const submitLOA = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      const res = await apiFetch('/api/staff/loa', { method: 'POST', body: JSON.stringify({ days: parseInt(days), reason }) });
      const data = await res.json();
      if (res.ok) { notify("LOA Requested!"); setDays(""); setReason(""); fetchLoas(); } 
      else notify(`Error: ${data.error}`);
    } catch (err) { notify(err.message, "error"); }
    setLoading(false);
  };

  const inputClass = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/50 transition-all placeholder:text-zinc-600";

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      <Link href="/staff" className="inline-flex items-center gap-2 text-zinc-400 hover:text-white text-sm font-bold transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to Staff Panel
      </Link>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-8 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-48 h-48 bg-emerald-500/5 rounded-full blur-3xl" />
          <h1 className="text-2xl font-extrabold text-white mb-8 flex items-center gap-3">
            <CalendarOff className="text-emerald-400 w-7 h-7" /> Request LOA
          </h1>
          <form onSubmit={submitLOA} className="space-y-5 relative z-10">
            <div>
              <label className="text-zinc-400 text-sm font-bold mb-2 block">Duration (Days)</label>
              <input type="number" min="7" value={days} onChange={(e) => setDays(e.target.value)} required placeholder="Minimum 7 days" className={inputClass} />
              {coverage && coverage.maxOut > 0 && (() => {
                const threshold = Math.max(4, Math.ceil((coverage.totalStaff || 0) * 0.2));
                const peak = coverage.maxDate ? new Date(coverage.maxDate).toLocaleDateString(undefined, { day: "2-digit", month: "short" }) : "";
                return coverage.maxOut >= threshold ? (
                  <p className="mt-2 text-xs font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2">Heads up: {coverage.maxOut} staff would be on LOA at peak during your window{peak ? ` (${peak})` : ""} - HR may ask you to adjust your dates.</p>
                ) : (
                  <p className="mt-2 text-xs text-zinc-500">During your window, up to {coverage.maxOut} staff {coverage.maxOut === 1 ? "is" : "are"} on LOA{peak ? ` (peak ${peak})` : ""}.</p>
                );
              })()}
            </div>
            <div>
              <label className="text-zinc-400 text-sm font-bold mb-2 block">Detailed Reason</label>
              {loaTemplate && (
                <button type="button" onClick={() => setReason((r) => (r ? `${r}\n${loaTemplate}` : loaTemplate))} className="mb-2 inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-300 transition-colors cursor-pointer">
                  Insert my LOA template
                </button>
              )}
              <textarea value={reason} onChange={(e) => setReason(e.target.value)} required placeholder="Please provide a detailed reason..." className={`${inputClass} h-32`} />
            </div>
            <button type="submit" disabled={loading} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-3.5 rounded-xl font-bold transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-emerald-900/20 disabled:opacity-50">
              {loading ? "Submitting..." : "Submit Request"}
            </button>
          </form>
        </div>

        <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-8">
          <h2 className="text-lg font-bold text-white mb-6">My LOA History</h2>
          {loas.length === 0 ? (
            <p className="text-zinc-500 text-sm italic py-8 text-center border border-dashed border-zinc-800 rounded-xl">You have no LOA history.</p>
          ) : (
            <div className="space-y-3">
              {loas.map((loa) => (
                <div key={loa._id} className="bg-[#09090b] p-5 rounded-xl border border-zinc-800 flex flex-col justify-between gap-3 hover:border-zinc-700 transition-colors">
                  <div className="flex items-center justify-between">
                    <p className="text-white font-bold">{loa.days} Days</p>
                    <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-widest border ${
                      loa.status === 'approved' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                      loa.status === 'denied' ? 'bg-rose-500/10 text-rose-400 border-rose-500/20' :
                      'bg-amber-500/10 text-amber-400 border-amber-500/20'
                    }`}>
                      {loa.status}
                    </span>
                  </div>
                  <p className="text-zinc-400 text-sm line-clamp-2">{loa.reason}</p>
                  <p className="text-zinc-600 text-xs font-medium">Starts: {new Date(loa.startsAt).toLocaleDateString()}{loa.endsAt ? ` · Ends: ${new Date(loa.endsAt).toLocaleDateString()}` : ""}</p>
                  {loa.earlyReturnedAt && <p className="text-emerald-400 text-xs font-semibold">Returned early {new Date(loa.earlyReturnedAt).toLocaleDateString()}</p>}
                  {loa.status === 'approved' && !loa.earlyReturnedAt && !loa.forceEndedAt && new Date(loa.endsAt) > new Date() && (
                    <button onClick={() => endLoaEarly(loa)} disabled={endingId === loa._id} className="self-start mt-1 text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-600/15 text-emerald-300 border border-emerald-600/25 hover:bg-emerald-600/25 transition-all disabled:opacity-50 cursor-pointer">
                      {endingId === loa._id ? "Ending..." : "End LOA early - I'm back"}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}