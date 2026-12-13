"use client";
import { useState } from "react";
import { Search, FileText, Gavel, User, ExternalLink } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify } from "@/lib/dialog";

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const fmtD = (d) => d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "-";
const BADGE = {
  approved: "bg-emerald-500/10 text-emerald-300 border-emerald-500/25",
  denied: "bg-rose-500/10 text-rose-300 border-rose-500/25",
  submitted: "bg-amber-500/10 text-amber-300 border-amber-500/25",
  pending: "bg-amber-500/10 text-amber-300 border-amber-500/25",
  processing: "bg-blue-500/10 text-blue-300 border-blue-500/25",
  reviewed: "bg-zinc-500/10 text-zinc-400 border-zinc-500/25",
  cancelled: "bg-zinc-500/10 text-zinc-400 border-zinc-500/25",
};
const TYPE_LABELS = {
  erlc_staff: "ER:LC Staff Application",
  discord_staff: "Discord Staff Application",
  partnership_manager: "Partnership Manager Application",
  ban: "Ban Appeal",
  strike: "Strike Appeal",
  blacklist: "Blacklist Appeal",
};

function ResultCard({ title, icon: Icon, res, emptyText }) {
  return (
    <div className="card p-6">
      <h3 className="text-white font-bold flex items-center gap-2 mb-4"><Icon className="w-5 h-5 text-rose-400" /> {title}</h3>
      {!res ? <p className="text-zinc-500 text-sm italic">Enter your Discord User ID above and check {title.toLowerCase()} status.</p>
        : !res.found ? <p className="text-zinc-500 text-sm italic">{emptyText}</p>
        : (
          <div className="space-y-2 text-sm">
            <p className="flex items-center justify-between gap-3 flex-wrap">
              <span className="text-zinc-400">{TYPE_LABELS[res.type] || res.type || "-"}</span>
              <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-1 rounded-md border ${BADGE[res.decision || res.status] || BADGE[res.status] || BADGE.pending}`}>{res.decision || res.status}</span>
            </p>
            {res.submittedAt && <p className="text-zinc-500 text-xs">Submitted {fmtD(res.submittedAt)}</p>}
            {res.createdAt && <p className="text-zinc-500 text-xs">Filed {fmtD(res.createdAt)}</p>}
            {res.reviewedAt && <p className="text-zinc-500 text-xs">Reviewed {fmtD(res.reviewedAt)}</p>}
            {(res.reviewReason || res.reviewNote) && (
              <div className="bg-black/40 border border-white/5 rounded-xl p-3.5">
                <p className="text-zinc-500 text-[10px] uppercase font-bold mb-1">Reason given</p>
                <p className="text-rose-200 text-sm whitespace-pre-wrap break-words">{res.reviewReason || res.reviewNote}</p>
              </div>
            )}
          </div>
        )}
    </div>
  );
}

export default function TrackPage() {
  const [discordId, setDiscordId] = useState("");
  const [appRes, setAppRes] = useState(null);
  const [appealRes, setAppealRes] = useState(null);
  const [busy, setBusy] = useState("");

  const lookup = async (kind) => {
    const id = discordId.trim();
    if (!/^\d{17,20}$/.test(id)) { notify("Enter a valid Discord User ID (17-20 digits).", "error"); return; }
    setBusy(kind);
    try {
      const r = await apiFetch(`/api/track/${kind}?discordId=${encodeURIComponent(id)}`);
      const d = await r.json();
      if (kind === "application") setAppRes(d || { found: false });
      else setAppealRes(d || { found: false });
    } catch (e) { notify(e.message, "error"); }
    finally { setBusy(""); }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-white flex items-center gap-2.5"><Search className="w-6 h-6 text-rose-400" /> Application &amp; Appeal Tracker</h2>
        <p className="text-zinc-500 text-sm mt-1.5">Check the status of your latest staff application or punishment appeal. Your Discord User ID is the number in your profile (right-click your avatar → Copy User ID, with Developer Mode on).</p>
      </div>

      <div className="card p-6">
        <label className="text-zinc-400 text-xs font-bold uppercase tracking-widest">Discord User ID</label>
        <input className={`${INPUT} mt-2`} inputMode="numeric" placeholder="e.g. 123456789012345678" value={discordId} onChange={(e) => setDiscordId(e.target.value)} />
        <div className="flex gap-2 mt-4 flex-wrap">
          <button disabled={busy === "application"} onClick={() => lookup("application")} className="bg-rose-600 hover:bg-rose-500 text-white px-4 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer flex items-center gap-2"><FileText className="w-4 h-4" /> {busy === "application" ? "Checking..." : "Check application"}</button>
          <button disabled={busy === "appeal"} onClick={() => lookup("appeal")} className="bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 px-4 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer flex items-center gap-2"><Gavel className="w-4 h-4" /> {busy === "appeal" ? "Checking..." : "Check appeal"}</button>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <ResultCard title="Application" icon={FileText} res={appRes} emptyText="No application found for this Discord ID." />
        <ResultCard title="Appeal" icon={Gavel} res={appealRes} emptyText="No appeal found for this Discord ID." />
      </div>

      {/^\d{17,20}$/.test(discordId.trim()) && (
        <a href={`/player/${discordId.trim()}`} target="_blank" rel="noreferrer" className="card p-5 flex items-center gap-3 hover:border-rose-500/40 transition-all">
          <User className="w-5 h-5 text-rose-400 shrink-0" />
          <span className="flex-1 text-left">
            <span className="block text-white font-bold text-sm">View public player profile</span>
            <span className="block text-zinc-500 text-xs mt-0.5">CAD characters, licenses, vehicles and court record for this Discord ID.</span>
          </span>
          <ExternalLink className="w-4 h-4 text-zinc-500 shrink-0" />
        </a>
      )}
    </div>
  );
}
