"use client";
import { useEffect, useState } from "react";
import { TicketCheck, RefreshCw, Ban, Search, Lock, FileText, ExternalLink } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction } from "@/lib/dialog";
import TicketTranscriptModal from "@/components/TicketTranscriptModal";
import { useRealtime } from "@/lib/realtime";

import Select from "@/components/Select";
const INPUT = "w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500/50";
const BTN = "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-[0.95] disabled:opacity-50";
const BTN_RED = `${BTN} bg-rose-600/15 hover:bg-rose-600 text-rose-200 hover:text-white border border-rose-600/30`;
const BTN_GHOST = `${BTN} bg-white/5 hover:bg-white/10 text-zinc-200 border border-white/10`;
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : "-");
const fmtMins = (m) => (m == null || isNaN(m) ? "-" : m < 60 ? `${Math.round(m)}m` : `${(m / 60).toFixed(1)}h`);

// Extracted from app/administration/page.js (Administration → Tickets tab):
// response-time analytics, ticket blacklist and the all-tickets browser.

export default function TicketsAdminTab({ ticketTypeLabels }) {
  const [data, setData] = useState(null);
  const [blacklist, setBlacklist] = useState([]);
  const [blForm, setBlForm] = useState({ discordId: "", reason: "" });

  const load = () => {
    apiFetch("/api/admin/tickets/analytics").then((r) => r.json()).then((d) => { if (!d.error) setData(d); }).catch(() => {});
    apiFetch("/api/admin/tickets/blacklist").then((r) => r.json()).then((d) => setBlacklist(Array.isArray(d.blacklist) ? d.blacklist : [])).catch(() => {});
  };
  useEffect(load, []);

  const addBlacklist = async () => {
    try {
      const res = await apiFetch("/api/admin/tickets/blacklist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ discordId: blForm.discordId.trim(), reason: blForm.reason }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok) { notify("User blacklisted from opening tickets.", "success"); setBlForm({ discordId: "", reason: "" }); load(); }
      else notify(d.error || "Failed", "error");
    } catch (e) { notify(e.message, "error"); }
  };
  const removeBlacklist = async (discordId) => {
    if (!(await confirmAction({ title: "Remove from ticket blacklist?", message: "This user will be able to open tickets again.", confirmText: "Remove", danger: true }))) return;
    await apiFetch(`/api/admin/tickets/blacklist/${discordId}`, { method: "DELETE" }).catch(() => {});
    notify("Removed from blacklist.", "success");
    load();
  };

  return (
    <div className="space-y-4">
      <div className="card p-5">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
          <h2 className="text-white font-extrabold flex items-center gap-2"><TicketCheck className="w-5 h-5 text-rose-400" /> Ticket Response Analytics</h2>
          <button onClick={load} className={BTN_GHOST}><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
        </div>
        <p className="text-zinc-500 text-xs mb-4">Last 180 days. "Avg claim" is how long tickets of that type wait before a staff member claims them. To disable a whole ticket type, use Bot Control (owner) on the next tab over.</p>
        {!data ? (
          <p className="text-zinc-500 text-sm italic">Loading ticket analytics...</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.types.length === 0 && <p className="text-zinc-500 text-sm italic">No tickets yet.</p>}
            {data.types.map((t) => (
              <div key={t.typeKey} className="bg-black/40 border border-white/5 rounded-xl p-4">
                <p className="text-white font-extrabold">{ticketTypeLabels[t.typeKey] || t.typeKey}</p>
                <div className="grid grid-cols-3 gap-2 text-center mt-3">
                  <div><p className="text-zinc-500 text-[9px] uppercase font-bold">Total</p><p className="text-white font-extrabold tabular-nums">{t.total}</p></div>
                  <div><p className="text-zinc-500 text-[9px] uppercase font-bold">Open</p><p className="text-white font-extrabold tabular-nums">{t.open}</p></div>
                  <div><p className="text-zinc-500 text-[9px] uppercase font-bold">Closed</p><p className="text-white font-extrabold tabular-nums">{t.closed}</p></div>
                  <div><p className="text-zinc-500 text-[9px] uppercase font-bold">Avg claim</p><p className="text-white font-extrabold tabular-nums">{t.avgClaimMinutes == null ? "-" : fmtMins(t.avgClaimMinutes)}</p></div>
                  <div><p className="text-zinc-500 text-[9px] uppercase font-bold">Avg rating</p><p className="text-amber-300 font-extrabold tabular-nums">{t.avgRating == null ? "-" : `${t.avgRating}/5`}</p></div>
                  <div><p className="text-zinc-500 text-[9px] uppercase font-bold">Unclaimed</p><p className={`font-extrabold tabular-nums ${t.unclaimedOpen > 0 ? "text-rose-400" : "text-white"}`}>{t.unclaimedOpen}</p></div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <div className="card p-5">
          <h3 className="text-white font-extrabold mb-3">Oldest Unclaimed Tickets</h3>
          {!data ? <p className="text-zinc-500 text-sm italic">Loading...</p> : data.unclaimed.length === 0 ? (
            <p className="text-emerald-300/90 text-sm">Nothing waiting - every open ticket is claimed.</p>
          ) : (
            <div className="space-y-2">
              {data.unclaimed.map((t) => (
                <div key={t.ticketNumber + String(t.createdAt)} className="flex items-center gap-3 bg-black/40 border border-white/5 rounded-xl px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-white text-sm font-bold truncate">#{t.ticketNumber} · {ticketTypeLabels[t.typeKey] || t.typeKey}</p>
                    <p className="text-zinc-500 text-[11px] truncate">by {t.openerUsername || t.openerId} · #{t.channelName || t.channelId || "-"}</p>
                  </div>
                  <span className="text-rose-300 text-[11px] font-bold tabular-nums shrink-0">{fmtMins((Date.now() - new Date(t.createdAt)) / 60000)} waiting</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="card p-5">
            <h3 className="text-white font-extrabold mb-3">Staff claims this quota week</h3>
            {!data || data.claimsThisWeek.length === 0 ? (
              <p className="text-zinc-500 text-sm italic">No claims recorded this week yet.</p>
            ) : (
              <div className="space-y-1.5">
                {data.claimsThisWeek.map((c, i) => (
                  <div key={c.discordId} className="flex items-center gap-3 text-sm">
                    <span className="text-zinc-500 font-mono w-6">#{i + 1}</span>
                    <span className="text-zinc-100 font-bold truncate flex-1">{c.username}</span>
                    <span className="text-white font-extrabold tabular-nums">{c.count} claims</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card p-5 border-rose-500/20">
            <h3 className="text-white font-extrabold flex items-center gap-2 mb-1"><Ban className="w-5 h-5 text-rose-400" /> Ticket Blacklist</h3>
            <p className="text-zinc-500 text-xs mb-3">Blacklisted users get an error when they try to open any ticket (enforced by the bot too).</p>
            <div className="space-y-2 mb-3">
              {blacklist.length === 0 && <p className="text-zinc-500 text-sm italic">Nobody blacklisted.</p>}
              {blacklist.map((b) => (
                <div key={b._id} className="flex items-center gap-3 bg-black/40 border border-white/5 rounded-xl px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-white text-sm font-bold font-mono truncate">{b.discordId}</p>
                    <p className="text-zinc-500 text-[11px] truncate">{b.reason || "No reason"} · by <span className="font-mono">{String(b.blacklistedBy || "").slice(0, 10)}...</span> · {fmtDate(b.blacklistedAt)}</p>
                  </div>
                  <button onClick={() => removeBlacklist(b.discordId)} className={BTN_RED}>Remove</button>
                </div>
              ))}
            </div>
            <div className="flex gap-2 flex-wrap">
              <input className={`${INPUT} flex-1 min-w-36 w-auto`} placeholder="Discord user ID" value={blForm.discordId} onChange={(e) => setBlForm({ ...blForm, discordId: e.target.value })} />
              <input className={`${INPUT} flex-1 min-w-36 w-auto`} placeholder="Reason (optional)" value={blForm.reason} onChange={(e) => setBlForm({ ...blForm, reason: e.target.value })} />
              <button onClick={addBlacklist} className={`${BTN_RED} py-2`}>Add to blacklist</button>
            </div>
          </div>
        </div>
      </div>
      <AllTicketsBrowser ticketTypeLabels={ticketTypeLabels} />
    </div>
  );
}

// ─────────────────────── ALL TICKETS BROWSER ───────────────────────
// Every ticket in the system (Administration sees all of them, unlike the
// Management tab's recent open/claimed list). Supports close-from-here.
const ADMIN_GUILD_ID = "1459609014475166024";
function AllTicketsBrowser({ ticketTypeLabels }) {
  const [transcriptTicket, setTranscriptTicket] = useState(null);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [q, setQ] = useState("");
  const [appliedQ, setAppliedQ] = useState("");
  const [loading, setLoading] = useState(true);

  const load = (append = false) => {
    setLoading(true);
    const params = new URLSearchParams({ limit: "50", offset: String(append ? rows.length : 0) });
    if (status) params.set("status", status);
    if (type) params.set("type", type);
    if (appliedQ) params.set("q", appliedQ);
    apiFetch(`/api/admin/tickets/all?${params}`)
      .then((r) => r.json())
      .then((d) => {
        const list = Array.isArray(d.tickets) ? d.tickets : [];
        setRows((prev) => (append ? [...prev, ...list] : list));
        setTotal(d.total || 0);
      })
      .catch(() => notify("Failed to load tickets", "error"))
      .finally(() => setLoading(false));
  };
  useRealtime(["tickets"], () => load(false));
  useEffect(() => { load(false); }, [status, type, appliedQ]);

  const closeTicket = async (t) => {
    if (!(await confirmAction({ title: `Close ticket #${t.ticketNumber || ""}?`, message: "This closes the ticket, posts a closing note in the channel and deletes the channel after 10 seconds.", confirmText: "Close ticket", danger: true }))) return;
    try {
      const res = await apiFetch(`/api/management/tickets/${t._id}/close`, { method: "POST", body: JSON.stringify({ reason: "Closed via Administration." }) });
      const d = await res.json().catch(() => ({}));
      if (d.success) { notify("Ticket closed.", "success"); load(false); }
      else notify(d.error || "Failed to close ticket", "error");
    } catch (e) { notify(e.message, "error"); }
  };

  const statusBadge = (s) =>
    s === "closed" ? "bg-zinc-500/10 text-zinc-400 border-zinc-500/20" :
    s === "claimed" ? "bg-purple-500/10 text-purple-400 border-purple-500/20" :
    "bg-blue-500/10 text-blue-400 border-blue-500/20";

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
        <h3 className="text-white font-extrabold flex items-center gap-2"><TicketCheck className="w-5 h-5 text-rose-400" /> All Tickets <span className="text-zinc-500 font-normal text-sm">({total})</span></h3>
        <button onClick={() => load(false)} className={BTN_GHOST}><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
      </div>
      <p className="text-zinc-500 text-xs mb-4">Every ticket ever opened - Ownership can browse, search and close any of them.</p>
      <div className="flex flex-wrap gap-2 mb-4">
        <Select value={status} onChange={(v) => setStatus(v)} className={`${INPUT} !w-36`}>
          <option value="">All statuses</option>
          <option value="open">Open</option>
          <option value="claimed">Claimed</option>
          <option value="closed">Closed</option>
        </Select>
        <Select value={type} onChange={(v) => setType(v)} className={`${INPUT} !w-44`}>
          <option value="">All types</option>
          {Object.entries(ticketTypeLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") setAppliedQ(q.trim()); }} placeholder="Ticket #, username or user ID..." className={`${INPUT} flex-1 min-w-48 w-auto`} />
        <button onClick={() => setAppliedQ(q.trim())} className={BTN_GHOST}><Search className="w-3.5 h-3.5" /> Search</button>
      </div>
      {loading && rows.length === 0 ? (
        <p className="text-zinc-500 text-sm italic py-6 text-center">Loading tickets...</p>
      ) : rows.length === 0 ? (
        <p className="text-zinc-500 text-sm italic py-6 text-center">No tickets match.</p>
      ) : (
        <div className="space-y-2">
          {rows.map((t) => (
            <div key={t._id} className="flex items-center gap-3 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5 hover:border-white/15 transition-colors">
              <div className="min-w-0 flex-1">
                <p className="text-white text-sm font-bold truncate">
                  #{t.ticketNumber} · {ticketTypeLabels[t.typeKey] || t.typeKey || "Ticket"}
                  <span className={`ml-2 text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${statusBadge(t.status)}`}>{t.status || "open"}</span>
                </p>
                <p className="text-zinc-500 text-[11px] truncate">
                  by {t.openerUsername || t.openerId || "unknown"}
                  {t.claimedBy ? ` · claimed by ${String(t.claimedBy).slice(0, 18)}` : ""}
                  {" · "}{t.createdAt ? fmtDate(t.createdAt) : ""}
                  {t.closedAt ? ` · closed ${fmtDate(t.closedAt)}` : ""}
                </p>
              </div>
              {t.status === "closed" && (
                <button onClick={() => setTranscriptTicket(t)} title="View transcript" className={`${BTN_RED} px-2.5 py-1.5`}><FileText className="w-3.5 h-3.5" /> Transcript</button>
              )}
              {t.channelId && t.status !== "closed" && (
                <a href={`https://discord.com/channels/${ADMIN_GUILD_ID}/${t.channelId}`} target="_blank" rel="noopener noreferrer" title="Jump to ticket channel" className={`${BTN_GHOST} px-2.5 py-1.5`}><ExternalLink className="w-3.5 h-3.5" /></a>
              )}
              {t.status !== "closed" && (
                <button onClick={() => closeTicket(t)} title="Close this ticket" className={`${BTN_RED} px-2.5 py-1.5`}><Lock className="w-3.5 h-3.5" /> Close</button>
              )}
            </div>
          ))}
        </div>
      )}
      {rows.length > 0 && rows.length < total && (
        <button onClick={() => load(true)} disabled={loading} className={`${BTN_GHOST} w-full mt-4`}>{loading ? "Loading..." : `Load more (${rows.length}/${total})`}</button>
      )}
      {transcriptTicket && <TicketTranscriptModal ticket={transcriptTicket} onClose={() => setTranscriptTicket(null)} />}
    </div>
  );
}
