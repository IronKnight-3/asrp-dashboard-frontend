"use client";
import { useState, useRef, useEffect } from "react";
import { Radio, Mic, Volume2, Signal, Power } from "lucide-react";
import { MdtSounds } from "@/lib/mdtSounds";

const CHANNELS = [
  { id: "dispatch", label: "DISPATCH", freq: "154.950" },
  { id: "tac1", label: "TAC 1", freq: "155.370" },
  { id: "tac2", label: "TAC 2", freq: "155.430" },
  { id: "fd", label: "FIRE/EMS", freq: "154.280" },
  { id: "dot", label: "DOT", freq: "155.910" },
];

export default function RadioPanel() {
  const [channel, setChannel] = useState("dispatch");
  const [ptt, setPtt] = useState(false);
  const [volume, setVolume] = useState(70);
  const [power, setPower] = useState(true);
  const [transmitting, setTransmitting] = useState(false);
  const pttRef = useRef(null);

  const ch = CHANNELS.find((c) => c.id === channel) || CHANNELS[0];

  function handlePttStart() {
    if (!power) return;
    setPtt(true);
    setTransmitting(true);
    MdtSounds.radioBeep();
    MdtSounds.radioStatic();
  }

  function handlePttEnd() {
    setPtt(false);
    setTransmitting(false);
  }

  useEffect(() => {
    const down = (e) => { if (e.code === "Space" && !e.repeat) { e.preventDefault(); handlePttStart(); } };
    const up = (e) => { if (e.code === "Space") { e.preventDefault(); handlePttEnd(); } };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [power]);

  return (
    <div className="bg-slate-900/80 border border-blue-800/50 rounded-lg p-2 space-y-2">
      <div className="flex items-center gap-2">
        <Radio className="w-4 h-4 text-blue-400" />
        <span className="text-[9px] font-extrabold tracking-[0.2em] text-blue-300">POLICE RADIO</span>
        <button onClick={() => setPower(!power)} className={`ml-auto p-1 rounded ${power ? "text-emerald-400" : "text-red-400"}`}>
          <Power className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="bg-black/60 rounded px-2 py-1 border border-blue-900/50">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono text-emerald-400 font-bold">{ch.freq}</span>
          <span className="text-[9px] font-bold text-blue-300">{ch.label}</span>
        </div>
        {transmitting && <div className="text-[8px] text-red-400 font-bold animate-pulse mt-0.5">TRANSMITTING...</div>}
      </div>
      <div className="flex gap-1">
        {CHANNELS.map((c) => (
          <button key={c.id} onClick={() => { setChannel(c.id); MdtSounds.click(); }} className={`flex-1 px-1 py-1 rounded text-[8px] font-bold transition ${channel === c.id ? "bg-blue-600/80 text-white" : "bg-slate-800 text-zinc-400 hover:text-zinc-200"}`}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <Volume2 className="w-3.5 h-3.5 text-zinc-400" />
        <input type="range" min="0" max="100" value={volume} onChange={(e) => setVolume(Number(e.target.value))} className="flex-1 h-1 accent-blue-500" />
        <span className="text-[9px] text-zinc-400 w-6 text-right">{volume}</span>
      </div>
      <button
        onMouseDown={handlePttStart}
        onMouseUp={handlePttEnd}
        onMouseLeave={handlePttEnd}
        onTouchStart={handlePttStart}
        onTouchEnd={handlePttEnd}
        disabled={!power}
        className={`w-full py-2 rounded-lg font-extrabold text-[10px] tracking-widest transition ${ptt ? "bg-red-600 text-white scale-95" : "bg-blue-700/80 hover:bg-blue-600 text-white"} disabled:opacity-30`}
      >
        <Mic className="w-3.5 h-3.5 inline mr-1" /> PUSH TO TALK (SPACE)
      </button>
      <div className="text-[8px] text-zinc-500 text-center">Hold SPACE or button to transmit</div>
    </div>
  );
}
