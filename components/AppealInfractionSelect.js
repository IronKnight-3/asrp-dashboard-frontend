"use client";
import { useState, useEffect, useRef } from "react";
import { ChevronDown, Check } from "lucide-react";

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";

// Custom dropdown menu for picking the infraction to appeal. The native
// select popup renders as a browser/OS widget and ignores the dashboard
// theme, so this renders an in-app menu instead. Closes on outside
// click or Escape; ineligible and already-pending options are disabled.
// Shared by the staff page and Discord Staff page appeal flows.
export default function AppealInfractionSelect({ options, value, pendingIds, onChange }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  const selected = options.find((o) => String(o._id) === String(value));
  const labelFor = (o) => `${o.caseLabel || `Case #${o.caseNumber}`} - ${o.typeLabel}`;
  const suffixFor = (o) => {
    if (pendingIds && pendingIds.has(String(o._id))) return " (appeal pending)";
    if (!o.eligible) return ` (appealable from ${o.eligibleAt ? new Date(o.eligibleAt).toLocaleDateString() : "soon"})`;
    return "";
  };
  return (
    <div ref={wrapRef} className="relative mb-4">
      <button type="button" onClick={() => setOpen((v) => !v)} className={`${INPUT} flex items-center justify-between gap-2 text-left ${open ? "border-rose-500/50 ring-1 ring-rose-500/50" : ""}`}>
        <span className={`truncate ${selected ? "text-white" : "text-zinc-500"}`}>{selected ? labelFor(selected) : "Choose an infraction..."}</span>
        <ChevronDown className={`w-4 h-4 shrink-0 text-zinc-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-xl border border-zinc-800 bg-[#09090b] py-1 shadow-2xl">
          {options.length === 0 ? <p className="px-4 py-2.5 text-sm text-zinc-500 italic">No infractions.</p> : options.map((o) => {
            const disabled = !o.eligible || (pendingIds && pendingIds.has(String(o._id)));
            const isSel = String(o._id) === String(value);
            return (
              <button key={o._id} type="button" disabled={disabled} onClick={() => { onChange(String(o._id)); setOpen(false); }} className={`flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm ${disabled ? "text-zinc-600 cursor-not-allowed" : "text-zinc-200 hover:bg-white/5"} ${isSel ? "bg-white/5" : ""}`}>
                <span className="flex-1 truncate">{labelFor(o)}{suffixFor(o)}</span>
                {isSel && <Check className="w-4 h-4 shrink-0 text-amber-400" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
