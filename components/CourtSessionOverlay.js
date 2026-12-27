"use client";
import { useCallback, useEffect, useState } from "react";
import CourtHearingScreen from "@/components/CourtHearingScreen";
import { apiFetch } from "@/lib/api";
import { useRealtime } from "@/lib/realtime";

export default function CourtSessionOverlay({ user }) {
  const [hearings, setHearings] = useState([]);
  const [dismissed, setDismissed] = useState([]);
  const identity = user?.discordId || user?.id || "";
  const load = useCallback(async () => {
    if (!identity) { setHearings([]); return; }
    try {
      const res = await apiFetch("/api/cad/court/active-hearings");
      const data = await res.json().catch(() => ({}));
      setHearings(Array.isArray(data.hearings) ? data.hearings : []);
    } catch { /* Realtime and the next backstop check will retry. */ }
  }, [identity]);

  useEffect(() => { load(); const timer = setInterval(load, 30000); return () => clearInterval(timer); }, [load]);
  useRealtime(["court"], load);

  const sessionKey = (c) => `${c._id}:${c.hearingStartedAt || ""}`;
  const current = hearings.find((c) => !dismissed.includes(sessionKey(c))) || null;
  if (!current) return null;
  return <CourtHearingScreen key={sessionKey(current)} c={current} viewerRole={current.viewerRole} liveSession onClose={() => setDismissed((ids) => [...new Set([...ids, sessionKey(current)])])} onRefresh={load} />;
}
