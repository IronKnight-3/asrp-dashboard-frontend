"use client";
import { useCallback, useEffect, useState } from "react";
import { Gift, PartyPopper, Users, Clock, Plus, Square } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction } from "@/lib/dialog";

// Giveaways — connected to the bot's giveaway system (shared collection).
// Anyone can view; Management/ Ownership can create one (posts the start
// container with an Enter button in Discord) and end one early — the bot
// sweeps expired giveaways every 15s and announces the winners.
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const CARD = "bg-[#09090b] border border-zinc-800 rounded-xl p-4";
const BTN = "inline-flex items-center justify-center gap-2 font-bold transition-all duration-200 ease-out active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";

function endsIn(endTime) {
  const ms = new Date(endTime) - Date.now();
  if (ms <= 0) return "ending shortly…";
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m}m left`;
  const h = Math.floor(m / 60), rem = m % 60;
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h left` : `${h}h ${rem}m left`;
}

export default function GiveawaysPage() {
  const [role, setRole] = useState(null);
  const [list, setList] = useState(null);
  const [channels, setChannels] = useState([]);
  const [form, setForm] = useState({ channelId: "", prize: "", winnerCount: 1, durationMinutes: 60 });
  const [busy, setBusy] = useState(false);

  const isMgmt = role === "management" || role === "ownership";

  const load = useCallback(() => {
    apiFetch("/api/giveaways").then(r => r.json()).then(d => setList(Array.isArray(d.giveaways) ? d.giveaways : [])).catch(e => { notify(e.message, "error"); setList([]); });
  }, []);

  useEffect(() => {
    fetch("/api/auth/me").then(r => r.json()).then(d => setRole(d.role || null)).catch(() => {});
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    if (!isMgmt) return;
    apiFetch("/api/giveaways/channels").then(r => r.json()).then(d => setChannels(Array.isArray(d.channels) ? d.channels : [])).catch(() => {});
  }, [isMgmt]);

  const create = async () => {
    if (!form.channelId) return notify("Pick a channel first.", "error");
    if (!form.prize.trim()) return notify("Enter a prize.", "error");
    setBusy(true);
    try {
      const r = await apiFetch("/api/giveaways", { method: "POST", body: JSON.stringify({ ...form, prize: form.prize.trim() }) });
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      notify("Giveaway posted in Discord!", "success");
      setForm({ channelId: "", prize: "", winnerCount: 1, durationMinutes: 60 });
      load();
    } catch (e) { notify(e.message, "error"); }
    finally { setBusy(false); }
  };

  const endNow = async (g) => {
    if (!(await confirmAction({ title: "End giveaway", message: `End the “${g.prize}” giveaway now? The bot will pick the winner(s) right away.`, confirmText: "End giveaway", danger: true }))) return;
    try {
      const r = await apiFetch(`/api/giveaways/${g._id}/end`, { method: "POST", body: JSON.stringify({}) });
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      notify("Giveaway ending — the bot will announce the winner shortly.", "success");
      load();
    } catch (e) { notify(e.message, "error"); }
  };

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h2 className="text-white font-bold text-xl flex items-center gap-2"><Gift className="w-5 h-5 text-rose-400" /> Giveaways</h2>
        <p className="text-zinc-500 text-sm mt-0.5">Live giveaways run by the bot — hit <span className="text-emerald-300 font-bold">Enter</span> on the Discord post to join.</p>
      </div>

      {isMgmt && (
        <div className={`${CARD} space-y-3`}>
          <h3 className="text-white font-bold text-sm flex items-center gap-2"><Plus className="w-4 h-4 text-rose-400" /> Start a giveaway</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <select value={form.channelId} onChange={e => setForm(f => ({ ...f, channelId: e.target.value }))} className={INPUT}>
              <option value="">Select channel…</option>
              {channels.map(c => <option key={c.id} value={c.id}>{c.type === 5 ? "📢" : "#"} {c.name}</option>)}
            </select>
            <input value={form.prize} onChange={e => setForm(f => ({ ...f, prize: e.target.value }))} placeholder="Prize (e.g. 10,000 in-game cash)" className={INPUT} />
            <label className="text-xs text-zinc-400 font-bold uppercase tracking-wider">Winners
              <input type="number" min="1" max="10" value={form.winnerCount} onChange={e => setForm(f => ({ ...f, winnerCount: parseInt(e.target.value, 10) || 1 }))} className={`${INPUT} mt-1`} />
            </label>
            <label className="text-xs text-zinc-400 font-bold uppercase tracking-wider">Duration (minutes)
              <input type="number" min="1" value={form.durationMinutes} onChange={e => setForm(f => ({ ...f, durationMinutes: parseInt(e.target.value, 10) || 60 }))} className={`${INPUT} mt-1`} />
            </label>
          </div>
          <button onClick={create} disabled={busy} className={`${BTN} bg-rose-600 hover:bg-rose-500 text-white text-sm px-4 py-2.5 rounded-xl hover:scale-[1.02]`}>
            <PartyPopper className="w-4 h-4" /> {busy ? "Posting…" : "Post giveaway"}
          </button>
        </div>
      )}

      {!list ? <p className="text-zinc-500 text-sm text-center py-10">Loading…</p> : list.length === 0 ? (
        <p className="text-zinc-500 text-sm italic text-center py-10 border border-dashed border-zinc-800 rounded-xl bg-[#09090b]">No giveaways yet.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {list.map(g => (
            <div key={g._id} className={`${CARD} ${g.ended ? "opacity-60" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <p className="text-white font-bold flex items-center gap-2"><Gift className="w-4 h-4 text-rose-400" /> {g.prize}</p>
                {g.ended
                  ? <span className="text-[10px] font-bold px-2 py-0.5 rounded border uppercase bg-zinc-500/10 text-zinc-400 border-zinc-500/30">Ended</span>
                  : <span className="text-[10px] font-bold px-2 py-0.5 rounded border uppercase bg-emerald-500/10 text-emerald-400 border-emerald-500/30">Live</span>}
              </div>
              <p className="text-zinc-400 text-sm mt-2 flex flex-wrap gap-x-4 gap-y-1">
                <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5 text-zinc-500" /> {g.entries} entered</span>
                <span className="inline-flex items-center gap-1"><PartyPopper className="w-3.5 h-3.5 text-zinc-500" /> {g.winnerCount} winner{g.winnerCount === 1 ? "" : "s"}</span>
                {!g.ended && g.endTime && <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-zinc-500" /> {endsIn(g.endTime)}</span>}
              </p>
              {g.ended && Array.isArray(g.winners) && g.winners.length > 0 && (
                <p className="text-zinc-400 text-sm mt-1">🏆 Winner{g.winners.length === 1 ? "" : "s"}: {g.winners.map(w => `<@${w}>`).join(", ")}</p>
              )}
              <div className="flex items-center justify-between mt-3">
                <span className="text-zinc-600 text-xs">Started {g.createdAt ? new Date(g.createdAt).toLocaleString() : "—"}</span>
                {isMgmt && !g.ended && (
                  <button onClick={() => endNow(g)} className={`${BTN} bg-zinc-900 hover:bg-rose-600 text-zinc-300 hover:text-white border border-zinc-800 text-xs px-3 py-1.5 rounded-lg`}>
                    <Square className="w-3.5 h-3.5" /> End now
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
