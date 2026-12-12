"use client";
import { useState } from "react";
import { Search, Scale, CheckCircle2, XCircle, Hourglass, ArrowLeft, Gavel } from "lucide-react";
import Link from "next/link";

// Public appeal/application status lookup — no login required. Enter
// your Discord User ID to see recent applications and appeals with
// their current status (GET /api/public/appeal-check).
const API = process.env.NEXT_PUBLIC_API_URL || "https://asrp-dashboard-api.onrender.com";
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";

function StatusChip({ status }) {
  const s = String(status || "").toLowerCase();
  if (s === "approved") return <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 rounded-full"><CheckCircle2 className="w-3.5 h-3.5" /> Approved</span>;
  if (s === "denied" || s === "rejected") return <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-300 bg-rose-500/10 border border-rose-500/25 px-2 py-0.5 rounded-full"><XCircle className="w-3.5 h-3.5" /> Denied</span>;
  return <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-300 bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 rounded-full"><Hourglass className="w-3.5 h-3.5" /> {status || "Pending"}</span>;
}

export default function AppealCheckPage() {
  const [q, setQ] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const check = async () => {
    const id = q.trim();
    if (!/^\d{17,20}$/.test(id)) { setError("Enter a valid Discord User ID (17–20 digits). You can copy it from Discord settings → Advanced → Developer Mode."); return; }
    setLoading(true); setError(""); setResult(null);
    try {
      const r = await fetch(`${API}/api/public/appeal-check?discordId=${encodeURIComponent(id)}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Lookup failed — please try again.");
      setResult(d);
    } catch (e) { setError(e.message || "Lookup failed — please try again."); }
    finally { setLoading(false); }
  };

  return (
    <main className="min-h-screen bg-[#09090b] text-white relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-rose-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="relative w-full max-w-xl mx-auto px-4 pt-12 pb-16 space-y-4">
        <div className="text-center">
          <img src="/logo.svg" alt="Arkansas State Roleplay" className="w-16 h-16 mx-auto mb-3 rounded-2xl" />
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center justify-center gap-2"><Scale className="w-6 h-6 text-rose-500" /> Appeal &amp; Application Status</h1>
          <p className="text-zinc-400 text-sm mt-1">Check the status of your recent appeals and applications.</p>
        </div>

        <div className="bg-[#18181b]/80 backdrop-blur-2xl border border-zinc-800 rounded-2xl p-5 space-y-3 shadow-2xl">
          <div className="flex gap-2">
            <input value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === "Enter") check(); }} placeholder="Your Discord User ID" inputMode="numeric" className={INPUT} />
            <button onClick={check} disabled={loading} className="shrink-0 inline-flex items-center gap-1.5 font-bold bg-rose-600 hover:bg-rose-500 text-white px-4 rounded-xl text-sm transition-all active:scale-95 disabled:opacity-50 cursor-pointer">
              <Search className="w-4 h-4" /> {loading ? "…" : "Check"}
            </button>
          </div>
          {error && <p className="text-rose-400 text-sm">{error}</p>}

          {result && result.found === 0 && (
            <p className="text-zinc-400 text-sm">No appeals or applications found for that Discord ID. If you submitted under a different account, try that ID instead.</p>
          )}

          {result && result.found > 0 && (
            <div className="space-y-4">
              {result.applications?.length > 0 && (
                <div>
                  <p className="text-zinc-400 text-xs font-bold uppercase tracking-wider mb-2">Applications</p>
                  <div className="space-y-2">
                    {result.applications.map((a, i) => (
                      <div key={i} className="bg-[#09090b] border border-white/10 rounded-xl px-4 py-3">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <p className="text-white font-bold text-sm capitalize">{a.type}</p>
                          <StatusChip status={a.decision || a.status} />
                        </div>
                        <p className="text-zinc-500 text-xs mt-1">
                          Submitted {a.submittedAt ? new Date(a.submittedAt).toLocaleString() : "—"}
                          {a.reviewedAt ? ` · Reviewed ${new Date(a.reviewedAt).toLocaleString()}` : " · Not reviewed yet"}
                        </p>
                        {a.reviewReason && <p className="text-zinc-300 text-sm mt-1.5">{a.reviewReason}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {result.appeals?.length > 0 && (
                <div>
                  <p className="text-zinc-400 text-xs font-bold uppercase tracking-wider mb-2">Appeals</p>
                  <div className="space-y-2">
                    {result.appeals.map((a, i) => (
                      <div key={i} className="bg-[#09090b] border border-white/10 rounded-xl px-4 py-3">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <p className="text-white font-bold text-sm capitalize">{a.type}</p>
                          <StatusChip status={a.status} />
                        </div>
                        <p className="text-zinc-500 text-xs mt-1">
                          Submitted {a.createdAt ? new Date(a.createdAt).toLocaleString() : "—"}
                          {a.reviewedAt ? ` · Reviewed ${new Date(a.reviewedAt).toLocaleString()}` : " · Not reviewed yet"}
                        </p>
                        {a.reviewNote && <p className="text-zinc-300 text-sm mt-1.5">{a.reviewNote}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <Link href="/appeals" className="inline-flex items-center justify-center gap-2 w-full font-bold bg-rose-600 hover:bg-rose-500 text-white px-4 py-2.5 rounded-xl text-sm transition-all active:scale-[0.98]">
                <Gavel className="w-4 h-4" /> Submit an appeal
              </Link>
            </div>
          )}
        </div>

        <div className="text-center">
          <Link href="/" className="inline-flex items-center gap-1.5 text-zinc-400 hover:text-white text-sm font-bold transition-colors"><ArrowLeft className="w-4 h-4" /> Back to dashboard</Link>
        </div>
      </div>
    </main>
  );
}
