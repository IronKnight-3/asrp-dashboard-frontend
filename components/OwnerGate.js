"use client";
import { useState } from "react";
import { ShieldAlert, LogIn, LogOut, Lock } from "lucide-react";
import { apiFetch } from "@/lib/api";

// Gates an owner-only admin tab behind the owner password. Nothing below
// renders until "Login" is pressed with a password, and once it is the
// password is reused for every owner-gated card (lib/ownerLogin.js).
const CARD = "border border-white/10 bg-white/[0.02] rounded-xl p-4";

export default function OwnerGate({ title, description, password, setPassword, logout, children }) {
  const [typed, setTyped] = useState("");
  const [show, setShow] = useState(false);
  const [checking, setChecking] = useState(false);
  const [err, setErr] = useState("");

  // The password is verified by the API before the gate opens - anything
  // else used to unlock the page locally and only fail on the next action.
  const tryLogin = async () => {
    if (!typed || checking) return;
    setChecking(true); setErr("");
    try {
      await apiFetch("/api/admin/verify-owner-password", { method: "POST", body: JSON.stringify({ password: typed }) });
      setPassword(typed);
    } catch (e) {
      setErr(e.message || "Invalid owner password.");
    }
    setChecking(false);
  };

  if (!password) {
    return (
      <div className={`${CARD} max-w-xl mx-auto mt-6`}>
        <div className="w-12 h-12 rounded-xl bg-rose-600/15 border border-rose-500/25 flex items-center justify-center mb-4">
          <Lock className="w-6 h-6 text-rose-400" />
        </div>
        <h3 className="text-white font-bold text-base flex items-center gap-2"><ShieldAlert className="w-4 h-4 text-rose-400" /> {title}</h3>
        <p className="text-zinc-400 text-sm mt-1">{description}</p>
        <div className="flex flex-wrap gap-2 mt-4">
          <input
            type={show ? "text" : "password"}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") tryLogin(); }}
            autoComplete="current-password"
            placeholder="Owner password"
            className="flex-1 min-w-[200px] rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500/60"
          />
          <button
            onClick={tryLogin}
            disabled={!typed || checking}
            className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold rounded-lg px-4 py-2 cursor-pointer disabled:opacity-50"
          >
            <LogIn className="w-4 h-4" /> {checking ? "Checking..." : "Login"}
          </button>
        </div>
        {err && <p className="text-rose-400 text-xs mt-2">{err}</p>}
        <label className="flex items-center gap-2 mt-3 text-xs text-zinc-500 cursor-pointer">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="accent-rose-500" /> Show password
        </label>
        <p className="text-zinc-500 text-xs mt-3">The API checks the password before opening this area and again for each owner action. It stays in page memory and is cleared on reload.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.05] px-4 py-2.5">
        <p className="text-emerald-300 text-sm font-bold flex items-center gap-2"><ShieldAlert className="w-4 h-4" /> Owner session active</p>
        <span className="text-zinc-500 text-xs">The password stays in memory until you log out or reload this page.</span>
        <button onClick={logout} className="ml-auto inline-flex items-center gap-1.5 text-xs font-bold text-zinc-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg px-2.5 py-1.5 cursor-pointer">
          <LogOut className="w-3.5 h-3.5" /> Log out
        </button>
      </div>
      {children}
    </div>
  );
}
