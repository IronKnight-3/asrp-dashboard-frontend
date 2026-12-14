"use client";
import { useCallback, useEffect, useState } from "react";
import { Dog, RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";

const CARD = "bg-black/40 border border-white/5 rounded-xl p-4";
const fmtResp = (m) => (m === null || m === undefined ? "-" : m >= 60 ? `${(m / 60).toFixed(1)}h` : `${m}m`);

export default function WatchdogStats() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await apiFetch("/api/admin/watchdog-stats");
      const d = await r.json().catch(() => ({}));
      if (d.error) throw new Error(d.error);
      setData(d);
    } catch (e) { setError(e?.message || "Request failed"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useAutoRefresh(["staff-ops"], load, 30000);

  if (!data && !error) {
    return (
      <section className="mt-5">
        <div className={`${CARD} flex items-center gap-2 text-zinc-400 text-sm`}>
          <Dog className="w-4 h-4 text-rose-400" /> {loading ? "Loading watchdog stats..." : "Watchdog stats unavailable."}
        </div>
      </section>
    );
  }
  if (error && !data) {
    return (
      <section className="mt-5">
        <div className={`${CARD} flex items-center gap-2 text-sm flex-wrap`}>
          <Dog className="w-4 h-4 text-rose-400 shrink-0" />
          <span className="text-amber-300 font-semibold">Watchdog stats couldn&apos;t load:</span>
          <span className="text-zinc-400 break-all">{error}</span>
          <button onClick={load} disabled={loading} className="ml-auto inline-flex items-center gap-1.5 text-xs font-bold text-zinc-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg px-2.5 py-1.5 cursor-pointer disabled:opacity-50">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Retry
          </button>
        </div>
      </section>
    );
  }

  const maxDay = Math.max(1, ...(data.byDay || [0]));
  const maxType = Math.max(1, ...(data.byType || []).map((t) => t.count));

  return (
    <section className="mt-5 space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <h3 className="text-white font-extrabold flex items-center gap-2"><Dog className="w-4 h-4 text-rose-400" /> Watchdog - last 30 days</h3>
        <button onClick={load} disabled={loading} className="ml-auto inline-flex items-center gap-1.5 text-xs font-bold text-zinc-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg px-2.5 py-1.5 cursor-pointer disabled:opacity-50">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className={CARD}><p className="text-zinc-500 text-[11px] font-bold uppercase tracking-widest">Alerts (30d)</p><p className="text-white text-2xl font-extrabold mt-1">{data.total30}<span className="text-sm text-zinc-500 font-bold"> · {data.total7} this week</span></p></div>
        <div className={CARD}><p className="text-zinc-500 text-[11px] font-bold uppercase tracking-widest">Pending</p><p className="text-amber-300 text-2xl font-extrabold mt-1">{data.pending}</p></div>
        <div className={CARD}><p className="text-zinc-500 text-[11px] font-bold uppercase tracking-widest">Actioned</p><p className="text-emerald-300 text-2xl font-extrabold mt-1">{data.actioned}<span className="text-sm text-zinc-500 font-bold"> · {data.dismissed} dismissed</span></p></div>
        <div className={CARD}><p className="text-zinc-500 text-[11px] font-bold uppercase tracking-widest">Action rate</p><p className="text-white text-2xl font-extrabold mt-1">{data.actionRate === null ? "-" : `${data.actionRate}%`}</p></div>
        <div className={CARD}><p className="text-zinc-500 text-[11px] font-bold uppercase tracking-widest">Avg response</p><p className="text-white text-2xl font-extrabold mt-1">{fmtResp(data.avgResponseMin)}</p></div>
      </div>

      <div className="grid lg:grid-cols-3 gap-3">
        <div className={`${CARD} space-y-2.5`}>
          <p className="text-zinc-400 text-[11px] font-bold uppercase tracking-widest">By type</p>
          {(data.byType || []).length === 0 ? <p className="text-zinc-500 text-sm italic">No alerts in the last 30 days.</p> : (data.byType || []).map((t) => (
            <div key={t.type}>
              <div className="flex items-center justify-between text-xs"><span className="text-zinc-200 font-semibold truncate">{t.type}</span><span className="text-zinc-500 font-bold shrink-0">{t.count}</span></div>
              <div className="h-1.5 rounded-full bg-white/5 mt-1"><div className="h-full rounded-full bg-rose-500/70" style={{ width: `${Math.round((t.count / maxType) * 100)}%` }} /></div>
            </div>
          ))}
          <p className="text-zinc-500 text-[11px] pt-1">Warn {data.byAction?.warn || 0} · Kick {data.byAction?.kick || 0} · Ban {data.byAction?.ban || 0} · Dismiss {data.byAction?.dismiss || 0}</p>
        </div>

        <div className={`${CARD}`}>
          <p className="text-zinc-400 text-[11px] font-bold uppercase tracking-widest">Alerts per day (14d)</p>
          <div className="flex items-end gap-1 h-24 mt-3">
            {(data.byDay || []).map((n, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                <div className={`w-full rounded-t ${n ? "bg-rose-500/70" : "bg-white/10"}`} style={{ height: `${Math.max(4, Math.round((n / maxDay) * 72))}px` }} title={`${n} alert${n === 1 ? "" : "s"}`} />
                <span className="text-[9px] text-zinc-600 font-bold">{i === 13 ? "Now" : `${13 - i}d`}</span>
              </div>
            ))}
          </div>
        </div>

        <div className={`${CARD} space-y-2`}>
          <p className="text-zinc-400 text-[11px] font-bold uppercase tracking-widest">Top repeat offenders</p>
          {(data.topRepeat || []).length === 0 ? <p className="text-zinc-500 text-sm italic">No repeat offenders this month.</p> : (data.topRepeat || []).map((t, i) => (
            <div key={i} className="flex items-center gap-2 text-sm">
              <span className="font-extrabold text-amber-300">#{i + 1}</span>
              <span className="flex-1 min-w-0 truncate text-zinc-200 font-semibold">{t.name}</span>
              <span className="text-[11px] font-bold text-zinc-400 shrink-0">{t.count} alerts</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
