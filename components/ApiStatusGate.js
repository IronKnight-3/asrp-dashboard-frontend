"use client";
import { useEffect, useState } from "react";
const API_URL = process.env.NEXT_PUBLIC_API_URL || "https://linus-schaber23465.prod.page";

export default function ApiStatusGate({ children }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let observedDown = false;

    const ping = async () => {
      try {
        const controller = new AbortController();
        const t = setTimeout(() => controller.abort(), 60000);
        const res = await fetch(API_URL + "/api/public/changelog", {
          signal: controller.signal,
          mode: "cors",
        });
        clearTimeout(t);
        if (!res.ok) return false;
        const data = await res.json().catch(() => null);
        return !!data;
      } catch {
        // The cross-origin CORS read can be blocked (the API only allows
        // specific frontend origins). Fall back to a reachability check:
        // a no-cors fetch resolves (opaque) as long as the server answered.
      }
      try {
        const controller = new AbortController();
        const t = setTimeout(() => controller.abort(), 60000);
        await fetch(API_URL + "/api/public/changelog", { signal: controller.signal, mode: "no-cors" });
        return true;
      } catch {
        return false;
      }
    };

    const run = async () => {
      while (!cancelled) {
        for (let i = 0; i < 20; i++) {
          if (cancelled) return;
          const ok = await ping();
          if (cancelled) return;
          if (ok) {
            try { localStorage.setItem("aksrp-api-up", "1"); } catch {}
            setReady(true);
            if (observedDown) {
              // The API was asleep when this page loaded. Reload so the
              // app picks up the live API again.
              window.location.reload();
            }
            return;
          }
          observedDown = true;
          await new Promise((r) => setTimeout(r, 5000));
        }
        if (cancelled) return;
        await new Promise((r) => setTimeout(r, 5000));
      }
    };

    run();
    return () => { cancelled = true; };
  }, []);

  if (ready) return children;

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
