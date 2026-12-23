"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useRealtime } from "@/lib/realtime";
import { notify, confirmAction, promptAction } from "@/lib/dialog";
import { MdtSounds } from "@/lib/mdtSounds";
import LrpdBadge from "@/components/LrpdBadge";
import MdtHeader from "@/components/MdtHeader";
import DispatchQueue from "@/components/DispatchQueue";
import UnitStatusBoard from "@/components/UnitStatusBoard";
import RadioPanel from "@/components/RadioPanel";
import ReportPanel from "@/components/ReportPanel";

import Select from "@/components/Select";
const INPUT = "w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2.5 text-white text-sm font-mono focus:outline-none focus:border-rose-500/60 placeholder:text-zinc-600 placeholder:font-sans";
const DIV_LABELS = { le: "Law Enforcement", fd: "Fire / EMS", dot: "DOT", civ: "Civilian" };
const P_LABELS = { 1: "P1 · CRITICAL", 2: "P2 · HIGH", 3: "P3 · NORMAL" };
const P_STYLES = { 1: "bg-red-500/20 text-red-300 border-red-500/50", 2: "bg-amber-500/20 text-amber-300 border-amber-500/50", 3: "bg-zinc-700/40 text-zinc-300 border-zinc-600/60" };
const S_STYLES = {
  pending: "bg-yellow-500/20 text-yellow-300 border-yellow-500/40",
  dispatched: "bg-blue-500/20 text-blue-300 border-blue-500/40",
  enroute: "bg-purple-500/20 text-purple-300 border-purple-500/40",
  onscene: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  closed: "bg-zinc-700/40 text-zinc-400 border-zinc-600/60",
};
const S_LABELS = { pending: "PENDING", dispatched: "DISPATCHED", enroute: "ENROUTE", onscene: "ON SCENE", closed: "CLOSED" };

export default function MdtPage() {
  const [ch, setCh] = useState(null);
  const [checking, setChecking] = useState(false);
  const [charging, setCharging] = useState(false);
  const [logArrest, setLogArrest] = useState(false);
  const [arresting, setArresting] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [serverDown, setServerDown] = useState(false);
  const [session, setSession] = useState(null);
  const [div, setDiv] = useState("le");
  const [visibleCalls, setVisibleCalls] = useState([]);
  const [pendingCalls, setPendingCalls] = useState([]);
  const [attachedCalls, setAttachedCalls] = useState([]);
  const [myCall, setMyCall] = useState(null);
  const [busy, setBusy] = useState("");
  const [reportOpen, setReportOpen] = useState(null);
  const [reportDrafts, setReportDrafts] = useState({});
  const [reportsByCall, setReportsByCall] = useState({});
  const [checkQ, setCheckQ] = useState("");
  const [plateQ, setPlateQ] = useState("");
  const [fineAmt, setFineAmt] = useState("");
  const [fineReason, setFineReason] = useState("");
  const [warrantType, setWarrantType] = useState("arrest");
  const [arrestCharIdx, setArrestCharIdx] = useState(0);
  const [arrestCharge, setArrestCharge] = useState("");
  const [arrestMins, setArrestMins] = useState("");
  const [boloReason, setBoloReason] = useState("");
  const [loginPin, setLoginPin] = useState("");
  const [loginCharId, setLoginCharId] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [depList, setDepList] = useState([]);
  const [lastSync, setLastSync] = useState(Date.now());

  const ago = (iso) => {
    if (!iso) return "";
    const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (s < 60) return `${s}s ago`;
    const m = Math.floor(s / 60);
    return m < 60 ? `${m}m ago` : `${Math.floor(m / 60)}h ${m % 60}m ago`;
  };

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    apiFetch("/api/auth/me").then((r) => r.json()).then((d) => {
      setCh(d);
      setDiv(d?.division || "le");
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        const r = await apiFetch("/api/cad/check?division=" + div);
        const d = await r.json().catch(() => ({}));
        if (d.checkRes) setVisibleCalls(d.checkRes.characters || []);
        if (d.pendingCalls) setPendingCalls(d.pendingCalls);
        if (d.attachedCalls) setAttachedCalls(d.attachedCalls);
        if (d.myCall) setMyCall(d.myCall);
        if (d.lastSync) setLastSync(d.lastSync);
        if (d.depList) setDepList(d.depList);
      } catch {}
    };
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [div]);

  useEffect(() => {
    const handler = () => { try { MdtSounds.boot(); } catch {} };
    document.addEventListener("click", handler, { once: true });
    document.addEventListener("keydown", handler, { once: true });
    return () => { document.removeEventListener("click", handler); document.removeEventListener("keydown", handler); };
  }, []);

  return (
    <div className="min-h-[88vh] max-w-[1600px] mx-auto px-3 sm:px-6 py-4 sm:py-6" style={{ background: "radial-gradient(1200px 600px at 50% -20%, rgba(30,58,138,0.35), transparent 60%), radial-gradient(900px 500px at 50% 120%, rgba(15,23,42,0.5), transparent 60%), linear-gradient(180deg, #020617 0%, #0a0f1e 50%, #020617 100%)" }}>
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

      {/* Bottom status bar */}
      <div className="bg-slate-950/90 border-t border-slate-700/60 p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[9px] font-mono text-emerald-400 font-bold">{now.toLocaleTimeString()}</span>
            <span className="text-[9px] text-zinc-400">•</span>
            <span className="text-[9px] text-zinc-400">ON DUTY</span>
          </div>
          <span className="text-[9px] text-zinc-400">—</span>
          <span className="text-[9px] text-zinc-400">Dispatch: {serverDown ? "OFFLINE" : "Active"}</span>
        </div>
      </div>

      <p className="text-center font-mono text-[10px] tracking-[0.25em] text-zinc-600 mt-4">MDT-07 · AKSRP FIELD TERMINAL</p>
    </div>
  );
}
