"use client";
import { useState, useEffect } from "react";
import { Shield, Circle, Radio } from "lucide-react";
import { apiFetch } from "@/lib/api";

const DIV_COLORS = { le: "text-blue-400", fd: "text-orange-400", dot: "text-yellow-400" };

export default function UnitStatusBoard({ division }) {
  const [units, setUnits] = useState([]);

  useEffect(() => {
    const load = () => {
      apiFetch("/api/cad/units?division=" + (division || "le"))
        .then((r) => r.json())
        .then((d) => { if (d.units) setUnits(d.units); else if (Array.isArray(d)) setUnits(d); })
        .catch(() => {});
    };
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [division]);

  return (
    <div className="bg-slate-900/60 border border-blue-800/30 rounded-lg p-2 space-y-1.5">
      <div className="flex items-center gap-2">
        <Shield className="w-3.5 h-3.5 text-blue-400" />
        <span className="text-[9px] font-extrabold tracking-[0.2em] text-blue-300">UNIT STATUS</span>
        <span className="ml-auto text-[9px] text-zinc-500">{units.length} units</span>
      </div>
      {units.length === 0 && <div className="text-[10px] text-zinc-500 italic text-center py-2">No units</div>}
      <div className="space-y-1 max-h-[250px] overflow-y-auto">
        {units.map((u, i) => (
          <div key={i} className="flex items-center gap-2 bg-black/30 rounded px-2 py-1">
            <Circle className={`w-2 h-2 ${u.available ? "fill-emerald-400 text-emerald-400" : "fill-zinc-600 text-zinc-600"}`} />
            <span className={`text-[10px] font-bold ${DIV_COLORS[u.division] || "text-zinc-300"}`}>{u.callsign || u.name || "Unit"}</span>
            <span className="text-[9px] text-zinc-500 ml-auto">{u.available ? "10-8" : "10-7"}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
