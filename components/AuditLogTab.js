"use client";
import { useCallback, useEffect, useState } from "react";
import { History, Search, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";

import Select from "@/components/Select";
const INPUT = "w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500/50";
const fmtDateTime = (d) => (d ? new Date(d).toLocaleString() : "-");

const PREFIX_COLORS = {
  cad: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  ticket: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  license: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  loa: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  session: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  infraction: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  role: "bg-orange-500/15 text-orange-300 border-orange-500/30",
};
const badgeFor = (action) => PREFIX_COLORS[String(action || "").split(".")[0]] || "bg-white/5 text-zinc-300 border-white/10";

const EMPTY = { q: "", actorId: "", action: "", from: "", to: "" };

export default function AuditLogTab() {
  const [draft, setDraft] = useState(EMPTY);
  const [applied, setApplied] = useState(EMPTY);
  const [actions, setActions] = useState([]);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState(null);

  const load = useCallback(async (p = 1) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (applied.q.trim()) params.set("q", applied.q.trim());
      if (applied.actorId.trim()) params.set("actorId", applied.actorId.trim());
      if (applied.action) params.set("action", applied.action);
      if (applied.from) params.set("from", applied.from);
      if (applied.to) params.set("to", applied.to);
      params.set("page", String(p));
      params.set("limit", "50");
      const r = await apiFetch(`/api/admin/audit?${params.toString()}`);
      const d = await r.json().catch(() => ({}));
      if (d.error) throw new Error(d.error);
      setRows(d.logs || []);
      setTotal(d.total || 0);
      setPage(d.page || 1);
      setPages(d.pages || 1);
      if (Array.isArray(d.actions) && d.actions.length) setActions(d.actions);
    } catch (e) {
      setError(e.message || "Could not load the audit log.");
      setRows([]);
    } finally { setLoading(false); }
  }, [applied]);

  useEffect(() => { load(1); }, [load]);
  useAutoRefresh(["audit"], () => load(page), 60000);

  const set = (k) => (e) => setDraft({ ...draft, [k]: e.target.value });
  const apply = (e) => { e.preventDefault(); setApplied({ ...draft }); };
  const reset = () => { setDraft(EMPTY); setApplied(EMPTY); };

  return (
    <div className="space-y-4">
      <div className="card p-5">
        <h3 className="text-white font-extrabold flex items-center gap-2 mb-1"><History className="w-5 h-5 text-rose-400" /> Audit Log</h3>
        <p className="text-zinc-500 text-xs mb-4">Every recorded staff action across the dashboard and CAD - who did what, and when. Ownership tier only.</p>
        <form onSubmit={apply} className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-6 gap-2">
          <div className="relative xl:col-span-2">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input className={`${INPUT} pl-9`} placeholder="Search action, target, text..." value={draft.q} onChange={set("q")} />
          </div>
          <input className={INPUT} placeholder="Actor Discord ID" inputMode="numeric" value={draft.actorId} onChange={set("actorId")} />
          <Select className={INPUT} value={draft.action} onChange={set("action")}>
            <option value="">All actions</option>
            {actions.map((a) => <option key={a} value={a}>{a}.*</option>)}
          </Select>
          <input type="date" className={INPUT} value={draft.from} onChange={set("from")} title="From" />
          <input type="date" className={INPUT} value={draft.to} onChange={set("to")} title="To" />
          <div className="flex gap-2 md:col-span-2 xl:col-span-6">
            <button type="submit" className="bg-rose-600 hover:bg-rose-500 text-white px-4 py-2 rounded-xl text-sm font-bold transition-all active:scale-[0.97]">Apply filters</button>
            <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 bg-white/5 hover:bg-white/10 text-zinc-200 border border-white/10 px-4 py-2 rounded-xl text-sm font-bold transition-all active:scale-[0.97]"><RotateCcw className="w-3.5 h-3.5" /> Reset</button>
          </div>
        </form>
      </div>

      {error && <p className="text-rose-300 text-sm bg-rose-500/10 border border-rose-500/30 rounded-xl px-4 py-3">{error}</p>}

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
          <p className="text-zinc-400 text-xs font-bold">{loading ? "Loading..." : `${total} entries`}</p>
          <div className="flex items-center gap-1.5">
            <button disabled={loading || page <= 1} onClick={() => load(page - 1)} className="inline-flex items-center gap-1 bg-white/5 hover:bg-white/10 disabled:opacity-40 text-zinc-200 border border-white/10 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all"><ChevronLeft className="w-3.5 h-3.5" /> Prev</button>
            <span className="text-zinc-500 text-xs px-1">Page {page} / {pages}</span>
            <button disabled={loading || page >= pages} onClick={() => load(page + 1)} className="inline-flex items-center gap-1 bg-white/5 hover:bg-white/10 disabled:opacity-40 text-zinc-200 border border-white/10 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all">Next <ChevronRight className="w-3.5 h-3.5" /></button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[820px]">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-widest text-zinc-500 border-b border-white/5">
                <th className="px-4 py-2.5 font-bold">Time</th>
                <th className="px-4 py-2.5 font-bold">Actor</th>
                <th className="px-4 py-2.5 font-bold">Action</th>
                <th className="px-4 py-2.5 font-bold">Target</th>
                <th className="px-4 py-2.5 font-bold text-right">Details</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <>
                  <tr key={r._id} className="border-b border-white/5 hover:bg-white/[0.02]">
                    <td className="px-4 py-2.5 text-zinc-400 whitespace-nowrap text-xs">{fmtDateTime(r.timestamp)}</td>
                    <td className="px-4 py-2.5">
                      <span className="text-zinc-100 font-bold block leading-tight">{r.actorName || "Unknown user"}</span>
                      <span className="text-zinc-500 text-[11px] font-mono">{r.actorId}</span>
                    </td>
                    <td className="px-4 py-2.5"><span className={`inline-block text-[11px] font-bold font-mono px-2 py-0.5 rounded-md border ${badgeFor(r.action)}`}>{r.action}</span></td>
                    <td className="px-4 py-2.5">
                      <span className="text-zinc-300 block leading-tight">{r.targetType || "-"}</span>
                      <span className="text-zinc-500 text-[11px] font-mono break-all">{r.targetId || ""}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button onClick={() => setOpenId(openId === r._id ? null : r._id)} className="text-rose-300 hover:text-rose-200 text-xs font-bold">{openId === r._id ? "Hide" : "View"}</button>
                    </td>
                  </tr>
                  {openId === r._id && (
                    <tr key={`${r._id}-meta`} className="border-b border-white/5 bg-black/30">
                      <td colSpan={5} className="px-4 py-3">
                        <pre className="text-[11px] leading-relaxed text-zinc-300 overflow-x-auto whitespace-pre-wrap break-words">{JSON.stringify(r.meta || {}, null, 1)}</pre>
                      </td>
                    </tr>
                  )}
                </>
              ))}
              {!loading && rows.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-zinc-500 italic">No audit entries match these filters.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
