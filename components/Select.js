"use client";
import { useState, useEffect, useRef, Children } from "react";
import { ChevronDown, Check } from "lucide-react";

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";

// Generic in-app dropdown replacing native <select> so the popup follows the
// dashboard theme instead of rendering as a browser/OS widget. Accepts either
// an `options` array or native <option> children. Options may be strings or
// {value,label,disabled}. Value/onChange mirror a controlled select.
export default function Select({ value, onChange, options = [], placeholder = "Select...", className = "", buttonClassName = "", disabled = false, children }) {
  // Merge `options` with any native <option>/<optgroup> children.
  const childOptions = [];
  Children.forEach(children, (child) => {
    if (!child || typeof child !== "object") return;
    if (child.type === "optgroup") {
      Children.forEach(child.props.children, (o) => {
        if (o && typeof o === "object" && o.props) childOptions.push({ value: o.props.value, label: o.props.children, disabled: o.props.disabled });
      });
    } else if (child.props) {
      childOptions.push({ value: child.props.value, label: child.props.children, disabled: child.props.disabled });
    }
  });
  const allOptions = [...childOptions, ...options];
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
  const norm = (o) => (typeof o === "string" ? { value: o, label: o } : o);
  const selected = norm(allOptions.find((o) => String(norm(o).value) === String(value)));
  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <button type="button" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} onClick={() => !disabled && setOpen((v) => !v)} className={`${INPUT} ${buttonClassName} flex items-center justify-between gap-2 text-left ${open ? "border-rose-500/50 ring-1 ring-rose-500/50" : ""} ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}>
        <span className={`truncate ${selected ? "text-white" : "text-zinc-500"}`}>{selected ? selected.label : placeholder}</span>
        <ChevronDown className={`w-4 h-4 shrink-0 text-zinc-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div role="listbox" className="absolute left-0 right-0 top-full z-30 mt-1 max-h-60 overflow-y-auto rounded-xl border border-zinc-800 bg-[#09090b] py-1 shadow-2xl">
          {allOptions.length === 0 ? <p className="px-4 py-2.5 text-sm text-zinc-500 italic">No options.</p> : allOptions.map((raw, i) => {
            const o = norm(raw);
            const isSel = String(o.value) === String(value);
            return (
              <button key={i} type="button" role="option" aria-selected={isSel} disabled={o.disabled} onClick={() => { if (!o.disabled) { onChange && onChange(o.value); setOpen(false); } }} className={`flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm ${o.disabled ? "text-zinc-600 cursor-not-allowed" : "text-zinc-200 hover:bg-white/5"} ${isSel ? "bg-white/5" : ""}`}>
                <span className="flex-1 truncate">{o.label}</span>
                {isSel && <Check className="w-4 h-4 shrink-0 text-amber-400" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
