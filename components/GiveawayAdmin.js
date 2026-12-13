"use client";
import { useCallback, useEffect, useState } from "react";
import { Gift, PartyPopper, Users, Clock, Plus, Square, ExternalLink, Megaphone } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction } from "@/lib/dialog";

// Administration → Giveaways. Creates giveaways in the bot's normal
// giveaway system (shared `giveaways` collection - the bot posts/ends/
// announces, entries click the bot's Join button in Discord), and can end any
// giveaway early. Duration is entered in hours or days.
const GUILD_ID = "1459609014475166024";
// Role the bot's /giveaway "Role Ping" uses - the default ping role here too.
const GIVEAWAY_PING_ROLE_ID = "1482023429719724225";
const INPUT = "w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500/50";
const CARD = "border border-white/10 bg-white/[0.02] rounded-xl p-4";
const BTN = "inline-flex items-center justify-center gap-2 font-bold transition-all duration-200 ease-out active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";

// Bot prizes can contain raw Discord mentions (<@&roleId>) - render those
// readably instead of showing the raw markup.
export function cleanPrize(prize) {
  return String(prize || "Giveaway")
    .replace(/<@&(\d+)>/g, "@role")
    .replace(/<@!?(\d+)>/g, "@user")
    .replace(/<#(\d+)>/g, "#channel")
    .trim() || "Giveaway";
}
export function messageLink(g) {
  return g?.channelId && g?.messageId ? `https://discord.com/channels/${GUILD_ID}/${g.channelId}/${g.messageId}` : null;
}
export function endsIn(endTime) {
  const ms = new Date(endTime) - Date.now();
  if (ms <= 0) return "ending shortly...";
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m}m left`;
  const h = Math.floor(m / 60), rem = m % 60;
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h left` : `${h}h ${rem}m left`;
}

export default function GiveawayAdminTab() {
  const [list, setList] = useState(null);
  const [channels, setChannels] = useState([]);
  const [form, setForm] = useState({ channelId: "", prize: "", winnerCount: 1, amount: 1, unit: "days", ping: "none", pingRoleId: GIVEAWAY_PING_ROLE_ID });
  const [pingRoles, setPingRoles] = useState([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    apiFetch("/api/giveaways").then(r => r.json()).then(d => setList(Array.isArray(d.giveaways) ? d.giveaways : [])).catch(e => { notify(e.message, "error"); setList([]); });
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    apiFetch("/api/giveaways/channels").then(r => r.json()).then(d => setChannels(Array.isArray(d.channels) ? d.channels : [])).catch(() => {});
    apiFetch("/api/roles").then(r => r.json()).then(d => { const arr = Array.isArray(d) ? d : (d?.roles || []); setPingRoles(arr.filter(r => String(r.id) !== GUILD_ID).sort((a, b) => (b.position || 0) - (a.position || 0)).slice(0, 200)); }).catch(() => {});
    return () => clearInterval(t);
  }, [load]);

  const create = async () => {
    if (!form.channelId) return notify("Pick a channel first.", "error");
    if (!form.prize.trim()) return notify("Enter a prize.", "error");
    const amount = parseInt(form.amount, 10);
    if (!amount || amount < 1) return notify("Duration must be at least 1 hour.", "error");
    const durationMinutes = form.unit === "days" ? amount * 24 * 60 : amount * 60;
    if (durationMinutes > 60 * 24 * 30) return notify("Maximum duration is 30 days.", "error");
    setBusy(true);
    try {
      const r = await apiFetch("/api/giveaways", { method: "POST", body: JSON.stringify({ channelId: form.channelId, prize: form.prize.trim(), winnerCount: form.winnerCount, durationMinutes, ping: form.ping, pingRoleId: form.ping === "role" ? form.pingRoleId : undefined }) });
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      notify("Giveaway posted in Discord!", "success");
      setForm({ channelId: "", prize: "", winnerCount: 1, amount: 1, unit: "days", ping: "none", pingRoleId: GIVEAWAY_PING_ROLE_ID });
      load();
    } catch (e) { notify(e.message, "error"); }
    finally { setBusy(false); }
  };

  const endNow = async (g) => {
    if (!(await confirmAction({ title: "End giveaway", message: `End the "${cleanPrize(g.prize)}" giveaway now? The bot will pick the winner(s) right away.`, confirmText: "End giveaway", danger: true }))) return;
    try {
      const r = await apiFetch(`/api/giveaways/${g._id}/end`, { method: "POST", body: JSON.stringify({}) });
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      notify("Giveaway ending - the bot will announce the winner shortly.", "success");
      load();
    } catch (e) { notify(e.message, "error"); }
  };

  const active = (list || []).filter(g => !g.ended);

  return (
    <div className="space-y-4">
      <div className="border border-white/10 bg-white/[0.02] rounded-xl p-4 space-y-3">
        <h3 className="text-white font-bold text-sm flex items-center gap-2"><Plus className="w-4 h-4 text-rose-400" /> Start a giveaway</h3>
        <p className="text-zinc-500 text-xs -mt-1">Posts into the normal bot giveaway system - members enter with the button on the Discord post, and the bot ends + announces winners automatically.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <select value={form.channelId} onChange={e => setForm(f => ({ ...f, channelId: e.target.value }))} className={INPUT}>
            <option value="">Select channel...</option>
            {channels.map(c => <option key={c.id} value={c.id}>{c.type === 5 ? "(announcement)" : "#"} {c.name}</option>)}
          </select>
          <input value={form.prize} onChange={e => setForm(f => ({ ...f, prize: e.target.value }))} placeholder="Prize (e.g. 10,000 in-game cash)" className={INPUT} />
          <label className="text-xs text-zinc-400 font-bold uppercase tracking-wider">Winners
            <input type="number" min="1" max="10" value={form.winnerCount} onChange={e => setForm(f => ({ ...f, winnerCount: parseInt(e.target.value, 10) || 1 }))} className={`${INPUT} mt-1`} />
          </label>
          <div>
            <span className="text-xs text-zinc-400 font-bold uppercase tracking-wider">Duration</span>
            <div className="flex gap-2 mt-1">
              <input type="number" min="1" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} className={`${INPUT} flex-1`} />
              <select value={form.unit} onChange={e => setForm(f => ({ ...f, unit: e.target.value }))} className={`${INPUT} !w-auto`} aria-label="Duration unit">
                <option value="hours">Hours</option>
                <option value="days">Days</option>
              </select>
            </div>
          </div>
          <label className="text-xs text-zinc-400 font-bold uppercase tracking-wider">Ping
            <select value={form.ping} onChange={e => setForm(f => ({ ...f, ping: e.target.value }))} className={`${INPUT} mt-1`}>
              <option value="none">No ping</option>
              <option value="everyone">@everyone</option>
              <option value="here">@here</option>
              <option value="role">Role ping</option>
            </select>
            {form.ping === "role" && (
              <select value={form.pingRoleId} onChange={e => setForm(f => ({ ...f, pingRoleId: e.target.value }))} className={`${INPUT} mt-2`}>
                {!pingRoles.some(r => String(r.id) === GIVEAWAY_PING_ROLE_ID) && <option value={GIVEAWAY_PING_ROLE_ID}>@role (default giveaway role)</option>}
                {pingRoles.map(r => <option key={r.id} value={r.id}>@{r.name}</option>)}
              </select>
            )}
          </label>
        </div>
        <button onClick={create} disabled={busy} className={`${BTN} bg-rose-600 hover:bg-rose-500 text-white text-sm px-4 py-2.5 rounded-xl hover:scale-[1.02]`}>
          <PartyPopper className="w-4 h-4" /> {busy ? "Posting..." : "Post giveaway"}
        </button>
      </div>

      <h3 className="text-white font-bold text-sm flex items-center gap-2 pt-1"><Gift className="w-4 h-4 text-rose-400" /> Giveaways {list && `(${active.length} active · ${list.length} total)`}</h3>
      {!list ? <p className="text-zinc-500 text-sm text-center py-10">Loading...</p> : list.length === 0 ? (
        <p className="text-zinc-500 text-sm italic text-center py-10 border border-dashed border-white/10 rounded-xl">No giveaways yet.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {list.map(g => {
            const link = messageLink(g);
            return (
              <div key={g._id} className={`${CARD} ${g.ended ? "opacity-60" : ""}`}>
                <div className="flex items-start justify-between gap-2">
                  <p className="text-white font-bold flex items-center gap-2"><Gift className="w-4 h-4 text-rose-400 shrink-0" /> {cleanPrize(g.prize)}</p>
                  {g.ended
                    ? <span className="text-[10px] font-bold px-2 py-0.5 rounded border uppercase bg-zinc-500/10 text-zinc-400 border-zinc-500/30 shrink-0">Ended</span>
                    : <span className="text-[10px] font-bold px-2 py-0.5 rounded border uppercase bg-emerald-500/10 text-emerald-400 border-emerald-500/30 shrink-0">Live</span>}
                </div>
                <p className="text-zinc-400 text-sm mt-2 flex flex-wrap gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5 text-zinc-500" /> {g.entries} entered</span>
                  <span className="inline-flex items-center gap-1"><PartyPopper className="w-3.5 h-3.5 text-zinc-500" /> {g.winnerCount} winner{g.winnerCount === 1 ? "" : "s"}</span>
                  {!g.ended && g.endTime && <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-zinc-500" /> {endsIn(g.endTime)}</span>}
                  {g.pingContent && <span className="inline-flex items-center gap-1"><Megaphone className="w-3.5 h-3.5 text-zinc-500" /> Pinged {cleanPrize(g.pingContent)}</span>}
                </p>
                {g.ended && Array.isArray(g.winners) && g.winners.length > 0 && (
                  <p className="text-zinc-400 text-sm mt-1">Winner{g.winners.length === 1 ? "" : "s"}: {g.winners.map(w => `<@${w}>`).join(", ")}</p>
                )}
                <div className="flex items-center justify-between mt-3 gap-2">
                  <span className="text-zinc-600 text-xs">Started {g.createdAt ? new Date(g.createdAt).toLocaleString() : "-"}</span>
                  <span className="flex items-center gap-2">
                    {link && (
                      <a href={link} target="_blank" rel="noreferrer" className={`${BTN} bg-white/5 hover:bg-white/10 text-zinc-300 border border-white/10 text-xs px-3 py-1.5 rounded-lg`}>
                        <ExternalLink className="w-3.5 h-3.5" /> Message
                      </a>
                    )}
                    {!g.ended && (
                      <button onClick={() => endNow(g)} className={`${BTN} bg-white/5 hover:bg-rose-600 text-zinc-300 hover:text-white border border-white/10 text-xs px-3 py-1.5 rounded-lg`}>
                        <Square className="w-3.5 h-3.5" /> End now
                      </button>
                    )}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
