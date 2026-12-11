"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction } from "@/lib/dialog";
import { Siren, Plus, LogIn, LogOut, Shield, Flame, Truck, User, Settings2, Radio, Trash2, PhoneCall, Volume2, VolumeX, Video, Mic, MicOff, Upload } from "lucide-react";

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
  const [loading, setLoading] = useState(true);
  const [access, setAccess] = useState(null);
  const [codes, setCodes] = useState(null);
  const [tab, setTab] = useState(null);
  const [calls, setCalls] = useState([]);
  const [units, setUnits] = useState([]);
  const [showClosed, setShowClosed] = useState(false);

  // Character session (cadToken kept in localStorage)
  const [session, setSession] = useState(null); // { token, character }
  const [loginCharId, setLoginCharId] = useState("");
  const [loginPin, setLoginPin] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  // Create character form
  const [newChar, setNewChar] = useState({ division: "le", name: "", callsign: "", pin: "", pin2: "" });
  const [creating, setCreating] = useState(false);

  // New call form
  const [newCall, setNewCall] = useState({ callType: "", location: "", description: "", priority: "" });
  const [creatingCall, setCreatingCall] = useState(false);

  // Per-call action drafts
  const [noteDrafts, setNoteDrafts] = useState({});
  const [busyCall, setBusyCall] = useState("");

  // ── Radio / VC ten-codes ──
  const [radioLog, setRadioLog] = useState([]);
  const [radioLoc, setRadioLoc] = useState("");
  const [radioUnitId, setRadioUnitId] = useState("");
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);
  function radioLogPush(text) { setRadioLog((prev) => [{ at: new Date(), text }, ...prev].slice(0, 30)); }
  async function handleTenCode(codeRaw, via) {
    const code = String(codeRaw).replace(/\s+/g, "-").toUpperCase();
    const div = tabRef.current;
    if (!div || div === "civmine") return;
    const entry = (codes?.codes || []).find((c) => c.code === code);
    radioLogPush(`${code} — ${entry?.meaning || "unknown code"} (${via})`);
    const typeMatch = (codes?.callTypes || []).find((t) => t.code10 === code && t.division === div) || (codes?.callTypes || []).find((t) => t.code10 === code);
    if (typeMatch) {
      const d = await j("/api/cad/radio/call", { method: "POST", body: JSON.stringify({ division: div, type: typeMatch.type, code10: code, location: radioLoc.trim() || undefined }) });
      if (d.error) { notify(d.error); return; }
      notify(`Radio call: ${typeMatch.type}${d.aiAssigned ? ` — auto-assigned ${d.aiAssigned}` : ""}`);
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
      if (!radioUnitId) { notify(`${code} heard — pick a unit above first to set them ${code === "10-8" ? "in service" : "out of service"}.`); return; }
      const d = await j("/api/cad/radio/availability", { method: "POST", body: JSON.stringify({ characterId: radioUnitId, available: code === "10-8" }) });
      if (d.error) { notify(d.error); return; }
      notify(`${code}: unit ${code === "10-8" ? "in service" : "out of service"}${d.autoAssigned ? " — auto-assigned a pending call" : ""}.`);
      loadBoard(div);
    }
  }
  function toggleListen() {
    if (listeningRef.current) { listeningRef.current = false; setListening(false); try { recRef.current?.stop(); } catch {} return; }
    const SR = typeof window !== "undefined" ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
    if (!SR) { notify("Voice recognition needs Chrome or Edge — the ten-code buttons below work in every browser."); return; }
    const rec = new SR();
    rec.continuous = true; rec.interimResults = false; rec.lang = "en-US";
    rec.onresult = (ev) => {
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const txt = ev.results[i][0].transcript.toUpperCase();
        (txt.match(/10[-\s]?\d{1,2}/g) || []).forEach((x) => handleTenCode(x, "VC mic"));
      }
    };
    rec.onerror = (e) => { if (e.error === "not-allowed") { notify("Microphone permission denied for voice ten-codes."); listeningRef.current = false; setListening(false); } };
    rec.onend = () => { if (listeningRef.current && recRef.current === rec) { try { rec.start(); } catch {} } };
    recRef.current = rec; listeningRef.current = true; setListening(true);
    try { rec.start(); } catch {}
    notify("Listening for ten-codes in VC audio… click again to stop.");
  }

  // ── Bodycam (screen-share recording; segments upload to the private channel) ──
  const [bcState, setBcState] = useState(null);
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
    if (d && !d.error) setBcState(d);
  }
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
    notify("Bodycam recording — segments save automatically every 45 seconds.");
  }
  function stopBodycam() {
    if (bcTimerRef.current) { clearInterval(bcTimerRef.current); bcTimerRef.current = null; }
    try { bcRecorderRef.current?.stop(); } catch {}
    try { bcStreamRef.current?.getTracks().forEach((t) => t.stop()); } catch {}
    setBcRecording(false);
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
        const [acc, cd] = await Promise.all([
          j("/api/cad/access").catch(() => ({})),
          j("/api/cad/codes").catch(() => null),
        ]);
        if (acc && !acc.error) setAccess(acc);
        if (cd && !cd.error) setCodes(cd);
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
  const canAdmin = !!(access?.isMgmt || (access?.headOf || []).length);

  // Default tab
  useEffect(() => {
    if (tab) return;
    if (boardDivs.length) setTab(boardDivs[0]);
    else if (hasCiv) setTab("civmine");
  }, [tab, boardDivs, hasCiv]);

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
        if (Array.isArray(ud.units)) setUnits(ud.units);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!tab) return;
    loadBoard(tab);
    loadBodycam(tab);
    const iv = setInterval(() => { loadBoard(tabRef.current); loadBodycam(tabRef.current); }, 15000);
    return () => clearInterval(iv);
  }, [tab, loadBoard]);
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
      const d = await j("/api/cad/characters", { method: "POST", body: JSON.stringify({ division: newChar.division, name: newChar.name.trim(), callsign: newChar.callsign.trim(), pin: newChar.pin }) });
      if (d.error) return notify(d.error);
      notify("Character created. Log in with it below.");
      setNewChar({ division: newChar.division, name: "", callsign: "", pin: "", pin2: "" });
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

  async function createCall() {
    if (!session) return notify("Log your CAD character in first.");
    if (!newCall.callType) return notify("Pick a call type.");
    setCreatingCall(true);
    try {
      const body = { callType: newCall.callType, location: newCall.location.trim(), description: newCall.description.trim() };
      if (newCall.priority) body.priority = Number(newCall.priority);
      const d = await j("/api/cad/calls", { method: "POST", body: JSON.stringify(body), cadToken: session.token });
      if (d.error) return notify(d.error);
      notify(d.aiAssigned ? `Call created — AI Dispatch auto-assigned ${d.aiAssigned}.` : "Call created.");
      setNewCall({ callType: "", location: "", description: "", priority: "" });
      loadBoard(tabRef.current);
    } catch (e) { notify(e.message || "Could not create call."); }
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
        <Siren className="w-6 h-6 animate-pulse mr-2" /> Loading CAD…
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
            <Siren className="w-5 h-5 text-rose-400" />
          </span>
          <div>
            <h1 className="text-xl font-bold text-white leading-tight">CAD — Computer Aided Dispatch</h1>
            <p className="text-xs text-zinc-400">Live dispatch boards · ER:LC calls sync in automatically</p>
          </div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {canAdmin && (
            <Link href="/cad/admin" className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/70 px-3 py-2 text-sm text-zinc-200 hover:bg-zinc-800">
              <Settings2 className="w-4 h-4" /> CAD Admin
            </Link>
          )}
          <button onClick={() => loadBoard(tab)} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/70 px-3 py-2 text-sm text-zinc-200 hover:bg-zinc-800">
            <Radio className="w-4 h-4" /> Refresh
          </button>
          <button onClick={toggleVoice} title={voiceOn ? "Mute voice dispatch" : "Read new calls out loud"} className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm ${voiceOn ? "border-rose-500/50 bg-rose-500/15 text-rose-200" : "border-zinc-700 bg-zinc-800/70 text-zinc-200 hover:bg-zinc-800"}`}>
            {voiceOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />} {voiceOn ? "Voice On" : "Voice"}
          </button>
        </div>
      </div>

      {!access?.hasAccess && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
          You don&apos;t have CAD access yet. You need the CAD whitelist role for a division (Law Enforcement / Fire / DOT / Civilian) to create a character. If you think this is a mistake, ask staff in Discord.
        </div>
      )}

      {/* Character session */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <h2 className="font-semibold text-white flex items-center gap-2"><User className="w-4 h-4 text-rose-400" /> My CAD Characters</h2>
          {chars.length === 0 ? (
            <p className="text-sm text-zinc-400 mt-2">No characters yet. Create one below (max 3).</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {chars.map((c) => {
                const Icon = DIV_ICONS[c.division] || User;
                const active = session?.character?._id === c._id;
                return (
                  <li key={c._id} className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${active ? "border-rose-500/50 bg-rose-500/10" : "border-zinc-800 bg-zinc-950/50"}`}>
                    <Icon className="w-4 h-4 text-zinc-400 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm text-white font-medium truncate">{c.callsign} · {c.name}</div>
                      <div className="text-[11px] text-zinc-500">{DIV_LABELS[c.division]}{active ? (c.available ? " · Available" : " · Unavailable") : ""}</div>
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
              {session.character.division !== "civ" ? (
                <button onClick={toggleAvailability} className={`w-full rounded-lg px-3 py-2 text-sm font-medium ${session.character.available ? "bg-zinc-800 border border-zinc-700 text-zinc-200 hover:bg-zinc-700" : "bg-emerald-600 text-white hover:bg-emerald-500"}`}>
                  {session.character.available ? "Go Unavailable (off duty)" : "Go Available (take calls)"}
                </button>
              ) : (
                <p className="text-xs text-zinc-500">Civilian characters report calls; dispatch assigns units.</p>
              )}
              <button onClick={logoutCharacter} className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/70 px-3 py-2 text-sm text-zinc-200 hover:bg-zinc-800">
                <LogOut className="w-4 h-4" /> Log out character
              </button>
            </div>
          ) : (
            <form className="mt-4 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); loginCharacter(); }}>
              <select value={loginCharId} onChange={(e) => setLoginCharId(e.target.value)} className="flex-1 min-w-[160px] rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100">
                <option value="">Select character…</option>
                {chars.map((c) => <option key={c._id} value={c._id}>{c.callsign} · {c.name} ({DIV_LABELS[c.division]})</option>)}
              </select>
              <input value={loginPin} onChange={(e) => setLoginPin(e.target.value.replace(/[^\d]/g, "").slice(0, 8))} inputMode="numeric" type="password" placeholder="PIN" className="w-28 rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100" />
              <button disabled={loggingIn} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50">
                <LogIn className="w-4 h-4" /> {loggingIn ? "Logging in…" : "Log in"}
              </button>
            </form>
          )}
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <h2 className="font-semibold text-white flex items-center gap-2"><Plus className="w-4 h-4 text-rose-400" /> Create Character</h2>
          {createDivOptions.length === 0 ? (
            <p className="text-sm text-zinc-400 mt-2">No division is available for you yet — you need that division&apos;s CAD role.</p>
          ) : (
            <form className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); createCharacter(); }}>
              <select value={newChar.division} onChange={(e) => setNewChar({ ...newChar, division: e.target.value })} className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100">
                {createDivOptions.map((d) => <option key={d} value={d}>{DIV_LABELS[d]}</option>)}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input value={newChar.name} onChange={(e) => setNewChar({ ...newChar, name: e.target.value })} placeholder="Character name (e.g. John Smith)" className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100" />
                <input value={newChar.callsign} onChange={(e) => setNewChar({ ...newChar, callsign: e.target.value })} placeholder="Callsign (e.g. 1A-12)" className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input value={newChar.pin} onChange={(e) => setNewChar({ ...newChar, pin: e.target.value.replace(/[^\d]/g, "").slice(0, 8) })} inputMode="numeric" type="password" placeholder="PIN (4-8 digits)" className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100" />
                <input value={newChar.pin2} onChange={(e) => setNewChar({ ...newChar, pin2: e.target.value.replace(/[^\d]/g, "").slice(0, 8) })} inputMode="numeric" type="password" placeholder="Repeat PIN" className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100" />
              </div>
              <button disabled={creating} className="w-full rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50">{creating ? "Creating…" : "Create character"}</button>
              <p className="text-[11px] text-zinc-500">Callsigns are unique per division. You need this PIN every time you log a character into CAD.</p>
            </form>
          )}
        </div>
      </div>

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

      {/* New call */}
      {tab && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <h2 className="font-semibold text-white flex items-center gap-2"><PhoneCall className="w-4 h-4 text-rose-400" /> New Call</h2>
          {session ? (
            <form className="mt-3 grid sm:grid-cols-2 lg:grid-cols-5 gap-2" onSubmit={(e) => { e.preventDefault(); createCall(); }}>
              <select value={newCall.callType} onChange={(e) => setNewCall({ ...newCall, callType: e.target.value })} className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100">
                <option value="">Call type…</option>
                {callTypeOptions.map((t) => <option key={t.type} value={t.type}>{t.code10 ? `${t.code10} · ` : ""}{t.type}{sessionDiv === "civ" ? ` (${DIV_LABELS[t.division]})` : ""}</option>)}
              </select>
              <input value={newCall.location} onChange={(e) => setNewCall({ ...newCall, location: e.target.value })} placeholder="Location" className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100" />
              <input value={newCall.description} onChange={(e) => setNewCall({ ...newCall, description: e.target.value })} placeholder="Description / details" className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100" />
              <select value={newCall.priority} onChange={(e) => setNewCall({ ...newCall, priority: e.target.value })} className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100">
                <option value="">Priority: Auto (AI)</option>
                <option value="1">P1 · Critical</option>
                <option value="2">P2 · High</option>
                <option value="3">P3 · Normal</option>
              </select>
              <button disabled={creatingCall} className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50">{creatingCall ? "Creating…" : "Create call"}</button>
            </form>
          ) : (
            <p className="text-sm text-zinc-400 mt-2">Log a CAD character in above to create calls{access?.isMgmt || (access?.headOf || []).length ? " (management/heads dispatch assigned calls below)" : ""}.</p>
          )}
        </div>
      )}

      {/* Units */}
      {tab && tab !== "civmine" && units.length > 0 && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <h2 className="font-semibold text-white text-sm">Units on {DIV_LABELS[tab]} board</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            {units.map((u) => (
              <span key={u._id} className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-950/60 px-2.5 py-1 text-xs text-zinc-300">
                <span className={`w-2 h-2 rounded-full ${u.available ? "bg-emerald-400" : "bg-zinc-600"}`} />
                {u.callsign} · {u.name}
                <span className="text-zinc-500">({u.activeCalls || 0} active)</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Radio / VC ten-codes */}
      {tab && tab !== "civmine" && (
        <div className="rounded-2xl border border-white/10 bg-zinc-950/70 p-4 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-white font-extrabold flex items-center gap-2"><Radio className="w-4 h-4 text-rose-400" /> Radio — VC ten-codes</h2>
            <button onClick={toggleListen} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold ${listening ? "bg-rose-600 border-rose-500 text-white" : "bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10"}`}>{listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />} {listening ? "Stop listening" : "Listen for ten-codes"}</button>
          </div>
          <p className="text-zinc-500 text-xs">Heard a ten-code in VC? Click it (or say it with <span className="text-zinc-300 font-bold">Listen</span> on — Chrome/Edge) and dispatch acts: call-type codes create a call and AI-assign the least busy unit, <span className="font-mono text-rose-300">10-19</span> marks the dispatched call enroute, <span className="font-mono text-rose-300">10-8 / 10-7</span> set the picked unit in/out of service.</p>
          <div className="flex flex-wrap gap-2">
            <input value={radioLoc} onChange={(e) => setRadioLoc(e.target.value)} placeholder="Location heard on radio (optional)" className={`${INPUT} max-w-xs`} />
            <select value={radioUnitId} onChange={(e) => setRadioUnitId(e.target.value)} className={`${INPUT} max-w-xs`}>
              <option value="">Unit for 10-8 / 10-7…</option>
              {units.map((u) => <option key={u.characterId} value={u.characterId}>{u.callsign} ({u.availability})</option>)}
            </select>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(codes?.codes || []).map((c) => (
              <button key={c.code} onClick={() => handleTenCode(c.code, "button")} className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-rose-600/20 border border-white/10 text-[11px] text-zinc-200" title={c.meaning}><span className="font-mono font-bold text-rose-300">{c.code}</span> {c.meaning}</button>
            ))}
          </div>
          {radioLog.length > 0 && (
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {radioLog.map((l, i) => (<p key={i} className="text-[11px] text-zinc-400"><span className="text-zinc-600 font-mono">{l.at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span> {l.text}</p>))}
            </div>
          )}
        </div>
      )}

      {/* Bodycam */}
      {tab && tab !== "civmine" && (
        <div className="rounded-2xl border border-white/10 bg-zinc-950/70 p-4 space-y-3">
          <h2 className="text-white font-extrabold flex items-center gap-2"><Video className="w-4 h-4 text-rose-400" /> Bodycam recordings</h2>
          {session ? (
            <>
              <p className="text-zinc-500 text-xs">Record your patrol: share your ER:LC tab or window — footage auto-saves in 45-second segments to the private bodycam channel. Who can watch is set in CAD Admin → Bodycam access.</p>
              <div className="flex flex-wrap gap-2 items-center">
                {!bcRecording ? (
                  <button onClick={startBodycam} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"><Video className="w-4 h-4" /> Start bodycam (screen share)</button>
                ) : (
                  <button onClick={stopBodycam} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-bold animate-pulse">■ REC {String(Math.floor(bcElapsed / 60)).padStart(2, "0")}:{String(bcElapsed % 60).padStart(2, "0")} — Stop &amp; save</button>
                )}
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-zinc-200 cursor-pointer"><Upload className="w-3.5 h-3.5" /> Upload a recording<input type="file" accept="video/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) await uploadBodycamBlob(f, f.name); e.target.value = ""; }} /></label>
              </div>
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
                      <p className="text-zinc-500 text-[11px]">{rec.callsign} · {new Date(rec.createdAt).toLocaleString()} · {((rec.sizeBytes || 0) / 1048576).toFixed(1)} MB</p>
                    </div>
                    {(rec.urls || []).map((u, i) => (<a key={i} href={u} target="_blank" rel="noopener noreferrer" className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-rose-600/30 border border-white/10 text-[11px] font-bold text-zinc-200 shrink-0">Play{rec.urls.length > 1 ? ` part ${i + 1}` : ""}</a>))}
                  </div>
                ))}
              </div>
            ) : <p className="text-zinc-600 text-xs italic">No bodycam footage saved for this division yet.</p>
          ) : (
            <p className="text-zinc-500 text-xs">Restricted — footage is only visible to {bcState.minLevel != null ? `ranks level ${bcState.minLevel}+ in this division` : "department heads and management"}.{bcState.recordings?.length ? ` ${bcState.recordings.length} recording(s) on file.` : ""}</p>
          ))}
          {bcState && !bcState.configured && <p className="text-amber-400 text-[11px]">Bodycam storage channel isn&apos;t configured yet — an owner needs to set CAD_BODYCAM_CHANNEL_ID on the API.</p>}
        </div>
      )}

      {/* Calls */}
      {tab && (
        <div className="space-y-3">
          {visibleCalls.length === 0 && (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6 text-center text-sm text-zinc-400">
              No active calls{showClosed ? "" : " (turn on “Show closed” to see history)"}.
            </div>
          )}
          {visibleCalls.map((call) => (
            <div key={call._id} className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-white font-semibold">{call.code10 ? `${call.code10} · ` : ""}{call.type}</span>
                <span className={`text-[11px] font-semibold rounded-full border px-2 py-0.5 ${P_STYLES[call.priority] || P_STYLES[3]}`}>{P_LABELS[call.priority] || `P${call.priority}`}</span>
                <span className={`text-[11px] font-semibold rounded-full border px-2 py-0.5 ${S_STYLES[call.status] || S_STYLES.pending}`}>{statusLabel(call.status)}</span>
                {call.source && <span className="text-[11px] rounded-full border border-zinc-700 bg-zinc-800/70 text-zinc-400 px-2 py-0.5 capitalize">{call.source === "erlc" ? "ER:LC" : call.source}</span>}
                <span className="ml-auto text-[11px] text-zinc-500">{fmtTime(call.createdAt)} · {DIV_LABELS[call.division] || call.division}</span>
              </div>
              <div className="mt-1.5 text-sm text-zinc-300">{call.location}{call.description ? <span className="text-zinc-400"> — {call.description}</span> : null}</div>
              <div className="mt-1 text-xs text-zinc-500">
                {call.assignedCallsign ? <>Unit: <span className="text-zinc-300">{call.assignedCallsign} · {call.assignedName}</span></> : <span className="text-amber-400">Unassigned</span>}
                {" · "}Reported by {call.createdByName || "—"}
              </div>

              {tab !== "civmine" && call.status !== "closed" && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <select
                    value={call.assignedCharacterId || ""}
                    disabled={busyCall === call._id}
                    onChange={(e) => patchCall(call, { assignedCharacterId: e.target.value || null }, e.target.value ? "Unit assigned." : "Unit unassigned.")}
                    className="rounded-lg bg-zinc-950 border border-zinc-800 px-2 py-1.5 text-sm text-zinc-100 disabled:opacity-50"
                  >
                    <option value="">Assign unit…</option>
                    {units.map((u) => <option key={u._id} value={u._id}>{u.callsign} · {u.name}{u.available ? " (available)" : ` (${u.activeCalls || 0} active)`}</option>)}
                  </select>
                  <select
                    value={call.status}
                    disabled={busyCall === call._id}
                    onChange={(e) => patchCall(call, { status: e.target.value }, `Status → ${statusLabel(e.target.value)}.`)}
                    className="rounded-lg bg-zinc-950 border border-zinc-800 px-2 py-1.5 text-sm text-zinc-100 disabled:opacity-50"
                  >
                    {statusKeys.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
                  </select>
                  <input
                    value={noteDrafts[call._id] || ""}
                    onChange={(e) => setNoteDrafts({ ...noteDrafts, [call._id]: e.target.value })}
                    placeholder="Add timeline note…"
                    className="flex-1 min-w-[160px] rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-1.5 text-sm text-zinc-100"
                  />
                  <button
                    disabled={busyCall === call._id || !(noteDrafts[call._id] || "").trim()}
                    onClick={() => { patchCall(call, { note: noteDrafts[call._id].trim() }, "Note added."); setNoteDrafts({ ...noteDrafts, [call._id]: "" }); }}
                    className="rounded-lg border border-zinc-700 bg-zinc-800/70 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
                  >
                    Add note
                  </button>
                </div>
              )}

              {Array.isArray(call.timeline) && call.timeline.length > 0 && (
                <div className="mt-3 border-t border-zinc-800/80 pt-2 space-y-1">
                  {[...call.timeline].slice(-5).reverse().map((t, i) => (
                    <div key={i} className="text-xs text-zinc-500">
                      <span className="text-zinc-400">{fmtTime(t.at)}</span> · <span className="text-zinc-300">{t.by}</span> — {t.text}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 10-codes reference */}
      {tabCodes.length > 0 && (
        <details className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <summary className="cursor-pointer text-sm font-semibold text-white flex items-center gap-2"><Radio className="w-4 h-4 text-rose-400" /> Arkansas 10-Codes — {DIV_LABELS[tab]}</summary>
          <div className="mt-3 grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1.5">
            {tabCodes.map((c) => (
              <div key={c.code} className="text-sm text-zinc-300 flex gap-2"><span className="font-mono text-rose-300 w-14 shrink-0">{c.code}</span><span>{c.meaning}</span></div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
