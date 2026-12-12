"use client";
import { useCallback, useEffect, useState } from "react";
import { Globe, Lock, History, ShieldAlert, RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction } from "@/lib/dialog";
import { WEB_MODULES } from "@/lib/webControl";

// Administration → Web Control (server owner only). Lock the entire
// website (only the guild owner can access it) or lock individual
// modules for everyone else. Enforced server-side by the API gate;
// every change lands in the detailed audit history below (and the
// global audit log as webcontrol.update).
const CARD = "border border-white/10 bg-white/[0.02] rounded-xl p-4";

function Toggle({ on, onClick, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${on ? "bg-rose-600" : "bg-white/10 border border-white/15 hover:bg-white/15"}`}
    >
      <span className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${on ? "left-6" : "left-1"}`} />
    </button>
  );
}

const ACTION_STYLE = {
  site_locked: "bg-red-500/15 text-red-300 border-red-500/30",
  site_unlocked: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  modules_changed: "bg-amber-500/15 text-amber-300 border-amber-500/30",
};
const ACTION_LABEL = {
  site_locked: "Site Locked",
  site_unlocked: "Site Unlocked",
  modules_changed: "Modules Changed",
};

export default function WebControlAdminTab() {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    apiFetch("/api/admin/webcontrol")
      .then((r) => r.json())
      .then((d) => { if (!d.error) setState(d); })
      .catch((e) => notify(e.message, "error"));
  }, []);

  useEffect(() => { load(); }, [load]);

  const patch = useCallback(async (body, okMsg) => {
    setBusy(true);
    try {
      const r = await apiFetch("/api/admin/webcontrol", { method: "PATCH", body: JSON.stringify(body) });
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      // Never claim success the server didn't actually apply — verify the
      // returned state matches what was asked for before toasting.
      if (body.siteLocked !== undefined && d.siteLocked !== body.siteLocked) {
        throw new Error(`The website is still ${d.siteLocked ? "locked" : "unlocked"} — the change didn't take effect. Please try again.`);
      }
      if (Array.isArray(body.lockedModules)) {
        const got = d.lockedModules || [];
        if (got.length !== body.lockedModules.length || body.lockedModules.some((k) => !got.includes(k))) {
          throw new Error("Module locks didn't update as expected. Please try again.");
        }
      }
      setState(d);
      if (okMsg) notify(okMsg);
      return d;
    } catch (e) {
      notify(e.message, "error");
      load();
      return null;
    } finally {
      setBusy(false);
    }
  }, [load]);

  const toggleSite = async () => {
    if (!state || busy) return;
    if (!state.siteLocked) {
      const ok = await confirmAction({
        title: "Lock the entire website?",
        message: "Nobody except you (the server owner) will be able to access the website until you unlock it from here. You will stay signed in and unaffected.",
        confirmText: "Lock website",
      });
      if (!ok) return;
      patch({ siteLocked: true }, "Website locked — only you can access it now.");
    } else {
      patch({ siteLocked: false }, "Website unlocked.");
    }
  };

  const toggleModule = (key, label) => {
    if (!state || busy) return;
    const locked = state.lockedModules.includes(key);
    const next = locked ? state.lockedModules.filter((k) => k !== key) : [...state.lockedModules, key];
    patch({ lockedModules: next }, locked ? `${label} unlocked.` : `${label} locked.`);
  };

  if (!state) {
    return <div className={`${CARD} text-center py-10`}><RefreshCw className="w-6 h-6 text-rose-400 animate-spin mx-auto" /><p className="text-zinc-500 text-sm mt-3">Loading Web Control…</p></div>;
  }

  const history = [...(state.history || [])].reverse();
  const last = history[0] || null;

  return (
    <div className="space-y-5">
      {/* Status + site lock */}
      <div className={`${CARD} ${state.siteLocked ? "!border-red-500/40 bg-red-500/[0.04]" : ""}`}>
        <div className="flex flex-wrap items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-rose-600/15 border border-rose-500/25 flex items-center justify-center shrink-0">
            {state.siteLocked ? <Lock className="w-6 h-6 text-rose-400" /> : <Globe className="w-6 h-6 text-rose-400" />}
          </div>
          <div className="flex-1 min-w-[220px]">
            <h3 className="text-white font-bold text-base flex items-center gap-2 flex-wrap">
              Website access
              <span className={`text-[10px] font-extrabold tracking-widest uppercase px-2 py-0.5 rounded-full border ${state.siteLocked ? "bg-red-500/15 text-red-300 border-red-500/30" : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"}`}>
                {state.siteLocked ? "Locked — owner only" : "Open"}
              </span>
            </h3>
            <p className="text-zinc-400 text-sm mt-1">
              {state.siteLocked
                ? "The website is locked. Nobody except you (the server owner) can access any page or API right now."
                : "Lock the entire website so nobody except you (the server owner) can access it — every page and API returns a lock screen for everyone else."}
            </p>
            {last && <p className="text-zinc-500 text-xs mt-2">Last change: {last.detail} — by {last.byName || last.by} · {new Date(last.at).toLocaleString()}</p>}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-bold text-zinc-300">{state.siteLocked ? "LOCKED" : "UNLOCKED"}</span>
            <Toggle on={state.siteLocked} onClick={toggleSite} disabled={busy} label="Lock entire website" />
          </div>
        </div>
        <p className="text-zinc-500 text-xs mt-3 flex items-center gap-1.5"><ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" /> You always bypass every lock. Changes apply within seconds site-wide. If you are ever locked out anyway, enter the emergency owner password on the lock screen to unlock the site.</p>
      </div>

      {/* Module locks */}
      <div className={CARD}>
        <h3 className="text-white font-bold text-sm flex items-center gap-2"><Lock className="w-4 h-4 text-rose-400" /> Module locks {state.lockedModules.length > 0 && <span className="text-[10px] font-extrabold tracking-widest uppercase px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">{state.lockedModules.length} locked</span>}</h3>
        <p className="text-zinc-500 text-xs -mt-0.5 mt-1">Locked modules are hidden from the sidebar and return a lock screen for everyone except you.</p>
        <div className="mt-4 space-y-1.5">
          {WEB_MODULES.map((m) => {
            const on = state.lockedModules.includes(m.key);
            return (
              <div key={m.key} className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 transition-colors ${on ? "border-rose-500/30 bg-rose-500/[0.05]" : "border-white/[0.07] bg-white/[0.015]"}`}>
                <div className="flex-1 min-w-0">
                  <p className="text-white text-sm font-bold truncate">{m.label} {on && <span className="text-[10px] font-extrabold tracking-widest uppercase text-rose-300 ml-1">Locked</span>}</p>
                  <p className="text-zinc-500 text-xs truncate">{m.desc}</p>
                </div>
                <Toggle on={on} onClick={() => toggleModule(m.key, m.label)} disabled={busy || state.siteLocked} label={`Lock ${m.label}`} />
              </div>
            );
          })}
        </div>
        {state.siteLocked && <p className="text-zinc-500 text-xs mt-3">Module locks are paused while the whole website is locked — unlock the site to change them.</p>}
      </div>

      {/* Audit history */}
      <div className={CARD}>
        <h3 className="text-white font-bold text-sm flex items-center gap-2"><History className="w-4 h-4 text-rose-400" /> Audit log</h3>
        <p className="text-zinc-500 text-xs mt-1">Every Web Control change, newest first. These are also recorded in the global audit trail as webcontrol.update.</p>
        {history.length === 0 ? (
          <p className="text-zinc-500 text-sm text-center py-8">No changes yet.</p>
        ) : (
          <div className="mt-4 space-y-1.5">
            {history.map((h, i) => (
              <div key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-white/[0.07] bg-white/[0.015] px-3.5 py-2.5">
                <span className={`text-[10px] font-extrabold tracking-widest uppercase px-2 py-0.5 rounded-full border shrink-0 ${ACTION_STYLE[h.action] || "bg-white/5 text-zinc-300 border-white/10"}`}>{ACTION_LABEL[h.action] || h.action}</span>
                <p className="text-zinc-200 text-sm flex-1 min-w-[200px]">{h.detail}</p>
                <p className="text-zinc-500 text-xs shrink-0">{h.byName || h.by} · {new Date(h.at).toLocaleString()}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
