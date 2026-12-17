"use client";
import { useCallback, useEffect, useState } from "react";
import { Globe, Lock, History, ShieldAlert, RefreshCw, UserPlus, Trash2, Users } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction } from "@/lib/dialog";
import { WEB_MODULES } from "@/lib/webControl";
import DeveloperRanksSection from "@/components/DeveloperRanks";
import WebBlacklistSection from "@/components/WebBlacklistSection";
import Select from "@/components/Select";
import { ROLE_LABELS } from "@/lib/roles";

// Administration → Web Control (server owner only). Lock the entire
// website (only the guild owner can access it) or lock individual
// modules for everyone else. Enforced server-side by the API gate;
// every change lands in the detailed audit history below (and the
// global audit log as webcontrol.update).
const CARD = "border border-white/10 bg-white/[0.02] rounded-xl p-4";

function Toggle({ on, onClick, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${on ? "bg-rose-600" : "bg-white/10 border border-white/15 hover:bg-white/15"}`}
    >
      <span className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${on ? "left-6" : "left-1"}`} />
    </button>
  );
}

// Who is on the website right now: the API records a heartbeat per user
// from the proxy, so this shows everyone online (last 3 minutes) with
// their role, plus recently seen users.
function PresenceSection() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);

  const load = useCallback(async () => {
    try {
      const r = await apiFetch("/api/webcontrol/presence");
      const d = await r.json().catch(() => ({}));
      if (d.error) throw new Error(d.error);
      setData(d);
      setErr(null);
    } catch (e) { setErr(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);
  // Live-ish refresh: updates instantly if someone triggers a realtime event,
  // plus every 20s in the background.
  useAutoRefresh([], load);

  const ago = (iso) => {
    if (!iso) return "never";
    const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
    if (s < 60) return "just now";
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    return `${Math.floor(s / 86400)} d ago`;
  };

  const Row = ({ u, online }) => (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-white/[0.07] bg-white/[0.015] px-3.5 py-2.5">
      <span className={`w-2 h-2 rounded-full shrink-0 ${online ? "bg-emerald-400" : "bg-zinc-600"}`} />
      <span className="text-sm text-zinc-100 font-bold">{u.globalName || u.username || "Unknown user"}{u.globalName && u.username && u.globalName !== u.username ? <span className="text-zinc-500 font-semibold"> ({u.username})</span> : null}</span>
      <span className="font-mono text-xs text-zinc-500">{u.discordId}</span>
      {u.role && <span className="text-[10px] font-extrabold tracking-widest uppercase px-2 py-0.5 rounded-full border bg-white/5 text-zinc-300 border-white/10">{ROLE_LABELS[u.role] || u.role}</span>}
      <span className="ml-auto text-zinc-500 text-xs">{online ? (u.section ? `on ${u.section}` : "on the website now") : `${u.section ? `was on ${u.section} · ` : ""}last seen ${ago(u.lastSeen)}`}</span>
    </div>
  );

  return (
    <div className={CARD}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-white font-bold text-sm flex items-center gap-2"><Users className="w-4 h-4 text-rose-400" /> Who's on the website</h3>
          <p className="text-zinc-500 text-xs mt-1">Everyone logged in and active in the last {data?.onlineWindowMinutes || 3} minutes, plus recently seen users. Updates automatically.</p>
        </div>
        <button onClick={load} title="Refresh now" className="text-zinc-400 hover:text-white transition p-1.5 rounded-lg hover:bg-white/5 cursor-pointer"><RefreshCw className="w-4 h-4" /></button>
      </div>
      {err ? (
        <p className="text-rose-300 text-sm mt-3">{err}</p>
      ) : !data ? (
        <p className="text-zinc-500 text-sm mt-3 italic">Loading…</p>
      ) : (
        <div className="mt-3 space-y-1.5">
          {data.online.length === 0 ? (
            <p className="text-zinc-500 text-sm italic">Nobody else is on the website right now.</p>
          ) : data.online.map((u) => <Row key={u.discordId} u={u} online />)}
          {data.recent.length > 0 && (
            <>
              <p className="text-zinc-500 text-[10px] font-extrabold tracking-widest uppercase pt-2">Recently seen</p>
              {data.recent.slice(0, 10).map((u) => <Row key={u.discordId} u={u} online={false} />)}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// Website logs: a plain-language "who did what" feed of recent dashboard
// actions, optionally mirrored to a Discord webhook as Components V2.
function WebLogSection() {
  const [data, setData] = useState(null);
  const [source, setSource] = useState("all");
  const [url, setUrl] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const load = useCallback(async () => {
    try {
      const r = await apiFetch("/api/webcontrol/weblog?limit=30");
      const d = await r.json().catch(() => ({}));
      if (d.error) throw new Error(d.error);
      setData(d);
      setUrl(d.webhook?.url || "");
      setEnabled(!!d.webhook?.enabled);
      setErr(null);
    } catch (e) { setErr(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useAutoRefresh(["audit"], load, 30000);

  const save = async () => {
    setBusy(true);
    try {
      const r = await apiFetch("/api/webcontrol/weblog/webhook", { method: "PUT", body: { webhookUrl: url, enabled } });
      const d = await r.json().catch(() => ({}));
      if (d.error) throw new Error(d.error);
      notify(enabled ? "Webhook saved - use Test to confirm it delivers." : "Webhook saved but disabled.", "success");
      load();
    } catch (e) { notify(e.message, "error"); }
    finally { setBusy(false); }
  };
  const test = async () => {
    setBusy(true);
    try {
      const r = await apiFetch("/api/webcontrol/weblog/webhook/test", { method: "POST", body: {} });
      const d = await r.json().catch(() => ({}));
      if (d.error) throw new Error(d.error);
      notify("Test sent - check the webhook's channel in Discord.", "success");
      load();
    } catch (e) { notify(e.message, "error"); }
    finally { setBusy(false); }
  };

  return (
    <div className={CARD}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-white font-bold text-sm flex items-center gap-2"><History className="w-4 h-4 text-rose-400" /> Website logs</h3>
          <p className="text-zinc-500 text-xs mt-1">Every action in one place: dashboard changes, CAD activity, bot server logs and ER:LC moderation records. Optionally mirror every entry to a Discord webhook (posted as Components V2).</p>
        </div>
        <button onClick={load} title="Refresh" className="text-zinc-400 hover:text-white transition p-1.5 rounded-lg hover:bg-white/5 cursor-pointer"><RefreshCw className="w-4 h-4" /></button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input
          value={url}
          onChange={(ev) => setUrl(ev.target.value)}
          placeholder="https://discord.com/api/webhooks/... (optional)"
          spellCheck={false}
          className="flex-1 min-w-64 rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500/60"
        />
        <label className="flex items-center gap-2 text-xs text-zinc-300 font-bold cursor-pointer">
          <input type="checkbox" checked={enabled} onChange={(ev) => setEnabled(ev.target.checked)} className="accent-rose-500" /> Send to webhook
        </label>
        <button onClick={save} disabled={busy} className="text-xs font-bold px-3 py-2 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30 disabled:opacity-50 cursor-pointer">{busy ? "Saving…" : "Save"}</button>
        <button onClick={test} disabled={busy || !url} title="Send a test entry through the saved webhook" className="text-xs font-bold px-3 py-2 rounded-lg bg-white/5 text-zinc-300 border border-white/10 hover:bg-white/10 disabled:opacity-50 cursor-pointer">Test</button>
      </div>
      {data?.webhook?.lastError ? (
        <p className="text-rose-300 text-xs mt-2">Last delivery failed: {data.webhook.lastError}</p>
      ) : enabled && url ? (
        <p className="text-emerald-300/80 text-xs mt-2">Active{data?.webhook?.lastSentAt ? ` - last delivered ${new Date(data.webhook.lastSentAt).toLocaleString()}` : " - nothing delivered yet, press Test"}.</p>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {[["all", "All"], ["dashboard", "Dashboard"], ["cad", "CAD"], ["bot", "Bot"], ["erlc", "ER:LC"]].map(([k, l]) => (
          <button key={k} onClick={() => setSource(k)} className={`text-[11px] font-bold px-2.5 py-1 rounded-full border transition-colors cursor-pointer ${source === k ? "bg-rose-500/20 text-rose-200 border-rose-500/40" : "bg-white/5 text-zinc-400 border-white/10 hover:bg-white/10"}`}>{l}</button>
        ))}
      </div>

      {err ? (
        <p className="text-rose-300 text-sm mt-3">{err}</p>
      ) : !data ? (
        <p className="text-zinc-500 text-sm mt-3 italic">Loading…</p>
      ) : data.entries.length === 0 ? (
        <p className="text-zinc-500 text-sm mt-3 italic">No website activity recorded yet.</p>
      ) : (
        <div className="mt-3 space-y-1.5">
          {data.entries.filter((e) => source === "all" || e.source === source).map((e) => (
            <div key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-white/[0.07] bg-white/[0.015] px-3.5 py-2.5">
              <span className="text-sm text-zinc-100"><span className="font-bold">{e.actorName ? `@${e.actorName}` : "Someone"}</span> {e.text}</span>
              <span className="text-[10px] font-extrabold tracking-widest uppercase px-2 py-0.5 rounded-full border bg-white/5 text-zinc-400 border-white/10">{e.source || e.targetType}</span>
              <span className="ml-auto text-zinc-500 text-xs shrink-0">{e.timestamp ? new Date(e.timestamp).toLocaleString() : ""}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Add another developer (physical server owner only - rendered only for
// them): grants full website access like the owner (Web Control locks,
// Bot Control, every page). Add/remove require the owner password; the
// API verifies it server-side.
function DevelopersSection({ ranksVersion = 0, password = '', setPassword = () => {} }) {
  const [list, setList] = useState([]);
  const [ranks, setRanks] = useState([]);
  const [discordId, setDiscordId] = useState("");
  const [rankId, setRankId] = useState("");
  const [githubUsername, setGithubUsername] = useState("");
  const [busy, setBusy] = useState(false);
  const inputCls = "rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-sm text-white focus:outline-none focus:border-rose-500/60";

  const load = useCallback(async () => {
    try {
      const [r1, r2] = await Promise.all([apiFetch("/api/webcontrol/developers"), apiFetch("/api/webcontrol/developer-ranks")]);
      const d1 = await r1.json().catch(() => ({}));
      const d2 = await r2.json().catch(() => ({}));
      if (Array.isArray(d1.developers)) setList(d1.developers);
      if (Array.isArray(d2.ranks)) setRanks(d2.ranks);
    } catch {}
  }, []);
  useEffect(() => { load(); }, [load, ranksVersion]);

  const add = async () => {
    const id = discordId.trim();
    if (!/^\d{17,20}$/.test(id)) return notify("Enter a valid Discord user ID (17-20 digits).", "error");
    if (!password) return notify("Enter the owner password to authorize.", "error");
    setBusy(true);
    try {
      const r = await apiFetch("/api/webcontrol/developers", { method: "POST", body: JSON.stringify({ discordId: id, password, rankId: rankId || null, githubUsername: githubUsername.trim() || undefined }) });
      const d = await r.json().catch(() => ({}));
      if (d.error) throw new Error(d.error);
      const rankName = ranks.find((x) => x.id === rankId)?.name;
      notify(rankId
        ? `Developer added with the "${rankName}" rank - their access is limited to that rank's permissions.`
        : `Developer added - ${id} now has full website access.`, "success");
      setDiscordId(""); setRankId(""); setPassword(""); setGithubUsername("");
      load();
    } catch (e) { notify(e.message, "error"); }
    finally { setBusy(false); }
  };

  const setRank = async (dev, newRankId) => {
    if (!password) return notify("Enter the owner password first - it's required to change a developer's rank.", "error");
    setBusy(true);
    try {
      const r = await apiFetch(`/api/webcontrol/developers/${dev.discordId}`, { method: "PATCH", body: JSON.stringify({ password, rankId: newRankId || null }) });
      const d = await r.json().catch(() => ({}));
      if (d.error) throw new Error(d.error);
      notify(newRankId ? "Rank updated." : "Developer is now full access (no rank).", "success");
      load();
    } catch (e) { notify(e.message, "error"); }
    finally { setBusy(false); }
  };

  const remove = async (id) => {
    if (!password) return notify("Enter the owner password first - it's required to remove a developer.", "error");
    if (!(await confirmAction({ title: "Remove this developer?", message: `They will immediately lose website access. Their Discord ID: ${id}`, confirmText: "Remove", danger: true }))) return;
    setBusy(true);
    try {
      const r = await apiFetch(`/api/webcontrol/developers/${id}`, { method: "DELETE", body: JSON.stringify({ password }) });
      const d = await r.json().catch(() => ({}));
      if (d.error) throw new Error(d.error);
      notify("Developer removed.", "success");
      setPassword("");
      load();
    } catch (e) { notify(e.message, "error"); }
    finally { setBusy(false); }
  };

  return (
    <div className={CARD}>
      <h3 className="text-white font-bold text-sm flex items-center gap-2"><UserPlus className="w-4 h-4 text-rose-400" /> Add another developer</h3>
      <p className="text-zinc-500 text-xs mt-1">Pick a developer rank to limit what they can see and change (create ranks above), or leave it empty for full access like you. Only you - the Discord server owner - can add, re-rank or remove developers, and the owner password is required either way. Developers get no Discord role - the bot simply recognizes them, and their rank decides which bot permissions they have (no rank means every permission except owner-only commands).</p>
      <div className="grid sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] gap-2 mt-4">
        <input value={discordId} onChange={(e) => setDiscordId(e.target.value.replace(/[^\d]/g, "").slice(0, 20))} placeholder="Discord user ID" inputMode="numeric" className={`${inputCls} font-mono`} />
        <input value={githubUsername} onChange={(e) => setGithubUsername(e.target.value.replace(/[^A-Za-z0-9-]/g, "").slice(0, 39))} placeholder="GitHub username (optional)" className={inputCls} />
        <Select value={rankId} onChange={(v) => setRankId(v)} className={inputCls}>
          <option value="">Full access (no rank)</option>
          {ranks.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </Select>
        <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete="current-password" placeholder="Owner password (top bar)" className={inputCls} onKeyDown={(e) => { if (e.key === "Enter") add(); }} />
        <button onClick={add} disabled={busy} className="inline-flex items-center justify-center gap-1.5 bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold rounded-lg px-4 py-2 cursor-pointer disabled:opacity-50"><UserPlus className="w-4 h-4" /> Add developer</button>
      </div>
      <div className="mt-4 space-y-1.5">
        {list.length === 0 ? (
          <p className="text-zinc-500 text-sm italic">No developers granted yet - only you have full access.</p>
        ) : list.map((d) => (
          <div key={d.discordId} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-white/[0.07] bg-white/[0.015] px-3.5 py-2.5">
            <span className="text-sm text-zinc-100 font-bold">{d.username || "Unknown user"}{d.globalName && d.globalName !== d.username ? <span className="text-zinc-500 font-semibold"> ({d.globalName})</span> : null}</span>
            <span className="font-mono text-xs text-zinc-500">{d.discordId}</span>
            <span className={`text-[10px] font-extrabold tracking-widest uppercase px-2 py-0.5 rounded-full border ${d.rankId ? "bg-white/5 text-zinc-300 border-white/10" : "bg-rose-500/15 text-rose-300 border-rose-500/30"}`}>{d.rankName || "Full access"}</span>
            {d.rankId && <span className="text-zinc-500 text-xs">{d.permissions?.includes("*") ? "everything" : `${d.permissions?.length || 0} permission(s)`}</span>}
            {d.createdAt && <span className="text-zinc-500 text-xs">added {new Date(d.createdAt).toLocaleString()}</span>}
            <span className="ml-auto flex items-center gap-1.5">
              <Select value={d.rankId || ""} onChange={(v) => setRank(d, v)} className="!w-auto text-xs py-1.5">
                <option value="">Full access</option>
                {ranks.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </Select>
              <button onClick={() => remove(d.discordId)} disabled={busy} className="inline-flex items-center gap-1 text-xs font-bold text-rose-300 hover:text-white bg-rose-500/10 hover:bg-rose-600/30 border border-rose-500/30 rounded-lg px-2.5 py-1.5 cursor-pointer disabled:opacity-50"><Trash2 className="w-3.5 h-3.5" /> Remove</button>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function WebControlAdminTab({ isServerOwner = false }) {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  // One owner password for every owner-gated action on this page (ranks,
  // developers, blacklist decisions). Kept here so the fields in the cards
  // below can't disagree about which password is entered.
  const [ownerPassword, setOwnerPassword] = useState("");
  // Bumped whenever ranks change, so the developer dropdown below reloads
  // its rank list without a page refresh.
  const [ranksVersion, setRanksVersion] = useState(0);

  const load = useCallback(() => {
    apiFetch("/api/admin/webcontrol")
      .then((r) => r.json())
      .then((d) => { if (!d.error) setState(d); })
      .catch((e) => notify(e.message, "error"));
  }, []);

  useEffect(() => { load(); }, [load]);

  const patch = useCallback(async (body, okMsg) => {
    setBusy(true);
    try {
      const r = await apiFetch("/api/admin/webcontrol", { method: "PATCH", body: JSON.stringify(body) });
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      // Never claim success the server didn't actually apply - verify the
      // returned state matches what was asked for before toasting.
      if (body.siteLocked !== undefined && d.siteLocked !== body.siteLocked) {
        throw new Error(`The website is still ${d.siteLocked ? "locked" : "unlocked"} - the change didn't take effect. Please try again.`);
      }
      if (Array.isArray(body.lockedModules)) {
        const got = d.lockedModules || [];
        if (got.length !== body.lockedModules.length || body.lockedModules.some((k) => !got.includes(k))) {
          throw new Error("Module locks didn't update as expected. Please try again.");
        }
      }
      setState(d);
      if (okMsg) notify(okMsg);
      return d;
    } catch (e) {
      notify(e.message, "error");
      load();
      return null;
    } finally {
      setBusy(false);
    }
  }, [load]);

  const toggleSite = async () => {
    if (!state || busy) return;
    if (!state.siteLocked) {
      const ok = await confirmAction({
        title: "Lock the entire website?",
        message: "Nobody except you (the server owner) will be able to access the website until you unlock it from here. You will stay signed in and unaffected.",
        confirmText: "Lock website",
      });
      if (!ok) return;
      patch({ siteLocked: true }, "Website locked - only you can access it now.");
    } else {
      patch({ siteLocked: false }, "Website unlocked.");
    }
  };

  const toggleModule = (key, label) => {
    if (!state || busy) return;
    const locked = state.lockedModules.includes(key);
    const next = locked ? state.lockedModules.filter((k) => k !== key) : [...state.lockedModules, key];
    patch({ lockedModules: next }, locked ? `${label} unlocked.` : `${label} locked.`);
  };

  if (!state) {
    return <div className={`${CARD} text-center py-10`}><RefreshCw className="w-6 h-6 text-rose-400 animate-spin mx-auto" /><p className="text-zinc-500 text-sm mt-3">Loading Web Control...</p></div>;
  }

  const history = [...(state.history || [])].reverse();
  const last = history[0] || null;

  return (
    <div className="space-y-5">
      {/* Status + site lock */}
      <div className={`${CARD} ${state.siteLocked ? "!border-red-500/40 bg-red-500/[0.04]" : ""}`}>
        <div className="flex flex-wrap items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-rose-600/15 border border-rose-500/25 flex items-center justify-center shrink-0">
            {state.siteLocked ? <Lock className="w-6 h-6 text-rose-400" /> : <Globe className="w-6 h-6 text-rose-400" />}
          </div>
          <div className="flex-1 min-w-[220px]">
            <h3 className="text-white font-bold text-base flex items-center gap-2 flex-wrap">
              Website access
              <span className={`text-[10px] font-extrabold tracking-widest uppercase px-2 py-0.5 rounded-full border ${state.siteLocked ? "bg-red-500/15 text-red-300 border-red-500/30" : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"}`}>
                {state.siteLocked ? "Locked - owner only" : "Open"}
              </span>
            </h3>
            <p className="text-zinc-400 text-sm mt-1">
              {state.siteLocked
                ? "The website is locked. Nobody except you (the server owner) can access any page or API right now."
                : "Lock the entire website so nobody except you (the server owner) can access it - every page and API returns a lock screen for everyone else."}
            </p>
            {last && <p className="text-zinc-500 text-xs mt-2">Last change: {last.detail} - by {last.byName || last.by} · {new Date(last.at).toLocaleString()}</p>}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-bold text-zinc-300">{state.siteLocked ? "LOCKED" : "UNLOCKED"}</span>
            <Toggle on={state.siteLocked} onClick={toggleSite} disabled={busy} label="Lock entire website" />
          </div>
        </div>
        <p className="text-zinc-500 text-xs mt-3 flex items-center gap-1.5"><ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0" /> You always bypass every lock. Changes apply within seconds site-wide. If you are ever locked out anyway, enter the emergency owner password on the lock screen to unlock the site.</p>
      </div>

      {/* Module locks */}
      <div className={CARD}>
        <h3 className="text-white font-bold text-sm flex items-center gap-2"><Lock className="w-4 h-4 text-rose-400" /> Module locks {state.lockedModules.length > 0 && <span className="text-[10px] font-extrabold tracking-widest uppercase px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">{state.lockedModules.length} locked</span>}</h3>
        <p className="text-zinc-500 text-xs -mt-0.5 mt-1">Locked modules are hidden from the sidebar and return a lock screen for everyone except you.</p>
        <div className="mt-4 space-y-1.5">
          {WEB_MODULES.map((m) => {
            const on = state.lockedModules.includes(m.key);
            return (
              <div key={m.key} className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 transition-colors ${on ? "border-rose-500/30 bg-rose-500/[0.05]" : "border-white/[0.07] bg-white/[0.015]"}`}>
                <div className="flex-1 min-w-0">
                  <p className="text-white text-sm font-bold truncate">{m.label} {on && <span className="text-[10px] font-extrabold tracking-widest uppercase text-rose-300 ml-1">Locked</span>}</p>
                  <p className="text-zinc-500 text-xs truncate">{m.desc}</p>
                </div>
                <Toggle on={on} onClick={() => toggleModule(m.key, m.label)} disabled={busy || state.siteLocked} label={`Lock ${m.label}`} />
              </div>
            );
          })}
        </div>
        {state.siteLocked && <p className="text-zinc-500 text-xs mt-3">Module locks are paused while the whole website is locked - unlock the site to change them.</p>}
      </div>

      {/* One owner password for every owner-gated action below */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-rose-500/25 bg-rose-500/[0.04] px-4 py-3">
        <div className="flex-1 min-w-[220px]">
          <p className="text-white text-sm font-bold flex items-center gap-2"><ShieldAlert className="w-4 h-4 text-rose-400" /> Owner password</p>
          <p className="text-zinc-500 text-xs mt-0.5">Required for rank and developer changes - enter it once and the cards below use it.</p>
        </div>
        <input type="password" value={ownerPassword} onChange={(e) => setOwnerPassword(e.target.value)} autoComplete="current-password" placeholder="Owner password" className="w-64 rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500/60" />
      </div>

      <DeveloperRanksSection onChanged={() => setRanksVersion((v) => v + 1)} password={ownerPassword} setPassword={setOwnerPassword} />
      {isServerOwner && <PresenceSection />}
      {isServerOwner && <WebLogSection />}
      <WebBlacklistSection />
      {isServerOwner && <DevelopersSection ranksVersion={ranksVersion} password={ownerPassword} setPassword={setOwnerPassword} />}
    </div>
  );
}
