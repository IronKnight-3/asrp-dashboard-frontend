"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ZoomMap from "@/components/ZoomMap";
import { apiFetch } from "@/lib/api";

// Persist seen panic IDs across component mount/unmount cycles so the
// alert sound doesn't replay when navigating between CAD board and MDT.
const globalSeenPanicIds = new Set();
import { useRealtime } from "@/lib/realtime";
import { notify, confirmAction, promptAction } from "@/lib/dialog";
import { Siren, Plus, LogIn, LogOut, Shield, Flame, Truck, User, Radio, Trash2, PhoneCall, Volume2, VolumeX, Video, Mic, MicOff, Upload, MapPin, Search, Eye, Gavel, Clock, Wallet, Star, Trophy, Scale, Car } from "lucide-react";
import { CallReportsModal, ReportsSection } from "@/components/CadCallReports";
import { DeploymentsPanel } from "@/components/CadDeployments";

import Select from "@/components/Select";
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-rose-500/50 placeholder:text-zinc-600";

const DIVS = ["le", "fd", "dot", "civ"];
const DIV_LABELS = { le: "Law Enforcement", fd: "Fire / EMS", dot: "DOT", civ: "Civilian" };
const DIV_ICONS = { le: Shield, fd: Flame, dot: Truck, civ: User };
const P_LABELS = { 1: "P1 · Critical", 2: "P2 · High", 3: "P3 · Normal" };
const P_STYLES = { 1: "bg-red-500/20 text-red-300 border-red-500/40", 2: "bg-amber-500/20 text-amber-300 border-amber-500/40", 3: "bg-zinc-700/40 text-zinc-300 border-zinc-600/60" };
const S_STYLES = {
  pending: "bg-yellow-500/20 text-yellow-300 border-yellow-500/40",
  dispatched: "bg-blue-500/20 text-blue-300 border-blue-500/40",
  enroute: "bg-purple-500/20 text-purple-300 border-purple-500/40",
  onscene: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  closed: "bg-zinc-700/40 text-zinc-400 border-zinc-600/60",
};

// Stylised duty map: place pins matched from call location text.
const CAD_PLACES = [
  { name: "Fort Smith", x: 90, y: 180 }, { name: "Van Buren", x: 175, y: 150 }, { name: "Booneville", x: 140, y: 295 },
  { name: "Alma", x: 235, y: 215 }, { name: "Ozark", x: 305, y: 255 },
  { name: "Clarksville", x: 365, y: 220 }, { name: "Russellville", x: 435, y: 265 }, { name: "Dardanelle", x: 485, y: 305 },
  { name: "Atkins", x: 505, y: 205 }, { name: "Morrilton", x: 525, y: 245 }, { name: "Conway", x: 595, y: 235 },
  { name: "Clinton", x: 615, y: 160 }, { name: "Mountain View", x: 705, y: 150 }, { name: "Batesville", x: 745, y: 240 },
  { name: "Little Rock", x: 680, y: 325 },
];
// Official ER:LC postals map (api.erlc.gg, 5355x5355) as the map backdrop -
// street names + postal codes built in. Override with
// NEXT_PUBLIC_CAD_MAP_URL (e.g. a self-hosted copy).
const CAD_MAP_SRC = process.env.NEXT_PUBLIC_CAD_MAP_URL || "https://api.erlc.gg/maps/fall_postals.png";
// ER:LC LocationX/LocationZ are ABSOLUTE pixels on that 5355x5355 image
// (origin top-left) - empirically validated against known landmarks
// (airfield, lakes, spawns, stations). NOT centred ±2677.5.
const ERLC_MAP_SIZE = 5355;
const playerXY = (p) => ({
  x: Math.min(800, Math.max(0, (Number(p.x) / ERLC_MAP_SIZE) * 800)),
  y: Math.min(500, Math.max(0, (Number(p.z) / ERLC_MAP_SIZE) * 500)),
});
const DIV_DOT = { le: "#60a5fa", fd: "#f87171", dot: "#fbbf24", civ: "#c084fc" };
function matchPlace(text) {
  const t = String(text || "").toLowerCase();
  return CAD_PLACES.find((p) => t.includes(p.name.toLowerCase()) || t.includes(p.name.toLowerCase().split(" ")[0])) || null;
}
const PIN_COLORS = { pending: "#eab308", dispatched: "#3b82f6", enroute: "#a855f7", onscene: "#10b981", closed: "#52525b" };

async function j(path, opts = {}) {
  const r = await apiFetch(path, opts);
  return r.json().catch(() => ({}));
}
function speakText(text) {
  try {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.05;
    u.pitch = 1;
    window.speechSynthesis.speak(u);
  } catch {}
}
function speakCall(call) {
  const p = call.priority === 1 ? "Priority 1 critical" : call.priority === 2 ? "Priority 2" : "Priority 3";
  const src = call.source === "erlc" ? "New ER:LC call. " : "New call. ";
  const where = call.location && call.location !== "Not provided" ? ` at ${call.location}` : "";
  const unit = call.assignedCallsign ? `. Assigned to ${call.assignedCallsign}` : "";
  speakText(`${src}${p}. ${call.type}${where}${unit}.`);
}
function fmtTime(iso) {
  if (!iso) return "";
  try { return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); } catch { return ""; }
}

export default function CadPage() {
  const pathname = usePathname();
  const isFireEms = pathname === "/cad/fire-ems";
  const isDot = pathname === "/cad/dot";
  const isDispatch = pathname === "/cad/dispatch";
  const isOverview = !isFireEms && !isDot && !isDispatch;
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [access, setAccess] = useState(null);
  const [codes, setCodes] = useState(null);
  const [tab, setTab] = useState(null);
  const [calls, setCalls] = useState([]);
  const [serverUp, setServerUp] = useState(null);
  const [panics, setPanics] = useState([]);
  const [panicSound, setPanicSound] = useState(() => { try { return localStorage.getItem("cad-panic-sound") !== "0"; } catch { return true; } });
  const panicSoundRef = useRef(false);
  useEffect(() => { panicSoundRef.current = panicSound; }, [panicSound]);
  const togglePanicSound = () => {
    const next = !panicSound;
    setPanicSound(next);
    try { localStorage.setItem("cad-panic-sound", next ? "1" : "0"); } catch {}
    if (next && "Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
    if (next) notify("Panic sound alerts ON - you hear a beep + browser notification for new panics, even in a background tab.");
  };
  const [canPanicAck, setCanPanicAck] = useState([]);
  const [mapImgOk, setMapImgOk] = useState(true);
  const [livePlayers, setLivePlayers] = useState([]);
  const [locInfo, setLocInfo] = useState({ at: null, total: 0 });
  const [hoverP, setHoverP] = useState(null);
  const [mapView, setMapView] = useState({ x: 0, y: 0, w: 800, h: 500 });
  const charByRoblox = (name) => units.find((u) => (u.robloxUsername || "").toLowerCase() === String(name || "").toLowerCase());
  const seenPanicIdsRef = useRef(globalSeenPanicIds);
  const [units, setUnits] = useState([]);
  const [showClosed, setShowClosed] = useState(false);
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [dispatchSubTab, setDispatchSubTab] = useState('overview');

  // Character session (cadToken kept in localStorage)
  const [session, setSession] = useState(null); // { token, character }
  const [loginCharId, setLoginCharId] = useState("");
  const [loginPin, setLoginPin] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [fatigueHidden, setFatigueHidden] = useState(0);
  const myUnit = session?.character?._id ? units.find((u) => u._id === session.character._id) : null;
  const fatigueMins = myUnit?.available && myUnit.availableSince ? Math.floor((Date.now() - new Date(myUnit.availableSince).getTime()) / 60000) : 0;
  const fatigueShow = fatigueMins >= 180 && Date.now() - fatigueHidden > 1800000;
  const printCallReport = (c) => {
    const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
    const rows = (c.timeline || []).map((t) => `<tr><td>${esc(t.at ? new Date(t.at).toLocaleString() : "")}</td><td>${esc(t.by || "")}</td><td>${esc(t.text || "")}</td></tr>`).join("");
    const w = window.open("", "_blank");
    if (!w) { notify("Popup blocked - allow popups for this site to print the report.", "error"); return; }
    w.document.write(`<!doctype html><html><head><title>Call Report - ${esc(c.type || "Call")}</title><style>body{font-family:Inter,system-ui,sans-serif;background:#0b0b0f;color:#e4e4e7;padding:32px}h1{color:#fff;font-size:22px;margin:0 0 6px}.sub{color:#a1a1aa;margin-bottom:20px;font-size:14px;line-height:1.5}table{width:100%;border-collapse:collapse}td,th{border:1px solid #27272a;padding:8px 10px;text-align:left;font-size:13px;vertical-align:top}th{background:#18181b;color:#fda4af}.foot{margin-top:16px;color:#71717a;font-size:11px}</style></head><body><h1>${esc(c.type || "Call")} <small style="color:#fb7185">${esc(c.priority || "")} · ${esc(statusLabel(c.status))}</small></h1><div class="sub">${esc(c.location || "-")}${c.assignedCallsign ? " · Assigned: " + esc(c.assignedCallsign) : ""}${c.subjectName ? " · Subject: " + esc(c.subjectName) : ""}${c.description ? "<br>" + esc(c.description) : ""}</div><table><tr><th>Time</th><th>By</th><th>Event</th></tr>${rows || '<tr><td colspan="3">No timeline events recorded.</td></tr>'}</table><div class="foot">Created ${esc(c.createdAt ? new Date(c.createdAt).toLocaleString() : "-")}${c.closedAt ? " · Closed " + esc(new Date(c.closedAt).toLocaleString()) : ""} · Call ID ${esc(c._id)} · AKSRP CAD</div><script>window.onload=function(){window.print()}<\/script></body></html>`);
    w.document.close();
  };

  // Live player dots poll - every 15s while logged into a CAD character.
  // MUST go through j(): apiFetch resolves to a fetch Response, so reading
  // .players off it silently yielded [] and the live map never moved.
  useEffect(() => {
    if (!session?.character?._id) return;
    let alive = true;
    const load = () => j("/api/cad/locations").then((d) => {
      if (!alive || !d) return;
      const players = Array.isArray(d.players) ? d.players : [];
      setLivePlayers(players);
      setLocInfo({ at: d.at || null, total: typeof d.total === "number" ? d.total : players.length });
      setHoverP((h) => {
        if (!h?.p) return h;
        const np = players.find((p) => (p.username || "").toLowerCase() === (h.p.username || "").toLowerCase());
        return np ? { ...h, p: np, ...playerXY(np) } : h;
      });
    }).catch(() => {});
    load();
    const iv = setInterval(load, 15000);
    return () => { alive = false; clearInterval(iv); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.character?._id]);

  // Create character form
  const [newChar, setNewChar] = useState({ division: "le", name: "", callsign: "", pin: "", pin2: "", robloxUsername: "" });
  const [creating, setCreating] = useState(false);

  // New call form
  const [newCall, setNewCall] = useState({ callType: "", location: "", description: "", priority: "", subjectName: "" });
  const [creatingCall, setCreatingCall] = useState(false);

  // Per-call action drafts
  const [noteDrafts, setNoteDrafts] = useState({});
  const [busyCall, setBusyCall] = useState("");

  // ── Radio / VC ten-codes ──
  const [radioLog, setRadioLog] = useState([]);
  const [unitCallouts, setUnitCallouts] = useState({});
  const [radioLoc, setRadioLoc] = useState("");
  const [radioUnitId, setRadioUnitId] = useState("");
  const [listening, setListening] = useState(false);
  const [heardText, setHeardText] = useState("");
  const recRef = useRef(null);
  const recRunningRef = useRef(false);
  const recRestartTimerRef = useRef(null);
  const recWatchdogRef = useRef(null);
  // Stop voice recognition + its restart machinery on unmount.
  useEffect(() => () => {
    listeningRef.current = false; recRunningRef.current = false;
    if (recRestartTimerRef.current) { clearTimeout(recRestartTimerRef.current); recRestartTimerRef.current = null; }
    if (recWatchdogRef.current) { clearInterval(recWatchdogRef.current); recWatchdogRef.current = null; }
    try { recRef.current?.abort?.(); } catch {}
    try { recRef.current?.stop?.(); } catch {}
  }, []);
  function radioLogPush(text) { setRadioLog((prev) => [{ at: new Date(), text }, ...prev].slice(0, 30)); }
  async function handleTenCode(codeRaw, via) {
    const code = String(codeRaw).replace(/\s+/g, "-").toUpperCase();
    const div = tabRef.current;
    if (!div || div === "civmine") return;
    const entry = (codes?.codes || []).find((c) => c.code === code);
    radioLogPush(`${code} - ${entry?.meaning || "unknown code"} (${via})`);
    const typeMatch = (codes?.callTypes || []).find((t) => t.code10 === code && t.division === div) || (codes?.callTypes || []).find((t) => t.code10 === code);
    if (typeMatch) {
      const d = await j("/api/cad/radio/call", { method: "POST", body: JSON.stringify({ division: div, type: typeMatch.type, code10: code, location: radioLoc.trim() || undefined }) });
      if (d.error) { notify(d.error); return; }
      notify(`Radio call: ${typeMatch.type}${d.aiAssigned ? ` - auto-assigned ${d.aiAssigned}` : ""}`);
      loadBoard(div);
      return;
    }
    if (code === "10-19") {
      const target = callsRef.current.find((c) => c.status === "dispatched") || callsRef.current.find((c) => c.status === "pending" && c.assignedCharacterId);
      if (!target) { notify("10-19 heard, but no dispatched call to mark enroute."); return; }
      patchCall(target, { status: "enroute", note: "10-19 Enroute to location (VC radio)" }, "Marked enroute via radio.");
      return;
    }
    if (code === "10-8" || code === "10-7") {
      if (!radioUnitId) { notify(`${code} heard - pick a unit above first to set them ${code === "10-8" ? "in service" : "out of service"}.`); return; }
      const d = await j("/api/cad/radio/availability", { method: "POST", body: JSON.stringify({ characterId: radioUnitId, available: code === "10-8" }) });
      if (d.error) { notify(d.error); return; }
      setUnitCallouts((prev) => ({ ...prev, [radioUnitId]: code }));
      notify(`${code}: unit ${code === "10-8" ? "in service" : "out of service"}${d.autoAssigned ? " - auto-assigned a pending call" : ""}.`);
      loadBoard(div);
    }
  }
  async function toggleListen() {
    if (listeningRef.current) { listeningRef.current = false; setListening(false); recRunningRef.current = false; if (recRestartTimerRef.current) { clearTimeout(recRestartTimerRef.current); recRestartTimerRef.current = null; } if (recWatchdogRef.current) { clearInterval(recWatchdogRef.current); recWatchdogRef.current = null; } try { recRef.current?.stop(); } catch {} return; }
    const SR = typeof window !== "undefined" ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
    if (!SR) { notify("Voice recognition needs Chrome or Edge - the ten-code buttons below work in every browser."); return; }
    try { const stream = await navigator.mediaDevices.getUserMedia({ audio: true }); stream.getTracks().forEach((t) => t.stop()); }
    catch { notify("Microphone permission denied - allow mic access for this site, then click Listen again."); return; }
    const rec = new SR();
    rec.continuous = true; rec.interimResults = true; rec.lang = "en-US";
    let netErrors = 0;
    // Spoken ten-code parsing: STT glues words ("teneight") and mishears the
    // wake word ("despatch"), so unglue + convert number words to digits,
    // then pull canonical 10-x codes out however they were spoken.
    const _ONES = { ZERO: "0", OH: "0", ONE: "1", TWO: "2", THREE: "3", FOUR: "4", FIVE: "5", SIX: "6", SEVEN: "7", EIGHT: "8", NINE: "9" };
    const _TEENS = { TEN: "10", ELEVEN: "11", TWELVE: "12", THIRTEEN: "13", FOURTEEN: "14", FIFTEEN: "15", SIXTEEN: "16", SEVENTEEN: "17", EIGHTEEN: "18", NINETEEN: "19" };
    const _TENS = { TWENTY: "2", THIRTY: "3", FORTY: "4", FIFTY: "5", SIXTY: "6", SEVENTY: "7", EIGHTY: "8", NINETY: "9" };
    const unglueNumberWords = (s) => String(s)
      .replace(/\bTEN(ZERO|ONE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE|ELEVEN|TWELVE|THIRTEEN|FOURTEEN|FIFTEEN|SIXTEEN|SEVENTEEN|EIGHTEEN|NINETEEN)\b/g, "TEN $1")
      .replace(/\b(TWENTY|THIRTY|FORTY|FIFTY|SIXTY|SEVENTY|EIGHTY|NINETY)(ONE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE)\b/g, "$1 $2");
    const spokenToDigits = (t) => {
      let s = unglueNumberWords(t).toUpperCase();
      s = s.replace(/\b(TWENTY|THIRTY|FORTY|FIFTY|SIXTY|SEVENTY|EIGHTY|NINETY)[-\s]+(ONE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE)\b/g, (m, tn, on) => _TENS[tn] + _ONES[on]);
      s = s.replace(/\b(TWENTY|THIRTY|FORTY|FIFTY|SIXTY|SEVENTY|EIGHTY|NINETY)\b/g, (m, tn) => _TENS[tn] + "0");
      s = s.replace(/\b(ZERO|OH|ONE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE)\b/g, (m, w) => _ONES[w]);
      s = s.replace(/\b(TEN|ELEVEN|TWELVE|THIRTEEN|FOURTEEN|FIFTEEN|SIXTEEN|SEVENTEEN|EIGHTEEN|NINETEEN)\b/g, (m, w) => _TEENS[w]);
      return s;
    };
    const extractTenCodes = (t) => {
      const digits = spokenToDigits(t);
      const wake = /\b(DISPATCH|DESPATCH|DISPACH|DIS\s+PATCH)\b/.test(digits);
      let s = digits;
      s = s.replace(/\b10\s+0\s+(\d)\b/g, "10-$1");
      s = s.replace(/\b1\s+0\s+(\d)\s+(\d)\b/g, "10-$1$2");
      s = s.replace(/\b1\s+0\s+(\d)\b/g, "10-$1");
      const out = [];
      for (const m of s.matchAll(/\b10[-\s]?(\d{1,2})\b/g)) {
        const code = `10-${parseInt(m[1], 10)}`;
        if (!out.some((f) => f.code === code)) out.push({ code, wake });
      }
      return out;
    };
    // "despatch show me teneight" -> "Dispatch, show me 10-8" for the Heard line.
    const prettifyHeard = (t) => {
      let s = String(t || "").trim().replace(/\s+/g, " ");
      s = s.replace(/\bdespatch\b/gi, "Dispatch").replace(/\bdispach\b/gi, "Dispatch").replace(/\bdis\s+patch\b/gi, "Dispatch").replace(/\bdispatch\b/gi, "Dispatch");
      s = s.replace(/\bten[\s-](?:oh|zero)[\s-](one|two|three|four|five|six|seven|eight|nine)\b/gi, (m, w) => `10-${parseInt(_ONES[String(w).toUpperCase()], 10)}`);
      s = s.replace(/\bone[\s-]zero[\s-](one|two|three|four|five|six|seven|eight|nine)[\s-](one|two|three|four|five|six|seven|eight|nine)\b/gi, (m, a, b) => `10-${parseInt(_ONES[String(a).toUpperCase()] + _ONES[String(b).toUpperCase()], 10)}`);
      s = s.replace(/\bone[\s-]zero[\s-](one|two|three|four|five|six|seven|eight|nine)\b/gi, (m, w) => `10-${parseInt(_ONES[String(w).toUpperCase()], 10)}`);
      s = s.replace(/\bten[\s-]?(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[\s-](one|two|three|four|five|six|seven|eight|nine))?\b/gi, (m, tn, on) => `10-${parseInt(_TENS[String(tn).toUpperCase()] + (on ? _ONES[String(on).toUpperCase()] : "0"), 10)}`);
      s = s.replace(/\bten[\s-]?(zero|one|two|three|four|five|six|seven|eight|nine|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen)\b/gi, (m, w) => `10-${parseInt(_ONES[String(w).toUpperCase()] ?? _TEENS[String(w).toUpperCase()], 10)}`);
      s = s.replace(/\b10[\s-]0[\s-](\d)\b/g, "10-$1");
      s = s.replace(/\b1[\s-]0[\s-](\d)[\s-](\d)\b/g, "10-$1$2");
      s = s.replace(/\b1[\s-]0[\s-](\d)\b/g, "10-$1");
      s = s.replace(/\b10[\s-](\d{1,2})\b/g, (m, n) => `10-${parseInt(n, 10)}`);
      s = s.replace(/\b10(\d{1,2})\b/g, (m, n) => `10-${parseInt(n, 10)}`);
      s = s.replace(/^Dispatch\s+(?=[A-Za-z])/, "Dispatch, ");
      s = s.replace(/^[a-z]/, (c) => c.toUpperCase());
      return s;
    };
    rec.onresult = (ev) => {
      let interim = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        const txt = res[0].transcript;
        if (res.isFinal) {
          netErrors = 0; warnedStuck = false;
          const pretty = prettifyHeard(txt);
          setHeardText(pretty);
          const found = extractTenCodes(txt);
          found.forEach((f) => handleTenCode(f.code, "VC mic"));
          const wakeHeard = /\b(despatch|dispach|dis\s+patch|dispatch)\b/i.test(txt);
          if (!found.length && wakeHeard) radioLogPush(`Heard: "${pretty}" - addressed to Dispatch, but no ten-code matched. Try "Dispatch, show me ten-eight".`);
          else if (!found.length && /\b10\b|\bTEN/i.test(txt)) radioLogPush(`Heard: "${pretty}" (no ten-code matched)`);
        } else interim += txt;
      }
      if (interim.trim()) setHeardText(prettifyHeard(interim.trim()));
    };
    // Restart machinery: Chrome ends continuous sessions on its own
    // (silence timeouts, speech-service hiccups) and start() can throw
    // InvalidStateError if called a hair too early. The old code caught
    // that throw silently with no retry, so recognition died after the
    // first code while the UI still said "listening". Track real running
    // state, retry starts with backoff, and run a watchdog interval that
    // revives the recognizer if it ever stalls in the stopped state.
    let startAttempts = 0; let warnedStuck = false;
    const scheduleRestart = (delay) => {
      if (!listeningRef.current || recRef.current !== rec) return;
      if (recRestartTimerRef.current) clearTimeout(recRestartTimerRef.current);
      recRestartTimerRef.current = setTimeout(() => {
        recRestartTimerRef.current = null;
        if (!listeningRef.current || recRef.current !== rec || recRunningRef.current) return;
        try { rec.start(); }
        catch { startAttempts += 1; scheduleRestart(Math.min(3000, 250 * startAttempts)); }
      }, delay);
    };
    rec.onstart = () => { recRunningRef.current = true; startAttempts = 0; };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") { notify("Microphone permission denied for voice ten-codes."); listeningRef.current = false; setListening(false); if (recWatchdogRef.current) { clearInterval(recWatchdogRef.current); recWatchdogRef.current = null; } }
      else if (e.error === "audio-capture") { notify("No microphone found - connect a mic, then click Listen again."); listeningRef.current = false; setListening(false); if (recWatchdogRef.current) { clearInterval(recWatchdogRef.current); recWatchdogRef.current = null; } }
      else if (e.error === "network" || e.error === "aborted" || e.error === "no-speech") {
        // Transient in continuous mode - onend follows and restarts.
        // Warn once if they pile up with no successful result, but never
        // silently give up while the Listen toggle is on.
        netErrors += 1;
        if (netErrors === 6 && !warnedStuck) { warnedStuck = true; notify("Chrome's speech service is hiccuping (network errors) - still retrying to listen. The ten-code buttons below always work; /vcdispatch in Discord is the other path."); }
        scheduleRestart(Math.min(3000, 300 * netErrors));
      }
    };
    rec.onend = () => {
      recRunningRef.current = false;
      if (listeningRef.current && recRef.current === rec) scheduleRestart(200);
    };
    recRef.current = rec; listeningRef.current = true; setListening(true);
    if (recWatchdogRef.current) clearInterval(recWatchdogRef.current);
    recWatchdogRef.current = setInterval(() => {
      if (listeningRef.current && recRef.current === rec && !recRunningRef.current && !recRestartTimerRef.current) scheduleRestart(200);
    }, 5000);
    try { rec.start(); } catch { scheduleRestart(300); }
    notify("Listening for ten-codes - try 'Dispatch, show me ten-eight' and watch the Heard line under the button.");
  }

  // ── Bodycam (screen-share recording; segments upload to the private channel) ──
  const [bcState, setBcState] = useState(null);
  const [bcQueue, setBcQueue] = useState(null);
  const [bcQueueFilter, setBcQueueFilter] = useState("unreviewed");
  const [bcNoteDrafts, setBcNoteDrafts] = useState({});
  const bcFilterRef = useRef("unreviewed");
  const [flags, setFlags] = useState({ warrants: [], bolos: [] });
  const [checkQ, setCheckQ] = useState("");
  const [checkRes, setCheckRes] = useState(null);
  const [judgeReqs, setJudgeReqs] = useState([]);
  const [timelineCall, setTimelineCall] = useState(null);
  const [reportCall, setReportCall] = useState(null);
  const [civLedger, setCivLedger] = useState(null);
  const [myVehicles, setMyVehicles] = useState([]);
  const [vehForm, setVehForm] = useState({ plate: "", year: "", make: "", model: "", color: "", insured: false });
  const [expungeReason, setExpungeReason] = useState("");
  const [myExpungements, setMyExpungements] = useState([]);
  const [judgeExpungements, setJudgeExpungements] = useState([]);
  const loadCivMoney = () => apiFetch("/api/civ-ledger/mine").then((r) => r.json()).then((d) => setCivLedger(d)).catch(() => {});
  const loadVehicles = () => j("/api/cad/vehicles/mine", { cadToken: session?.token || undefined }).then((d) => { if (d && Array.isArray(d.vehicles)) setMyVehicles(d.vehicles); }).catch(() => {});
  const submitVehicle = async (e) => {
    e.preventDefault();
    if (!vehForm.plate.trim()) return notify("Enter a plate (e.g. ABC-123).");
    const d = await j("/api/cad/vehicles", { method: "POST", body: JSON.stringify(vehForm), cadToken: session?.token || undefined });
    if (d.error) return notify(d.error);
    notify("Vehicle registered.");
    setVehForm({ plate: "", year: "", make: "", model: "", color: "", insured: false });
    loadVehicles();
  };
  const sellVehicle = async (v) => {
    if (!(await confirmAction({ title: `Remove vehicle ${v.plate}?`, message: "This removes it from the registry.", confirmText: "Remove", danger: true }))) return;
    const d = await j(`/api/cad/vehicles/${v._id}/sell`, { method: "POST", cadToken: session?.token || undefined });
    if (d.error) return notify(d.error);
    notify("Vehicle removed from the registry.");
    loadVehicles();
  };
  const toggleInsured = async (v) => {
    const d = await j(`/api/cad/vehicles/${v._id}`, { method: "PATCH", body: JSON.stringify({ insured: !v.insured }), cadToken: session?.token || undefined });
    if (d.error) return notify(d.error);
    if (d.vehicle) setMyVehicles((prev) => prev.map((x) => (x._id === v._id ? d.vehicle : x)));
  };
  const loadExpungements = () => {
    apiFetch("/api/cad/expungements/mine").then((r) => r.json()).then((d) => setMyExpungements(d.requests || [])).catch(() => {});
    j("/api/cad/expungements").then((d) => setJudgeExpungements(d && !d.error ? (d.requests || []) : [])).catch(() => {});
  };
  const [jailList, setJailList] = useState({ serving: [], recent: [] });
  const [jailForm, setJailForm] = useState({ subject: "", charge: "", minutes: "10" });
  const [fineAmt, setFineAmt] = useState("");
  const [fineReason, setFineReason] = useState("");
  const [arrestCharge, setArrestCharge] = useState("");
  const [arrestMins, setArrestMins] = useState("");
  const [arresting, setArresting] = useState(false);
  const [warrantReason, setWarrantReason] = useState("");
  const [boloReason, setBoloReason] = useState("");
  const [bcRecording, setBcRecording] = useState(false);
  const [bcElapsed, setBcElapsed] = useState(0);
  const bcStreamRef = useRef(null);
  const bcRecorderRef = useRef(null);
  const bcPartsRef = useRef([]);
  const bcTimerRef = useRef(null);
  const bcElapsedRef = useRef(0);
  const bcSegRef = useRef(0);
  const bcUploadingRef = useRef(false);
  async function loadBodycam(div) {
    if (!div || div === "civmine") { setBcState(null); return; }
    const d = await j(`/api/cad/bodycam?division=${div}`).catch(() => ({}));
    if (d && !d.error) { setBcState(d); if (d.canView) loadBcQueue(div); }
  }
  async function loadBcQueue(div) {
    if (!div || div === "civmine") return;
    const d = await j(`/api/cad/bodycam/queue?division=${div}&status=${bcFilterRef.current}`).catch(() => ({}));
    if (d && !d.error && d.canView) setBcQueue(d);
  }
  async function reviewBc(rec, status) {
    const note = (bcNoteDrafts[rec._id] || "").trim();
    const d = await j(`/api/cad/bodycam/${rec._id}/review`, { method: "PATCH", body: JSON.stringify({ status, note }) });
    if (d.error) return notify(d.error, "error");
    notify(status === "flagged" ? "Footage flagged for follow-up." : status === "reviewed" ? "Marked reviewed." : "Review reset.");
    loadBcQueue(tabRef.current);
    loadBodycam(tabRef.current);
  }
  useEffect(() => { bcFilterRef.current = bcQueueFilter; if (tabRef.current && tabRef.current !== "civmine") loadBcQueue(tabRef.current); }, [bcQueueFilter]);
  async function uploadBodycamBlob(blob, title) {
    const sess = sessionRef.current;
    if (!sess?.token) { notify("Log your character in to record bodycam."); return false; }
    const recordId = (typeof crypto !== "undefined" && crypto.randomUUID) ? crypto.randomUUID() : `bc-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
    try {
      const buf = await blob.arrayBuffer();
      const CHUNK = 384 * 1024;
      let seq = 0;
      for (let off = 0; off < buf.byteLength; off += CHUNK) {
        const slice = new Uint8Array(buf, off, Math.min(CHUNK, buf.byteLength - off));
        let bin = "";
        for (let i = 0; i < slice.length; i += 32768) bin += String.fromCharCode.apply(null, slice.subarray(i, i + 32768));
        const d = await j("/api/cad/bodycam/chunk", { method: "POST", body: JSON.stringify({ recordId, seq: seq++, dataBase64: btoa(bin) }), cadToken: sess.token });
        if (d.error) { notify(d.error); return false; }
      }
      const d = await j("/api/cad/bodycam/finish", { method: "POST", body: JSON.stringify({ recordId, title }), cadToken: sess.token });
      if (d.error) { notify(d.error); return false; }
      notify("Bodycam saved.");
      loadBodycam(tabRef.current);
      return true;
    } catch (e) { notify(e.message || "Bodycam upload failed."); return false; }
  }
  async function bcFlushSegment() {
    if (!bcPartsRef.current.length || bcUploadingRef.current) return;
    bcUploadingRef.current = true;
    const parts = bcPartsRef.current; bcPartsRef.current = [];
    bcSegRef.current += 1;
    try { await uploadBodycamBlob(new Blob(parts, { type: "video/webm" }), `${sessionRef.current?.character?.callsign || "Unit"} bodycam · part ${bcSegRef.current}`); }
    finally { bcUploadingRef.current = false; }
  }
  async function startBodycam() {
    if (!sessionRef.current?.token) { notify("Log your character in to record bodycam."); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }); }
    catch { notify("Screen share was cancelled or blocked."); return; }
    const mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((m) => { try { return MediaRecorder.isTypeSupported(m); } catch { return false; } });
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 1200000 } : { videoBitsPerSecond: 1200000 });
    bcStreamRef.current = stream; bcRecorderRef.current = rec; bcPartsRef.current = []; bcSegRef.current = 0; bcElapsedRef.current = 0;
    rec.ondataavailable = (e) => { if (e.data?.size) bcPartsRef.current.push(e.data); };
    rec.onstop = () => { bcFlushSegment(); };
    stream.getVideoTracks()[0]?.addEventListener("ended", () => stopBodycam());
    rec.start(1000);
    setBcRecording(true); setBcElapsed(0);
    bcTimerRef.current = setInterval(() => { bcElapsedRef.current += 1; setBcElapsed(bcElapsedRef.current); if (bcElapsedRef.current % 45 === 0) bcFlushSegment(); }, 1000);
    notify("Bodycam recording - segments save automatically every 45 seconds.");
  }
  function stopBodycam() {
    if (bcTimerRef.current) { clearInterval(bcTimerRef.current); bcTimerRef.current = null; }
    try { bcRecorderRef.current?.stop(); } catch {}
    try { bcStreamRef.current?.getTracks().forEach((t) => t.stop()); } catch {}
    setBcRecording(false);
  }

  // ── Live bodycam (WebRTC P2P; signaling relayed through the API) ──
  const [liveOn, setLiveOn] = useState(false);
  const [liveSessions, setLiveSessions] = useState([]);
  const [watchingId, setWatchingId] = useState("");
  const liveRef = useRef({ sessionId: null, stream: null, pcs: {}, since: 0, timer: null, hb: null });
  const watchRef = useRef({ pc: null, peerId: null, sessionId: null, since: 0, timer: null });
  const watchVideoRef = useRef(null);
  async function bcSignal(sessionId, peerId, kind, payload, target) {
    return j(`/api/cad/bodycam/live/${sessionId}/signal`, { method: "POST", body: JSON.stringify({ peerId, kind, payload, target: target || null }) }).catch(() => ({}));
  }
  async function loadLive(div) {
    if (!div || div === "civmine") { setLiveSessions([]); return; }
    const d = await j(`/api/cad/bodycam/live?division=${div}`).catch(() => ({}));
    if (d && !d.error && Array.isArray(d.sessions)) setLiveSessions(d.sessions);
  }
  async function loadFlags(div) {
    if (!div || div === "civmine") { setFlags({ warrants: [], bolos: [] }); return; }
    const d = await j(`/api/cad/flags?division=${div}`).catch(() => ({}));
    if (d && !d.error) setFlags(d);
  }
  function fmtDur(iso) {
    if (!iso) return "-";
    const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  }
  async function runCheck() {
    const div = tabRef.current;
    if (!div || div === "civmine" || !checkQ.trim()) return;
    const d = await j(`/api/cad/check?division=${div}&q=${encodeURIComponent(checkQ.trim())}`);
    if (d.error) return notify(d.error);
    // Pull any call notes/timeline entries for this subject so dispatch
    // can see what officers logged on the MDT.
    try {
      const cd = await j(`/api/cad/calls?subjectName=${encodeURIComponent(checkQ.trim())}`);
      const notes = (cd.calls || []).flatMap((c) => (c.timeline || []).filter((t) => t.text).map((t) => ({ callId: c._id, type: c.type, at: t.at, by: t.by, text: t.text })));
      d.callNotes = notes;
    } catch { d.callNotes = []; }
    setCheckRes(d);
  }
  async function issueBolo() {
    if (tabRef.current !== "le") return notify("BOLOs are issued from the Law Enforcement board.");
    if (!checkQ.trim()) return notify("Search a name first - the BOLO uses it as the subject.");
    if (!boloReason.trim()) return notify("Give a reason for the BOLO (e.g. Wanted for questioning).");
    const d = await j("/api/cad/bolos", { method: "POST", body: JSON.stringify({ subjectName: checkQ.trim(), reason: boloReason.trim() }), cadToken: sessionRef.current?.token });
    if (d.error) return notify(d.error);
    notify(`BOLO active for ${checkQ.trim()} - it flags on LEO boards and MDT record checks until cleared.`);
    setBoloReason(""); loadFlags(tabRef.current); runCheck();
  }
  async function clearBolo(id) {
    const d = await j(`/api/cad/bolos/${id}`, { method: "PATCH", body: JSON.stringify({ status: "cleared" }), cadToken: sessionRef.current?.token });
    if (d.error) return notify(d.error);
    notify("BOLO cleared."); loadFlags(tabRef.current); runCheck();
  }
  async function issueWarrant() {
    const div = tabRef.current;
    if (!div || div === "civmine") return;
    if (!checkQ.trim()) return notify("Search a name first - the warrant uses it as the subject.");
    const d = await j("/api/cad/warrants", { method: "POST", body: JSON.stringify({ division: div, subjectName: checkQ.trim(), reason: warrantReason.trim() }) });
    if (d.error) return notify(d.error);
    notify(d.warrant?.status === "requested" ? `Warrant requested for ${checkQ.trim()} - a judge must sign it (Civilian CAD) before it flags.` : `Warrant active for ${checkQ.trim()}.`);
    setWarrantReason(""); loadFlags(div); runCheck();
  }
  async function clearWarrant(id) {
    const d = await j(`/api/cad/warrants/${id}`, { method: "DELETE" });
    if (d.error) return notify(d.error);
    notify("Warrant cleared."); loadFlags(tabRef.current); runCheck();
  }
  async function payFine(id) {
    const d = await apiFetch(`/api/civ-ledger/${id}/pay`, { method: "PATCH", body: JSON.stringify({}) }).then((r) => r.json()).catch((e) => ({ error: e.message }));
    if (d.error) return notify(d.error, "error");
    notify("Fine paid from your balance.");
    loadCivMoney();
  }
  async function submitExpungement() {
    if (expungeReason.trim().length < 5) return notify("Write a short paragraph explaining why your record should be expunged.", "error");
    const d = await j("/api/cad/expungements", { method: "POST", body: JSON.stringify({ reason: expungeReason.trim() }), cadToken: sessionRef.current?.token }).catch((e) => ({ error: e.message }));
    if (d.error) return notify(d.error, "error");
    notify("Expungement request sent to the Judge.");
    setExpungeReason("");
    loadExpungements();
  }
  async function decideExpungement(r, status) {
    let reason = null;
    if (status === "denied") { reason = await promptAction({ title: "Deny expungement?", message: `${r.characterName} gets this reason by DM.`, placeholder: "Reason for denying...", confirmText: "Deny", danger: true, required: true }); if (!reason) return; }
    const d = await j(`/api/cad/expungements/${r._id}`, { method: "PATCH", body: JSON.stringify({ status, reason: reason || "" }) }).catch((e) => ({ error: e.message }));
    if (d.error) return notify(d.error, "error");
    notify(status === "approved" ? "Expungement approved - warrants/jail records removed." : "Expungement denied.");
    loadExpungements();
  }
  async function loadJudgeRequests() {
    const d = await j("/api/cad/warrants/pending?division=le").catch(() => ({}));
    setJudgeReqs(d && !d.error && Array.isArray(d.warrants) ? d.warrants : []);
  }
  async function signWarrant(w, decision) {
    let reason = "";
    if (decision === "deny") {
      reason = await promptAction({ title: `Deny warrant - ${w.subjectName}?`, message: "The requesting officer gets this reason by DM.", placeholder: "Reason for denying...", confirmText: "Deny warrant", danger: true, required: true });
      if (!reason) return;
    } else {
      const ok = await confirmAction({ title: `Sign warrant - ${w.subjectName}?`, message: "It becomes active immediately: flagged on calls and record checks.", confirmText: "Sign warrant" });
      if (!ok) return;
    }
    const d = await j(`/api/cad/warrants/${w._id}/sign`, { method: "PATCH", body: JSON.stringify({ decision, reason }) });
    if (d.error) return notify(d.error);
    notify(decision === "deny" ? "Warrant denied - officer DM'd." : "Warrant signed and active.");
    loadJudgeRequests();
  }
  async function loadJail() {
    const d = await j("/api/cad/jail").catch(() => ({}));
    if (d && !d.error) setJailList({ serving: d.serving || [], recent: d.recent || [] });
  }
  function remainLabel(iso) {
    const ms = new Date(iso).getTime() - Date.now();
    if (!(ms > 0)) return "due for release";
    const m = Math.floor(ms / 60000);
    return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m left` : `${m}m left`;
  }
  async function arrestToJail() {
    if (!jailForm.subject.trim()) return notify("Enter the subject's name.");
    const mins = Math.max(1, Math.min(12, Number(jailForm.minutes || 10))); // hard cap: max 12 minutes served
    const d = await j("/api/cad/jail", { method: "POST", body: JSON.stringify({ subjectName: jailForm.subject.trim(), charge: jailForm.charge.trim(), durationMin: mins }) });
    if (d.error) return notify(d.error);
    notify(`${jailForm.subject.trim()} jailed for ${d.sentence?.durationMin || mins} minute(s)${d.jailQueued ? ` - in-game :jail x${d.jailQueued} (${d.jailTarget}) queued` : d.jailSkippedSelf ? " - in-game jail skipped (that's you)" : " - in-game jail NOT queued (no Roblox username on file)"}.`);
    setJailForm({ subject: "", charge: "", minutes: "10" });
    loadJail();
  }
  async function releaseSentence(s) {
    const ok = await confirmAction({ title: `Release ${s.subjectName}?`, message: "Early release is logged against their sentence.", confirmText: "Release" });
    if (!ok) return;
    const d = await j(`/api/cad/jail/${s._id}/release`, { method: "PATCH", body: JSON.stringify({ reason: "Released early by officer" }) });
    if (d.error) return notify(d.error);
    notify(`${s.subjectName} released.`);
    loadJail();
  }
  async function issueFine() {
    const amount = Number(fineAmt);
    if (!(amount >= 1)) return notify("Enter a fine amount.");
    const checkedChar = checkRes?.characters?.[0] || null;
    const subject = checkedChar?.robloxUsername || checkedChar?.name || checkQ.trim();
    if (!subject) return notify("Run a record check first - the fine uses that name.");
    const targetDiscordId = checkedChar?.discordId || null;
    const d = await j("/api/civ-ledger", { method: "POST", body: JSON.stringify({ kind: "fine", robloxName: subject, amount, reason: fineReason.trim(), targetDiscordId }) });
    if (d.error) return notify(d.error);
    notify(`Fine of $${amount.toLocaleString()} issued to ${subject}${targetDiscordId ? " - player DM'd" : ""}.`);
    setFineAmt(""); setFineReason("");
  }
  async function logArrest() {
    const charge = arrestCharge.trim();
    if (!charge) return notify("Enter the charge for this arrest.");
    const checkedChar = checkRes?.characters?.[0] || null;
    const subjectName = checkedChar?.name || checkQ.trim();
    if (!subjectName) return notify("Run a record check first - the arrest uses that subject.");
    const minutes = Math.min(10080, Math.max(0, Number(arrestMins) || 0));
    setArresting(true);
    try {
      const d = await j("/api/cad/arrest", { method: "POST", body: JSON.stringify({ subjectName, charge, minutes, targetDiscordId: checkedChar?.discordId || null }) });
      if (d.error) return notify(d.error);
      notify(`Arrest logged - ${subjectName}: ${charge}${minutes > 0 ? ` (${d.sentence?.durationMin || minutes}m jail)` : ""}${d.jailQueued ? ` · in-game :jail x${d.jailQueued} (${d.jailTarget}) queued` : ""}${d.jailSkippedSelf ? " · in-game jail skipped (that's you)" : ""}${minutes > 0 && !d.jailQueued && !d.jailSkippedSelf ? " · in-game jail NOT queued (no Roblox username on file)" : ""}${d.warrantsCleared ? ` · ${d.warrantsCleared} warrant(s) cleared` : ""}${d.bountiesPaid ? ` · bounty paid $${Number(d.bountyAmount || 0).toLocaleString()}` : ""}.`);
      setArrestCharge(""); setArrestMins("");
      runCheck();
    } finally { setArresting(false); }
  }
  function callFlag(call) {
    if (!call?.subjectName) return null;
    const n = call.subjectName.trim().toLowerCase();
    const w = (flags.warrants || []).find((x) => (x.subjectName || "").toLowerCase() === n);
    if (w) return { kind: "WARRANT", reason: w.reason };
    const b = (flags.bolos || []).find((x) => (x.name || "").toLowerCase() === n);
    if (b) return { kind: "BOLO", reason: b.reason };
    return null;
  }
  async function startLive() {
    const sess = sessionRef.current;
    if (!sess?.token) return notify("Log your character in to broadcast bodycam.");
    let stream;
    try { stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }); }
    catch { return notify("Screen share was cancelled or blocked."); }
    const d = await j("/api/cad/bodycam/live/start", { method: "POST", body: "{}", cadToken: sess.token });
    if (d.error) { stream.getTracks().forEach((t) => t.stop()); return notify(d.error); }
    const L = liveRef.current;
    L.sessionId = d.sessionId; L.stream = stream; L.pcs = {}; L.iceq = {}; L.since = (d.serverNow || Date.now()) - 1000;
    stream.getVideoTracks()[0]?.addEventListener("ended", () => stopLive());
    setLiveOn(true);
    notify("You are LIVE - anyone with bodycam access for this division can watch.");
    L.hb = setInterval(() => { j(`/api/cad/bodycam/live/${L.sessionId}/heartbeat`, { method: "POST", body: "{}", cadToken: sessionRef.current?.token }).catch(() => {}); }, 10000);
    L.timer = setInterval(async () => {
      const sd = await j(`/api/cad/bodycam/live/${L.sessionId}/signals?peerId=recorder&since=${L.since}`).catch(() => ({}));
      if (!sd || sd.error) return;
      L.since = (sd.serverNow || Date.now()) - 1000;
      for (const sig of (sd.signals || [])) {
        if (sig.from === "recorder") continue;
        if (sig.kind === "ice" && sig.payload) { const rpc = L.pcs[sig.from]; if (rpc && rpc.remoteDescription) { try { await rpc.addIceCandidate(sig.payload); } catch {} } else { ((L.iceq ||= {})[sig.from] ||= []).push(sig.payload); } continue; }
        if (sig.kind !== "offer" || L.pcs[sig.from]) continue;
        const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
        L.pcs[sig.from] = pc;
        L.stream.getTracks().forEach((t) => pc.addTrack(t, L.stream));
        pc.onicecandidate = (e) => { if (e.candidate) bcSignal(L.sessionId, "recorder", "ice", e.candidate, sig.from); };
        try {
          await pc.setRemoteDescription(sig.payload);
          const ans = await pc.createAnswer();
          await pc.setLocalDescription(ans);
          for (const c of (L.iceq?.[sig.from] || [])) { try { await pc.addIceCandidate(c); } catch {} }
          if (L.iceq) L.iceq[sig.from] = [];
          await bcSignal(L.sessionId, "recorder", "answer", pc.localDescription, sig.from);
        } catch {}
      }
    }, 2000);
  }
  function stopLive() {
    const L = liveRef.current;
    if (L.timer) clearInterval(L.timer);
    if (L.hb) clearInterval(L.hb);
    Object.values(L.pcs || {}).forEach((pc) => { try { pc.close(); } catch {} });
    try { L.stream?.getTracks().forEach((t) => t.stop()); } catch {}
    if (L.sessionId) j(`/api/cad/bodycam/live/${L.sessionId}/stop`, { method: "POST", body: "{}", cadToken: sessionRef.current?.token }).catch(() => {});
    liveRef.current = { sessionId: null, stream: null, pcs: {}, since: 0, timer: null, hb: null };
    setLiveOn(false);
  }
  async function watchLive(s) {
    stopWatch();
    const d = await j(`/api/cad/bodycam/live/${s._id}/join`, { method: "POST", body: "{}" });
    if (d.error) return notify(d.error);
    const W = watchRef.current;
    W.sessionId = s._id; W.peerId = d.peerId; W.since = (d.serverNow || Date.now()) - 1000; W.iceq = [];
    const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
    W.pc = pc;
    pc.ontrack = (e) => { if (watchVideoRef.current) { watchVideoRef.current.srcObject = e.streams[0]; watchVideoRef.current.play().catch(() => {}); } };
    pc.onicecandidate = (e) => { if (e.candidate) bcSignal(s._id, W.peerId, "ice", e.candidate, "recorder"); };
    setWatchingId(s._id);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await bcSignal(s._id, W.peerId, "offer", pc.localDescription, "recorder");
    W.timer = setInterval(async () => {
      const sd = await j(`/api/cad/bodycam/live/${s._id}/signals?peerId=${encodeURIComponent(W.peerId)}&since=${W.since}`).catch(() => ({}));
      if (!sd || sd.error) return;
      W.since = (sd.serverNow || Date.now()) - 1000;
      if (sd.status === "ended") { notify("Broadcast ended."); stopWatch(); return; }
      for (const sig of (sd.signals || [])) {
        if (sig.from === W.peerId) continue;
        try {
          if (sig.kind === "answer") { await pc.setRemoteDescription(sig.payload); for (const c of (W.iceq || [])) { try { await pc.addIceCandidate(c); } catch {} } W.iceq = []; }
          else if (sig.kind === "ice" && sig.payload) { if (pc.remoteDescription) await pc.addIceCandidate(sig.payload); else (W.iceq ||= []).push(sig.payload); }
        } catch {}
      }
    }, 2000);
  }
  function stopWatch() {
    const W = watchRef.current;
    if (W.timer) clearInterval(W.timer);
    try { W.pc?.close(); } catch {}
    watchRef.current = { pc: null, peerId: null, sessionId: null, since: 0, timer: null };
    setWatchingId("");
  }

  const tabRef = useRef(tab);
  tabRef.current = tab;
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const callsRef = useRef([]);
  callsRef.current = calls;
  const listeningRef = useRef(false);

  // Voice dispatch: read new calls out loud (browser TTS, no key needed)
  const [voiceOn, setVoiceOn] = useState(false);
  const voiceRef = useRef(false);
  const seenCallIdsRef = useRef(null);
  const myAssignedRef = useRef(new Set());
  useEffect(() => {
    try { const v = localStorage.getItem("aksrp-cad-voice") === "1"; setVoiceOn(v); voiceRef.current = v; } catch {}
  }, []);
  function toggleVoice() {
    const next = !voiceOn;
    setVoiceOn(next);
    voiceRef.current = next;
    try { localStorage.setItem("aksrp-cad-voice", next ? "1" : "0"); } catch {}
    try { window.speechSynthesis?.cancel(); } catch {}
    if (next) speakText("Voice dispatch on. New calls will be read out loud.");
    else notify("Voice dispatch muted.");
  }
  function announceCalls(list) {
    if (!Array.isArray(list)) return;
    const myId = sessionRef.current?.character?._id;
    if (!seenCallIdsRef.current) {
      seenCallIdsRef.current = new Set(list.map((c) => c._id));
      if (myId) list.forEach((c) => { if (c.assignedCharacterId === myId) myAssignedRef.current.add(c._id); });
      return; // first load: mark existing calls seen, don't read the backlog
    }
    const fresh = list.filter((c) => !seenCallIdsRef.current.has(c._id));
    fresh.forEach((c) => seenCallIdsRef.current.add(c._id));
    if (voiceRef.current && fresh.length && fresh.length <= 3) {
      [...fresh].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)).forEach(speakCall);
    }
    if (myId) {
      list.forEach((c) => {
        if (c.assignedCharacterId === myId && !myAssignedRef.current.has(c._id)) {
          myAssignedRef.current.add(c._id);
          if (voiceRef.current) speakText(`You have been assigned. ${c.type}${c.location && c.location !== "Not provided" ? ` at ${c.location}` : ""}.`);
        }
      });
    }
  }

  const loadAccess = useCallback(async () => {
    const d = await j("/api/cad/access").catch(() => ({}));
    if (d && !d.error) setAccess(d);
    return d;
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const tok = localStorage.getItem("aksrp-cad-token");
        const chRaw = localStorage.getItem("aksrp-cad-character");
        if (tok && chRaw) {
          try { setSession({ token: tok, character: JSON.parse(chRaw) }); } catch {}
        }
        const [acc, cd] = await Promise.all([j("/api/cad/access"), j("/api/cad/codes")]);
        if (!acc || acc?.error) throw new Error(acc?.error || "CAD access response was empty.");
        if (cd?.error) throw new Error(cd.error);
        if (acc && !acc.error) setAccess(acc);
        if (cd && !cd.error) setCodes(cd);
      } catch (error) {
        setLoadError(error?.message || "The CAD API could not be reached. Please retry when the API is online.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const chars = access?.characters || [];
  const boardDivs = useMemo(() => {
    if (!access) return [];
    const out = new Set();
    if (access.isMgmt) ["le", "fd", "dot"].forEach((d) => out.add(d));
    (access.headOf || []).forEach((d) => { if (d !== "civ") out.add(d); });
    (access.dispatchOf || []).forEach((d) => { if (d !== "civ") out.add(d); });
    chars.forEach((c) => { if (c.division !== "civ") out.add(c.division); });
    return DIVS.filter((d) => out.has(d));
  }, [access, chars]);
  const hasCiv = chars.some((c) => c.division === "civ");
  const fireEmsDenied = (isFireEms && !!access && !access.isMgmt && !boardDivs.includes("fd")) || (isDot && !!access && !access.isMgmt && !boardDivs.includes("dot"));

  // Default tab: last board used (server-side CAD preference) first
  useEffect(() => {
    if (isFireEms || isDot) {
      const requiredDivision = isFireEms ? "fd" : "dot";
      if (!fireEmsDenied && tab !== requiredDivision) setTab(requiredDivision);
      return;
    }
    if (isDispatch && boardDivs.length) {
      const dispatchBoard = boardDivs.includes("le") ? "le" : boardDivs[0];
      if (tab !== dispatchBoard) setTab(dispatchBoard);
      return;
    }
    if (tab) return;
    if (access?.lastBoard && boardDivs.includes(access.lastBoard)) setTab(access.lastBoard);
    else if (boardDivs.length) setTab(boardDivs[0]);
    else if (hasCiv) setTab("civmine");
  }, [tab, boardDivs, hasCiv, access?.lastBoard, isDispatch, isFireEms, isDot, fireEmsDenied]);

  // Remember the board so CAD reopens on it next visit.
  useEffect(() => {
    if (tab && DIVS.includes(tab)) {
      j("/api/cad/me/preferences", { method: "PATCH", body: JSON.stringify({ lastBoard: tab }) }).catch(() => {});
    }
  }, [tab]);

  // Preselect the character signed into last time (PIN still required).
  useEffect(() => {
    if (!loginCharId && access?.lastCharacterId && chars.some((c) => String(c._id) === String(access.lastCharacterId))) {
      setLoginCharId(String(access.lastCharacterId));
    }
  }, [access, chars, loginCharId]);

  const loadPanics = useCallback(async () => {
    try {
      const d = await j("/api/cad/panics").catch(() => ({}));
      if (Array.isArray(d.panics)) {
        const fresh = d.panics.filter((p) => !seenPanicIdsRef.current.has(p._id));
        if (fresh.length) {
          fresh.forEach((p) => seenPanicIdsRef.current.add(p._id));
          if (voiceRef.current) speakText(`Panic button activated by ${fresh[0].callsign}, ${DIV_LABELS[fresh[0].division] || fresh[0].division}.`);
          if (panicSoundRef.current) {
            try {
              const Ctx = window.AudioContext || window.webkitAudioContext;
              if (Ctx) { const ctx = new Ctx(); [0, 0.25].forEach((off) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "square"; o.frequency.value = 880; g.gain.value = 0.1; o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + off); o.stop(ctx.currentTime + off + 0.16); }); }
            } catch {}
            try { if ("Notification" in window && Notification.permission === "granted") new Notification(`PANIC - ${fresh[0].callsign} · ${fresh[0].name}`, { body: `${DIV_LABELS[fresh[0].division] || fresh[0].division}${fresh[0].location ? ` · ${fresh[0].location}` : ""}` }); } catch {}
          }
        }
        setPanics(d.panics);
      }
      if (Array.isArray(d.canAckDivisions)) setCanPanicAck(d.canAckDivisions);
    } catch {}
  }, []);

  async function sendPanic() {
    if (serverUp === false) return notify("ER:LC server is offline - CAD is paused until it is back.", "error");
    const ok = await confirmAction({ title: "Send panic button?", message: "This alerts dispatchers in the CAD with your callsign and location. Use only in a real emergency (your character is hurt / in danger).", confirmText: "Send panic", danger: true });
    if (!ok) return;
    const me = livePlayers.find((p) => (p.username || "").toLowerCase() === (session?.character?.robloxUsername || "").toLowerCase());
    const d = await j("/api/cad/panic", { method: "POST", body: JSON.stringify({ location: session?.character?.location || "", x: me?.x, z: me?.z }), cadToken: sessionRef.current?.token }).catch((e) => ({ error: e.message }));
    if (d.error) notify(d.error, "error");
    else { notify("Panic sent - help is coming. Stay safe."); loadPanics(); }
  }

  async function ackPanic(p) {
    await j(`/api/cad/panics/${p._id}/ack`, { method: "PATCH", body: "{}" }).catch(() => ({}));
    loadPanics();
  }

  const loadBoard = useCallback(async (t) => {
    if (!t) return;
    try {
      if (t === "civmine") {
        const d = await j("/api/cad/calls?mine=1").catch(() => ({}));
        if (Array.isArray(d.calls)) { announceCalls(d.calls); setCalls(d.calls); }
        setUnits([]);
      } else {
        const [cd, ud] = await Promise.all([
          j(`/api/cad/calls?division=${t}&includeClosed=1`).catch(() => ({})),
          j(`/api/cad/units?division=${t}`).catch(() => ({})),
        ]);
        if (Array.isArray(cd.calls)) { announceCalls(cd.calls); setCalls(cd.calls); }
        if (typeof cd.serverUp === "boolean") setServerUp(cd.serverUp);
        if (Array.isArray(ud.units)) setUnits(ud.units);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!tab) return;
    loadBoard(tab);
    loadBodycam(tab);
    loadFlags(tab);
    loadLive(tab);
    loadPanics();
    if (tab === "civmine") { loadJudgeRequests(); loadCivMoney(); loadExpungements(); loadVehicles(); }
    if (tab === "le") loadJail();
    const iv = setInterval(() => { loadBoard(tabRef.current); loadBodycam(tabRef.current); loadLive(tabRef.current); loadPanics(); loadFlags(tabRef.current); if (tabRef.current === "le") loadJail(); if (tabRef.current === "civmine") { loadJudgeRequests(); loadCivMoney(); loadExpungements(); loadVehicles(); } }, rtLiveRef.current ? 60000 : 15000);
    return () => clearInterval(iv);
  }, [tab, loadBoard]);
  // Realtime: the API pings this topic the moment a call on this
  // board changes (any source - dashboard, MDT, AI dispatch), so
  // the board/pipe/panics refetch instantly; the 15s poll above
  // relaxes to a 60s backstop while the socket is live.
  const rtLive = useRealtime(tab ? [`cad:${tab === "civmine" ? "civ" : tab}`] : [], useCallback(() => { loadBoard(tabRef.current); loadPanics(); loadFlags(tabRef.current); if (tabRef.current === "le") loadJail(); }, [loadBoard, loadPanics]));
  const rtLiveRef = useRef(false);
  useEffect(() => { rtLiveRef.current = rtLive; }, [rtLive]);

  useEffect(() => () => { try { stopBodycam(); } catch {} }, []);

  const visibleCalls = useMemo(() => {
    const list = showClosed ? calls : calls.filter((c) => c.status !== "closed");
    return [...list].sort((a, b) => {
      const ac = a.status === "closed" ? 1 : 0;
      const bc = b.status === "closed" ? 1 : 0;
      if (ac !== bc) return ac - bc;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }, [calls, showClosed]);

  const statusKeys = codes?.statuses ? Object.keys(codes.statuses) : ["pending", "dispatched", "enroute", "onscene", "closed"];
  const statusLabel = (s) => codes?.statuses?.[s] || s;
  const activeCalls = calls.filter((c) => c.status !== "closed");
  const availableUnits = units.filter((u) => !!u.available);
  const unassignedCalls = activeCalls.filter((c) => !c.assignedCharacterId);

  async function loginCharacter() {
    if (!loginCharId) return notify("Pick a character to log in with.");
    if (!/^\d{4,8}$/.test(loginPin)) return notify("Enter your 4-8 digit PIN.");
    setLoggingIn(true);
    try {
      const d = await j("/api/cad/character/login", { method: "POST", body: JSON.stringify({ characterId: loginCharId, pin: loginPin }) });
      if (d.error) return notify(d.error);
      const sess = { token: d.token, character: d.character };
      localStorage.setItem("aksrp-cad-token", d.token);
      localStorage.setItem("aksrp-cad-character", JSON.stringify(d.character));
      setSession(sess);
      j("/api/cad/me/preferences", { method: "PATCH", body: JSON.stringify({ lastCharacterId: String(d.character._id || loginCharId), lastBoard: d.character.division !== "civ" ? d.character.division : undefined }) }).catch(() => {});
      setLoginPin("");
      notify(`Logged in as ${d.character.callsign} · ${d.character.name}`);
      loadAccess();
    } catch (e) {
      notify(e.message || "Login failed.");
    } finally {
      setLoggingIn(false);
    }
  }

  function logoutCharacter() {
    localStorage.removeItem("aksrp-cad-token");
    localStorage.removeItem("aksrp-cad-character");
    setSession(null);
    notify("Logged out of CAD character.");
  }

  async function toggleAvailability() {
    if (!session) return;
    const next = !session.character.available;
    try {
      const d = await j("/api/cad/availability", { method: "POST", body: JSON.stringify({ available: next }), cadToken: session.token });
      if (d.error) return notify(d.error);
      const sess = { ...session, character: d.character };
      localStorage.setItem("aksrp-cad-character", JSON.stringify(d.character));
      setSession(sess);
      notify(next ? "You are now available for calls (AI Dispatch may auto-assign you)." : "You are now off duty / unavailable.");
      loadBoard(tabRef.current);
      loadAccess();
    } catch (e) { notify(e.message || "Could not update availability."); }
  }

  async function createCharacter() {
    if (!newChar.name.trim()) return notify("Character name is required.");
    if (!newChar.callsign.trim()) return notify("Callsign / unit number is required.");
    if (!/^\d{4,8}$/.test(newChar.pin)) return notify("PIN must be 4-8 digits.");
    if (newChar.pin !== newChar.pin2) return notify("PINs do not match.");
    setCreating(true);
    try {
      const d = await j("/api/cad/characters", { method: "POST", body: JSON.stringify({ division: newChar.division, name: newChar.name.trim(), callsign: newChar.callsign.trim(), pin: newChar.pin, robloxUsername: (newChar.robloxUsername || "").trim() || undefined }) });
      if (d.error) return notify(d.error);
      notify("Character created. Log in with it below.");
      setNewChar({ division: newChar.division, name: "", callsign: "", pin: "", pin2: "", robloxUsername: "" });
      loadAccess();
    } catch (e) { notify(e.message || "Could not create character."); }
    finally { setCreating(false); }
  }

  async function deleteCharacter(c) {
    const ok = await confirmAction({
      title: "Delete character?",
      message: `${c.callsign} · ${c.name} (${DIV_LABELS[c.division]}) will be permanently removed from CAD. This cannot be undone.`,
      confirmText: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      const d = await j(`/api/cad/characters/${c._id}`, { method: "DELETE" });
      if (d.error) return notify(d.error);
      if (session?.character?._id === c._id) logoutCharacter();
      notify("Character deleted.");
      loadAccess();
    } catch (e) { notify(e.message || "Could not delete character."); }
  }

  const [bounties, setBounties] = useState([]);
  const [bountyForm, setBountyForm] = useState({ targetName: "", amount: "" });
  const [postingBounty, setPostingBounty] = useState(false);
  const loadBounties = useCallback(async () => {
    if (!sessionRef.current?.token) return;
    const d = await j("/api/cad/bounties", { cadToken: sessionRef.current.token }).catch(() => ({}));
    if (Array.isArray(d.bounties)) setBounties(d.bounties);
  }, []);
  useEffect(() => { if (session) loadBounties(); }, [session, loadBounties]);
  async function postBounty(e) {
    e.preventDefault();
    if (!session?.token) return notify("Log your CAD character in first.");
    setPostingBounty(true);
    try {
      const d = await j("/api/cad/bounties", { method: "POST", body: JSON.stringify({ targetName: bountyForm.targetName.trim(), amount: Number(bountyForm.amount) }), cadToken: session.token });
      if (d.error) return notify(d.error, "error");
      notify(`Bounty posted - $${Number(bountyForm.amount).toLocaleString()} escrowed on ${bountyForm.targetName.trim()}.`);
      setBountyForm({ targetName: "", amount: "" });
      loadBounties();
    } catch { notify("Could not post the bounty.", "error"); }
    finally { setPostingBounty(false); }
  }
  async function cancelBounty(b) {
    const d = await j(`/api/cad/bounties/${b._id}/cancel`, { method: "POST", body: "{}" }).catch(() => ({}));
    if (d.error) notify(d.error, "error");
    else { notify("Bounty cancelled - escrow refunded."); loadBounties(); }
  }

  async function createCall() {
    if (serverUp === false) return notify("ER:LC server is offline - CAD is paused until it is back.", "error");
    if (!session) return notify("Log your CAD character in first.");
    if (!newCall.callType) return notify("Pick a call type.");
    setCreatingCall(true);
    try {
      const body = { callType: newCall.callType, location: newCall.location.trim(), description: newCall.description.trim(), subjectName: newCall.subjectName.trim() || undefined };
      if (newCall.priority) body.priority = Number(newCall.priority);
      const d = await j("/api/cad/calls", { method: "POST", body: JSON.stringify(body), cadToken: session.token });
      if (d.error) return notify(d.error);
      notify(d.aiAssigned ? `Call created - AI Dispatch auto-assigned ${d.aiAssigned}.` : "Call created.");
      setNewCall({ callType: "", location: "", description: "", priority: "" });
      loadBoard(tabRef.current);
    } catch (e) { notify(e.message || "Could not create call."); }
    finally { setCreatingCall(false); }
  }
  async function createDispatchCall() {
    if (!tab || tab === "civmine") return;
    if (!newCall.callType) return notify("Select a call type.", "error");
    setCreatingCall(true);
    try {
      const body = { division: tab, callType: newCall.callType, location: newCall.location.trim(), description: newCall.description.trim(), autoAssign: false };
      if (newCall.priority) body.priority = Number(newCall.priority);
      const d = await j("/api/cad/dispatch/calls", { method: "POST", body: JSON.stringify(body) });
      if (d.error) return notify(d.error, "error");
      notify(`Dispatch call created${d.aiAssigned ? ` and assigned to ${d.aiAssigned}` : ""}.`);
      setNewCall({ callType: "", location: "", description: "", priority: "", subjectName: "" });
      await loadBoard(tab);
    } catch (e) { notify(e.message || "Could not create dispatch call.", "error"); }
    finally { setCreatingCall(false); }
  }

  async function patchCall(call, patch, successMsg) {
    setBusyCall(call._id);
    try {
      const d = await j(`/api/cad/calls/${call._id}`, { method: "PATCH", body: JSON.stringify(patch), cadToken: session?.token || undefined });
      if (d.error) return notify(d.error);
      if (d.call) setCalls((prev) => prev.map((c) => (c._id === d.call._id ? d.call : c)));
      if (successMsg) notify(successMsg);
      loadBoard(tabRef.current);
    } catch (e) { notify(e.message || "Action failed."); }
    finally { setBusyCall(""); }
  }

  async function assignNearest(call) {
    setBusyCall(call._id);
    try {
      const d = await j(`/api/cad/calls/${call._id}/assign-nearest`, { method: "POST", cadToken: session?.token || undefined });
      if (d.error) return notify(d.error);
      if (d.call) setCalls((prev) => prev.map((c) => (c._id === d.call._id ? d.call : c)));
      notify(`AI-assigned ${d.assigned || "unit"}.`);
      loadBoard(tabRef.current);
    } catch (e) { notify(e.message || "AI assign failed."); }
    finally { setBusyCall(""); }
  }

  const createDivOptions = DIVS.filter((d) => access?.divisionAccess?.[d]);
  const sessionDiv = session?.character?.division;
  const callTypeOptions = useMemo(() => {
    const all = codes?.callTypes || [];
    if (!session) return [];
    if (sessionDiv === "civ") return all;
    return all.filter((t) => t.division === sessionDiv || t.type === "Other");
  }, [codes, session, sessionDiv]);

  const tabCodes = useMemo(() => {
    const all = codes?.codes || [];
    if (!tab || tab === "civmine") return [];
    return all.filter((c) => (c.divs || []).includes(tab));
  }, [codes, tab]);

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center text-zinc-400">
        <Siren className="w-6 h-6 animate-pulse mr-2" /> Loading CAD...
      </div>
    );
  }

  if (isDispatch && !session) {
    return (
      <div className="relative w-full max-w-3xl mx-auto rounded-2xl border border-white/15 bg-black/60 px-5 py-6 shadow-[0_28px_90px_-40px_rgba(0,0,0,0.9)] sm:my-5">
        <h1 className="font-mono text-xl font-extrabold uppercase tracking-[0.12em] text-white">Dispatch Center</h1>
        <p className="mt-1 text-xs text-zinc-400 font-mono uppercase tracking-[0.12em]">Log in with your CAD character to access dispatch.</p>
        <div className="mt-5 rounded-xl border border-white/10 bg-black/40 p-4">
          <h2 className="text-white font-bold flex items-center gap-2"><User className="w-4 h-4 text-rose-400" /> My CAD Characters</h2>
          {chars.filter((c) => !c.isMirror).length === 0 ? (
            <p className="text-sm text-zinc-400 mt-2">No characters yet. Create one on the CAD Overview page.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {chars.filter((c) => !c.isMirror).map((c) => (
                <li key={c._id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-white font-medium truncate">{c.callsign} · {c.name}</div>
                    <div className="text-[11px] text-zinc-500">{DIV_LABELS[c.division]}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <form className="mt-4 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); loginCharacter(); }}>
            <Select value={loginCharId} onChange={(v) => setLoginCharId(v)} className="flex-1 min-w-[160px] rounded-lg bg-black/40 border border-white/15 px-3 py-2 text-sm text-zinc-100">
              <option value="">Select character...</option>
              {chars.filter((c) => !c.isMirror).map((c) => <option key={c._id} value={c._id}>{c.callsign} · {c.name} ({DIV_LABELS[c.division]})</option>)}
            </Select>
            <input value={loginPin} onChange={(e) => setLoginPin(e.target.value.replace(/[^\d]/g, "").slice(0, 8))} inputMode="numeric" type="password" placeholder="PIN" className="w-28 rounded-lg bg-black/40 border border-white/15 px-3 py-2 text-sm text-zinc-100" />
            <button disabled={loggingIn} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50">
              <LogIn className="w-4 h-4" /> {loggingIn ? "Logging in..." : "Log in"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="relative max-w-[1480px] mx-auto overflow-hidden rounded-none border-0 bg-[#090b0f] px-3 py-4 shadow-[0_28px_90px_-40px_rgba(0,0,0,0.9)] sm:my-5 sm:rounded-2xl sm:border sm:border-zinc-800 sm:px-5 sm:py-5">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-rose-500/[0.055] via-transparent to-transparent" />
      <div className="relative space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
            <Siren className="w-5 h-5 text-rose-400" />
          </span>
          <div>
            <h1 className="font-mono text-lg font-extrabold uppercase tracking-[0.12em] text-white leading-tight sm:text-xl">{isOverview ? "CAD Overview" : isFireEms ? "Fire & EMS Operations" : isDot ? "DOT Operations" : "Dispatch Center"}</h1>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-zinc-500">{isOverview ? "Character setup · duty sign-in · roleplay services" : isFireEms ? "Fire and emergency medical response · live unit board" : isDot ? "Transportation response · road incidents · live unit board" : "CAD live operations · ER:LC calls sync automatically"}</p>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {session?.character && session.character.division !== "civ" && (
            <Link href="/cad/mdt" title="Open the Mobile Data Terminal (phone-friendly unit view)" className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm font-bold text-rose-200 hover:bg-rose-500/20">
              <Radio className="w-4 h-4" /> MDT
            </Link>
          )}
          {!isOverview && <button onClick={() => loadBoard(tab)} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/70 px-3 py-2 text-sm text-zinc-200 hover:bg-zinc-800">
            <Radio className="w-4 h-4" /> Refresh
          </button>}
          {isDispatch && session?.character && session.character.division !== "civ" && (
            <button onClick={sendPanic} title="Send an emergency panic alert to dispatchers" className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/60 bg-red-600 px-3 py-2 text-sm font-extrabold text-white hover:bg-red-500 active:scale-[0.97] transition-all">
              <Siren className="w-4 h-4" /> PANIC
            </button>
          )}
          {isDispatch && <button onClick={toggleVoice} title={voiceOn ? "Mute voice dispatch" : "Read new calls out loud"} className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm ${voiceOn ? "border-rose-500/50 bg-rose-500/15 text-rose-200" : "border-zinc-700 bg-zinc-800/70 text-zinc-200 hover:bg-zinc-800"}`}>
            {voiceOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />} {voiceOn ? "Voice On" : "Voice"}
          </button>}
        </div>
      </div>

      <nav aria-label="Whitelisted Roleplay" className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {[["/cad", "Overview"], ["/cad/dispatch", "Dispatch"], ["/cad/fire-ems", "Fire & EMS"], ["/cad/dot", "DOT"]].map(([href, label]) => {
          const active = href === "/cad" ? isOverview : href === "/cad/dispatch" ? isDispatch : href === "/cad/fire-ems" ? isFireEms : isDot;
          return <Link key={href} href={href} className={`rounded-lg border px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider transition-colors ${active ? "border-rose-500/40 bg-rose-500/15 text-rose-200" : "border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/20 hover:text-white"}`}>{label}</Link>;
        })}
      </nav>

      {loadError && <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">CAD data could not be loaded: {loadError}. This does not mean your records are empty. Use Refresh after the API is available.</div>}

      {panics.length > 0 && (
        <div className="rounded-2xl border-2 border-red-500 bg-red-950/70 p-4 space-y-1 shadow-lg shadow-red-900/40">
          {panics.map((p) => (
            <div key={p._id} className="flex flex-wrap items-center gap-3 py-1">
              <Siren className="w-5 h-5 text-red-400 shrink-0" />
              <span className="text-red-100 font-extrabold">PANIC - {p.callsign} · {p.name} <span className="text-red-300 font-semibold">({DIV_LABELS[p.division] || p.division})</span></span>
              <span className="text-red-200 text-sm">{p.location}</span>
              <span className="text-red-400/70 text-xs">{new Date(p.createdAt).toLocaleTimeString()}</span>
              {Array.isArray(p.nearestUnits) && p.nearestUnits.length > 0 && <span className="text-rose-200 text-xs font-bold basis-full">Nearest units: {p.nearestUnits.map((n) => `${n.callsign} ${n.name} (${Number(n.dist).toLocaleString()}m)`).join(" · ")}</span>}
              {canPanicAck.includes(p.division) && (
                <button onClick={() => ackPanic(p)} className="ml-auto rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3 py-1.5 active:scale-[0.95] transition-all">Acknowledge</button>
              )}
            </div>
          ))}
        </div>
      )}

      {!loadError && !access?.hasAccess && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
          You don&apos;t have CAD access yet. You need the CAD whitelist role for a division (Law Enforcement / Fire / DOT / Civilian) to create a character. If you think this is a mistake, ask staff in Discord.
        </div>
      )}

      {fireEmsDenied && <div role="status" className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">{isDot ? "DOT Operations requires an approved DOT CAD role." : "Fire & EMS Operations requires an approved Fire/EMS CAD role."} Ask a department administrator to assign your role in WL Admin.</div>}

      {isDispatch && tab && tab !== "civmine" && (
        <div className="flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-black/40 p-2">
          {['overview','calls','units','map','radio','records','tencodes'].map((t) => (
            <button key={t} onClick={() => setDispatchSubTab(t)} className={`rounded-lg px-3 py-1.5 text-xs font-bold uppercase tracking-wider ${dispatchSubTab === t ? 'bg-rose-600 text-white' : 'bg-black/40 text-zinc-300 hover:bg-white/10'}`}>{t}</button>
          ))}
        </div>
      )}

      {!isOverview && tab && tab !== "civmine" && (access?.isMgmt || (access?.headOf || []).includes(tab) || (access?.dispatchOf || []).includes(tab)) && (!isDispatch || dispatchSubTab === 'overview') && (
        <section className="rounded-2xl border border-rose-500/20 bg-zinc-950/75 p-4 shadow-inner shadow-rose-950/10 sm:p-5" aria-label="Dispatch overview">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="min-w-0 flex-1"><p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-rose-300">Live operations</p><h2 className="mt-1 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-white"><Radio className="h-4 w-4 text-rose-400" /> {DIV_LABELS[tab]} dispatch overview</h2></div>
            <button type="button" onClick={() => setMapModalOpen(true)} className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-300 hover:border-rose-500/40 hover:text-white">Open live map</button>
          </div>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {[
              { label: "Units available", value: availableUnits.length, tone: "text-emerald-300", hint: `${units.length} total units` },
              { label: "Active calls", value: activeCalls.length, tone: "text-white", hint: "Open incidents" },
              { label: "Unassigned", value: unassignedCalls.length, tone: unassignedCalls.length ? "text-amber-300" : "text-zinc-200", hint: "Need a unit" },
              { label: "Panics", value: panics.filter((p) => p.division === tab).length, tone: panics.some((p) => p.division === tab) ? "text-red-300" : "text-zinc-200", hint: "Require acknowledgement" },
            ].map((item) => <div key={item.label} className="rounded-xl border border-white/[0.07] bg-zinc-900/80 px-3 py-3"><p className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-500">{item.label}</p><p className={`mt-1 font-mono text-2xl font-extrabold ${item.tone}`}>{item.value}</p><p className="mt-0.5 text-[10px] text-zinc-600">{item.hint}</p></div>)}
          </div>
          <div className="mt-3 grid gap-2 lg:grid-cols-2">
            <div className="rounded-xl border border-white/[0.07] bg-zinc-900/50 p-3">
              <p className="mb-2 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-500">Call queue</p>
              {activeCalls.length ? <div className="space-y-1.5">{[...activeCalls].sort((a, b) => (Number(a.priority) || 3) - (Number(b.priority) || 3)).slice(0, 4).map((call) => <div key={call._id} className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-white/[0.05] bg-black/20 px-2.5 py-2 text-xs"><span className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${P_STYLES[Number(call.priority) || 3] || P_STYLES[3]}`}>{P_LABELS[Number(call.priority) || 3]?.split(" · ")[0] || "P3"}</span><span className="font-bold text-zinc-200">{call.type || "Call"}</span><span className="min-w-0 flex-1 truncate text-zinc-500">{call.location || "Location pending"}</span><span className="font-mono text-[9px] uppercase text-zinc-500">{call.assignedCallsign || "Unassigned"}</span></div>)}</div> : <p className="text-xs italic text-zinc-600">No active calls in this division.</p>}
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-zinc-900/50 p-3">
              <p className="mb-2 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-500">Unit status</p>
              {units.length ? <div className="flex flex-wrap gap-1.5">{units.slice(0, 12).map((unit) => <span key={unit._id} className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[10px] font-semibold ${unit.available ? "border-emerald-500/20 bg-emerald-500/[0.06] text-emerald-200" : "border-zinc-700 bg-zinc-900 text-zinc-400"}`}><span className={`h-1.5 w-1.5 rounded-full ${unit.available ? "bg-emerald-400" : "bg-zinc-600"}`} />{unit.callsign || "Unit"} · {unit.activeCalls || 0}</span>)}</div> : <p className="text-xs italic text-zinc-600">No units are registered on this board yet.</p>}
              <p className="mt-2 text-[10px] text-zinc-600">Unit positions and call pins are shown on the ER:LC map below.</p>
            </div>
          </div>
          <div className="mt-3 grid gap-2 md:grid-cols-3">
            <div className="rounded-xl border border-white/[0.07] bg-zinc-900/50 p-3">
              <p className="mb-2 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-500">Active calls</p>
              {activeCalls.length ? activeCalls.slice(0, 6).map((c) => <p key={c._id} className="text-xs text-zinc-200 truncate"><span className={`font-mono font-bold ${Number(c.priority) === 1 ? 'text-red-300' : Number(c.priority) === 2 ? 'text-amber-300' : 'text-zinc-400'}`}>{P_LABELS[Number(c.priority) || 3]?.split(' · ')[0] || 'P3'}</span> {c.type || 'Call'} · {c.location || '-'}{c.assignedCallsign ? ` · ${c.assignedCallsign}` : ''}</p>) : <p className="text-xs italic text-zinc-600">No active calls.</p>}
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-zinc-900/50 p-3">
              <p className="mb-2 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-500">Active units</p>
              {units.length ? units.slice(0, 8).map((u) => <p key={u._id} className="text-xs text-zinc-200 truncate">{u.callsign} · {unitCallouts[u._id] || (u.available ? "10-8" : "10-7")} · {u.activeCalls || 0} calls</p>) : <p className="text-xs italic text-zinc-600">No units.</p>}
            </div>
            <div className="rounded-xl border border-white/[0.07] bg-zinc-900/50 p-3">
              <p className="mb-2 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-500">Assigned calls</p>
              {activeCalls.filter((c) => c.assignedCallsign).length ? activeCalls.filter((c) => c.assignedCallsign).slice(0, 6).map((c) => <p key={c._id} className="text-xs text-zinc-200 truncate">{c.assignedCallsign} → {c.type}</p>) : <p className="text-xs italic text-zinc-600">None assigned.</p>}
            </div>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); createDispatchCall(); }} className="mt-3 grid gap-2 rounded-xl border border-rose-500/15 bg-black/20 p-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><span>Call type</span><Select required value={newCall.callType} onChange={(v) => setNewCall({ ...newCall, callType: v })} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100"><option value="">Select incident</option>{(codes?.callTypes || []).filter((t) => t.division === tab || t.type === "Other").map((t) => <option key={`${t.division}-${t.type}`} value={t.type}>{t.code10 ? `${t.code10} · ` : ""}{t.type}</option>)}</Select></label>
            <label className="space-y-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><span>Location / postal</span><input value={newCall.location} onChange={(e) => setNewCall({ ...newCall, location: e.target.value })} placeholder="Street, postal, or landmark" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-600" /></label>
            <label className="space-y-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500"><span>Details</span><input value={newCall.description} onChange={(e) => setNewCall({ ...newCall, description: e.target.value })} placeholder="Incident details for responding units" className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-600" /></label>
            <button type="submit" disabled={creatingCall || !newCall.callType} className="self-end rounded-lg border border-rose-400/40 bg-rose-600/90 px-3 py-2 font-mono text-[10px] font-extrabold uppercase tracking-wider text-white hover:bg-rose-500 disabled:opacity-50">{creatingCall ? "Creating…" : "+ Create dispatch call"}</button>
          </form>
        </section>
      )}

      {/* Character session */}
      <div className={`grid gap-4 ${isOverview ? "md:grid-cols-2" : "md:grid-cols-1"}`}>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <h2 className="font-semibold text-white flex items-center gap-2"><User className="w-4 h-4 text-rose-400" /> My CAD Characters</h2>
          {chars.filter((c) => !c.isMirror).length === 0 ? (
            <p className="text-sm text-zinc-400 mt-2">No characters yet. Create one below (max 3).</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {chars.filter((c) => !c.isMirror).map((c) => {
                const Icon = DIV_ICONS[c.division] || User;
                const active = session?.character?._id === c._id;
                return (
                  <li key={c._id} className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${active ? "border-rose-500/50 bg-rose-500/10" : "border-zinc-800 bg-zinc-950/50"}`}>
                    <Icon className="w-4 h-4 text-zinc-400 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm text-white font-medium truncate">{c.callsign} · {c.name}</div>
                      <div className="text-[11px] text-zinc-500">{DIV_LABELS[c.division]}{c.linkedCharacterId && c.division !== "civ" ? " · Also counts as your Civilian character when off duty" : ""}{active ? (c.available ? " · Available" : " · Unavailable") : ""}</div>
                    </div>
                    {active && <span className="text-[11px] font-semibold text-rose-300 border border-rose-500/40 bg-rose-500/15 rounded-full px-2 py-0.5">LOGGED IN</span>}
                    <button onClick={() => deleteCharacter(c)} className="text-zinc-500 hover:text-red-400 p-1" title="Delete character"><Trash2 className="w-4 h-4" /></button>
                  </li>
                );
              })}
            </ul>
          )}

          {session ? (
            <div className="mt-4 space-y-2">
              <div className="text-sm text-zinc-300">
                Logged in as <span className="text-white font-medium">{session.character.callsign} · {session.character.name}</span> ({DIV_LABELS[session.character.division]})
              </div>
              {isDispatch ? (
                <p className="text-xs text-zinc-500">Dispatch mode - availability is managed by units on the board.</p>
              ) : session.character.division !== "civ" ? (
                <>
                <button onClick={toggleAvailability} className={`w-full rounded-lg px-3 py-2 text-sm font-medium ${session.character.available ? "bg-zinc-800 border border-zinc-700 text-zinc-200 hover:bg-zinc-700" : "bg-emerald-600 text-white hover:bg-emerald-500"}`}>
                  {session.character.available ? "Go Unavailable (off duty)" : "Go Available (take calls)"}
                </button>
                {!session.character.available && <p className="text-[11px] text-zinc-500">Off duty - this character counts as your civilian self: report civilian calls and post bounties from here.</p>}
                </>
              ) : (
                <p className="text-xs text-zinc-500">Civilian characters report calls; dispatch assigns units.</p>
              )}
              <button onClick={logoutCharacter} className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/70 px-3 py-2 text-sm text-zinc-200 hover:bg-zinc-800">
                <LogOut className="w-4 h-4" /> Log out character
              </button>
            </div>
          ) : (
            <form className="mt-4 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); loginCharacter(); }}>
              <Select value={loginCharId} onChange={(v) => setLoginCharId(v)} className="flex-1 min-w-[160px] rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100">
                <option value="">Select character...</option>
                {chars.filter((c) => !c.isMirror).map((c) => <option key={c._id} value={c._id}>{c.callsign} · {c.name} ({DIV_LABELS[c.division]})</option>)}
              </Select>
              <input value={loginPin} onChange={(e) => setLoginPin(e.target.value.replace(/[^\d]/g, "").slice(0, 8))} inputMode="numeric" type="password" placeholder="PIN" className="w-28 rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100" />
              <button disabled={loggingIn} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50">
                <LogIn className="w-4 h-4" /> {loggingIn ? "Logging in..." : "Log in"}
              </button>
            </form>
          )}
        </div>

        {isOverview && <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <h2 className="font-semibold text-white flex items-center gap-2"><Plus className="w-4 h-4 text-rose-400" /> Create Character</h2>
          {createDivOptions.length === 0 ? (
            <p className="text-sm text-zinc-400 mt-2">No division is available for you yet - you need that division&apos;s CAD role.</p>
          ) : (
            <form className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); createCharacter(); }}>
              <Select value={newChar.division} onChange={(v) => setNewChar({ ...newChar, division: v })} className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100">
                {createDivOptions.map((d) => <option key={d} value={d}>{DIV_LABELS[d]}</option>)}
              </Select>
              <div className="grid grid-cols-2 gap-2">
                <input value={newChar.name} onChange={(e) => setNewChar({ ...newChar, name: e.target.value })} placeholder="Character name (e.g. John Smith)" className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100" />
                <input value={newChar.callsign} onChange={(e) => setNewChar({ ...newChar, callsign: e.target.value })} placeholder="Callsign (e.g. 1A-12)" className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100" />
              </div>
              <input value={newChar.robloxUsername || ""} onChange={(e) => setNewChar({ ...newChar, robloxUsername: e.target.value })} placeholder="Roblox username (optional \u2014 auto-filled from your verified account)" className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100" />
              <div className="grid grid-cols-2 gap-2">
                <input value={newChar.pin} onChange={(e) => setNewChar({ ...newChar, pin: e.target.value.replace(/[^\d]/g, "").slice(0, 8) })} inputMode="numeric" type="password" placeholder="PIN (4-8 digits)" className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100" />
                <input value={newChar.pin2} onChange={(e) => setNewChar({ ...newChar, pin2: e.target.value.replace(/[^\d]/g, "").slice(0, 8) })} inputMode="numeric" type="password" placeholder="Repeat PIN" className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100" />
              </div>
              <button disabled={creating} className="w-full rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50">{creating ? "Creating..." : "Create character"}</button>
              <p className="text-[11px] text-zinc-500">Character names and callsigns must be unique per division - no two characters can share a name or callsign. You need this PIN every time you log a character into CAD. One character per person: your department character is also your civilian identity whenever you are off duty - no separate civilian character to manage.</p>
            </form>
          )}
        </div>}
      </div>

      {!isOverview && !fireEmsDenied && <>
      {/* Board tabs */}
      {(boardDivs.length > 0 || hasCiv) && (
        <div className="flex flex-wrap items-center gap-2">
          {boardDivs.map((d) => {
            const Icon = DIV_ICONS[d];
            const isHead = (access?.headOf || []).includes(d);
            return (
              <button key={d} onClick={() => setTab(d)} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium border ${tab === d ? "bg-rose-600 border-rose-500 text-white" : "bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800"}`}>
                <Icon className="w-4 h-4" /> {DIV_LABELS[d]}{isHead ? " · Head" : ""}
              </button>
            );
          })}
          {hasCiv && (
            <button onClick={() => setTab("civmine")} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium border ${tab === "civmine" ? "bg-rose-600 border-rose-500 text-white" : "bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800"}`}>
              <PhoneCall className="w-4 h-4" /> My Calls (Civilian)
            </button>
          )}
          <label className="ml-auto inline-flex items-center gap-2 text-xs text-zinc-400">
            <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} className="accent-rose-500" /> Show closed
          </label>
        </div>
      )}

      {serverUp === false && (
        <div className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-200">
          <span className="font-semibold text-red-300">ER:LC server is offline.</span> The CAD is paused - active calls were reset when the server went down, and dispatch resumes automatically when it is back.
        </div>
      )}

      {/* New call */}
      {tab && (!isDispatch || dispatchSubTab === 'calls') && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <h2 className="font-semibold text-white flex items-center gap-2"><PhoneCall className="w-4 h-4 text-rose-400" /> New Call</h2>
          {serverUp === false ? (
            <p className="text-sm text-red-300 mt-2">ER:LC server is offline - dispatch is paused.</p>
          ) : session ? (
            <form className="mt-3 grid sm:grid-cols-2 lg:grid-cols-5 gap-2" onSubmit={(e) => { e.preventDefault(); createCall(); }}>
              <Select value={newCall.callType} onChange={(v) => setNewCall({ ...newCall, callType: v })} className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100">
                <option value="">Call type...</option>
                {callTypeOptions.map((t) => <option key={t.type} value={t.type}>{t.code10 ? `${t.code10} · ` : ""}{t.type}{sessionDiv === "civ" ? ` (${DIV_LABELS[t.division]})` : ""}</option>)}
              </Select>
              <input value={newCall.location} onChange={(e) => setNewCall({ ...newCall, location: e.target.value })} placeholder="Location (street / postal / town)" list="cad-place-suggest" className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100" />
              <datalist id="cad-place-suggest">
                {CAD_PLACES.map((p) => <option key={p.name} value={p.name} />)}
                {[...new Set(livePlayers.flatMap((p) => [p.street, p.postal ? `Postal ${p.postal}` : null].filter(Boolean)))].map((s) => <option key={s} value={s} />)}
              </datalist>
              <input value={newCall.description} onChange={(e) => setNewCall({ ...newCall, description: e.target.value })} placeholder="Description / details" className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100" />
              <input value={newCall.subjectName} onChange={(e) => setNewCall({ ...newCall, subjectName: e.target.value })} placeholder="Subject name (optional - flags warrants/BOLOs)" className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100" />
              <Select value={newCall.priority} onChange={(v) => setNewCall({ ...newCall, priority: v })} className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100">
                <option value="">Priority: Auto (AI)</option>
                <option value="1">P1 · Critical</option>
                <option value="2">P2 · High</option>
                <option value="3">P3 · Normal</option>
              </Select>
              <button disabled={creatingCall} className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50">{creatingCall ? "Creating..." : "Create call"}</button>
            </form>
          ) : (
            <p className="text-sm text-zinc-400 mt-2">Log a CAD character in above to create calls{access?.isMgmt || (access?.headOf || []).length ? " (management/heads dispatch assigned calls below)" : ""}.</p>
          )}
        </div>
      )}

      {/* Bounty board */}
      {session && !isDispatch && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <h2 className="font-semibold text-white flex items-center gap-2"><Trophy className="w-4 h-4 text-rose-400" /> Bounty board</h2>
          <p className="text-xs text-zinc-500 mt-1">Civilians escrow bank money on wanted players (by Roblox username). Whoever jails them in CAD collects the payout. Cancel anytime for a full refund.</p>
          {(sessionDiv === "civ" || session?.character?.available !== true) && (
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={postBounty}>
              <input value={bountyForm.targetName} onChange={(e) => setBountyForm((f) => ({ ...f, targetName: e.target.value }))} placeholder="Roblox username of wanted player" className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100" />
              <input type="number" min="10" max="1000000" value={bountyForm.amount} onChange={(e) => setBountyForm((f) => ({ ...f, amount: e.target.value }))} placeholder="Amount $" className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100 w-36" />
              <button disabled={postingBounty} className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50">{postingBounty ? "Posting..." : "Post bounty"}</button>
            </form>
          )}
          <div className="mt-3 space-y-1.5">
            {bounties.length === 0 ? (
              <p className="text-xs text-zinc-600 italic">No open bounties right now.</p>
            ) : bounties.map((b) => (
              <div key={b._id} className="flex flex-wrap items-center gap-2 text-xs bg-black/40 border border-white/5 rounded-lg px-3 py-2">
                <span className="text-zinc-100 font-semibold">{b.targetName}</span>
                <span className="text-emerald-300 font-bold">${Number(b.amount).toLocaleString()}</span>
                <span className="text-zinc-500">by {b.posterName || "unknown"} · {new Date(b.createdAt).toLocaleDateString()}</span>
                {b.mine && <button onClick={() => cancelBounty(b)} className="ml-auto text-rose-300 font-bold hover:text-rose-200 cursor-pointer">Cancel & refund</button>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Units */}
      {tab && tab !== "civmine" && units.length > 0 && (!isDispatch || dispatchSubTab === 'units') && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <h2 className="font-semibold text-white text-sm">Units on {DIV_LABELS[tab]} board</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {units.map((u) => (
              <span key={u._id} className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-950/60 px-2.5 py-1 text-xs text-zinc-300">
                <span className={`w-2 h-2 rounded-full ${u.available ? "bg-emerald-400" : "bg-zinc-600"}`} />
                {u.callsign} · {u.name}
                {liveSessions.some((s) => String(s.characterId) === String(u._id)) && <span className="inline-flex items-center gap-1 text-[10px] font-bold text-white bg-red-600 rounded-full px-1.5 py-0.5 animate-pulse" title="Broadcasting live bodycam"><Video className="w-3 h-3" /> LIVE</span>}
                <span className="text-zinc-500">({u.activeCalls || 0} active)</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Radio / VC ten-codes */}
      {tab && tab !== "civmine" && (!isDispatch || dispatchSubTab === 'radio') && (
        <div className="rounded-2xl border border-white/10 bg-zinc-950/70 p-4 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-white font-extrabold flex items-center gap-2"><Radio className="w-4 h-4 text-rose-400" /> Radio - VC ten-codes</h2>
            <button onClick={toggleListen} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold ${listening ? "bg-rose-600 border-rose-500 text-white" : "bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10"}`}>{listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />} {listening ? "Stop listening" : "Listen for ten-codes"}</button>
            <button onClick={togglePanicSound} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold ${panicSound ? "bg-red-600 border-red-500 text-white" : "bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10"}`}>{panicSound ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />} Panic alerts</button>
          </div>
          {heardText && <p className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs"><Mic className="w-3.5 h-3.5 text-rose-400 shrink-0" /><span className="uppercase tracking-wide text-[10px] font-bold text-zinc-500">Heard</span><span className="text-zinc-100 font-medium">"{heardText}"</span></p>}
          <p className="text-zinc-500 text-xs">Heard a ten-code in VC? Click it (or say it with <span className="text-zinc-300 font-bold">Listen</span> on - Chrome/Edge) and dispatch acts: call-type codes create a call and AI-assign the least busy unit, <span className="font-mono text-rose-300">10-19</span> marks the dispatched call enroute, <span className="font-mono text-rose-300">10-8 / 10-7</span> set the picked unit in/out of service. Saying <span className="font-mono text-rose-300">"Dispatch, show me ten-eight"</span> works too.</p>
          <div className="flex flex-wrap gap-2">
            <input value={radioLoc} onChange={(e) => setRadioLoc(e.target.value)} placeholder="Location heard on radio (optional)" className={`${INPUT} max-w-xs`} />
            <Select value={radioUnitId} onChange={(v) => setRadioUnitId(v)} className={`${INPUT} max-w-xs`}>
              <option value="">Unit for 10-8 / 10-7...</option>
              {units.map((u) => <option key={u._id} value={u._id}>{u.callsign} ({u.available ? "available" : "busy"})</option>)}
            </Select>
          </div>
          <div className="space-y-1 max-h-40 overflow-y-auto">
            {(codes?.codes || []).map((c) => (
              <p key={c.code} className="text-[11px] text-zinc-400"><span className="font-mono font-bold text-rose-300">{c.code}</span> — {c.meaning}</p>
            ))}
          </div>
          {radioLog.length > 0 && (
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {radioLog.map((l, i) => (<p key={i} className="text-[11px] text-zinc-400"><span className="text-zinc-600 font-mono">{l.at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span> {l.text}</p>))}
            </div>
          )}
          {radioLog.length > 0 && <button onClick={() => setRadioLog([])} className="rounded-lg border border-white/15 bg-black/40 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white/10">Acknowledge all</button>
        </div>
      )}

      {/* Bodycam */}
      {tab && tab !== "civmine" && (
        <div className="rounded-2xl border border-white/10 bg-zinc-950/70 p-4 space-y-3">
          <h2 className="text-white font-extrabold flex items-center gap-2"><Video className="w-4 h-4 text-rose-400" /> Bodycam recordings</h2>
          {session ? (
            <>
              <p className="text-zinc-500 text-xs">Record your patrol: share your ER:LC tab or window - footage auto-saves in 45-second segments to the private bodycam channel. Who can watch is set in CAD Admin → Bodycam access.</p>
              <div className="flex flex-wrap gap-2 items-center">
                {!bcRecording ? (
                  <button onClick={startBodycam} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"><Video className="w-4 h-4" /> Start bodycam (screen share)</button>
                ) : (
                  <button onClick={stopBodycam} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-bold animate-pulse">■ REC {String(Math.floor(bcElapsed / 60)).padStart(2, "0")}:{String(bcElapsed % 60).padStart(2, "0")} - Stop &amp; save</button>
                )}
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-zinc-200 cursor-pointer"><Upload className="w-3.5 h-3.5" /> Upload a recording<input type="file" accept="video/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) await uploadBodycamBlob(f, f.name); e.target.value = ""; }} /></label>
                {!liveOn ? (
                  <button onClick={startLive} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-red-600/30 border border-red-500/40 text-xs font-bold text-red-300"><Radio className="w-4 h-4" /> Go live (broadcast)</button>
                ) : (
                  <button onClick={stopLive} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-bold animate-pulse">■ LIVE - Stop broadcast</button>
                )}
              </div>
              {watchingId && <video ref={watchVideoRef} autoPlay playsInline controls className="w-full rounded-xl border border-red-500/30 bg-black aspect-video" />}
              {liveSessions.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-red-400 text-xs font-bold">LIVE NOW</p>
                  {liveSessions.map((s) => (
                    <div key={s._id} className="flex items-center gap-3 bg-black/40 border border-red-500/20 rounded-xl px-3.5 py-2.5">
                      <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0" />
                      <span className="text-white text-sm font-bold flex-1 truncate">{s.callsign} · {s.name} <span className="text-zinc-500 font-normal text-xs">since {new Date(s.startedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span></span>
                      {watchingId === s._id ? (
                        <button onClick={stopWatch} className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-[11px] font-bold shrink-0">Stop watching</button>
                      ) : (
                        <button onClick={() => watchLive(s)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-red-600/30 border border-white/10 text-[11px] font-bold text-zinc-200 shrink-0"><Eye className="w-3.5 h-3.5" /> Watch live</button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="text-zinc-500 text-xs">Log a character in to record bodycam.</p>
          )}
          {bcState && (bcState.canView ? (
            bcState.recordings?.length ? (
              <div className="space-y-2">
                {bcState.recordings.map((rec) => (
                  <div key={rec._id} className="flex items-center gap-3 bg-black/40 border border-white/5 rounded-xl px-3.5 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-white text-sm font-bold truncate">{rec.title}</p>
                      <p className="text-zinc-500 text-[11px]">{rec.callsign} · {new Date(rec.createdAt).toLocaleString()} · {((rec.sizeBytes || 0) / 1048576).toFixed(1)} MB{rec.reviewStatus === 'flagged' && <span className="ml-1.5 text-red-300 font-bold">Flagged</span>}{rec.reviewStatus === 'reviewed' && <span className="ml-1.5 text-emerald-300 font-bold">Reviewed{rec.reviewedByName ? ` by ${rec.reviewedByName}` : ""}</span>}</p>
                    </div>
                    {(rec.urls || []).map((u, i) => (<a key={i} href={u} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-rose-600/30 border border-white/10 text-[11px] font-bold text-zinc-200 shrink-0">Play{rec.urls.length > 1 ? ` part ${i + 1}` : ""}</a>))}
                  </div>
                ))}
              </div>
            ) : <p className="text-zinc-600 text-xs italic">No bodycam footage saved for this division yet.</p>
          ) : (
            <p className="text-zinc-500 text-xs">Restricted - footage is only visible to {bcState.minLevel != null ? `ranks level ${bcState.minLevel}+ in this division` : "department heads and management"}.{bcState.recordings?.length ? ` ${bcState.recordings.length} recording(s) on file.` : ""}</p>
          ))}
          {bcState?.canView && bcQueue && !isDispatch && (
            <div className="border-t border-white/10 pt-3 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-white text-sm font-extrabold flex items-center gap-1.5 flex-1"><Eye className="w-4 h-4 text-rose-400" /> Review queue</p>
                <Select value={bcQueueFilter} onChange={(v) => setBcQueueFilter(v)} className={`${INPUT} !w-auto !py-1.5 text-xs`}>
                  <option value="unreviewed">Unreviewed ({bcQueue.counts?.unreviewed ?? 0})</option>
                  <option value="flagged">Flagged ({bcQueue.counts?.flagged ?? 0})</option>
                  <option value="reviewed">Reviewed ({bcQueue.counts?.reviewed ?? 0})</option>
                  <option value="all">All ({bcQueue.counts?.total ?? 0})</option>
                </Select>
              </div>
              {(bcQueue.recordings || []).length === 0 ? (
                <p className="text-zinc-600 text-xs italic">{bcQueueFilter === 'unreviewed' ? 'Queue clear \u2014 everything has been reviewed.' : 'Nothing here.'}</p>
              ) : (bcQueue.recordings || []).map((rec) => (
                <div key={rec._id} className={`flex flex-wrap items-center gap-2 bg-black/40 border rounded-xl px-3.5 py-2.5 ${rec.reviewStatus === 'flagged' ? 'border-red-500/40' : 'border-white/5'}`}>
                  <div className="flex-1 min-w-[200px]">
                    <p className="text-white text-sm font-bold truncate">{rec.title}{rec.partCount > 1 && <span className="text-zinc-500 text-[11px] font-semibold"> · {rec.partCount} parts</span>}</p>
                    <p className="text-zinc-500 text-[11px]">{rec.callsign} · {rec.characterName} · {new Date(rec.createdAt).toLocaleString()} · {((rec.sizeBytes || 0) / 1048576).toFixed(1)} MB{rec.reviewStatus === 'flagged' && <span className="ml-1.5 text-red-300 font-bold">Flagged{rec.reviewedByName ? ` by ${rec.reviewedByName}` : ""}</span>}{rec.reviewStatus === 'reviewed' && <span className="ml-1.5 text-emerald-300 font-bold">Reviewed{rec.reviewedByName ? ` by ${rec.reviewedByName}` : ""}{rec.reviewedAt ? ` \u00b7 ${new Date(rec.reviewedAt).toLocaleDateString()}` : ""}</span>}</p>
                    {rec.reviewNote && <p className="text-zinc-400 text-[11px] italic truncate">"{rec.reviewNote}"</p>}
                  </div>
                  {(rec.urls || []).map((u, i) => (<a key={i} href={u} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-rose-600/30 border border-white/10 text-[11px] font-bold text-zinc-200 shrink-0">Play{rec.urls.length > 1 ? ` part ${i + 1}` : ""}</a>))}
                  <span className="flex items-center gap-1.5 shrink-0">
                    <input value={bcNoteDrafts[rec._id] || ""} onChange={(e) => setBcNoteDrafts((p) => ({ ...p, [rec._id]: e.target.value }))} placeholder="Review note (optional)" maxLength={500} className={`${INPUT} !w-44 !py-1.5 text-xs`} />
                    {rec.reviewStatus !== 'reviewed' && <button onClick={() => reviewBc(rec, 'reviewed')} className="px-2.5 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-bold">Mark reviewed</button>}
                    {rec.reviewStatus !== 'flagged' && <button onClick={() => reviewBc(rec, 'flagged')} className="px-2.5 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-500 text-white text-[11px] font-bold">Flag</button>}
                    {rec.reviewStatus !== 'unreviewed' && <button onClick={() => reviewBc(rec, 'unreviewed')} className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 text-[11px] font-bold">Reset</button>}
                  </span>
                </div>
              ))}
            </div>
          )}
          {bcState && !bcState.configured && <p className="text-amber-400 text-[11px]">Bodycam storage channel isn&apos;t configured yet - management can set it in CAD Admin (or via CAD_BODYCAM_CHANNEL_ID on the API).</p>}
        </div>
      )}

      {/* Judge - warrant requests (civilian CAD) */}
      {tab === "civmine" && (
        <div className="rounded-2xl border border-white/10 bg-zinc-950/70 p-4 space-y-3">
          <h2 className="text-white font-extrabold flex items-center gap-2"><Gavel className="w-4 h-4 text-rose-400" /> Judge - warrant requests</h2>
          {session?.character?.job === "judge" ? (
            <>
              <p className="text-zinc-500 text-xs">Signed in as <span className="text-zinc-200 font-bold">{session.character.callsign} · {session.character.name}</span> (Judge). Warrants requested by LEO awaiting your signature:</p>
              {judgeReqs.length === 0 ? (
                <p className="text-zinc-600 text-xs italic">No warrant requests waiting.</p>
              ) : judgeReqs.map((w) => (
                <div key={w._id} className="flex flex-wrap items-center gap-2 bg-red-500/5 border border-red-500/20 rounded-xl px-3.5 py-2.5">
                  <div className="flex-1 min-w-[200px]">
                    <p className="text-white text-sm font-bold truncate">{w.subjectName}</p>
                    <p className="text-zinc-500 text-[11px]">Requested by {w.issuedByName || "-"} · {w.createdAt ? new Date(w.createdAt).toLocaleString() : ""}{w.reason ? ` · ${w.reason}` : ""}</p>
                  </div>
                  <button onClick={() => signWarrant(w, "sign")} className="px-3 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-xs font-bold">Sign warrant</button>
                  <button onClick={() => signWarrant(w, "deny")} className="px-3 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-500 text-white text-xs font-bold">Deny</button>
                </div>
              ))}
            </>
          ) : (
            <p className="text-zinc-500 text-xs">Only characters with the <span className="text-zinc-200 font-bold">Judge</span> job can sign warrants. Apply from the Licenses page - staff approve judge applications. (If you were just approved, log your character out and back in.)</p>
          )}
        </div>
      )}

      {/* Civilian wallet, fines & expungement */}
      {tab === "civmine" && (
        <div className="rounded-2xl border border-white/10 bg-zinc-950/70 p-4 space-y-3">
          <h2 className="text-white font-extrabold flex items-center gap-2"><Wallet className="w-4 h-4 text-emerald-400" /> Wallet &amp; fines</h2>
          {civLedger ? (
            <>
              <div className="flex flex-wrap gap-2 items-center">
                <span className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3 py-2 text-emerald-200 text-sm font-extrabold">Balance ${Number(civLedger.balance || 0).toLocaleString()}</span>
                <span className="rounded-xl bg-red-500/10 border border-red-500/25 px-3 py-2 text-red-200 text-sm font-extrabold">Unpaid fines ${Number(civLedger.unpaidTotal || 0).toLocaleString()}</span>
                <span className="text-zinc-500 text-xs">Wages land every 30 min while you&apos;re in-game with a job. Business sales income counts too.</span>
              </div>
              {(civLedger.entries || []).filter((e) => e.kind === "fine" && e.status !== "paid").length === 0 ? (
                <p className="text-zinc-500 text-xs italic">No unpaid fines.</p>
              ) : (civLedger.entries || []).filter((e) => e.kind === "fine" && e.status !== "paid").slice(0, 10).map((f) => (
                <div key={f._id} className="flex flex-wrap items-center gap-2 bg-red-500/5 border border-red-500/20 rounded-xl px-3.5 py-2.5">
                  <div className="flex-1 min-w-[180px]">
                    <p className="text-white text-sm font-bold">Fine - ${Number(f.amount).toLocaleString()}{f.robloxName ? <span className="text-zinc-400 font-semibold"> · {f.robloxName}</span> : null}</p>
                    <p className="text-zinc-500 text-[11px]">{f.createdAt ? new Date(f.createdAt).toLocaleString() : ""}{f.reason ? ` · ${f.reason}` : ""}</p>
                  </div>
                  <button onClick={() => payFine(f._id)} className="px-3 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-xs font-bold">Pay from balance</button>
                </div>
              ))}
            </>
          ) : <p className="text-zinc-500 text-xs italic">Loading wallet...</p>}
          <div className="border-t border-white/5 pt-3 space-y-2">
            <p className="text-sm font-bold text-zinc-200">Request expungement <span className="text-zinc-500 font-semibold text-xs">(clears warrants + jail records for your current character)</span></p>
            <div className="flex flex-wrap gap-2">
              <input value={expungeReason} onChange={(e) => setExpungeReason(e.target.value)} placeholder="Why should your record be cleared? (min. a sentence)" className={`${INPUT} flex-1 min-w-[240px]`} />
              <button onClick={submitExpungement} className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold">Send to Judge</button>
            </div>
            {myExpungements.map((r) => (
              <p key={r._id} className="text-xs text-zinc-400">{r.createdAt ? new Date(r.createdAt).toLocaleDateString() : ""} - <span className={r.status === "approved" ? "text-emerald-300 font-bold" : r.status === "denied" ? "text-red-300 font-bold" : "text-amber-300 font-bold"}>{r.status}</span>{r.denyReason ? ` · ${r.denyReason}` : ""}</p>
            ))}
          </div>
          {judgeExpungements.length > 0 && (
            <div className="border-t border-white/5 pt-3 space-y-2">
              <p className="text-sm font-bold text-zinc-200 flex items-center gap-1.5"><Gavel className="w-4 h-4 text-rose-400" /> Judge - expungement requests</p>
              {judgeExpungements.map((r) => (
                <div key={r._id} className="flex flex-wrap items-center gap-2 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5">
                  <div className="flex-1 min-w-[200px]">
                    <p className="text-white text-sm font-bold">{r.characterName}{r.robloxUsername ? <span className="text-zinc-500 font-semibold"> · {r.robloxUsername}</span> : null}</p>
                    <p className="text-zinc-400 text-xs">"{r.reason}"</p>
                  </div>
                  <button onClick={() => decideExpungement(r, "approved")} className="px-3 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-xs font-bold">Approve &amp; clear</button>
                  <button onClick={() => decideExpungement(r, "denied")} className="px-3 py-1.5 rounded-lg bg-red-600/80 hover:bg-red-500 text-white text-xs font-bold">Deny</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* My vehicles (Civilian) */}
      {tab === "civmine" && (
        <div className="rounded-2xl border border-white/10 bg-zinc-950/70 p-4 space-y-3">
          <h2 className="text-white font-extrabold flex items-center gap-2"><Car className="w-4 h-4 text-sky-400" /> My vehicles</h2>
          <p className="text-zinc-500 text-[12px]">Register your vehicles so LE can look up the owner by plate in the MDT. Plates must be unique - one vehicle per plate.</p>
          <form onSubmit={submitVehicle} className="flex flex-wrap gap-2">
            <input value={vehForm.plate} onChange={(e) => setVehForm({ ...vehForm, plate: e.target.value.toUpperCase() })} placeholder="Plate (ABC-123)" className={`${INPUT} max-w-[150px] uppercase`} />
            <input value={vehForm.year} onChange={(e) => setVehForm({ ...vehForm, year: e.target.value.replace(/[^\d]/g, "").slice(0, 4) })} placeholder="Year" inputMode="numeric" className={`${INPUT} max-w-[90px]`} />
            <input value={vehForm.make} onChange={(e) => setVehForm({ ...vehForm, make: e.target.value })} placeholder="Make" className={`${INPUT} max-w-[130px]`} />
            <input value={vehForm.model} onChange={(e) => setVehForm({ ...vehForm, model: e.target.value })} placeholder="Model" className={`${INPUT} max-w-[150px]`} />
            <input value={vehForm.color} onChange={(e) => setVehForm({ ...vehForm, color: e.target.value })} placeholder="Color" className={`${INPUT} max-w-[120px]`} />
            <label className="flex items-center gap-1.5 text-zinc-300 text-[13px]">
              <input type="checkbox" checked={vehForm.insured} onChange={(e) => setVehForm({ ...vehForm, insured: e.target.checked })} /> Insured
            </label>
            <button type="submit" className="rounded-lg bg-sky-600 hover:bg-sky-500 px-3 py-1.5 text-sm font-bold text-white">Register vehicle</button>
          </form>
          {myVehicles.length === 0 ? (
            <p className="text-zinc-500 text-[13px] italic">No vehicles registered yet.</p>
          ) : (
            <div className="space-y-2">
              {myVehicles.map((v) => (
                <div key={v._id} className="flex flex-wrap items-center gap-3 rounded-lg border border-white/10 bg-black/40 px-3 py-2.5">
                  <Car className="w-5 h-5 text-sky-400 shrink-0" />
                  <div className="flex-1 min-w-[180px]">
                    <p className="text-white font-extrabold tracking-widest">{v.plate}{v.status === "impounded" ? <span className="ml-2 text-[11px] font-bold tracking-widest text-red-300 bg-red-500/15 border border-red-500/40 rounded px-1.5 py-0.5">IMPOUNDED</span> : null}</p>
                    <p className="text-zinc-400 text-[12px]">{[v.year, v.make, v.model, v.color].filter(Boolean).join(" \u00b7 ") || "\u2014"}{v.status === "impounded" && v.impoundReason ? ` \u00b7 ${v.impoundReason} (by ${v.impoundedByName || "LE"}${v.impoundedAt ? `, ${new Date(v.impoundedAt).toLocaleDateString()}` : ""})` : ""}</p>
                  </div>
                  <button onClick={() => toggleInsured(v)} className={`text-[11px] font-bold tracking-widest px-2 py-1 rounded-md border ${v.insured ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200" : "border-white/15 bg-white/5 text-zinc-300"}`}>{v.insured ? "INSURED" : "NOT INSURED"}</button>
                  <button onClick={() => sellVehicle(v)} disabled={v.status === "impounded"} className="text-[11px] font-bold tracking-widest px-2 py-1 rounded-md border border-red-500/40 bg-red-500/10 text-red-200 disabled:opacity-40">SELL</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Jail (LEO board) */}
      {!isDispatch && tab === "le" && (
        <div className="rounded-2xl border border-white/10 bg-zinc-950/70 p-4 space-y-3">
          <h2 className="text-white font-extrabold flex items-center gap-2"><Shield className="w-4 h-4 text-rose-400" /> Jail - in custody · max 12 min</h2>
          <div className="flex flex-wrap gap-2">
            <input value={jailForm.subject} onChange={(e) => setJailForm({ ...jailForm, subject: e.target.value })} placeholder="Subject name" className={`${INPUT} max-w-[200px]`} />
            <input value={jailForm.charge} onChange={(e) => setJailForm({ ...jailForm, charge: e.target.value })} placeholder="Charge" className={`${INPUT} max-w-[200px]`} />
            <input value={jailForm.minutes} onChange={(e) => setJailForm({ ...jailForm, minutes: e.target.value.replace(/[^\d]/g, "").slice(0, 5) })} inputMode="numeric" placeholder="Min (max 12)" className={`${INPUT} max-w-[100px]`} />
            <button onClick={arrestToJail} className="px-3 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold">Arrest &amp; jail</button>
          </div>
          {jailList.serving.length === 0 ? (
            <p className="text-zinc-600 text-xs italic">Nobody in custody right now.</p>
          ) : jailList.serving.map((s) => (
            <div key={s._id} className="flex flex-wrap items-center gap-2 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5">
              <span className="text-white text-sm font-bold">{s.subjectName}</span>
              <span className="text-zinc-500 text-xs flex-1 truncate">{s.charge || "-"} · by {s.arrestedByName || "-"}</span>
              <span className="text-amber-300 text-xs font-bold">{remainLabel(s.expiresAt)}</span>
              <button onClick={() => releaseSentence(s)} className="px-2.5 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-bold">Release</button>
            </div>
          ))}
          {jailList.recent.length > 0 && (
            <p className="text-zinc-600 text-[11px]">Recently released: {jailList.recent.slice(0, 5).map((s) => `${s.subjectName} (${s.releaseReason || "completed"}${s.releasedByName ? ` by ${s.releasedByName}` : ""})`).join(" · ")}</p>
          )}
        </div>
      )}

      {tab && tab !== "civmine" && fatigueShow && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center gap-3">
          <p className="text-amber-200 text-sm font-bold flex items-center gap-2"><Clock className="w-4 h-4 shrink-0" /> You&apos;ve been on duty for {Math.floor(fatigueMins / 60)}h {fatigueMins % 60}m - consider a 10-7 break.</p>
          <button onClick={() => setFatigueHidden(Date.now())} className="ml-auto px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 text-xs font-bold">Snooze 30 min</button>
        </div>
      )}

      {/* Live map */}
      {tab && tab !== "civmine" && !isDispatch && (
        <div id="dispatch-live-map" className="scroll-mt-24 rounded-2xl border border-white/10 bg-zinc-950/70 p-4 space-y-2">
          <h2 className="text-white font-extrabold flex items-center gap-2"><MapPin className="w-4 h-4 text-rose-400" /> Live map - {DIV_LABELS[tab]}</h2>
          <p className="text-[11px] text-zinc-400">
            {locInfo.total > 0
              ? <>{livePlayers.length} player{livePlayers.length === 1 ? "" : "s"} with live positions · syncs every 15s{locInfo.at ? ` · last synced ${new Date(locInfo.at).toLocaleTimeString()}` : ""}</>
              : "ER:LC server offline or empty - live positions appear here within 15s of players joining."}
          </p>
          <div className="relative">
          <ZoomMap svgClassName="rounded-xl border border-white/10 bg-[#0a0f14]" onViewChange={setMapView}>
            {({ scale }) => (
              <>
                {mapImgOk ? (
                  <>
                    <image href={CAD_MAP_SRC} x="0" y="0" width="800" height="500" preserveAspectRatio="none" onError={(e) => { const t = e.currentTarget; if (t.getAttribute('href') !== '/erlc-map.jpg') t.setAttribute('href', '/erlc-map.jpg'); else setMapImgOk(false); }} />
                    <rect x="0" y="0" width="800" height="500" fill="#000000" opacity="0.18" pointerEvents="none" />
                  </>
                ) : (
                  <>
                    {Array.from({ length: 9 }, (_, i) => <line key={`v${i}`} x1={100 * i} y1="0" x2={100 * i} y2="500" stroke="#ffffff" strokeOpacity="0.04" />)}
                    {Array.from({ length: 6 }, (_, i) => <line key={`h${i}`} x1="0" y1={100 * i} x2="800" y2={100 * i} stroke="#ffffff" strokeOpacity="0.04" />)}
                    <path d="M0,310 C200,270 420,350 800,285" stroke="#1d4ed8" strokeWidth="10" fill="none" opacity="0.35" />
                    <path d="M60,480 C260,340 480,300 740,120" stroke="#3f3f46" strokeWidth="3" fill="none" />
                    <path d="M0,140 C300,180 520,120 800,200" stroke="#3f3f46" strokeWidth="3" fill="none" />
                  </>
                )}
                {/* town name labels removed per request - live player dots render below */}
                {calls.filter((c) => c.status !== "closed").map((c) => {
                  const p = matchPlace(`${c.location} ${c.description || ""}`);
                  if (!p) return null;
                  return (
                    <g key={c._id} onClick={() => notify(`${c.type} - ${c.location} (${c.status})${c.assignedCallsign ? ` · ${c.assignedCallsign}` : ""}`)} className="cursor-pointer">
                      <circle cx={p.x} cy={p.y - 12 / scale} r={8 / scale} fill={PIN_COLORS[c.status] || "#eab308"} stroke="#000" strokeOpacity="0.4" strokeWidth={1 / scale} />
                      <text x={p.x} y={p.y - 8 / scale} fontSize={9 / scale} fontWeight="bold" fill="#000" textAnchor="middle">{(c.assignedCallsign || "!").slice(0, 4)}</text>
                    </g>
                  );
                })}
                {panics.filter((p) => typeof p.x === "number" && typeof p.z === "number").map((p) => {
                  const xy = playerXY(p);
                  return (
                    <g key={`panic-${p._id}`} className="cursor-pointer" onClick={() => notify(`PANIC - ${p.callsign || ""} ${p.name || ""} - ${p.location || "location not provided"}`)}>
                      <circle cx={xy.x} cy={xy.y} r={11 / scale} fill="none" stroke="#ef4444" strokeWidth={2 / scale} opacity="0.9" />
                      <circle cx={xy.x} cy={xy.y} r={5 / scale} fill="#ef4444" stroke="#fff" strokeWidth={1 / scale} />
                      <text x={xy.x} y={xy.y - 13 / scale} fontSize={10 / scale} fontWeight="bold" fill="#fca5a5" textAnchor="middle" stroke="#000" strokeWidth={2.5 / scale} paintOrder="stroke">{(p.callsign || "PANIC").slice(0, 8)}</text>
                    </g>
                  );
                })}
                {livePlayers.map((p, i) => {
                  const xy = playerXY(p);
                  const ch = charByRoblox(p.username);
                  const col = ch ? (DIV_DOT[tab] || "#34d399") : "#a1a1aa";
                  return (
                    <g key={`${p.username}-${i}`} className="cursor-pointer" onMouseEnter={() => setHoverP({ p, ch, x: xy.x, y: xy.y })} onMouseLeave={() => setHoverP(null)} onClick={() => setHoverP((h) => (h && h.p.username === p.username ? null : { p, ch, x: xy.x, y: xy.y }))}>
                      <title>{p.username}</title>
                      {p.wantedStars > 0 && <circle cx={xy.x} cy={xy.y} r={8.5 / scale} fill="none" stroke="#ef4444" strokeWidth={1.5 / scale} opacity="0.85" />}
                      <circle cx={xy.x} cy={xy.y} r={(ch ? 4.5 : 3.5) / scale} fill={col} fillOpacity={ch ? 1 : 0.55} stroke="#000" strokeOpacity="0.5" strokeWidth={0.75 / scale} />
                    </g>
                  );
                })}
              </>
            )}
          </ZoomMap>
          {hoverP && (() => { const hx = ((hoverP.x - mapView.x) / mapView.w) * 100; const hy = ((hoverP.y - mapView.y) / mapView.h) * 100; if (hx < -10 || hx > 110 || hy < -10 || hy > 110) return null; return (
            <div className="absolute z-10 pointer-events-none rounded-xl border border-white/15 bg-zinc-950/95 px-3 py-2 text-[12px] shadow-xl max-w-[260px]" style={{ left: `${Math.min(72, Math.max(1, hx))}%`, top: `${Math.max(2, hy)}%`, transform: "translate(12px,-115%)" }}>
              <p className="text-white font-extrabold">{hoverP.p.username}{hoverP.p.callsign ? <span className="text-rose-300 font-bold"> · {hoverP.p.callsign}</span> : null}</p>
              <p className="text-zinc-300">{[hoverP.p.street, hoverP.p.postal ? `Postal ${hoverP.p.postal}` : "", hoverP.p.building ? `#${hoverP.p.building}` : ""].filter(Boolean).join(" · ") || "Location not reported"}</p>
              {hoverP.p.team ? <p className="text-zinc-500">ER:LC team: {hoverP.p.team}</p> : null}
              {hoverP.ch ? <p className="text-emerald-300 font-semibold">CAD: {hoverP.ch.firstName} {hoverP.ch.lastName}{hoverP.ch.callsign ? ` · ${hoverP.ch.callsign}` : ""}</p> : <p className="text-zinc-500">Not on this board&apos;s roster</p>}
              {hoverP.p.wantedStars > 0 ? <p className="text-red-400 font-bold flex items-center gap-1"><Star className="w-3.5 h-3.5 fill-red-400" /> {hoverP.p.wantedStars} wanted star{hoverP.p.wantedStars > 1 ? "s" : ""}</p> : null}
            </div>
          ); })()}
          </div>
          <p className="text-zinc-500 text-[11px]">Live dots = players in-game now (colored = on this board&apos;s roster, gray = in-game but not on this board, red ring = wanted). Hover/tap a dot for name + street. Scroll or pinch to zoom the map (postals/streets readable when zoomed), drag to pan. Call pins match place names - click a pin for details. {calls.filter((c) => c.status !== "closed" && !matchPlace(`${c.location} ${c.description || ""}`)).length > 0 && <>Unlocated: {calls.filter((c) => c.status !== "closed" && !matchPlace(`${c.location} ${c.description || ""}`)).map((c) => c.location).join(" · ")}</>}</p>
        </div>
      )}

      {/* Duty roster */}
      {tab && tab !== "civmine" && (
        <div className="rounded-2xl border border-white/10 bg-zinc-950/70 p-4 space-y-2">
          <h2 className="text-white font-extrabold flex items-center gap-2"><Clock className="w-4 h-4 text-rose-400" /> Duty roster - in service now</h2>
          {units.filter((u) => u.available).length === 0 ? (
            <p className="text-zinc-500 text-xs italic">No units in service right now. Availability (10-8) starts the duty clock; closed calls feed quota.</p>
          ) : units.filter((u) => u.available).map((u) => (
            <div key={u._id} className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5">
              <span className="text-white text-sm font-bold">{u.callsign} · {u.name}</span>
              <span className="text-emerald-400 text-xs font-bold">On duty {fmtDur(u.availableSince)}</span>
              <span className="text-zinc-500 text-xs">{calls.filter((c) => c.status === "closed" && c.assignedCharacterId === u._id).length} recent call(s) handled</span>
              <span className="ml-auto text-[11px] text-zinc-400">{u.activeCalls || 0} active</span>
            </div>
          ))}
        </div>
      )}

      {/* Record check / warrants */}
      {tab && tab !== "civmine" && (!isDispatch || dispatchSubTab === 'records') && (
        <div className="rounded-2xl border border-white/10 bg-zinc-950/70 p-4 space-y-3">
          <h2 className="text-white font-extrabold flex items-center gap-2"><Search className="w-4 h-4 text-rose-400" /> Record check - warrants &amp; BOLOs</h2>
          <div className="flex flex-wrap gap-2">
            <input value={checkQ} onChange={(e) => setCheckQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") runCheck(); }} placeholder="Name, callsign or Roblox username..." className={`${INPUT} max-w-sm`} />
            <button onClick={runCheck} className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold">Run check</button>
            <button onClick={() => { setCheckRes(null); setCheckQ(""); }} className="px-3 py-2 rounded-lg border border-white/15 bg-black/40 text-zinc-200 text-xs font-bold hover:bg-white/10">Clear</button>
          </div>
          {checkRes && (
            <div className="space-y-2 text-sm">
              {(checkRes.warrants || []).map((w, i) => <p key={`w${i}`} className="text-red-300 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2"><b>WARRANT</b> - {w.subjectName}{w.reason ? `: ${w.reason}` : ""} <span className="text-zinc-500 text-xs">(issued by {w.issuedByName || "-"})</span></p>)}
              {(checkRes.bolos || []).map((b, i) => <p key={`b${i}`} className="text-orange-300 bg-orange-500/10 border border-orange-500/30 rounded-lg px-3 py-2"><b>BOLO</b> - {b.name}{b.reason ? `: ${b.reason}` : ""} <span className="text-zinc-500 text-xs">({b.status}{b.issuedByName ? ` · issued by ${b.issuedByName}` : ""})</span></p>)}
              {(checkRes.characters || []).map((ch, i) => (
                <p key={`c${i}`} className="text-zinc-300 bg-black/40 border border-white/5 rounded-lg px-3 py-2">
                  <b className="text-white">{ch.callsign} · {ch.name}</b> <span className="text-zinc-500 text-xs">({DIV_LABELS[ch.division] || ch.division}{ch.robloxUsername ? ` · ${ch.robloxUsername}` : ""})</span>
                  {Object.entries(ch.licenses || {}).filter(([, v]) => v).map(([k]) => <span key={k} className="ml-1.5 text-[10px] font-bold rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.5 uppercase">{k}</span>)}
                </p>
              ))}
              {(checkRes.sentences || []).length > 0 && <p className="text-zinc-300 text-xs font-bold pt-1">Jail history:</p>}
              {(checkRes.sentences || []).map((s, i) => <p key={`s${i}`} className="text-zinc-400 text-xs">{s.status === "serving" ? "Serving" : "Released"} - {s.charge || "No charge listed"} ({s.durationMin}m{s.releasedAt ? ` · out ${new Date(s.releasedAt).toLocaleDateString()}` : ""})</p>)}
              {(checkRes.callNotes || []).length > 0 && <p className="text-zinc-300 text-xs font-bold pt-1">Call notes:</p>}
              {(checkRes.callNotes || []).map((n, i) => <p key={`cn${i}`} className="text-zinc-400 text-xs">{n.type || "Call"} · {n.by || "-"}{n.at ? ` · ${new Date(n.at).toLocaleString()}` : ""}: {n.text}</p>)}
              {(checkRes.arrests || []).length > 0 && <p className="text-zinc-300 text-xs font-bold pt-1">Arrest history:</p>}
              {(checkRes.arrests || []).map((a, i) => <p key={`a${i}`} className="text-zinc-400 text-xs">Arrested - {a.charge} ({a.minutes > 0 ? `${a.minutes}m jail` : "log only"}{a.arrestedByName ? ` · by ${a.arrestedByName}` : ""}{a.createdAt ? ` · ${new Date(a.createdAt).toLocaleDateString()}` : ""})</p>)}
              {(checkRes.reports || []).length > 0 && <p className="text-zinc-300 text-xs font-bold pt-1">Call reports:</p>}
              {(checkRes.reports || []).map((r, i) => <p key={`r${i}`} className="text-zinc-400 text-xs">{r.title || r.callType} - {r.outcome || "No outcome"}{r.callsign ? ` · by ${r.callsign}` : ""}{r.createdAt ? ` · ${new Date(r.createdAt).toLocaleDateString()}` : ""}</p>)}
              {(checkRes.calls || []).length > 0 && <p className="text-zinc-300 text-xs font-bold pt-1">Call history ({checkRes.calls.length}):</p>}
              {(checkRes.calls || []).map((c) => <p key={c._id} className="text-zinc-400 text-xs">Related call: <span className="text-zinc-200 font-bold">{c.type}</span> ({c.status}) at {c.location}{c.subjectName ? ` · subject ${c.subjectName}` : ""} <span className="text-zinc-600">· {c.createdAt ? new Date(c.createdAt).toLocaleDateString() : ""}</span></p>)}
              {!checkRes.warrants?.length && !checkRes.bolos?.length && !checkRes.characters?.length && !checkRes.calls?.length && !checkRes.sentences?.length && !checkRes.arrests?.length && !checkRes.reports?.length && <p className="text-zinc-500 text-xs italic">Nothing on file for "{checkQ}".</p>}
            </div>
          )}
          <p className="text-zinc-500 text-[11px]">Officer-issued warrants go to a <span className="text-zinc-300 font-bold">judge</span> (Civilian CAD job) for signature before they flag. Department heads and management sign instantly.</p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-zinc-300">Issue fine to "{checkQ || "..."}"</span>
            <input value={fineAmt} onChange={(e) => setFineAmt(e.target.value.replace(/[^\d]/g, "").slice(0, 9))} inputMode="numeric" placeholder="$ amount" className={`${INPUT} max-w-[130px]`} />
            <input value={fineReason} onChange={(e) => setFineReason(e.target.value)} placeholder="Reason (e.g. Speeding)" className={`${INPUT} max-w-[220px]`} />
            <button onClick={issueFine} className="px-3 py-2 rounded-lg bg-amber-600/20 hover:bg-amber-600/40 border border-amber-500/40 text-amber-300 text-xs font-bold">Issue fine</button>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/5">
            <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5"><Gavel className="w-3.5 h-3.5 text-rose-400" /> Request warrant for "{checkQ || "..."}"</span>
            <input value={warrantReason} onChange={(e) => setWarrantReason(e.target.value)} placeholder="Reason (e.g. Failure to appear)" className={`${INPUT} max-w-xs`} />
            <button onClick={issueWarrant} className="px-3 py-2 rounded-lg bg-red-600/20 hover:bg-red-600/40 border border-red-500/40 text-red-300 text-xs font-bold">Issue warrant</button>
          </div>
          {tab === "le" && (
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/5">
              <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5"><Eye className="w-3.5 h-3.5 text-orange-400" /> Issue BOLO for "{checkQ || "..."}"</span>
              <input value={boloReason} onChange={(e) => setBoloReason(e.target.value)} placeholder="Reason (e.g. Wanted for questioning)" className={`${INPUT} max-w-xs`} />
              <button onClick={issueBolo} className="px-3 py-2 rounded-lg bg-orange-600/20 hover:bg-orange-600/40 border border-orange-500/40 text-orange-300 text-xs font-bold">Issue BOLO</button>
            </div>
          )}
          {tab === "le" && (
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/5">
              <span className="text-xs font-bold text-zinc-300 flex items-center gap-1.5"><Siren className="w-3.5 h-3.5 text-blue-400" /> Log arrest - "{checkQ || "..."}"</span>
              <input value={arrestCharge} onChange={(e) => setArrestCharge(e.target.value)} placeholder="Charge (e.g. Reckless driving)" className={`${INPUT} max-w-xs`} />
              <input value={arrestMins} onChange={(e) => setArrestMins(e.target.value.replace(/[^\d]/g, "").slice(0, 5))} inputMode="numeric" placeholder="Jail min (0 = log only)" className={`${INPUT} max-w-[160px]`} />
              <button onClick={logArrest} disabled={arresting} className="px-3 py-2 rounded-lg bg-blue-600/20 hover:bg-blue-600/40 border border-blue-500/40 text-blue-300 text-xs font-bold disabled:opacity-50">{arresting ? "Logging..." : "Log arrest"}</button>
            </div>
          )}
          {(flags.warrants || []).length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-amber-300 flex items-center gap-1.5"><Trophy className="w-4 h-4" /> Most Wanted - longest outstanding:</p>
              {[...flags.warrants].sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0)).slice(0, 5).map((w, i) => (
                <div key={`mw-${w._id}`} className="flex items-center gap-2 text-sm bg-amber-500/5 border border-amber-500/20 rounded-lg px-3 py-1.5">
                  <span className="font-extrabold text-amber-300">#{i + 1}</span>
                  <span className="flex-1 text-amber-100 truncate">{w.subjectName}{w.reason ? <span className="text-zinc-400"> - {w.reason}</span> : null}</span>
                  <span className="text-[11px] text-zinc-500">out {Math.max(0, Math.floor((Date.now() - new Date(w.createdAt || Date.now()).getTime()) / 86400000))}d{w.hearingAt ? ` · Hearing ${new Date(w.hearingAt).toLocaleDateString()}` : ""}</span>
                </div>
              ))}
            </div>
          )}
          {(flags.warrants || []).length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-zinc-400">Active warrants on this board:</p>
              {flags.warrants.map((w) => (
                <div key={w._id} className="flex items-center gap-2 text-sm bg-red-500/5 border border-red-500/20 rounded-lg px-3 py-1.5">
                  <span className="flex-1 text-red-200 truncate">{w.subjectName}{w.reason ? <span className="text-zinc-400"> - {w.reason}</span> : null}{w.hearingAt ? <span className="inline-flex items-center gap-1 text-violet-300 font-semibold"> · <Scale className="w-3.5 h-3.5" /> Hearing {new Date(w.hearingAt).toLocaleDateString()}</span> : null}</span>
                  {w.expiresAt && <span className={`text-[11px] font-bold shrink-0 ${new Date(w.expiresAt) < new Date() ? "text-red-400" : "text-zinc-500"}`}>{new Date(w.expiresAt) < new Date() ? "EXPIRED" : `expires ${new Date(w.expiresAt).toLocaleDateString()}`}</span>}
                  <button onClick={() => clearWarrant(w._id)} className="text-[11px] font-bold text-zinc-300 hover:text-white bg-white/5 hover:bg-red-600/40 border border-white/10 rounded-lg px-2 py-1 rounded">Clear</button>
                </div>
              ))}
            </div>
          )}
          {(flags.bolos || []).length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-orange-300">Active LEO BOLOs:</p>
              {flags.bolos.map((b) => (
                <div key={b._id} className="flex items-center gap-2 text-sm bg-orange-500/5 border border-orange-500/20 rounded-lg px-3 py-1.5">
                  <span className="flex-1 text-orange-200 truncate"><b>BOLO</b> - {b.name}{b.reason ? <span className="text-zinc-400"> - {b.reason}</span> : null}{b.issuedByName ? <span className="text-zinc-500 text-xs"> · by {b.issuedByName}</span> : null}</span>
                  <button onClick={() => clearBolo(b._id)} className="text-[11px] font-bold text-zinc-300 hover:text-white bg-white/5 hover:bg-orange-600/40 border border-white/10 rounded-lg px-2 py-1 rounded">Clear</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Calls */}
      {tab && (
        <div className="space-y-3">
          {visibleCalls.length === 0 && (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 text-center text-sm text-zinc-400">
              No active calls{showClosed ? "" : " (turn on 'Show closed' to see history)"}.
            </div>
          )}
          {visibleCalls.map((call) => (
            <div key={call._id} className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-white font-semibold">{call.code10 ? `${call.code10} · ` : ""}{call.type}</span>
                {(() => { const f = callFlag(call); return f ? <span className="text-[11px] font-bold rounded-full bg-red-500/20 text-red-300 border border-red-500/50 px-2 py-0.5" title={f.reason || ""}>! {f.kind}{call.subjectName ? `: ${call.subjectName}` : ""}</span> : null; })()}
                <span className={`text-[11px] font-semibold rounded-full border px-2 py-0.5 ${P_STYLES[Number(call.priority) || 3] || P_STYLES[3]}`}>{P_LABELS[call.priority] || `P${call.priority}`}</span>
                <span className={`text-[11px] font-semibold rounded-full border px-2 py-0.5 ${S_STYLES[call.status] || S_STYLES.pending}`}>{statusLabel(call.status)}</span>
                {call.source && <span className="text-[11px] rounded-full border border-zinc-700 bg-zinc-800/70 text-zinc-400 px-2 py-0.5 capitalize">{call.source === "erlc" ? "ER:LC" : call.source}</span>}
                <span className="ml-auto text-[11px] text-zinc-500">{fmtTime(call.createdAt)} · {DIV_LABELS[call.division] || call.division}</span>
              </div>
              <div className="mt-1.5 text-sm text-zinc-300">{call.location}{call.description ? <span className="text-zinc-400"> - {call.description}</span> : null}</div>
              <div className="mt-1 text-xs text-zinc-500">
                {call.assignedCallsign ? <>Unit: <span className="text-zinc-300">{call.assignedCallsign} · {call.assignedName}</span></> : <span className="text-amber-400">Unassigned</span>}
                {Array.isArray(call.attachedUnits) && call.attachedUnits.length > 0 && <>{" · "}<span className="text-sky-300 font-semibold">Attached: {call.attachedUnits.map((u) => `${u.callsign} · ${u.name}`).join(", ")}</span></>}
                {" · "}Reported by {call.createdByName || "-"}
              </div>

              {tab !== "civmine" && call.status !== "closed" && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Select
                    value={call.assignedCharacterId || ""}
                    disabled={busyCall === call._id}
                    onChange={(v) => patchCall(call, { assignedCharacterId: v || null }, v ? "Unit assigned." : "Unit unassigned.")}
                    className="rounded-lg bg-zinc-950 border border-zinc-800 px-2 py-1.5 text-sm text-zinc-100 disabled:opacity-50"
                  >
                    <option value="">Assign unit...</option>
                    {units.map((u) => <option key={u._id} value={u._id}>{u.callsign} · {u.name}{u.available ? " (available)" : ` (${u.activeCalls || 0} active)`}</option>)}
                  </Select>
                  <button
                    disabled={busyCall === call._id}
                    onClick={() => assignNearest(call)}
                    className="rounded-lg border border-sky-700 bg-sky-800/60 px-3 py-1.5 text-sm text-sky-100 hover:bg-sky-800 disabled:opacity-50"
                    title="Auto-assign the least busy available unit in-game (nearest preference)"
                  >
                    AI assign nearest
                  </button>
                  <Select
                    value={call.status}
                    disabled={busyCall === call._id}
                    onChange={(v) => patchCall(call, { status: v }, `Status → ${statusLabel(v)}.`)}
                    className="rounded-lg bg-zinc-950 border border-zinc-800 px-2 py-1.5 text-sm text-zinc-100 disabled:opacity-50"
                  >
                    {statusKeys.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
                  </Select>
                  <input
                    value={noteDrafts[call._id] || ""}
                    onChange={(e) => setNoteDrafts({ ...noteDrafts, [call._id]: e.target.value })}
                    placeholder="Add timeline note..."
                    className="flex-1 min-w-[160px] rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-1.5 text-sm text-zinc-100"
                  />
                  <button
                    disabled={busyCall === call._id || !(noteDrafts[call._id] || "").trim()}
                    onClick={() => { patchCall(call, { note: noteDrafts[call._id].trim() }, "Note added."); setNoteDrafts({ ...noteDrafts, [call._id]: "" }); }}
                    className="rounded-lg border border-zinc-700 bg-zinc-800/70 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
                  >
                    Add note
                  </button>
                  <button
                    onClick={() => setTimelineCall(call)}
                    className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-sm text-rose-200 font-bold hover:bg-rose-500/20 cursor-pointer"
                  >
                    Timeline / Print
                  </button>
                  <button
                    onClick={() => setReportCall(call)}
                    className="rounded-lg border border-zinc-700 bg-zinc-800/70 px-3 py-1.5 text-sm text-zinc-200 font-bold hover:bg-zinc-700 cursor-pointer"
                  >
                    Reports
                  </button>
                  {session?.character && session.character.division === call.division && String(call.assignedCharacterId || "") !== String(session.character._id) && (
                    (call.attachedUnits || []).some((u) => String(u.characterId) === String(session.character._id)) ? (
                      <button disabled={busyCall === call._id} onClick={() => patchCall(call, { detach: true }, "Detached from this call.")} className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-sm text-sky-200 font-bold hover:bg-sky-500/20 disabled:opacity-50 cursor-pointer">
                        Detach
                      </button>
                    ) : (
                      <button disabled={busyCall === call._id} onClick={() => patchCall(call, { attach: true }, "Attached to this call - you can write a report on it from Reports or the MDT.")} className="rounded-lg border border-zinc-700 bg-zinc-800/70 px-3 py-1.5 text-sm text-zinc-200 font-bold hover:bg-zinc-700 disabled:opacity-50 cursor-pointer">
                        Attach to call
                      </button>
                    )
                  )}
                </div>
              )}

              {Array.isArray(call.timeline) && call.timeline.length > 0 && (
                <div className="mt-3 border-t border-zinc-800/80 pt-2 space-y-1">
                  {[...call.timeline].slice(-5).reverse().map((t, i) => (
                    <div key={i} className="text-xs text-zinc-500">
                      <span className="text-zinc-400">{fmtTime(t.at)}</span> · <span className="text-zinc-300">{t.by}</span> - {t.text}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab && ["le", "fd", "dot"].includes(tab) && (
        <div className="space-y-5">
          <DeploymentsPanel key={`dep-${tab}`} division={tab} permissionsByDiv={access?.myPermissions} cadToken={session?.token || undefined} myCharDivision={session?.character?.division} />
          <ReportsSection division={tab} cadToken={session?.token || undefined} />
        </div>
      )}

      {reportCall && <CallReportsModal call={reportCall} cadToken={session?.token || undefined} onClose={() => setReportCall(null)} onFiled={() => loadBoard(tabRef.current)} />}

      {timelineCall && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-3" onClick={() => setTimelineCall(null)}>
          <div className="bg-zinc-950 border border-white/10 rounded-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-white font-extrabold text-lg">{timelineCall.type} <span className="text-zinc-500 text-sm font-bold">· {timelineCall.priority || ""} · {statusLabel(timelineCall.status)}</span></h3>
                <p className="text-zinc-400 text-sm mt-0.5">{timelineCall.location || "-"}{timelineCall.assignedCallsign ? ` · Assigned: ${timelineCall.assignedCallsign}` : ""}{timelineCall.subjectName ? ` · Subject: ${timelineCall.subjectName}` : ""}</p>
                {timelineCall.description && <p className="text-zinc-300 text-sm mt-1">{timelineCall.description}</p>}
              </div>
              <div className="flex gap-2 shrink-0">
                <button onClick={() => printCallReport(timelineCall)} className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold">Print report</button>
                <button onClick={() => setTimelineCall(null)} className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 text-xs font-bold">Close</button>
              </div>
            </div>
            <div className="mt-4 space-y-3 border-l-2 border-white/10 pl-4 ml-1">
              {(timelineCall.timeline || []).map((t, i) => (
                <div key={i} className="relative text-sm">
                  <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-rose-400" />
                  <span className="text-zinc-400 text-xs">{t.at ? new Date(t.at).toLocaleString() : ""}</span>
                  <p className="text-zinc-200"><span className="font-bold">{t.by}</span> - {t.text}</p>
                </div>
              ))}
              {(!timelineCall.timeline || timelineCall.timeline.length === 0) && <p className="text-zinc-500 text-xs italic">No timeline events recorded.</p>}
            </div>
            <p className="text-zinc-600 text-[11px] mt-4">Created {timelineCall.createdAt ? new Date(timelineCall.createdAt).toLocaleString() : "-"}{timelineCall.closedAt ? ` · Closed ${new Date(timelineCall.closedAt).toLocaleString()}` : ""} · Call ID {timelineCall._id}</p>
          </div>
        </div>
      )}

      {/* 10-codes reference */}
      {tabCodes.length > 0 && (!isDispatch || dispatchSubTab === 'tencodes') && (
        <details className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <summary className="cursor-pointer text-sm font-semibold text-white flex items-center gap-2"><Radio className="w-4 h-4 text-rose-400" /> Arkansas 10-Codes - {DIV_LABELS[tab]}</summary>
          <div className="mt-3 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1.5">
            {tabCodes.map((c) => (
              <div key={c.code} className="text-sm text-zinc-300 flex gap-2"><span className="font-mono text-rose-300 w-14 shrink-0">{c.code}</span><span>{c.meaning}</span></div>
            ))}
          </div>
        </details>
      )}
      </>}

    {mapModalOpen && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={() => setMapModalOpen(false)}>
        <div className="relative w-full max-w-5xl rounded-2xl border border-white/15 bg-zinc-950 p-4" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-mono text-sm font-bold uppercase tracking-[0.12em] text-white">Live Map</h2>
            <button onClick={() => setMapModalOpen(false)} className="rounded-lg border border-white/15 bg-black/40 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white/10">Close</button>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/40 p-2">
            <img src={CAD_MAP_SRC} alt="ERLC map" className="w-full h-auto rounded-lg" />
          </div>
        </div>
      </div>
    )}
      </div>
    </div>
  );
}
