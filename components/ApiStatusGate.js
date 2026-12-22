"use client";
import { useEffect, useState } from "react";
const API_URL = process.env.NEXT_PUBLIC_API_URL || "https://linus-schaber23465.prod.page";

export default function ApiStatusGate({ children }) {
  const [status, setStatus] = useState("checking"); // checking | ok | down
  const [retryIn, setRetryIn] = useState(0);
  const [wasDown, setWasDown] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer = null;

    const check = async () => {
      if (cancelled) return;
      setStatus("checking");
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 30000);
        // Use the proxy to hit a public endpoint that requires the full stack (DB + API)
        const res = await fetch('/api/proxy', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: '/api/public/changelog', method: 'GET' }),
          signal: controller.signal,
        }).catch(() => null);
        clearTimeout(timeout);
        if (cancelled) return;
        if (res && res.ok) {
          // Verify we got valid JSON with actual data
          const data = await res.json().catch(() => null);
          if (!data) {
            setWasDown(true);
            setStatus("down");
            scheduleRetry();
            return;
          }
          // Extra delay to ensure API is fully ready (auth, DB, etc.)
          await new Promise((r) => setTimeout(r, 3000));
          if (cancelled) return;
          // Re-check once more to confirm stability
          const res2 = await fetch('/api/proxy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path: '/api/public/changelog', method: 'GET' }),
          }).catch(() => null);
          if (cancelled) return;
          if (!res2 || !res2.ok) {
            setWasDown(true);
            setStatus("down");
            scheduleRetry();
            return;
          }
          if (wasDown) {
            // API just came back online - reload to re-check auth/membership
            window.location.reload();
            return;
          }
          setStatus("ok");
        } else {
          setWasDown(true);
          setStatus("down");
          scheduleRetry();
        }
      } catch {
        if (cancelled) return;
        setWasDown(true);
        setStatus("down");
        scheduleRetry();
      }
    };

    const scheduleRetry = () => {
      let secs = 15;
      setRetryIn(secs);
      const countdown = setInterval(() => {
        secs -= 1;
        setRetryIn(secs);
        if (secs <= 0) clearInterval(countdown);
      }, 1000);
      timer = setTimeout(() => {
        clearInterval(countdown);
        check();
      }, 15000);
    };

    check();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (status === "ok") return children;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#09090b] text-white">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-rose-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="relative text-center max-w-md px-6">
        <img src="/logo.svg" alt="Arkansas State Roleplay" className="w-16 h-16 mx-auto mb-4 rounded-2xl" />
        <h1 className="text-2xl font-extrabold tracking-tight">
          {status === "checking" ? "Connecting to server..." : "Server is waking up"}
        </h1>
        <p className="text-zinc-400 text-sm mt-2 leading-relaxed">
          {status === "checking"
            ? "Checking if the API is online..."
            : "The API is currently offline or starting up. This page will automatically reload once it's back."}
        </p>
        {status === "down" && (
          <p className="text-zinc-500 text-xs mt-4">
            Retrying in {retryIn}s...
          </p>
        )}
        <div className="mt-6">
          <div className="w-48 h-1.5 bg-zinc-800 rounded-full overflow-hidden mx-auto">
            <div className="h-full bg-rose-600 rounded-full animate-pulse" style={{ width: status === "checking" ? "60%" : "30%" }} />
          </div>
        </div>
      </div>
    </div>
  );
}
