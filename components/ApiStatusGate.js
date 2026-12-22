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

    const ping = async () => {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);
        // no-cors: fetch resolves if server responds, rejects/timeouts if down
        await fetch(API_URL, { signal: controller.signal, mode: "no-cors" });
        clearTimeout(timeout);
        return true;
      } catch {
        return false;
      }
    };

    const check = async () => {
      if (cancelled) return;
      setStatus("checking");
      const ok = await ping();
      if (cancelled) return;
      if (ok) {
        // Wait a bit to ensure API is fully ready (DB, auth, etc.)
        await new Promise((r) => setTimeout(r, 5000));
        if (cancelled) return;
        // Ping again to confirm stability
        const ok2 = await ping();
        if (cancelled) return;
        if (ok2) {
          if (wasDown) {
            window.location.reload();
            return;
          }
          setStatus("ok");
        } else {
          setWasDown(true);
          setStatus("down");
          scheduleRetry();
        }
      } else {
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
