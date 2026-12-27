"use client";
import { useCallback, useEffect, useState } from "react";
import { Calendar, Scale, Clock } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify } from "@/lib/dialog";

export default function CourtCalendar({ division }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [crimRes, civilRes] = await Promise.all([
        apiFetch(`/api/cad/cases?division=${division}`).then((r) => r.json()).catch(() => ({})),
        apiFetch(`/api/cad/civil-cases?division=${division}`).then((r) => r.json()).catch(() => ({})),
      ]);
      const all = [];
      for (const c of (crimRes.cases || [])) {
        if (c.hearingAt) all.push({ ...c, type: "criminal", name: c.caseNumber || "Case", party: c.defendantName });
      }
      for (const c of (civilRes.cases || [])) {
        if (c.hearingAt) all.push({ ...c, type: "civil", name: c.caseNumber || "Civil Case", party: `${c.plaintiffName} v. ${c.defendantName}` });
      }
      all.sort((a, b) => new Date(a.hearingAt) - new Date(b.hearingAt));
      setEvents(all);
    } catch {
      setEvents([]);
    } finally {
      setLoading(false);
    }
  }, [division]);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(["court"], load, 30000);

  const now = new Date();
  const upcoming = events.filter((e) => new Date(e.hearingAt) >= now);
  const past = events.filter((e) => new Date(e.hearingAt) < now);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h3 className="text-white text-sm font-extrabold flex items-center gap-2">
          <Calendar size={16} className="text-amber-400" /> Court calendar ({events.length} hearings)
        </h3>
        <button onClick={async () => { try { const r = await apiFetch(`/api/cad/court/calendar/sync`, { method: "POST", body: JSON.stringify({ division }) }); const d = await r.json().catch(() => ({})); if (d.error) return notify(d.error, "error"); notify(`Synced ${d.count || 0} hearings to Discord.`); } catch (e) { notify(e.message || "Sync failed.", "error"); } }} className="px-3 py-1.5 rounded-lg bg-indigo-600/80 hover:bg-indigo-500 text-white text-[11px] font-bold">Sync to Discord</button>
      </div>
      {loading ? (
        <p className="text-zinc-500 text-sm italic">Loading calendar...</p>
      ) : events.length === 0 ? (
        <p className="text-zinc-500 text-sm italic">No hearings scheduled. Set hearing dates on cases.</p>
      ) : (
        <div className="space-y-3">
          {upcoming.length > 0 && (
            <div className="space-y-1">
              <p className="text-[10px] font-extrabold tracking-widest text-amber-300">UPCOMING ({upcoming.length})</p>
              {upcoming.map((e) => (
                <div key={e._id} className="flex items-center gap-3 bg-zinc-900/40 border border-amber-500/20 rounded-xl px-3.5 py-2.5">
                  <div className="text-center shrink-0 w-14">
                    <p className="text-[10px] font-bold text-amber-300">{new Date(e.hearingAt).toLocaleDateString([], { month: "short", day: "numeric" })}</p>
                    <p className="text-[11px] font-extrabold text-white">{new Date(e.hearingAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-bold truncate">{e.name} · {e.party}</p>
                    <p className="text-zinc-500 text-[11px]">{e.type === "civil" ? "Civil" : "Criminal"} · {e.judgeName || "No judge assigned"}</p>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${e.type === "civil" ? "bg-amber-500/15 text-amber-300 border-amber-500/30" : "bg-rose-500/15 text-rose-300 border-rose-500/30"}`}>
                    {e.type === "civil" ? "CIVIL" : "CRIMINAL"}
                  </span>
                </div>
              ))}
            </div>
          )}
          {past.length > 0 && (
            <div className="space-y-1">
              <p className="text-[10px] font-extrabold tracking-widest text-zinc-500">PAST ({past.length})</p>
              {past.map((e) => (
                <div key={e._id} className="flex items-center gap-3 bg-zinc-900/40 border border-white/5 rounded-xl px-3.5 py-2.5 opacity-60">
                  <div className="text-center shrink-0 w-14">
                    <p className="text-[10px] font-bold text-zinc-500">{new Date(e.hearingAt).toLocaleDateString([], { month: "short", day: "numeric" })}</p>
                    <p className="text-[11px] font-extrabold text-zinc-400">{new Date(e.hearingAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-zinc-300 text-sm font-bold truncate">{e.name} · {e.party}</p>
                    <p className="text-zinc-500 text-[11px]">{e.type === "civil" ? "Civil" : "Criminal"}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
