"use client";
import { useState, useEffect, useCallback } from "react";
import { Trophy, Star, RefreshCw, ArrowUpDown } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify } from "@/lib/dialog";

const BTN_GHOST = "inline-flex items-center justify-center gap-2 font-bold transition-all duration-200 ease-out active:scale-[0.96] cursor-pointer bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 px-3.5 py-1.5 text-xs rounded-xl";

const COLUMNS = [
  { key: "shiftMinutes", label: "Hours on shift" },
  { key: "calls", label: "CAD calls handled" },
  { key: "tickets", label: "Tickets closed" },
  { key: "feedbackAvg", label: "Feedback avg" },
  { key: "infractionsIssued", label: "Infractions issued" },
];

export default function LeaderboardPage() {
  const [days, setDays] = useState(30);
  const [rows, setRows] = useState(null);
  const [sort, setSort] = useState({ key: "shiftMinutes", dir: -1 });

  const load = useCallback(async () => {
    try {
      const r = await apiFetch(`/api/staff/leaderboard?days=${days}`);
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { notify(d.error || "Could not load the leaderboard.", "error"); setRows([]); return; }
      setRows(d.rows || []);
    } catch { setRows([]); }
  }, [days]);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(["leaderboard"], load, 30000);

  function toggleSort(key) {
    setSort((s) => (s.key === key ? { key, dir: -s.dir } : { key, dir: -1 }));
  }

  const sorted = [...(rows || [])].sort((a, b) => {
    const av = a[sort.key] ?? -1;
    const bv = b[sort.key] ?? -1;
    return (av - bv) * sort.dir || b.shiftMinutes - a.shiftMinutes;
  });

  return (
    <div className="space-y-4">
      <div className="card p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-white font-extrabold flex items-center gap-2 flex-1"><Trophy className="w-5 h-5 text-amber-300" /> Staff Leaderboard</h2>
          <button onClick={() => setDays(30)} className={`${BTN_GHOST} ${days === 30 ? "!bg-rose-600 !text-white !border-rose-500" : ""}`}>Last 30 days</button>
          <button onClick={() => setDays("all")} className={`${BTN_GHOST} ${days === "all" ? "!bg-rose-600 !text-white !border-rose-500" : ""}`}>All time</button>
          <button onClick={load} className={BTN_GHOST}><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
        </div>
        <p className="text-zinc-500 text-xs mt-1.5">Shift hours, CAD calls handled, tickets closed, anonymous feedback average, and infractions issued. Click a column to sort by it - handy evidence for promotions.</p>
      </div>

      <div className="card p-5 overflow-x-auto">
        {rows === null ? <p className="text-zinc-500 text-sm italic">Loading leaderboard...</p>
          : sorted.length === 0 ? <p className="text-zinc-600 text-sm italic">No staff activity recorded in this period yet.</p>
          : (
            <table className="w-full text-sm min-w-[680px]">
              <thead>
                <tr className="text-left text-zinc-500 text-[11px] uppercase tracking-wider border-b border-white/5">
                  <th className="py-2 pr-3 w-12">#</th>
                  <th className="py-2 pr-3">Staff</th>
                  {COLUMNS.map((c) => (
                    <th key={c.key} className="py-2 px-3">
                      <button onClick={() => toggleSort(c.key)} className={`inline-flex items-center gap-1 font-bold uppercase tracking-wider transition-colors ${sort.key === c.key ? "text-rose-300" : "hover:text-zinc-200"}`}>
                        {c.label} <ArrowUpDown className={`w-3 h-3 ${sort.key === c.key ? "" : "opacity-40"}`} />
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sorted.map((r, i) => (
                  <tr key={r.discordId} className="border-b border-white/5 last:border-0 hover:bg-white/[0.02] transition-colors">
                    <td className={`py-2.5 pr-3 font-extrabold ${i === 0 ? "text-amber-300" : i === 1 ? "text-zinc-200" : i === 2 ? "text-amber-600" : "text-zinc-500"}`}>{i + 1}</td>
                    <td className="py-2.5 pr-3 text-zinc-100 font-bold">{r.name}</td>
                    <td className="py-2.5 px-3 text-zinc-300 tabular-nums">{(r.shiftMinutes / 60).toFixed(1)}h</td>
                    <td className="py-2.5 px-3 text-zinc-300 tabular-nums">{r.calls}</td>
                    <td className="py-2.5 px-3 text-zinc-300 tabular-nums">{r.tickets}</td>
                    <td className="py-2.5 px-3 text-zinc-300 tabular-nums">
                      {r.feedbackAvg !== null && r.feedbackAvg !== undefined ? (
                        <span className="inline-flex items-center gap-1.5"><Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />{Number(r.feedbackAvg).toFixed(1)} <span className="text-zinc-500 text-xs">({r.feedbackCount})</span></span>
                      ) : <span className="text-zinc-600">-</span>}
                    </td>
                    <td className="py-2.5 px-3 text-zinc-300 tabular-nums">{r.infractionsIssued}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
      </div>
    </div>
  );
}
