"use client";
import { useEffect, useState } from "react";
const API_URL = process.env.NEXT_PUBLIC_API_URL || "https://linus-schaber23465.prod.page";

// Module-level flag: once confirmed up, never show gate again this session
let _apiUp = false;

export default function ApiStatusGate({ children }) {
  const [status, setStatus] = useState(_apiUp ? "ok" : "checking");

  useEffect(() => {
    if (_apiUp) { setStatus("ok"); return; }
    let cancelled = false;

    const ping = async () => {
      try {
        const controller = new AbortController();
        const t = setTimeout(() => controller.abort(), 15000);
        await fetch(API_URL, { signal: controller.signal, mode: "no-cors" });
        clearTimeout(t);
        return true;
      } catch {
        return false;
      }
    };

    const run = async () => {
      // Try up to 30 times (about 5 minutes) before giving up
      for (let i = 0; i < 30; i++) {
        if (cancelled) return;
        const ok = await ping();
        if (cancelled) return;
        if (ok) {
          // Stabilize: wait 5s then ping again
          await new Promise((r) => setTimeout(r, 5000));
          if (cancelled) return;
          const ok2 = await ping();
          if (cancelled) return;
          if (ok2) {
            _apiUp = true;
            setStatus("ok");
            // Reload to re-check auth/membership with fresh session
            if (i > 0) window.location.reload();
            return;
          }
        }
        if (cancelled) return;
        setStatus("down");
        await new Promise((r) => setTimeout(r, 10000));
      }
    };

    run();
    return () => { cancelled = true; };
  }, []);

  if (status === "ok" || _apiUp) return children;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#09090b] text-white">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-rose-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="relative text-center max-w-md px-6">
        <img src="/logo.svg" alt="Arkansas State Roleplay" className="w-16 h-16 mx-auto mb-4 rounded-2xl" />
        <h1 className="text-2xl font-extrabold tracking-tight">Server is waking up</h1>
        <p className="text-zinc-400 text-sm mt-2 leading-relaxed">
          The API is currently offline or starting up. This page will automatically reload once it's back.
        </p>
        <div className="mt-6">
          <div className="w-48 h-1.5 bg-zinc-800 rounded-full overflow-hidden mx-auto">
            <div className="h-full bg-rose-600 rounded-full animate-pulse" style={{ width: "40%" }} />
          </div>
        </div>
      </div>
    </div>
  );
}
