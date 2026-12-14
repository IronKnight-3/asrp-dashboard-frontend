"use client";
import { useState, useEffect } from "react";
import { Mic, Search, RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useRealtime } from "@/lib/realtime";

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";

// Searchable voice transcripts: spoken CAD-dispatch traffic the bot
// transcribed while joined to a VC (kind=speech) + voice-channel text
// chat (kind=voicechat), written by the bot, kept 30 days. Lives on
// the Discord Staff page (Discord VCs are DS territory).
export default function VcTranscriptsSection() {
  const [q, setQ] = useState("");
  const [userId, setUserId] = useState("");
  const [entries, setEntries] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const load = () => {
    setLoading(true);
    const p = new URLSearchParams({ limit: "100" });
    if (q.trim()) p.set("q", q.trim());
    if (userId.trim()) p.set("userId", userId.trim());
    apiFetch(`/api/vc-transcripts?${p}`).then((r) => r.json()).then((d) => { if (!d.error) { setEntries(d.entries || []); setTotal(d.total || 0); } }).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(() => { const t = setTimeout(load, 350); return () => clearTimeout(t); }, [q, userId]);
  useEffect(() => { const iv = setInterval(load, 60000); return () => clearInterval(iv); }, [q, userId]);
  useRealtime(["vc-transcripts"], load);
  return (
    <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-1 flex-wrap gap-2">
        <h2 className="text-sm font-bold text-white flex items-center gap-2"><Mic className="w-4 h-4 text-rose-400" /> VC Transcripts <span className="text-zinc-500 font-normal">({total} matching)</span></h2>
        <button onClick={load} title="Refresh transcripts" className="p-1.5 rounded-lg bg-zinc-800/70 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors"><RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /></button>
      </div>
      <p className="text-zinc-500 text-xs mb-3">Spoken CAD-dispatch traffic the bot heard while joined to a voice channel, plus voice-channel text chat. Kept 30 days. Search by word or phrase, or filter by Discord user ID.</p>
      <div className="flex gap-2 flex-wrap mb-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search transcripts…" className={`${INPUT} pl-9`} />
        </div>
        <input value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="Discord user ID" className={`${INPUT} w-44`} />
      </div>
      {entries.length === 0 ? (
        <p className="text-zinc-500 text-xs py-6 text-center">{loading ? "Loading transcripts…" : "No transcripts match. Spoken lines are captured only while the bot is joined to a voice channel for dispatch."}</p>
      ) : (
        <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {entries.map((e) => (
            <div key={e._id} className="bg-black/40 border border-white/5 rounded-xl px-3 py-2.5">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className={`text-[10px] font-bold uppercase rounded-full border px-1.5 py-0.5 ${e.kind === "speech" ? "bg-rose-500/15 text-rose-300 border-rose-500/30" : "bg-zinc-700/40 text-zinc-300 border-zinc-600/60"}`}>{e.kind === "speech" ? "Spoken" : "VC chat"}</span>
                <span className="text-zinc-500 text-[11px]">{new Date(e.createdAt).toLocaleString()}</span>
                {(e.channelName || e.channelId) && <span className="text-zinc-400 text-[11px]"># {e.channelName || e.channelId}</span>}
                {e.userId && <span className="text-zinc-500 text-[11px] font-mono">user {e.userId}</span>}
              </div>
              <p className="text-zinc-200 text-sm break-words">{e.text}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
