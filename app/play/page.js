"use client";
import { useCallback, useEffect, useState } from "react";
import {
  Gamepad2, Users, Clock, Shield, RefreshCw, Lock, Globe,
  TriangleAlert, KeyRound, UserCheck, Coffee, Check, Pencil, Activity, Server, Database, Copy, TrendingUp, ScrollText, Scale, ShieldCheck,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify } from "@/lib/dialog";
import Link from "next/link";
import { isMemberRole } from "@/lib/roles";

import Select from "@/components/Select";
const API_URL = process.env.NEXT_PUBLIC_API_URL || "https://asrp-dashboard-api.onrender.com";
function fmtUptime(sec) {
  if (typeof sec !== "number") return "-";
  const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
  return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
}

// Community-facing page (Discord Member role - staff can view it too):
// live ER:LC session status, quick-join link, a bit about the server, and
// a timezone submission used to evaluate the best session times.
export default function PlayPage() {
  const [role, setRole] = useState(null);
  const [isMember, setIsMember] = useState(false);
  const [roleChecked, setRoleChecked] = useState(false);
  const [status, setStatus] = useState(null);
  const [sys, setSys] = useState(null);
  const [sysChecked, setSysChecked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tzOptions, setTzOptions] = useState([]);
  const [form, setForm] = useState({ timezone: "", activeStart: 10, activeEnd: 22 });
  const [savedTz, setSavedTz] = useState(null);
  const [saving, setSaving] = useState(false);
  const [editingTz, setEditingTz] = useState(false);
  const [history, setHistory] = useState(null);

  const load = () => {
    apiFetch("/api/member/server-status")
      .then((r) => r.json())
      .then((d) => { if (d && !d.error) setStatus(d); })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => { setRole(d.role || null); setIsMember(!!d.isMember); }).catch(() => {}).finally(() => setRoleChecked(true));
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, []);

  const loadSys = useCallback(() => {
    fetch(`${API_URL}/api/status`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d) setSys(d); })
      .catch(() => {})
      .finally(() => setSysChecked(true));
  }, []);
  useEffect(() => {
    loadSys();
    const t = setInterval(loadSys, 30000);
    return () => clearInterval(t);
  }, [loadSys]);

  const loadHistory = useCallback(() => {
    apiFetch("/api/status/history?hours=24").then((r) => r.json()).then((d) => { if (d && !d.error) setHistory(d); }).catch(() => {});
  }, []);
  useEffect(() => { loadHistory(); const t = setInterval(loadHistory, 120000); return () => clearInterval(t); }, [loadHistory]);
  useAutoRefresh(["status"], () => { load(); loadSys(); loadHistory(); }, 0);

  useEffect(() => {
    try { setTzOptions(Intl.supportedValuesOf("timeZone")); } catch { setTzOptions([]); }
    let detected = "UTC";
    try { detected = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch {}
    apiFetch("/api/me/preferences")
      .then((r) => r.json())
      .then((d) => {
        if (d && !d.error) {
          setForm({
            timezone: d.timezone || detected,
            activeStart: Number.isFinite(d.activeStart) ? d.activeStart : 10,
            activeEnd: Number.isFinite(d.activeEnd) ? d.activeEnd : 22,
          });
          setSavedTz(d.timezone || null);
        } else {
          setForm((f) => ({ ...f, timezone: detected }));
        }
      })
      .catch(() => setForm((f) => ({ ...f, timezone: detected })));
  }, []);

  const saveTimezone = async () => {
    if (!form.timezone) { notify("Pick a timezone first.", "error"); return; }
    setSaving(true);
    try {
      const r = await apiFetch("/api/me/preferences", {
        method: "PUT",
        body: JSON.stringify({ timezone: form.timezone, activeStart: Number(form.activeStart), activeEnd: Number(form.activeEnd) }),
      });
      const d = await r.json().catch(() => ({}));
      if (d && !d.error) {
        setSavedTz(form.timezone);
        setEditingTz(false);
        notify("Timezone saved - thanks! You're helping us pick the best session times.", "success");
      } else {
        notify(d?.error || "Failed to save timezone", "error");
      }
    } catch (e) { notify(e.message, "error"); }
    setSaving(false);
  };

  const nowInTz = (() => {
    if (!form.timezone) return "";
    try {
      return new Intl.DateTimeFormat("en-GB", { timeZone: form.timezone, hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" }).format(new Date());
    } catch { return ""; }
  })();

  const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
  const online = !!status?.isOnline;
  const playerPct = status ? Math.min(100, Math.round(((status.players || 0) / (status.maxPlayers || 40)) * 100)) : 0;

  if (roleChecked && !isMemberRole(role) && !isMember) {
    return (
      <div className="card p-10 text-center">
        <Lock className="w-8 h-8 text-rose-400 mx-auto mb-3" />
        <h1 className="text-xl font-extrabold text-white">Members only</h1>
        <p className="text-zinc-400 text-sm mt-2 max-w-md mx-auto">
          This page is for AKSRP community members. Sign in with the Discord account that has the Member role in the AKSRP server.
        </p>
      </div>
    );
  }

  const stats = [
    { icon: Users, label: "Players", value: status ? `${status.players}/${status.maxPlayers}` : "-" },
    { icon: Clock, label: "In Queue", value: status ? `${status.queue}` : "-" },
    { icon: Shield, label: "Staff In-Game", value: status ? `${status.staffInGame}` : "-" },
    { icon: UserCheck, label: "Staff On Duty", value: status ? `${status.staffOnDuty}${status.staffOnBreak ? ` (+${status.staffOnBreak} on break)` : ""}` : "-" },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Hero / session status */}
      <div className="card p-6 md:p-8 relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 bg-rose-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative flex items-start justify-between gap-3 flex-wrap mb-2">
          <div>
            <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-500 to-rose-700 flex items-center justify-center border border-rose-400/40 shadow-lg shadow-rose-900/40 shrink-0">
                <Gamepad2 className="w-5 h-5 text-white" />
              </span>
              Arkansas State Roleplay
            </h1>
            <p className="text-zinc-400 mt-2 text-sm">Our private ER:LC server - check if a session is running and jump in.</p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-widest border flex items-center gap-2 ${online ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border-rose-500/20"}`}>
              <span className={`w-2 h-2 rounded-full ${online ? "bg-emerald-400 animate-pulse" : "bg-rose-400"}`} />
              {loading && !status ? "Checking..." : online ? "Session Online" : "No Session"}
            </span>
            <button onClick={() => { setLoading(true); load(); loadSys(); }} className="bg-white/5 hover:bg-white/10 border border-white/10 text-white p-2 rounded-lg transition-all active:scale-[0.95]" title="Refresh status">
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="relative grid grid-cols-2 md:grid-cols-4 gap-3 mt-6 mb-6">
          {stats.map((c) => (
            <div key={c.label} className="bg-black/40 border border-white/5 p-4 rounded-xl min-w-0">
              <p className="text-zinc-500 text-[10px] uppercase font-bold flex items-center gap-1.5"><c.icon className="w-3.5 h-3.5" /> {c.label}</p>
              <p className="text-xl font-extrabold text-white truncate tabular-nums mt-1">{c.value}</p>
            </div>
          ))}
        </div>

        <div className="relative h-2.5 bg-white/5 rounded-full overflow-hidden mb-6">
          <div className={`h-full rounded-full transition-all duration-500 ${online ? "bg-gradient-to-r from-rose-500 to-rose-400" : "bg-zinc-700"}`} style={{ width: `${online ? Math.max(3, playerPct) : 0}%` }} />
        </div>

        <div className="relative flex flex-wrap items-center gap-3">
          {status?.joinUrl ? (
            <a
              href={status.joinUrl}
              target="_blank"
              rel="noreferrer"
              className={`inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold transition-all active:scale-[0.97] ${online ? "bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/30" : "bg-white/5 text-zinc-500 border border-white/10 pointer-events-none"}`}
            >
              <Gamepad2 className="w-4 h-4" /> {online ? "Quick Join Session" : "No Session Running"}
            </a>
          ) : (
            <span className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold bg-white/5 text-zinc-500 border border-white/10">
              <Gamepad2 className="w-4 h-4" /> Checking status...
            </span>
          )}
          {online && status?.joinCode && (
            <span className="inline-flex items-center gap-2 text-sm text-zinc-400">
              <KeyRound className="w-4 h-4 text-zinc-500" /> Join code <span className="font-mono font-bold text-rose-300 tracking-wider">{status.joinCode}</span>
              <button onClick={async () => { try { await navigator.clipboard.writeText(String(status.joinCode)); notify("Join code copied.", "success"); } catch { notify("Copy failed - select the code and copy it manually.", "error"); } }} className="inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 transition-all active:scale-95 cursor-pointer" title="Copy join code"><Copy className="w-3.5 h-3.5" /> Copy</button>
            </span>
          )}
          {!online && status && <span className="text-zinc-500 text-sm">Sessions are announced in Discord - when one starts, this page shows it live.</span>}
        </div>
      </div>

      {/* How to join + quick links */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {[
          { n: 1, title: "Get verified in Discord", body: "Use the verification flow in the AKSRP Discord so your Roblox account is linked - unverified players can't get the Member role." },
          { n: 2, title: "Join the session", body: online ? "Hit Quick Join above, or open ER:LC → Servers → paste the join code. A session is running right now." : "Sessions are announced in Discord. When one's live, the Quick Join button and code appear at the top of this page." },
          { n: 3, title: "Play fair, RP hard", body: "Read the server rules in Discord first, pick a realistic character, and ask in-game staff if you're unsure - good RP makes the session." },
        ].map((s) => (
          <div key={s.n} className="card p-4 flex items-start gap-3">
            <span className="w-7 h-7 rounded-full bg-rose-600/20 border border-rose-500/40 text-rose-300 font-extrabold text-sm flex items-center justify-center shrink-0">{s.n}</span>
            <div className="min-w-0">
              <p className="text-white font-bold text-sm">{s.title}</p>
              <p className="text-zinc-400 text-xs leading-relaxed mt-0.5">{s.body}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href="/changelog" className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 transition-all"><ScrollText className="w-3.5 h-3.5 text-rose-400" /> Changelog</Link>
        <Link href="/appeal-check" className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 transition-all"><Scale className="w-3.5 h-3.5 text-rose-400" /> Appeal status</Link>
        <Link href="/ban-check" className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 transition-all"><ShieldCheck className="w-3.5 h-3.5 text-rose-400" /> Ban check</Link>
      </div>

      {/* Player history (last 24h) */}
      <div className="card p-6">
        <div className="flex items-center justify-between gap-3 flex-wrap mb-1">
          <h2 className="text-white font-bold flex items-center gap-2"><TrendingUp className="w-5 h-5 text-rose-400" /> Players - last 24 hours</h2>
          {history && <p className="text-zinc-500 text-xs">Online <span className="text-zinc-200 font-bold">{history.onlinePct}%</span> of the time · Avg <span className="text-zinc-200 font-bold">{history.avgPlayers}</span> players · Peak <span className="text-zinc-200 font-bold">{(history.samples || []).reduce((m, s) => Math.max(m, s.players || 0), 0)}</span></p>}
        </div>
        {history && (history.samples || []).length >= 2 ? (() => {
          const samples = history.samples;
          const maxV = Math.max(10, ...samples.map((s) => s.players || 0));
          const pts = samples.map((s, i) => `${(i / Math.max(1, samples.length - 1)) * 600},${118 - ((s.players || 0) / maxV) * 108}`).join(" ");
          return (
            <svg viewBox="0 0 600 120" preserveAspectRatio="none" className="w-full h-32 mt-3">
              <polygon points={`${pts} 600,120 0,120`} fill="rgba(244,63,94,0.12)" />
              <polyline points={pts} fill="none" stroke="#f43f5e" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            </svg>
          );
        })() : <p className="text-zinc-500 text-sm italic mt-3">{history ? "Not enough history yet - check back after the next session." : "Loading player history..."}</p>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        {/* About */}
        <div className="card p-6">
          <h2 className="text-white font-bold flex items-center gap-2 mb-3"><Shield className="w-5 h-5 text-rose-400" /> About the server</h2>
          <div className="text-zinc-400 text-sm leading-relaxed space-y-3">
            <p>
              AKSRP hosts regular roleplay sessions on a private ER:LC server - emergency services, law enforcement and civilian scenes run by our staff team.
            </p>
            <p>
              When a session is online you can quick-join straight from here. The queue and player count update live, and staff are usually in-game during sessions to help with scenes and keep everything fair.
            </p>
            <p className="flex items-start gap-2">
              <Coffee className="w-4 h-4 mt-0.5 shrink-0 text-zinc-500" />
              <span>New here? Read the rules in Discord before joining, and pick a realistic character - good RP makes the session for everyone.</span>
            </p>
          </div>
        </div>

        {/* Timezone submission */}
        <div className="card p-6">
          <h2 className="text-white font-bold flex items-center gap-2 mb-3"><Globe className="w-5 h-5 text-rose-400" /> Your timezone</h2>
          <div className="flex gap-2.5 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3.5 py-3 mb-4 text-[12px] leading-relaxed text-amber-200/90">
            <TriangleAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <p>
              <span className="font-bold">Where does this go?</span> Your timezone and usual active hours are saved and used to evaluate the best session times for AKSRP, so sessions are scheduled when the most people can attend. They&apos;re only visible to AKSRP management in the dashboard - never posted publicly with your name attached.
            </p>
          </div>
          <div className="space-y-4">
            <div>
              <label className="text-zinc-400 text-xs font-bold block mb-2">Timezone</label>
              <input
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                list="aksrp-play-timezones"
                placeholder="e.g. America/Chicago"
                disabled={!!savedTz && !editingTz}
                className={`${INPUT} disabled:opacity-60 disabled:cursor-not-allowed`}
              />
              <datalist id="aksrp-play-timezones">
                {tzOptions.map((tz) => <option key={tz} value={tz} />)}
              </datalist>
              {nowInTz && <p className="text-zinc-500 text-[11px] mt-1.5">That&apos;s <span className="text-zinc-300 font-bold">{nowInTz}</span> for you right now.</p>}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-zinc-400 text-xs font-bold block mb-2">Usually active from</label>
                <Select value={form.activeStart} onChange={(v) => setForm({ ...form, activeStart: Number(v) })} disabled={!!savedTz && !editingTz} className={`${INPUT} disabled:opacity-60 disabled:cursor-not-allowed`}> 
                  {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
                </Select>
              </div>
              <div>
                <label className="text-zinc-400 text-xs font-bold block mb-2">...until</label>
                <Select value={form.activeEnd} onChange={(v) => setForm({ ...form, activeEnd: Number(v) })} disabled={!!savedTz && !editingTz} className={`${INPUT} disabled:opacity-60 disabled:cursor-not-allowed`}> 
                  {Array.from({ length: 24 }, (_, i) => i + 1).map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
                </Select>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <p className="text-zinc-600 text-[11px]">
                {savedTz ? <>Saved timezone: <span className="text-zinc-400 font-bold">{String(savedTz).replace(/_/g, " ")}</span></> : "No timezone saved yet."}
              </p>
              {savedTz && !editingTz ? (
                <div className="flex items-center gap-2">
                  <button disabled className="inline-flex items-center gap-2 bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 px-5 py-2.5 rounded-xl text-sm font-bold cursor-default">
                    <Check className="w-4 h-4" /> Timezone saved
                  </button>
                  <button onClick={() => setEditingTz(true)} className="inline-flex items-center gap-2 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.97] cursor-pointer">
                    <Pencil className="w-4 h-4" /> Edit timezone
                  </button>
                </div>
              ) : (
                <button onClick={saveTimezone} disabled={saving || !form.timezone} className="inline-flex items-center gap-2 bg-rose-600 hover:bg-rose-500 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-all shadow-lg shadow-rose-900/30 active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">
                  <Globe className="w-4 h-4" /> {saving ? "Saving..." : "Save timezone"}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* System status - same service as the public /status page, in-flow here */}
      <div className="card p-6">
        <h2 className="text-white font-bold flex items-center gap-2 mb-1"><Activity className="w-5 h-5 text-rose-400" /> System status</h2>
        <p className="text-zinc-500 text-xs mb-4">Dashboard + database health{sys?.at ? ` · checked ${new Date(sys.at).toLocaleString()}` : ""} · auto-refreshes every 30 seconds.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-black/40 border border-white/5 p-4 rounded-xl min-w-0">
            <p className="text-zinc-500 text-[10px] uppercase font-bold flex items-center gap-1.5"><Server className="w-3.5 h-3.5" /> Dashboard API</p>
            <p className={`text-sm font-extrabold mt-1.5 truncate ${sys ? "text-emerald-400" : sysChecked ? "text-rose-400" : "text-zinc-400"}`}>{sys ? "Online" : sysChecked ? "Unreachable" : "Checking..."}</p>
          </div>
          <div className="bg-black/40 border border-white/5 p-4 rounded-xl min-w-0">
            <p className="text-zinc-500 text-[10px] uppercase font-bold flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> API uptime</p>
            <p className="text-sm font-extrabold mt-1.5 text-white truncate">{fmtUptime(sys?.apiUptimeSec)}</p>
          </div>
          <div className="bg-black/40 border border-white/5 p-4 rounded-xl min-w-0">
            <p className="text-zinc-500 text-[10px] uppercase font-bold flex items-center gap-1.5"><Database className="w-3.5 h-3.5" /> Database</p>
            <p className={`text-sm font-extrabold mt-1.5 truncate ${sys?.mongoConnected ? "text-emerald-400" : sys ? "text-rose-400" : "text-zinc-400"}`}>{sys ? (sys.mongoConnected ? "Connected" : "Disconnected") : "-"}</p>
          </div>
          <div className="bg-black/40 border border-white/5 p-4 rounded-xl min-w-0">
            <p className="text-zinc-500 text-[10px] uppercase font-bold flex items-center gap-1.5"><Gamepad2 className="w-3.5 h-3.5" /> ER:LC server</p>
            <p className={`text-sm font-extrabold mt-1.5 truncate ${sys?.erlc ? "text-emerald-400" : "text-zinc-400"}`} title={sys?.erlc?.name || ""}>{sys?.erlc?.name || (sys ? "Offline / no session" : "-")}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
