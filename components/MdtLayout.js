"use client";
import { useEffect, useState } from "react";
import { useRef } from "react";
import { apiFetch } from "@/lib/api";
import { MdtSounds } from "@/lib/mdtSounds";
import { LrpdBadge } from "@/components/LrpdBadge";
import MdtHeader from "@/components/MdtHeader";
import RadioPanel from "@/components/RadioPanel";
import DispatchQueue from "@/components/DispatchQueue";
import UnitStatusBoard from "@/components/UnitStatusBoard";

export default function MdtLayout({ division }) {
  const [now, setNow] = useState(() => new Date());
  const [session, setSession] = useState(null);
  const [serverDown, setServerDown] = useState(false);
  const [div, setDiv] = useState(division || "le");

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    apiFetch("/api/cad/check?division=" + div).then((r) => r.json()).then((d) => {
      if (d.error) { setSession(null); setServerDown(true); } 
      else { setSession(d); }
    }).catch(() => { setServerDown(true); });
  }, [div]);

  // Auto-play boot sound after first user interaction
  useEffect(() => {
    const handler = () => { try { MdtSounds.boot(); } catch {} };
    document.addEventListener("click", handler, { once: true });
    document.addEventListener("keydown", handler, { once: true });
    return () => { document.removeEventListener("click", handler); document.removeEventListener("keydown", handler); };
  }, []);

  return (
    <div className="min-h-[88vh] max-w-[1600px] mx-auto px-3 sm:px-6 py-4 sm:py-6">
      {/* Top header bar */}
      <div className="bg-slate-950/90 border-b border-slate-700/60 sticky top-0 z-20 backdrop-blur-[2px]">
        <MdtHeader freq={div === "le" ? "154.950" : div === "fd" ? "154.280" : "155.910"} />
      </div>

      {/* Main content grid: Dispatch | CAD | Units */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* LEFT: Dispatch Queue */}
        <DispatchQueue division={div} />

        {/* CENTER: Main CAD Content */}
        <div className="lg:col-span-2 space-y-4">
          {/* Header within main area */}
          <div className="bg-slate-900/80 border-b border-slate-700/60 p-3 rounded-t-lg">
            <div className="flex items-center gap-3">
              <LrpdBadge size={28} />
              <div>
                <span className="text-[10px] font-extrabold tracking-[0.3em] text-blue-300">CAD DISPATCH</span>
                <span className="text-[8px] font-bold text-zinc-400">Division: {DIV_LABELS[div] || div}</span>
              </div>
            </div>
          </div>

          {/* Record Check Section */}
          <div className="space-y-3">
            {/* Record check would go here - simplified for layout demo */}
            <div className="bg-slate-900/60 border border-slate-700/30 rounded-lg p-3 h-[200px]">
              <div className="text-[10px] text-zinc-400">Record check panel - would show here</div>
            </div>
          </div>

          {/* Warrants Section */}
          <div className="bg-slate-900/60 border border-slate-700/30 rounded-lg p-3 h-[250px]">
            <div className="text-[10px] text-zinc-400">Warrants panel - would show here</div>
          </div>
        </div>

        {/* RIGHT: Unit Status Board */}
        <UnitStatusBoard division={div} />
      </div>

      {/* Bottom status bar (original elements preserved) */}
      <div className="bg-slate-950/90 border-t border-slate-700/60 p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[9px] font-mono text-emerald-400 font-bold">{now.toLocaleTimeString()}</span>
            <span className="text-[9px] text-zinc-400">•</span>
            <span className="text-[9px] text-zinc-400">ON DUTY</span>
          </div>
          <span className="text-[9px] text-zinc-500">—</span>
          <span className="text-[9px] text-zinc-400">Dispatch: {serverDown ? "OFFLINE" : "Active"}</span>
        </div>
      </div>
    </div>
  );
}
