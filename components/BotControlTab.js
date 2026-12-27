"use client";
import { useEffect, useState } from "react";
import { Crown, ShieldAlert, Users, Search, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction } from "@/lib/dialog";
import OwnerGate from "@/components/OwnerGate";
import { useOwnerLogin } from "@/lib/ownerLogin";
import TargetedDataWipe from "@/components/TargetedDataWipe";

const INPUT = "w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500/50";
const BTN = "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-[0.95] disabled:opacity-50";
const BTN_GHOST = `${BTN} bg-white/5 hover:bg-white/10 text-zinc-200 border border-white/10`;
export default function BotControlTab({ ticketTypeLabels = {} }) {
  const TICKET_TYPE_LABELS = ticketTypeLabels;
const APPLICATION_TYPE_OPTIONS = [
  { key: "erlc_staff", label: "Staff (ER:LC)" },
  { key: "discord_staff", label: "Discord Staff" },
  { key: "partnership_manager", label: "Partnership Manager" },
];
  const [meta, setMeta] = useState(null);
  const [control, setControl] = useState({ disabledCommands: [], disabledSystems: [], disabledTicketTypes: [], maintenance: { enabled: false, eta: "", message: "" }, applications: { enabled: true, disabledTypes: [] } });
  const [cmdSearch, setCmdSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  // The owner password from the login gate - also used for the wipe.
  const { password: wipePassword, setPassword: setWipePassword, logout: ownerLogout } = useOwnerLogin();
  const [wiping, setWiping] = useState(false);

  const load = () => {
    apiFetch("/api/admin/bot-control")
      .then((r) => r.json())
      .then((d) => {
        if (d.error) { notify(d.error, "error"); setLoading(false); return; }
        setMeta(d);
        setControl({
          disabledCommands: d.control.disabledCommands || [],
          disabledSystems: d.control.disabledSystems || [],
          disabledTicketTypes: d.control.disabledTicketTypes || [],
          maintenance: { enabled: !!d.control.maintenance?.enabled, eta: d.control.maintenance?.eta || "", message: d.control.maintenance?.message || "" },
          applications: { enabled: d.control.applications?.enabled !== false, disabledTypes: Array.isArray(d.control.applications?.disabledTypes) ? d.control.applications.disabledTypes : [] },
        });
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };
  useEffect(load, []);

  // Status cards refresh on their own; the control form loaded above
  // is mount-only so in-progress edits are never clobbered.
  const loadMeta = () => {
    apiFetch("/api/admin/bot-control")
      .then((r) => r.json())
      .then((d) => { if (!d.error) setMeta(d); })
      .catch(() => {});
  };
  useAutoRefresh([], loadMeta);

  const save = async () => {
    setSaving(true);
    try {
      const res = await apiFetch("/api/admin/bot-control", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...control, password: wipePassword }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok) notify("Bot control saved - the bot applies changes within ~30 seconds.", "success");
      else notify(d.error || "Save failed", "error");
    } catch (e) { notify(e.message, "error"); }
    setSaving(false);
  };

  const wipeAll = async () => {
    if (!wipePassword) return notify("Enter your owner password to wipe everything.", "error");
    const ok = await confirmAction({
      title: "Wipe ALL records?",
      message: "This permanently deletes EVERYTHING operational: all infractions/promotions/sessions/watchdog/LOA records, ALL CAD characters, money, court/calls/bodycam, CAD structure and settings (ranks, heads, roster, dispatchers), tickets + ticket numbers, ALL applications (staff, Discord Staff, jobs, licenses), training records, marketplace listings, partnerships, suggestions, feedback, changelog, giveaways, message/activity stats, automation history, Web Developer grants and the audit log itself (this wipe becomes its first entry). Infraction and ticket numbers restart at #1 and everyone is logged out. Only core server/bot/web settings, automation rules, handbook content and member verification links are kept. This CANNOT be undone.",
      confirmText: "Wipe everything",
      danger: true,
    });
    if (!ok) return;
    setWiping(true);
    try {
      const res = await apiFetch("/api/admin/wipe-everything", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: wipePassword }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) return notify(d.error || "Wipe failed", "error");
      const total = Object.values(d.counts || {}).reduce((a, b) => a + Number(b || 0), 0);
      notify(`Wipe complete - ${total.toLocaleString()} records deleted. Everything starts from 0.`, "success");
      setWipePassword("");
      load();
    } catch (e) { notify(e.message, "error"); }
    setWiping(false);
  };

  const exportData = async () => {
    try {
      notify("Preparing export...");
      const res = await apiFetch("/api/admin/export");
      if (!res.ok) { const d = await res.json().catch(() => ({})); return notify(d.error || "Export failed", "error"); }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `aksrp-export-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify("Export downloaded.");
    } catch (e) { notify(e.message || "Export failed", "error"); }
  };

  const toggleIn = (key, val) => {
    setControl((c) => ({ ...c, [key]: c[key].includes(val) ? c[key].filter((x) => x !== val) : [...c[key], val] }));
  };

  const commands = (meta?.commands || []).filter((c) => c.includes(cmdSearch.trim().toLowerCase()));
  const systems = Object.entries(meta?.systems || {});
  const ticketTypes = meta?.ticketTypes || [];

  if (loading) return <p className="text-zinc-500 text-sm italic">Loading bot control...</p>;

  return (
    <OwnerGate
      title="Bot Control"
      description="Enter the owner password once to unlock Bot Control - command and system toggles, maintenance mode, applications and the wipe."
      password={wipePassword}
      setPassword={setWipePassword}
      logout={ownerLogout}
    >
    <div className="space-y-4">
      <div className="card p-5 border-emerald-500/20">
        <h2 className="text-white font-extrabold">Full data export</h2>
        <p className="text-zinc-500 text-xs mt-1">Download every collection (staff, cases, tickets, CAD, marketplace, appeals...) as one JSON file. Take a backup before risky changes.</p>
        <button onClick={exportData} className={`${BTN_GHOST} px-3 py-2 mt-3`}>Export all data (JSON)</button>
      </div>
      <div className="card p-5 border-amber-500/20">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-white font-extrabold flex items-center gap-2"><Crown className="w-5 h-5 text-amber-400" /> Bot Control - server owner only</h2>
            {meta?.bot && (
              <p className="text-zinc-400 text-xs mt-1">
                Running bot: <b className="text-zinc-200">{meta.bot.version ? <code className="font-mono">{meta.bot.version}</code> : "version unknown"}</b>
                {meta.bot.startedAt && <> · started {new Date(meta.bot.startedAt).toLocaleString()}</>}
                {meta.bot.heartbeatAt && <> · last heartbeat {new Date(meta.bot.heartbeatAt).toLocaleTimeString()}</>}
              </p>
            )}
            {meta?.backlog && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                <span className="text-xs font-bold bg-white/[0.06] text-zinc-200 px-2.5 py-1 rounded-lg">Watchdog pending: {meta.backlog.watchdogPending}</span>
                <span className="text-xs font-bold bg-white/[0.06] text-zinc-200 px-2.5 py-1 rounded-lg">Appeals pending: {meta.backlog.appealsPending}</span>
                <span className="text-xs font-bold bg-white/[0.06] text-zinc-200 px-2.5 py-1 rounded-lg">LOAs pending: {meta.backlog.loaPending}</span>
                <span className="text-xs font-bold bg-white/[0.06] text-zinc-200 px-2.5 py-1 rounded-lg">Unclaimed tickets: {meta.backlog.ticketsUnclaimed}</span>
              </div>
            )}
            {meta?.crashLoop && (
              <p className="text-rose-300 text-xs font-bold bg-rose-500/10 border border-rose-500/25 rounded-lg px-3 py-2 mt-3">Possible crash loop - 5+ bot restarts in the last 30 minutes. Check the Wispbyte console for the failing deploy.</p>
            )}
            {meta?.deploys?.length > 0 && (
              <div className="mt-3">
                <p className="text-zinc-500 text-[10px] uppercase font-bold mb-1">Recent deploys{meta.longestGapMs ? ` · longest gap between restarts ${Math.round(meta.longestGapMs / 3600000 * 10) / 10}h` : ""}</p>
                {meta.deploys.slice(0, 5).map((d, i) => (
                  <p key={i} className="text-zinc-400 text-xs font-mono">{d.version || d.commit || "unknown"} · {d.startedAt ? new Date(d.startedAt).toLocaleString() : "-"}</p>
                ))}
              </div>
            )}
            <p className="text-zinc-500 text-xs mt-1 max-w-2xl">
              Everything here is enforced by the bot itself (checked on every interaction, refreshed every ~30 seconds). <b className="text-zinc-300">You, as server owner, bypass maintenance and all disables.</b> Turning maintenance on makes the bot answer commands/buttons with a maintenance embed instead of running them.
            </p>
          </div>
          <button onClick={save} disabled={saving} className="bg-rose-600 hover:bg-rose-500 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.97] disabled:opacity-50 shrink-0">{saving ? "Saving..." : "Save all bot settings"}</button>
        </div>
      </div>

      {/* Maintenance */}
      <div className="card p-5">
        <h3 className="text-white font-extrabold flex items-center gap-2 mb-3"><ShieldAlert className="w-5 h-5 text-amber-400" /> Maintenance Mode</h3>
        <label className="flex items-center gap-2.5 text-sm text-zinc-200 font-bold mb-3 cursor-pointer">
          <input type="checkbox" checked={control.maintenance.enabled} onChange={(e) => setControl({ ...control, maintenance: { ...control.maintenance, enabled: e.target.checked } })} className="accent-rose-500 w-4 h-4" />
          Maintenance mode ON - bot stops taking commands
        </label>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <p className="text-zinc-500 text-[10px] uppercase font-bold mb-1.5">ETA (shown in the embed)</p>
            <input className={INPUT} placeholder="e.g. about 2 hours / back by 8pm" value={control.maintenance.eta} onChange={(e) => setControl({ ...control, maintenance: { ...control.maintenance, eta: e.target.value } })} />
          </div>
          <div>
            <p className="text-zinc-500 text-[10px] uppercase font-bold mb-1.5">Custom note (optional)</p>
            <input className={INPUT} placeholder="Anything members should know..." value={control.maintenance.message} onChange={(e) => setControl({ ...control, maintenance: { ...control.maintenance, message: e.target.value } })} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <div className="space-y-4">
      {/* Applications open/closed */}
      <div className="card p-5">
        <h3 className="text-white font-extrabold flex items-center gap-2 mb-1"><Users className="w-5 h-5 text-rose-400" /> Applications</h3>
        <p className="text-zinc-500 text-xs mb-3">Close applications globally or per team. The bot re-renders the Discord application panel within ~60 seconds: closed teams get greyed-out <b className="text-zinc-300">Closed</b> buttons (and a "currently closed" note when everything is off), and the bot refuses to start new applications for closed teams.</p>
        <label className="flex items-center gap-2.5 text-sm text-zinc-200 font-bold mb-3 cursor-pointer">
          <input type="checkbox" checked={control.applications.enabled} onChange={(e) => setControl({ ...control, applications: { ...control.applications, enabled: e.target.checked } })} className="accent-rose-500 w-4 h-4" />
          Applications master switch {!control.applications.enabled && <span className="text-rose-300">- ALL CLOSED</span>}
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {APPLICATION_TYPE_OPTIONS.map((t) => {
            const isClosed = !control.applications.enabled || control.applications.disabledTypes.includes(t.key);
            return (
              <label key={t.key} className={`flex items-center gap-2.5 bg-black/40 border rounded-xl px-3 py-2.5 text-sm font-bold cursor-pointer ${isClosed ? "border-rose-500/30 text-rose-200" : "border-white/5 text-zinc-200"}`}>
                <input
                  type="checkbox"
                  checked={!isClosed}
                  disabled={control.applications.enabled === false}
                  onChange={(e) => {
                    const disabledTypes = e.target.checked
                      ? control.applications.disabledTypes.filter((x) => x !== t.key)
                      : [...control.applications.disabledTypes, t.key];
                    setControl({ ...control, applications: { ...control.applications, disabledTypes } });
                  }}
                  className="accent-rose-500 w-4 h-4 shrink-0"
                />
                <span className="min-w-0 flex-1 truncate">{t.label}</span>
                <span className={`text-[10px] font-bold uppercase shrink-0 ${isClosed ? "text-rose-300" : "text-emerald-300"}`}>{isClosed ? "Closed" : "Open"}</span>
              </label>
            );
          })}
        </div>
      </div>

        <div className="card p-5">
          <h3 className="text-white font-extrabold mb-1">Disable ticket types</h3>
          <p className="text-zinc-500 text-xs mb-3">Disabled types show as greyed-out "Disabled" on the Discord ticket panel (the bot edits the panel message) and opening one is refused. Existing tickets are untouched.</p>
          <div className="space-y-2">
            {ticketTypes.map((t) => (
              <label key={t} className="flex items-center gap-2.5 bg-black/40 border border-white/5 rounded-xl px-3 py-2.5 cursor-pointer">
                <input type="checkbox" checked={control.disabledTicketTypes.includes(t)} onChange={() => toggleIn("disabledTicketTypes", t)} className="accent-rose-500 w-4 h-4" />
                <span className="text-zinc-100 text-sm font-bold">{TICKET_TYPE_LABELS[t] || t}</span>
                {control.disabledTicketTypes.includes(t) && <span className="ml-auto text-rose-300 text-[10px] font-bold">DISABLED</span>}
              </label>
            ))}
          </div>
        </div>
        {/* Disabled commands */}
        <div className="card p-5">
          <h3 className="text-white font-extrabold mb-1">Disable individual commands <span className="text-zinc-500 text-xs font-normal">({control.disabledCommands.length} disabled)</span></h3>
          <p className="text-zinc-500 text-xs mb-3">Tick a command to make the bot refuse it with a friendly message. Fine-grained alternative to whole systems.</p>
          <div className="relative mb-3">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input className={`${INPUT} pl-9`} placeholder="Search commands..." value={cmdSearch} onChange={(e) => setCmdSearch(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-96 overflow-y-auto pr-1">
            {commands.map((c) => (
              <label key={c} className="flex items-center gap-2 bg-black/40 border border-white/5 rounded-lg px-2.5 py-2 cursor-pointer text-sm">
                <input type="checkbox" checked={control.disabledCommands.includes(c)} onChange={() => toggleIn("disabledCommands", c)} className="accent-rose-500" />
                <span className={`font-mono text-xs ${control.disabledCommands.includes(c) ? "text-rose-300" : "text-zinc-200"}`}>/{c}</span>
              </label>
            ))}
            {commands.length === 0 && <p className="text-zinc-500 text-xs italic">No commands match.</p>}
          </div>
        </div>
        </div>

        <div className="space-y-4">
        {/* Disabled systems */}
        <div className="card p-5">
          <h3 className="text-white font-extrabold mb-1">Disable whole systems</h3>
          <p className="text-zinc-500 text-xs mb-3">Switching one off blocks its commands AND its buttons/panels.</p>
          <div className="space-y-2">
            {systems.map(([key, s]) => (
              <label key={key} className="flex items-start gap-2.5 bg-black/40 border border-white/5 rounded-xl p-3 cursor-pointer">
                <input type="checkbox" checked={control.disabledSystems.includes(key)} onChange={() => toggleIn("disabledSystems", key)} className="accent-rose-500 mt-0.5 w-4 h-4" />
                <span>
                  <span className="text-zinc-100 text-sm font-bold block">{s.label}{control.disabledSystems.includes(key) && <span className="ml-2 text-rose-300 text-[10px] font-bold">DISABLED</span>}</span>
                  <span className="text-zinc-500 text-[11px]">
                    {s.commands?.length ? `/${s.commands.join(", /")}` : "Buttons/panels"}{s.prefixes?.length ? ` · ${s.prefixes.join(", ")}` : ""}
                  </span>
                </span>
              </label>
            ))}
          </div>

                  </div>

        </div>
      </div>

      {/* Danger zone: wipe all staff/moderation records (physical server owner + owner password) */}
      <div className="card p-5 mt-4 !border-red-500/40">
        <h3 className="text-white font-extrabold mb-1 flex items-center gap-2"><Trash2 className="w-4 h-4 text-red-400" /> Danger zone - Wipe everything</h3>
        <p className="text-zinc-400 text-xs mb-3">Starts <b className="text-zinc-200">everything</b> from 0. Permanently deletes: all staff/moderation records (infractions, promotions, sessions, watchdog, LOA, punishment logs, appeals, reports, cases, notes), ALL CAD data (every character, all money + ledger, businesses, bounties, warrants/court/calls/bodycam - plus CAD structure &amp; settings: ranks, department heads, roster, dispatchers), tickets + ticket numbers, ALL applications (staff, Discord Staff, jobs, licenses), training records, marketplace listings, partnerships, suggestions, feedback, changelog, giveaways, stats, automation history, Web Developer grants and the audit log itself (this wipe is then logged as its first entry). Infraction/ticket numbers restart at #1 and everyone is logged out of the dashboard. Only core server/bot/web settings, automation rules, handbook content and member verification links are <b className="text-zinc-200">not</b> touched. Server owner + your owner password required. This cannot be undone - use Export data first if you need a backup.</p>
        <div className="flex flex-wrap items-center gap-2">
                    <button onClick={wipeAll} disabled={wiping} className="bg-red-600 hover:bg-red-500 text-white px-4 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.97] disabled:opacity-50">{wiping ? "Wiping..." : "Wipe everything"}</button>
        </div>
      </div>
      <TargetedDataWipe password={wipePassword} />

      <div className="sticky bottom-4 flex items-center justify-between gap-3 bg-[#18181b]/90 backdrop-blur border border-zinc-800 rounded-2xl px-4 py-3 shadow-2xl">
        <p className="text-zinc-500 text-xs">Changes apply in the bot within ~30 seconds of saving.</p>
        <button onClick={save} disabled={saving} className="bg-rose-600 hover:bg-rose-500 text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.97] disabled:opacity-50">{saving ? "Saving..." : "Save all bot settings"}</button>
      </div>
    </div>
    </OwnerGate>
  );
}
