"use client";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";

// Realtime client (see api/realtime.js on the server). One shared
// WebSocket per tab; pages subscribe to topics ("cad:le", "status",
// "tickets") and get a tiny invalidate ping when that data changes
// server-side, then refetch their normal REST endpoints. Auth: a
// single-use ticket minted via the normal JWT proxy flow - the JWT
// itself never goes in a URL. Logged-out visitors (public status
// page) connect bare and can only subscribe to `status`.
// Reconnects with backoff; unsubscribing everything closes the socket.
const API = process.env.NEXT_PUBLIC_API_URL || "https://asrp-dashboard-api.onrender.com";
const WS_URL = API.replace(/^http/i, "ws") + "/ws";

let socket = null;
let connecting = false;
let reconnectTimer = null;
let backoff = 1000;
let live = false;
const topicHandlers = new Map(); // topic -> Set<handler>
const liveListeners = new Set();

function setLive(v) {
  if (live === v) return;
  live = v;
  for (const f of [...liveListeners]) { try { f(v); } catch {} }
}

function scheduleReconnect() {
  if (reconnectTimer || topicHandlers.size === 0) return;
  const delay = backoff;
  backoff = Math.min(30000, backoff * 2);
  reconnectTimer = setTimeout(() => { reconnectTimer = null; ensureConnected(); }, delay);
}

async function openSocket() {
  let ticket = null;
  try {
    const r = await apiFetch("/api/realtime/ticket", { method: "POST", body: "{}" });
    const d = await r.json().catch(() => ({}));
    ticket = d.ticket || null;
  } catch {}
  const ws = new WebSocket(ticket ? `${WS_URL}?ticket=${encodeURIComponent(ticket)}` : WS_URL);
  socket = ws;
  ws.onopen = () => {
    backoff = 1000;
    setLive(true);
    const topics = [...topicHandlers.keys()];
    if (topics.length) { try { ws.send(JSON.stringify({ type: "subscribe", topics })); } catch {} }
  };
  ws.onmessage = (ev) => {
    let msg = null;
    try { msg = JSON.parse(ev.data); } catch { return; }
    if (msg.type !== "invalidate") return;
    const hs = topicHandlers.get(msg.topic);
    if (hs) for (const h of [...hs]) { try { h(msg); } catch {} }
  };
  ws.onclose = () => {
    if (socket === ws) socket = null;
    setLive(false);
    scheduleReconnect();
  };
  ws.onerror = () => { try { ws.close(); } catch {} };
}

function ensureConnected() {
  if (socket && socket.readyState <= 1) return;
  if (connecting || topicHandlers.size === 0) return;
  connecting = true;
  openSocket().catch(() => scheduleReconnect()).finally(() => { connecting = false; });
}

export function subscribeRealtime(topics, handler) {
  const subs = (Array.isArray(topics) ? topics : []).filter(Boolean);
  if (!subs.length || typeof handler !== "function") return () => {};
  for (const t of subs) {
    if (!topicHandlers.has(t)) topicHandlers.set(t, new Set());
    topicHandlers.get(t).add(handler);
  }
  ensureConnected();
  if (socket && socket.readyState === 1) {
    try { socket.send(JSON.stringify({ type: "subscribe", topics: subs })); } catch {}
  }
  return () => {
    for (const t of subs) {
      const s = topicHandlers.get(t);
      if (s) { s.delete(handler); if (s.size === 0) topicHandlers.delete(t); }
    }
    if (socket && socket.readyState === 1) {
      try { socket.send(JSON.stringify({ type: "unsubscribe", topics: subs })); } catch {}
    }
    if (topicHandlers.size === 0) {
      if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
      try { socket?.close(); } catch {}
      socket = null;
      setLive(false);
    }
  };
}

export function onRealtimeLive(fn) {
  liveListeners.add(fn);
  fn(live);
  return () => liveListeners.delete(fn);
}

// Hook: subscribe for a topic set; the handler is kept fresh via a
// ref so inline callbacks don't resubscribe every render. Returns
// true while the socket is connected (pages can then relax their
// polling to a slow backstop interval).
// Auto-refresh helper for data-list pages/tabs: call `fn` whenever
// any of `topics` invalidates (within ~3s of the change landing).
// Refresh is event-driven: an explicit pollMs is capped at a slow
// 2-minute backstop, and a caller with no realtime topic gets no
// timer at all (pass pollMs > 0 to opt into the backstop). Nothing
// here reloads just because time passed - only when data changed.
const BACKSTOP_MS = 120000;
export function useAutoRefresh(topics, fn, pollMs = 0) {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const topicList = topics || [];
  useRealtime(topicList, () => { try { fnRef.current?.(); } catch {} });
  const interval = pollMs > 0 && topicList.length ? Math.max(pollMs, BACKSTOP_MS) : 0;
  useEffect(() => {
    if (!interval) return undefined;
    const t = setInterval(() => { if (!document.hidden) { try { fnRef.current?.(); } catch {} } }, interval);
    return () => clearInterval(t);
  }, [interval]);
}

export function useRealtime(topics, handler) {
  const [isLive, setIsLive] = useState(false);
  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  const key = (topics || []).join("|");
  useEffect(() => {
    const offLive = onRealtimeLive(setIsLive);
    const unsub = subscribeRealtime(key ? key.split("|") : [], (m) => handlerRef.current?.(m));
    return () => { offLive(); unsub(); };
  }, [key]);
  return isLive;
}
