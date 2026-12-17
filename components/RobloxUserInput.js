"use client";
import { useEffect, useRef, useState } from "react";
import { Search, Clock, Gamepad2, X } from "lucide-react";
import { apiFetch } from "@/lib/api";

// Roblox username autocomplete for staff forms (Create Log etc.).
// Suggestions come from GET /api/erlc/player-search (in-game players,
// verified links and punished usernames) as you type, and the staff
// member's recently teleported-to / acted-on players are listed first
// before anything is typed. Value/onChange behave like a plain input.
export default function RobloxUserInput({ value, onChange, placeholder = "Enter username", className = "", required = false, onPick }) {
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [recents, setRecents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchOk, setSearchOk] = useState(true);
  const [hi, setHi] = useState(0);
  const wrapRef = useRef(null);
  const qRef = useRef(0);

  const options = (value.trim().length >= 2 ? results : recents).slice(0, 8);

  // Load recents on first focus (they only change after an in-game action).
  const loadRecents = async () => {
    try {
      const r = await apiFetch("/api/erlc/player-recents");
      const d = await r.json().catch(() => ({}));
      setRecents(Array.isArray(d.recents) ? d.recents : []);
    } catch {}
  };

  useEffect(() => {
    const q = value.trim();
    if (q.length < 2) { setResults([]); setLoading(false); return undefined; }
    setLoading(true);
    const my = ++qRef.current;
    const t = setTimeout(async () => {
      try {
        // Never let a slow backend leave the box spinning forever.
        const ctrl = new AbortController();
        const kill = setTimeout(() => ctrl.abort(), 15000);
        let r;
        try {
          r = await apiFetch(`/api/erlc/player-search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        } finally { clearTimeout(kill); }
        const d = await r.json().catch(() => ({}));
        if (my === qRef.current) {
          setResults(Array.isArray(d.results) ? d.results : []);
          // false = Roblox couldn't be searched (rate limit/outage), so an
          // empty list does NOT mean the username is wrong.
          setSearchOk(d.robloxSearchOk !== false);
        }
      } catch {
        // Error or timeout: stop the spinner and say the search is unavailable.
        if (my === qRef.current) { setResults([]); setSearchOk(false); }
      } finally {
        if (my === qRef.current) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [value]);

  useEffect(() => {
    const onDoc = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const pick = (o) => {
    onChange(o.username);
    onPick?.(o);
    setOpen(false);
  };

  const onKeyDown = (e) => {
    if (!open || options.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setHi((i) => (i + 1) % options.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((i) => (i - 1 + options.length) % options.length); }
    else if (e.key === "Enter") { e.preventDefault(); pick(options[hi]); }
    else if (e.key === "Escape") setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative">
      <div className="relative">
        <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          value={value}
          onChange={(e) => { onChange(e.target.value); setOpen(true); setHi(0); }}
          onFocus={() => { setOpen(true); if (!recents.length) loadRecents(); }}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          required={required}
          spellCheck={false}
          autoComplete="off"
          className={`${className} pl-10 pr-9`}
        />
        {value && (
          <button type="button" onClick={() => { onChange(""); setOpen(true); }} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white cursor-pointer" title="Clear"><X className="w-4 h-4" /></button>
        )}
      </div>
      {open && (
        <div className="absolute z-30 mt-1.5 w-full max-h-72 overflow-y-auto rounded-xl border border-zinc-800 bg-[#0c0c0e] shadow-2xl shadow-black/60">
          {options.length === 0 ? (
            <p className="px-4 py-3 text-sm text-zinc-500 italic">
              {value.trim().length >= 2
                ? (loading
                    ? "Searching Roblox players…"
                    : searchOk
                      ? `No matching players - "${value.trim()}" will still be used as typed if it exists.`
                      : "Roblox search is rate-limited right now - your typed username is still checked exactly when you submit.")
                : "Type at least 2 letters, or teleport to a player in-game first to see them here."}
            </p>
          ) : (
            <>
              <p className="px-4 pt-2.5 pb-1 text-[10px] font-extrabold tracking-widest uppercase text-zinc-500">
                {value.trim().length >= 2 ? "Suggestions" : "Recently teleported to / acted on"}
              </p>
              {options.map((o, i) => (
                <button
                  key={`${o.robloxId || o.username}-${i}`}
                  type="button"
                  onMouseEnter={() => setHi(i)}
                  onClick={() => pick(o)}
                  className={`flex w-full items-center gap-3 px-3 py-2 text-left ${i === hi ? "bg-white/5" : ""} hover:bg-white/5 cursor-pointer`}
                >
                  {o.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={o.avatarUrl} alt="" className="w-7 h-7 rounded-md bg-zinc-800 shrink-0" />
                  ) : (
                    <span className="w-7 h-7 rounded-md bg-zinc-800 text-zinc-400 text-xs font-bold flex items-center justify-center shrink-0">{String(o.username || "?").slice(0, 1).toUpperCase()}</span>
                  )}
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm text-zinc-100 font-semibold truncate">{o.username}</span>
                    <span className="block text-[11px] text-zinc-500 truncate">
                      {o.inGame ? "in-game" : o.punishmentCount ? `${o.punishmentCount} past punishments` : o.robloxId ? "Roblox player" : "known player"}
                      {o.displayName && o.displayName !== o.username ? ` · ${o.displayName}` : ""}
                      {o.robloxId ? ` · ID ${o.robloxId}` : ""}
                    </span>
                  </span>
                  {o.inGame ? <Gamepad2 className="w-4 h-4 text-emerald-400 shrink-0" /> : !value.trim() ? <Clock className="w-4 h-4 text-zinc-500 shrink-0" /> : null}
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
