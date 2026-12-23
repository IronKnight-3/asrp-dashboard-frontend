"use client";
import { useState, useEffect } from "react";
import LrpdBadge from "./LrpdBadge";

export default function MdtHeader({ freq = "154.950" }) {
  const [time, setTime] = useState("");
  useEffect(() => {
    setTime(new Date().toLocaleTimeString());
    const t = setInterval(() => setTime(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="relative z-30 flex items-center gap-3 px-3 py-2 bg-gradient-to-r from-blue-950/90 via-slate-900/90 to-blue-950/90 border-b border-blue-800/50">
      <LrpdBadge size={36} />
      <div className="flex flex-col">
        <span className="text-[10px] font-extrabold tracking-[0.3em] text-blue-300">LITTLE ROCK POLICE DEPARTMENT</span>
        <span className="text-[8px] font-bold tracking-[0.2em] text-blue-400/70">ARKANSAS - MOBILE DATA TERMINAL</span>
      </div>
      <div className="ml-auto flex items-center gap-3">
        <span className="text-[10px] font-mono text-emerald-400 font-bold">{time}</span>
        <span className="text-[9px] font-bold text-blue-300 bg-blue-900/50 border border-blue-700/50 rounded px-2 py-0.5">FREQ {freq}</span>
      </div>
    </div>
  );
}
