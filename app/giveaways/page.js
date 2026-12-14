"use client";
import { useCallback, useEffect, useState } from "react";
import { Gift, PartyPopper, Users, Clock, ExternalLink } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { cleanPrize, messageLink, endsIn } from "@/components/GiveawayAdmin";

// Community giveaways - display only. Active giveaways from the bot's
// giveaway system, each linking to its Discord message. Creating/ending
// giveaways lives under Administration → Giveaways.
const CARD = "bg-[#09090b] border border-zinc-800 rounded-xl p-4";

export default function GiveawaysPage() {
  const [list, setList] = useState(null);

  const load = useCallback(() => {
    apiFetch("/api/giveaways").then(r => r.json()).then(d => setList((Array.isArray(d.giveaways) ? d.giveaways : []).filter(g => !g.ended))).catch(() => setList([]));
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);
  useAutoRefresh(["giveaways"], load, 0);

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h2 className="text-white font-bold text-xl flex items-center gap-2"><Gift className="w-5 h-5 text-rose-400" /> Giveaways</h2>
        <p className="text-zinc-500 text-sm mt-0.5">Active giveaways - open the Discord post and hit <span className="text-emerald-300 font-bold">Enter</span> to join.</p>
      </div>

      {!list ? <p className="text-zinc-500 text-sm text-center py-10">Loading...</p> : list.length === 0 ? (
        <p className="text-zinc-500 text-sm italic text-center py-10 border border-dashed border-zinc-800 rounded-xl bg-[#09090b]">No active giveaways right now - check back soon!</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {list.map(g => {
            const link = messageLink(g);
            return (
              <div key={g._id} className={CARD}>
                <p className="text-white font-bold flex items-center gap-2"><Gift className="w-4 h-4 text-rose-400 shrink-0" /> {cleanPrize(g.prize)}
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded border uppercase bg-emerald-500/10 text-emerald-400 border-emerald-500/30 ml-auto shrink-0">Live</span>
                </p>
                <p className="text-zinc-400 text-sm mt-2 flex flex-wrap gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5 text-zinc-500" /> {g.entries} entered</span>
                  <span className="inline-flex items-center gap-1"><PartyPopper className="w-3.5 h-3.5 text-zinc-500" /> {g.winnerCount} winner{g.winnerCount === 1 ? "" : "s"}</span>
                  {g.endTime && <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-zinc-500" /> {endsIn(g.endTime)}</span>}
                </p>
                <div className="flex items-center justify-between mt-3">
                  <span className="text-zinc-600 text-xs">Ends {g.endTime ? new Date(g.endTime).toLocaleString() : "-"}</span>
                  {link && (
                    <a href={link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-bold bg-rose-600 hover:bg-rose-500 text-white text-xs px-3 py-1.5 rounded-lg transition-all active:scale-95">
                      <ExternalLink className="w-3.5 h-3.5" /> View giveaway
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
