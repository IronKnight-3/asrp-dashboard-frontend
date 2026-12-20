"use client";
import { useEffect, useState } from "react";
import { ScrollText, Pin, Megaphone, CalendarClock, Wrench, Sparkles, ArrowLeft } from "lucide-react";
import Link from "next/link";
import DiscordMarkdown from "@/components/DiscordMarkdown";

// Public changelog - no login required. Lists published entries from
// GET /api/public/changelog (managed in Administration → Changelog).
const API = process.env.NEXT_PUBLIC_API_URL || "https://asrp-dashboard-api.onrender.com";

const TAG_STYLE = {
  update: { icon: Sparkles, label: "Update", cls: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
  event: { icon: CalendarClock, label: "Event", cls: "bg-sky-500/15 text-sky-300 border-sky-500/30" },
  fix: { icon: Wrench, label: "Fix", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  announcement: { icon: Megaphone, label: "Announcement", cls: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
};

export default function ChangelogPage() {
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 12000);
    fetch(`${API}/api/public/changelog`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => { if (d.error) throw new Error(d.error); setEntries(d.entries || []); })
      .catch((e) => setError(e.name === "AbortError" ? "The API took too long to respond - check NEXT_PUBLIC_API_URL in Vercel." : (e.message || "Could not load the changelog.")));
    return () => { clearTimeout(t); ctrl.abort(); };
  }, []);

  return (
    <main className="text-white relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-rose-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="relative w-full max-w-2xl mx-auto px-4 pt-12 pb-16 space-y-4">
        <div className="text-center">
          <img src="/logo.svg" alt="Arkansas State Roleplay" className="w-16 h-16 mx-auto mb-3 rounded-2xl" />
          <h1 className="text-2xl font-extrabold tracking-tight flex items-center justify-center gap-2"><ScrollText className="w-6 h-6 text-rose-500" /> Server Changelog</h1>
          <p className="text-zinc-400 text-sm mt-1">Updates, events and fixes for Arkansas State Roleplay.</p>
        </div>

        {error && <p className="text-rose-400 text-sm text-center">{error}</p>}
        {!entries && !error && <p className="text-zinc-500 text-sm italic text-center">Loading changelog...</p>}
        {entries && entries.length === 0 && <p className="text-zinc-500 text-sm italic text-center">Nothing posted yet - check back soon.</p>}

        {(entries || []).map((e) => {
          const tag = TAG_STYLE[e.tag] || TAG_STYLE.update;
          const Icon = tag.icon;
          return (
            <article key={e._id} className={`bg-[#18181b]/80 backdrop-blur-2xl border rounded-2xl p-5 shadow-2xl ${e.pinned ? "border-rose-500/40" : "border-zinc-800"}`}>
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-md border ${tag.cls}`}><Icon className="w-3 h-3" /> {tag.label}</span>
                {e.pinned && <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-md border bg-white/5 text-zinc-300 border-white/10"><Pin className="w-3 h-3" /> Pinned</span>}
                <span className="text-zinc-500 text-xs ml-auto">{e.createdAt ? new Date(e.createdAt).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : ""}</span>
              </div>
              <h2 className="text-white font-extrabold text-lg mt-2.5">{e.title}</h2>
              <div className="mt-1.5"><DiscordMarkdown text={e.body} /></div>
            </article>
          );
        })}

        <div className="text-center pt-2">
          <Link href="/" className="inline-flex items-center gap-1.5 text-zinc-400 hover:text-white text-sm font-bold transition-colors"><ArrowLeft className="w-4 h-4" /> Back to dashboard</Link>
        </div>
      </div>
    </main>
  );
}
