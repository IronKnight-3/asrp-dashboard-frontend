"use client";
import { useState } from "react";
import { Ban, CheckCircle2, Gavel, Search, ShieldCheck } from "lucide-react";
import Link from "next/link";

// Public ban-status lookup — no login required. Enter a Discord
// username, Discord ID, or in-game (Roblox) name and see whether an
// active ban (Discord or ER:LC) is on record, with a link to appeal.
const API = process.env.NEXT_PUBLIC_API_URL || "https://asrp-dashboard-api.onrender.com";
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";

function BanRow({ icon: Icon, title, date, caseId, reason }) {
  return (
    <div className="bg-[#09090b] border border-rose-500/30 rounded-xl px-4 py-3 text-left">
      <p className="flex items-center gap-2 text-rose-300 font-bold text-sm"><Icon className="w-4 h-4" /> {title}</p>
      <p className="text-zinc-400 text-xs mt-1">
        {caseId && <span className="font-mono text-zinc-300">{caseId} · </span>}
        {date ? new Date(date).toLocaleString() : "Date on record"}
      </p>
      {reason && <p className="text-zinc-300 text-sm mt-1">{reason}</p>}
    </div>
  );
}

export default function BanCheckPage() {
  const [q, setQ] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const check = async () => {
    const query = q.trim();
    if (!query) { setError("Enter a username, Discord ID, or in-game name first."); return; }
    setLoading(true); setError(""); setResult(null);
    try {
      const r = await fetch(`${API}/api/public/ban-check?q=${encodeURIComponent(query)}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Lookup failed — please try again.");
      setResult(d);
    } catch (e) { setError(e.message || "Lookup failed — please try again."); }
    finally { setLoading(false); }
  };

  return (
    <main className="min-h-screen bg-[#09090b] text-white flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-rose-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="relative w-full max-w-md space-y-4">
        <div className="text-center">
          <img src="/logo.svg" alt="Arkansas State Roleplay" className="w-16 h-16 mx-auto mb-3 rounded-2xl" />
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center justify-center gap-2"><ShieldCheck className="w-6 h-6 text-rose-500" /> Ban Status Check</h1>
          <p className="text-zinc-400 text-sm mt-1">Check whether a Discord or ER:LC ban is on record for you.</p>
        </div>

        <div className="bg-[#18181b]/80 backdrop-blur-2xl border border-zinc-800 rounded-2xl p-5 space-y-3 shadow-2xl">
          <div className="flex gap-2">
            <input value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === "Enter") check(); }} placeholder="Discord username, ID, or in-game name" className={INPUT} />
            <button onClick={check} disabled={loading} className="shrink-0 inline-flex items-center gap-1.5 font-bold bg-rose-600 hover:bg-rose-500 text-white px-4 rounded-xl text-sm transition-all active:scale-95 disabled:opacity-50 cursor-pointer">
              <Search className="w-4 h-4" /> {loading ? "…" : "Check"}
            </button>
          </div>
          {error && <p className="text-rose-400 text-sm">{error}</p>}

          {result && !result.banned && (
            <div className="bg-[#09090b] border border-emerald-500/30 rounded-xl px-4 py-3 flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <p className="text-sm text-zinc-200"><span className="font-bold text-emerald-300">No active ban found</span> for “{result.displayName}”. If you were banned under a different name, try that instead.</p>
            </div>
          )}
          {result && result.banned && (
            <div className="space-y-2.5">
              <p className="flex items-center gap-2 text-rose-300 font-bold text-sm"><Ban className="w-4 h-4" /> Active ban on record for “{result.displayName}”</p>
              {result.discordBan && <BanRow icon={ShieldCheck} title="Discord ban" date={result.discordBan.date} caseId={result.discordBan.caseId} reason={result.discordBan.reason} />}
              {result.erlcBan && <BanRow icon={Gavel} title="In-game (ER:LC) ban" date={result.erlcBan.date} caseId={null} reason={result.erlcBan.reason} />}
              <Link href="/appeals" className="inline-flex items-center justify-center gap-2 w-full font-bold bg-rose-600 hover:bg-rose-500 text-white px-4 py-2.5 rounded-xl text-sm transition-all active:scale-[0.98]">
                <Gavel className="w-4 h-4" /> Appeal this ban
              </Link>
              <p className="text-zinc-500 text-xs text-center">Appeals need Discord sign-in — banned users can still sign in to appeal.</p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
