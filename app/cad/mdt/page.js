"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useRealtime } from "@/lib/realtime";
import { notify, confirmAction, promptAction } from "@/lib/dialog";
import { MdtSounds } from "@/lib/mdtSounds";
import { Siren, Search, LogOut, MapPin, ChevronDown, Radio, Shield, Flame, Truck, Gavel, CreditCard, Navigation, Flag, StickyNote, UserSearch, Signal, BatteryFull, Power, Car, FileText, Link2, Megaphone, Trash2, Eye } from "lucide-react";

import Select from "@/components/Select";
const INPUT = "w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2.5 text-white text-sm font-mono focus:outline-none focus:border-rose-500/60 placeholder:text-zinc-600 placeholder:font-sans";
const DIV_LABELS = { le: "Law Enforcement", fd: "Fire / EMS", dot: "DOT", civ: "Civilian" };
const DIV_ICONS = { le: Shield, fd: Flame, dot: Truck, civ: Radio };
const P_LABELS = { 1: "P1 · CRITICAL", 2: "P2 · HIGH", 3: "P3 · NORMAL" };
const P_STYLES = { 1: "bg-red-500/20 text-red-300 border-red-500/50", 2: "bg-amber-500/20 text-amber-300 border-amber-500/50", 3: "bg-zinc-700/40 text-zinc-300 border-zinc-600/60" };
const P_BARS = { 1: "bg-red-500", 2: "bg-amber-400", 3: "bg-zinc-500" };
const S_STYLES = {
  pending: "bg-yellow-500/20 text-yellow-300 border-yellow-500/40",
  dispatched: "bg-blue-500/20 text-blue-300 border-blue-500/40",
  enroute: "bg-purple-500/20 text-purple-300 border-purple-500/40",
  onscene: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  closed: "bg-zinc-700/40 text-zinc-400 border-zinc-600/60",
};
const S_LABELS = { pending: "PENDING", dispatched: "DISPATCHED", enroute: "ENROUTE", onscene: "ON SCENE", closed: "CLOSED" };
const sectorLabel = (t) => `text-[10px] font-mono font-bold tracking-[0.2em] uppercase ${t || "text-zinc-500"}`;
const REPORT_OUTCOMES = ["Cleared", "Arrest", "Citation", "Warning", "Medical aid", "Vehicle tow", "No action", "Other"];

async function j(path, opts = {}) {
  const r = await apiFetch(path, opts);
  return r.json().catch(() => ({}));
}
function ago(iso) {
  if (!iso) return "";
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ago` : `${Math.floor(m / 60)}h ${m % 60}m ago`;
}

// The 1s clock lives in its own component so the ticking time (and the
// "sync age" readout derived from it) re-renders ONLY this strip - not
// the whole MDT page every second.
function MdtClock({ lastSync }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  // on-duty fetch handled by parent
  const clock = now.toLocaleTimeString([], { hour12: false });
  const syncAge = lastSync ? Math.max(0, Math.floor((now.getTime() - lastSync.getTime()) / 1000)) : null;
  return (
    <>
      <span className="flex-1 min-w-0 truncate text-center text-[13px] font-bold tabular-nums text-zinc-200 tracking-[0.12em] sm:tracking-[0.25em]">{clock}</span>
      <span className="inline-flex items-center gap-1 text-[9px] font-bold tracking-widest text-zinc-400">
        <span className={`w-1.5 h-1.5 rounded-full ${syncAge !== null && syncAge < 20 ? "bg-emerald-400 animate-pulse" : "bg-zinc-600"}`} />
        {syncAge !== null ? (syncAge < 3 ? "LIVE" : `${syncAge}s`) : "-"}
      </span>
    </>
  );
}

export default function MdtPage() {
  const [loading, setLoading] = useState(true);
  const [voiceOn, setVoiceOn] = useState(false);
  const voiceRef = useRef(false);
  const seenCallIdsRef = useRef(null);
  const myAssignedRef = useRef(new Set());
  const [access, setAccess] = useState(null);
  const [session, setSession] = useState(null);
  const [loginCharId, setLoginCharId] = useState("");
  const [loginPin, setLoginPin] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [calls, setCalls] = useState([]);
  const [busy, setBusy] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  const [expanded, setExpanded] = useState(null);
  const [checkQ, setCheckQ] = useState("");
  const [plateQ, setPlateQ] = useState("");
  const [checkRes, setCheckRes] = useState(null);
  const [fineAmt, setFineAmt] = useState("");
  const [fineReason, setFineReason] = useState("");
  const [warrantReason, setWarrantReason] = useState("");
  const [warrantType, setWarrantType] = useState("arrest");
  const [onDuty, setOnDuty] = useState([]);
  const [boloReason, setBoloReason] = useState("");
  const [arrestCharge, setArrestCharge] = useState("");
  const [fdIncident, setFdIncident] = useState("");
  const [fdPatient, setFdPatient] = useState("");
  const [dotViolation, setDotViolation] = useState("");
  const [dotPlate, setDotPlate] = useState("");
  const [arrestMins, setArrestMins] = useState("");
  const [arrestCharIdx, setArrestCharIdx] = useState(0);
  const [arresting, setArresting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [sess, setSess] = useState(null);
  const [serverUp, setServerUp] = useState(null);
  const [depList, setDepList] = useState([]);
  const [reportOpen, setReportOpen] = useState(null);
  const [reportDrafts, setReportDrafts] = useState({});
  const [reportsByCall, setReportsByCall] = useState({});
  const [lastSync, setLastSync] = useState(null);
  const sessionRef = useRef(null);
  useEffect(() => { sessionRef.current = session; }, [session]);
  useEffect(() => { const fn = () => { apiFetch("/api/cad/on-duty", { cadToken: sessionRef.current?.token }).then((r) => r.json()).then((d) => { if (d && !d.error) setOnDuty(d.onDuty || []); }).catch(() => {}); }; fn(); const t = setInterval(fn, 30000); return () => clearInterval(t); }, [session]);
  useEffect(() => { try { const v = localStorage.getItem("aksrp-cad-voice") === "1"; setVoiceOn(v); voiceRef.current = v; } catch {} }, []);
  function toggleVoice() { const next = !voiceOn; setVoiceOn(next); voiceRef.current = next; try { localStorage.setItem("aksrp-cad-voice", next ? "1" : "0"); } catch {} if (next) speakText("Voice dispatch on."); }

  const ch = session?.character || null;
  const div = ch?.division || null;
  const DivIcon = DIV_ICONS[div] || Radio;

  const loadAccess = async () => {
    const d = await j("/api/cad/access").catch(() => ({}));
    if (d && !d.error) {
      setAccess(d);
      const mine = sessionRef.current?.character?._id;
      const fresh = mine ? (d.characters || []).find((c) => String(c._id) === String(mine)) : null;
      if (fresh && sessionRef.current) {
        const s2 = { ...sessionRef.current, character: fresh };
        setSession(s2);
        try { localStorage.setItem("aksrp-cad-character", JSON.stringify(fresh)); } catch {}
      }
    }
    return d;
  };
  const loadCalls = async (division) => {
    const d = await j(`/api/cad/calls?division=${division}`).catch(() => ({}));
    if (d && !d.error && Array.isArray(d.calls)) {
      announceCalls(d.calls);
      setCalls(d.calls);
      setLastSync(new Date());
    }
    if (d && typeof d.serverUp === "boolean") setServerUp(d.serverUp);
  };

  function announceCalls(list) {
    if (!Array.isArray(list)) return;
    const myId = sessionRef.current?.character?._id;
    if (seenCallIdsRef.current === null) {
      seenCallIdsRef.current = new Set(list.map((c) => c._id));
      if (myId) list.forEach((c) => { if (c.assignedCharacterId === myId) myAssignedRef.current.add(c._id); });
      return;
    }
    const fresh = list.filter((c) => !seenCallIdsRef.current.has(c._id));
    fresh.forEach((c) => seenCallIdsRef.current.add(c._id));
    if (voiceRef.current && fresh.length && fresh.length <= 3) {
      [...fresh].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)).forEach((c) => {
        const src = c.source === "erlc" ? "New ER:LC call. " : "New call. ";
        const p = c.priority === 1 ? "Priority 1 critical" : c.priority === 2 ? "Priority 2" : "Priority 3";
        const where = c.location && c.location !== "Not provided" ? ` at ${c.location}` : "";
        try { window.speechSynthesis.speak(new SpeechSynthesisUtterance(`${src}${p}. ${c.type}${where}.`)); } catch {}
      });
    }
    if (myId) {
      list.forEach((c) => {
        if (c.assignedCharacterId === myId && !myAssignedRef.current.has(c._id)) {
          myAssignedRef.current.add(c._id);
          if (voiceRef.current) {
            try { window.speechSynthesis.speak(new SpeechSynthesisUtterance(`You have been assigned. ${c.type}${c.location && c.location !== "Not provided" ? ` at ${c.location}` : ""}.`)); } catch {}
          }
        }
      });
    }
  }
  const loadDeployments = async (division) => {
    const d = await j(`/api/cad/deployments?division=${division}`).catch(() => ({}));
    if (d && !d.error && Array.isArray(d.deployments)) setDepList(d.deployments);
  };
  // Panic calls: read them out loud on the MDT when voice is on.
  const seenPanicIdsRef = useRef(new Set());
  const panicSoundRef = useRef(true);
  const loadPanics = async () => {
    try {
      const d = await j("/api/cad/panics").catch(() => ({}));
      if (Array.isArray(d.panics)) {
        const fresh = d.panics.filter((p) => !seenPanicIdsRef.current.has(p._id));
        if (fresh.length) {
          fresh.forEach((p) => seenPanicIdsRef.current.add(p._id));
          if (voiceRef.current) speakText(`Panic button activated by ${fresh[0].callsign}, ${DIV_LABELS[fresh[0].division] || fresh[0].division}.`);
          if (panicSoundRef.current) {
            try { const Ctx = window.AudioContext || window.webkitAudioContext; if (Ctx) { const ctx = new Ctx(); [0, 0.25].forEach((off) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "square"; o.frequency.value = 880; g.gain.value = 0.1; o.connect(g); g.connect(ctx.destination); o.start(ctx.currentTime + off); o.stop(ctx.currentTime + off + 0.16); }); } } catch {}
          }
        }
      }
    } catch {}
  };
  function speakText(text) {
    try { if (typeof window === "undefined" || !("speechSynthesis" in window)) return; const u = new SpeechSynthesisUtterance(text); u.rate = 1.05; window.speechSynthesis.speak(u); } catch {}
  }
  const loadCallReports = async (id) => {
    const d = await j(`/api/cad/calls/${id}/reports`, { cadToken: sessionRef.current?.token }).catch(() => ({}));
    if (d && !d.error) setReportsByCall((p) => ({ ...p, [id]: d.reports || [] }));
  };
  const loadSess = async () => {
    const d = await j("/api/admin/session/status").catch(() => ({}));
    if (d && !d.error && typeof d.players === "number") setSess(d);
  };

  useEffect(() => {
    (async () => {
      try {
        const tok = localStorage.getItem("aksrp-cad-token");
        const chRaw = localStorage.getItem("aksrp-cad-character");
        if (tok && chRaw) { try { setSession({ token: tok, character: JSON.parse(chRaw) }); } catch {} }
        await loadAccess();
        loadSess();
      } finally { setLoading(false); }
    })();
  }, []);

  // Realtime: instant refetch when any call on this board changes
  // (dashboard, other MDTs, AI dispatch); 15s poll relaxes to a 60s
  // backstop while the socket is live.
  const rtLive = useRealtime(div && div !== "civ" ? [`cad:${div}`] : [], () => { if (div) { loadCalls(div); loadDeployments(div); } });
  const rtLiveRef = useRef(false);
  useEffect(() => { rtLiveRef.current = rtLive; }, [rtLive]);

  useEffect(() => {
    if (!ch || div === "civ") return;
    loadCalls(div);
    loadDeployments(div);
    loadPanics();
    const iv = setInterval(() => { loadCalls(div); loadDeployments(div); loadAccess(); loadSess(); loadPanics(); }, rtLiveRef.current ? 60000 : 15000);
    return () => clearInterval(iv);
  }, [ch?._id, div]);

  async function loginCharacter() {
    if (!loginCharId) return notify("Pick a unit character first.");
    if (!/^\d{4,8}$/.test(loginPin)) return notify("Enter your 4-8 digit PIN.");
    setLoggingIn(true);
    try {
      const d = await j("/api/cad/character/login", { method: "POST", body: JSON.stringify({ characterId: loginCharId, pin: loginPin }) });
      if (d.error) return notify(d.error, "error");
      const s2 = { token: d.token, character: d.character };
      localStorage.setItem("aksrp-cad-token", d.token);
      localStorage.setItem("aksrp-cad-character", JSON.stringify(d.character));
      setSession(s2);
      setLoginPin("");
      notify(`MDT signed in as ${d.character.callsign} · ${d.character.name}`);
      loadAccess();
    } catch (e) { notify(e.message || "Login failed.", "error"); }
    finally { setLoggingIn(false); }
  }
  function logout() {
    try { localStorage.removeItem("aksrp-cad-token"); localStorage.removeItem("aksrp-cad-character"); } catch {}
    setSession(null); setCalls([]); setCheckRes(null); setSess(null);
  }
  async function toggleAvailability() {
    if (!session) return;
    if (serverUp === false) return notify("ER:LC server is offline - CAD is paused until it is back.", "error");
    const next = !ch.available;
    setBusy("avail");
    try {
      const d = await j("/api/cad/availability", { method: "POST", body: JSON.stringify({ available: next }), cadToken: session.token });
      if (d.error) return notify(d.error, "error");
      const s2 = { ...session, character: d.character };
      setSession(s2);
      try { localStorage.setItem("aksrp-cad-character", JSON.stringify(d.character)); } catch {}
      notify(next ? (d.autoAssigned ? "In service - dispatch auto-assigned you a pending call." : "In service (10-8).") : "Out of service (10-7).");
      if (div) loadCalls(div);
    } finally { setBusy(""); }
  }
  async function patchCall(id, body, okMsg) {
    setBusy(String(id));
    try {
      const d = await j(`/api/cad/calls/${id}`, { method: "PATCH", body: JSON.stringify(body), cadToken: sessionRef.current?.token });
      if (d.error) { notify(d.error, "error"); return false; }
      if (okMsg) notify(okMsg);
      if (div) loadCalls(div);
      return true;
    } finally { setBusy(""); }
  }
  async function sendPanic() {
    if (serverUp === false) return notify("ER:LC server is offline - CAD is paused until it is back.", "error");
    if (!(await confirmAction({ title: "Send panic alert?", message: "Dispatchers and nearby units see it in the CAD immediately, and a P1 call is created on your board. Nothing is posted to Discord.", confirmText: "Send panic", danger: true }))) return;
    setBusy("panic");
    try {
      const d = await j("/api/cad/panic", { method: "POST", body: JSON.stringify({ location: myCall?.location || "" }), cadToken: sessionRef.current?.token });
      if (d.error) { notify(d.error, "error"); return; }
      notify("Panic sent - dispatch has your location. Stay safe.");
      if (div) loadCalls(div);
    } finally { setBusy(""); }
  }
  async function submitReport(call) {
    const draft = reportDrafts[call._id] || { title: "", outcome: "Cleared", body: "" };
    if (!draft.body.trim()) return notify("Write the report first.");
    setBusy(`rep-${call._id}`);
    try {
      const d = await j(`/api/cad/calls/${call._id}/reports`, { method: "POST", body: JSON.stringify({ title: draft.title.trim() || undefined, outcome: draft.outcome || undefined, body: draft.body.trim() }), cadToken: sessionRef.current?.token });
      if (d.error) return notify(d.error, "error");
      notify("Report filed on this call.");
      setReportDrafts((p) => ({ ...p, [call._id]: { title: "", outcome: "Cleared", body: "" } }));
      loadCallReports(call._id);
    } finally { setBusy(""); }
  }
  async function deleteReport(call, r) {
    if (!(await confirmAction({ title: "Delete this report?", message: "This permanently deletes the report.", confirmText: "Delete", danger: true }))) return;
    const d = await j(`/api/cad/reports/${r._id}`, { method: "DELETE", cadToken: sessionRef.current?.token });
    if (d.error) return notify(d.error, "error");
    notify("Report deleted.");
    loadCallReports(call._id);
  }
  async function issueBoloMdt() {
    if (div !== "le") return notify("BOLOs are issued from Law Enforcement.", "error");
    if (!checkQ.trim()) return notify("Run a record check first - the BOLO uses that name.", "error");
    if (!boloReason.trim()) return notify("Give a reason for the BOLO (e.g. Wanted for questioning).", "error");
    const d = await j("/api/cad/bolos", { method: "POST", body: JSON.stringify({ subjectName: checkQ.trim(), reason: boloReason.trim() }), cadToken: sessionRef.current?.token });
    if (d.error) return notify(d.error, "error");
    notify(`BOLO active for ${checkQ.trim()} - it flags on LEO boards and MDT record checks until cleared.`);
    setBoloReason("");
    runCheck(checkQ.trim());
  }
  async function issueFineMdt() {
    const subject = checkQ.trim();
    const amount = Number(fineAmt);
    if (!subject) return notify("Run a record check first - the fine uses that name.", "error");
    if (!(amount >= 1)) return notify("Enter a fine amount.", "error");
    const targetDiscordId = checkRes?.characters?.[0]?.discordId || null;
    const d = await j("/api/civ-ledger", { method: "POST", body: JSON.stringify({ kind: "fine", robloxName: subject, amount, reason: fineReason.trim(), targetDiscordId }) });
    if (d.error) return notify(d.error, "error");
    notify(`Fine of $${amount.toLocaleString()} issued to ${subject}${targetDiscordId ? " - player DM'd" : ""}.`);
    setFineAmt(""); setFineReason("");
    runCheck(subject);
  }
  async function issueWarrantMdt() {
    if (!checkQ.trim()) return notify("Run a record check first - the warrant uses that name.", "error");
    const d = await j("/api/cad/warrants", { method: "POST", body: JSON.stringify({ division: div, subjectName: checkQ.trim(), reason: warrantReason.trim(), warrantType }) });
    if (d.error) return notify(d.error, "error");
    MdtSounds.warrant();
    notify(d.warrant?.status === "requested" ? `Warrant requested for ${checkQ.trim()} - a judge must sign it (Civilian CAD) before it flags.` : `Warrant active for ${checkQ.trim()}.`);
    setWarrantReason("");
    runCheck(checkQ.trim());
  }
  async function serveWarrantMdt(w) {
    if (!(await confirmAction({ title: "Serve warrant?", message: `Mark warrant for ${w.subjectName} as served?`, confirmText: "Serve" }))) return;
    try {
      const d = await j(`/api/cad/warrants/${w._id}/serve`, { method: "POST" });
      if (d.error) return notify(d.error, "error");
      notify(`Warrant served for ${w.subjectName}.`);
      runCheck(checkQ.trim());
    } catch { notify("Could not reach the server.", "error"); }
  }
  async function logArrestMdt() {
    if (div !== "le") return notify("Arrests are logged from Law Enforcement.", "error");
    const charge = arrestCharge.trim();
    if (!charge) return notify("Enter the charge for this arrest.", "error");
    const checkedChar = checkRes?.characters?.[arrestCharIdx] || checkRes?.characters?.[0] || null;
    const subjectName = checkedChar?.name || checkQ.trim();
    if (!subjectName) return notify("Run a record check first \u2014 the arrest uses that subject.", "error");
    const minutes = Math.min(10080, Math.max(0, Number(arrestMins) || 0));
    setArresting(true);
    try {
      const d = await j("/api/cad/arrest", { method: "POST", body: JSON.stringify({ subjectName, charge, minutes, targetDiscordId: checkedChar?.discordId || null }) });
      if (d.error) return notify(d.error, "error");
      MdtSounds.arrest();
      notify(`Arrest logged \u2014 ${subjectName}: ${charge}${minutes > 0 ? ` (${d.sentence?.durationMin || minutes}m jail)` : ""}${d.jailQueued ? ` · in-game :jail x${d.jailQueued} (${d.jailTarget}) queued` : ""}${d.jailSkippedSelf ? " · in-game jail skipped (that's you)" : ""}${minutes > 0 && !d.jailQueued && !d.jailSkippedSelf ? " · in-game jail NOT queued (no Roblox username on file)" : ""}${d.warrantsCleared ? ` \u00b7 ${d.warrantsCleared} warrant(s) cleared` : ""}${d.bountiesPaid ? ` \u00b7 bounty paid $${Number(d.bountyAmount || 0).toLocaleString()}` : ""}.`);
      setArrestCharge(""); setArrestMins("");
      runCheck(subjectName);
    } finally { setArresting(false); }
  }
  async function runCheck(value) {
    const query = String(value ?? checkQ).trim();
    if (!query) return;
    setChecking(true);
    try {
      const d = await j(`/api/cad/check?division=${div}&q=${encodeURIComponent(query)}`);
      if (d.error) return notify(d.error, "error");
      setCheckRes(d);
    } finally { setChecking(false); }
  }
  async function runPlate() {
    if (!plateQ.trim()) return;
    setChecking(true);
    try {
      const d = await j(`/api/cad/check?division=${div}&plate=${encodeURIComponent(plateQ.trim())}`);
      if (d.error) return notify(d.error, "error");
      setCheckRes(d);
    } finally { setChecking(false); }
  }

  async function impoundVehicle(id) {
    const reason = await promptAction({ title: "Impound vehicle?", message: "Record why this vehicle is being impounded.", placeholder: "Reason (e.g. Unregistered / evidence)", confirmText: "Impound", danger: true });
    if (reason === null) return;
    const d = await j(`/api/cad/vehicles/${id}/impound`, { method: "POST", body: JSON.stringify({ reason: String(reason || "").trim() || "Impounded via MDT" }), cadToken: sessionRef.current?.token });
    if (d.error) return notify(d.error, "error");
    notify("Vehicle impounded.");
    runPlate();
  }
  async function releaseVehicle(id) {
    const d = await j(`/api/cad/vehicles/${id}/release`, { method: "POST", body: JSON.stringify({}), cadToken: sessionRef.current?.token });
    if (d.error) return notify(d.error, "error");
    notify("Vehicle released.");
    runPlate();
  }

  const LIC_LABELS_MDT = { drivers: "Driver's License", firearms: "Firearm License", business: "Business License", watercraft: "Watercraft License" };
  async function revokeMdtLicense(c, type, action) {
    const label = LIC_LABELS_MDT[type] || type;
    let reason = null;
    if (action === "confiscate") {
      reason = await promptAction({ title: `Confiscate ${label}?`, message: `Confiscating ${c.name}'s ${label}. Add a reason for the record (optional).`, placeholder: "Reason (optional)", confirmText: "Confiscate", danger: true });
      if (reason === null) return;
    } else if (action === "unconfiscate") {
      if (!(await confirmAction({ title: `Return ${label}?`, message: `This returns ${c.name}'s confiscated ${label}. It will be valid again.`, confirmText: "Return license" }))) return;
    } else if (!(await confirmAction({ title: `Remove ${label}?`, message: `This permanently removes ${c.name}'s ${label}. They will need to apply again.`, confirmText: "Remove license", danger: true }))) return;
    try {
      const d = await j("/api/cad/licenses/revoke", { method: "POST", body: JSON.stringify({ characterId: c._id, type, action, reason: reason || undefined }) });
      if (d.error) return notify(d.error, "error");
      notify(action === "confiscate" ? `${label} confiscated from ${c.name}.` : action === "unconfiscate" ? `${label} returned to ${c.name}.` : `${label} removed from ${c.name}.`);
      runCheck();
    } catch { notify("Could not reach the server.", "error"); }
  }
  const licenseActions = (c) => {
    if (ch?.division !== "le" || !c._id) return null;
    const held = ["drivers", "firearms", "business", "watercraft"].filter((t) => c.licenses?.[t]);
    const confiscated = (c.confiscatedLicenses || []).map((x) => x.type);
    if (!held.length && !confiscated.length) return null;
    return (
      <div className="flex flex-wrap gap-1.5">
        {held.map((t) => (
          <span key={t} className="inline-flex items-center gap-1">
            <button onClick={() => revokeMdtLicense(c, t, "confiscate")} className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-600/20 hover:bg-amber-600/30 active:scale-[0.97] transition-all px-2.5 py-2 font-mono text-[10px] font-extrabold tracking-widest text-amber-100 cursor-pointer"><CreditCard className="w-3.5 h-3.5" /> CONFISCATE {t.toUpperCase()}</button>
            <button onClick={() => revokeMdtLicense(c, t, "remove")} className="inline-flex items-center gap-1 rounded-md border border-red-400/40 bg-red-600/20 hover:bg-red-600/30 active:scale-[0.97] transition-all px-2.5 py-2 font-mono text-[10px] font-extrabold tracking-widest text-red-100 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /> REMOVE {t.toUpperCase()}</button>
          </span>
        ))}
        {confiscated.map((t) => (
          <button key={`uc-${t}`} onClick={() => revokeMdtLicense(c, t, "unconfiscate")} className="inline-flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-600/20 hover:bg-emerald-600/30 active:scale-[0.97] transition-all px-2.5 py-2 font-mono text-[10px] font-extrabold tracking-widest text-emerald-100 cursor-pointer"><CreditCard className="w-3.5 h-3.5" /> RETURN {t.toUpperCase()}</button>
        ))}
      </div>
    );
  };

  const myCall = ch ? calls.find((c) => String(c.assignedCharacterId) === String(ch._id) && c.status !== "closed") : null;
  const attachedCalls = ch ? calls.filter((c) => c.status !== "closed" && (c.attachedUnits || []).some((u) => String(u.characterId) === String(ch._id))) : [];
  const pendingCalls = calls.filter((c) => c.status === "pending" && !c.assignedCharacterId && !(c.attachedUnits || []).some((u) => String(u.characterId) === String(ch?._id)));
  const visibleCalls = calls.filter((c) => c.status !== "closed");
  const unitChars = (access?.characters || []).filter((c) => c.division !== "civ");

  const callDetail = (c) => (
    <div className="mt-2 space-y-1.5 text-[13px] font-mono">
      {c.description && <p className="text-zinc-300">{c.description}</p>}
      {c.subjectName && <p className="text-zinc-400"><span className="font-bold text-zinc-100">SUBJECT:</span> {c.subjectName}</p>}
      {(c.attachedUnits || []).length > 0 && <p className="text-sky-300 text-[12px] font-bold">ATTACHED: {c.attachedUnits.map((u) => `${u.callsign}`).join(" · ")}</p>}
      <p className="text-zinc-500 text-[11px]">CREATED {c.createdAt ? new Date(c.createdAt).toLocaleString() : ""} · {ago(c.createdAt).toUpperCase()}{c.source === "erlc" ? " · ER:LC SYNC" : ""}</p>
      {(c.timeline || []).length > 0 && (
        <div className="border-t border-dashed border-white/10 pt-1.5 space-y-1">
          {[...(c.timeline || [])].slice(-6).map((t, i) => (
            <p key={i} className="text-[11px] text-zinc-400"><span className="text-zinc-600">{t.at ? new Date(t.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}</span> <span className="font-bold text-emerald-300/90">{t.by}</span> - {t.text}</p>
          ))}
        </div>
      )}
    </div>
  );
  const callRow = (c, mine) => (
    <div key={c._id} className={`flex rounded-lg border bg-black/50 overflow-hidden ${mine ? "border-rose-500/50" : "border-white/10"}`}>
      <div className={`w-1.5 shrink-0 ${P_BARS[c.priority] || P_BARS[3]}`} />
      <div className="flex-1 min-w-0 px-3 py-2.5">
        <button type="button" onClick={() => setExpanded(expanded === c._id ? null : c._id)} className="w-full flex items-center gap-2 text-left cursor-pointer">
          <span className={`text-[9px] font-mono font-extrabold px-1.5 py-0.5 rounded-sm border shrink-0 ${P_STYLES[c.priority] || P_STYLES[3]}`}>{P_LABELS[c.priority] || "P3"}</span>
          <span className="flex-1 min-w-0">
            <span className="block text-white text-sm font-extrabold truncate tracking-wide">{c.type}</span>
            <span className="block text-zinc-500 text-[11px] font-mono truncate"><MapPin className="w-3 h-3 inline -mt-0.5" /> {(c.location || "NO LOCATION").toUpperCase()} · {ago(c.createdAt).toUpperCase()}{c.assignedCallsign ? ` · UNIT ${c.assignedCallsign}` : ""}</span>
          </span>
          <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-sm border shrink-0 ${S_STYLES[c.status] || S_STYLES.pending}`}>{S_LABELS[c.status] || c.status}</span>
          <ChevronDown className={`w-4 h-4 text-zinc-500 shrink-0 transition-transform ${expanded === c._id ? "rotate-180" : ""}`} />
        </button>
        {!mine && c.status !== "closed" && String(c.assignedCharacterId || "") !== String(ch._id) && (
          (c.attachedUnits || []).some((u) => String(u.characterId) === String(ch._id)) ? (
            <div className="flex items-center gap-2 mt-2">
              <span className="text-[9px] font-mono font-extrabold tracking-widest px-1.5 py-1 rounded-sm border border-sky-500/50 bg-sky-500/15 text-sky-200">ATTACHED</span>
              <button disabled={busy === String(c._id)} onClick={() => patchCall(c._id, { detach: true }, "Detached from call.")} className="inline-flex items-center min-h-11 rounded-md border border-white/15 bg-white/5 hover:bg-white/10 active:scale-[0.97] transition-all px-2.5 py-1.5 font-mono text-[10px] font-extrabold tracking-widest text-zinc-200 disabled:opacity-50 cursor-pointer">DETACH</button>
              <button onClick={() => { const open = reportOpen !== c._id; setReportOpen(open ? c._id : null); if (open) loadCallReports(c._id); }} className="inline-flex items-center gap-1 rounded-md border border-rose-400/40 bg-rose-600/20 hover:bg-rose-600/30 active:scale-[0.97] transition-all px-2.5 py-1.5 font-mono text-[10px] font-extrabold tracking-widest text-rose-100 cursor-pointer"><FileText className="w-3 h-3" /> REPORT</button>
            </div>
          ) : (
            <div className="mt-2">
              <button disabled={busy === String(c._id)} onClick={() => patchCall(c._id, { attach: true }, "Attached to this call - see ATTACHED TO in the unit column.")} className="inline-flex items-center gap-1.5 rounded-md border border-sky-400/40 bg-sky-600/20 hover:bg-sky-600/30 active:scale-[0.97] transition-all px-2.5 py-1.5 font-mono text-[10px] font-extrabold tracking-widest text-sky-100 disabled:opacity-50 cursor-pointer"><Link2 className="w-3 h-3" /> ATTACH TO CALL</button>
            </div>
          )
        )}
        {expanded === c._id && callDetail(c)}
      </div>
    </div>
  );
  const tile = (label, value, tone = "text-white") => (
    <div className="border border-white/10 bg-black/50 rounded-lg py-2.5 px-1 text-center">
      <p className="font-mono text-[8px] tracking-[0.18em] text-zinc-500 font-bold">{label}</p>
      <p className={`font-mono text-lg font-extrabold leading-tight ${tone}`}>{value}</p>
    </div>
  );
  const licenseLine = (c) => (
    <p className="text-[11px] text-zinc-500">
      {c.robloxUsername ? `Roblox: ${c.robloxUsername} · ` : ""}Licenses - Driver: <span className={c.licenses?.drivers ? "text-emerald-300 font-bold" : "text-red-300 font-bold"}>{c.licenses?.drivers ? "Valid" : "None"}</span> · Firearms: <span className={c.licenses?.firearms ? "text-emerald-300 font-bold" : "text-red-300 font-bold"}>{c.licenses?.firearms ? "Valid" : "None"}</span> · Business: <span className={c.licenses?.business ? "text-emerald-300 font-bold" : "text-red-300 font-bold"}>{c.licenses?.business ? "Valid" : "None"}</span> · Watercraft: <span className={c.licenses?.watercraft ? "text-emerald-300 font-bold" : "text-red-300 font-bold"}>{c.licenses?.watercraft ? "Valid" : "None"}</span> {(c.confiscatedLicenses || []).map((x) => <span key={x.type} className="ml-1.5 text-[10px] font-bold rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/40 px-1.5 py-0.5 uppercase">Confiscated · {x.type}</span>)}
    </p>
  );
  const renderChar = (c, i) => (
    <div key={i} className="bg-black/40 border border-white/10 rounded-md px-3 py-2">
      <p className="text-white font-bold text-[13px]">{c.name} <span className="text-zinc-500 font-semibold">· {c.callsign} · {(c.divisions || [c.division]).map((d) => DIV_LABELS[d] || d).join(" · ")}</span></p>
      {licenseLine(c)}
      {licenseActions(c)}
      {(c.characters || []).length > 1 && (
        <p className="text-[10px] text-zinc-600 mt-0.5">{c.characters.map((x) => `${DIV_LABELS[x.division] || x.division} ${x.callsign}${x.isMirror ? " (civilian mirror)" : ""}`).join(" · ")}</p>
      )}
    </div>
  );
  const renderOwnerChar = (c, i) => {
    const r = c.records || {};
    const hasRec = (r.warrants || []).length || (r.bolos || []).length || (r.bans || []).length || (r.sentences || []).length || (r.arrests || []).length || (r.calls || []).length;
    return (
      <div key={i} className="bg-black/40 border border-sky-500/25 rounded-md px-3 py-2.5 space-y-2">
        <div>
          <p className="text-[9px] font-extrabold tracking-[0.2em] text-sky-300">{c.division === "civ" ? "CIVILIAN CHARACTER FOUND" : `${(DIV_LABELS[c.division] || c.division || "").toUpperCase()} CHARACTER FOUND`}</p>
          <p className="text-white font-bold text-[14px] mt-0.5">{c.name} <span className="text-zinc-500 font-semibold">· {c.callsign} · {DIV_LABELS[c.division] || c.division}{c.job ? ` · ${c.job}` : ""}</span></p>
          {licenseLine(c)}
          {licenseActions(c)}
          <p className="text-[10px] text-zinc-600 mt-0.5">CAD LINKED: <span className={c.discordId ? "text-emerald-300 font-bold" : "text-zinc-500 font-bold"}>{c.discordId ? "YES" : "NO"}</span></p>
        </div>
        {!hasRec ? (
          <p className="text-emerald-300/90 text-[11px] font-bold tracking-widest border border-emerald-500/25 bg-emerald-500/10 rounded-md px-2.5 py-1.5">NO RECORDS ON FILE - NO ACTIVE WARRANTS, BOLOS OR SENTENCES.</p>
        ) : (
          <div className="space-y-2">
            {(r.warrants || []).map((w, ix) => (
              <p key={`w${ix}`} className="bg-red-500/10 border border-red-500/30 rounded-md px-2.5 py-1.5 text-red-100 text-[12px] font-semibold">
                WARRANT - {w.subjectName}{w.reason ? `: ${w.reason}` : ""}{w.division ? <span className="block text-[10px] text-red-300/80 font-normal">{DIV_LABELS[w.division] || w.division}{w.issuedByName ? ` · by ${w.issuedByName}` : ""}{w.expiresAt ? ` · expires ${new Date(w.expiresAt).toLocaleDateString()}` : ""}{w.hearingAt ? ` · hearing ${new Date(w.hearingAt).toLocaleString()}` : ""}</span> : null}
              </p>
            ))}
            {(r.bolos || []).map((b, ix) => (
              <p key={`b${ix}`} className="bg-red-500/10 border border-red-500/30 rounded-md px-2.5 py-1.5 text-red-100 text-[12px] font-semibold">BOLO - {b.name}{b.reason ? `: ${b.reason}` : ""}{b.issuedByName ? <span className="block text-[10px] text-red-300/80 font-normal">by {b.issuedByName}</span> : null}</p>
            ))}
            {(r.bans || []).map((b, ix) => (
              <p key={`ban${ix}`} className="bg-red-500/10 border border-red-500/40 rounded-md px-2.5 py-1.5 text-red-100 text-[12px] font-semibold">ER:LC BAN - {b.name}{b.reason ? `: ${b.reason}` : ""}</p>
            ))}
            {(r.sentences || []).length > 0 && (
              <div className="space-y-1">
                <p className="text-zinc-400 text-[9px] font-extrabold tracking-[0.2em]">COURT SENTENCES</p>
                {r.sentences.slice(0, 5).map((s, ix) => <p key={`s${ix}`} className="bg-black/40 border border-white/10 rounded-md px-2.5 py-1.5 text-[12px] text-zinc-200">{s.charge} <span className="text-zinc-500">· {s.status} · {s.durationMin} min{s.createdAt ? ` · ${new Date(s.createdAt).toLocaleDateString()}` : ""}</span></p>)}
              </div>
            )}
            {(r.arrests || []).length > 0 && (
              <div className="space-y-1">
                <p className="text-zinc-400 text-[9px] font-extrabold tracking-[0.2em]">ARREST HISTORY</p>
                {r.arrests.slice(0, 5).map((a, ix) => <p key={`a${ix}`} className="bg-black/40 border border-white/10 rounded-md px-2.5 py-1.5 text-[12px] text-zinc-200">{a.mugshotUrl ? <img src={a.mugshotUrl} alt="" className="inline-block w-6 h-6 rounded object-cover align-middle mr-1.5 border border-white/20" /> : null}{a.charge} <span className="text-zinc-500">· {a.minutes > 0 ? `${a.minutes}m jail` : "log only"}{a.arrestedByName ? ` \u00b7 by ${a.arrestedByName}` : ""}{a.createdAt ? ` \u00b7 ${new Date(a.createdAt).toLocaleDateString()}` : ""}</span></p>)}
              </div>
            )}
            {(r.calls || []).length > 0 && (
              <div className="space-y-1">
                <p className="text-zinc-400 text-[9px] font-extrabold tracking-[0.2em]">RECENT CALLS INVOLVING THEM</p>
                {r.calls.slice(0, 5).map((call) => <p key={call._id} className="bg-black/40 border border-white/10 rounded-md px-2.5 py-1.5 text-[12px] text-zinc-200">{call.type} <span className="text-zinc-500">· {call.location || ""} · {S_LABELS[call.status] || call.status} · {ago(call.createdAt)}</span></p>)}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };
  const renderReportBlock = (call) => {
    const draft = reportDrafts[call._id] || { title: "", outcome: "Cleared", body: "" };
    const reports = reportsByCall[call._id];
    const upd = (patch) => setReportDrafts((p) => ({ ...p, [call._id]: { ...draft, ...patch } }));
    return (
      <div className="mt-2.5">
        <button onClick={() => { const open = reportOpen !== call._id; setReportOpen(open ? call._id : null); if (open) loadCallReports(call._id); }} className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 active:scale-[0.98] transition-all font-mono text-[11px] font-extrabold tracking-[0.2em] text-zinc-100 cursor-pointer">
          <FileText className="w-4 h-4 text-rose-400" /> {reportOpen === call._id ? "HIDE REPORTS" : "REPORTS / WRITE REPORT"}
        </button>
        {reportOpen === call._id && (
          <div className="mt-2 space-y-2 rounded-lg border border-white/10 bg-black/50 p-3">
            <div className="flex gap-2">
              <input value={draft.title} onChange={(e) => upd({ title: e.target.value })} maxLength={120} placeholder="TITLE (OPTIONAL)" className={`${INPUT} flex-1 min-w-0 uppercase placeholder:normal-case`} />
              <Select value={draft.outcome} onChange={(v) => upd({ outcome: v })} className="rounded-lg bg-black/60 border border-white/15 px-2 py-2 text-white text-sm font-mono shrink-0 cursor-pointer">
                {REPORT_OUTCOMES.map((o) => <option key={o} value={o}>{o.toUpperCase()}</option>)}
              </Select>
            </div>
            <textarea value={draft.body} onChange={(e) => upd({ body: e.target.value })} rows={4} maxLength={4000} placeholder="WRITE THE REPORT - what happened, who, what you did..." className={`${INPUT} resize-y uppercase placeholder:normal-case`} />
            <button disabled={busy === `rep-${call._id}` || !draft.body.trim()} onClick={() => submitReport(call)} className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-lg border-2 border-rose-400/50 bg-rose-600 hover:bg-rose-500 active:scale-[0.98] transition-all text-white font-mono font-extrabold tracking-[0.2em] text-[12px] disabled:opacity-50 cursor-pointer"><FileText className="w-4 h-4" /> {busy === `rep-${call._id}` ? "FILING..." : "FILE REPORT"}</button>
            {reports === undefined ? (
              <p className="font-mono text-zinc-600 text-[11px] tracking-widest pt-1">LOADING REPORTS...</p>
            ) : reports.length === 0 ? (
              <p className="text-zinc-500 text-[12px] italic pt-1">No reports on this call yet - yours will show here.</p>
            ) : reports.map((r) => (
              <div key={r._id} className="rounded-md border border-white/10 bg-black/40 px-3 py-2">
                <p className="text-white font-bold text-[13px]">{r.title}{r.outcome ? <span className="ml-2 text-[9px] font-mono font-extrabold px-1.5 py-0.5 rounded-sm border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 align-middle">{r.outcome.toUpperCase()}</span> : null}</p>
                <p className="text-zinc-500 text-[10px] font-mono">{r.callsign} · {r.name} · {r.createdAt ? new Date(r.createdAt).toLocaleString() : ""}</p>
                <p className="text-zinc-300 text-[12px] whitespace-pre-wrap mt-1 leading-relaxed">{r.body}</p>
                {r.canDelete && <button onClick={() => deleteReport(call, r)} className="inline-flex items-center gap-1 mt-1.5 text-[10px] font-bold tracking-widest text-red-300 hover:text-red-200 cursor-pointer"><Trash2 className="w-3 h-3" /> DELETE</button>}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };
  const screw = "absolute w-2.5 h-2.5 rounded-full bg-zinc-600 border border-zinc-500 shadow-inner z-30";

  const serverDown = serverUp === false;

  const statusBar = (
    <div className="flex items-center gap-2 border-b border-white/10 pb-2.5 font-mono">
      <span className="text-[11px] font-extrabold tracking-[0.22em] text-emerald-300/90">MDT-07</span>
      <span className="text-[10px] tracking-widest text-zinc-500 hidden md:inline">{ch ? (DIV_LABELS[div] || div || "").toUpperCase() : "FIELD TERMINAL"}</span>
      {sess && <span className={`hidden sm:inline-flex items-center gap-1 text-[9px] font-bold tracking-widest border rounded-sm px-1.5 py-0.5 ${serverDown ? "text-red-300 border-red-500/50 bg-red-500/10" : "text-zinc-400 border-white/10"}`}>{serverDown ? "ER:LC OFFLINE" : `${sess.players} IN-GAME · ${sess.queue} QUEUE`}</span>}
      <MdtClock lastSync={lastSync} />
      <Signal className="w-3.5 h-3.5 text-zinc-400" />
      <BatteryFull className="w-4 h-4 text-zinc-400" />
    </div>
  );

  return (
    <div className="min-h-[88vh] px-0 sm:px-1.5 sm:px-3 py-0 sm:py-2 sm:py-5" style={{ background: "radial-gradient(1100px 500px at 50% -10%, rgba(59,130,246,0.18), transparent 60%), radial-gradient(800px 420px at 50% 115%, rgba(30,64,175,0.12), transparent 60%), radial-gradient(600px 300px at 80% 20%, rgba(239,68,68,0.06), transparent 50%)" }}>
      <div className="relative w-full max-w-[1480px] mx-auto rounded-none sm:rounded-[18px] sm:rounded-[28px] border-0 sm:border-[6px] sm:border-[10px] border-zinc-800 bg-zinc-900 shadow-[0_35px_90px_-18px_rgba(0,0,0,0.95)] flex flex-col lg:h-[calc(100dvh-9rem)]">
        <span className={`${screw} top-1.5 left-1.5`} /><span className={`${screw} top-1.5 right-1.5`} /><span className={`${screw} bottom-1.5 left-1.5`} /><span className={`${screw} bottom-1.5 right-1.5`} />
        <div className="relative overflow-hidden rounded-[12px] sm:rounded-[17px] bg-[#05080a] flex flex-col flex-1 min-h-0">
          <div className="pointer-events-none absolute inset-0 z-20 opacity-[0.55]" style={{ backgroundImage: "repeating-linear-gradient(0deg, rgba(255,255,255,0.018) 0px, rgba(255,255,255,0.018) 1px, transparent 1px, transparent 3px)" }} />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-40 z-10 bg-gradient-to-b from-white/[0.07] to-transparent" />
          {serverDown && session && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-[2px] p-4">
              <div className="max-w-md text-center space-y-3">
                <span className="inline-block w-3 h-3 rounded-full bg-red-500 animate-pulse" />
                <p className="font-mono text-red-300 text-lg font-extrabold tracking-[0.3em]">ER:LC SERVER OFFLINE</p>
                <p className="text-zinc-300 text-sm leading-relaxed">The CAD is paused while the in-game server is down. All active calls have been reset - dispatch resumes automatically when the server is back.</p>
                <button onClick={logout} className="rounded-lg border border-white/25 bg-white/5 hover:bg-white/10 px-4 py-2 font-mono text-[11px] font-extrabold tracking-[0.25em] text-zinc-200 cursor-pointer">SIGN OUT</button>
              </div>
            </div>
          )}
          <div className="relative z-0 p-2.5 sm:p-4 space-y-3 flex flex-col flex-1 min-h-0">
            {statusBar}

            <details className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2">
              <summary className="cursor-pointer text-[11px] font-extrabold tracking-widest text-emerald-300">ON DUTY ({onDuty.length})</summary>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {onDuty.map((u) => (
                  <span key={u.discordId} className="text-[10px] font-bold rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-2 py-0.5">{u.callsign ? `${u.callsign} · ` : ""}{u.name}{u.division ? ` · ${u.division.toUpperCase()}` : ""}</span>
                ))}
                {onDuty.length === 0 && <span className="text-zinc-500 text-[11px] italic">No units on duty.</span>}
              </div>
            </details>

            {loading ? (
              <div className="py-24 flex-1 flex flex-col items-center justify-center gap-3 text-zinc-400">
                <Radio className="w-10 h-10 animate-pulse text-emerald-400" />
                <p className="font-mono text-xs tracking-[0.3em]">BOOTING MDT...</p>
              </div>
            ) : !session ? (
              <div className="w-full max-w-md mx-auto flex-1 flex flex-col justify-center py-6 space-y-3">
                <div className="text-center space-y-1.5 pb-2">
                  <div className="w-16 h-16 mx-auto rounded-xl bg-rose-500/10 border-2 border-rose-500/30 flex items-center justify-center">
                    <Radio className="w-8 h-8 text-rose-400" />
                  </div>
                  <h1 className="text-white text-2xl font-extrabold tracking-[0.18em] font-mono">MDT-07</h1>
                  <p className={sectorLabel()}>Mobile Data Terminal · Unit Sign-In</p>
                </div>
                {access && unitChars.length === 0 ? (
                  <p className="font-mono text-zinc-400 text-[13px] leading-relaxed border border-white/10 bg-black/50 rounded-lg p-4">
                    &gt; NO UNIT CHARACTER ON ACCOUNT.<br />Create an LE / FD / DOT character on the <Link href="/cad" className="text-rose-300 font-bold hover:underline">CAD Board</Link> first.
                  </p>
                ) : (
                  <>
                    <div>
                      <p className={sectorLabel()}>Select Unit</p>
                      <Select value={loginCharId} onChange={(v) => setLoginCharId(v)} className={`${INPUT} mt-1`}>
                        <option value="">- PICK UNIT -</option>
                        {unitChars.map((c) => <option key={c._id} value={c._id}>{c.callsign} · {c.name} ({DIV_LABELS[c.division] || c.division})</option>)}
                      </Select>
                    </div>
                    <div>
                      <p className={sectorLabel()}>PIN Code</p>
                      <input value={loginPin} onChange={(e) => setLoginPin(e.target.value.replace(/[^\d]/g, "").slice(0, 8))} onKeyDown={(e) => { if (e.key === "Enter") loginCharacter(); }} type="password" inputMode="numeric" placeholder="••••" className={`${INPUT} mt-1 text-center text-lg tracking-[0.5em]`} />
                    </div>
                    <button onClick={loginCharacter} disabled={loggingIn} className="w-full h-12 rounded-lg border-2 border-emerald-400/60 bg-emerald-500/15 hover:bg-emerald-500/25 active:scale-[0.98] transition-all text-emerald-200 font-mono font-extrabold tracking-[0.25em] text-sm disabled:opacity-50 cursor-pointer">{loggingIn ? "SIGNING IN..." : "SIGN IN ▸"}</button>
                    <p className="text-zinc-600 text-[10px] font-mono text-center tracking-widest">SAME CHARACTER + PIN AS CAD · SESSION 12H</p>
                  </>
                )}
              </div>
            ) : div === "civ" ? (
              <div className="w-full max-w-xl mx-auto flex-1 flex flex-col justify-center py-6">
                <div className="font-mono text-zinc-400 text-[13px] leading-relaxed border border-white/10 bg-black/50 rounded-lg p-5">
                  &gt; CIVILIAN PROFILE LOADED.<br /><br />MDT is for LE / FD / DOT units on duty. Sign out and pick a unit character, or manage civilian life on the <Link href="/cad" className="text-rose-300 font-bold hover:underline">CAD Board</Link>.
                </div>
              </div>
            ) : (
              <div className="flex flex-col flex-1 min-h-0 gap-3">
                {depList.filter((d) => d.status === "active").length > 0 && (
                  <div className="space-y-2">
                    <p className={sectorLabel("!text-red-300/90")}>Active {(DIV_LABELS[div] || div || "").toUpperCase()} Deployment</p>
                    {depList.filter((d) => d.status === "active").map((dep) => {
                      return (
                        <div key={dep._id} className="flex flex-wrap items-center gap-3 rounded-lg border-2 border-red-500/40 bg-red-950/30 px-3.5 py-2.5">
                          <Megaphone className="w-5 h-5 text-red-300 shrink-0" />
                          <div className="flex-1 min-w-[180px]">
                            <p className="text-white font-extrabold tracking-wide">{dep.title}{dep.location ? <span className="text-zinc-300 font-semibold"> - {dep.location}</span> : null}</p>
                            <p className="text-zinc-400 text-[11px] font-mono">BY {(dep.issuedByCallsign ? `${dep.issuedByCallsign} · ` : "")}{String(dep.issuedByName || "").toUpperCase()} · {ago(dep.createdAt).toUpperCase()}{dep.requestedCount ? ` · ${dep.requestedCount} REQUESTED` : ""}</p>
                            {dep.details && <p className="text-zinc-300 text-[12px] mt-0.5">{dep.details}</p>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)_340px] gap-3 flex-1 min-h-0">
                  <div className="space-y-3 min-h-0 lg:overflow-y-auto lg:pr-1">
                    <div className="flex items-center gap-3">
                      <span className="w-12 h-12 rounded-lg bg-rose-500/10 border-2 border-rose-500/40 flex items-center justify-center shrink-0">
                        <DivIcon className="w-6 h-6 text-rose-400" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <h1 className="text-white text-2xl font-extrabold font-mono leading-none tracking-wide truncate">{ch.callsign}</h1>
                        <p className="text-zinc-400 text-[12px] font-mono truncate mt-1">{ch.name.toUpperCase()}</p>
                      </div>
                      <button onClick={sendPanic} disabled={busy === "panic"} className="inline-flex items-center gap-1.5 rounded-lg border-2 border-red-300/60 bg-red-600 hover:bg-red-500 active:scale-[0.96] transition-all px-3 py-2.5 font-mono text-sm font-extrabold tracking-widest text-white disabled:opacity-50 cursor-pointer shrink-0 shadow-[0_0_18px_rgba(220,38,38,0.35)]">
                        <Siren className="w-4 h-4" />
                      </button>
                      <button onClick={toggleVoice} title={voiceOn ? "Mute voice dispatch" : "Read new calls out loud"} className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2.5 text-sm ${voiceOn ? "border-rose-500/50 bg-rose-500/15 text-rose-200" : "border-zinc-700 bg-zinc-800/70 text-zinc-200 hover:bg-zinc-800"}`}>
                        {voiceOn ? "🔊" : "🔇"} Voice
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-widest">
                        <span className={`w-2 h-2 rounded-full ${ch.available ? "bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.9)]" : "bg-red-400"}`} />
                        <span className={ch.available ? "text-emerald-300" : "text-red-300"}>{ch.available ? `IN SERVICE${ch.availableSince ? ` · ${ago(ch.availableSince).toUpperCase()}` : ""}` : "OFF DUTY"}</span>
                      </span>
                      <button onClick={logout} title="Sign out - returns to the unit login screen to switch character" className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 font-mono text-[10px] font-extrabold tracking-widest text-zinc-300 hover:text-rose-200 hover:border-rose-500/40 active:scale-[0.97] transition-all cursor-pointer ml-auto shrink-0"><LogOut className="w-3 h-3" /> SIGN OUT</button>
                    </div>
                    <button onClick={toggleAvailability} disabled={busy === "avail"} className={`w-full h-12 rounded-lg border-2 font-mono font-extrabold tracking-[0.22em] text-[12px] inline-flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer ${ch.available ? "border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10" : "border-emerald-400/60 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"}`}>
                      <Power className="w-4 h-4" /> {busy === "avail" ? "..." : ch.available ? "GO OFF DUTY · 10-7" : "GO IN SERVICE · 10-8"}
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      {tile("BOARD", visibleCalls.length)}
                      {tile("QUEUE", pendingCalls.length, pendingCalls.length > 0 ? "text-amber-300" : "text-white")}
                      {tile("ASSIGNED", myCall ? "1" : "-", myCall ? "text-rose-300" : "text-white")}
                      {tile("IN-GAME", sess ? sess.players : "-")}
                    </div>
                    {!myCall && (
                      <div className="rounded-lg border border-white/10 bg-black/50 px-3.5 py-3 font-mono text-[12px] leading-relaxed text-zinc-400">
                        <p><span className="text-emerald-300">&gt;</span> {ch.available ? "AWAITING DISPATCH" : "UNIT OFF DUTY"} <span className="inline-block w-2 h-3.5 bg-emerald-400 animate-pulse align-middle ml-0.5" /></p>
                        <p className="text-zinc-500 text-[11px] mt-1">{ch.available ? "DISPATCH AUTO-ASSIGNS PENDING CALLS WHILE YOU'RE IN SERVICE - OR TAKE ONE FROM THE QUEUE." : "TAP GO IN SERVICE (10-8) TO START TAKING CALLS."}</p>
                      </div>
                    )}
                    {attachedCalls.length > 0 && (
                      <div className="space-y-2">
                        <p className={sectorLabel("!text-sky-300/90")}>Attached To ({attachedCalls.length})</p>
                        {attachedCalls.map((c) => (
                          <div key={c._id} className="rounded-lg border border-sky-500/30 bg-sky-950/20 px-3 py-2.5">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 min-w-0">
                                <p className="text-white font-bold text-sm truncate tracking-wide">{c.type}</p>
                                <p className="text-zinc-500 text-[11px] font-mono truncate">{(c.location || "NO LOCATION").toUpperCase()} · {S_LABELS[c.status] || c.status}{c.assignedCallsign ? ` · PRIMARY ${c.assignedCallsign}` : ""}</p>
                              </div>
                              <button disabled={busy === String(c._id)} onClick={() => patchCall(c._id, { detach: true }, "Detached from call.")} className="inline-flex items-center min-h-11 rounded-md border border-white/15 bg-white/5 hover:bg-white/10 active:scale-[0.97] transition-all px-2.5 py-2 font-mono text-[10px] font-extrabold tracking-widest text-zinc-200 disabled:opacity-50 cursor-pointer shrink-0">DETACH</button>
                            </div>
                            {renderReportBlock(c)}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3 min-w-0 flex flex-col min-h-0 h-full">
                    {myCall && (
                      <div className="rounded-xl border-2 border-rose-500/50 bg-rose-950/25 overflow-hidden">
                        <div className="flex items-center gap-2 px-3.5 py-2 bg-rose-500/15 border-b border-rose-500/30">
                          <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
                          <p className="font-mono text-[10px] font-extrabold tracking-[0.25em] text-rose-200 flex-1">ACTIVE INCIDENT</p>
                          <span className={`text-[9px] font-mono font-extrabold px-1.5 py-0.5 rounded-sm border ${P_STYLES[myCall.priority] || P_STYLES[3]}`}>{P_LABELS[myCall.priority] || "P3"}</span>
                          <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-sm border ${S_STYLES[myCall.status] || S_STYLES.pending}`}>{S_LABELS[myCall.status] || myCall.status}</span>
                        </div>
                        <div className="p-3.5 space-y-3">
                          <div>
                            <h2 className="text-white text-2xl font-extrabold tracking-wide leading-tight">{myCall.type}</h2>
                            <p className="text-zinc-200 text-sm font-mono mt-1 flex items-center gap-1.5"><MapPin className="w-4 h-4 text-rose-400 shrink-0" /> {(myCall.location || "NO LOCATION GIVEN").toUpperCase()}</p>
                          </div>
                          {callDetail(myCall)}
                          <div className="pt-1">
                            {myCall.status === "dispatched" && (
                              <button disabled={busy === String(myCall._id)} onClick={() => patchCall(myCall._id, { status: "enroute" }, "10-19 - enroute to the call.")} className="w-full h-14 inline-flex items-center justify-center gap-2 rounded-lg border-2 border-purple-300/50 bg-purple-600 hover:bg-purple-500 text-white font-mono font-extrabold tracking-[0.2em] text-base disabled:opacity-50 cursor-pointer active:scale-[0.98] transition-all"><Navigation className="w-5 h-5" /> EN ROUTE · 10-19</button>
                            )}
                            {myCall.status === "enroute" && (
                              <button disabled={busy === String(myCall._id)} onClick={() => patchCall(myCall._id, { status: "onscene" }, "On scene.")} className="w-full h-14 inline-flex items-center justify-center gap-2 rounded-lg border-2 border-emerald-300/50 bg-emerald-600 hover:bg-emerald-500 text-white font-mono font-extrabold tracking-[0.2em] text-base disabled:opacity-50 cursor-pointer active:scale-[0.98] transition-all"><MapPin className="w-5 h-5" /> ON SCENE · 10-23</button>
                            )}
                            {myCall.status === "onscene" && (
                              <button disabled={busy === String(myCall._id)} onClick={async () => { if (await confirmAction({ title: "Clear this call?", message: `${myCall.type} at ${myCall.location || "no location"} will close and leave the board.`, confirmText: "Clear call" })) patchCall(myCall._id, { status: "closed" }, "Call cleared (10-8 available)."); }} className="w-full h-14 inline-flex items-center justify-center gap-2 rounded-lg border-2 border-white/25 bg-zinc-700 hover:bg-zinc-600 text-white font-mono font-extrabold tracking-[0.2em] text-base disabled:opacity-50 cursor-pointer active:scale-[0.98] transition-all"><Flag className="w-5 h-5" /> CLEAR CALL · 10-8</button>
                            )}
                            {myCall.status === "pending" && (
                              <button disabled={busy === String(myCall._id)} onClick={() => patchCall(myCall._id, { status: "dispatched" }, "Dispatched to you.")} className="w-full h-12 inline-flex items-center justify-center gap-2 rounded-lg border-2 border-blue-300/50 bg-blue-600 hover:bg-blue-500 text-white font-mono font-extrabold tracking-[0.2em] text-sm disabled:opacity-50 cursor-pointer">MARK DISPATCHED</button>
                            )}
                          </div>
                          <div className="flex gap-2">
                            <input value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && noteDraft.trim()) { patchCall(myCall._id, { note: noteDraft.trim() }, "Note added to call timeline."); setNoteDraft(""); } }} placeholder="ADD TIMELINE NOTE..." maxLength={300} className={`${INPUT} flex-1 uppercase placeholder:normal-case`} />
                            <button disabled={!noteDraft.trim() || busy === String(myCall._id)} onClick={() => { patchCall(myCall._id, { note: noteDraft.trim() }, "Note added to call timeline."); setNoteDraft(""); }} className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 active:scale-[0.97] transition-all px-3 font-mono text-[11px] font-bold tracking-widest text-zinc-200 disabled:opacity-40 cursor-pointer shrink-0"><StickyNote className="w-4 h-4" /> LOG</button>
                          </div>
                          {renderReportBlock(myCall)}
                        </div>
                      </div>
                    )}
                    <div className="space-y-2 flex flex-col flex-1 min-h-0">
                      <p className={sectorLabel()}>{(DIV_LABELS[div] || div || "").toUpperCase()} Board ({visibleCalls.length} Active)</p>
                      <div className="space-y-2 flex-1 min-h-[140px] max-lg:max-h-[42vh] overflow-y-auto pr-1">
                        {visibleCalls.length === 0 ? (
                          <p className="font-mono text-zinc-600 text-[12px] border border-dashed border-white/10 rounded-lg px-3.5 py-6 text-center tracking-widest">&gt; NO ACTIVE CALLS ON BOARD_</p>
                        ) : visibleCalls.map((c) => callRow(c, String(c.assignedCharacterId) === String(ch._id)))}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 min-w-0 flex flex-col min-h-0 h-full">
                    <div className="space-y-2">
                      <p className={sectorLabel(pendingCalls.length > 0 ? "!text-amber-300/90" : "")}>Unassigned Queue ({pendingCalls.length})</p>
                      {pendingCalls.length === 0 ? (
                        <p className="font-mono text-zinc-600 text-[11px] border border-dashed border-white/10 rounded-lg px-3.5 py-4 text-center tracking-widest">&gt; QUEUE CLEAR_</p>
                      ) : pendingCalls.map((c) => (
                        <div key={c._id} className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/5 overflow-hidden">
                          <div className={`w-1.5 self-stretch shrink-0 ${P_BARS[c.priority] || P_BARS[3]}`} />
                          <div className="flex-1 min-w-0 py-2.5">
                            <p className="text-white text-sm font-extrabold truncate tracking-wide">{c.type} <span className={`text-[9px] font-mono font-extrabold px-1 py-0.5 rounded-sm border align-middle ${P_STYLES[c.priority] || P_STYLES[3]}`}>{P_LABELS[c.priority] || "P3"}</span></p>
                            <p className="text-zinc-500 text-[11px] font-mono truncate">{(c.location || "NO LOCATION").toUpperCase()} · {ago(c.createdAt).toUpperCase()}</p>
                          </div>
                          <button disabled={busy === String(c._id)} onClick={() => patchCall(c._id, { assignedCharacterId: String(ch._id) }, "Call assigned to you - it's dispatched now.")} className="mr-2.5 inline-flex items-center justify-center min-h-11 rounded-md border-2 border-rose-400/50 bg-rose-600 hover:bg-rose-500 text-white font-mono text-[11px] font-extrabold tracking-widest px-3 py-2.5 shrink-0 disabled:opacity-50 cursor-pointer active:scale-[0.96] transition-all">TAKE CALL</button>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-lg border border-white/10 bg-black/50 p-3.5 space-y-3 flex flex-col flex-1 min-h-0">
                      <h3 className="text-white font-extrabold font-mono text-sm tracking-[0.18em] flex items-center gap-1.5"><UserSearch className="w-4 h-4 text-rose-400" /> RECORD QUERY</h3>
                      <div className="flex gap-2">
                        <input value={checkQ} onChange={(e) => setCheckQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") runCheck(); }} placeholder="Name, callsign or Roblox username..." maxLength={80} className={`${INPUT} flex-1 min-w-0`} />
                        <button onClick={() => runCheck()} disabled={checking || !checkQ.trim()} className="inline-flex items-center gap-1.5 rounded-lg border-2 border-rose-400/50 bg-rose-600 hover:bg-rose-500 active:scale-[0.97] transition-all text-white font-mono text-sm font-extrabold tracking-widest px-3.5 disabled:opacity-50 cursor-pointer shrink-0"><Search className="w-4 h-4" /> {checking ? "..." : "RUN"}</button>
                      </div>
                      <div className="flex gap-2">
                        <input value={plateQ} onChange={(e) => setPlateQ(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === "Enter") runPlate(); }} placeholder="LICENSE PLATE - e.g. ABC-123" maxLength={20} className={`${INPUT} flex-1 min-w-0 uppercase placeholder:normal-case tracking-widest`} />
                        <button onClick={runPlate} disabled={checking || !plateQ.trim()} className="inline-flex items-center gap-1.5 rounded-lg border-2 border-sky-400/50 bg-sky-600/80 hover:bg-sky-500 active:scale-[0.97] transition-all text-white font-mono text-sm font-extrabold tracking-widest px-3.5 disabled:opacity-50 cursor-pointer shrink-0"><Car className="w-4 h-4" /> {checking ? "..." : "PLATE"}</button>
                      </div>
                      <p className="text-zinc-600 text-[10px] font-mono tracking-widest">PLATES MATCH VEHICLES CURRENTLY SPAWNED IN-GAME (ER:LC).</p>
                      {checkRes && (
                        <div className="space-y-3 text-sm font-mono flex-1 min-h-[140px] max-lg:max-h-[38vh] overflow-y-auto pr-1">
                          {Array.isArray(checkRes.vehicles) && (
                            <div className="space-y-2">
                              <p className="text-sky-300 text-[10px] font-extrabold tracking-[0.2em]">VEHICLE - PLATE MATCH</p>
                              {checkRes.vehicles.length === 0 ? (
                                <p className="text-zinc-500 text-[12px] italic">No vehicle currently spawned with plate "{checkRes.plateQuery}". Plates only exist while the vehicle is in-game.</p>
                              ) : checkRes.vehicles.map((v, i) => (
                                <div key={i} className="bg-black/40 border border-sky-500/30 rounded-md px-3 py-2.5">
                                  <div className="flex items-center gap-2.5">
                                    <span className="inline-block w-7 h-7 rounded-md border border-white/25 shrink-0" style={{ backgroundColor: /^#[0-9a-f]{6}$/i.test(v.colorHex || "") ? v.colorHex : "#27272a" }} title={v.colorHex || ""} />
                                    <div className="flex-1 min-w-0">
                                      <p className="text-white font-extrabold tracking-[0.15em] text-base leading-tight truncate">{v.plate || "NO PLATE"}</p>
                                      <p className="text-zinc-400 text-[12px] truncate">{v.name}{v.texture ? ` · ${v.texture}` : ""}</p>
                                    </div>
                                    <Car className="w-4 h-4 text-sky-400 shrink-0" />
                                  </div>
                                  {v.owner ? (
                                    <div className="flex items-center gap-2 mt-2">
                                      <p className="text-[11px] text-zinc-400 flex-1 truncate">OWNER (ROBLOX): <span className="text-zinc-100 font-bold">{v.owner}</span></p>
                                      <button onClick={() => { setCheckQ(v.owner); runCheck(v.owner); }} className="text-[10px] font-bold tracking-widest px-2 py-1 rounded-md border border-white/15 bg-white/5 hover:bg-white/10 text-zinc-200 cursor-pointer shrink-0" title="Run a full record check on the owner">QUERY OWNER</button>
                                    </div>
                                  ) : (
                                    <p className="text-[11px] text-zinc-500 mt-2">OWNER: NOT REPORTED BY ER:LC</p>
                                  )}
                                </div>
                              ))}
                              {checkRes.registryVehicle && (
                                <div className="border border-emerald-500/30 bg-emerald-500/10 rounded-md px-3 py-2.5 space-y-1">
                                  <p className="text-emerald-200 text-[11px] font-extrabold tracking-widest">REGISTERED VEHICLE - {checkRes.registryVehicle.plate}</p>
                                  <p className="text-zinc-300 text-[12px]">{[checkRes.registryVehicle.year, checkRes.registryVehicle.make, checkRes.registryVehicle.model, checkRes.registryVehicle.color].filter(Boolean).join(" \u00b7 ") || "\u2014"}</p>
                                  <p className="text-zinc-400 text-[12px]">Owner: <span className="text-zinc-100 font-bold">{checkRes.registryVehicle.ownerName}</span>{checkRes.registryVehicle.robloxUsername ? ` (${checkRes.registryVehicle.robloxUsername})` : ""} \u00b7 {checkRes.registryVehicle.insured ? "Insured" : "Not insured"}{checkRes.registryVehicle.status === "impounded" ? <span className="text-red-300 font-bold"> \u00b7 IMPOUNDED{checkRes.registryVehicle.impoundReason ? `: ${checkRes.registryVehicle.impoundReason}` : ""} (by {checkRes.registryVehicle.impoundedByName || "LE"})</span> : null}</p>
                                  <div className="flex gap-1.5 pt-1">
                                    {checkRes.registryVehicle.status === "impounded" ? (
                                      <button onClick={() => releaseVehicle(checkRes.registryVehicle._id)} className="text-[10px] font-bold tracking-widest px-2 py-1 rounded-md border border-emerald-500/40 bg-emerald-600/60 hover:bg-emerald-600 text-white cursor-pointer">RELEASE VEHICLE</button>
                                    ) : (
                                      <button onClick={() => impoundVehicle(checkRes.registryVehicle._id)} className="text-[10px] font-bold tracking-widest px-2 py-1 rounded-md border border-red-500/40 bg-red-600/60 hover:bg-red-600 text-white cursor-pointer">IMPOUND</button>
                                    )}
                                  </div>
                                </div>
                              )}
                              {(checkRes.ownerCharacters || []).length > 0 ? (
                                <div className="space-y-2">
                                  <p className="text-zinc-400 text-[10px] font-extrabold tracking-[0.2em]">OWNER CAD RECORD</p>
                                  {checkRes.ownerCharacters.map((c, i) => renderOwnerChar(c, i))}
                                </div>
                              ) : checkRes.vehicles.length > 0 && (
                                <div className="border border-amber-500/30 bg-amber-500/10 rounded-md px-3 py-2.5 space-y-1">
                                  <p className="text-amber-200 text-[11px] font-extrabold tracking-widest">NO CAD CHARACTER LINKED TO THIS OWNER</p>
                                  <p className="text-zinc-400 text-[12px] leading-relaxed">
                                    ER:LC vehicle owner (Roblox): <span className="text-zinc-100 font-bold">{(checkRes.owners || []).join(", ") || "UNKNOWN"}</span>. No civilian or duty character in CAD matches that Roblox username - the owner is identified by their Roblox account only. Use QUERY OWNER above for any existing CAD records under that name.
                                  </p>
                                </div>
                              )}
                            </div>
                          )}
                          {(checkRes.warrants || []).length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-red-300 text-[10px] font-extrabold tracking-[0.2em]">ACTIVE WARRANTS</p>
                              {checkRes.warrants.map((w, i) => <div key={i} className="bg-red-500/10 border border-red-500/30 rounded-md px-3 py-2 flex items-center justify-between gap-2"><div className="flex-1"><p className="text-red-100 text-[13px] font-semibold">{w.subjectName}{w.reason ? ` - ${w.reason}` : ""}{w.warrantType ? <span className="ml-1 text-[10px] text-red-300/80 font-normal">({w.warrantType})</span> : null}</p>{w.issuedByName ? <span className="block text-[11px] text-red-300/80 font-normal">by {w.issuedByName}</span> : null}</div><button onClick={() => serveWarrantMdt(w)} className="shrink-0 inline-flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-600/20 hover:bg-emerald-600/30 active:scale-[0.97] transition-all px-2.5 py-1.5 font-mono text-[10px] font-extrabold tracking-widest text-emerald-100 cursor-pointer">SERVE</button></div>)}
                            </div>
                          )}
                          {(checkRes.bolos || []).length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-red-300 text-[10px] font-extrabold tracking-[0.2em]">BOLOS</p>
                              {checkRes.bolos.map((b, i) => <p key={i} className="bg-red-500/10 border border-red-500/30 rounded-md px-3 py-2 text-red-100 text-[13px] font-semibold">{b.name}{b.reason ? ` - ${b.reason}` : ""}{b.issuedByName ? <span className="block text-[11px] text-red-300/80 font-normal">by {b.issuedByName}</span> : null}</p>)}
                            </div>
                          )}
                          {!Array.isArray(checkRes.vehicles) && (
                            <div className="space-y-2.5 border-t border-white/10 pt-3">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[11px] font-extrabold tracking-widest text-zinc-300">ISSUE FINE TO "{(checkQ.trim() || "...").toUpperCase()}"</span>
                                <input value={fineAmt} onChange={(e) => setFineAmt(e.target.value.replace(/[^\d]/g, "").slice(0, 9))} inputMode="numeric" placeholder="$ amount" className={`${INPUT} !w-[110px]`} />
                                <input value={fineReason} onChange={(e) => setFineReason(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") issueFineMdt(); }} placeholder="Reason (e.g. Speeding)" className={`${INPUT} flex-1 min-w-[140px]`} />
                                <button onClick={issueFineMdt} disabled={!checkQ.trim() || !(Number(fineAmt) >= 1)} className="inline-flex items-center gap-1.5 rounded-lg border-2 border-amber-400/50 bg-amber-600/80 hover:bg-amber-500 active:scale-[0.97] transition-all text-white font-mono text-[11px] font-extrabold tracking-widest px-3 py-2.5 disabled:opacity-50 cursor-pointer shrink-0">ISSUE FINE</button>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[11px] font-extrabold tracking-widest text-zinc-300 inline-flex items-center gap-1.5"><Gavel className="w-3.5 h-3.5 text-rose-400" /> WARRANT FOR "{(checkQ.trim() || "...").toUpperCase()}"</span>
                                <Select value={warrantType} onChange={setWarrantType} className="w-[150px]" buttonClassName="!rounded-lg !px-2.5 !py-2 !text-xs">
                                  <option value="arrest">Arrest warrant</option>
                                  <option value="search">Search warrant</option>
                                  <option value="bench">Bench warrant</option>
                                  <option value="failure_to_appear">Failure to appear</option>
                                </Select>
                                <input value={warrantReason} onChange={(e) => setWarrantReason(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") issueWarrantMdt(); }} placeholder="Reason (e.g. Failure to appear)" className={`${INPUT} flex-1 min-w-[140px]`} />
                                <button onClick={issueWarrantMdt} disabled={!checkQ.trim()} className="inline-flex items-center gap-1.5 rounded-lg border-2 border-red-400/50 bg-red-600/80 hover:bg-red-500 active:scale-[0.97] transition-all text-white font-mono text-[11px] font-extrabold tracking-widest px-3 py-2.5 disabled:opacity-50 cursor-pointer shrink-0">ISSUE WARRANT</button>
                              </div>
                              <p className="text-zinc-500 text-[11px] leading-relaxed">Officer-issued warrants go to a <span className="text-zinc-200 font-bold">judge</span> (Civilian CAD) for signature before they flag. Heads &amp; management sign instantly.</p>
                              {div === "le" && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[11px] font-extrabold tracking-widest text-zinc-300 inline-flex items-center gap-1.5"><Eye className="w-3.5 h-3.5 text-orange-400" /> BOLO FOR "{(checkQ.trim() || "...").toUpperCase()}"</span>
                                  <input value={boloReason} onChange={(e) => setBoloReason(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") issueBoloMdt(); }} placeholder="Reason (e.g. Wanted for questioning)" className={`${INPUT} flex-1 min-w-[140px]`} />
                                  <button onClick={issueBoloMdt} disabled={!checkQ.trim() || !boloReason.trim()} className="inline-flex items-center gap-1.5 rounded-lg border-2 border-orange-400/50 bg-orange-600/80 hover:bg-orange-500 active:scale-[0.97] transition-all text-white font-mono text-[11px] font-extrabold tracking-widest px-3 py-2.5 disabled:opacity-50 cursor-pointer shrink-0">ISSUE BOLO</button>
                                </div>
                              )}
                              {div === "le" && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[11px] font-extrabold tracking-widest text-zinc-300 inline-flex items-center gap-1.5"><Siren className="w-3.5 h-3.5 text-blue-400" /> LOG ARREST - "{(checkQ.trim() || "...").toUpperCase()}"</span>
                                  {(checkRes?.characters || []).length > 1 && (
                                    <Select value={arrestCharIdx} onChange={(value) => setArrestCharIdx(Number(value))} className="w-[180px]" buttonClassName="!rounded-lg !px-2.5 !py-2 !text-xs">
                                      {checkRes.characters.map((c, i) => <option key={i} value={i}>{c.callsign} · {c.name}</option>)}
                                    </Select>
                                  )}
                                  <input value={arrestCharge} onChange={(e) => setArrestCharge(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") logArrestMdt(); }} placeholder="Charge (e.g. Reckless driving)" className={`${INPUT} flex-1 min-w-[140px]`} />
                                  <input value={arrestMins} onChange={(e) => setArrestMins(e.target.value.replace(/[^\d]/g, "").slice(0, 5))} inputMode="numeric" placeholder="Jail min (0 = log only)" className={`${INPUT} !w-[150px]`} />
                                  <button onClick={logArrestMdt} disabled={arresting || !checkQ.trim() || !arrestCharge.trim()} className="inline-flex items-center gap-1.5 rounded-lg border-2 border-blue-400/50 bg-blue-600/80 hover:bg-blue-500 active:scale-[0.97] transition-all text-white font-mono text-[11px] font-extrabold tracking-widest px-3 py-2.5 disabled:opacity-50 cursor-pointer shrink-0">{arresting ? "LOGGING\u2026" : "LOG ARREST"}</button>
                                </div>
                              )}
                              {div === "fd" && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[11px] font-extrabold tracking-widest text-zinc-300 inline-flex items-center gap-1.5"><Flame className="w-3.5 h-3.5 text-orange-400" /> FD INCIDENT - "{(checkQ.trim() || "...").toUpperCase()}"</span>
                                  <input value={fdIncident} onChange={(e) => setFdIncident(e.target.value)} placeholder="Incident type (e.g. Structure fire, MVC)" className={`${INPUT} flex-1 min-w-[140px]`} />
                                  <input value={fdPatient} onChange={(e) => setFdPatient(e.target.value)} placeholder="Patient name (optional)" className={`${INPUT} flex-1 min-w-[140px]`} />
                                  <button onClick={() => { if (!fdIncident.trim()) return notify("Enter incident type.", "error"); notify("FD incident logged: " + fdIncident + (fdPatient ? " - patient " + fdPatient : "")); setFdIncident(""); setFdPatient(""); }} className="inline-flex items-center gap-1.5 rounded-lg border-2 border-orange-400/50 bg-orange-600/80 hover:bg-orange-500 active:scale-[0.97] transition-all text-white font-mono text-[11px] font-extrabold tracking-widest px-3 py-2.5 disabled:opacity-50 cursor-pointer shrink-0">LOG INCIDENT</button>
                                </div>
                              )}
                              {div === "dot" && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-[11px] font-extrabold tracking-widest text-zinc-300 inline-flex items-center gap-1.5"><Truck className="w-3.5 h-3.5 text-yellow-400" /> DOT STOP - "{(checkQ.trim() || "...").toUpperCase()}"</span>
                                  <input value={dotViolation} onChange={(e) => setDotViolation(e.target.value)} placeholder="Violation (e.g. Overweight, Expired registration)" className={`${INPUT} flex-1 min-w-[140px]`} />
                                  <input value={dotPlate} onChange={(e) => setDotPlate(e.target.value)} placeholder="Plate (optional)" className={`${INPUT} !w-[120px]`} />
                                  <button onClick={() => { if (!dotViolation.trim()) return notify("Enter violation.", "error"); notify("DOT stop logged: " + dotViolation + (dotPlate ? " - plate " + dotPlate : "")); setDotViolation(""); setDotPlate(""); }} className="inline-flex items-center gap-1.5 rounded-lg border-2 border-yellow-400/50 bg-yellow-600/80 hover:bg-yellow-500 active:scale-[0.97] transition-all text-white font-mono text-[11px] font-extrabold tracking-widest px-3 py-2.5 disabled:opacity-50 cursor-pointer shrink-0">LOG STOP</button>
                                </div>
                              )}
                            </div>
                          )}
                          {(checkRes.characters || []).length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-zinc-400 text-[10px] font-extrabold tracking-[0.2em]">CHARACTERS</p>
                              {checkRes.characters.map((c, i) => renderChar(c, i))}
                            </div>
                          )}
                          {(checkRes.arrests || []).length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-zinc-400 text-[10px] font-extrabold tracking-[0.2em]">ARREST HISTORY</p>
                              {checkRes.arrests.slice(0, 5).map((a, i) => <p key={i} className="bg-black/40 border border-white/10 rounded-md px-3 py-2 text-[13px] text-zinc-200">{a.charge} <span className="text-zinc-500">· {a.minutes > 0 ? `${a.minutes}m jail` : "log only"}{a.arrestedByName ? ` \u00b7 by ${a.arrestedByName}` : ""}{a.createdAt ? ` \u00b7 ${new Date(a.createdAt).toLocaleDateString()}` : ""}</span></p>)}
                            </div>
                          )}
                          {(checkRes.sentences || []).length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-zinc-400 text-[10px] font-extrabold tracking-[0.2em]">COURT SENTENCES</p>
                              {checkRes.sentences.slice(0, 5).map((s, i) => <p key={i} className="bg-black/40 border border-white/10 rounded-md px-3 py-2 text-[13px] text-zinc-200">{s.charge} <span className="text-zinc-500">· {s.status} · {s.durationMin} min</span></p>)}
                            </div>
                          )}
                          {(checkRes.courtCases || []).length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-zinc-400 text-[10px] font-extrabold tracking-[0.2em]">COURT RECORD &amp; VERDICT LOG</p>
                              {checkRes.courtCases.slice(0, 25).map((c, i) => (
                                <details key={`${c.caseNumber || "case"}-${i}`} className="group rounded-lg border border-white/10 bg-zinc-950/45 px-3 py-2.5">
                                  <summary className="cursor-pointer list-none text-[13px] text-zinc-200">
                                    <span className="font-bold">{c.caseNumber || "Case"}</span> · {(c.charges || []).join(", ") || "No charges"}
                                    <span className="text-zinc-500"> · {c.status}{c.outcome ? ` · ${c.outcome.replaceAll("_", " ")}` : ""}{c.sentenceMinutes ? ` · ${c.sentenceMinutes}m jail` : ""}{c.hearingAt ? ` · hearing ${new Date(c.hearingAt).toLocaleDateString()}` : ""}</span>
                                    <span className="float-right ml-2 text-zinc-600 group-open:rotate-180">⌄</span>
                                  </summary>
                                  <div className="mt-2 space-y-1 border-t border-white/[0.07] pt-2 text-xs text-zinc-400">
                                    <p>{c.judgeName ? `Judge: ${c.judgeName}` : "Judge: not listed"}{c.decidedAt ? ` · Decided ${new Date(c.decidedAt).toLocaleString()}` : ""}</p>
                                    {c.fineAmount > 0 && <p>Fine: ${Number(c.fineAmount).toLocaleString()}</p>}
                                    {c.licensePoints > 0 && <p>License points added: {c.licensePoints}</p>}
                                    {c.verdictNote && <p className="text-zinc-300">Verdict note: {c.verdictNote}</p>}
                                    {c.appeal && <p>Appeal: {c.appeal.status}{c.appeal.decision ? ` · ${c.appeal.decision}` : ""}</p>}
                                    {!!c.recordLog?.length && <ol className="mt-2 space-y-1 border-l border-zinc-700 pl-3">{c.recordLog.map((event, eventIndex) => <li key={`${event.type}-${eventIndex}`}>{event.type.replaceAll("_", " ")} · {event.at ? new Date(event.at).toLocaleString() : "Date not recorded"}{event.outcome ? ` · ${event.outcome.replaceAll("_", " ")}` : ""}</li>)}</ol>}
                                  </div>
                                </details>
                              ))}
                            </div>
                          )}
                          {(checkRes.warrantVerdicts || []).length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-zinc-400 text-[10px] font-extrabold tracking-[0.2em]">WARRANT VERDICT LOG</p>
                              {checkRes.warrantVerdicts.slice(0, 10).map((w, i) => <p key={`${w.subjectName || "warrant"}-${i}`} className="rounded-lg border border-white/10 bg-zinc-950/45 px-3 py-2 text-xs text-zinc-300"><span className="font-bold text-white">{w.subjectName || "Warrant"}</span> · {String(w.outcome || "decided").replaceAll("_", " ")}{w.sentenceMinutes ? ` · ${w.sentenceMinutes}m jail` : ""}{w.judgeName ? ` · Judge ${w.judgeName}` : ""}{w.at ? ` · ${new Date(w.at).toLocaleString()}` : ""}{w.note ? <span className="block mt-1 text-zinc-400">{w.note}</span> : null}</p>)}
                            </div>
                          )}
                          {(checkRes.calls || []).length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-zinc-400 text-[10px] font-extrabold tracking-[0.2em]">RECENT CALLS INVOLVING THEM</p>
                              {checkRes.calls.slice(0, 5).map((c) => <p key={c._id} className="bg-black/40 border border-white/10 rounded-md px-3 py-2 text-[13px] text-zinc-200">{c.type} <span className="text-zinc-500">· {c.location || ""} · {S_LABELS[c.status] || c.status} · {ago(c.createdAt)}</span></p>)}
                            </div>
                          )}
                          {!Array.isArray(checkRes.vehicles) && !(checkRes.warrants || []).length && !(checkRes.bolos || []).length && !(checkRes.characters || []).length && !(checkRes.sentences || []).length && !(checkRes.arrests || []).length && !(checkRes.courtCases || []).length && !(checkRes.warrantVerdicts || []).length && !(checkRes.calls || []).length && (
                            <p className="text-zinc-500 text-sm italic">No records found for "{checkQ.trim()}".</p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <Link href="/cad" className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-2 font-mono text-[10px] font-bold tracking-widest text-zinc-200 hover:bg-white/10 active:scale-[0.97] transition-all"><Radio className="w-3.5 h-3.5" /> CAD BOARD</Link>
                  <Link href="/licenses" className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-2 font-mono text-[10px] font-bold tracking-widest text-zinc-200 hover:bg-white/10 active:scale-[0.97] transition-all"><CreditCard className="w-3.5 h-3.5" /> LICENSES</Link>
                  <Link href="/court" className="inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-2 font-mono text-[10px] font-bold tracking-widest text-zinc-200 hover:bg-white/10 active:scale-[0.97] transition-all"><Gavel className="w-3.5 h-3.5" /> COURT</Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <p className="text-center font-mono text-[10px] tracking-[0.25em] text-zinc-600 mt-4">MDT-07 · AKSRP FIELD TERMINAL</p>
    </div>
  );
}
