"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction } from "@/lib/dialog";
import { Siren, Search, LogOut, MapPin, ChevronDown, Radio, Shield, Flame, Truck, Gavel, CreditCard, Navigation, Flag, StickyNote, UserSearch } from "lucide-react";

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 placeholder:text-zinc-600";
const DIV_LABELS = { le: "Law Enforcement", fd: "Fire / EMS", dot: "DOT", civ: "Civilian" };
const DIV_ICONS = { le: Shield, fd: Flame, dot: Truck, civ: Radio };
const P_LABELS = { 1: "P1 · Critical", 2: "P2 · High", 3: "P3 · Normal" };
const P_STYLES = { 1: "bg-red-500/20 text-red-300 border-red-500/40", 2: "bg-amber-500/20 text-amber-300 border-amber-500/40", 3: "bg-zinc-700/40 text-zinc-300 border-zinc-600/60" };
const S_STYLES = {
  pending: "bg-yellow-500/20 text-yellow-300 border-yellow-500/40",
  dispatched: "bg-blue-500/20 text-blue-300 border-blue-500/40",
  enroute: "bg-purple-500/20 text-purple-300 border-purple-500/40",
  onscene: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  closed: "bg-zinc-700/40 text-zinc-400 border-zinc-600/60",
};
const S_LABELS = { pending: "Pending", dispatched: "Dispatched", enroute: "Enroute", onscene: "On Scene", closed: "Closed" };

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

export default function MdtPage() {
  const [loading, setLoading] = useState(true);
  const [access, setAccess] = useState(null);
  const [session, setSession] = useState(null); // { token, character }
  const [loginCharId, setLoginCharId] = useState("");
  const [loginPin, setLoginPin] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [calls, setCalls] = useState([]);
  const [busy, setBusy] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  const [expanded, setExpanded] = useState(null);
  const [checkQ, setCheckQ] = useState("");
  const [checkRes, setCheckRes] = useState(null);
  const [checking, setChecking] = useState(false);
  const sessionRef = useRef(null);
  useEffect(() => { sessionRef.current = session; }, [session]);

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
        const sess = { ...sessionRef.current, character: fresh };
        setSession(sess);
        try { localStorage.setItem("aksrp-cad-character", JSON.stringify(fresh)); } catch {}
      }
    }
    return d;
  };
  const loadCalls = async (division) => {
    const d = await j(`/api/cad/calls?division=${division}`).catch(() => ({}));
    if (d && !d.error && Array.isArray(d.calls)) setCalls(d.calls);
  };

  useEffect(() => {
    (async () => {
      try {
        const tok = localStorage.getItem("aksrp-cad-token");
        const chRaw = localStorage.getItem("aksrp-cad-character");
        if (tok && chRaw) { try { setSession({ token: tok, character: JSON.parse(chRaw) }); } catch {} }
        await loadAccess();
      } finally { setLoading(false); }
    })();
  }, []);

  useEffect(() => {
    if (!ch || div === "civ") return;
    loadCalls(div);
    const iv = setInterval(() => { loadCalls(div); loadAccess(); }, 15000);
    return () => clearInterval(iv);
  }, [ch?._id, div]);

  async function loginCharacter() {
    if (!loginCharId) return notify("Pick a unit character first.");
    if (!/^\d{4,8}$/.test(loginPin)) return notify("Enter your 4-8 digit PIN.");
    setLoggingIn(true);
    try {
      const d = await j("/api/cad/character/login", { method: "POST", body: JSON.stringify({ characterId: loginCharId, pin: loginPin }) });
      if (d.error) return notify(d.error, "error");
      const sess = { token: d.token, character: d.character };
      localStorage.setItem("aksrp-cad-token", d.token);
      localStorage.setItem("aksrp-cad-character", JSON.stringify(d.character));
      setSession(sess);
      setLoginPin("");
      notify(`MDT signed in as ${d.character.callsign} · ${d.character.name}`);
      loadAccess();
    } catch (e) { notify(e.message || "Login failed.", "error"); }
    finally { setLoggingIn(false); }
  }
  function logout() {
    try { localStorage.removeItem("aksrp-cad-token"); localStorage.removeItem("aksrp-cad-character"); } catch {}
    setSession(null); setCalls([]); setCheckRes(null);
  }
  async function toggleAvailability() {
    if (!session) return;
    const next = !ch.available;
    setBusy("avail");
    try {
      const d = await j("/api/cad/availability", { method: "POST", body: JSON.stringify({ available: next }), cadToken: session.token });
      if (d.error) return notify(d.error, "error");
      const sess = { ...session, character: d.character };
      setSession(sess);
      try { localStorage.setItem("aksrp-cad-character", JSON.stringify(d.character)); } catch {}
      notify(next ? (d.autoAssigned ? "In service — dispatch auto-assigned you a pending call." : "In service (10-8).") : "Out of service (10-7).");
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
    if (!(await confirmAction({ title: "Send panic alert?", message: "Dispatchers and nearby units get alerted immediately, and a P1 call is created on your board.", confirmText: "Send panic", danger: true }))) return;
    setBusy("panic");
    try {
      const d = await j("/api/cad/panic", { method: "POST", body: JSON.stringify({ location: myCall?.location || "" }), cadToken: sessionRef.current?.token });
      if (d.error) { notify(d.error, "error"); return; }
      notify("Panic sent — dispatch has your location. Stay safe.");
      if (div) loadCalls(div);
    } finally { setBusy(""); }
  }
  async function runCheck() {
    if (!checkQ.trim()) return;
    setChecking(true);
    try {
      const d = await j(`/api/cad/check?division=${div}&q=${encodeURIComponent(checkQ.trim())}`);
      if (d.error) return notify(d.error, "error");
      setCheckRes(d);
    } finally { setChecking(false); }
  }

  const myCall = ch ? calls.find((c) => String(c.assignedCharacterId) === String(ch._id) && c.status !== "closed") : null;
  const pendingCalls = calls.filter((c) => c.status === "pending" && !c.assignedCharacterId);
  const visibleCalls = calls.filter((c) => c.status !== "closed");
  const unitChars = (access?.characters || []).filter((c) => c.division !== "civ");

  const callDetail = (c) => (
    <div className="mt-2 space-y-1.5 text-[13px]">
      {c.description && <p className="text-zinc-300">{c.description}</p>}
      {c.subjectName && <p className="text-zinc-400"><span className="font-bold text-zinc-200">Subject:</span> {c.subjectName}</p>}
      <p className="text-zinc-500 text-[11px]">Created {c.createdAt ? new Date(c.createdAt).toLocaleString() : ""} · {ago(c.createdAt)}{c.source === "erlc" ? " · ER:LC sync" : ""}</p>
      {(c.timeline || []).length > 0 && (
        <div className="border-t border-white/5 pt-1.5 space-y-1">
          {[...(c.timeline || [])].slice(-6).map((t, i) => (
            <p key={i} className="text-[11px] text-zinc-400"><span className="text-zinc-600">{t.at ? new Date(t.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}</span> <span className="font-bold text-zinc-300">{t.by}</span> — {t.text}</p>
          ))}
        </div>
      )}
    </div>
  );
  const callRow = (c, mine) => (
    <div key={c._id} className={`rounded-xl border bg-black/30 px-3.5 py-3 ${mine ? "border-rose-500/40" : "border-white/5"}`}>
      <button type="button" onClick={() => setExpanded(expanded === c._id ? null : c._id)} className="w-full flex items-center gap-2 text-left cursor-pointer">
        <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded border shrink-0 ${P_STYLES[c.priority] || P_STYLES[3]}`}>{P_LABELS[c.priority] || "P3"}</span>
        <span className="flex-1 min-w-0">
          <span className="block text-white text-sm font-bold truncate">{c.type}</span>
          <span className="block text-zinc-500 text-[11px] truncate"><MapPin className="w-3 h-3 inline -mt-0.5" /> {c.location || "No location"} · {ago(c.createdAt)}{c.assignedCallsign ? ` · ${c.assignedCallsign}` : ""}</span>
        </span>
        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border shrink-0 ${S_STYLES[c.status] || S_STYLES.pending}`}>{S_LABELS[c.status] || c.status}</span>
        <ChevronDown className={`w-4 h-4 text-zinc-500 shrink-0 transition-transform ${expanded === c._id ? "rotate-180" : ""}`} />
      </button>
      {expanded === c._id && callDetail(c)}
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center text-zinc-400">
        <Radio className="w-6 h-6 animate-pulse mr-2" /> Loading MDT…
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-3 py-4 space-y-3 animate-fade-in">
      {/* Header */}
      <div className="rounded-2xl border border-white/10 bg-zinc-950/70 p-4">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
            <Radio className="w-5 h-5 text-rose-400" />
          </span>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-extrabold text-white leading-tight">MDT</h1>
            <p className="text-[11px] text-zinc-500 leading-tight">Mobile Data Terminal · {ch ? `${DIV_LABELS[div] || div} unit` : "sign in to your unit"}</p>
          </div>
          {ch && div !== "civ" && (
            <button onClick={sendPanic} disabled={busy === "panic"} className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-500 active:scale-[0.97] transition-all px-3.5 py-2.5 text-sm font-extrabold text-white disabled:opacity-50 cursor-pointer">
              <Siren className="w-4 h-4" /> PANIC
            </button>
          )}
        </div>
        {ch && (
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/5 border border-white/10 px-2.5 py-1.5 text-sm font-bold text-white">
              <DivIcon className="w-4 h-4 text-rose-400" /> {ch.callsign} · {ch.name}
            </span>
            {div !== "civ" && (
              <button onClick={toggleAvailability} disabled={busy === "avail"} className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-extrabold border cursor-pointer disabled:opacity-50 ${ch.available ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300" : "bg-white/5 border-white/10 text-zinc-400"}`} title="Toggle in/out of service (10-8 / 10-7)">
                <span className={`w-2 h-2 rounded-full ${ch.available ? "bg-emerald-400 animate-pulse" : "bg-zinc-500"}`} />
                {busy === "avail" ? "…" : ch.available ? `IN SERVICE${ch.availableSince ? ` · ${ago(ch.availableSince)}` : ""}` : "OFF DUTY — tap for 10-8"}
              </button>
            )}
            <button onClick={logout} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold text-zinc-500 hover:text-rose-300 cursor-pointer ml-auto"><LogOut className="w-3.5 h-3.5" /> Sign out</button>
          </div>
        )}
      </div>

      {!session ? (
        <div className="rounded-2xl border border-white/10 bg-zinc-950/70 p-4 space-y-3">
          <h2 className="text-white font-extrabold flex items-center gap-2"><Radio className="w-4 h-4 text-rose-400" /> Sign in to your unit</h2>
          {access && unitChars.length === 0 ? (
            <p className="text-zinc-400 text-sm">No LE / FD / DOT character on your account yet. Create one on the <Link href="/cad" className="text-rose-300 font-bold hover:underline">CAD Board</Link> first — MDT is for on-duty units.</p>
          ) : (
            <>
              <select value={loginCharId} onChange={(e) => setLoginCharId(e.target.value)} className={INPUT}>
                <option value="">Pick your unit character…</option>
                {unitChars.map((c) => <option key={c._id} value={c._id}>{c.callsign} · {c.name} ({DIV_LABELS[c.division] || c.division})</option>)}
              </select>
              <input value={loginPin} onChange={(e) => setLoginPin(e.target.value.replace(/[^\d]/g, "").slice(0, 8))} onKeyDown={(e) => { if (e.key === "Enter") loginCharacter(); }} type="password" inputMode="numeric" placeholder="4-8 digit PIN" className={INPUT} />
              <button onClick={loginCharacter} disabled={loggingIn} className="w-full rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold py-3 text-sm disabled:opacity-50 cursor-pointer">{loggingIn ? "Signing in…" : "Sign in to MDT"}</button>
              <p className="text-zinc-600 text-[11px] text-center">Same character + PIN as the CAD Board. Sessions last 12 hours.</p>
            </>
          )}
        </div>
      ) : div === "civ" ? (
        <div className="rounded-2xl border border-white/10 bg-zinc-950/70 p-4 text-zinc-400 text-sm">
          You&apos;re signed in as a <span className="text-zinc-100 font-bold">Civilian</span> character. The MDT is for LE / FD / DOT units on duty — sign out and pick a unit character, or manage civilian life on the <Link href="/cad" className="text-rose-300 font-bold hover:underline">CAD Board</Link>.
        </div>
      ) : (
        <>
          {/* My active call */}
          {myCall ? (
            <div className="rounded-2xl border-2 border-rose-500/50 bg-rose-950/20 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded border ${P_STYLES[myCall.priority] || P_STYLES[3]}`}>{P_LABELS[myCall.priority] || "P3"}</span>
                <h2 className="text-white font-extrabold flex-1 truncate">{myCall.type}</h2>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${S_STYLES[myCall.status] || S_STYLES.pending}`}>{S_LABELS[myCall.status] || myCall.status}</span>
              </div>
              <p className="text-zinc-200 text-sm flex items-center gap-1.5"><MapPin className="w-4 h-4 text-rose-400 shrink-0" /> {myCall.location || "No location given"}</p>
              {callDetail(myCall)}
              <div className="grid grid-cols-2 gap-2 pt-1">
                {myCall.status === "dispatched" && (
                  <button disabled={busy === String(myCall._id)} onClick={() => patchCall(myCall._id, { status: "enroute" }, "10-19 — enroute to the call.")} className="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold py-3.5 text-base disabled:opacity-50 cursor-pointer active:scale-[0.98] transition-all"><Navigation className="w-5 h-5" /> EN ROUTE (10-19)</button>
                )}
                {myCall.status === "enroute" && (
                  <button disabled={busy === String(myCall._id)} onClick={() => patchCall(myCall._id, { status: "onscene" }, "On scene.")} className="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold py-3.5 text-base disabled:opacity-50 cursor-pointer active:scale-[0.98] transition-all"><MapPin className="w-5 h-5" /> ON SCENE (10-23)</button>
                )}
                {myCall.status === "onscene" && (
                  <button disabled={busy === String(myCall._id)} onClick={async () => { if (await confirmAction({ title: "Clear this call?", message: `${myCall.type} at ${myCall.location || "no location"} will close and leave the board.`, confirmText: "Clear call" })) patchCall(myCall._id, { status: "closed" }, "Call cleared (10-8 available)."); }} className="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-700 hover:bg-zinc-600 text-white font-extrabold py-3.5 text-base disabled:opacity-50 cursor-pointer active:scale-[0.98] transition-all"><Flag className="w-5 h-5" /> CLEAR CALL (10-8)</button>
                )}
                {myCall.status === "pending" && (
                  <button disabled={busy === String(myCall._id)} onClick={() => patchCall(myCall._id, { status: "dispatched" }, "Dispatched to you.")} className="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold py-3 text-sm disabled:opacity-50 cursor-pointer">MARK DISPATCHED</button>
                )}
              </div>
              <div className="flex gap-2">
                <input value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && noteDraft.trim()) { patchCall(myCall._id, { note: noteDraft.trim() }, "Note added to call timeline."); setNoteDraft(""); } }} placeholder="Add a note to the timeline…" maxLength={300} className={`${INPUT} flex-1`} />
                <button disabled={!noteDraft.trim() || busy === String(myCall._id)} onClick={() => { patchCall(myCall._id, { note: noteDraft.trim() }, "Note added to call timeline."); setNoteDraft(""); }} className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-3 text-sm font-bold text-zinc-200 disabled:opacity-40 cursor-pointer shrink-0"><StickyNote className="w-4 h-4" /> Note</button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-zinc-950/70 p-4 text-zinc-500 text-sm italic">
              {ch.available ? "No call assigned to you right now. Dispatch may auto-assign a pending call while you're in service." : "You're off duty. Tap the status pill above to go in service (10-8), or take a pending call below."}
            </div>
          )}

          {/* Pending calls */}
          {pendingCalls.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-white font-extrabold text-sm">Waiting for a unit ({pendingCalls.length})</h3>
              {pendingCalls.map((c) => (
                <div key={c._id} className="flex items-center gap-2 rounded-xl border border-yellow-500/25 bg-yellow-500/5 px-3.5 py-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-bold truncate">{c.type} <span className={`text-[10px] font-extrabold px-1 py-0.5 rounded border align-middle ${P_STYLES[c.priority] || P_STYLES[3]}`}>{P_LABELS[c.priority] || "P3"}</span></p>
                    <p className="text-zinc-500 text-[11px] truncate">{c.location || "No location"} · {ago(c.createdAt)}</p>
                  </div>
                  <button disabled={busy === String(c._id)} onClick={() => patchCall(c._id, { assignedCharacterId: String(ch._id) }, "Call assigned to you — it's dispatched now.")} className="rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold px-3 py-2.5 shrink-0 disabled:opacity-50 cursor-pointer active:scale-[0.97] transition-all">TAKE CALL</button>
                </div>
              ))}
            </div>
          )}

          {/* Board calls */}
          <div className="space-y-2">
            <h3 className="text-white font-extrabold text-sm">{DIV_LABELS[div]} board ({visibleCalls.length} active)</h3>
            {visibleCalls.length === 0 ? <p className="text-zinc-600 text-xs italic">No active calls on the board.</p> : visibleCalls.map((c) => callRow(c, String(c.assignedCharacterId) === String(ch._id)))}
          </div>

          {/* Lookup */}
          <div className="rounded-2xl border border-white/10 bg-zinc-950/70 p-4 space-y-3">
            <h3 className="text-white font-extrabold text-sm flex items-center gap-1.5"><UserSearch className="w-4 h-4 text-rose-400" /> Record check</h3>
            <div className="flex gap-2">
              <input value={checkQ} onChange={(e) => setCheckQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") runCheck(); }} placeholder="Name, callsign or Roblox username…" maxLength={80} className={`${INPUT} flex-1`} />
              <button onClick={runCheck} disabled={checking || !checkQ.trim()} className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-extrabold px-3.5 disabled:opacity-50 cursor-pointer shrink-0"><Search className="w-4 h-4" /> {checking ? "…" : "Check"}</button>
            </div>
            {checkRes && (
              <div className="space-y-3 text-sm">
                {(checkRes.warrants || []).length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-red-300 text-xs font-extrabold uppercase tracking-wider">Active warrants</p>
                    {checkRes.warrants.map((w, i) => <p key={i} className="bg-red-500/10 border border-red-500/25 rounded-lg px-3 py-2 text-red-100 text-[13px] font-semibold">{w.subjectName}{w.reason ? ` — ${w.reason}` : ""}{w.issuedByName ? <span className="block text-[11px] text-red-300/80 font-normal">by {w.issuedByName}</span> : null}</p>)}
                  </div>
                )}
                {(checkRes.bolos || []).length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-red-300 text-xs font-extrabold uppercase tracking-wider">BOLOs</p>
                    {checkRes.bolos.map((b, i) => <p key={i} className="bg-red-500/10 border border-red-500/25 rounded-lg px-3 py-2 text-red-100 text-[13px] font-semibold">{b.name}{b.reason ? ` — ${b.reason}` : ""}</p>)}
                  </div>
                )}
                {(checkRes.characters || []).length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-zinc-400 text-xs font-extrabold uppercase tracking-wider">Characters</p>
                    {checkRes.characters.map((c, i) => (
                      <div key={i} className="bg-black/30 border border-white/5 rounded-lg px-3 py-2">
                        <p className="text-white font-bold text-[13px]">{c.name} <span className="text-zinc-500 font-semibold">· {c.callsign} · {DIV_LABELS[c.division] || c.division}</span></p>
                        <p className="text-[11px] text-zinc-500">{c.robloxUsername ? `Roblox: ${c.robloxUsername} · ` : ""}Licenses — Driver: <span className={c.licenses?.drivers ? "text-emerald-300 font-bold" : "text-red-300 font-bold"}>{c.licenses?.drivers ? "Valid" : "None"}</span> · Firearms: <span className={c.licenses?.firearms ? "text-emerald-300 font-bold" : "text-red-300 font-bold"}>{c.licenses?.firearms ? "Valid" : "None"}</span> · Business: <span className={c.licenses?.business ? "text-emerald-300 font-bold" : "text-red-300 font-bold"}>{c.licenses?.business ? "Valid" : "None"}</span> · Watercraft: <span className={c.licenses?.watercraft ? "text-emerald-300 font-bold" : "text-red-300 font-bold"}>{c.licenses?.watercraft ? "Valid" : "None"}</span></p>
                      </div>
                    ))}
                  </div>
                )}
                {(checkRes.sentences || []).length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-zinc-400 text-xs font-extrabold uppercase tracking-wider">Court sentences</p>
                    {checkRes.sentences.slice(0, 5).map((s, i) => <p key={i} className="bg-black/30 border border-white/5 rounded-lg px-3 py-2 text-[13px] text-zinc-200">{s.charge} <span className="text-zinc-500">· {s.status} · {s.durationMin} min</span></p>)}
                  </div>
                )}
                {(checkRes.calls || []).length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-zinc-400 text-xs font-extrabold uppercase tracking-wider">Recent calls involving them</p>
                    {checkRes.calls.slice(0, 5).map((c) => <p key={c._id} className="bg-black/30 border border-white/5 rounded-lg px-3 py-2 text-[13px] text-zinc-200">{c.type} <span className="text-zinc-500">· {c.location || ""} · {S_LABELS[c.status] || c.status} · {ago(c.createdAt)}</span></p>)}
                  </div>
                )}
                {!(checkRes.warrants || []).length && !(checkRes.bolos || []).length && !(checkRes.characters || []).length && !(checkRes.sentences || []).length && !(checkRes.calls || []).length && (
                  <p className="text-zinc-500 text-sm italic">No records found for “{checkQ.trim()}”.</p>
                )}
              </div>
            )}
          </div>
        </>
      )}

      <div className="flex flex-wrap items-center justify-center gap-2 pb-2">
        <Link href="/cad" className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-zinc-200 hover:bg-white/10"><Radio className="w-3.5 h-3.5" /> CAD Board</Link>
        <Link href="/licenses" className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-zinc-200 hover:bg-white/10"><CreditCard className="w-3.5 h-3.5" /> Licenses</Link>
        <Link href="/court" className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-zinc-200 hover:bg-white/10"><Gavel className="w-3.5 h-3.5" /> Court</Link>
      </div>
    </div>
  );
}
