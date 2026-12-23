"use client";
import { useState, useEffect } from "react";
import { Radio, AlertTriangle, Clock, MapPin, ChevronRight } from "lucide-react";
import { apiFetch } from "@/lib/api";

const PRIORITY_COLORS = {
  1: "border-red-500/50 bg-red-500/10 text-red-300",
  2: "border-orange-500/50 bg-orange-500/10 text-orange-300",
  3: "border-yellow-500/50 bg-yellow-500/10 text-yellow-300",
  4: "border-blue-500/50 bg-blue-500/10 text-blue-300",
};

export default function DispatchQueue({ division, onSelectCall }) {
  const [calls, setCalls] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const r = await apiFetch(`/api/cad/calls?division=${division || "le"}`);
        const d = await r.json().catch(() => ({}));
        setCalls(Array.isArray(d.calls) ? d.calls : Array.isArray(d) ? d : []);
      } catch {}
      setLoading(false);
    };
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [division]);

  const pending = calls.filter((c) => c.status === "pending" || c.status === "dispatched");
  const active = calls.filter((c) => c.status === "active" || c.status === "enroute");

  return (
    <div className="bg-slate-900/60 border border-blue-800/30 rounded-lg p-2 space-y-2 flex flex-col">
      <div className="flex items-center gap-2">
        <Radio className="w-3.5 h-3.5 text-blue-400" />
        <span className="text-[9px] font-extrabold tracking-[0.2em] text-blue-300">DISPATCH QUEUE</span>
        <span className="ml-auto text-[9px] font-bold text-zinc-500">{pending.length} pending</span>
      </div>
      {loading && <div className="text-[10px] text-zinc-500 italic text-center py-2">Loading...</div>}
      {!loading && pending.length === 0 && active.length === 0 && (
        <div className="text-[10px] text-zinc-500 italic text-center py-2">No calls in queue</div>
      )}
      <div className="space-y-1.5 overflow-y-auto flex-1 max-h-[300px]">
        {pending.map((c, i) => (
          <button key={c._id || i} onClick={() => onSelectCall?.(c)} className={`w-full text-left rounded-lg border px-2.5 py-2 transition ${PRIORITY_COLORS[c.priority] || PRIORITY_COLORS[4]} hover:opacity-80`}>
            <div className="flex items-center gap-1.5">
              <AlertTriangle className="w-3 h-3" />
              <span className="text-[10px] font-bold">{c.type || c.callType || "Call"}</span>
              <span className="ml-auto text-[9px] font-mono">{c.priority ? `P${c.priority}` : ""}</span>
            </div>
            {c.location && <div className="flex items-center gap-1 mt-0.5"><MapPin className="w-2.5 h-2.5" /><span className="text-[9px] truncate">{c.location}</span></div>}
            {c.createdAt && <div className="flex items-center gap-1 mt-0.5"><Clock className="w-2.5 h-2.5" /><span className="text-[9px]">{new Date(c.createdAt).toLocaleTimeString()}</span></div>}
          </button>
        ))}
        {active.map((c, i) => (
          <div key={`active-${i}`} className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-2.5 py-2">
            <div className="flex items-center gap-1.5">
              <ChevronRight className="w-3 h-3 text-emerald-400" />
              <span className="text-[10px] font-bold text-emerald-300">{c.type || c.callType || "Call"}</span>
              <span className="ml-auto text-[9px] text-emerald-400">{c.assignedCallsign}</span>
            </div>
            {c.location && <div className="text-[9px] text-zinc-400 mt-0.5 truncate">{c.location}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}
