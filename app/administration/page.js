"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Crown, Server, Play, Zap, Power, RefreshCw, Users, Shield, Lock,
  Activity, Database, Bot, History, AlertTriangle, TimerReset, Eraser,
  BarChart3, ArrowUp, ArrowDown, Eye, Star, X, Trash2, Gauge, Search, Vote,
  MessagesSquare, TicketCheck, ShieldAlert, Megaphone, Ban, Check, Handshake, ExternalLink, Inbox, BadgeCheck, Plus, Flag, BookOpen, LayoutTemplate, FileText, ScrollText, ChevronDown, ChevronUp, Type, Box, Image as ImageIcon, File as FileIcon, Minus, LayoutList, Gift, ChevronsUpDown, Globe, GraduationCap,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction, promptAction } from "@/lib/dialog";
// Lazy-loaded shared components (pages are already client-side; dynamic
// keeps staff who never open these tabs from paying the parse cost).
const HandbookSection = dynamic(() => import("@/components/HandbookSection"), { ssr: false });
const DiscordMarkdown = dynamic(() => import("@/components/DiscordMarkdown"), { ssr: false });
const GiveawayAdminTab = dynamic(() => import("@/components/GiveawayAdmin"), { ssr: false });
const WebControlAdminTab = dynamic(() => import("@/components/WebControlAdmin"), { ssr: false });
const TicketTranscriptModal = dynamic(() => import("@/components/TicketTranscriptModal"), { ssr: false });
const WatchdogStats = dynamic(() => import("@/components/WatchdogStats"), { ssr: false });
const AuditLogTab = dynamic(() => import("@/components/AuditLogTab"), { ssr: false });

// Bot Control tab is owner-only and heavy (~230 lines) - lazy-load it so
// staff who never open it don't pay its parse/eval cost on this page.
const BotControlTab = dynamic(() => import("@/components/BotControlTab"), { ssr: false });
const TicketsAdminTab = dynamic(() => import("@/components/TicketsAdminTab"), { ssr: false });
const AutomationTab = dynamic(() => import("@/components/AutomationTab"), { ssr: false });
import { ROLE_LABELS, ROLE_ORDER } from "@/lib/roles";
import { useSavedFilter } from "@/lib/useSavedFilter";

import Select from "@/components/Select";
import { devHas } from "@/lib/devPerms";
// Ownership-only Administration panel, tabbed:
//  Overview       - ER:LC session controls, system/bot health, guild + tiers,
//                   ops counters, audit feed, danger zone.
//  Staff Activity - who has/hasn't been active (shifts + Discord) lately.
//  Marketplace    - ad queue order, approvals, grant/revoke items.
//  Quotas         - bot weekly quota requirement, progress, exemptions.
//  Discord        - lockdown, announcement sender, lock joins, message + audit logs.
//  Tickets        - response/claim analytics + ticket blacklist.
//  Analytics      - 14-day server messages / joins / voice.
//  Bot Control    - SERVER OWNER ONLY: maintenance mode, disabling
//                   commands, whole systems and ticket types.
// Every endpoint is enforced server-side; the gates here only hide UI.

const INPUT = "w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500/50";
const BTN = "flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-[0.95] disabled:opacity-50";
const BTN_RED = `${BTN} bg-rose-600/15 hover:bg-rose-600 text-rose-200 hover:text-white border border-rose-600/30`;
const BTN_GHOST = `${BTN} bg-white/5 hover:bg-white/10 text-zinc-200 border border-white/10`;
const BTN_GREEN = `${BTN} bg-emerald-600/15 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-600/30`;

const fmtDateTime = (d) => (d ? new Date(d).toLocaleString() : "-");
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString() : "-");
const fmtMins = (m) => (m == null || isNaN(m) ? "-" : m < 60 ? `${Math.round(m)}m` : `${(m / 60).toFixed(1)}h`);
const fmtDur = (mins) => {
  const h = Math.floor((mins || 0) / 60);
  const m = Math.round((mins || 0) % 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

// Training hosting requirements - read by both the bot's /training
// announce and the dashboard publish button + quiz grading. Defaults:
// 30 players in ER:LC to publish, all quiz questions correct to pass.
function DataExportTab() {
  const COLLECTIONS = [
    ["verifications", "Discord ↔ Roblox verifications (members)"],
    ["infractions", "Staff infractions"],
    ["appeals", "Appeals"],
    ["trainings", "Staff trainings & results"],
    ["modCases", "Moderation cases"],
    ["staffBlacklist", "Staff blacklist"],
    ["ticketBlacklist", "Ticket blacklist"],
    ["quizAttempts", "Training quiz attempts"],
    ["watchdogAlerts", "Watchdog alerts"],
    ["erlcPunishments", "ER:LC punishments"],
    ["auditLog", "Audit log"],
  ];
  const [picked, setPicked] = useState(COLLECTIONS.map(([k]) => k));
  const [busy, setBusy] = useState(false);
  async function download() {
    if (!picked.length) { notify("Pick at least one collection.", "error"); return; }
    setBusy(true);
    try {
      const r = await apiFetch(`/api/admin/export?collections=${encodeURIComponent(picked.join(","))}`);
      if (!r.ok) { const d = await r.json().catch(() => ({})); notify(d.error || "Export failed.", "error"); return; }
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `aksrp-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify("Data export downloaded.");
    } catch { notify("Could not download the export.", "error"); }
    finally { setBusy(false); }
  }
  return (
    <div className="card p-5 space-y-4">
      <div>
        <h3 className="text-white font-extrabold flex items-center gap-2"><Database className="w-4 h-4 text-rose-400" /> Data export</h3>
        <p className="text-zinc-500 text-xs mt-1">One-click JSON backup of the server&apos;s key records. Every export is written to the audit log. Large collections are capped at 20,000 records each.</p>
      </div>
      <div className="grid sm:grid-cols-2 gap-x-4 gap-y-2">
        {COLLECTIONS.map(([key, label]) => (
          <label key={key} className="flex items-center gap-2 text-sm text-zinc-300 cursor-pointer">
            <input type="checkbox" checked={picked.includes(key)} onChange={(e) => setPicked((p) => e.target.checked ? [...p, key] : p.filter((x) => x !== key))} className="accent-rose-500" />
            {label}
          </label>
        ))}
      </div>
      <button onClick={download} disabled={busy || !picked.length} className="inline-flex items-center gap-2 font-bold rounded-xl transition-all active:scale-[0.96] disabled:opacity-50 cursor-pointer bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/30 px-4 py-2.5 text-sm">{busy ? "Exporting..." : "Download export"}</button>
    </div>
  );
}

function WatchdogSettingsTab() {
  const [cfg, setCfg] = useState(null);
  const [wdChannel, setWdChannel] = useState("");
  const [wdChannels, setWdChannels] = useState([]);
  const [wdSaving, setWdSaving] = useState(false);
  const [form, setForm] = useState({ pollSeconds: "20", heuristicMinKills: "2", massMinKills: "3", heuristicWindowMinutes: "10", aiKills: true, avatarScan: true, avatarVision: true, nameScan: true, savezoneProtection: true, savezoneKick: true, savezoneRadius: "200" });
  const [saving, setSaving] = useState(false);
  const load = async () => {
    try {
      const r = await apiFetch("/api/admin/watchdog-settings");
      const d = await r.json().catch(() => ({}));
      if (d.error) { notify(d.error, "error"); return; }
      setCfg(d);
      const s = d.settings || {};
      setForm({
        pollSeconds: String(s.pollSeconds ?? 20),
        heuristicMinKills: String(s.heuristicMinKills ?? 2),
        massMinKills: String(s.massMinKills ?? 3),
        heuristicWindowMinutes: String(s.heuristicWindowMinutes ?? 10),
        aiKills: s.aiKills !== false,
        avatarScan: s.avatarScan !== false,
        avatarVision: s.avatarVision !== false,
        nameScan: s.nameScan !== false,
        savezoneRadius: String(s.savezoneRadius ?? 200),
        savezoneProtection: s.savezoneProtection !== false,
        savezoneKick: s.savezoneKick !== false,
      });
    } catch { notify("Could not load watchdog settings.", "error"); }
  };
  const loadWdChannel = async () => {
    try {
      const [chRes, wdRes] = await Promise.all([
        apiFetch("/api/admin/discord/channels").then((r) => r.json()).catch(() => ({})),
        apiFetch("/api/admin/discord/watchdog-channel").then((r) => r.json()).catch(() => ({})),
      ]);
      if (Array.isArray(chRes.channels)) setWdChannels(chRes.channels);
      if (!wdRes.error) setWdChannel(wdRes.channelId || "");
    } catch {}
  };
  const saveWdChannel = async () => {
    setWdSaving(true);
    try {
      const res = await apiFetch("/api/admin/discord/watchdog-channel", { method: "POST", body: JSON.stringify({ channelId: wdChannel || null }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok || d.error) notify(d.error || "Could not save the watchdog channel.", "error");
      else notify("Watchdog channel saved - watchdog alerts will post there.");
    } catch { notify("Could not save the watchdog channel.", "error"); }
    finally { setWdSaving(false); }
  };
  useEffect(() => { load(); loadWdChannel(); }, []);
  async function save() {
    setSaving(true);
    try {
      const body = {
        pollSeconds: Number(form.pollSeconds), heuristicMinKills: Number(form.heuristicMinKills),
        massMinKills: Number(form.massMinKills), heuristicWindowMinutes: Number(form.heuristicWindowMinutes), savezoneRadius: Number(form.savezoneRadius),
        aiKills: !!form.aiKills, avatarScan: !!form.avatarScan, avatarVision: !!form.avatarVision, nameScan: !!form.nameScan,
        savezoneProtection: !!form.savezoneProtection, savezoneKick: !!form.savezoneKick,
      };
      const r = await apiFetch("/api/admin/watchdog-settings", { method: "PUT", body: JSON.stringify(body) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { notify(d.error || "Could not save.", "error"); return; }
      notify("Watchdog settings saved - they apply on the bot's next poll, no redeploy needed.");
      load();
    } catch { notify("Could not save watchdog settings.", "error"); }
    finally { setSaving(false); }
  }
  const inputCls = "w-40 bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50";
  const numField = (key, label, hint, min, max) => (
    <label className="block">
      <span className="block text-zinc-300 text-xs font-bold uppercase tracking-wider mb-1.5">{label}</span>
      <input type="number" min={min} max={max} value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} className={inputCls} />
      <span className="block text-zinc-500 text-xs mt-1">{hint}</span>
    </label>
  );
  const toggle = (key, label, hint) => (
    <label className="flex items-start gap-2.5 cursor-pointer">
      <input type="checkbox" checked={!!form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.checked }))} className="mt-0.5 accent-rose-500" />
      <span><span className="block text-zinc-200 text-sm font-semibold">{label}</span><span className="block text-zinc-500 text-xs mt-0.5">{hint}</span></span>
    </label>
  );
  return (
    <div className="card p-5 space-y-4">
      <div>
        <h3 className="text-white font-extrabold flex items-center gap-2"><Shield className="w-4 h-4 text-rose-400" /> Watchdog tuning</h3>
        <p className="text-zinc-500 text-xs mt-1">How the bot&apos;s watchdog hunts mass-RDM/RDM/VDM and bad avatars. Changes apply live on the next poll. The bot host&apos;s env off-switches (<span className="font-mono text-zinc-300">WATCHDOG_AVATAR_SCAN=off</span> etc.) always win over these toggles, and AI features additionally need a <span className="font-mono text-zinc-300">GROQ_API_KEY</span> on the bot host.</p>
      </div>
      <div className="space-y-2 border-t border-zinc-800/70 pt-4">
        <span className="block text-zinc-300 text-xs font-bold uppercase tracking-wider">Watchdog alert channel</span>
        <span className="block text-zinc-500 text-xs">Where watchdog alerts (avatar/name scans, teleport watch, kill watch) are posted in Discord. This saves separately from the settings button below. The same setting also lives in Administration → Discord.</span>
        <div className="flex gap-2 items-center flex-wrap">
          <Select value={wdChannel} onChange={(v) => setWdChannel(v)} className="flex-1 min-w-52 bg-[#09090b] border border-zinc-800 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50">
            <option value="">Auto (bot default / channel named like &quot;watchdog&quot;)</option>
            {wdChannels.map((c) => <option key={c.id} value={c.id}>{c.type === 5 ? "(announcement)" : "#"} {c.name}</option>)}
          </Select>
          <button onClick={saveWdChannel} disabled={wdSaving} className="inline-flex items-center gap-2 font-bold rounded-xl transition-all active:scale-[0.96] disabled:opacity-50 cursor-pointer bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/30 px-4 py-2.5 text-sm">{wdSaving ? "Saving..." : "Save watchdog channel"}</button>
        </div>
      </div>
      {!cfg ? <p className="text-zinc-500 text-sm italic">Loading...</p> : (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            {numField("pollSeconds", "Poll interval (seconds)", "How often the watchdog checks ER:LC kill logs. Default 20. Lower = faster alerts, more API calls.", 10, 300)}
            {numField("heuristicWindowMinutes", "Heuristic window (minutes)", "Kills inside this window count toward the heuristic flag. Default 10.", 1, 60)}
            {numField("heuristicMinKills", "Min kills to flag (heuristic)", "Same player reaching this many kills in the window flags RDM. Default 2.", 2, 20)}
            {numField("massMinKills", "Min kills for Mass RDM", "At or above this many kills the flag becomes Mass RDM. Default 3.", 3, 50)}
            {numField("savezoneRadius", "Savezone radius (map px)", "Kills whose joined position falls within this many px of a spawn/station/jail/hospital count as savezone kills. Default 200.", 60, 600)}
          </div>
          <div className="space-y-3 border-t border-zinc-800/70 pt-4">
            {toggle("aiKills", "AI kill-log analysis", "Groq analyzes new kills for RDM/VDM patterns. Off = heuristic counting only.")}
            {toggle("avatarScan", "Avatar & name scanning", "Periodically scans online players for blocklisted avatar items and suspicious names.")}
            {toggle("avatarVision", "Avatar vision check", "AI vision looks at each scanned player's full-body avatar render. Needs GROQ_API_KEY.")}
            {toggle("nameScan", "Suspicious-name scan", "Flags in-game/Roblox names containing reserved targeting words.")}
            {toggle("savezoneProtection", "Savezone protection", "Kills at spawns, police/fire/DOT stations, the sheriff's office, the jail or the hospital get a dedicated Savezone Kill alert with a Kick floor (repeat offenders escalate to Ban). Locations are joined from live player positions at detection time.")}
            {toggle("savezoneKick", "Savezone auto-kick", "Automatically kicks a killer caught inside a savezone via the ER:LC :kick command. Victim-in-zone cases near the killer alert without kicking. Env off-switch: WATCHDOG_SAVEZONE_KICK=off.")}
          </div>
          <button onClick={save} disabled={saving} className="inline-flex items-center gap-2 font-bold rounded-xl transition-all active:scale-[0.96] disabled:opacity-50 cursor-pointer bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/30 px-4 py-2.5 text-sm">{saving ? "Saving..." : "Save watchdog settings"}</button>
        </div>
      )}
    </div>
  );
}

function InfractionAppealSettingsTab() {
  const [days, setDays] = useState("14");
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    (async () => {
      try {
        const r = await apiFetch("/api/admin/infraction-appeal-settings");
        const d = await r.json().catch(() => ({}));
        if (d.error) { notify(d.error, "error"); return; }
        setDays(String(d.infractionAppealMinDays ?? d.defaults?.infractionAppealMinDays ?? 14));
        setLoaded(true);
      } catch { notify("Could not load infraction appeal settings.", "error"); }
    })();
  }, []);
  async function save() {
    setSaving(true);
    try {
      const r = await apiFetch("/api/admin/infraction-appeal-settings", { method: "PUT", body: JSON.stringify({ infractionAppealMinDays: Number(days) }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { notify(d.error || "Could not save.", "error"); return; }
      notify(`Saved - staff can now appeal infractions ${d.infractionAppealMinDays === 0 ? "immediately" : `after ${d.infractionAppealMinDays} day${d.infractionAppealMinDays === 1 ? "" : "s"}`}.`);
    } catch { notify("Could not save infraction appeal settings.", "error"); }
    finally { setSaving(false); }
  }
  const inputCls = "w-40 bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50";
  return (
    <div className="card p-5 space-y-4">
      <div>
        <h3 className="text-white font-extrabold flex items-center gap-2"><Ban className="w-4 h-4 text-rose-400" /> Infraction appeal wait time</h3>
        <p className="text-zinc-500 text-xs mt-1">How long staff must wait after an infraction before they can appeal it from the staff panel. Default 14 days (2 weeks); 0 lets them appeal immediately. The staff panel shows each infraction&apos;s appealable-from date, and Management reviews submissions under Management → Infraction Appeals.</p>
      </div>
      {!loaded ? <p className="text-zinc-500 text-sm italic">Loading...</p> : (
        <div className="space-y-4">
          <label className="block">
            <span className="block text-zinc-300 text-xs font-bold uppercase tracking-wider mb-1.5">Wait before appealing (days)</span>
            <input type="number" min={0} max={365} value={days} onChange={(e) => setDays(e.target.value)} className={inputCls} />
            <span className="block text-zinc-500 text-xs mt-1">Whole days, 0-365. Applies immediately to new eligibility checks.</span>
          </label>
          <div className="flex flex-wrap gap-2">
            {[0, 7, 14, 30].map((n) => (
              <button key={n} onClick={() => setDays(String(n))} className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${Number(days) === n ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10"}`}>{n === 0 ? "Immediately (0)" : `${n} days`}{n === 14 ? " · default" : ""}</button>
            ))}
          </div>
          <button onClick={save} disabled={saving} className="inline-flex items-center gap-2 font-bold rounded-xl transition-all active:scale-[0.96] disabled:opacity-50 cursor-pointer bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/30 px-4 py-2.5 text-sm">{saving ? "Saving..." : "Save appeal wait time"}</button>
        </div>
      )}
    </div>
  );
}

function TrainingRequirementsTab() {
  const [cfg, setCfg] = useState(null);
  const [minPlayers, setMinPlayers] = useState("");
  const [quizPassScore, setQuizPassScore] = useState("");
  const [recertDays, setRecertDays] = useState("");
  const [saving, setSaving] = useState(false);
  const load = async () => {
    try {
      const r = await apiFetch("/api/admin/training-settings");
      const d = await r.json().catch(() => ({}));
      if (d.error) { notify(d.error, "error"); return; }
      setCfg(d);
      setMinPlayers(String(d.minPlayers ?? d.defaults?.minPlayers ?? 30));
      setQuizPassScore(String(d.quizPassScore ?? d.defaults?.quizPassScore ?? 5));
      setRecertDays(String(d.trainingRecertDays ?? 90));
    } catch { notify("Could not load training requirements.", "error"); }
  };
  useEffect(() => { load(); }, []);
  async function save() {
    setSaving(true);
    try {
      const r = await apiFetch("/api/admin/training-settings", { method: "PUT", body: JSON.stringify({ minPlayers: Number(minPlayers), quizPassScore: Number(quizPassScore), trainingRecertDays: Number(recertDays) }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { notify(d.error || "Could not save.", "error"); return; }
      notify("Training requirements saved - the bot and dashboard use them immediately.");
      load();
    } catch { notify("Could not save training requirements.", "error"); }
    finally { setSaving(false); }
  }
  const inputCls = "w-40 bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50";
  return (
    <div className="card p-5 space-y-4">
      <div>
        <h3 className="text-white font-extrabold flex items-center gap-2"><GraduationCap className="w-4 h-4 text-rose-400" /> Training requirements</h3>
        <p className="text-zinc-500 text-xs mt-1">Rules for hosting staff trainings, shared by the bot&apos;s <span className="font-mono text-zinc-300">/training announce</span> command and the dashboard. The knowledge quiz is only one part of a training - passing it never awards a role.</p>
      </div>
      {!cfg ? <p className="text-zinc-500 text-sm italic">Loading...</p> : (
        <div className="space-y-4">
          <label className="block">
            <span className="block text-zinc-300 text-xs font-bold uppercase tracking-wider mb-1.5">Minimum players in ER:LC to host/publish a training</span>
            <input type="number" min="0" max="500" value={minPlayers} onChange={(e) => setMinPlayers(e.target.value)} className={inputCls} />
            <span className="block text-zinc-500 text-xs mt-1">A training cannot be published to trainees until the server has at least this many players. Default {cfg.defaults?.minPlayers ?? 30}.</span>
          </label>
          <label className="block">
            <span className="block text-zinc-300 text-xs font-bold uppercase tracking-wider mb-1.5">Quiz pass mark (correct answers needed)</span>
            <input type="number" min="1" max={cfg.totalQuestions || 5} value={quizPassScore} onChange={(e) => setQuizPassScore(e.target.value)} className={inputCls} />
            <span className="block text-zinc-500 text-xs mt-1">Out of {cfg.totalQuestions || 5} questions on the training knowledge quiz. Default is all of them.</span>
          </label>
          <label className="block">
            <span className="block text-zinc-300 text-xs font-bold uppercase tracking-wider mb-1.5">Recertification interval (days)</span>
            <input type="number" min="7" max="3650" value={recertDays} onChange={(e) => setRecertDays(e.target.value)} className={inputCls} />
            <span className="block text-zinc-500 text-xs mt-1">Days after a member&apos;s last passed training before recertification falls due. Members get a DM reminder when due within 14 days. Default 90.</span>
          </label>
          <button onClick={save} disabled={saving} className="inline-flex items-center gap-2 font-bold rounded-xl transition-all active:scale-[0.96] disabled:opacity-50 cursor-pointer bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/30 px-4 py-2.5 text-sm">{saving ? "Saving..." : "Save requirements"}</button>
        </div>
      )}
    </div>
  );
}

function TabBar({ tab, setTab, isServerOwner, isDeveloper, devPerms }) {
  const tabs = [
    { id: "overview", label: "Overview", icon: Gauge },
    { id: "system", label: "System Health", icon: Activity },
    { id: "activity", label: "Staff Activity", icon: Activity },
    { id: "community", label: "Community", icon: Handshake },
    { id: "quotas", label: "Quota Settings", icon: TimerReset },
    { id: "discord", label: "Discord", icon: Server },
    { id: "tickets", label: "Tickets", icon: TicketCheck },
    { id: "verified", label: "Verified Members", icon: BadgeCheck },
    { id: "members360", label: "Member Profiles", icon: Users },
    { id: "hints", label: "ER:LC Hints", icon: Megaphone },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "changelog", label: "Changelog", icon: ScrollText },
    { id: "handbook", label: "Handbook", icon: BookOpen },
    { id: "preview", label: "Role Preview", icon: Eye },
    { id: "audit", label: "Audit", icon: History },
    { id: "automations", label: "Automations", icon: Zap },
    { id: "trainingsettings", label: "Training Requirements", icon: GraduationCap },
    { id: "appealsettings", label: "Appeal Settings", icon: Ban },
    { id: "export", label: "Data Export", icon: Database },
    ...(isServerOwner || (isDeveloper && devHas(devPerms, "action:webcontrol")) ? [{ id: "webcontrol", label: "Web Control", icon: Globe }] : []),
    ...(isServerOwner || (isDeveloper && devHas(devPerms, "action:botcontrol")) ? [{ id: "botcontrol", label: "Bot Control", icon: Bot }] : []),
  ];
  return (
    <div className="flex gap-1.5 flex-wrap">
      {tabs.map((t) => {
        const Icon = t.icon;
        const active = tab === t.id;
        return (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all active:scale-[0.97] ${
              active
                ? "bg-rose-600 text-white border-rose-500 shadow-lg shadow-rose-900/30"
                : "bg-white/5 hover:bg-white/10 text-zinc-300 border-white/10"
            }`}
          >
            <Icon className="w-3.5 h-3.5" /> {t.label}
          </button>
        );
      })}
    </div>
  );
}

function SystemHealthTab() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  async function load() {
    setError("");
    try {
      const response = await apiFetch("/api/admin/system-health");
      const body = await response.json().catch(() => ({}));
      if (!response.ok || body.error) throw new Error(body.error || `System status request failed (${response.status}).`);
      setData(body);
      setLastUpdated(new Date());
    } catch (e) {
      setError(e?.message || "Could not reach the API. System status is unavailable.");
    } finally { setLoading(false); }
  }
  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, []);
  const checks = data?.checks || {};
  const items = [
    { key: "api", label: "Dashboard API", detail: checks.api?.uptimeSec != null ? `Uptime ${Math.floor(checks.api.uptimeSec / 3600)}h ${Math.floor((checks.api.uptimeSec % 3600) / 60)}m` : "API response" },
    { key: "database", label: "Database", detail: "MongoDB connection" },
    { key: "erlc", label: "ER:LC", detail: checks.erlc?.serverName || checks.erlc?.detail || (checks.erlc?.players != null ? `${checks.erlc.players} players online` : "Server API connection") },
    { key: "bot", label: "Discord bot", detail: checks.bot?.heartbeatAt ? `Last heartbeat ${new Date(checks.bot.heartbeatAt).toLocaleString()}` : "No recent heartbeat" },
  ];
  const tone = (status) => status === "up" ? "border-emerald-500/25 bg-emerald-500/[0.07] text-emerald-200" : status === "down" ? "border-red-500/30 bg-red-500/[0.07] text-red-200" : "border-amber-500/25 bg-amber-500/[0.06] text-amber-200";
  return (
    <div className="space-y-4">
      <section className="card p-5 space-y-4">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-white font-extrabold flex items-center gap-2"><Activity className="w-4 h-4 text-rose-400" /> System health</h2>
            <p className="text-zinc-500 text-xs mt-1">Live checks for the API, database, ER:LC and bot heartbeat. Refreshes every 30 seconds.</p>
          </div>
          <button onClick={load} disabled={loading} className={`${BTN_GHOST} py-2`}><RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh</button>
        </div>
        {error && <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">Could not load system status: {error}. The cards below may show the last successful check.</div>}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {items.map((item) => {
            const check = checks[item.key];
            const status = check?.status || "unknown";
            return <article key={item.key} className={`rounded-xl border p-4 ${tone(status)}`}>
              <div className="flex items-center justify-between gap-2"><h3 className="font-bold text-sm">{item.label}</h3><span className="rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">{status}</span></div>
              <p className="mt-2 text-xs opacity-80">{item.detail}</p>
              {check?.players != null && <p className="mt-1 text-[11px] opacity-70">Queue: {check.queue ?? "—"}</p>}
            </article>;
          })}
        </div>
        <p className="text-zinc-600 text-[11px]">{lastUpdated ? `Last checked ${lastUpdated.toLocaleTimeString()}` : loading ? "Checking services…" : "No successful check has completed yet."}</p>
      </section>
      <section className="card p-5 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1"><h2 className="text-white font-extrabold flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-amber-400" /> Recent failed background jobs</h2><p className="text-zinc-500 text-xs mt-1">Failed ER:LC commands recorded in the shared command queue.</p></div>
          <a href="/administration#audit" className="text-xs font-bold text-rose-300 hover:text-rose-200">Open existing Audit Logs →</a>
        </div>
        {loading && !data ? <p className="text-zinc-500 text-sm">Loading recent job results…</p> : error && !data ? <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/10 p-4 text-sm text-red-200">Failed job history is unavailable while the API connection is down.</p> : (data?.failedJobs || []).length === 0 ? <p className="rounded-xl border border-white/5 bg-black/20 p-4 text-sm text-zinc-500">No failed ER:LC jobs were found in the retained command queue.</p> : <div className="space-y-2">
          {data.failedJobs.map((job) => <article key={job.id} className="rounded-xl border border-red-500/15 bg-red-500/[0.04] p-3">
            <div className="flex flex-wrap items-start gap-2"><strong className="min-w-0 flex-1 text-sm text-zinc-200 break-all">{job.name}</strong><time className="text-[11px] text-zinc-500">{job.failedAt ? new Date(job.failedAt).toLocaleString() : "Time unavailable"}</time></div>
            <p className="mt-1 text-xs text-red-200/80">{job.message}</p><p className="mt-1 text-[10px] uppercase tracking-wider text-zinc-600">{job.source}</p>
          </article>)}
        </div>}
      </section>
    </div>
  );
}

export default function AdministrationPage() {
  const [role, setRole] = useState(null);
  const [isServerOwner, setIsServerOwner] = useState(false);
  const [isDeveloper, setIsDeveloper] = useState(false);
  const [devPerms, setDevPerms] = useState(null);
  const [roleChecked, setRoleChecked] = useState(false);
  const [tab, setTab] = useState("overview");
  const [auditSub, setAuditSub] = useState("dashboard"); // Audit hub: dashboard | roles (old #roleaudit/#auditlog links land here)
  const [communitySub, setCommunitySub] = useState("marketplace"); // Community hub: marketplace | partnerships | giveaways
  const [autoSub, setAutoSub] = useState("automations"); // Automations hub: automations | watchdog (old #watchdog links land here)

  // Sidebar deep-links (/administration#members360 etc.): Next.js swaps
  // #hash via pushState (no hashchange event), so also poll - guard-free:
  // always converge the tab to the URL hash (the old "last seen" guard
  // could stick on Overview when the hash was applied late by the
  // router). The sidebar also fires "aksrp:nav-hash" on click for an
  // instant same-page switch. TabBar clicks sync the hash (below), so
  // polling never fights user tab clicks.
  useEffect(() => {
    const VALID = ["overview", "system", "activity", "community", "quotas", "discord", "tickets", "verified", "members360", "hints", "analytics", "changelog", "handbook", "botcontrol", "preview", "webcontrol", "audit", "automations", "trainingsettings", "appealsettings", "export"];
    // Old tab ids (pre-merge) deep-link into their new hub + sub-view; the
    // hash is canonicalized so the 150ms poll below never fights sub-nav clicks.
    const ALIAS = { embed: ["discord", null], roleaudit: ["audit", "roles"], auditlog: ["audit", "dashboard"], marketplace: ["community", "marketplace"], partnerships: ["community", "partnerships"], giveaways: ["community", "giveaways"], watchdog: ["automations", "watchdog"] };
    const applyHash = (raw) => {
      const h = String(raw ?? (window.location.hash || "").replace("#", "")).trim();
      const a = ALIAS[h];
      if (Array.isArray(a)) {
        setTab(a[0]);
        if (a[0] === "audit" && a[1]) setAuditSub(a[1]);
        else if (a[0] === "community" && a[1]) setCommunitySub(a[1]);
        else if (a[0] === "automations" && a[1]) setAutoSub(a[1]);
        try { window.history.replaceState(null, "", `#${a[0]}`); } catch {}
        return;
      }
      if (h && VALID.includes(h)) setTab(h);
    };
    const fromHash = () => applyHash();
    const fromEvent = (e) => applyHash(e?.detail);
    applyHash();
    const iv = setInterval(fromHash, 150);
    window.addEventListener("hashchange", fromHash);
    window.addEventListener("pageshow", fromHash);
    window.addEventListener("aksrp:nav-hash", fromEvent);
    return () => { clearInterval(iv); window.removeEventListener("hashchange", fromHash); window.removeEventListener("pageshow", fromHash); window.removeEventListener("aksrp:nav-hash", fromEvent); };
  }, []);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        setRole(d.role || null);
        setIsServerOwner(!!d.isServerOwner);
        setIsDeveloper(!!d.isDeveloper);
        setDevPerms(d.devPermissions || null);
      })
      .catch(() => {})
      .finally(() => setRoleChecked(true));
  }, []);

  if (roleChecked && role !== "ownership") {
    return (
      <div className="card p-10 text-center">
        <Lock className="w-8 h-8 text-rose-400 mx-auto mb-3" />
        <h1 className="text-xl font-extrabold text-white">Ownership access required</h1>
        <p className="text-zinc-400 text-sm mt-2">The Administration page is restricted to the Ownership tier.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight flex items-center gap-3">
          <Crown className="w-8 h-8 text-amber-400" /> Administration
        </h1>
        <p className="text-zinc-400 mt-1">Server, staff, marketplace, quota, Discord and bot management - Ownership tier{isServerOwner ? ", Bot Control for the server owner" : ""}.</p>
      </div>
      <TabBar tab={tab} setTab={(t) => { setTab(t); if (t === "community") setCommunitySub("marketplace"); if (t === "audit") setAuditSub("dashboard"); if (t === "automations") setAutoSub("automations"); try { window.history.replaceState(null, "", `#${t}`); } catch {} }} isServerOwner={isServerOwner} isDeveloper={isDeveloper} devPerms={devPerms} />
      {tab === "overview" && (<><WatchdogStats /><OverviewTab /></>)}
      {tab === "system" && <SystemHealthTab />}
      {tab === "activity" && <StaffActivityTab />}
      {tab === "community" && <CommunityHub sub={communitySub} setSub={setCommunitySub} />}
      {tab === "quotas" && <QuotasAdminTab />}
      {tab === "discord" && <DiscordTab isServerOwner={isServerOwner} />}
      {tab === "tickets" && <TicketsAdminTab ticketTypeLabels={TICKET_TYPE_LABELS} />}
      {tab === "verified" && <VerifiedTab />}
      {tab === "members360" && <MemberProfilesTab />}
      {tab === "hints" && <HintsTab />}
      {tab === "analytics" && <AnalyticsTab />}
      {tab === "changelog" && <ChangelogAdminTab />}
      {tab === "handbook" && <HandbookSection area="administration" heading="Administration Handbook" description="Administration handbooks - created and edited by Administration, readable by everyone with Administration access." />}
      {tab === "webcontrol" && (isServerOwner || isDeveloper) && <WebControlAdminTab isServerOwner={isServerOwner} />}
      {tab === "botcontrol" && (isServerOwner || isDeveloper) && <BotControlTab ticketTypeLabels={TICKET_TYPE_LABELS} />}
      {tab === "preview" && <RolePreviewTab />}
      {tab === "audit" && <AuditHub sub={auditSub} setSub={setAuditSub} />}
      {tab === "trainingsettings" && <TrainingRequirementsTab />}
      {tab === "appealsettings" && <InfractionAppealSettingsTab />}
      {tab === "export" && <DataExportTab />}
      {tab === "automations" && <AutomationsHub sub={autoSub} setSub={setAutoSub} />}
    </div>
  );
}

// ───────────── MERGED HUBS (Community / Audit / Automations+Watchdog) ─────────────
function SubNavAdmin({ items, value, onChange }) {
  return (
    <div className="flex gap-1.5 flex-wrap mb-5">
      {items.map((it) => (
        <button key={it.id} onClick={() => onChange(it.id)} className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all active:scale-[0.97] ${value === it.id ? "bg-rose-600 text-white border-rose-500 shadow-lg shadow-rose-900/30" : "bg-white/5 hover:bg-white/10 text-zinc-300 border-white/10"}`}>{it.label}</button>
      ))}
    </div>
  );
}
function CommunityHub({ sub, setSub }) {
  return (
    <div>
      <SubNavAdmin items={[{ id: "marketplace", label: "Marketplace" }, { id: "partnerships", label: "Partnerships" }, { id: "giveaways", label: "Giveaways" }]} value={sub} onChange={setSub} />
      {sub === "partnerships" ? <PartnershipsTab /> : sub === "giveaways" ? <GiveawayAdminTab /> : <MarketplaceTab />}
    </div>
  );
}
function AuditHub({ sub, setSub }) {
  return (
    <div>
      <SubNavAdmin items={[{ id: "dashboard", label: "Dashboard Audit" }, { id: "roles", label: "Role Changes" }]} value={sub} onChange={setSub} />
      {sub === "roles" ? <RoleAuditTab /> : <AuditLogTab />}
    </div>
  );
}
function AutomationsHub({ sub, setSub }) {
  return (
    <div>
      <SubNavAdmin items={[{ id: "automations", label: "Automations" }, { id: "watchdog", label: "Watchdog" }]} value={sub} onChange={setSub} />
      {sub === "watchdog" ? <WatchdogSettingsTab /> : <AutomationTab />}
    </div>
  );
}

// ───────────────────── ROLE PREVIEW ─────────────────────
// Visual-only preview: stamps a tier into sessionStorage; AppShell then
// renders the sidebar/nav as that tier (with a banner + exit). The API
// still enforces the real role server-side on every request.
function RolePreviewTab() {
  const [current, setCurrent] = useState(null);
  useEffect(() => { try { setCurrent(sessionStorage.getItem("aksrp-role-preview")); } catch {} }, []);
  const TIERS = [
    { role: "member", sees: "Play, CAD, Suggestions, Appeals, Report Player only" },
    { role: "trainee", sees: "Everything members see + Trainings (quizzes & active trainings they can join)" },
    { role: "moderation", sees: "Staff Panel, My Staff, Leaderboards + member items" },
    { role: "internal_affairs", sees: "Staff-tier items (same sidebar as Moderation)" },
    { role: "administration", sees: "Staff items + Discord Staff page + Administration" },
    { role: "management", sees: "Staff items + Management hub" },
    { role: "ownership", sees: "Everything, including Administration + Bot Control" },
  ];
  const start = (r) => {
    try { sessionStorage.setItem("aksrp-role-preview", r); } catch {}
    notify(`Previewing the site as ${ROLE_LABELS[r] || r}...`, "success");
    window.location.href = r === "member" ? "/play" : r === "trainee" ? "/trainings" : "/";
  };
  const stop = () => { try { sessionStorage.removeItem("aksrp-role-preview"); } catch {} window.location.reload(); };
  return (
    <div className="card p-5 space-y-4">
      <div>
        <h2 className="text-white font-extrabold flex items-center gap-2"><Eye className="w-5 h-5 text-amber-400" /> Preview the website as a role</h2>
        <p className="text-zinc-400 text-sm mt-1">See exactly what each tier sees in the sidebar and navigation. This is <span className="text-amber-300 font-bold">visual only</span> - your real permissions don&apos;t change, and the API still checks your real role on every action. A banner stays up while previewing, with an Exit button.</p>
      </div>
      {current && (
        <div className="flex items-center gap-2 flex-wrap bg-amber-500/15 border border-amber-400/30 text-amber-200 rounded-xl px-4 py-2.5 text-xs font-bold">
          <Eye className="w-4 h-4 shrink-0" /> You are currently previewing as {ROLE_LABELS[current] || current}.
          <button onClick={stop} className="ml-auto inline-flex items-center gap-1 bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 rounded-lg px-2.5 py-1 cursor-pointer"><X className="w-3.5 h-3.5" /> Stop preview</button>
        </div>
      )}
      <div className="space-y-2">
        {TIERS.map((t) => (
          <div key={t.role} className="flex items-center gap-3 bg-black/40 border border-white/5 rounded-xl px-4 py-3 flex-wrap">
            <div className="min-w-0 flex-1">
              <p className="text-white text-sm font-bold">{ROLE_LABELS[t.role] || t.role}{current === t.role && <span className="text-amber-300 text-[10px] font-bold uppercase tracking-wider ml-2">Previewing</span>}</p>
              <p className="text-zinc-500 text-xs mt-0.5">{t.sees}</p>
            </div>
            <button onClick={() => start(t.role)} className={`${BTN} bg-amber-500/15 hover:bg-amber-500/30 text-amber-200 hover:text-white border border-amber-400/30 px-3 py-1.5 rounded-lg cursor-pointer`}><Eye className="w-3.5 h-3.5" /> Preview</button>
          </div>
        ))}
      </div>
    </div>
  );
}

// ───────────────────── MEMBER 360 PROFILES ─────────────────────
function ProfileCard({ title, children }) {
  return (
    <div className="bg-black/30 border border-white/5 rounded-2xl p-4 space-y-2 min-w-0">
      <h3 className="text-zinc-300 font-extrabold text-sm">{title}</h3>
      {children}
    </div>
  );
}
function MemberProfilesTab() {
  const [q, setQ] = useState("");
  const [results, setResults] = useState(null);
  const [profile, setProfile] = useState(null);
  const [notes, setNotes] = useState([]);
  const [noteText, setNoteText] = useState("");
  const [loadingP, setLoadingP] = useState(false);
  async function search() {
    if (q.trim().length < 2) return notify("Type at least 2 characters - a Discord username, Roblox name/ID, character name or Discord ID.", "error");
    setProfile(null);
    const d = await apiFetch(`/api/admin/members/search?q=${encodeURIComponent(q.trim())}`).then((r) => r.json()).catch(() => ({ results: [] }));
    setResults(d.results || []);
  }
  async function openProfile(discordId) {
    setLoadingP(true);
    const d = await apiFetch(`/api/admin/member/${discordId}`).then((r) => r.json()).catch(() => ({}));
    setLoadingP(false);
    if (d.error) return notify(d.error, "error");
    setProfile(d.profile || null);
    setNotes(d.profile?.staffNotes || []);
    setNoteText("");
  }
  async function addNote(e) {
    e.preventDefault();
    if (!profile?.discordId || !noteText.trim()) return;
    try {
      const r = await apiFetch(`/api/admin/member/${profile.discordId}/notes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: noteText.trim() }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { notify(d.error || "Could not add the note.", "error"); return; }
      setNotes((prev) => [d.note, ...prev]);
      setNoteText("");
      notify("Note added.");
    } catch { notify("Could not add the note.", "error"); }
  }
  async function deleteNote(noteId) {
    if (!profile?.discordId) return;
    try {
      const r = await apiFetch(`/api/admin/member/${profile.discordId}/notes/${noteId}`, { method: "DELETE" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { notify(d.error || "Could not delete the note.", "error"); return; }
      setNotes((prev) => prev.filter((n) => n._id !== noteId));
      notify("Note deleted.");
    } catch { notify("Could not delete the note.", "error"); }
  }
  const p = profile;
  return (
    <div className="space-y-4">
      <div className="card p-5">
        <h2 className="text-white font-extrabold flex items-center gap-2"><Users className="w-4 h-4 text-rose-400" /> Member Profiles (360°)</h2>
        <p className="text-zinc-500 text-xs mt-1 mb-4">One complete record per member: Discord identity + roles, linked Roblox, CAD characters &amp; licenses, staff record, tickets, appeals, applications, ledger, LOA and shifts.</p>
        <form onSubmit={(e) => { e.preventDefault(); search(); }} className="flex flex-wrap gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Discord username/ID, Roblox name/ID, or character name..." className={`${INPUT} flex-1 min-w-[240px]`} />
          <button className={`${BTN_RED} px-4 py-2`}><Search className="w-3.5 h-3.5" /> Search</button>
        </form>
        {results !== null && (
          <div className="mt-4 space-y-2">
            {results.length === 0 ? <p className="text-zinc-500 text-sm italic">No members match "{q}".</p> : results.map((r) => (
              <button key={r.discordId} onClick={() => openProfile(r.discordId)} className="w-full text-left flex flex-wrap items-center gap-2 bg-black/40 hover:bg-white/5 border border-white/5 rounded-xl px-3.5 py-2.5 transition-all">
                <span className="text-zinc-100 font-bold text-sm">{r.discordUsername || r.discordId}</span>
                {r.robloxUsername && <span className="text-rose-300 text-xs font-semibold">{r.robloxUsername}</span>}
                {r.characterNames?.length > 0 && <span className="text-zinc-500 text-xs">CAD: {r.characterNames.join(", ")}</span>}
                <span className="ml-auto text-zinc-600 text-[11px]">{r.discordId}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {loadingP && <p className="text-zinc-500 text-sm italic">Loading profile...</p>}
      {p && (
        <div className="space-y-4">
          <div className="card p-5">
            <h2 className="text-white font-extrabold text-lg">{p.discordUsername || p.discordId}</h2>
            <p className="text-zinc-500 text-xs mt-0.5">Discord ID {p.discordId} · {p.shifts30d?.count || 0} shifts / {Math.round((p.shifts30d?.minutes || 0) / 60 * 10) / 10}h in last 30d</p>
            {p.verification ? (
              <p className="text-sm mt-2">Roblox: <a href={`https://www.roblox.com/users/${p.verification.robloxId}/profile`} target="_blank" rel="noreferrer" className="text-rose-300 font-bold hover:underline inline-flex items-center gap-1">{p.verification.robloxUsername || p.verification.robloxId} <ExternalLink className="w-3 h-3" /></a> <span className="text-zinc-500 text-xs">verified {p.verification.verifiedAt ? fmtDateTime(p.verification.verifiedAt) : ""}</span></p>
            ) : <p className="text-amber-300 text-sm mt-2 font-semibold">Not Discord-verified (no linked Roblox account).</p>}
            {p.altFlag && (
              <p className="text-rose-300 text-xs font-bold bg-rose-500/10 border border-rose-500/40 rounded-xl px-3 py-2 mt-2.5 flex items-start gap-1.5">
                <Flag className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{p.altFlag.reason === "banned_alt" ? "Possible alt of a banned player - " : p.altFlag.reason === "banned_roblox" ? "This Roblox account has an active ER:LC ban - " : "Shared Roblox account - "}{p.altFlag.matched?.length ? `also linked to ${p.altFlag.matched.map((m) => m.discordId).join(", ")}` : ""} Review in Administration → Role Audit.</span>
              </p>
            )}
            {p.roles?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">{p.roles.map((r) => <span key={r.id} className="text-[11px] font-bold rounded-full bg-white/5 border border-white/10 px-2 py-0.5 text-zinc-200">{r.name}</span>)}</div>
            )}
          </div>
          <div className="grid lg:grid-cols-2 gap-4">
            <ProfileCard title="CAD Characters & Licenses">
              {p.characters?.length ? p.characters.map((c, i) => (
                <div key={i} className="text-sm text-zinc-300">
                  <span className="text-white font-bold">{c.callsign} · {c.name}</span> <span className="text-zinc-500 text-xs uppercase">{c.division}</span>{c.job && <span className="text-zinc-500 text-xs"> · {c.job}</span>}
                  <span className="block">{Object.entries(c.licenses || {}).filter(([, v]) => v).map(([k]) => <span key={k} className="inline-block mr-1.5 mt-1 text-[10px] font-bold rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.5 uppercase">{k}</span>)}</span>
                </div>
              )) : <p className="text-zinc-600 text-sm italic">No CAD characters.</p>}
            </ProfileCard>
            <ProfileCard title="Staff Record">
              <p className="text-sm text-zinc-400">Infractions issued to them: <span className="text-white font-bold">{p.infractions?.length || 0}</span> · Issued by them: <span className="text-white font-bold">{p.issuedCount || 0}</span></p>
              {Object.entries(p.infractionCounts || {}).map(([k, n]) => <span key={k} className="inline-block mr-1.5 text-[11px] font-bold rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 px-2 py-0.5">{k}: {n}</span>)}
              {(p.infractions || []).slice(0, 5).map((i, ix) => <p key={ix} className="text-xs text-zinc-400">#{i.caseNumber} {i.type} · {i.status} · {i.reason ? String(i.reason).slice(0, 90) : ""}</p>)}
            </ProfileCard>
            <ProfileCard title="Tickets & Appeals">
              {(p.tickets || []).map((t, i) => <p key={i} className="text-sm text-zinc-300">Ticket #{t.ticketNumber} <span className="text-zinc-500 text-xs">{t.typeKey} · {t.status} · {t.createdAt ? fmtDateTime(t.createdAt) : ""}</span></p>)}
              {(p.appeals || []).map((a, i) => <p key={`a${i}`} className="text-sm text-zinc-300">Appeal <span className="text-zinc-500 text-xs">{a.type} · {a.status} · {a.createdAt ? fmtDateTime(a.createdAt) : ""}</span></p>)}
              {!p.tickets?.length && !p.appeals?.length && <p className="text-zinc-600 text-sm italic">None on file.</p>}
            </ProfileCard>
            <ProfileCard title="Applications">
              {(p.licenseApplications || []).map((l, i) => <p key={i} className="text-sm text-zinc-300">License: <span className="uppercase font-semibold">{l.type}</span> <span className="text-zinc-500 text-xs">· {l.status}</span></p>)}
              {(p.jobApplications || []).map((j, i) => <p key={`j${i}`} className="text-sm text-zinc-300">Job: <span className="font-semibold">{j.job}</span> <span className="text-zinc-500 text-xs">· {j.status}</span></p>)}
              {!p.licenseApplications?.length && !p.jobApplications?.length && <p className="text-zinc-600 text-sm italic">None on file.</p>}
            </ProfileCard>
            <ProfileCard title="Civilian Ledger (recent)">
              {(p.ledger || []).slice(0, 8).map((e, i) => (
                <p key={i} className="text-sm text-zinc-300">
                  <span className={`font-bold ${e.kind === "expense" || e.kind === "fine" ? "text-rose-300" : "text-emerald-300"}`}>{e.kind === "expense" ? "−" : "+"}${Number(e.amount || 0).toLocaleString()}</span> <span className="text-zinc-500 text-xs">{e.kind} · {e.reason ? String(e.reason).slice(0, 80) : ""} · {e.createdAt ? fmtDateTime(e.createdAt) : ""}</span>
                </p>
              ))}
              {!p.ledger?.length && <p className="text-zinc-600 text-sm italic">No ledger entries.</p>}
            </ProfileCard>
            <ProfileCard title="Leave of Absence">
              {(p.loa || []).map((l, i) => <p key={i} className="text-sm text-zinc-300 capitalize">{l.status} <span className="text-zinc-500 text-xs normal-case">· from {l.requestedAt ? fmtDateTime(l.requestedAt) : ""}{l.endsAt ? ` · ends ${fmtDateTime(l.endsAt)}` : ""}</span></p>)}
              {!p.loa?.length && <p className="text-zinc-600 text-sm italic">No LOA history.</p>}
            </ProfileCard>
            <ProfileCard title="Staff Notes">
              <form onSubmit={addNote} className="flex flex-wrap gap-2 mb-3">
                <input value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add a staff note about this member..." maxLength={1000} className={`${INPUT} flex-1 min-w-[200px]`} />
                <button type="submit" disabled={!noteText.trim()} className={`${BTN_RED} px-4 py-2`}>Add note</button>
              </form>
              {notes.length ? notes.map((n) => (
                <div key={n._id} className="flex items-start gap-2 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5 mb-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-zinc-200">{n.text}</p>
                    <p className="text-zinc-500 text-[11px] mt-0.5">By {n.authorName || n.authorId} · {fmtDateTime(n.createdAt)}</p>
                  </div>
                  <button onClick={() => deleteNote(n._id)} className="text-zinc-500 hover:text-rose-300 transition-colors shrink-0" title="Delete note"><Trash2 className="w-4 h-4" /></button>
                </div>
              )) : <p className="text-zinc-600 text-sm italic">No staff notes yet.</p>}
            </ProfileCard>
            <ProfileCard title="Staff Feedback">
              {p.feedback ? (
                <>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mb-2">
                    <span className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((s) => <Star key={s} className={`w-4 h-4 ${p.feedback.avg && s <= Math.round(p.feedback.avg) ? "text-amber-300 fill-amber-300" : "text-zinc-600"}`} />)}
                    </span>
                    <span className="text-white font-bold text-sm">{p.feedback.avg !== null && p.feedback.avg !== undefined ? Number(p.feedback.avg).toFixed(1) : "-"} / 5</span>
                    <span className="text-zinc-500 text-xs">{p.feedback.count} total · {p.feedback.count30d} in the last 30 days{p.feedback.avg30d !== null && p.feedback.avg30d !== undefined ? ` · 30d average ${Number(p.feedback.avg30d).toFixed(1)}` : ""}</span>
                    {p.feedback.flagged && <span className="inline-flex items-center gap-1 text-[11px] font-bold rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/40 px-2.5 py-1"><Flag className="w-3.5 h-3.5" /> Flagged - repeated low ratings</span>}
                  </div>
                  <p className="text-zinc-600 text-[11px] mb-2">Anonymous feedback from the bot&apos;s /feedback command. Submitters are never shown. Flagged = 3+ ratings in 30 days averaging 2.5 or lower.</p>
                  {(p.feedback.recent || []).length ? (p.feedback.recent || []).map((f, i) => (
                    <div key={i} className="flex items-start gap-2.5 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5 mb-2">
                      <span className={`inline-flex items-center gap-1 text-[11px] font-bold rounded-full px-2 py-0.5 shrink-0 mt-0.5 ${Number(f.rating) <= 2 ? "bg-rose-500/15 text-rose-300" : Number(f.rating) === 3 ? "bg-amber-500/15 text-amber-300" : "bg-emerald-500/15 text-emerald-300"}`}><Star className="w-3 h-3" />{f.rating}/5</span>
                      <div className="min-w-0">
                        <p className="text-sm text-zinc-200">{f.note}</p>
                        <p className="text-zinc-500 text-[11px]">{fmtDateTime(f.timestamp)}</p>
                      </div>
                    </div>
                  )) : <p className="text-zinc-600 text-sm italic">No feedback submitted for this member yet.</p>}
                </>
              ) : <p className="text-zinc-600 text-sm italic">No feedback data available.</p>}
            </ProfileCard>
          </div>
        </div>
      )}
    </div>
  );
}

// ───────────────────── ROLE AUDIT REPORT ─────────────────────
function RoleAuditTab() {
  const [data, setData] = useState(null);
  const [altFlags, setAltFlags] = useState(null);
  const loadRoleAudit = () => {
    apiFetch("/api/admin/role-audit").then((r) => r.json()).then((d) => { if (!d.error) setData(d); else setData({ counts: {}, unverified: [], duplicates: [], inactive14d: [] }); }).catch(() => setData({ counts: {}, unverified: [], duplicates: [] , inactive14d: [] }));
    apiFetch("/api/admin/alt-flags").then((r) => r.json()).then((d) => setAltFlags(d.error ? { flags: [], count: 0 } : d)).catch(() => setAltFlags({ flags: [], count: 0 }));
  };
  useEffect(loadRoleAudit, []);
  useAutoRefresh([], loadRoleAudit);
  if (!data) return <div className="card p-5"><p className="text-zinc-500 text-sm italic">Running audit...</p></div>;
  const c = data.counts || {};
  const Row = ({ name, sub }) => (
    <div className="flex flex-wrap items-center gap-2 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5">
      <span className="text-zinc-100 font-bold text-sm">{name}</span>
      {sub && <span className="text-zinc-500 text-xs">{sub}</span>}
    </div>
  );
  return (
    <div className="space-y-4">
      <div className="card p-5">
        <h2 className="text-white font-extrabold flex items-center gap-2"><ShieldAlert className="w-4 h-4 text-rose-400" /> Role &amp; Account Audit</h2>
        <p className="text-zinc-500 text-xs mt-1">The bot&apos;s rankSync keeps ER:LC <span className="font-mono text-zinc-300">:admin/:mod</span> perms matched to Discord roles automatically. This report shows what rankSync can&apos;t: staff who never verified, one Roblox account linked to multiple Discords, and staff with no shifts in 14 days.</p>
        <div className="flex flex-wrap gap-2 mt-4">
          <span className="text-[11px] font-bold rounded-full bg-white/5 border border-white/10 px-2.5 py-1 text-zinc-200">Staff tracked: {c.staff ?? "-"}</span>
          <span className="text-[11px] font-bold rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-emerald-300">Verified: {c.verified ?? "-"}</span>
          <span className="text-[11px] font-bold rounded-full bg-rose-500/15 border border-rose-500/30 px-2.5 py-1 text-rose-300">Unverified staff: {c.unverified ?? data.unverified?.length ?? 0}</span>
          <span className="text-[11px] font-bold rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 text-amber-300">Duplicate Roblox links: {c.duplicateRoblox ?? data.duplicates?.length ?? 0}</span>
          <span className="text-[11px] font-bold rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-1 text-amber-300">Inactive 14d: {c.inactive14d ?? data.inactive14d?.length ?? 0}</span>
        </div>
      </div>
      <ProfileCard title={`Unverified staff (${data.unverified?.length || 0})`}>
        {data.unverified?.length ? data.unverified.map((s) => <Row key={s.discordId} name={s.username || s.discordId} sub={s.discordId} />) : <p className="text-zinc-600 text-sm italic">Everyone tracked is verified.</p>}
      </ProfileCard>
      <ProfileCard title={`Duplicate Roblox links (${data.duplicates?.length || 0})`}>
        {data.duplicates?.length ? data.duplicates.map((d) => (
          <div key={d.robloxId} className="flex flex-wrap items-center gap-2 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5">
            <a href={`https://www.roblox.com/users/${d.robloxId}/profile`} target="_blank" rel="noreferrer" className="text-rose-300 font-bold hover:underline inline-flex items-center gap-1">{d.robloxUsername || d.robloxId} <ExternalLink className="w-3 h-3" /></a>
            <span className="text-zinc-500 text-xs">{d.discordIds.join(" · ")}</span>
          </div>
        )) : <p className="text-zinc-600 text-sm italic">No Roblox account is linked to more than one Discord.</p>}
      </ProfileCard>
      <ProfileCard title={`Alt-account flags (${altFlags?.count ?? "..."})`}>
        <p className="text-zinc-500 text-xs mb-3">Roblox accounts linked to multiple Discord accounts, or linked to an account with an active ER:LC ban. Computed live from verifications + bans.</p>
        {altFlags === null ? <p className="text-zinc-500 text-sm italic">Checking linked accounts...</p> : altFlags.flags?.length ? altFlags.flags.map((f, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2 bg-black/40 border border-rose-500/25 rounded-xl px-3.5 py-2.5 mb-2">
            <Flag className="w-4 h-4 text-rose-300 shrink-0" />
            <span className="text-zinc-100 font-bold text-sm">{f.discordUsername || f.discordId}</span>
            <span className="text-rose-300 text-xs font-semibold">{f.robloxUsername || f.robloxId}</span>
            <span className={`text-[10px] font-bold rounded-full px-2 py-0.5 uppercase ${f.reason === "shared_roblox" ? "bg-amber-500/15 text-amber-300" : "bg-rose-500/20 text-rose-200"}`}>{f.reason === "shared_roblox" ? "Shared Roblox account" : f.reason === "banned_roblox" ? "Banned Roblox account" : "Possible banned alt"}</span>
            <span className="text-zinc-500 text-xs">also linked to {(f.matched || []).map((m) => m.discordUsername || m.discordId).join(", ") || "-"}</span>
          </div>
        )) : <p className="text-zinc-600 text-sm italic">No shared or banned linked accounts found.</p>}
      </ProfileCard>
      <ProfileCard title={`No shifts in 14 days (${data.inactive14d?.length || 0})`}>
        {data.inactive14d?.length ? data.inactive14d.map((s) => <Row key={s.discordId} name={s.username || s.discordId} sub={s.discordId} />) : <p className="text-zinc-600 text-sm italic">Every tracked staffer shifted within 14 days.</p>}
      </ProfileCard>
    </div>
  );
}

// ───────────────────── VERIFIED MEMBERS ─────────────────────
function VerifiedTab() {
  const [rows, setRows] = useState(null);
  const [q, setQ] = useState("");
  const loadRows = () => {
    apiFetch("/api/admin/verifications").then((r) => r.json()).then((d) => { if (!d.error) setRows(d.verifications || []); else setRows([]); }).catch(() => setRows([]));
  };
  useEffect(loadRows, []);
  useAutoRefresh([], loadRows);
  const [busyId, setBusyId] = useState("");
  const [holdEnabled, setHoldEnabled] = useState(null);
  const [scanning, setScanning] = useState(false);
  useEffect(() => {
    apiFetch("/api/admin/verify-hold").then((r) => r.json()).then((d) => { if (typeof d.verifyHoldAlt === "boolean") setHoldEnabled(d.verifyHoldAlt); }).catch(() => null);
  }, []);
  const toggleHold = async () => {
    const next = !holdEnabled;
    try {
      const res = await apiFetch("/api/admin/verify-hold", { method: "PUT", body: JSON.stringify({ verifyHoldAlt: next }) });
      const d = await res.json().catch(() => ({}));
      if (d.verifyHoldAlt === next) { setHoldEnabled(next); notify(next ? "Verification hold ON - verifications linked to banned accounts will be held for review." : "Verification hold OFF."); }
      else notify(d.error || "Could not update the hold setting.", "error");
    } catch (e) { notify(e.message, "error"); }
  };
  const rescanAlts = async () => {
    setScanning(true);
    try {
      const res = await apiFetch("/api/management/alt-scan", { method: "POST" });
      const d = await res.json().catch(() => ({}));
      if (d.success) notify(`Alt scan complete - ${d.groups} shared-Roblox group(s), ${d.links} link(s) recorded across ${d.scanned} verifications.`);
      else notify(d.error || "Alt scan failed.", "error");
    } catch (e) { notify(e.message, "error"); } finally { setScanning(false); }
    try { const r = await apiFetch("/api/admin/verifications").then((x) => x.json()); if (!r.error) setRows(r.verifications || []); } catch { /* keep current rows */ }
  };
  const removeVerification = async (r) => {
    const name = r.discordUsername || r.discordId;
    if (!(await confirmAction({ title: `Remove verification for ${name}?`, message: "This deletes their linked Roblox account, strips the Verified role (and resets their nickname), and puts them back to Unverified. They will have to verify again from the panel to regain access.", confirmText: "Remove verification", danger: true }))) return;
    setBusyId(r.discordId);
    try {
      const res = await apiFetch(`/api/admin/verifications/${r.discordId}`, { method: "DELETE" });
      const d = await res.json().catch(() => ({}));
      if (d.success) { notify(`Verification removed for ${name}.`); setRows((prev) => (prev || []).filter((x) => x.discordId !== r.discordId)); }
      else notify(d.error || "Could not remove verification.", "error");
    } catch (e) { notify(e.message, "error"); }
    finally { setBusyId(""); }
  };
  const filtered = useMemo(() => {
    if (!rows) return [];
    const s = q.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter((r) => [r.discordId, r.discordUsername, r.robloxId, r.robloxUsername].some((v) => String(v || "").toLowerCase().includes(s)));
  }, [rows, q]);
  return (
    <div className="card p-5 space-y-4">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-white font-extrabold flex items-center gap-2"><BadgeCheck className="w-4 h-4 text-rose-400" /> Verified Members</h2>
          <p className="text-zinc-500 text-xs mt-1">Everyone who ran Discord verification - the linked Roblox account and when they verified. Removing a verification strips the Verified role and deletes the link, so they must verify again.{rows ? ` ${rows.length} total.` : ""}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={rescanAlts} disabled={scanning} title="Rebuild the shared-Roblox link graph from all verifications" className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-zinc-300 hover:bg-white/10 transition disabled:opacity-50"><RefreshCw className={`w-3.5 h-3.5 ${scanning ? "animate-spin" : ""}`} /> {scanning ? "Scanning..." : "Rescan alt links"}</button>
          {holdEnabled !== null && (
            <button onClick={toggleHold} title="When ON, the bot holds (does not grant Verified) any verification whose Roblox account is also linked to a blacklisted/banned Discord" className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${holdEnabled ? "border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25" : "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"}`}><ShieldAlert className="w-3.5 h-3.5" /> Verify-hold {holdEnabled ? "ON" : "OFF"}</button>
          )}
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Discord / Roblox..." className={`${INPUT} pl-9 w-64`} />
        </div>
      </div>
      {rows && rows.some((r) => r.alt?.bannedLinked) && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span><strong>{rows.filter((r) => r.alt?.bannedLinked).length} member(s)</strong> verified to a Roblox account that is also linked to a blacklisted/banned Discord account - possible ban evasion. Open the member in the dossier to see the linked accounts.</span>
        </div>
      )}
      {rows === null ? (
        <p className="text-zinc-500 text-sm italic">Loading verifications...</p>
      ) : filtered.length === 0 ? (
        <p className="text-zinc-500 text-sm italic">No verified members match your search.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[760px]">
            <thead><tr className="text-zinc-500 text-[11px] uppercase tracking-wide border-b border-white/5">
              <th className="py-2 pr-3">Discord</th><th className="py-2 pr-3">Roblox account</th><th className="py-2 pr-3">Verified</th><th className="py-2 text-right">Actions</th>
            </tr></thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.discordId} className="border-b border-white/5">
                  <td className="py-2 pr-3">
                    <span className="text-zinc-100 font-bold">{r.discordUsername || r.discordId}</span>
                    {r.discordUsername && <span className="block text-zinc-600 text-[11px]">{r.discordId}</span>}
                    {r.alt?.links > 0 && (
                      <span className={`inline-flex mt-1 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${r.alt.bannedLinked ? "border-rose-500/40 bg-rose-500/15 text-rose-300" : "border-amber-500/30 bg-amber-500/10 text-amber-300"}`} title={r.alt.bannedLinked ? "Shares a Roblox account with a blacklisted/banned Discord account" : "Shares a Roblox account with another Discord account"}>
                        <ShieldAlert className="w-3 h-3" /> {r.alt.bannedLinked ? "Banned alt link" : `Alt link ×${r.alt.links}`}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-3">
                    <a href={`https://www.roblox.com/users/${r.robloxId}/profile`} target="_blank" rel="noreferrer" className="text-rose-300 font-bold hover:underline inline-flex items-center gap-1">{r.robloxUsername || r.robloxId} <ExternalLink className="w-3 h-3" /></a>
                    <span className="block text-zinc-600 text-[11px]">ID {r.robloxId}</span>
                  </td>
                  <td className="py-2 pr-3 text-zinc-400 tabular-nums whitespace-nowrap">{r.verifiedAt ? fmtDateTime(r.verifiedAt) : "-"}</td>
                  <td className="py-2 text-right whitespace-nowrap">
                    <button disabled={busyId === r.discordId} onClick={() => removeVerification(r)} className={`${BTN_RED} disabled:opacity-50`}>{busyId === r.discordId ? "Removing..." : "Remove verification"}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ───────────────────────── OVERVIEW ─────────────────────────
function OverviewTab() {
  const [status, setStatus] = useState(null);
  const [stats, setStats] = useState(null);
  const [overview, setOverview] = useState(null);
  const [audit, setAudit] = useState([]);
  const [reviewQueue, setReviewQueue] = useState(null);
  const [auditQuery, setAuditQuery] = useSavedFilter("administration.audit-search", "");
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [voteOpen, setVoteOpen] = useState(false);
  const [voteBusy, setVoteBusy] = useState(false);
  const [voteRequired, setVoteRequired] = useState("");

  const load = () => {
    setLoadError("");
    Promise.all([
      apiFetch("/api/admin/session/status").then((r) => r.json()).catch(() => null),
      apiFetch("/api/stats/dashboard").then((r) => r.json()).catch(() => null),
      apiFetch("/api/admin/overview").then((r) => r.json()).catch(() => null),
      apiFetch("/api/management/audit?limit=100").then((r) => r.json()).catch(() => null),
      apiFetch("/api/management/review-queue").then((r) => r.json()).catch(() => null),
    ]).then(([s, d, o, a, rq]) => {
      if (!s || s?.error || !d || d?.error || !o || o?.error || !a || a?.error || !rq || rq?.error) {
        setLoadError("One or more dashboard services did not respond. Missing counts and activity are unavailable, not zero.");
      }
      setStatus(s && !s.error ? s : null);
      setStats(d && !d.error ? d : null);
      setOverview(o && !o.error ? o : null);
      setAudit(Array.isArray(a) ? a : []);
      setReviewQueue(rq && !rq.error ? rq : null);
      setLoading(false);
    });
  };

  useEffect(() => { load(); }, []);

  // Keep the ER:LC status card live instead of frozen at page load.
  useEffect(() => {
    const iv = setInterval(() => {
      apiFetch("/api/admin/session/status").then((r) => r.json()).then((s) => { if (s && !s.error) setStatus(s); }).catch(() => {});
    }, 15000);
    return () => clearInterval(iv);
  }, []);
  useAutoRefresh(["staff-ops", "audit", "infractions"], load, 30000);

  const sessionAction = async (action) => {
    if (action === "shutdown" && !(await confirmAction({ title: "Shut down the ER:LC server?", message: "Active shifts will be auto-ended after 15 minutes.", confirmText: "Shut down", danger: true }))) return;
    setBusy(action);
    try {
      const res = await apiFetch(`/api/admin/session/${action}`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (data.success || res.ok) {
        notify(`Session ${action} executed!`, "success");
        setTimeout(load, 1500);
      } else {
        notify(data.error || "Session request failed", "error");
      }
    } catch (err) {
      notify(err.message || "Failed to execute session command", "error");
    }
    setBusy("");
  };

  const submitVote = async () => {
    const requiredVotes = Math.round(Number(voteRequired));
    if (!Number.isInteger(requiredVotes) || requiredVotes < 1 || requiredVotes > 500) return notify("Enter how many votes are required (1-500).", "error");
    setVoteBusy(true);
    try {
      const r = await apiFetch("/api/management/session-vote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ requiredVotes }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return notify(d.error || "Could not post the session vote.", "error");
      notify(`Session vote posted - ${requiredVotes} votes required to start.`, "success");
      setVoteOpen(false);
      setVoteRequired("");
    } catch (e) { notify(e.message, "error"); } finally { setVoteBusy(false); }
  };

  const endAllShifts = async () => {
    if (!(await confirmAction({
      title: "End ALL active shifts?",
      message: "Every on-duty and on-break shift will be ended immediately, duty roles removed, and the shift log posted. This cannot be undone.",
      confirmText: "End all shifts",
      danger: true,
    }))) return;
    setBusy("end-all");
    try {
      const res = await apiFetch("/api/admin/shifts/end-all", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (data.success) { notify(`Ended ${data.ended} shift${data.ended === 1 ? "" : "s"}.`, "success"); load(); }
      else notify(data.error || "Failed to end shifts", "error");
    } catch (e) { notify(e.message, "error"); }
    setBusy("");
  };

  const clearCaches = async () => {
    if (!(await confirmAction({
      title: "Clear API caches?",
      message: "The staff-list and guild-roles caches will be rebuilt on next use. Use this after changing Discord roles so the dashboard picks it up immediately.",
      confirmText: "Clear API Caches",
      danger: true,
    }))) return;
    setBusy("cache");
    try {
      const res = await apiFetch("/api/admin/cache/clear", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (data.success) { notify("Caches cleared - they'll rebuild on next use.", "success"); load(); }
      else notify(data.error || "Failed to clear caches", "error");
    } catch (e) { notify(e.message, "error"); }
    setBusy("");
  };

  const fmtUptime = (sec) => {
    if (sec == null) return "-";
    const d = Math.floor(sec / 86400);
    const h = Math.floor((sec % 86400) / 3600);
    const m = Math.floor((sec % 3600) / 60);
    if (d) return `${d}d ${h}h`;
    if (h) return `${h}h ${m}m`;
    return `${m}m`;
  };

  const fmtAge = (ms) => {
    if (ms == null) return null;
    const m = Math.floor(ms / 60000);
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h ${m % 60}m`;
    return `${Math.floor(h / 24)}d ${h % 24}h`;
  };

  const system = overview?.system;
  const tierCounts = overview?.staffTiers || {};
  const tierEntries = ROLE_ORDER.filter((r) => tierCounts[r] != null).map((r) => [r, tierCounts[r]]);
  const maxTier = Math.max(1, ...tierEntries.map(([, n]) => n));

  const opCounters = [
    { label: "Active Shifts", value: stats?.activeShifts ?? overview?.counts?.activeShifts },
    { label: "Punishments Today", value: stats?.todayPunishments },
    { label: "Open Tickets", value: overview?.counts?.openTickets },
    { label: "Active Infractions", value: overview?.counts?.activeInfractions },
    { label: "Pending LOA", value: overview?.counts?.pendingLOA },
    { label: "Pending BOLOs", value: overview?.counts?.pendingBOLO },
  ];

  return (
    <div className="space-y-6">
      {loadError && <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-200">{loadError} Use Refresh after the API is back online.</p>}
      <div className="flex justify-end">
        <button onClick={load} className="bg-white/5 hover:bg-white/10 border border-white/10 text-white p-2 rounded-lg transition-all active:scale-[0.95]" title="Refresh everything">
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Review queue - oldest pending item per human-review queue */}
      {reviewQueue && (
        <div className="card p-6">
          <h2 className="text-lg font-bold text-white flex items-center gap-2"><Inbox className="w-5 h-5 text-rose-500" /> Review Queue</h2>
          <p className="text-xs text-zinc-500 mt-1">Pending appeals, LOAs, BOLOs, applications and player reports. Anything waiting over 48h is flagged <span className="text-rose-400 font-semibold">OVERDUE</span>.</p>
          <div className="mt-2 divide-y divide-white/5">
            {(reviewQueue.queues || []).map((q) => (
              <div key={q.key} className="py-3 flex flex-wrap items-center gap-3">
                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${q.count ? (q.overdue ? "bg-rose-500 animate-pulse" : "bg-amber-400") : "bg-emerald-400"}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-white">{q.label} <span className="text-zinc-500 font-semibold">· {q.count == null ? "-" : q.count} pending</span></p>
                  <p className="text-xs text-zinc-500 truncate mt-0.5">
                    {q.count === 0 ? "Nothing waiting - all clear." : q.oldestLabel ? <>Longest unreviewed: <span className="text-zinc-300">{q.oldestLabel}</span>{q.oldestByName ? <> by <span className="text-zinc-300">{q.oldestByName}</span></> : null}</> : "-"}
                  </p>
                </div>
                {q.count > 0 && <span className={`text-xs font-bold tabular-nums ${q.overdue ? "text-rose-300" : "text-zinc-400"}`}>waiting {fmtAge(q.ageMs)}</span>}
                {q.overdue && <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-widest bg-rose-500 text-white">Overdue</span>}
                <a href={q.href} className={BTN_GHOST}><ExternalLink className="w-3.5 h-3.5" /> Review</a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ER:LC session status + controls */}
      <div className="card p-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-rose-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="relative flex items-center justify-between flex-wrap gap-3 mb-6">
          <h2 className="text-lg font-bold text-white flex items-center gap-2"><Server className="w-5 h-5 text-rose-500" /> ER:LC Server Session</h2>
          <span className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-widest border flex items-center gap-2 ${status?.isOnline ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border-rose-500/20"}`}>
            <span className={`w-2 h-2 rounded-full ${status?.isOnline ? "bg-emerald-400 animate-pulse" : "bg-rose-400"}`} />
            {loading ? "Checking..." : status?.isOnline ? "Online" : "Offline"}
          </span>
        </div>

        <div className="relative grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          {[
            { label: "Players", value: status ? `${status.players ?? 0}/${status.maxPlayers || 40}` : "-" },
            { label: "Queue", value: status?.queue ?? "-" },
            { label: "Staff In-Game", value: status?.staffInGame ?? status?.staff ?? "-" },
            { label: "Join Code", value: status?.joinCode || "-", mono: true },
          ].map((c) => (
            <div key={c.label} className="bg-black/40 border border-white/5 p-4 rounded-xl min-w-0">
              <p className="text-zinc-500 text-[10px] uppercase font-bold mb-1">{c.label}</p>
              <p className={`text-xl font-extrabold text-white truncate ${c.mono ? "font-mono text-rose-400 tracking-wider" : "tabular-nums"}`}>{c.value}</p>
            </div>
          ))}
        </div>

        <div className="relative flex flex-wrap gap-3">
          <button onClick={() => sessionAction("start")} disabled={!!busy} className="flex items-center gap-2 bg-rose-600 hover:bg-rose-500 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-all shadow-lg shadow-rose-900/30 active:scale-[0.97] disabled:opacity-50">
            <Play className="w-4 h-4" /> {busy === "start" ? "Starting..." : "Start Session"}
          </button>
          <button onClick={() => sessionAction("boost")} disabled={!!busy} className="flex items-center gap-2 bg-amber-600/15 hover:bg-amber-600 text-amber-300 hover:text-white border border-amber-600/25 px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.97] disabled:opacity-50">
            <Zap className="w-4 h-4" /> {busy === "boost" ? "Boosting..." : "Boost Player Count"}
          </button>
          <button onClick={() => sessionAction("shutdown")} disabled={!!busy} className="flex items-center gap-2 bg-white/5 hover:bg-rose-600 text-white border border-white/10 px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.97] disabled:opacity-50">
            <Power className="w-4 h-4" /> {busy === "shutdown" ? "Shutting down..." : "Shutdown Server"}
          </button>
          <button onClick={() => setVoteOpen(true)} disabled={!!busy} className="flex items-center gap-2 bg-sky-600 hover:bg-sky-500 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-all shadow-lg shadow-sky-900/30 active:scale-[0.97] disabled:opacity-50">
            <Vote className="w-4 h-4" /> Session Vote
          </button>
        </div>
      </div>

      {voteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70" onClick={() => !voteBusy && setVoteOpen(false)}>
          <div className="w-full max-w-lg rounded-2xl border border-zinc-700 bg-zinc-900 p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-white font-bold flex items-center gap-2 mb-1"><Vote className="w-5 h-5 text-sky-400" /> New session vote</h3>
            <p className="text-zinc-500 text-xs mb-4">Posts the preset session vote embed (same as <span className="text-zinc-300 font-bold">/session vote</span>) in the sessions channel, pinging the preset session notification role. When the required votes are reached, the bot announces the session startup and DMs every voter. Only the required vote count can be configured - everything else is preset in the bot.</p>
            <label className="block text-xs font-bold text-zinc-300">Votes required *
              <input type="number" min="1" max="500" value={voteRequired} onChange={(e) => setVoteRequired(e.target.value)} placeholder="e.g. 15" className="mt-1 w-full rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-2 text-sm text-white outline-none focus:border-sky-500" />
            </label>
            <div className="flex gap-2 mt-5">
              <button onClick={() => setVoteOpen(false)} disabled={voteBusy} className="flex-1 rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm font-bold text-zinc-200 hover:bg-zinc-700 disabled:opacity-50 cursor-pointer">Cancel</button>
              <button onClick={submitVote} disabled={voteBusy} className="flex-1 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-sky-500 disabled:opacity-50 cursor-pointer">{voteBusy ? "Posting..." : "Post session vote"}</button>
            </div>
          </div>
        </div>
      )}

      {/* System / bot health + Operations */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-6">
          <h3 className="text-white font-bold flex items-center gap-2 mb-4"><Activity className="w-5 h-5 text-emerald-400" /> Dashboard API &amp; Bot</h3>
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="text-zinc-500 flex items-center gap-2"><TimerReset className="w-4 h-4" /> API uptime</span>
              <span className="text-white font-bold tabular-nums">{fmtUptime(system?.uptimeSec)}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-zinc-500 flex items-center gap-2"><Database className="w-4 h-4" /> MongoDB</span>
              <span className={`font-bold ${system?.mongo === "connected" ? "text-emerald-400" : "text-rose-400"}`}>{system?.mongo || "-"}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-zinc-500 flex items-center gap-2"><Bot className="w-4 h-4" /> Discord bot token</span>
              <span className="text-white font-bold">{overview?.bot ? `${overview.bot.username}` : "-"}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-zinc-500">Memory / Node</span>
              <span className="text-zinc-300 tabular-nums">{system ? `${system.memoryMB} MB · ${system.node}` : "-"}</span>
            </div>
          </div>
        </div>

        <div className="card p-6">
          <h3 className="text-white font-bold flex items-center gap-2 mb-4"><Shield className="w-5 h-5 text-emerald-400" /> Operations</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-center">
            {opCounters.map((c) => (
              <div key={c.label} className="bg-black/40 border border-white/5 rounded-xl p-3">
                <p className="text-zinc-500 text-[10px] uppercase font-bold">{c.label}</p>
                <p className="text-white text-xl font-extrabold tabular-nums mt-1">{c.value ?? "-"}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Guild + staff tiers */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-6">
          <h3 className="text-white font-bold flex items-center gap-2 mb-4"><Users className="w-5 h-5 text-indigo-400" /> Discord Guild</h3>
          <div className="flex items-center gap-3 mb-4 min-w-0">
            {overview?.guild?.icon
              ? <img src={overview.guild.icon} alt="" className="w-12 h-12 rounded-2xl border border-white/10 shrink-0" />
              : <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center shrink-0"><Server className="w-5 h-5 text-zinc-400" /></div>}
            <div className="min-w-0">
              <p className="text-white font-extrabold truncate">{overview?.guild?.name || stats?.serverName || "-"}</p>
              <p className="text-zinc-500 text-xs">Members <span className="text-zinc-200 font-bold tabular-nums">{overview?.guild?.memberCount ?? stats?.memberCount ?? "-"}</span> · Online <span className="text-emerald-400 font-bold tabular-nums">{overview?.guild?.onlineCount ?? stats?.onlineCount ?? "-"}</span></p>
            </div>
          </div>
          <div className="space-y-2">
            {tierEntries.length === 0 && <p className="text-zinc-500 text-xs italic">Staff tier counts unavailable (cache cold - open Management → Staff once, or they appear here on refresh).</p>}
            {tierEntries.map(([tier, n]) => (
              <div key={tier} className="flex items-center gap-3">
                <span className="text-zinc-400 text-xs font-bold w-32 truncate">{ROLE_LABELS[tier] || tier}</span>
                <div className="flex-1 h-2 rounded-full bg-white/5 overflow-hidden">
                  <div className="h-full rounded-full bg-rose-500/70 transition-all" style={{ width: `${Math.max(4, Math.round((n / maxTier) * 100))}%` }} />
                </div>
                <span className="text-white text-xs font-bold tabular-nums w-8 text-right">{n}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent audit activity */}
        <div className="card p-6">
          <h3 className="text-white font-bold flex items-center gap-2 mb-3"><History className="w-5 h-5 text-amber-400" /> Recent Audit Activity</h3>
          <div className="mb-3">
            <input value={auditQuery} onChange={(e) => setAuditQuery(e.target.value)} placeholder="Search actions, targets, actors..." className={INPUT} />
            <p className="text-zinc-600 text-[11px] mt-2">{audit.length} entries loaded (newest first)</p>
          </div>
          {audit.length === 0 ? (
            <p className="text-zinc-500 text-sm italic">No audit entries yet.</p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {audit.filter((a) => !auditQuery || [a.action, a.targetType, a.targetId, a.actorId].join(" ").toLowerCase().includes(auditQuery.trim().toLowerCase())).map((a) => (
                <div key={a._id} className="flex items-start justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <p className="text-zinc-200 font-bold truncate">{a.action}</p>
                    <p className="text-zinc-500 text-[11px] truncate">{a.targetType} · <span className="font-mono">{String(a.targetId || "").slice(0, 18)}</span> · by <span className="font-mono">{String(a.actorId || "").slice(0, 10)}...</span></p>
                  </div>
                  <span className="text-zinc-600 text-[10px] tabular-nums shrink-0">{new Date(a.timestamp).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Danger zone */}
      <div className="card p-6 border-rose-500/20 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-rose-500/5 rounded-full blur-3xl pointer-events-none" />
        <h3 className="relative text-white font-bold flex items-center gap-2 mb-1"><AlertTriangle className="w-5 h-5 text-rose-400" /> Danger Zone</h3>
        <p className="relative text-zinc-500 text-xs mb-5">Irreversible bulk actions. Both are audit-logged and announced in the shift log where relevant.</p>
        <div className="relative flex flex-wrap gap-3">
          <button onClick={endAllShifts} disabled={!!busy} className="flex items-center gap-2 bg-rose-600/15 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-600/30 px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.97] disabled:opacity-50">
            <TimerReset className="w-4 h-4" /> {busy === "end-all" ? "Ending..." : "End All Active Shifts"}
          </button>
          <button onClick={clearCaches} disabled={!!busy} className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-zinc-200 border border-white/10 px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.97] disabled:opacity-50">
            <Eraser className="w-4 h-4" /> {busy === "cache" ? "Clearing..." : "Clear API Caches"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ───────────────────────── STAFF ACTIVITY ─────────────────────────
function StaffActivityTab() {
  const [rows, setRows] = useState(null);
  const [activityAvailable, setActivityAvailable] = useState(true);
  const [filter, setFilter] = useState("all");

  const load = () => {
    apiFetch("/api/admin/staff-activity")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) { notify(d.error, "error"); setRows([]); return; }
        setRows(Array.isArray(d.rows) ? d.rows : []);
        setActivityAvailable(d.activityAvailable !== false);
      })
      .catch(() => setRows([]));
  };
  useEffect(load, []);
  useAutoRefresh(["activity"], load, 30000);

  const shown = useMemo(() => {
    if (!rows) return [];
    if (filter === "inactive") return rows.filter((r) => r.inactive);
    if (filter === "ingame") return rows.filter((r) => r.inGameNow);
    return rows;
  }, [rows, filter]);

  return (
    <div className="space-y-4">
      <div className="card p-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-white font-extrabold flex items-center gap-2"><Activity className="w-5 h-5 text-rose-400" /> Staff Activity - last 14 days</h2>
            <p className="text-zinc-500 text-xs mt-1">
              Shifts from the shift system + Discord messages/voice from the bot. Staff with <b className="text-rose-300">no shift and no Discord message in 7+ days</b> are flagged inactive.
            </p>
          </div>
          <div className="flex gap-1.5">
            {[["all", "Everyone"], ["inactive", "Inactive only"], ["ingame", "In-game now"]].map(([id, label]) => (
              <button key={id} onClick={() => setFilter(id)} className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${filter === id ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10"}`}>{label}</button>
            ))}
          </div>
        </div>
        {!activityAvailable && (
          <p className="mt-3 text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-xl px-3 py-2 text-xs">
            Discord per-user activity is empty so far - it starts filling once the updated bot (with per-user message/voice tracking) is deployed and members talk in Discord.
          </p>
        )}
      </div>

      {rows === null ? (
        <p className="text-zinc-500 text-sm italic px-1">Loading staff activity...</p>
      ) : shown.length === 0 ? (
        <p className="text-zinc-500 text-sm italic px-1">Nobody matches this filter.</p>
      ) : (
        <div className="space-y-2">
          {shown.map((r) => (
            <div key={r.discordId} className={`card p-4 flex flex-wrap items-center gap-4 ${r.inactive ? "border-rose-500/30" : ""}`}>
              <div className="min-w-0 w-48">
                <p className="text-white font-bold truncate">{r.username}</p>
                <p className="text-zinc-500 text-[11px]">{ROLE_LABELS[r.role] || r.role} · <span className="font-mono">{r.discordId}</span></p>
              </div>
              <div className="flex gap-4 text-center text-xs">
                <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Shifts</p><p className="text-white font-extrabold tabular-nums">{r.shifts14d} · {fmtDur(r.shiftMinutes14d)}</p></div>
                <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Last shift</p><p className="text-zinc-200 font-bold">{fmtDate(r.lastShiftAt)}</p></div>
                <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Discord msgs</p><p className="text-white font-extrabold tabular-nums">{r.messages14d}</p></div>
                <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Voice</p><p className="text-white font-extrabold tabular-nums">{fmtMins(r.vcMinutes14d)}</p></div>
                <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Last msg</p><p className="text-zinc-200 font-bold">{r.lastMessageDay ? fmtDate(r.lastMessageDay + "T12:00:00Z") : "never"}</p></div>
              </div>
              <div className="ml-auto flex gap-1.5 flex-wrap">
                {r.inGameNow && <span className="px-2 py-1 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">IN-GAME NOW</span>}
                {r.inactive && <span className="px-2 py-1 rounded-md text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30 flex items-center gap-1"><ShieldAlert className="w-3 h-3" /> INACTIVE 7D+</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ───────────────────────── MARKETPLACE ─────────────────────────
function MarketplaceTab() {
  const [ads, setAds] = useState([]);
  const [posted, setPosted] = useState([]);
  const [tiers, setTiers] = useState({});
  const [viewAd, setViewAd] = useState(null);
  const [busyId, setBusyId] = useState("");
  const [mode, setMode] = useState("role"); // role | ad
  const [form, setForm] = useState({ discordId: "", gamepassId: "", reason: "" });
  const [revokeForm, setRevokeForm] = useState({ discordId: "", gamepassId: "", reason: "" });

  const load = () => {
    apiFetch("/api/admin/marketplace/ads?status=queued,pending_review")
      .then((r) => r.json())
      .then((d) => {
        setAds(Array.isArray(d.ads) ? d.ads : []);
        if (d.tiers) setTiers(d.tiers);
      })
      .catch(() => {});
    apiFetch("/api/admin/marketplace/ads?status=posted")
      .then((r) => r.json())
      .then((d) => setPosted(Array.isArray(d.ads) ? d.ads.slice(0, 8) : []))
      .catch(() => {});
  };
  useEffect(load, []);
  useAutoRefresh(["marketplace"], load, 30000);

  const patchAd = async (id, body, msg) => {
    setBusyId(id);
    try {
      const res = await apiFetch(`/api/admin/marketplace/ads/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success) { notify(msg, "success"); load(); if (viewAd?._id === id) setViewAd(d.ad); }
      else notify(d.error || "Failed to update advertisement", "error");
    } catch (e) { notify(e.message, "error"); }
    setBusyId("");
  };
  const moveAd = async (id, direction) => {
    setBusyId(id + direction);
    try {
      const res = await apiFetch(`/api/admin/marketplace/ads/${id}/move`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ direction }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success) setAds(d.ads);
      else notify(d.error || "Could not move", "error");
    } catch (e) { notify(e.message, "error"); }
    setBusyId("");
  };
  const revokeAd = async (ad) => {
    if (!(await confirmAction({ title: "Remove this advertisement from the queue?", message: "It will be marked revoked and the bot will no longer post it.", confirmText: "Revoke", danger: true }))) return;
    patchAd(ad._id, { status: "revoked" }, "Advertisement revoked.");
  };

  const tierEntries = Object.entries(tiers);
  const roleTiers = tierEntries.filter(([, t]) => t.type === "role");
  const adTiers = tierEntries.filter(([, t]) => t.type !== "role");
  const pending = ads.filter((a) => a.status === "pending_review");
  const queued = ads.filter((a) => a.status === "queued");

  const submitGrant = async () => {
    try {
      if (mode === "role") {
        const res = await apiFetch("/api/admin/marketplace/grant-role", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ discordId: form.discordId.trim(), gamepassId: form.gamepassId, reason: form.reason || "" }) });
        const d = await res.json().catch(() => ({}));
        if (res.ok) notify("Gift DM sent - they'll get the role when they claim it.", "success");
        else notify(d.error || "Grant failed", "error");
      } else {
        const res = await apiFetch("/api/admin/marketplace/grant-ad", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ discordId: form.discordId.trim(), gamepassId: form.gamepassId, reason: form.reason || "" }) });
        const d = await res.json().catch(() => ({}));
        if (res.ok) notify("Gift DM sent - they'll claim it and submit their advertisement themselves.", "success");
        else notify(d.error || "Grant failed", "error");
      }
    } catch (e) { notify(e.message, "error"); }
  };
  const submitRevokeRole = async () => {
    if (!(await confirmAction({ title: "Revoke this marketplace role?", message: "The member will immediately lose the AKSRP Plus/Premium role in Discord.", confirmText: "Revoke role", danger: true }))) return;
    try {
      const res = await apiFetch("/api/admin/marketplace/revoke-role", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ discordId: revokeForm.discordId.trim(), gamepassId: revokeForm.gamepassId, reason: revokeForm.reason || "" }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok) notify("Marketplace role revoked.", "success");
      else notify(d.error || "Revoke failed", "error");
    } catch (e) { notify(e.message, "error"); }
  };

  const AdRow = ({ ad, i, total, showMove }) => (
    <div className="bg-black/40 border border-white/5 rounded-xl p-3.5 flex flex-wrap items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-white text-sm font-bold truncate">
          {ad.priority && <Star className="w-3.5 h-3.5 text-amber-400 inline mr-1 -mt-0.5" fill="currentColor" />}
          {ad.tierName} <span className="text-zinc-500 font-normal">· {ad.ownerName || ad.userId}</span>
        </p>
        <p className="text-zinc-400 text-xs truncate mt-0.5">{ad.tierType === "giveaway" ? `Prize: ${ad.giveawayPrize || "-"}` : ad.adContent || "-"}</p>
        <p className="text-zinc-600 text-[10px] mt-0.5">Queued {fmtDateTime(ad.queuedAt)} · Roblox ID <span className="font-mono">{ad.robloxId}</span></p>
      </div>
      <div className="flex gap-1.5 flex-wrap">
        <button onClick={() => setViewAd(ad)} className={BTN_GHOST}><Eye className="w-3.5 h-3.5" /> View advertisement</button>
        {showMove && (
          <>
            <button disabled={i === 0 || !!busyId} onClick={() => moveAd(ad._id, "up")} className={BTN_GHOST} title="Move up"><ArrowUp className="w-3.5 h-3.5" /></button>
            <button disabled={i === total - 1 || !!busyId} onClick={() => moveAd(ad._id, "down")} className={BTN_GHOST} title="Move down"><ArrowDown className="w-3.5 h-3.5" /></button>
            <button disabled={!!busyId} onClick={() => patchAd(ad._id, { priority: !ad.priority }, ad.priority ? "Priority removed." : "Marked priority - posts first.")} className={ad.priority ? `${BTN} bg-amber-500/20 text-amber-200 border border-amber-500/40` : BTN_GHOST}><Star className="w-3.5 h-3.5" /> {ad.priority ? "Priority" : "Priority"}</button>
            <button disabled={!!busyId} onClick={() => revokeAd(ad)} className={BTN_RED}><Trash2 className="w-3.5 h-3.5" /> Revoke</button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4 items-start">
        <div className="xl:col-span-3 space-y-4">
          {pending.length >= 0 && (
            <div className="card p-5 border-amber-500/20">
              <h3 className="text-white font-extrabold flex items-center gap-2 mb-1"><ShieldAlert className="w-5 h-5 text-amber-400" /> Pending Review ({pending.length})</h3>
              <p className="text-zinc-500 text-xs mb-3">Submitted by members through the bot. Approve to add them to the queue, or deny.</p>
              <div className="space-y-2">
                {pending.map((ad) => (
                  <div key={ad._id} className="bg-black/40 border border-amber-500/15 rounded-xl p-3.5 flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-white text-sm font-bold truncate">{ad.tierName} <span className="text-zinc-500 font-normal">· {ad.ownerName || ad.userId}</span></p>
                      <p className="text-zinc-400 text-xs truncate mt-0.5">{ad.tierType === "giveaway" ? `Prize: ${ad.giveawayPrize || "-"}` : ad.adContent || "-"}</p>
                    </div>
                    <div className="flex gap-1.5">
                      <button onClick={() => setViewAd(ad)} className={BTN_GHOST}><Eye className="w-3.5 h-3.5" /> View</button>
                      <button disabled={!!busyId} onClick={() => patchAd(ad._id, { status: "queued" }, "Approved and queued.")} className={BTN_GREEN}><Check className="w-3.5 h-3.5" /> Approve</button>
                      <button disabled={!!busyId} onClick={async () => { const reason = await promptAction({ title: "Deny this advertisement?", message: "The member gets this reason by DM and the Discord review card flips to Denied.", placeholder: "Reason for denying...", confirmText: "Deny", danger: true, required: true }); if (reason) patchAd(ad._id, { status: "denied", denyReason: reason }, "Advertisement denied."); }} className={BTN_RED}><X className="w-3.5 h-3.5" /> Deny</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-white font-extrabold flex items-center gap-2"><Megaphone className="w-5 h-5 text-rose-400" /> Advertisement Queue ({queued.length})</h3>
              <button onClick={load} className={BTN_GHOST}><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
            </div>
            <p className="text-zinc-500 text-xs mb-3">This is the exact order the bot posts in - priority ads first, then oldest queued. Use the arrows to reorder.</p>
            {queued.length === 0 ? (
              <p className="text-zinc-500 text-sm italic">The queue is empty.</p>
            ) : (
              <div className="space-y-2">
                {queued.map((ad, i) => <AdRow key={ad._id} ad={ad} i={i} total={queued.length} showMove />)}
              </div>
            )}
          </div>

          {posted.length > 0 && (
            <div className="card p-5">
              <h3 className="text-white font-bold mb-3">Recently Posted</h3>
              <div className="space-y-1.5">
                {posted.map((ad) => (
                  <p key={ad._id} className="text-zinc-400 text-xs truncate">{ad.tierName} · {ad.ownerName || ad.userId} · <span className="text-zinc-500">{fmtDateTime(ad.postedAt)}</span></p>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="xl:col-span-2 space-y-4">
          <div className="card p-5">
            <h3 className="text-white font-extrabold mb-1">Grant Marketplace Item</h3>
            <p className="text-zinc-500 text-xs mb-3">Gift a role or an advertisement - the member gets a Claim DM, exactly like the bot&apos;s /marketplace give. Roles are added when they claim; advertisements are claimed first, then the member submits their own ad text/prize themselves for review.</p>
            <div className="flex gap-1.5 mb-3">
              <button onClick={() => setMode("role")} className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${mode === "role" ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10"}`}>Role (Plus/Premium)</button>
              <button onClick={() => setMode("ad")} className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${mode === "ad" ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10"}`}>Gift advertisement</button>
            </div>
            <div className="space-y-2.5">
              <input className={INPUT} placeholder="Discord user ID" value={form.discordId} onChange={(e) => setForm({ ...form, discordId: e.target.value })} />
              <Select className={INPUT} value={form.gamepassId} onChange={(v) => setForm({ ...form, gamepassId: v })}>
                <option value="">Select item...</option>
                {(mode === "role" ? roleTiers : adTiers).map(([id, t]) => <option key={id} value={id}>{t.name}</option>)}
              </Select>
              <input className={INPUT} placeholder="Reason shown in their DM (optional)" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
              <button onClick={submitGrant} className="w-full bg-rose-600 hover:bg-rose-500 text-white py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.98]">Send gift DM</button>
            </div>
          </div>

          <div className="card p-5 border-rose-500/20">
            <h3 className="text-white font-extrabold mb-3">Revoke Marketplace Role</h3>
            <div className="space-y-2.5">
              <input className={INPUT} placeholder="Discord user ID" value={revokeForm.discordId} onChange={(e) => setRevokeForm({ ...revokeForm, discordId: e.target.value })} />
              <Select className={INPUT} value={revokeForm.gamepassId} onChange={(v) => setRevokeForm({ ...revokeForm, gamepassId: v })}>
                <option value="">Select role...</option>
                {roleTiers.map(([id, t]) => <option key={id} value={id}>{t.name}</option>)}
              </Select>
              <input className={INPUT} placeholder="Reason sent to the member by DM (optional)" value={revokeForm.reason} onChange={(e) => setRevokeForm({ ...revokeForm, reason: e.target.value })} />
              <button onClick={submitRevokeRole} className={`${BTN_RED} w-full justify-center py-2.5 text-sm`}>Revoke role in Discord</button>
            </div>
          </div>
        </div>
      </div>

      {viewAd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" onClick={() => setViewAd(null)}>
          <div className="card p-6 max-w-lg w-full max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 mb-3">
              <h3 className="text-white font-extrabold">{viewAd.tierName}</h3>
              <button onClick={() => setViewAd(null)} className="text-zinc-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-2 text-sm">
              <p className="text-zinc-400">Owner <span className="text-white font-bold">{viewAd.ownerName || "-"}</span> · <span className="font-mono text-zinc-300">{viewAd.userId}</span></p>
              <p className="text-zinc-400">Roblox ID <span className="font-mono text-zinc-200">{viewAd.robloxId}</span> · Status <span className="text-white font-bold capitalize">{viewAd.status}</span>{viewAd.priority ? " · Priority" : ""}</p>
              <p className="text-zinc-500 text-xs">Queued {fmtDateTime(viewAd.queuedAt)}{viewAd.postedAt ? ` · Posted ${fmtDateTime(viewAd.postedAt)}` : ""}</p>
              <div className="bg-black/40 border border-white/5 rounded-xl p-4">
                <p className="text-zinc-500 text-[10px] uppercase font-bold mb-1.5">Advertisement (exactly as posted)</p>
                <p className="text-zinc-100 whitespace-pre-wrap break-words">{viewAd.tierType === "giveaway" ? `Giveaway prize: ${viewAd.giveawayPrize || "-"}` : viewAd.adContent || "-"}</p>
              </div>
              {viewAd.denyReason && <p className="text-rose-300 text-xs">Deny reason: {viewAd.denyReason}</p>}
            </div>
            {viewAd.status === "queued" && (
              <div className="flex gap-1.5 mt-4 flex-wrap">
                <button disabled={!!busyId} onClick={() => patchAd(viewAd._id, { priority: !viewAd.priority }, "Updated.")} className={BTN_GHOST}><Star className="w-3.5 h-3.5" /> {viewAd.priority ? "Remove priority" : "Make priority"}</button>
                <button disabled={!!busyId} onClick={() => revokeAd(viewAd)} className={BTN_RED}><Trash2 className="w-3.5 h-3.5" /> Revoke from queue</button>
              </div>
            )}
            {viewAd.status === "pending_review" && (
              <div className="flex gap-1.5 mt-4">
                <button disabled={!!busyId} onClick={() => patchAd(viewAd._id, { status: "queued" }, "Approved and queued.")} className={BTN_GREEN}><Check className="w-3.5 h-3.5" /> Approve</button>
                <button disabled={!!busyId} onClick={async () => { const reason = await promptAction({ title: "Deny this advertisement?", message: "The member gets this reason by DM and the Discord review card flips to Denied.", placeholder: "Reason for denying...", confirmText: "Deny", danger: true, required: true }); if (reason) patchAd(viewAd._id, { status: "denied", denyReason: reason }, "Advertisement denied."); }} className={BTN_RED}><X className="w-3.5 h-3.5" /> Deny</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ───────────────────────── QUOTAS ─────────────────────────
function QuotasAdminTab() {
  const [data, setData] = useState(null);
  const [hours, setHours] = useState("2");
  const [trainer, setTrainer] = useState("1");
  const [enabled, setEnabled] = useState(true);
  const [exemptIds, setExemptIds] = useState([]);
  const [addExempt, setAddExempt] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => {
    apiFetch("/api/admin/quotas")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) { notify(d.error, "error"); return; }
        setData(d);
        setHours(String(d.config?.weeklyQuotaHours ?? 2));
        setTrainer(String(d.config?.trainerWeeklyQuota ?? 1));
        setEnabled(d.config?.enabled !== false);
        setExemptIds(d.config?.exemptUserIds || []);
      })
      .catch(() => {});
  };
  useEffect(load, []);

  const save = async () => {
    setSaving(true);
    try {
      const res = await apiFetch("/api/admin/quotas/config", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled, weeklyQuotaHours: parseFloat(hours), trainerWeeklyQuota: parseInt(trainer, 10), exemptUserIds: exemptIds }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) notify("Quota settings saved - the bot picks them up at the next weekly sweep.", "success");
      else notify(d.error || "Save failed", "error");
    } catch (e) { notify(e.message, "error"); }
    setSaving(false);
  };

  const flagStyle = {
    met: "bg-emerald-500/15 text-emerald-300 border-emerald-500/25",
    exempt: "bg-indigo-500/15 text-indigo-300 border-indigo-500/25",
    "at-risk": "bg-rose-500/15 text-rose-300 border-rose-500/30",
    behind: "bg-amber-500/15 text-amber-300 border-amber-500/25",
  };
  const flagLabel = { met: "MET", exempt: "EXEMPT", "at-risk": "AT RISK", behind: "BEHIND" };
  const nameOf = (id) => data?.rows?.find((r) => r.discordId === id)?.username || id;

  return (
    <div className="space-y-4">
      <div className="card p-5">
        <h2 className="text-white font-extrabold flex items-center gap-2"><TimerReset className="w-5 h-5 text-rose-400" /> Weekly Quota Requirement (bot enforcement)</h2>
        <p className="text-zinc-500 text-xs mt-1 mb-4">
          This is the requirement the <b>bot</b> uses for its automatic weekly quota infractions and Friday reminders (week runs Monday 00:00 UTC). Per-person display targets live in Management → Quotas.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="bg-black/40 border border-white/5 rounded-xl p-3.5 flex items-center gap-2.5 text-sm text-zinc-200 font-bold cursor-pointer">
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="accent-rose-500 w-4 h-4" />
            Automatic quota infractions enabled
          </label>
          <div className="bg-black/40 border border-white/5 rounded-xl p-3.5">
            <p className="text-zinc-500 text-[10px] uppercase font-bold mb-1.5">Weekly shift quota (hours)</p>
            <input type="number" step="0.5" min="0.5" max="24" value={hours} onChange={(e) => setHours(e.target.value)} className={INPUT} />
          </div>
          <div className="bg-black/40 border border-white/5 rounded-xl p-3.5">
            <p className="text-zinc-500 text-[10px] uppercase font-bold mb-1.5">Trainer trainings / week</p>
            <input type="number" min="0" max="20" value={trainer} onChange={(e) => setTrainer(e.target.value)} className={INPUT} />
          </div>
        </div>

        <p className="text-zinc-400 text-xs font-bold mt-4 mb-2">Exempt from automatic quota infractions</p>
        <div className="flex flex-wrap gap-1.5 mb-2.5">
          {exemptIds.length === 0 && <span className="text-zinc-600 text-xs italic">Nobody exempt.</span>}
          {exemptIds.map((id) => (
            <span key={id} className="flex items-center gap-1.5 bg-indigo-500/15 text-indigo-200 border border-indigo-500/25 rounded-lg px-2.5 py-1 text-xs font-bold">
              {nameOf(id)} <span className="font-mono text-indigo-300/70">{id}</span>
              <button onClick={() => setExemptIds(exemptIds.filter((x) => x !== id))} className="text-indigo-200 hover:text-white"><X className="w-3.5 h-3.5" /></button>
            </span>
          ))}
        </div>
        <div className="flex gap-2 max-w-md">
          <Select className={INPUT} value={addExempt} onChange={(v) => setAddExempt(v)}>
            <option value="">Add exempt staff...</option>
            {(data?.rows || []).filter((r) => !exemptIds.includes(r.discordId)).map((r) => (
              <option key={r.discordId} value={r.discordId}>{r.username} ({ROLE_LABELS[r.role] || r.role})</option>
            ))}
          </Select>
          <button disabled={!addExempt} onClick={() => { setExemptIds([...exemptIds, addExempt]); setAddExempt(""); }} className={`${BTN_GHOST} shrink-0`}>Add</button>
        </div>
        <button onClick={save} disabled={saving} className="mt-4 bg-rose-600 hover:bg-rose-500 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.97] disabled:opacity-50">{saving ? "Saving..." : "Save quota settings"}</button>
      </div>

      <div className="card p-5">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
          <h3 className="text-white font-extrabold">Progress this week <span className="text-zinc-500 text-xs font-normal">(since {fmtDate(data?.weekStart)})</span></h3>
          <button onClick={load} className={BTN_GHOST}><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
        </div>
        {!data ? (
          <p className="text-zinc-500 text-sm italic">Loading quota progress...</p>
        ) : (
          <div className="space-y-2">
            {data.rows.map((r) => (
              <div key={r.discordId} className="flex flex-wrap items-center gap-3 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5">
                <div className="w-44 min-w-0">
                  <p className="text-white text-sm font-bold truncate">{r.username}</p>
                  <p className="text-zinc-500 text-[10px]">{ROLE_LABELS[r.role] || r.role} · last shift {fmtDate(r.lastShiftAt)}</p>
                </div>
                <div className="flex-1 min-w-36">
                  <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                    <div className={`h-full transition-all ${r.flag === "met" || r.flag === "exempt" ? "bg-emerald-500/80" : r.flag === "at-risk" ? "bg-rose-500/80" : "bg-amber-500/80"}`} style={{ width: `${r.percent}%` }} />
                  </div>
                </div>
                <span className="text-zinc-300 text-xs font-bold tabular-nums">{fmtDur(r.minutes)} / {fmtDur(data.targetMinutes)} · {r.percent}%</span>
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${flagStyle[r.flag] || flagStyle.behind}`}>{flagLabel[r.flag] || r.flag}</span>
              </div>
            ))}
          </div>
        )}
        <p className="text-zinc-600 text-[11px] mt-3">"At risk" = under 50% of quota with 4+ days of the week gone. Exempt staff are skipped by the bot&apos;s automatic infractions (they still show here for visibility).</p>
      </div>
    </div>
  );
}

// ───────────────────────── EMBED EDITOR ─────────────────────────
const _escHtml = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const _embedLimit = (used, max) => Math.max(0, max - used);

function _hexToHsv(hex) {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(String(hex || "").trim());
  if (!m) return { h: 345, s: 83, v: 96 };
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) { if (max === r) h = ((g - b) / d) % 6; else if (max === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return { h, s: max ? (d / max) * 100 : 0, v: max * 100 };
}
function _hsvToHex(h, s, v) {
  s /= 100; v /= 100;
  const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
  const to = (n) => Math.round((n + m) * 255).toString(16).padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}
const EMBED_COLOR_PRESETS = ["#f43f5e", "#e11d48", "#f59e0b", "#fee75c", "#57f287", "#1abc9c", "#38bdf8", "#5865f2", "#8b5cf6", "#eb459e", "#ffffff", "#9ca3af", "#4b5563", "#111827", "#000000", "#7c2d12"];
let _v2uidc = 0;
const _uid = () => `n${Date.now().toString(36)}${(++_v2uidc).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
// Auto-growing textarea for V2 text nodes: a fixed rows={2} box makes the
// browser scroll long content internally, half-clipping the first line
// once the cursor is at the end. Growing to fit keeps every line visible.
function AutoTextarea({ value, onChange, placeholder, maxLength, minRows = 2, className }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const grow = () => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; };
    grow();
    window.addEventListener('resize', grow);
    return () => window.removeEventListener('resize', grow);
  }, [value]);
  return <textarea ref={ref} value={value} onChange={onChange} placeholder={placeholder} maxLength={maxLength} rows={minRows} className={className} />;
}
function _blankNode(type) {
  const id = _uid();
  switch (type) {
    case 'container': return { id, type: 'container', accent: '#f43f5e', spoiler: false, children: [_blankNode('section')] };
    case 'section': return { id, type: 'section', texts: [{ id: _uid(), content: '' }], accessory: { kind: 'none', url: '', items: [], button: { label: '', style: 2, url: '', customId: '' } } };
    case 'gallery': return { id, type: 'gallery', items: [{ id: _uid(), url: '', spoiler: false }] };
    case 'file': return { id, type: 'file', url: '', spoiler: false };
    case 'separator': return { id, type: 'separator', divider: true, spacing: 'small' };
    case 'row': return { id, type: 'row', buttons: [{ id: _uid(), label: '', style: 2, url: '', customId: '' }] };
    case 'select': return { id, type: 'select', selectType: 'string', customId: '', placeholder: '', minValues: 1, maxValues: 1, disabled: false, options: [{ id: _uid(), label: '', value: '', customId: '', description: '', default: false }], defaultUserId: '', defaultRoleId: '', defaultChannelId: '', channelTypes: [0, 5, 2] };
    default: return { id, type: 'text', content: '' };
  }
}
const V2_BTN_STYLES = [{ v: 1, l: 'Primary' }, { v: 2, l: 'Secondary' }, { v: 3, l: 'Success' }, { v: 4, l: 'Danger' }];
const _blankSelect = () => ({ selectType: 'string', customId: 'sel_' + _uid(), placeholder: '', minValues: 1, maxValues: 1, disabled: false, options: [{ id: _uid(), label: '', value: '', customId: '', description: '', default: false }], defaultUserId: '', defaultRoleId: '', defaultChannelId: '', channelTypes: [0, 5, 2] });
const SELECT_TYPES = [{ v: 'string', l: 'String (custom options)' }, { v: 'user', l: 'User' }, { v: 'role', l: 'Role' }, { v: 'mentionable', l: 'Mentionable (role or user)' }, { v: 'channel', l: 'Channel' }];
const CHANNEL_TYPE_OPTS = [{ v: 0, l: 'Text' }, { v: 5, l: 'Announcement' }, { v: 2, l: 'Voice' }, { v: 4, l: 'Category' }, { v: 13, l: 'Stage' }, { v: 15, l: 'Forum' }];
const V2_TOP_OPTIONS = [
  { type: 'text', label: 'Text Display', icon: Type },
  { type: 'container', label: 'Container', icon: Box },
  { type: 'gallery', label: 'Media Gallery', icon: ImageIcon },
  { type: 'file', label: 'File', icon: FileIcon },
  { type: 'separator', label: 'Separator', icon: Minus },
  { type: 'row', label: 'Action Row', icon: LayoutList },
  { type: 'select', label: 'Select Menu', icon: ChevronsUpDown },
];
const V2_CHILD_OPTIONS = [
  { type: 'text', label: 'Text Display', icon: Type },
  { type: 'section', label: 'Section', icon: LayoutList },
  { type: 'gallery', label: 'Media Gallery', icon: ImageIcon },
  { type: 'file', label: 'File', icon: FileIcon },
  { type: 'separator', label: 'Separator', icon: Minus },
  { type: 'row', label: 'Action Row', icon: LayoutList },
  { type: 'select', label: 'Select Menu', icon: ChevronsUpDown },
];
function V2AddMenu({ label, options, onAdd }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} className="w-full flex items-center justify-center gap-2 border border-dashed border-zinc-700 hover:border-rose-500/60 rounded-xl px-3 py-2.5 text-xs font-bold text-zinc-300 transition-colors cursor-pointer">
        <Plus className="w-4 h-4 text-rose-400" /> {label.replace(/^\+ /, '')} <ChevronDown className="w-3.5 h-3.5 text-zinc-500" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full mt-1 z-50 w-56 rounded-xl border border-white/10 bg-[#121214] p-1.5 shadow-2xl shadow-black/70">
            {options.map((o) => (
              <button key={o.type} type="button" onClick={() => { onAdd(o.type); setOpen(false); }} className="flex w-full items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-white/5 text-left text-sm text-zinc-200 cursor-pointer">
                <o.icon className="w-4 h-4 text-zinc-400 shrink-0" /> {o.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
function EmbedColorPicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [hexText, setHexText] = useState(value || "#f43f5e");
  const [dropUp, setDropUp] = useState(false);
  const toggle = (e) => { if (!open) { const r = e.currentTarget.getBoundingClientRect(); setDropUp(window.innerHeight - r.bottom < 400 && r.top > 300); } setOpen((o) => !o); };
  const valid = /^#[0-9a-fA-F]{6}$/.test(String(value || ""));
  const hsv = _hexToHsv(valid ? value : "#f43f5e");
  useEffect(() => { setHexText(value || ""); }, [value]);
  const apply = (h, s, v) => onChange(_hsvToHex(Math.max(0, Math.min(360, h)), Math.max(0, Math.min(100, s)), Math.max(0, Math.min(100, v))));
  const startDrag = (mode) => (e) => {
    e.preventDefault();
    const el = e.currentTarget;
    const move = (ev) => {
      const rect = el.getBoundingClientRect();
      const px = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      const py = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
      if (mode === "sv") apply(hsv.h, px * 100, (1 - py) * 100); else apply(px * 360, hsv.s, hsv.v);
    };
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    move(e);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  return (
    <div className="relative">
      <button type="button" onClick={toggle} className="flex items-center gap-2 bg-[#09090b] border border-zinc-800 hover:border-zinc-600 rounded-xl pl-1.5 pr-3 py-1.5 transition-all cursor-pointer">
        <span className="w-8 h-8 rounded-lg border border-white/15 shrink-0" style={{ backgroundColor: valid ? value : "#f43f5e" }} />
        <span className="text-white text-xs font-mono font-bold">{valid ? value.toLowerCase() : "#f43f5e"}</span>
        <ChevronDown className={`w-4 h-4 text-zinc-500 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className={`absolute left-0 ${dropUp ? "bottom-full mb-2" : "top-full mt-2"} z-50 w-[252px] rounded-2xl border border-white/10 bg-[#121214] p-3 shadow-2xl shadow-black/70`}>
            <div className="relative h-[150px] rounded-lg cursor-crosshair touch-none border border-white/10" onPointerDown={startDrag("sv")} style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), hsl(${hsv.h}, 100%, 50%)` }}>
              <div className="absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow-md shadow-black/50 pointer-events-none" style={{ left: `calc(${hsv.s}% - 7px)`, top: `calc(${100 - hsv.v}% - 7px)` }} />
            </div>
            <div className="relative h-3.5 rounded-full mt-3 cursor-pointer touch-none border border-white/10" onPointerDown={startDrag("hue")} style={{ background: "linear-gradient(to right,#f00 0%,#ff0 17%,#0f0 33%,#0ff 50%,#00f 67%,#f0f 83%,#f00 100%)" }}>
              <div className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 border-white shadow-md shadow-black/50 pointer-events-none" style={{ left: `calc(${(hsv.h / 360) * 100}% - 7px)` }} />
            </div>
            <div className="flex items-center gap-2 mt-3">
              <span className="w-8 h-8 rounded-lg border border-white/15 shrink-0" style={{ backgroundColor: valid ? value : "#f43f5e" }} />
              <input value={hexText} onChange={(e) => { const t = e.target.value; if (/^#?[0-9a-fA-F]{0,6}$/.test(t)) { setHexText(t); if (/^#?[0-9a-fA-F]{6}$/.test(t)) onChange(t.startsWith("#") ? t.toLowerCase() : `#${t.toLowerCase()}`); } }} onKeyDown={(e) => { if (e.key === "Enter") setOpen(false); }} placeholder="#f43f5e" spellCheck={false} className="flex-1 min-w-0 bg-black/40 border border-white/10 rounded-lg px-2.5 py-1.5 text-white text-xs font-mono focus:outline-none focus:border-rose-500/50" />
              <button type="button" onClick={() => setOpen(false)} className="bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg transition-all cursor-pointer shrink-0">Done</button>
            </div>
            <div className="grid grid-cols-8 gap-1.5 mt-3">
              {EMBED_COLOR_PRESETS.map((c) => (
                <button key={c} type="button" title={c} onClick={() => onChange(c)} className={`h-6 rounded-md border cursor-pointer transition-all ${valid && value.toLowerCase() === c ? "border-white ring-1 ring-white/60" : "border-white/15 hover:border-white/40"}`} style={{ backgroundColor: c }} />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
function EmbedEditorTab() {
  const blank = { content: "", title: "", description: "", color: "#f43f5e", url: "", authorName: "", authorUrl: "", authorIconUrl: "", footerText: "", footerIconUrl: "", thumbnailUrl: "", imageUrl: "", timestamp: false, fields: [{ name: "", value: "", inline: false }] };
  const [embeds, setEmbeds] = useState(() => [{ ...blank, fields: blank.fields.map((f) => ({ ...f })) }]);
  const [activeEmb, setActiveEmb] = useState(0);
  const [msgContent, setMsgContent] = useState("");
  const [classicRows, setClassicRows] = useState([]);
  const [guildRoles, setGuildRoles] = useState([]);
  const form = embeds[Math.min(activeEmb, embeds.length - 1)] || blank;
  const setForm = (updater) => setEmbeds((prev) => prev.map((e, i) => (i === activeEmb ? (typeof updater === 'function' ? updater(e) : updater) : e)));
  const [channels, setChannels] = useState([]);
  const [respOpen, setRespOpen] = useState({});
  const [channelId, setChannelId] = useState("");
  const [busy, setBusy] = useState(false);
  const [format, setFormat] = useState("v2");
  const [bot, setBot] = useState(null);
  const [savedEmbeds, setSavedEmbeds] = useState(() => { try { return JSON.parse(localStorage.getItem("aksrp-saved-embeds") || "[]"); } catch { return []; } });
  const [saveName, setSaveName] = useState("");
  const [showSave, setShowSave] = useState(false);
  const [v2comps, setV2comps] = useState(() => { const c = _blankNode('container'); c.children[0].texts[0].content = '## Components V2\nThis whole message is one container - its accent colour is the sidebar bar. Edit or delete anything and add new components below.'; return [c]; });

  useEffect(() => { apiFetch("/api/admin/discord/bot-identity").then((r) => r.json()).then((d) => { if (d?.username) setBot(d); }).catch(() => {}); }, []);
  useEffect(() => {
    apiFetch("/api/admin/discord/channels").then((r) => r.json()).then((d) => setChannels(Array.isArray(d.channels) ? d.channels : [])).catch(() => {});
    apiFetch("/api/roles").then((r) => r.json()).then((d) => { const arr = Array.isArray(d) ? d : (d?.roles || []); setGuildRoles(arr.filter((x) => String(x.id) !== "1459609014475166024").sort((a, b) => (b.position || 0) - (a.position || 0))); }).catch(() => {});
    try {
      const saved = JSON.parse(localStorage.getItem("aksrp-embed-draft") || "null");
      if (saved?.form) { setMsgContent(saved.form.content || ""); setEmbeds([{ ...blank, ...saved.form, content: "", fields: Array.isArray(saved.form.fields) && saved.form.fields.length ? saved.form.fields : blank.fields.map((f) => ({ ...f })) }]); }
      if (Array.isArray(saved?.embeds) && saved.embeds.length) setEmbeds(saved.embeds.map((e) => ({ ...blank, ...e, content: "", fields: Array.isArray(e.fields) && e.fields.length ? e.fields : blank.fields.map((f) => ({ ...f })) })));
      if (saved?.activeEmb) setActiveEmb(saved.activeEmb);
      if (typeof saved?.msgContent === "string") setMsgContent(saved.msgContent);
      if (Array.isArray(saved?.classicRows)) setClassicRows(saved.classicRows);
      if (saved?.channelId) setChannelId(saved.channelId);
      if (saved?.format === "embed" || saved?.format === "v2") setFormat(saved.format);
      if (Array.isArray(saved?.v2comps) && saved.v2comps.length) setV2comps(saved.v2comps);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { try { localStorage.setItem("aksrp-embed-draft", JSON.stringify({ embeds, activeEmb, msgContent, classicRows, channelId, format, v2comps })); } catch {} }, [embeds, activeEmb, msgContent, classicRows, channelId, format, v2comps]);

  const saveEmbed = () => {
    const name = saveName.trim();
    if (!name) { notify("Enter a name for the saved embed.", "error"); return; }
    const entry = { name, format, embeds, activeEmb, msgContent, classicRows, v2comps, channelId, savedAt: Date.now() };
    const next = [...savedEmbeds.filter((e) => e.name !== name), entry];
    setSavedEmbeds(next);
    try { localStorage.setItem("aksrp-saved-embeds", JSON.stringify(next)); } catch {}
    setSaveName(""); setShowSave(false);
    notify(`Saved embed "${name}".`, "success");
  };
  const loadEmbed = (name) => {
    const e = savedEmbeds.find((x) => x.name === name);
    if (!e) return;
    setFormat(e.format || "v2");
    if (Array.isArray(e.embeds)) setEmbeds(e.embeds);
    if (typeof e.activeEmb === "number") setActiveEmb(e.activeEmb);
    if (typeof e.msgContent === "string") setMsgContent(e.msgContent);
    if (Array.isArray(e.classicRows)) setClassicRows(e.classicRows);
    if (Array.isArray(e.v2comps)) setV2comps(e.v2comps);
    if (e.channelId) setChannelId(e.channelId);
  };
  const deleteEmbed = (name) => {
    const next = savedEmbeds.filter((e) => e.name !== name);
    setSavedEmbeds(next);
    try { localStorage.setItem("aksrp-saved-embeds", JSON.stringify(next)); } catch {}
  };

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const updField = (i, k, v) => setForm((f) => ({ ...f, fields: f.fields.map((fld, j) => (j === i ? { ...fld, [k]: v } : fld)) }));
  const totalChars = (msgContent || "").length + embeds.reduce((a, e) => a + (e.title || "").length + (e.description || "").length + (e.authorName || "").length + (e.footerText || "").length + (e.fields || []).reduce((x, f) => x + (f.name || "").length + (f.value || "").length, 0), 0);
  const hasContent = !!msgContent?.trim() || classicRows.length > 0 || embeds.some((e) => Object.values(e).some((v) => (typeof v === "string" && v.trim()) || (Array.isArray(v) && v.some((f) => (f.name || "").trim() && (f.value || "").trim()))));

  const patchDeep = (list, id, fn) => (list || []).map((n) => { if (n.id === id) return fn(n); if (n.type === 'container' && Array.isArray(n.children)) return { ...n, children: patchDeep(n.children, id, fn) }; return n; });
  const v2Patch = (id, fn) => setV2comps((prev) => patchDeep(prev, id, fn));
  const v2Set = (id, patch) => v2Patch(id, (n) => ({ ...n, ...patch }));
  const v2Remove = (id) => setV2comps((prev) => prev.filter((n) => n.id !== id).map((n) => (n.type === 'container' ? { ...n, children: (n.children || []).filter((c) => c.id !== id) } : n)));
  const v2Move = (id, dir) => setV2comps((prev) => {
    const swapIn = (list) => { const i = (list || []).findIndex((x) => x.id === id); if (i < 0) return null; const j = i + dir; if (j < 0 || j >= list.length) return list; const arr = [...list]; [arr[i], arr[j]] = [arr[j], arr[i]]; return arr; };
    const top = swapIn(prev);
    if (top && top !== prev) return top;
    return prev.map((n) => { if (n.type !== 'container') return n; const kids = swapIn(n.children || []); return kids ? { ...n, children: kids } : n; });
  });
  const v2TextLen = (ns) => (ns || []).reduce((a, n) => a + (n.type === 'text' ? (n.content || '').length : 0) + (n.type === 'section' ? (n.texts || []).reduce((x, t) => x + (t.content || '').length, 0) : 0) + (n.type === 'container' ? v2TextLen(n.children) : 0), 0);
  const rootNodeOps = { set: v2Set, patch: v2Patch, remove: v2Remove, move: v2Move };
  const nodeHead = (icon, label, id, ops = rootNodeOps) => (
    <div className="flex items-center gap-2">
      <span className="text-white text-sm font-bold flex items-center gap-1.5 flex-1 min-w-0">{icon}{label}</span>
      <button type="button" onClick={() => ops.move(id, -1)} className="text-zinc-500 hover:text-zinc-200 cursor-pointer" title="Move up"><ChevronUp className="w-4 h-4" /></button>
      <button type="button" onClick={() => ops.move(id, 1)} className="text-zinc-500 hover:text-zinc-200 cursor-pointer" title="Move down"><ChevronDown className="w-4 h-4" /></button>
      <button type="button" onClick={() => ops.remove(id)} className="text-zinc-500 hover:text-rose-300 cursor-pointer" title="Remove component"><Trash2 className="w-4 h-4" /></button>
    </div>
  );
  const renderButtonFields = (b, patch) => (
    <div className="flex flex-wrap gap-2">
      <input value={b.label || ''} onChange={(e) => patch({ label: e.target.value })} placeholder="Button label" maxLength={80} className={`${INPUT} flex-1 min-w-[110px]`} />
      <Select value={b.style || 2} onChange={(v) => patch({ style: Number(v) })} className={`${INPUT} !w-auto`}>
        {V2_BTN_STYLES.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
      </Select>
      <input value={b.url || ''} onChange={(e) => patch({ url: e.target.value })} placeholder="Link URL - makes it a link button" className={`${INPUT} flex-1 min-w-[150px]`} />
      <input value={b.customId || ''} onChange={(e) => patch({ customId: e.target.value })} placeholder="Custom ID (only if no URL)" className={`${INPUT} flex-1 min-w-[130px]`} />
    </div>
  );
  const renderGalleryItems = (items, setItems) => (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={it.id} className="flex items-center gap-2">
          <input value={it.url} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} placeholder="https://... image URL" className={`${INPUT} flex-1`} />
          <label className="flex items-center gap-1.5 text-zinc-400 text-xs font-bold cursor-pointer shrink-0"><input type="checkbox" checked={!!it.spoiler} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, spoiler: e.target.checked } : x)))} className="accent-rose-500 w-4 h-4" /> Spoiler</label>
          <button type="button" onClick={() => setItems(items.filter((_, j) => j !== i))} className="text-zinc-500 hover:text-rose-300 shrink-0 cursor-pointer" title="Remove image"><Trash2 className="w-4 h-4" /></button>
        </div>
      ))}
      {items.length < 10 && <button type="button" onClick={() => setItems([...items, { id: _uid(), url: '', spoiler: false }])} className={`${BTN_GHOST}`}><Plus className="w-3.5 h-3.5" /> Add image</button>}
    </div>
  );
  const renderNodeEditor = (node, ops = rootNodeOps) => {
    const v2Set = ops.set, v2Patch = ops.patch;
    const wrap = (head, body) => (<div key={node.id} className="border border-white/10 bg-white/[0.02] rounded-xl p-3 space-y-2.5">{head}{body}</div>);
    switch (node.type) {
      case 'text':
        return wrap(nodeHead(<Type className="w-4 h-4 text-rose-400" />, 'Text Display', node.id, ops),
          <AutoTextarea value={node.content} onChange={(e) => v2Set(node.id, { content: e.target.value })} minRows={3} maxLength={4000} placeholder={"Text - **bold**, ## headings, lists, -# small text..."} className={INPUT} />);
      case 'separator':
        return wrap(nodeHead(<Minus className="w-4 h-4 text-rose-400" />, 'Separator', node.id, ops), (
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-zinc-300 text-xs font-bold cursor-pointer"><input type="checkbox" checked={node.divider !== false} onChange={(e) => v2Set(node.id, { divider: e.target.checked })} className="accent-rose-500 w-4 h-4" /> Show divider line</label>
            <Select value={node.spacing} onChange={(v) => v2Set(node.id, { spacing: v })} className={`${INPUT} !w-auto`}><option value="small">Small spacing</option><option value="large">Large spacing</option></Select>
          </div>));
      case 'file':
        return wrap(nodeHead(<FileIcon className="w-4 h-4 text-rose-400" />, 'File', node.id, ops), (
          <div className="flex items-center gap-2">
            <input value={node.url} onChange={(e) => v2Set(node.id, { url: e.target.value })} placeholder="https://... file URL" className={`${INPUT} flex-1`} />
            <label className="flex items-center gap-1.5 text-zinc-400 text-xs font-bold cursor-pointer shrink-0"><input type="checkbox" checked={!!node.spoiler} onChange={(e) => v2Set(node.id, { spoiler: e.target.checked })} className="accent-rose-500 w-4 h-4" /> Spoiler</label>
          </div>));
      case 'gallery':
        return wrap(nodeHead(<ImageIcon className="w-4 h-4 text-rose-400" />, 'Media Gallery', node.id, ops),
          renderGalleryItems(node.items || [], (items) => v2Set(node.id, { items })));
      case 'select':
        return wrap(nodeHead(<ChevronsUpDown className="w-4 h-4 text-rose-400" />, 'Select Menu', node.id, ops), renderSelectFields(node, (p) => v2Set(node.id, p)));
      case 'row':
        return wrap(nodeHead(<LayoutList className="w-4 h-4 text-rose-400" />, 'Action Row (buttons)', node.id, ops), (
          <div className="space-y-2">
            {(node.buttons || []).map((b, i) => (
              <div key={b.id} className="flex items-start gap-2 bg-black/20 border border-white/5 rounded-lg p-2">
                <div className="flex-1 min-w-0">
                  {renderButtonFields(b, (p) => v2Set(node.id, { buttons: (node.buttons || []).map((x, j) => (j === i ? { ...x, ...p } : x)) }))}
                  {b.response ? (
                    <div className="space-y-2 border-t border-white/5 pt-2 mt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-rose-300">On click, shows</span>
                        <button type="button" onClick={() => v2Set(node.id, { buttons: (node.buttons || []).map((x, j) => (j === i ? { ...x, response: null } : x)) })} className="text-[11px] font-bold text-zinc-400 hover:text-rose-300 cursor-pointer">Remove</button>
                      </div>
                      {(b.response.components || []).map((n) => renderNodeEditor(n, (p) => v2Set(node.id, { buttons: (node.buttons || []).map((x, j) => (j === i ? { ...x, response: { components: p((x.response?.components || [])) } } : x)) })))}
                      <V2AddMenu label="Add component to response" options={V2_TOP_OPTIONS} onAdd={(t) => v2Set(node.id, { buttons: (node.buttons || []).map((x, j) => (j === i ? { ...x, response: { components: [...(x.response?.components || []), _blankNode(t)] } } : x)) })} />
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <button type="button" onClick={() => v2Set(node.id, { buttons: (node.buttons || []).map((x, j) => (j === i ? { ...x, response: { components: [_blankNode('container')] } } : x)) })} className="text-[11px] font-bold text-rose-300 hover:text-rose-200 cursor-pointer">+ On click, show a message</button>
                      {savedEmbeds.length > 0 && (
                        <Select value="" onChange={(v) => { const e = savedEmbeds.find((x) => x.name === v); if (e && Array.isArray(e.v2comps)) { v2Set(node.id, { buttons: (node.buttons || []).map((x, j) => (j === i ? { ...x, response: { components: JSON.parse(JSON.stringify(e.v2comps)) } } : x)) }); } }} className="text-[11px] font-bold">
                          <option value="">Or load a saved embed...</option>
                          {savedEmbeds.map((e) => <option key={e.name} value={e.name}>{e.name}</option>)}
                        </Select>
                      )}
                    </div>
                  )}
                </div>
                <button type="button" onClick={() => v2Set(node.id, { buttons: (node.buttons || []).filter((_, j) => j !== i) })} className="text-zinc-500 hover:text-rose-300 shrink-0 cursor-pointer mt-2" title="Remove button"><Trash2 className="w-4 h-4" /></button>
              </div>))}
            {(node.buttons || []).length < 5 && <button type="button" onClick={() => v2Set(node.id, { buttons: [...(node.buttons || []), { id: _uid(), label: '', style: 2, url: '', customId: '' }] })} className={`${BTN_GHOST}`}><Plus className="w-3.5 h-3.5" /> Add button</button>}
          </div>));
      case 'section': {
        const acc = node.accessory || { kind: 'none', url: '', items: [], button: { label: '', style: 2, url: '', customId: '' } };
        const setAcc = (p) => v2Set(node.id, { accessory: { ...acc, ...p } });
        return wrap(nodeHead(<LayoutList className="w-4 h-4 text-rose-400" />, 'Section', node.id, ops), (
          <div className="space-y-2.5">
            {(node.texts || []).map((t, i) => (
              <div key={t.id} className="flex items-start gap-2">
                <AutoTextarea value={t.content} onChange={(e) => v2Set(node.id, { texts: (node.texts || []).map((x, j) => (j === i ? { ...x, content: e.target.value } : x)) })} minRows={2} maxLength={4000} placeholder="Section text..." className={`${INPUT} flex-1`} />
                {(node.texts || []).length > 1 && <button type="button" onClick={() => v2Set(node.id, { texts: (node.texts || []).filter((_, j) => j !== i) })} className="text-zinc-500 hover:text-rose-300 shrink-0 cursor-pointer mt-2" title="Remove text"><Trash2 className="w-4 h-4" /></button>}
              </div>))}
            {(node.texts || []).length < 3 && <button type="button" onClick={() => v2Set(node.id, { texts: [...(node.texts || []), { id: _uid(), content: '' }] })} className={`${BTN_GHOST}`}><Plus className="w-3.5 h-3.5" /> Add text (max 3)</button>}
            <div>
              {lbl('Accessory (side element)')}
              <Select value={acc.kind} onChange={(v) => setAcc({ kind: v })} className={`${INPUT} !w-auto`}>
                <option value="none">None</option><option value="thumbnail">Thumbnail</option><option value="gallery">Media Gallery</option><option value="button">Button</option>
              </Select>
            </div>
            {acc.kind === 'thumbnail' && <input value={acc.url} onChange={(e) => setAcc({ url: e.target.value })} placeholder="Thumbnail image URL https://..." className={INPUT} />}
            {acc.kind === 'gallery' && renderGalleryItems(acc.items || [], (items) => setAcc({ items }))}
            {acc.kind === 'button' && renderButtonFields(acc.button || { label: '', style: 2, url: '', customId: '' }, (p) => setAcc({ button: { ...(acc.button || {}), ...p } }))}
          </div>));
      }
      case 'container':
        return wrap(nodeHead(<Box className="w-4 h-4 text-rose-400" />, 'Container', node.id, ops), (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-4">
              <div>{lbl('Sidebar / accent colour')}<EmbedColorPicker value={node.accent} onChange={(c) => v2Set(node.id, { accent: c })} /></div>
              <label className="flex items-center gap-2 text-zinc-300 text-xs font-bold cursor-pointer mt-4"><input type="checkbox" checked={!!node.spoiler} onChange={(e) => v2Set(node.id, { spoiler: e.target.checked })} className="accent-rose-500 w-4 h-4" /> Spoiler container</label>
            </div>
            <div className="space-y-2.5 border-l-2 border-white/5 pl-3">
              {(node.children || []).map((c) => renderNodeEditor(c, ops))}
              <V2AddMenu label="Add component inside container" options={V2_CHILD_OPTIONS} onAdd={(t) => v2Patch(node.id, (c) => ({ ...c, children: [...(c.children || []), _blankNode(t)] }))} />
            </div>
          </div>));
      default:
        return null;
    }
  };
  const btnChipStyle = { 1: 'bg-[#5865f2] text-white', 2: 'bg-[#2b2d31] border border-white/15 text-zinc-100', 3: 'bg-[#248046] text-white', 4: 'bg-[#da373c] text-white', 5: 'bg-[#2b2d31] border border-white/15 text-zinc-100' };
  const renderV2Preview = (node) => {
    switch (node.type) {
      case 'text':
        return node.content?.trim() ? <div key={node.id} className="text-[#dbdee1] text-sm break-words"><DiscordMarkdown text={node.content} /></div> : <p key={node.id} className="text-zinc-600 text-xs italic">Empty text display</p>;
      case 'separator':
        return <hr key={node.id} className={`border-t ${node.divider !== false ? 'border-white/10' : 'border-transparent'} ${node.spacing === 'large' ? 'my-3' : 'my-1'}`} />;
      case 'gallery': {
        const imgs = (node.items || []).filter((i) => /^https?:\/\//i.test(i.url || ''));
        if (!imgs.length) return <p key={node.id} className="text-zinc-600 text-xs italic">Media gallery - no image URLs yet</p>;
        if (imgs.length === 1) return <img key={node.id} src={imgs[0].url} alt="" className="w-full h-52 rounded-lg object-cover" />;
        const cols = Math.min(imgs.length, 3);
        return <div key={node.id} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>{imgs.map((i, j) => <img key={j} src={i.url} alt="" className={`w-full rounded-lg object-cover ${imgs.length > 4 ? "h-28" : "h-36"}`} />)}</div>;
      }
      case 'file':
        return (
          <div key={node.id} className="flex items-center gap-2.5 bg-[#1e1f22]/60 border border-white/10 rounded-lg px-3 py-2 max-w-md">
            <span className="bg-[#2b2d31] rounded-lg p-2 shrink-0"><FileIcon className="w-5 h-5 text-zinc-300" /></span>
            <span className="min-w-0">
              <a href={node.url || undefined} target="_blank" rel="noopener noreferrer" className="text-[#00a8fc] hover:underline text-sm font-medium break-all block truncate">{node.url ? decodeURIComponent(node.url.split('/').pop().split('?')[0]) : 'file attachment'}</a>
              <span className="text-[11px] text-zinc-500">Attachment</span>
            </span>
          </div>);
      case 'select': {
        const labels = (node.options || []).map((o) => o.label).filter(Boolean);
        return <div key={node.id} className="flex items-center justify-between bg-[#1e1f22] border border-white/10 rounded-lg px-3 py-2 text-sm text-zinc-400 max-w-md"><span className="truncate">{node.placeholder || labels[0] || `Select a ${node.selectType || 'string'}...`}</span><ChevronDown className="w-4 h-4 shrink-0" /></div>;
      }
      case 'row':
        return <div key={node.id} className="flex flex-wrap gap-1.5">{(node.buttons || []).map((b, i) => <span key={b.id || i} className={`px-3 py-1.5 rounded-md text-sm font-medium ${btnChipStyle[b.url ? 5 : b.style] || btnChipStyle[2]}`}>{b.label || '(button)'}</span>)}</div>;
      case 'section': {
        const acc = node.accessory || {};
        const galImgs = (acc.items || []).filter((i) => /^https?:\/\//i.test(i.url || ''));
        return (
          <div key={node.id} className="flex gap-3">
            <div className="flex-1 min-w-0 space-y-1.5">
              {(node.texts || []).map((t) => (t.content?.trim() ? <div key={t.id} className="text-[#dbdee1] text-sm break-words"><DiscordMarkdown text={t.content} /></div> : <p key={t.id} className="text-zinc-600 text-xs italic">Empty section text</p>))}
            </div>
            {acc.kind === 'thumbnail' && /^https?:\/\//i.test(acc.url || '') && <img src={acc.url} alt="" className="w-20 h-20 rounded-lg object-cover shrink-0" />}
            {acc.kind === 'gallery' && galImgs.length > 0 && <div className="flex flex-wrap gap-1.5 shrink-0 max-w-[180px]">{galImgs.map((i, j) => <img key={j} src={i.url} alt="" className="h-16 rounded-lg object-cover" />)}</div>}
            {acc.kind === 'button' && <span className={`px-3 py-1.5 rounded-md text-sm font-medium self-start shrink-0 ${btnChipStyle[acc.button?.url ? 5 : acc.button?.style] || btnChipStyle[2]}`}>{acc.button?.label || '(button)'}</span>}
          </div>);
      }
      case 'container':
        return (
          <div key={node.id} className="rounded-lg border border-[#232428] border-l-4 bg-[#2b2d31] px-4 py-3 space-y-2" style={{ borderLeftColor: /^#[0-9a-fA-F]{6}$/.test(node.accent || '') ? node.accent : '#f43f5e' }}>
            {node.spoiler && <span className="inline-block text-[10px] font-bold uppercase tracking-wider bg-white/10 text-zinc-300 px-1.5 py-0.5 rounded">Spoiler</span>}
            {(node.children || []).map((c) => renderV2Preview(c))}
            {!(node.children || []).length && <p className="text-zinc-600 text-xs italic">Empty container</p>}
          </div>);
      default:
        return null;
    }
  };
  const renderSelectFields = (sel, patch) => {
    const st = sel.selectType || 'string';
    const setOpt = (i, p) => patch({ options: (sel.options || []).map((x, j) => (j === i ? { ...x, ...p } : x)) });
    const patchResp = (oi, fn) => patch({ options: (sel.options || []).map((o, j) => (j === oi ? { ...o, response: { components: fn(o.response?.components || []) } } : o)) });
    const optRespCtx = (oi) => ({
      set: (id, p) => patchResp(oi, (comps) => patchDeep(comps, id, (n) => ({ ...n, ...p }))),
      patch: (id, fn) => patchResp(oi, (comps) => patchDeep(comps, id, fn)),
      remove: (id) => patchResp(oi, (comps) => (comps || []).filter((n) => n.id !== id).map((n) => (n.type === 'container' ? { ...n, children: (n.children || []).filter((c) => c.id !== id) } : n))),
      move: (id, dir) => patchResp(oi, (comps) => { const swap = (list) => { const a = [...(list || [])]; const x = a.findIndex((n) => n.id === id); if (x < 0) return null; const y = x + dir; if (y < 0 || y >= a.length) return list; [a[x], a[y]] = [a[y], a[x]]; return a; }; const top = swap(comps); if (top && top !== comps) return top; return (comps || []).map((n) => { if (n.type !== 'container') return n; const k = swap(n.children); return k ? { ...n, children: k } : n; }); }),
    });
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={st} onChange={(v) => patch({ selectType: v })} className={`${INPUT} !w-auto`}>
            {SELECT_TYPES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}
          </Select>
          <input value={sel.customId || ''} onChange={(e) => patch({ customId: e.target.value })} placeholder="Custom ID (e.g. giveaway_picker)" maxLength={100} className={`${INPUT} flex-1 min-w-[150px]`} />
          <label className="flex items-center gap-1.5 text-zinc-400 text-xs font-bold cursor-pointer shrink-0"><input type="checkbox" checked={!!sel.disabled} onChange={(e) => patch({ disabled: e.target.checked })} className="accent-rose-500 w-4 h-4" /> Disabled</label>
          <label className="flex items-center gap-1.5 text-zinc-400 text-xs font-bold cursor-pointer shrink-0"><input type="checkbox" checked={sel.ephemeral !== false} onChange={(e) => patch({ ephemeral: e.target.checked })} className="accent-rose-500 w-4 h-4" /> Reply privately</label>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input value={sel.placeholder || ''} onChange={(e) => patch({ placeholder: e.target.value })} placeholder="Placeholder text (shown when nothing is selected)" maxLength={150} className={`${INPUT} flex-1 min-w-[180px]`} />
          <label className="text-zinc-400 text-xs font-bold flex items-center gap-1.5">Min <input type="number" min={0} max={25} value={sel.minValues ?? 1} onChange={(e) => patch({ minValues: Number(e.target.value) })} className={`${INPUT} !w-16`} /></label>
          <label className="text-zinc-400 text-xs font-bold flex items-center gap-1.5">Max <input type="number" min={1} max={25} value={sel.maxValues ?? 1} onChange={(e) => patch({ maxValues: Number(e.target.value) })} className={`${INPUT} !w-16`} /></label>
        </div>
        {st === 'string' && (
          <div className="space-y-2">
            {(sel.options || []).map((o, i) => (
              <div key={o.id || i} className="bg-black/20 border border-white/5 rounded-lg p-2 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input value={o.label} onChange={(e) => setOpt(i, { label: e.target.value })} placeholder="Option label *" maxLength={100} className={`${INPUT} flex-1 min-w-[110px]`} />
                  <input value={o.value} onChange={(e) => setOpt(i, { value: e.target.value })} placeholder="Value (defaults to label)" maxLength={100} className={`${INPUT} flex-1 min-w-[110px]`} />
                  <input value={o.customId || ""} onChange={(e) => setOpt(i, { customId: e.target.value })} placeholder="Custom ID (optional, per option)" maxLength={100} className={`${INPUT} flex-1 min-w-[110px]`} />
                  <label className="flex items-center gap-1.5 text-zinc-400 text-xs font-bold cursor-pointer shrink-0"><input type="checkbox" checked={!!o.default} onChange={(e) => setOpt(i, { default: e.target.checked })} className="accent-rose-500 w-4 h-4" /> Default</label>
                  <button type="button" onClick={() => patch({ options: (sel.options || []).filter((_, j) => j !== i) })} className="text-zinc-500 hover:text-rose-300 shrink-0 cursor-pointer" title="Remove option"><Trash2 className="w-4 h-4" /></button>
                </div>
                <input value={o.description || ''} onChange={(e) => setOpt(i, { description: e.target.value })} placeholder="Description (optional)" maxLength={100} className={INPUT} />
                {o.response ? (
                  <div className="space-y-2 border-t border-white/5 pt-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-rose-300">On select, shows</span>
                      <button type="button" onClick={() => setRespOpen((k) => ({ ...k, [`${sel.id}:${i}`]: !k[`${sel.id}:${i}`] }))} className="text-[11px] font-bold text-zinc-300 hover:text-white bg-white/5 border border-white/10 rounded-lg px-2 py-1 cursor-pointer">{respOpen[`${sel.id}:${i}`] ? "Hide" : "Edit"}</button>
                      <button type="button" onClick={() => setOpt(i, { response: null })} className="text-[11px] font-bold text-zinc-400 hover:text-rose-300 cursor-pointer">Remove</button>
                    </div>
                    {respOpen[`${sel.id}:${i}`] && (
                      <div className="space-y-2">
                        {(o.response.components || []).map((n) => renderNodeEditor(n, optRespCtx(i)))}
                        <V2AddMenu label="Add component to response" options={V2_TOP_OPTIONS} onAdd={(t) => setOpt(i, { response: { components: [...(o.response.components || []), _blankNode(t)] } })} />
                      </div>
                    )}
                  </div>
                ) : (
                  <>
                  <button type="button" onClick={() => { const c = _blankNode('container'); if (c.children?.[0]?.texts?.[0]) c.children[0].texts[0].content = '## Response heading\nWrite what shows when this option is picked.'; setOpt(i, { response: { components: [c] } }); setRespOpen((k) => ({ ...k, [`${sel.id}:${i}`]: true })); }} className="text-[11px] font-bold text-rose-300 hover:text-rose-200 cursor-pointer">+ On select, show a message</button>
                    {savedEmbeds.length > 0 && (
                      <Select value="" onChange={(v) => { const e = savedEmbeds.find((x) => x.name === v); if (e && Array.isArray(e.v2comps)) { setOpt(i, { response: { components: JSON.parse(JSON.stringify(e.v2comps)) } }); setRespOpen((k) => ({ ...k, [`${sel.id}:${i}`]: true })); } }} className="text-[11px] font-bold">
                        <option value="">Or load a saved embed...</option>
                        {savedEmbeds.map((e) => <option key={e.name} value={e.name}>{e.name}</option>)}
                      </Select>
                    )}
                  </>
                )}
              </div>
            ))}
            {(sel.options || []).length < 25 && <button type="button" onClick={() => patch({ options: [...(sel.options || []), { id: _uid(), label: '', value: '', description: '', default: false }] })} className={`${BTN_GHOST}`}><Plus className="w-3.5 h-3.5" /> Add option</button>}
          </div>
        )}
        {st === 'user' && <input value={sel.defaultUserId || ''} onChange={(e) => patch({ defaultUserId: e.target.value.replace(/[^\d]/g, '') })} placeholder="Default user ID (optional)" maxLength={20} className={INPUT} />}
        {(st === 'role' || st === 'mentionable') && (guildRoles.length > 0 ? (
          <Select value={sel.defaultRoleId || ''} onChange={(v) => patch({ defaultRoleId: v })} className={`${INPUT} !w-auto`}>
            <option value="">No default role</option>
            {guildRoles.map((r) => <option key={r.id} value={r.id}>@{r.name}</option>)}
          </Select>
        ) : <input value={sel.defaultRoleId || ''} onChange={(e) => patch({ defaultRoleId: e.target.value.replace(/[^\d]/g, '') })} placeholder="Default role ID (optional)" maxLength={20} className={INPUT} />)}
        {st === 'channel' && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-zinc-500 text-[11px] font-bold uppercase tracking-wider">Channel types</span>
              {CHANNEL_TYPE_OPTS.map((ct) => (
                <label key={ct.v} className="flex items-center gap-1.5 text-zinc-300 text-xs font-bold cursor-pointer"><input type="checkbox" checked={(sel.channelTypes || []).includes(ct.v)} onChange={(e) => patch({ channelTypes: e.target.checked ? [...(sel.channelTypes || []), ct.v] : (sel.channelTypes || []).filter((x) => x !== ct.v) })} className="accent-rose-500 w-4 h-4" />{ct.l}</label>
              ))}
            </div>
            <input value={sel.defaultChannelId || ''} onChange={(e) => patch({ defaultChannelId: e.target.value.replace(/[^\d]/g, '') })} placeholder="Default channel ID (optional)" maxLength={20} className={INPUT} />
          </div>
        )}
        <p className="text-zinc-600 text-[11px]">Menus are interactive - picking something sends an interaction with this Custom ID. Give an option an "On select, show a message" response and the bot displays it when that option is picked (saved automatically when you send this embed{sel.ephemeral === false ? ", publicly" : ", privately"}). Without a response, the bot needs its own handler for this Custom ID.</p>
      </div>
    );
  };
  const renderClassicPreview = (e, ei) => (
    <div>
      {embeds.length > 1 && <p className="text-zinc-500 text-[11px] font-bold mb-1">Embed {ei + 1}{ei === activeEmb ? " (editing)" : ""}</p>}
      <div className={`bg-[#2b2d31] rounded-md border-l-4 overflow-hidden ${ei === activeEmb ? "ring-1 ring-rose-500/60" : ""}`} style={{ borderLeftColor: /^#[0-9a-fA-F]{6}$/.test(e.color || '') ? e.color : "#f43f5e" }}>
        <div className="p-3">
          <div className="flex gap-3">
            <div className="min-w-0 flex-1">
              {e.authorName?.trim() && (
                <p className="flex items-center gap-2 text-white text-xs font-bold mb-1">
                  {e.authorIconUrl && /^https?:\/\//i.test(e.authorIconUrl) && <img src={e.authorIconUrl} alt="" className="w-6 h-6 rounded-full object-cover" />}
                  {e.authorUrl ? <a href={e.authorUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">{e.authorName}</a> : e.authorName}
                </p>
              )}
              {e.title?.trim() && (
                <p className="text-white font-bold text-[15px] leading-snug">
                  {e.url ? <a href={e.url} target="_blank" rel="noopener noreferrer" className="text-white hover:underline">{e.title}</a> : e.title}
                </p>
              )}
              {e.description?.trim() && <div className="text-[#dbdee1] text-sm break-words mt-1"><DiscordMarkdown text={e.description} /></div>}
              {(e.fields || []).filter((f) => f.name.trim() && f.value.trim()).length > 0 && (
                <div className="grid grid-cols-3 gap-x-3 gap-y-2 mt-2">
                  {(e.fields || []).filter((f) => f.name.trim() && f.value.trim()).map((f, i) => (
                    <div key={i} className={f.inline ? "" : "col-span-3"}>
                      <p className="text-white text-xs font-bold">{f.name}</p>
                      <div className="text-[#dbdee1] text-xs break-words"><DiscordMarkdown text={f.value} /></div>
                    </div>
                  ))}
                </div>
              )}
              {e.footerText?.trim() && (
                <p className="text-[#b5bac1] text-[11px] mt-2 flex items-center gap-1.5">
                  {e.footerIconUrl && /^https?:\/\//i.test(e.footerIconUrl) && <img src={e.footerIconUrl} alt="" className="w-4 h-4 rounded-full object-cover" />}
                  {e.footerText}{e.timestamp ? ` \u2022 Today at ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : ""}
                </p>
              )}
              {!e.footerText?.trim() && e.timestamp && <p className="text-[#b5bac1] text-[11px] mt-2">Today at {new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</p>}
            </div>
            {e.thumbnailUrl && /^https?:\/\//i.test(e.thumbnailUrl) && <img src={e.thumbnailUrl} alt="" className="w-20 h-20 rounded-lg object-cover shrink-0" />}
          </div>
          {e.imageUrl && /^https?:\/\//i.test(e.imageUrl) && <img src={e.imageUrl} alt="" className="w-full rounded-lg object-cover mt-2" />}
        </div>
      </div>
    </div>
  );
  const send = async () => {
    if (!channelId) { notify("Pick a channel first.", "error"); return; }
    if (format === "v2" ? (!v2comps.length && !msgContent?.trim()) : !hasContent) { notify("Add some content first.", "error"); return; }
    const chName = channels.find((c) => c.id === channelId)?.name || "channel";
    if (!(await confirmAction({ title: "Send embed?", message: `This posts the ${format === "v2" ? "Components V2 container" : "embed"} via the bot to #${chName} right now.`, confirmText: "Send embed" }))) return;
    setBusy(true);
    try {
      const res = await apiFetch("/api/admin/discord/embed", { method: "POST", body: JSON.stringify(format === "v2" ? { channelId, content: msgContent, format, components: v2comps } : { channelId, content: msgContent, format, embeds: embeds.map(({ content, ...rest }) => rest), components: classicRows }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success) {
        notify("Embed sent!", "success");
        if (d.url) window.open(d.url, "_blank");
      } else notify(d.error || "Failed to send embed", "error");
    } catch (e) { notify(e.message, "error"); }
    setBusy(false);
  };

  const lbl = (txt, right) => (
    <div className="flex items-center justify-between mb-1.5">
      <span className="text-zinc-400 text-[11px] font-bold uppercase tracking-wider">{txt}</span>
      {right != null && <span className="text-zinc-600 text-[10px] font-mono">{right}</span>}
    </div>
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
      <div className="card p-5 space-y-4">
        <div className="flex items-center gap-2">
          <h3 className="text-white font-extrabold flex items-center gap-2 flex-1"><LayoutTemplate className="w-5 h-5 text-rose-400" /> Embed Editor</h3>
          <button onClick={() => { setEmbeds([{ ...blank, fields: blank.fields.map((f) => ({ ...f })) }]); setActiveEmb(0); setMsgContent(""); setClassicRows([]); const c = _blankNode('container'); c.children[0].texts[0].content = '## Components V2\nThis whole message is one container - its accent colour is the sidebar bar. Edit or delete anything and add new components below.'; setV2comps([c]); try { localStorage.removeItem("aksrp-embed-draft"); } catch {} notify("Draft cleared.", "success"); }} className={`${BTN_GHOST}`}><Trash2 className="w-3.5 h-3.5" /> Clear draft</button>
        </div>
        <p className="text-zinc-500 text-xs">Build a Components V2 container (same style as the bot) or a classic embed, Discohook-style, and send it through the bot to any text or announcement channel. Drafts autosave in this browser.</p>
        <div className="flex flex-wrap items-end gap-2">
          <div className="flex-1 min-w-[180px]">
            {lbl("Saved embeds")}
            <Select value="" onChange={(v) => { if (v) loadEmbed(v); }} className={INPUT}>
              <option value="">Load a saved embed...</option>
              {savedEmbeds.map((e) => <option key={e.name} value={e.name}>{e.name}</option>)}
            </Select>
          </div>
          {showSave ? (
            <div className="flex items-end gap-2">
              <div className="flex-1 min-w-[140px]">
                {lbl("Save as")}
                <input value={saveName} onChange={(e) => setSaveName(e.target.value)} placeholder="e.g. ingame_rules" className={INPUT} />
              </div>
              <button type="button" onClick={saveEmbed} className={`${BTN_RED} !py-2.5 !text-sm`}>Save</button>
              <button type="button" onClick={() => { setShowSave(false); setSaveName(""); }} className={`${BTN_GHOST} !py-2.5 !text-sm`}>Cancel</button>
            </div>
          ) : (
            <button type="button" onClick={() => setShowSave(true)} className={`${BTN_GHOST} !py-2.5 !text-sm`}>Save embed</button>
          )}
          {savedEmbeds.length > 0 && (
            <Select value="" onChange={async (v) => { if (v && await confirmAction({ title: "Delete saved embed?", message: `Delete "${v}"?`, confirmText: "Delete", danger: true })) deleteEmbed(v); }} className={`${INPUT} !w-auto`}>
              <option value="">Delete...</option>
              {savedEmbeds.map((e) => <option key={e.name} value={e.name}>{e.name}</option>)}
            </Select>
          )}
        </div>
        <div>
          {lbl("Format")}
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setFormat("v2")} className={`px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${format === "v2" ? "bg-rose-600 text-white border-rose-500 shadow-lg shadow-rose-900/30" : "bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10"}`}>Components V2 (bot style)</button>
            <button onClick={() => setFormat("embed")} className={`px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${format === "embed" ? "bg-rose-600 text-white border-rose-500 shadow-lg shadow-rose-900/30" : "bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10"}`}>Classic embed</button>
          </div>
        </div>
        <div>
          {lbl("Target channel")}
          <Select value={channelId} onChange={(v) => setChannelId(v)} className={INPUT}>
            <option value="">Pick a channel...</option>
            {channels.map((c) => <option key={c.id} value={c.id}>{c.type === 5 ? "(announcement)" : "#"} {c.name}</option>)}
          </Select>
        </div>
        <div>
          {lbl("Message content (above embed, optional)", `${2000 - (msgContent || "").length}`)}
          <textarea value={msgContent} onChange={(e) => setMsgContent(e.target.value)} rows={2} maxLength={2000} placeholder="Optional plain message sent with the embed..." className={`${INPUT} resize-y`} />
        </div>
        {format === "v2" ? (
          <div className="space-y-3">
            <div>
              {lbl("Message components", `${v2TextLen(v2comps)}/4000 text chars`)}
              <p className="text-zinc-600 text-[11px]">Real Components V2 building blocks, like Discohook - containers hold sections, text, media galleries, files, separators, button rows and select menus. The container accent colour is the sidebar bar. Max 40 components counting nested ones.</p>
            </div>
            {v2comps.map((n) => renderNodeEditor(n))}
            {v2comps.length === 0 && <p className="text-zinc-500 text-sm italic text-center py-4">No components yet - add one below.</p>}
            <V2AddMenu label="Add component" options={V2_TOP_OPTIONS} onAdd={(t) => setV2comps((prev) => [...prev, _blankNode(t)])} />
          </div>
        ) : (
        <>
        <div>
          {lbl(`Embeds (${embeds.length}/10)`)}
          <div className="flex flex-wrap gap-1.5">
            {embeds.map((e, i) => (
              <span key={i} className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold ${i === activeEmb ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10"}`}>
                <button type="button" onClick={() => setActiveEmb(i)} className="cursor-pointer">Embed {i + 1}</button>
                {embeds.length > 1 && <button type="button" onClick={() => { const next = embeds.filter((_, j) => j !== i); setEmbeds(next); setActiveEmb(Math.min(activeEmb, next.length - 1)); }} className="opacity-70 hover:opacity-100 cursor-pointer" title={`Remove embed ${i + 1}`}><Trash2 className="w-3 h-3" /></button>}
              </span>
            ))}
            {embeds.length < 10 && <button type="button" onClick={() => { setEmbeds((prev) => [...prev, { ...blank, fields: [{ name: "", value: "", inline: false }] }]); setActiveEmb(embeds.length); }} className={`${BTN_GHOST} !py-1.5`}><Plus className="w-3.5 h-3.5" /> Another embed</button>}
          </div>
          <p className="text-zinc-600 text-[11px] mt-1.5">One message can carry up to 10 embeds stacked in Discord. 6000 characters total across the message content + all embeds.</p>
        </div>
        <div>
          {lbl("Author name", `${_embedLimit((form.authorName || "").length, 256)} left`)}
          <input value={form.authorName} onChange={(e) => set("authorName", e.target.value)} maxLength={256} placeholder="Author name" className={INPUT} />
          <div className="grid grid-cols-2 gap-2 mt-2">
            <input value={form.authorUrl} onChange={(e) => set("authorUrl", e.target.value)} placeholder="Author link URL (optional)" className={INPUT} />
            <input value={form.authorIconUrl} onChange={(e) => set("authorIconUrl", e.target.value)} placeholder="Author icon URL (optional)" className={INPUT} />
          </div>
        </div>
        <div>
          {lbl("Title", `${_embedLimit((form.title || "").length, 256)} left`)}
          <input value={form.title} onChange={(e) => set("title", e.target.value)} maxLength={256} placeholder="Embed title" className={INPUT} />
          <input value={form.url} onChange={(e) => set("url", e.target.value)} placeholder="Title link URL (optional)" className={`${INPUT} mt-2`} />
        </div>
        <div>
          {lbl("Description", `${_embedLimit((form.description || "").length, 4096)} left`)}
          <textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={5} maxLength={4096} placeholder={"Embed description...\n\n**bold**, *italic*, `code` all work."} className={`${INPUT} resize-y`} />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-zinc-400 text-[11px] font-bold uppercase tracking-wider">Fields ({form.fields.filter((f) => f.name.trim() && f.value.trim()).length}/25)</span>
            <button onClick={() => setForm((f) => ({ ...f, fields: [...f.fields, { name: "", value: "", inline: false }] }))} disabled={form.fields.length >= 25} className={`${BTN_GHOST}`}><Plus className="w-3.5 h-3.5" /> Add field</button>
          </div>
          <div className="space-y-2">
            {form.fields.map((fld, i) => (
              <div key={i} className="bg-white/[0.03] border border-white/10 rounded-xl p-2.5 space-y-2">
                <div className="flex gap-2">
                  <input value={fld.name} onChange={(e) => updField(i, "name", e.target.value)} maxLength={256} placeholder="Field name" className={`${INPUT} flex-1`} />
                  <label className="flex items-center gap-1.5 text-zinc-400 text-xs font-bold shrink-0 cursor-pointer">
                    <input type="checkbox" checked={fld.inline} onChange={(e) => updField(i, "inline", e.target.checked)} className="accent-rose-500 w-4 h-4" /> Inline
                  </label>
                  <button onClick={() => setForm((f) => ({ ...f, fields: f.fields.filter((_, j) => j !== i) }))} className="text-zinc-500 hover:text-rose-300 shrink-0 cursor-pointer" title="Remove field"><Trash2 className="w-4 h-4" /></button>
                </div>
                <textarea value={fld.value} onChange={(e) => updField(i, "value", e.target.value)} rows={2} maxLength={1024} placeholder="Field value" className={`${INPUT} resize-y`} />
              </div>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            {lbl("Thumbnail URL")}
            <input value={form.thumbnailUrl} onChange={(e) => set("thumbnailUrl", e.target.value)} placeholder="https://..." className={INPUT} />
          </div>
          <div>
            {lbl("Image URL")}
            <input value={form.imageUrl} onChange={(e) => set("imageUrl", e.target.value)} placeholder="https://..." className={INPUT} />
          </div>
        </div>
        <div>
          {lbl("Footer text", `${_embedLimit((form.footerText || "").length, 2048)} left`)}
          <input value={form.footerText} onChange={(e) => set("footerText", e.target.value)} maxLength={2048} placeholder="Footer text" className={INPUT} />
          <input value={form.footerIconUrl} onChange={(e) => set("footerIconUrl", e.target.value)} placeholder="Footer icon URL (optional)" className={`${INPUT} mt-2`} />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div>
            {lbl("Sidebar / accent colour")}
            <EmbedColorPicker value={form.color} onChange={(c) => set("color", c)} />
          </div>
          <label className="flex items-center gap-2 text-zinc-300 text-xs font-bold cursor-pointer mt-4">
            <input type="checkbox" checked={form.timestamp} onChange={(e) => set("timestamp", e.target.checked)} className="accent-rose-500 w-4 h-4" /> Add timestamp
          </label>
          <span className={`text-xs font-mono ml-auto ${totalChars > 6000 ? "text-rose-400" : "text-zinc-500"}`}>{totalChars}/6000</span>
        </div>
        <div>
          {lbl("Buttons & select menus (optional)")}
          <div className="space-y-2">
            {classicRows.map((row, ri) => (
              <div key={row.id} className="bg-white/[0.03] border border-white/10 rounded-xl p-2.5 space-y-2">
                <div className="flex items-center gap-2">
                  <Select value={row.kind} onChange={(v) => setClassicRows((prev) => prev.map((r, j) => (j === ri ? (v === 'select' ? { id: r.id, kind: 'select', select: r.select || _blankSelect() } : { id: r.id, kind: 'buttons', buttons: r.buttons?.length ? r.buttons : [{ id: _uid(), label: '', style: 2, url: '', customId: '' }] }) : r)))} className={`${INPUT} !w-auto`}>
                    <option value="buttons">Buttons row</option>
                    <option value="select">Select menu</option>
                  </Select>
                  <button type="button" onClick={() => setClassicRows((prev) => prev.filter((_, j) => j !== ri))} className="text-zinc-500 hover:text-rose-300 cursor-pointer ml-auto" title="Remove row"><Trash2 className="w-4 h-4" /></button>
                </div>
                {row.kind === 'select' ? renderSelectFields(row.select || _blankSelect(), (p) => setClassicRows((prev) => prev.map((r, j) => (j === ri ? { ...r, select: { ...(r.select || _blankSelect()), ...p } } : r)))) : (
                  <div className="space-y-2">
                    {(row.buttons || []).map((b, i) => (
                      <div key={b.id} className="flex items-start gap-2 bg-black/20 border border-white/5 rounded-lg p-2">
                        <div className="flex-1 min-w-0">{renderButtonFields(b, (p) => setClassicRows((prev) => prev.map((r, j) => (j === ri ? { ...r, buttons: (r.buttons || []).map((x, k) => (k === i ? { ...x, ...p } : x)) } : r))))}</div>
                        <button type="button" onClick={() => setClassicRows((prev) => prev.map((r, j) => (j === ri ? { ...r, buttons: (r.buttons || []).filter((_, k) => k !== i) } : r)))} className="text-zinc-500 hover:text-rose-300 shrink-0 cursor-pointer mt-2" title="Remove button"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    ))}
                    {(row.buttons || []).length < 5 && <button type="button" onClick={() => setClassicRows((prev) => prev.map((r, j) => (j === ri ? { ...r, buttons: [...(r.buttons || []), { id: _uid(), label: '', style: 2, url: '', customId: '' }] } : r)))} className={`${BTN_GHOST}`}><Plus className="w-3.5 h-3.5" /> Add button</button>}
                  </div>
                )}
              </div>
            ))}
            {classicRows.length < 5 && (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => setClassicRows((prev) => [...prev, { id: _uid(), kind: 'buttons', buttons: [{ id: _uid(), label: '', style: 2, url: '', customId: '' }] }])} className={`${BTN_GHOST}`}><Plus className="w-3.5 h-3.5" /> Button row</button>
                <button type="button" onClick={() => setClassicRows((prev) => [...prev, { id: _uid(), kind: 'select', select: _blankSelect() }])} className={`${BTN_GHOST}`}><Plus className="w-3.5 h-3.5" /> Select menu</button>
              </div>
            )}
          </div>
        </div>
        </>
        )}
        <button onClick={send} disabled={busy} className={`${BTN_RED} w-full justify-center !py-2.5 !text-sm`}><MessagesSquare className="w-4 h-4" /> {busy ? "Sending..." : format === "v2" ? "Send V2 container via bot" : "Send embed via bot"}</button>
      </div>

      <div className="card p-5 xl:sticky xl:top-4">
        <h3 className="text-white font-extrabold text-sm mb-3">Preview</h3>
        <div className="bg-[#313338] rounded-xl p-4">
          <div className="flex gap-3">
            {bot?.avatarUrl ? <img src={bot.avatarUrl} alt="" className="w-10 h-10 rounded-full shrink-0 object-cover" /> : <div className="w-10 h-10 rounded-full bg-[#5865f2] shrink-0 flex items-center justify-center text-white font-extrabold text-sm">B</div>}
            <div className="min-w-0 flex-1">
              <p className="text-white text-sm font-bold">{bot?.username || "Arkansas Bot"} <span className="bg-[#5865f2] text-white text-[10px] font-bold px-1.5 py-0.5 rounded ml-1">APP</span> <span className="text-zinc-500 font-normal text-[11px] ml-1">Today at {new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span></p>
              {msgContent?.trim() && <div className="text-[#dbdee1] text-sm mt-1 break-words"><DiscordMarkdown text={msgContent} /></div>}
              {format === "v2" ? (
                <div className="mt-2 max-w-md space-y-2">
                  {v2comps.length ? v2comps.map((n) => renderV2Preview(n)) : <p className="text-zinc-500 text-sm italic">No components yet - add one on the left.</p>}
                </div>
              ) : (
              <div className="space-y-2 max-w-md">
                {embeds.map((e, ei) => <div key={ei}>{renderClassicPreview(e, ei)}</div>)}
                {classicRows.map((row) => row.kind === 'select' ? (
                  <div key={row.id} className="flex items-center justify-between bg-[#1e1f22] border border-white/10 rounded-lg px-3 py-2 text-sm text-zinc-400"><span className="truncate">{row.select?.placeholder || 'Select an option...'}</span><ChevronDown className="w-4 h-4 shrink-0" /></div>
                ) : (
                  <div key={row.id} className="flex flex-wrap gap-1.5">{(row.buttons || []).map((b, i) => <span key={b.id || i} className={`px-3 py-1.5 rounded-md text-sm font-medium ${btnChipStyle[b.url ? 5 : b.style] || btnChipStyle[2]}`}>{b.label || '(button)'}</span>)}</div>
                ))}
              </div>
              )}
            </div>
          </div>
        </div>
        <p className="text-zinc-500 text-xs mt-3">Live preview shows the real bot&apos;s name and profile picture and approximates Discord&apos;s {format === "v2" ? "Components V2 container" : "embed"} rendering. Mentions are not pinged (allowed_mentions off).</p>
      </div>
    </div>
  );
}

// ───────────────────────── DISCORD ─────────────────────────
function DiscordTab({ isServerOwner }) {
  const [status, setStatus] = useState(null);
  const [channels, setChannels] = useState([]);
  const [busy, setBusy] = useState("");
  const [msgChannel, setMsgChannel] = useState("");
  const [wdChannel, setWdChannel] = useState("");
  const [annChannel, setAnnChannel] = useState("");
  const [annMessage, setAnnMessage] = useState("");
  const [annPing, setAnnPing] = useState("none");
  const [msgQuery, setMsgQuery] = useState("");
  const [logs, setLogs] = useState([]);
  const [auditEntries, setAuditEntries] = useState([]);

  const loadStatus = () => {
    apiFetch("/api/admin/discord/status").then((r) => r.json()).then((d) => { if (!d.error) setStatus(d); }).catch(() => {});
  };
  const loadChannels = () => {
    apiFetch("/api/admin/discord/channels").then((r) => r.json()).then((d) => setChannels(Array.isArray(d.channels) ? d.channels : [])).catch(() => {});
  };
  const loadAudit = () => {
    apiFetch("/api/admin/discord/audit-logs?limit=25").then((r) => r.json()).then((d) => setAuditEntries(Array.isArray(d.entries) ? d.entries : [])).catch(() => {});
  };
  const loadLogs = () => {
    const qs = new URLSearchParams({ limit: "100" });
    if (msgChannel) qs.set("channelId", msgChannel);
    if (msgQuery.trim()) qs.set("q", msgQuery.trim());
    apiFetch(`/api/admin/discord/message-logs?${qs}`).then((r) => r.json()).then((d) => setLogs(Array.isArray(d.logs) ? d.logs : [])).catch(() => {});
  };
  const loadWdChannel = () => {
    apiFetch("/api/admin/discord/watchdog-channel").then((r) => r.json()).then((d) => { if (!d.error) setWdChannel(d.channelId || ""); }).catch(() => {});
  };
  const saveWdChannel = async () => {
    setBusy("wd-channel");
    try {
      const res = await apiFetch("/api/admin/discord/watchdog-channel", { method: "POST", body: JSON.stringify({ channelId: wdChannel || null }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success !== false) notify("Watchdog channel saved - watchdog alerts will post there.", "success");
      else notify(d.error || "Could not save the watchdog channel.", "error");
    } catch (e) { notify(e.message, "error"); }
    setBusy("");
  };
  useEffect(() => { loadStatus(); loadChannels(); loadAudit(); loadLogs(); loadWdChannel(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useAutoRefresh([], () => { loadStatus(); loadAudit(); loadLogs(); });

  const actuator = async (key, url, body, successMsg) => {
    setBusy(key);
    try {
      const res = await apiFetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success !== false) notify(successMsg(d), "success");
      else notify(d.error || "Action failed", "error");
    } catch (e) { notify(e.message, "error"); }
    setBusy("");
    loadStatus();
  };

  const maintenanceOn = !!status?.maintenance?.enabled;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card p-5">
          <h3 className="text-white font-extrabold flex items-center gap-2"><Lock className="w-5 h-5 text-rose-400" /> Lockdown</h3>
          <p className="text-zinc-500 text-xs mt-1 mb-3">Stops everyone sending messages in all text channels (except ticket-category channels). Before locking, each channel's exact permissions are backed up as a snapshot; unlocking restores them.</p>
          {(status?.lockedChannels ?? 0) > 0 ? (
            <p className="text-amber-300 text-xs mb-3">Snapshots saved: <b className="text-white tabular-nums">{status.lockedChannels}</b> {status.lockedChannels === 1 ? "channel" : "channels"} - a lockdown is active or was left unfinished. Press Unlock to restore exactly those channels and clear the snapshots.</p>
          ) : (
            <p className="text-zinc-300 text-xs mb-3">No lockdown active - 0 snapshots saved. Locking is safe: original permissions are backed up first and can never be overwritten by re-locking.</p>
          )}
          <div className="flex gap-1.5 flex-wrap">
            <button disabled={!!busy} onClick={async () => { if (await confirmAction({ title: "Put the whole Discord on lockdown?", message: "Nobody will be able to send messages until you unlock. Ticket channels in the excluded category stay usable.", confirmText: "Lock down", danger: true })) actuator("lockdown-lock", "/api/admin/discord/lockdown", { action: "lock" }, (d) => `Locked ${d.modified} channels.`); }} className={BTN_RED}>Lock server</button>
            <button disabled={!!busy} onClick={async () => { if (await confirmAction({ title: "Unlock the server?", message: "Channel permissions will be restored to what they were before the lockdown.", confirmText: "Unlock", danger: true })) actuator("lockdown-unlock", "/api/admin/discord/lockdown", { action: "unlock" }, (d) => `Unlocked ${d.modified} channels.`); }} className={BTN_GREEN}>Unlock</button>
          </div>
        </div>

                <div className="card p-5">
          <h3 className="text-white font-extrabold flex items-center gap-2"><Megaphone className="w-5 h-5 text-amber-400" /> Announcement</h3>
          <p className="text-zinc-500 text-xs mt-1 mb-3">Post a message to any text channel from here. (Raid Mode moved into the bot&apos;s <span className="font-mono text-zinc-400">/lockdown raid_enable</span> command.)</p>
          <div className="space-y-2">
            <Select value={annChannel} onChange={(v) => setAnnChannel(v)} className={`${INPUT}`}>
              <option value="">Pick a channel...</option>
              {channels.map((c) => <option key={c.id} value={c.id}>{c.type === 5 ? "(announcement)" : "#"} {c.name}</option>)}
            </Select>
            <textarea value={annMessage} onChange={(e) => setAnnMessage(e.target.value)} rows={3} maxLength={2000} placeholder="Announcement text..." className={`${INPUT} resize-y`} />
            <div className="flex gap-2 items-center flex-wrap">
              <Select value={annPing} onChange={(v) => setAnnPing(v)} className={`${INPUT} !w-40`}>
                <option value="none">No ping</option>
                <option value="here">@here</option>
                <option value="everyone">@everyone</option>
              </Select>
              <button disabled={!!busy || !annChannel || !annMessage.trim()} onClick={async () => {
                if (annPing !== "none" && !(await confirmAction({ title: `Send with ${annPing === "here" ? "@here" : "@everyone"} ping?`, message: "This will ping everyone in that channel. Continue?", confirmText: "Send announcement", danger: true }))) return;
                actuator("announce", "/api/admin/discord/announce", { channelId: annChannel, message: annMessage.trim(), ping: annPing }, () => "Announcement posted.");
                setAnnMessage("");
              }} className={BTN_RED}>Send announcement</button>
            </div>
          </div>
        </div>

<div className="card p-5">
          <h3 className="text-white font-extrabold flex items-center gap-2"><Users className="w-5 h-5 text-indigo-400" /> Lock Joins</h3>
          <p className="text-zinc-500 text-xs mt-1 mb-3">Sets the server verification level to the highest tier and deletes all invite links, so nobody new can join until you unlock.</p>
          <p className="text-xs mb-3">{status?.joinsLocked
            ? <span className="text-rose-300 font-bold">Joins LOCKED (level {status.verificationLevel})</span>
            : <span className="text-zinc-400">Joins open (level {status?.verificationLevel ?? "-"})</span>}</p>
          <div className="flex gap-1.5 flex-wrap">
            <button disabled={!!busy} onClick={async () => { if (await confirmAction({ title: "Lock joins?", message: "Verification goes to the highest level and every invite link is deleted. Your previous level is remembered and restored on unlock.", confirmText: "Lock joins", danger: true })) actuator("joins-lock", "/api/admin/discord/lock-joins", { locked: true }, (d) => `Joins locked (deleted ${d.deletedInvites} invites).`); }} className={BTN_RED}>Lock joins</button>
            <button disabled={!!busy} onClick={async () => { if (await confirmAction({ title: "Unlock joins?", message: "The previous verification level will be restored. You'll need to re-create invite links yourself.", confirmText: "Unlock joins", danger: true })) actuator("joins-unlock", "/api/admin/discord/lock-joins", { locked: false }, (d) => `Joins unlocked (level ${d.verificationLevel}).`); }} className={BTN_GREEN}>Unlock</button>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="text-white font-extrabold flex items-center gap-2"><ShieldAlert className="w-5 h-5 text-rose-400" /> Watchdog channel</h3>
          <p className="text-zinc-500 text-xs mt-1 mb-3">Where Watchdog alerts (avatar/name scans, teleport watch, kill watch) are posted in Discord. Leave on Auto to use the bot default, or the channel named like &quot;watchdog&quot;.</p>
          <Select value={wdChannel} onChange={(v) => setWdChannel(v)} className={`${INPUT}`}>
            <option value="">Auto (bot default / #watchdog by name)</option>
            {channels.map((c) => <option key={c.id} value={c.id}>{c.type === 5 ? "(announcement)" : "#"} {c.name}</option>)}
          </Select>
          <button disabled={!!busy} onClick={saveWdChannel} className={`${BTN_GREEN} mt-3`}>{busy === "wd-channel" ? "Saving..." : "Save watchdog channel"}</button>
        </div>
      </div>

      {maintenanceOn && (
        <div className="card p-4 border-amber-500/25 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          <p className="text-amber-200 text-sm font-bold">Maintenance mode is ON{status.maintenance.eta ? ` - ETA: ${status.maintenance.eta}` : ""}. The bot is replying with a maintenance embed to commands.</p>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <div className="card p-5">
          <h3 className="text-white font-extrabold flex items-center gap-2 mb-3"><MessagesSquare className="w-5 h-5 text-emerald-400" /> Message Logs</h3>
          <p className="text-zinc-500 text-xs mb-3">Recent messages across the server, recorded by the bot. Search text or pick a channel. (Head staff only - contents stay on this page.)</p>
          <div className="flex gap-2 flex-wrap mb-3">
            <Select className="flex-1 min-w-40 bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-sm text-white" value={msgChannel} onChange={(v) => setMsgChannel(v)}>
              <option value="">All channels</option>
              {channels.map((c) => <option key={c.id} value={c.id}>{c.type === 5 ? "(announcement)" : "#"} {c.name}</option>)}
            </Select>
            <input className={`${INPUT} flex-1 min-w-40 w-auto`} placeholder="Search message text..." value={msgQuery} onChange={(e) => setMsgQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && loadLogs()} />
            <button onClick={loadLogs} className={`${BTN_GHOST} py-2`}><Search className="w-3.5 h-3.5" /> Search</button>
          </div>
          <div className="space-y-2 max-h-[28rem] overflow-y-auto pr-1">
            {logs.length === 0 && <p className="text-zinc-500 text-sm italic">No messages logged yet - logs start once the updated bot is running and people chat.</p>}
            {logs.map((l) => (
              <div key={l._id} className="bg-black/40 border border-white/5 rounded-xl px-3 py-2">
                <p className="text-[11px] text-zinc-500"><span className="text-zinc-200 font-bold">{l.username || l.userId}</span> · #{l.channelName || l.channelId} · {fmtDateTime(l.createdAt)}</p>
                <p className="text-zinc-200 text-sm break-words mt-0.5">{l.content || "-"}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-white font-extrabold flex items-center gap-2"><History className="w-5 h-5 text-amber-400" /> Discord Audit Log</h3>
            <button onClick={loadAudit} className={BTN_GHOST}><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
          </div>
          <div className="space-y-2 max-h-[32rem] overflow-y-auto pr-1">
            {auditEntries.length === 0 && <p className="text-zinc-500 text-sm italic">No audit entries returned.</p>}
            {auditEntries.map((e) => (
              <div key={e.id} className="flex items-start justify-between gap-3 bg-black/40 border border-white/5 rounded-xl px-3 py-2">
                <div className="min-w-0">
                  <p className="text-zinc-100 text-sm font-bold truncate">{e.actionLabel} <span className="text-zinc-500 font-normal">by {e.username}</span></p>
                  <p className="text-zinc-500 text-[11px] truncate">target <span className="font-mono">{String(e.targetId || "").slice(0, 20)}</span>{e.reason ? ` · "${e.reason}"` : ""}</p>
                </div>
                <span className="text-zinc-600 text-[10px] tabular-nums shrink-0">{fmtDateTime(e.timestamp)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-8 border-t border-zinc-800 pt-6">
        <p className="text-zinc-500 text-xs mb-4">Send a custom embed to any channel.</p>
        <EmbedEditorTab />
      </div>
    </div>
  );
}

// ───────────────────────── TICKETS ADMIN ─────────────────────────
const TICKET_TYPE_LABELS = {
  general: "General Support", highrank: "High Rank", partnership: "Partnership",
  management: "Management", directive: "Directive", ingamereports: "Ingame Reports",
};
// ───────────────────────── PARTNERSHIPS ─────────────────────────
// Tracker of /partner ad postings (bot Partnership collection): who we are
// partnered with, who posted the ad, jump straight to the message, and view
// the full advertisement text without digging through Discord.
function ChangelogAdminTab() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ title: "", body: "", tag: "update", audience: "public", pinned: false, published: true });
  const [audFilter, setAudFilter] = useState("all");
  const [saving, setSaving] = useState(false);
  const load = () => { setLoading(true); apiFetch("/api/admin/changelog").then((r) => r.json()).then((d) => { if (!d.error) setEntries(d.entries || []); }).catch(() => {}).finally(() => setLoading(false)); };
  useEffect(load, []);
  useAutoRefresh([], load);
  const create = async (e) => {
    e.preventDefault(); setSaving(true);
    try {
      const r = await apiFetch("/api/admin/changelog", { method: "POST", body: JSON.stringify(form) });
      const d = await r.json();
      if (d.entry) { notify(form.published ? (form.audience === "staff" ? "Staff changelog entry saved - the bot will post it to the staff changelog channel shortly." : "Changelog entry saved - the bot will post it to the Discord changelog channel shortly.") : "Changelog entry saved as a draft."); setForm({ title: "", body: "", tag: "update", audience: "public", pinned: false, published: true }); load(); }
      else notify(d.error || "Could not save the entry.", "error");
    } catch (err) { notify(err.message, "error"); }
    setSaving(false);
  };
  const patch = async (id, fields) => { try { const r = await apiFetch(`/api/admin/changelog/${id}`, { method: "PATCH", body: JSON.stringify(fields) }); const d = await r.json(); if (d.entry) { if (fields.published === true) notify(d.entry.audience === "staff" ? "Published - the bot will post it to the staff changelog channel shortly." : "Published - the bot will post it to the Discord changelog channel shortly."); load(); } else notify(d.error || "Update failed.", "error"); } catch (e) { notify(e.message, "error"); } };
  const remove = async (id) => { if (!(await confirmAction({ title: "Delete this changelog entry?", message: "It will be removed from the web changelog permanently.", confirmText: "Delete entry", danger: true }))) return; try { await apiFetch(`/api/admin/changelog/${id}`, { method: "DELETE" }); load(); } catch (e) { notify(e.message, "error"); } };
  const isStaff = (en) => en.audience === "staff";
  const visibleEntries = entries.filter((en) => audFilter === "all" || (audFilter === "staff" ? isStaff(en) : !isStaff(en)));
  return (
    <div className="space-y-4">
      <div className="card p-5">
        <h3 className="text-white font-extrabold flex items-center gap-2 mb-1"><ScrollText className="w-5 h-5 text-rose-400" /> Changelog</h3>
        <p className="text-zinc-500 text-xs mb-4"><b className="text-zinc-300">Public</b> entries appear on the public <span className="font-mono text-zinc-300">/changelog</span> page (no login needed) and are posted by the bot to the Discord changelog channel. <b className="text-zinc-300">Staff</b> entries never appear publicly - the bot posts them to the staff changelog Discord channel instead. Unpublished entries stay hidden; later web edits update the Discord post.</p>
        <form onSubmit={create} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-[1fr_170px_190px] gap-3">
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Entry title - e.g. New MDT tablet in CAD" className={INPUT} required />
            <Select value={form.tag} onChange={(v) => setForm({ ...form, tag: v })} className={INPUT}>
              <option value="update">Update</option><option value="event">Event</option><option value="fix">Fix</option><option value="announcement">Announcement</option>
            </Select>
            <Select value={form.audience} onChange={(v) => setForm({ ...form, audience: v })} className={INPUT}>
              <option value="public">Public changelog</option><option value="staff">Staff changelog (internal)</option>
            </Select>
          </div>
          <textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder={"What changed? Discord markdown works here: **bold**, *italic*, > quote, - lists, -# small text, `code`, ||spoiler||, <:emoji:id>."} className={`${INPUT} min-h-[110px] font-mono text-[13px]`} required />
          {form.body.trim() && (
            <div className="bg-black/40 border border-white/10 rounded-xl p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-zinc-500 mb-2">Live preview (Discord styling)</p>
              <DiscordMarkdown text={form.body} />
            </div>
          )}
          <div className="flex items-center gap-4 flex-wrap">
            <label className="flex items-center gap-2 text-sm text-zinc-300 cursor-pointer"><input type="checkbox" checked={form.pinned} onChange={(e) => setForm({ ...form, pinned: e.target.checked })} className="accent-rose-600 w-4 h-4" /> Pinned</label>
            <label className="flex items-center gap-2 text-sm text-zinc-300 cursor-pointer"><input type="checkbox" checked={form.published} onChange={(e) => setForm({ ...form, published: e.target.checked })} className="accent-rose-600 w-4 h-4" /> Published (visible now)</label>
            <button disabled={saving} className={`${BTN_RED} ml-auto`}>{saving ? "Saving..." : "Post entry"}</button>
          </div>
        </form>
      </div>
      <div className="card p-5">
        <div className="flex items-center gap-2 flex-wrap mb-3">
          <h4 className="text-white font-bold text-sm mr-1">Entries ({entries.length})</h4>
          {[["all", "All"], ["public", "Public"], ["staff", "Staff"]].map(([v, label]) => (
            <button key={v} type="button" onClick={() => setAudFilter(v)} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${audFilter === v ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10"}`}>{label}</button>
          ))}
        </div>
        {loading && entries.length === 0 ? <p className="text-zinc-500 text-sm italic">Loading...</p> : visibleEntries.length === 0 ? <p className="text-zinc-500 text-sm italic">No entries{entries.length ? " in this filter" : " yet"}.</p> : (
          <div className="space-y-2">
            {visibleEntries.map((en) => (
              <div key={en._id} className="flex items-start justify-between gap-3 bg-black/40 border border-white/5 rounded-xl px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm text-zinc-100 font-bold truncate">{en.title} <span className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-500 border border-white/10 bg-white/5 rounded px-1.5 py-0.5 ml-1">{en.tag || "update"}</span>{isStaff(en) && <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-300 border border-sky-500/30 bg-sky-500/10 rounded px-1.5 py-0.5 ml-1">Staff</span>}{en.pinned && <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-300 border border-rose-500/30 bg-rose-500/10 rounded px-1.5 py-0.5 ml-1">Pinned</span>}{!en.published && <span className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-400 border border-white/10 bg-white/5 rounded px-1.5 py-0.5 ml-1">Draft</span>}{en.discordRelayedAt && <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300 border border-emerald-500/30 bg-emerald-500/10 rounded px-1.5 py-0.5 ml-1">Discord posted</span>}{en.discordRelayError && !en.discordRelayedAt && <span title={en.discordRelayError} className="text-[10px] font-extrabold uppercase tracking-wider text-rose-300 border border-rose-500/30 bg-rose-500/10 rounded px-1.5 py-0.5 ml-1">Discord failed</span>}</p>
                  <p className="text-xs text-zinc-500 truncate mt-0.5">{String(en.body || "").slice(0, 140)} · {fmtDate(en.createdAt)}</p>
                  {en.discordRelayError && !en.discordRelayedAt && <span className="block text-[11px] text-rose-300/80 truncate mt-0.5" title={en.discordRelayError}>Discord error: {en.discordRelayError}</span>}
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <button onClick={() => patch(en._id, { published: !en.published })} className={BTN_GHOST}>{en.published ? "Unpublish" : "Publish"}</button>
                  <button onClick={() => patch(en._id, { pinned: !en.pinned })} className={BTN_GHOST}>{en.pinned ? "Unpin" : "Pin"}</button>
                  <button onClick={() => remove(en._id)} className={BTN_RED}><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function HintsTab() {
  const [hints, setHints] = useState([]);
  const [intervalMin, setIntervalMin] = useState(3);
  const [text, setText] = useState("");
  const [busyId, setBusyId] = useState("");
  const load = () => {
    apiFetch("/api/admin/erlc-hints")
      .then((r) => r.json())
      .then((d) => { if (Array.isArray(d.hints)) setHints(d.hints); if (d.intervalMin) setIntervalMin(d.intervalMin); })
      .catch(() => notify("Failed to load hints", "error"));
  };
  useEffect(load, []);
  async function addHint(e) {
    e.preventDefault();
    if (!text.trim()) return notify("Type a hint first.", "error");
    const res = await apiFetch("/api/admin/erlc-hints", { method: "POST", body: JSON.stringify({ text: text.trim() }) });
    const d = await res.json().catch(() => ({}));
    if (d.error) return notify(d.error, "error");
    setText(""); load();
  }
  async function patchHint(h, body) {
    setBusyId(h._id);
    try {
      const res = await apiFetch(`/api/admin/erlc-hints/${h._id}`, { method: "PATCH", body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      load();
    } finally { setBusyId(""); }
  }
  async function removeHint(h) {
    const ok = await confirmAction({ title: "Delete this hint?", message: `This hint will stop rotating.`, confirmText: "Delete", danger: true });
    if (!ok) return;
    setBusyId(h._id);
    try { await apiFetch(`/api/admin/erlc-hints/${h._id}`, { method: "DELETE" }); load(); }
    finally { setBusyId(""); }
  }
  async function sendNow() {
    setBusyId("send-now");
    try {
      const res = await apiFetch("/api/admin/erlc-hints/send-now", { method: "POST", body: "{}" });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify(`Hint sent in-game: ${d.text}`);
      load();
    } finally { setBusyId(""); }
  }
  return (
    <div className="space-y-4">
      <div className="card p-5">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
          <h2 className="text-white font-extrabold flex items-center gap-2"><Megaphone className="w-5 h-5 text-rose-400" /> ER:LC Rotating Hints</h2>
          <button disabled={busyId === "send-now"} onClick={sendNow} className={`${BTN_GHOST} px-3 py-1.5`}><Megaphone className="w-3.5 h-3.5" /> Send next now</button>
        </div>
        <p className="text-zinc-500 text-xs mb-4">Enabled hints rotate in-game as <span className="font-mono text-zinc-300">:hint</span> announcements every ~{intervalMin} minutes (sent through the bot relay, so the bot must be online). They cycle in the order added.</p>
        <form onSubmit={addHint} className="flex flex-wrap gap-2 mb-4">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="New hint text (shown in ER:LC)..." maxLength={200} className={`${INPUT} flex-1 min-w-[220px]`} />
          <button className={`${BTN_RED} px-3 py-2`}><Plus className="w-3.5 h-3.5" /> Add hint</button>
        </form>
        {hints.length === 0 ? (
          <p className="text-zinc-500 text-sm italic py-4 text-center">No hints yet - add your first one above.</p>
        ) : (
          <div className="space-y-2">
            {hints.map((h) => (
              <div key={h._id} className="flex flex-wrap items-center gap-2 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5">
                <span className={`text-[10px] font-bold uppercase rounded-full border px-1.5 py-0.5 ${h.enabled ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" : "bg-zinc-700/40 text-zinc-400 border-zinc-600/60"}`}>{h.enabled ? "Rotating" : "Paused"}</span>
                <span className="text-zinc-200 text-sm flex-1 min-w-[180px]">{h.text}</span>
                <span className="text-zinc-600 text-[11px]">{h.lastSentAt ? `Last sent ${new Date(h.lastSentAt).toLocaleString()}${h.lastResult && h.lastResult !== "ok" ? ` (${h.lastResult})` : ""}` : "Never sent"}</span>
                <button disabled={busyId === h._id} onClick={() => patchHint(h, { enabled: !h.enabled })} className={`${BTN_GHOST} px-2.5 py-1.5 text-[11px]`}>{h.enabled ? "Pause" : "Resume"}</button>
                <button disabled={busyId === h._id} onClick={() => removeHint(h)} className={`${BTN_RED} px-2.5 py-1.5 text-[11px]`}><Trash2 className="w-3.5 h-3.5" /> Delete</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PartnershipsTab() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState(null);
  const [terminatingId, setTerminatingId] = useState("");

  const load = () => {
    setLoading((prev) => rows.length ? false : true);
    apiFetch("/api/admin/partnerships")
      .then((r) => r.json())
      .then((d) => setRows(Array.isArray(d) ? d : []))
      .catch(() => notify("Failed to load partnerships", "error"))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);
  useAutoRefresh(["partnerships"], load, 30000);

  async function terminate(r) {
    const reason = await promptAction({
      title: `Terminate partnership - ${r.serverName || "partner server"}?`,
      message: "This deletes the public ad, flips the Discord log card to Terminated, takes the representative role if they have no partnerships left, and DMs the representative your reason. This cannot be undone.",
      placeholder: "Reason for termination (required)...",
      confirmText: "Terminate",
      danger: true,
      required: true,
    });
    if (!reason) return;
    setTerminatingId(r._id);
    try {
      const res = await apiFetch(`/api/admin/partnerships/${r._id}/terminate`, { method: "POST", body: JSON.stringify({ reason }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify(d.listingRemoved ? "Partnership terminated and the public ad was removed." : "Partnership terminated (the public ad could not be removed).");
      setSelected(null);
      load();
    } catch (e) { notify(e.message || "Termination failed.", "error"); }
    finally { setTerminatingId(""); }
  }

  const filtered = rows.filter((r) => {
    const needle = q.trim().toLowerCase();
    if (!needle) return true;
    return [r.serverName, r.representativeName, r.representativeId, r.managerName, r.managerId]
      .some((v) => String(v || "").toLowerCase().includes(needle));
  });

  return (
    <div className="space-y-4">
      <div className="card p-5">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-1">
          <h2 className="text-white font-extrabold flex items-center gap-2"><Handshake className="w-5 h-5 text-rose-400" /> Partnerships <span className="text-zinc-500 font-normal text-sm">({rows.length})</span></h2>
          <button onClick={load} className={BTN_GHOST}><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
        </div>
        <p className="text-zinc-500 text-xs mb-4">Every partnership ad posted through the bot&apos;s <span className="font-mono text-zinc-400">/partner</span> command. Jump to the live ad message or open it here to read the full advertisement.</p>
        <div className="relative mb-4 max-w-md">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search server, representative or manager..." className={`${INPUT} pl-9`} />
        </div>
        {loading ? (
          <p className="text-zinc-500 text-sm italic py-6 text-center">Loading partnerships...</p>
        ) : filtered.length === 0 ? (
          <p className="text-zinc-500 text-sm italic py-6 text-center">{rows.length === 0 ? "No partnerships recorded yet." : "No partnerships match your search."}</p>
        ) : (
          <div className="space-y-2">
            {filtered.map((r) => (
              <div key={r._id || r.messageId} className="flex items-center gap-3 bg-black/40 border border-white/5 rounded-xl px-3.5 py-3 hover:border-white/15 transition-colors">
                <div className="min-w-0 flex-1">
                  <p className="text-white text-sm font-bold truncate">{r.serverName || "Partner server"}</p>
                  <p className="text-zinc-500 text-[11px] truncate">
                    Rep: {r.representativeName || "-"}{r.representativeId ? ` (${r.representativeId})` : ""}
                    {" · "}Manager: {r.managerName || "-"}{r.managerId ? ` (${r.managerId})` : ""}
                    {r.createdAt ? ` · ${fmtDate(r.createdAt)}` : ""}
                  </p>
                </div>
                <button onClick={() => setSelected(r)} className={`${BTN_GHOST} px-3 py-1.5 shrink-0`}><Eye className="w-3.5 h-3.5" /> View ad</button>
                {r.messageUrl && (
                  <a href={r.messageUrl} target="_blank" rel="noopener noreferrer" className={`${BTN_GHOST} px-3 py-1.5 shrink-0`}><ExternalLink className="w-3.5 h-3.5" /> Jump</a>
                )}
                <button disabled={terminatingId === r._id} onClick={() => terminate(r)} className={`${BTN_RED} px-3 py-1.5 shrink-0`} title="Run the bot termination flow: deletes the ad, flips the log card, DMs the representative"><Ban className="w-3.5 h-3.5" /> {terminatingId === r._id ? "Terminating..." : "Terminate"}</button>
              </div>
            ))}
          </div>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={() => setSelected(null)}>
          <div className="card p-6 w-full max-w-2xl shadow-2xl max-h-[85vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 mb-3">
              <h3 className="text-white font-extrabold flex items-center gap-2"><Handshake className="w-5 h-5 text-rose-400" /> {selected.serverName || "Partner server"}</h3>
              <button onClick={() => setSelected(null)} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 shrink-0"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-zinc-500 text-xs mb-3">
              Representative: <span className="text-zinc-300 font-bold">{selected.representativeName || "-"}</span>{selected.representativeId && <span className="font-mono"> ({selected.representativeId})</span>}
              {" · "}Manager: <span className="text-zinc-300 font-bold">{selected.managerName || "-"}</span>{selected.managerId && <span className="font-mono"> ({selected.managerId})</span>}
              {selected.createdAt && <>{" · "}{fmtDate(selected.createdAt)}</>}
            </p>
            <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest mb-1.5">Advertisement</p>
            <div className="bg-black/40 border border-white/5 rounded-xl p-4 overflow-y-auto flex-1">
              <p className="text-zinc-200 text-sm whitespace-pre-wrap break-words">{selected.advertisementText || "No advertisement text stored for this partnership."}</p>
            </div>
            <div className="flex gap-2 mt-4 flex-wrap">
              {selected.messageUrl && <a href={selected.messageUrl} target="_blank" rel="noopener noreferrer" className={`${BTN_GHOST} px-3 py-2`}><ExternalLink className="w-3.5 h-3.5" /> Jump to ad message</a>}
              {selected.logUrl && <a href={selected.logUrl} target="_blank" rel="noopener noreferrer" className={`${BTN_GHOST} px-3 py-2`}><ExternalLink className="w-3.5 h-3.5" /> Jump to log message</a>}
              <button disabled={terminatingId === selected._id} onClick={() => terminate(selected)} className={`${BTN_RED} px-3 py-2 ml-auto`}><Ban className="w-3.5 h-3.5" /> Terminate partnership</button>
              <button onClick={() => setSelected(null)} className={`${BTN_RED} px-3 py-2`}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ───────────────────────── ANALYTICS ─────────────────────────
function AnalyticsTab() {
  const [days, setDays] = useState(null);
  useEffect(() => {
    apiFetch("/api/admin/analytics?days=14").then((r) => r.json()).then((d) => setDays(Array.isArray(d.days) ? d.days : [])).catch(() => setDays([]));
  }, []);

  const filled = useMemo(() => {
    const byDate = Object.fromEntries((days || []).map((d) => [d.date, d]));
    const out = [];
    for (let i = 13; i >= 0; i--) {
      const dt = new Date(Date.now() - i * 86400000);
      const key = dt.toISOString().slice(0, 10);
      out.push({ date: key, label: dt.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }), ...(byDate[key] || { messages: 0, joins: 0, vcMinutes: 0 }) });
    }
    return out;
  }, [days]);

  const totals = filled.reduce((a, d) => ({ messages: a.messages + (d.messages || 0), joins: a.joins + (d.joins || 0), vcMinutes: a.vcMinutes + (d.vcMinutes || 0) }), { messages: 0, joins: 0, vcMinutes: 0 });
  const maxMsg = Math.max(1, ...filled.map((d) => d.messages || 0));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-5 text-center">
          <p className="text-zinc-500 text-[10px] uppercase font-bold">Messages (14d)</p>
          <p className="text-white text-3xl font-black tabular-nums mt-1">{totals.messages.toLocaleString()}</p>
        </div>
        <div className="card p-5 text-center">
          <p className="text-zinc-500 text-[10px] uppercase font-bold">Joins (14d)</p>
          <p className="text-emerald-300 text-3xl font-black tabular-nums mt-1">{totals.joins.toLocaleString()}</p>
        </div>
        <div className="card p-5 text-center">
          <p className="text-zinc-500 text-[10px] uppercase font-bold">Voice time (14d)</p>
          <p className="text-white text-3xl font-black tabular-nums mt-1">{fmtMins(totals.vcMinutes)}</p>
        </div>
      </div>

      <div className="card p-5">
        <h3 className="text-white font-extrabold flex items-center gap-2 mb-4"><BarChart3 className="w-5 h-5 text-rose-400" /> Daily activity</h3>
        {days === null ? (
          <p className="text-zinc-500 text-sm italic">Loading analytics...</p>
        ) : (
          <div className="space-y-2.5">
            {filled.map((d) => (
              <div key={d.date} className="flex items-center gap-3">
                <span className="text-zinc-400 text-xs font-bold w-28 shrink-0">{d.label}</span>
                <div className="flex-1 h-2.5 rounded-full bg-white/5 overflow-hidden" title={`Messages: ${d.messages}`}>
                  <div className="h-full rounded-full bg-rose-500/80 transition-all" style={{ width: `${Math.max(d.messages ? 3 : 0, Math.round(((d.messages || 0) / maxMsg) * 100))}%` }} />
                </div>
                <span className="text-white text-xs font-bold tabular-nums w-14 text-right">{(d.messages || 0).toLocaleString()}</span>
                <span className="text-emerald-300 text-xs font-bold tabular-nums w-16 text-right" title="Joins">+{d.joins || 0} joins</span>
                <span className="text-zinc-400 text-xs tabular-nums w-16 text-right" title="Voice">{fmtMins(d.vcMinutes || 0)} VC</span>
              </div>
            ))}
          </div>
        )}
        <p className="text-zinc-600 text-[11px] mt-3">Tracked by the bot daily (messages sent, members joined, voice-channel minutes). Empty days simply mean no activity was recorded that day.</p>
      </div>
    </div>
  );
}

// ───────────────────────── BOT CONTROL (server owner only) ─────────────────────────
