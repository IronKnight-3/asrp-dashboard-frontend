"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction } from "@/lib/dialog";
import { Settings2, ArrowLeft, Crown, Trash2, Plus, Users, GraduationCap, Radio, Video, Megaphone, DollarSign, Clock, Flag, AlertTriangle, History, RefreshCw } from "lucide-react";
import OwnerGate from "@/components/OwnerGate";
import TargetedDataWipe from "@/components/TargetedDataWipe";
import { useOwnerLogin } from "@/lib/ownerLogin";

import Select from "@/components/Select";
const DIVS = ["le", "fd", "dot", "civ"];
const DIV_LABELS = { le: "Law Enforcement", fd: "Fire / EMS", dot: "DOT", civ: "Civilian" };
const LIC_LABELS = { drivers: "Driver's License", firearms: "Firearm License", business: "Business License", watercraft: "Watercraft License" };
const ROSTER_STATUSES = ["active", "leave", "suspended", "terminated"];
const STATUS_LABELS = { active: "Active", leave: "On Leave", suspended: "Suspended", terminated: "Terminated" };
const CAD_PERMS = [
  { key: "readReports", label: "Read reports", desc: "Can read all call reports on this board" },
  { key: "viewBodycam", label: "View bodycam", desc: "Can watch bodycam footage even below the level floor" },
  { key: "manageDeployments", label: "Manage deployments", desc: "Can send deployments (ping the team in Discord)" },
];

async function j(path, opts = {}) {
  const r = await apiFetch(path, opts);
  return r.json().catch(() => ({}));
}

function CourtRecordLog({ division }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const load = useCallback(async () => {
    setError("");
    try {
      const [criminal, civil] = await Promise.all([
        j(`/api/cad/cases?division=${division}&status=all`),
        j(`/api/cad/civil-cases?division=${division}`),
      ]);
      const failed = criminal.error || civil.error;
      if (failed) throw new Error(failed);
      const all = [...(criminal.cases || []), ...(civil.cases || [])].sort((a, b) => new Date(b.decidedAt || b.createdAt || 0) - new Date(a.decidedAt || a.createdAt || 0));
      setRows(all);
    } catch (e) { setError(e.message || "Could not load court records."); }
    finally { setLoading(false); }
  }, [division]);
  useEffect(() => { setLoading(true); load(); }, [load]);
  useAutoRefresh([], load);
  const visible = rows.filter((c) => `${c.caseNumber || ""} ${c.defendantName || ""} ${c.plaintiffName || ""} ${(c.charges || []).join(" ")}`.toLowerCase().includes(query.toLowerCase())).slice(0, 40);
  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-2"><History className="h-4 w-4 text-rose-300" /><h2 className="font-semibold text-white">Court records &amp; verdict log</h2></div>
        <button onClick={load} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-700 disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh</button>
      </div>
      <p className="mt-1 text-xs text-zinc-500">Court case outcomes and linked record history for this division. Private team notes are not shown here.</p>
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search case number, person, or charge" className="mt-3 w-full rounded-lg border border-zinc-700 bg-zinc-950/60 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-rose-500/50 focus:outline-none" />
      {error ? <p className="mt-3 rounded-lg border border-rose-500/20 bg-rose-500/[0.05] p-3 text-sm text-rose-200">{error}</p> : loading && !rows.length ? <p className="mt-3 text-sm text-zinc-500">Loading court records…</p> : !visible.length ? <p className="mt-3 text-sm text-zinc-500">No matching court records.</p> : (
        <div className="mt-3 space-y-2">
          {visible.map((c, i) => <details key={c._id || `${c.caseNumber}-${i}`} className="rounded-xl border border-zinc-800 bg-zinc-950/40 px-3 py-2.5">
            <summary className="cursor-pointer list-none text-sm text-zinc-200"><span className="font-bold text-white">{c.caseNumber || "Case"}</span> · {c.caseType === "civil" ? `${c.plaintiffName || "Plaintiff"} v. ${c.defendantName || "Defendant"}` : c.defendantName || "Unknown defendant"}<span className="float-right ml-2 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] uppercase text-zinc-400">{c.verdict?.outcome || c.status || "filed"}</span></summary>
            <div className="mt-2 space-y-1 border-t border-white/[0.06] pt-2 text-xs text-zinc-400">
              <p>{(c.charges || []).join(" · ") || c.claim || c.reason || "No charge details"}</p>
              <p>{c.judgeName ? `Judge: ${c.judgeName}` : "Judge: not listed"}{c.createdAt ? ` · Filed ${new Date(c.createdAt).toLocaleString()}` : ""}{c.decidedAt ? ` · Decided ${new Date(c.decidedAt).toLocaleString()}` : ""}</p>
              {c.verdict && <p className="text-zinc-300">{String(c.verdict.outcome || "Verdict").replaceAll("_", " ")}{c.verdict.sentenceMinutes ? ` · ${c.verdict.sentenceMinutes}m jail` : ""}{c.verdict.fineAmount ? ` · $${Number(c.verdict.fineAmount).toLocaleString()} fine` : ""}{c.verdict.licensePoints ? ` · ${c.verdict.licensePoints} license points` : ""}{c.verdict.note ? ` · ${c.verdict.note}` : ""}</p>}
              {!!c.events?.length && <ol className="mt-2 space-y-1 border-l border-zinc-700 pl-3">{c.events.slice(-20).map((event, eventIndex) => <li key={`${event.type || "event"}-${eventIndex}`}>{String(event.type || "case update").replaceAll("_", " ")} · {event.at ? new Date(event.at).toLocaleString() : "Date not recorded"}{event.outcome ? ` · ${String(event.outcome).replaceAll("_", " ")}` : ""}</li>)}</ol>}
            </div>
          </details>)}
        </div>
      )}
    </section>
  );
}

export default function CadAdminPanel({ embedded = false, requireDeptAdmin = false } = {}) {
  const { password, setPassword, logout } = useOwnerLogin();
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState(null); // { isMgmt, headOf[], heads[] }
  const [tab, setTab] = useState(null);
  const [ranks, setRanks] = useState([]);
  const [roster, setRoster] = useState([]);
  const [headInputs, setHeadInputs] = useState({});
  const [rankForm, setRankForm] = useState({ name: "", level: "", permissions: [] });
  const [depRoleInputs, setDepRoleInputs] = useState({ le: "", fd: "", dot: "" });
  const [rankEdits, setRankEdits] = useState({});
  const [rosterForm, setRosterForm] = useState({ discordId: "", rankId: "", status: "active", notes: "" });
  const [dispId, setDispId] = useState("");
  const [moneyForm, setMoneyForm] = useState({ discordId: "", robloxName: "", amount: "", reason: "" });
  const [charGroups, setCharGroups] = useState(null);
  const [charQuery, setCharQuery] = useState("");
  const [charDiv, setCharDiv] = useState("");
  const [charOpen, setCharOpen] = useState({});
  const [charMoney, setCharMoney] = useState({});
  const [bcLevelInput, setBcLevelInput] = useState("");
  const [bcChannelInput, setBcChannelInput] = useState("");
  const [busy, setBusy] = useState("");
  const [shiftForm, setShiftForm] = useState({ minShiftMinutes: "30", weeklyMinMinutes: "120" });
  useEffect(() => {
    if (state?.shiftSettings) setShiftForm({ minShiftMinutes: String(state.shiftSettings.minShiftMinutes ?? 30), weeklyMinMinutes: String(state.shiftSettings.weeklyMinMinutes ?? 120) });
  }, [state?.shiftSettings]);

  useEffect(() => {
    const v = state?.bodycamMinLevels?.[tab];
    setBcLevelInput(v == null ? "" : String(v));
  }, [state, tab]);
  useEffect(() => {
    if (state?.bodycamChannelId) setBcChannelInput(String(state.bodycamChannelId));
  }, [state?.bodycamChannelId]);
  useEffect(() => {
    if (state?.deploymentPingRoles) {
      setDepRoleInputs({
        le: (state.deploymentPingRoles.le || []).join(", "),
        fd: (state.deploymentPingRoles.fd || []).join(", "),
        dot: (state.deploymentPingRoles.dot || []).join(", "),
      });
    }
  }, [state?.deploymentPingRoles]);

  const manageable = useMemo(() => {
    if (!state) return [];
    if (state.isMgmt || state.isDeptAdmin) return DIVS;
    return DIVS.filter((d) => (state.headOf || []).includes(d));
  }, [state]);

  const loadState = useCallback(async () => {
    const d = await j("/api/cad/admin/state").catch(() => ({}));
    if (d && !d.error) setState(d);
    return d;
  }, []);

  useEffect(() => {
    (async () => {
      await loadState();
      setLoading(false);
    })();
  }, [loadState]);

  useEffect(() => {
    if (!tab && manageable.length) setTab(manageable[0]);
  }, [tab, manageable]);

  const loadTab = useCallback(async (div) => {
    if (!div) return;
    const [rd, od] = await Promise.all([
      j(`/api/cad/ranks?division=${div}`).catch(() => ({})),
      j(`/api/cad/roster?division=${div}`).catch(() => ({})),
    ]);
    if (Array.isArray(rd.ranks)) setRanks(rd.ranks);
    if (Array.isArray(od.entries)) setRoster(od.entries);
  }, []);

  useEffect(() => { loadTab(tab); }, [tab, loadTab]);
  // Ranks/roster lists refresh on their own (the settings state above
  // stays mount-only so half-typed admin form values survive).
  useAutoRefresh([], () => loadTab(tab));

  async function assignHead(div) {
    const id = String(headInputs[div] || "").trim();
    if (!/^\d{17,20}$/.test(id)) return notify("Enter a valid Discord user ID (right-click user in Discord → Copy User ID).");
    setBusy(`head-${div}`);
    try {
      const d = await j("/api/cad/admin/heads", { method: "POST", body: JSON.stringify({ division: div, discordId: id }) });
      if (d.error) return notify(d.error);
      notify(`${DIV_LABELS[div]} head set to ${d.head?.username || id}.`);
      setHeadInputs({ ...headInputs, [div]: "" });
      loadState();
    } catch (e) { notify(e.message || "Could not assign head."); }
    finally { setBusy(""); }
  }

  async function removeHead(div, current) {
    const ok = await confirmAction({
      title: "Remove department head?",
      message: `${current} will no longer be ${DIV_LABELS[div]} head in CAD. Management keeps full access regardless.`,
      confirmText: "Remove head",
      danger: true,
    });
    if (!ok) return;
    setBusy(`head-${div}`);
    try {
      const d = await j(`/api/cad/admin/heads/${div}`, { method: "DELETE" });
      if (d.error) return notify(d.error);
      notify(`${DIV_LABELS[div]} head removed.`);
      loadState();
    } catch (e) { notify(e.message || "Could not remove head."); }
    finally { setBusy(""); }
  }

  async function createRank() {
    if (!rankForm.name.trim()) return notify("Rank name is required.");
    setBusy("rank-add");
    try {
      const body = { division: tab, name: rankForm.name.trim(), permissions: rankForm.permissions };
      if (rankForm.level !== "") body.level = Number(rankForm.level);
      const d = await j("/api/cad/ranks", { method: "POST", body: JSON.stringify(body) });
      if (d.error) return notify(d.error);
      notify("Rank created.");
      setRankForm({ name: "", level: "", permissions: [] });
      loadTab(tab);
    } catch (e) { notify(e.message || "Could not create rank."); }
    finally { setBusy(""); }
  }

  async function addDispatcher() {
    const id = dispId.trim();
    if (!/^\d{17,20}$/.test(id)) return notify("Enter a valid Discord user ID.", "error");
    setBusy("disp-add");
    try {
      const d = await j("/api/cad/admin/dispatchers", { method: "POST", body: JSON.stringify({ division: tab, discordId: id }) });
      if (d.error) return notify(d.error, "error");
      setDispId("");
      notify(`${d.dispatcher?.username || id} is now a ${DIV_LABELS[tab]} dispatcher.`);
      loadState();
    } finally { setBusy(""); }
  }
  async function removeDispatcher(row) {
    const ok = await confirmAction({ title: "Remove dispatcher?", message: `${row.username || row.discordId} will lose ${DIV_LABELS[tab]} dispatch powers in CAD.`, confirmText: "Remove", danger: true });
    if (!ok) return;
    setBusy(`disp-${row._id}`);
    try {
      const d = await j(`/api/cad/admin/dispatchers/${row._id}`, { method: "DELETE" });
      if (d.error) return notify(d.error, "error");
      notify("Dispatcher removed.");
      loadState();
    } finally { setBusy(""); }
  }
  async function addMoney() {
    const amount = Math.round(Number(moneyForm.amount));
    if (!(amount >= 1 && amount <= 10000000)) return notify("Enter a whole-dollar amount between 1 and 10,000,000.", "error");
    const target = String(moneyForm.discordId || "").trim() || String(moneyForm.robloxName || "").trim();
    if (!target) return notify("Enter a Discord ID or a Roblox username.", "error");
    const ok = await confirmAction({
      title: "Add money?",
      message: `Add $${amount.toLocaleString()} to ${target}'s civilian balance? This creates money in the economy and is audit-logged.`,
      confirmText: "Add money",
    });
    if (!ok) return;
    setBusy("money-add");
    try {
      const d = await j("/api/cad/admin/money", { method: "POST", body: JSON.stringify({ discordId: String(moneyForm.discordId || "").trim(), robloxName: String(moneyForm.robloxName || "").trim(), amount, reason: String(moneyForm.reason || "").trim() }) });
      if (d.error) return notify(d.error, "error");
      notify(`Added $${amount.toLocaleString()} - new balance $${Number(d.balance || 0).toLocaleString()}.`);
      setMoneyForm({ discordId: "", robloxName: "", amount: "", reason: "" });
    } catch (e) { notify(e.message || "Could not add money.", "error"); }
    finally { setBusy(""); }
  }

  async function saveShiftSettings() {
    const minShiftMinutes = Math.round(Number(shiftForm.minShiftMinutes));
    const weeklyMinMinutes = Math.round(Number(shiftForm.weeklyMinMinutes));
    if (!Number.isInteger(minShiftMinutes) || minShiftMinutes < 0 || minShiftMinutes > 1440) return notify("Enter a minimum shift time between 0 and 1440 minutes.", "error");
    if (!Number.isInteger(weeklyMinMinutes) || weeklyMinMinutes < 0 || weeklyMinMinutes > 10080) return notify("Enter a weekly expectation between 0 and 10080 minutes.", "error");
    setBusy("shift-settings");
    try {
      const d = await j("/api/cad/admin/shift-settings", { method: "POST", body: JSON.stringify({ minShiftMinutes, weeklyMinMinutes }) });
      if (d.error) return notify(d.error, "error");
      notify("CAD shift expectations saved.");
      loadState();
    } finally { setBusy(""); }
  }
  async function forceEndShift(unit) {
    const mins = Math.floor(Number(unit.sinceMinutes) || 0);
    const ok = await confirmAction({
      title: "Force-end this CAD shift?",
      message: `${unit.callsign || unit.name} (${unit.username || unit.discordId}) has been on duty ${Math.floor(mins / 60)}h ${mins % 60}m. Force-ending takes them off duty now and records the shift under your name.`,
      confirmText: "Force end shift",
      danger: true,
    });
    if (!ok) return;
    setBusy(`shift-force-${unit.characterId}`);
    try {
      const d = await j("/api/cad/admin/force-end-shift", { method: "POST", body: JSON.stringify({ characterId: unit.characterId }) });
      if (d.error) return notify(d.error, "error");
      const spanMins = Math.floor((Number(d.span?.durationMs) || 0) / 60000);
      notify(`Shift ended (${Math.floor(spanMins / 60)}h ${spanMins % 60}m${d.span?.counted ? ", counted" : ", below the minimum - not counted"}).`);
      loadState();
    } finally { setBusy(""); }
  }

  async function revokeLicense(c, type, action) {
    const label = LIC_LABELS[type] || type;
    const ok = await confirmAction({
      title: action === "confiscate" ? `Confiscate ${c.name}'s ${label}?` : `Remove ${c.name}'s ${label}?`,
      message: action === "confiscate"
        ? `This confiscates the license on every CAD character ${c.name} has on this account. It shows as confiscated on record checks until staff re-issue it.`
        : `This permanently removes the license from every CAD character ${c.name} has on this account. They will need to apply again.`,
      confirmText: action === "confiscate" ? "Confiscate license" : "Remove license",
      danger: true,
    });
    if (!ok) return;
    setBusy(`lic-${c._id}-${type}-${action}`);
    try {
      const d = await j("/api/cad/licenses/revoke", { method: "POST", body: JSON.stringify({ characterId: c._id, type, action }) });
      if (d.error) return notify(d.error, "error");
      notify(action === "confiscate" ? `${label} confiscated from ${c.name}.` : `${label} removed from ${c.name}.`);
      loadCharacters();
    } finally { setBusy(""); }
  }

  const loadCharacters = useCallback(async () => {
    const qs = new URLSearchParams();
    if (charQuery.trim()) qs.set("q", charQuery.trim());
    if (charDiv) qs.set("division", charDiv);
    const d = await j(`/api/cad/admin/characters?${qs}`).catch(() => ({}));
    if (Array.isArray(d.groups)) setCharGroups(d.groups);
    else if (d.error) notify(d.error, "error");
  }, [charQuery, charDiv]);

  useEffect(() => { loadCharacters(); /* eslint-disable-next-line */ }, [charDiv]);

  async function adjustMoney(group, mode) {
    const key = group.discordId || group.displayName;
    const form = charMoney[key] || {};
    const amount = Math.round(Number(form.amount));
    if (!(amount >= 1 && amount <= 10000000)) return notify("Enter a whole-dollar amount between 1 and 10,000,000.", "error");
    const label = group.displayName || group.discordId;
    const ok = await confirmAction({
      title: mode === "remove" ? "Remove money?" : "Add money?",
      message: mode === "remove"
        ? `Remove $${amount.toLocaleString()} from ${label}'s civilian balance? This is audit-logged under your name.`
        : `Add $${amount.toLocaleString()} to ${label}'s civilian balance? This creates money in the economy and is audit-logged.`,
      confirmText: mode === "remove" ? "Remove money" : "Add money",
      danger: mode === "remove",
    });
    if (!ok) return;
    setBusy(`charmoney-${key}-${mode}`);
    try {
      const civChar = group.characters.find((c) => c.division === "civ") || group.characters[0];
      const d = await j("/api/cad/admin/money", { method: "POST", body: JSON.stringify({ discordId: group.discordId || "", robloxName: civChar?.robloxUsername || "", amount, reason: String(form.reason || "").trim(), mode }) });
      if (d.error) return notify(d.error, "error");
      notify(`${mode === "remove" ? "Removed" : "Added"} $${amount.toLocaleString()} - new balance $${Number(d.balance || 0).toLocaleString()}.`);
      setCharMoney({ ...charMoney, [key]: { amount: "", reason: "" } });
      loadCharacters();
    } catch (e) { notify(e.message || "Could not adjust money.", "error"); }
    finally { setBusy(""); }
  }

  async function saveBodycamAccess() {
    const raw = bcLevelInput.trim();
    const minLevel = raw === "" ? null : Number(raw);
    if (minLevel != null && (!Number.isInteger(minLevel) || minLevel < 0 || minLevel > 999)) return notify("Enter a rank level (0-999) or leave blank for heads/management only.", "error");
    setBusy("bc-save");
    try {
      const d = await j("/api/cad/admin/bodycam-access", { method: "PATCH", body: JSON.stringify({ division: tab, minLevel }) });
      if (d.error) return notify(d.error, "error");
      notify(minLevel == null ? "Bodycam restricted to heads & management." : `Bodycam visible to roster ranks level ${minLevel}+.`);
      loadState();
    } finally { setBusy(""); }
  }

  async function saveBodycamChannel() {
    const channelId = bcChannelInput.trim();
    if (!/^\d{17,20}$/.test(channelId)) return notify("Paste a valid Discord channel ID (right-click channel → Copy ID).", "error");
    setBusy("bc-chan");
    try {
      const d = await j("/api/cad/admin/bodycam-channel", { method: "POST", body: JSON.stringify({ channelId }) });
      if (d.error) return notify(d.error, "error");
      notify(`Bodycam storage channel saved${d.channelName ? ` (#${d.channelName})` : ""} - recordings will save there.`);
      loadState();
    } finally { setBusy(""); }
  }

  async function saveRank(rank) {
    const edit = rankEdits[rank._id] || {};
    const name = String(edit.name ?? rank.name).trim();
    if (!name) return notify("Rank name is required.");
    setBusy(`rank-${rank._id}`);
    try {
      const body = { name };
      const lvl = edit.level ?? rank.level;
      if (lvl !== "" && lvl != null) body.level = Number(lvl);
      body.permissions = edit.perms ?? (Array.isArray(rank.permissions) ? rank.permissions : ["readReports"]);
      const d = await j(`/api/cad/ranks/${rank._id}`, { method: "PATCH", body: JSON.stringify(body) });
      if (d.error) return notify(d.error);
      notify("Rank updated.");
      loadTab(tab);
    } catch (e) { notify(e.message || "Could not update rank."); }
    finally { setBusy(""); }
  }

  async function deleteRank(rank) {
    const ok = await confirmAction({
      title: "Delete rank?",
      message: `"${rank.name}" will be removed. Roster members holding it lose their rank (they stay on the roster).`,
      confirmText: "Delete rank",
      danger: true,
    });
    if (!ok) return;
    setBusy(`rank-${rank._id}`);
    try {
      const d = await j(`/api/cad/ranks/${rank._id}`, { method: "DELETE" });
      if (d.error) return notify(d.error);
      notify("Rank deleted.");
      loadTab(tab);
    } catch (e) { notify(e.message || "Could not delete rank."); }
    finally { setBusy(""); }
  }

  async function saveDepRoles(div) {
    const roleIds = String(depRoleInputs[div] || "").split(/[\s,]+/).map((s) => s.trim().replace(/<@&|>/g, "")).filter(Boolean);
    if (!roleIds.length || roleIds.some((r) => !/^\d{17,20}$/.test(r))) return notify("Enter one or more valid role IDs (comma-separated), or leave the division defaults by re-saving them.", "error");
    setBusy(`dep-${div}`);
    try {
      const d = await j("/api/cad/admin/deployment-roles", { method: "PATCH", body: JSON.stringify({ division: div, roleIds }) });
      if (d.error) return notify(d.error, "error");
      notify(`${DIV_LABELS[div]} deployment ping roles saved.`);
      loadState();
    } finally { setBusy(""); }
  }

  async function addRosterEntry() {
    const id = String(rosterForm.discordId || "").trim();
    if (!/^\d{17,20}$/.test(id)) return notify("Enter a valid Discord user ID (right-click user in Discord → Copy User ID).");
    setBusy("roster-add");
    try {
      const d = await j("/api/cad/roster", { method: "POST", body: JSON.stringify({ discordId: id, division: tab, rankId: rosterForm.rankId || null, status: rosterForm.status, notes: rosterForm.notes.trim() || null }) });
      if (d.error) return notify(d.error);
      notify("Added to roster.");
      setRosterForm({ discordId: "", rankId: "", status: "active", notes: "" });
      loadTab(tab);
    } catch (e) { notify(e.message || "Could not add to roster."); }
    finally { setBusy(""); }
  }

  async function patchEntry(entry, patch, msg) {
    setBusy(`entry-${entry._id}`);
    try {
      const d = await j(`/api/cad/roster/${entry._id}`, { method: "PATCH", body: JSON.stringify(patch) });
      if (d.error) return notify(d.error);
      if (msg) notify(msg);
      loadTab(tab);
    } catch (e) { notify(e.message || "Update failed."); }
    finally { setBusy(""); }
  }

  async function removeEntry(entry) {
    const ok = await confirmAction({
      title: "Remove from roster?",
      message: `${entry.username || entry.discordId} will be removed from the ${DIV_LABELS[entry.division]} roster. Their Discord CAD role and characters are not changed.`,
      confirmText: "Remove",
      danger: true,
    });
    if (!ok) return;
    setBusy(`entry-${entry._id}`);
    try {
      const d = await j(`/api/cad/roster/${entry._id}`, { method: "DELETE" });
      if (d.error) return notify(d.error);
      notify("Removed from roster.");
      loadTab(tab);
    } catch (e) { notify(e.message || "Could not remove."); }
    finally { setBusy(""); }
  }

  if (loading) {
    return <div className="min-h-[50vh] flex items-center justify-center text-zinc-400"><Settings2 className="w-6 h-6 animate-pulse mr-2" /> Loading CAD Admin...</div>;
  }

  const deptDenied = requireDeptAdmin && state && !state.isDeptAdmin;
  if (deptDenied || (!state?.isMgmt && !state?.isDeptAdmin && !(state?.headOf || []).length)) {
    return (
      <div className="max-w-3xl mx-auto px-3 sm:px-6 py-8">
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-sm text-amber-200">
          {deptDenied
            ? "Department Administration is for holders of the Department Administration role and the management team."
            : "CAD Admin is for management and appointed department heads only. If you should be a department head, ask a manager to assign you in the CAD admin panel."}
        </div>
        <Link href="/cad" className="inline-flex items-center gap-1.5 mt-4 text-sm text-rose-300 hover:text-rose-200"><ArrowLeft className="w-4 h-4" /> Back to CAD</Link>
      </div>
    );
  }

  const selCls = "rounded-lg bg-zinc-950 border border-zinc-800 px-2 py-1.5 text-sm text-zinc-100 disabled:opacity-50";
  const inpCls = "rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100";

  return (
    <div className={embedded ? "space-y-5" : "max-w-7xl mx-auto px-3 sm:px-6 py-5 space-y-5"}>
      {!embedded && (
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center"><Settings2 className="w-5 h-5 text-rose-400" /></span>
          <div>
            <h1 className="text-xl font-bold text-white leading-tight">CAD Admin</h1>
            <p className="text-xs text-zinc-400">Department heads, ranks &amp; rosters{state.isMgmt || state.isDeptAdmin ? " · you oversee all divisions" : ` · you manage: ${(state.headOf || []).map((d) => DIV_LABELS[d]).join(", ")}`}</p>
          </div>
        </div>
        <Link href="/cad" className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/70 px-3 py-2 text-sm text-zinc-200 hover:bg-zinc-800"><ArrowLeft className="w-4 h-4" /> Back to CAD</Link>
      </div>
      )}

      {(state.largeTransfers || []).length > 0 && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
          <h2 className="font-semibold text-amber-200 flex items-center gap-2"><DollarSign className="w-4 h-4 text-amber-400" /> Large transfers over ${Number(state.largeTransferThreshold || 50000).toLocaleString()} - review</h2>
          <p className="text-xs text-amber-200/70 mt-1">Recent civilian ledger entries at or over the threshold. Check for dupes or abuse.</p>
          <div className="mt-3 space-y-1.5 max-h-64 overflow-y-auto pr-1">
            {(state.largeTransfers || []).map((t, i) => (
              <div key={`${t.at}-${i}`} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-lg bg-zinc-950/60 border border-amber-500/20 px-3 py-1.5 text-[12px]">
                <span className={t.amount < 0 ? "text-rose-300 font-bold" : "text-emerald-300 font-bold"}>${Math.abs(t.amount).toLocaleString()}</span>
                <span className="text-zinc-200 font-medium">{t.robloxName || "Unknown"}</span>
                <span className="text-zinc-400 flex-1 min-w-[140px] truncate">{t.reason || t.kind || "-"}</span>
                <span className="text-zinc-500">{t.at ? new Date(t.at).toLocaleString() : ""}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CAD shifts: force-end, minimum shift time, weekly expectations (Department Administration only) */}
      {(state.isDeptAdmin || state.isMgmt || (state.headOf || []).length > 0) && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <h2 className="font-semibold text-white flex items-center gap-2"><Clock className="w-4 h-4 text-rose-400" /> CAD Shifts &amp; Expectations</h2>
          <p className="text-xs text-zinc-500 mt-1">Mirrors staff quota: duty spans shorter than the minimum shift time do not count toward the weekly expectation. CAD admins (management / Department Administration) can force-end a stuck shift below, and admins plus department heads can edit the expectations. Members under this week&apos;s expectation are flagged (staff quota exemptions and approved LOA are honored).</p>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <label className="text-xs text-zinc-400 font-medium">Minimum shift time (minutes)
              <input value={shiftForm.minShiftMinutes} onChange={(e) => setShiftForm({ ...shiftForm, minShiftMinutes: e.target.value.replace(/[^\d]/g, "").slice(0, 4) })} inputMode="numeric" className={`${inpCls} w-28 block mt-1`} />
            </label>
            <label className="text-xs text-zinc-400 font-medium">Weekly expectation (minutes)
              <input value={shiftForm.weeklyMinMinutes} onChange={(e) => setShiftForm({ ...shiftForm, weeklyMinMinutes: e.target.value.replace(/[^\d]/g, "").slice(0, 5) })} inputMode="numeric" className={`${inpCls} w-32 block mt-1`} />
            </label>
            <button disabled={busy === "shift-settings"} onClick={saveShiftSettings} className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50">{busy === "shift-settings" ? "Saving..." : "Save expectations"}</button>
          </div>

          <h3 className="text-sm font-semibold text-zinc-200 mt-5">On duty now ({(state.onDutyNow || []).length})</h3>
          {(state.onDutyNow || []).length === 0 ? (
            <p className="text-sm text-zinc-500 mt-1">Nobody is on duty in CAD right now.</p>
          ) : (
            <div className="mt-2 space-y-1.5">
              {(state.onDutyNow || []).map((u) => (
                <div key={u.characterId} className="flex flex-wrap items-center gap-2 rounded-lg bg-zinc-950/60 border border-zinc-800 px-3 py-1.5 text-sm">
                  <span className="text-zinc-100 font-medium">{u.callsign || u.name} <span className="text-zinc-500">({u.username || u.discordId})</span></span>
                  <span className="text-[11px] font-semibold rounded-full border border-zinc-700 bg-zinc-800/70 text-zinc-300 px-2 py-0.5">{DIV_LABELS[u.division] || u.division}</span>
                  <span className="text-zinc-400 text-xs">On duty {Math.floor((Number(u.sinceMinutes) || 0) / 60)}h {(Number(u.sinceMinutes) || 0) % 60}m</span>
                  {(state.isDeptAdmin || state.isMgmt) && <button disabled={busy === `shift-force-${u.characterId}`} onClick={() => forceEndShift(u)} className="ml-auto rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-1.5 text-xs font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-50">Force end shift</button>}
                </div>
              ))}
            </div>
          )}

          <h3 className="text-sm font-semibold text-zinc-200 mt-5 flex items-center gap-1.5"><Flag className="w-3.5 h-3.5 text-amber-400" /> This week&apos;s expectations ({(state.shiftExpectations || []).filter((x) => x.flagged).length} flagged)</h3>
          <div className="mt-2 space-y-1.5 max-h-96 overflow-y-auto pr-1">
            {(state.shiftExpectations || []).length === 0 ? (
              <p className="text-sm text-zinc-500">No department characters yet.</p>
            ) : (state.shiftExpectations || []).map((x) => {
              const target = Math.max(1, Number(x.targetMinutes) || 0);
              const pct = Math.min(100, Math.round(((Number(x.countedMinutes) || 0) / target) * 100));
              return (
                <div key={x.discordId} className={`rounded-lg border px-3 py-2 text-sm ${x.flagged ? "border-amber-500/40 bg-amber-500/10" : "border-zinc-800 bg-zinc-950/60"}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-zinc-100 font-medium">{x.username || x.discordId}</span>
                    <span className="text-zinc-500 text-xs">{(x.divisions || []).map((d) => DIV_LABELS[d] || d).join(" · ")}</span>
                    {x.exempt && <span className="text-[10px] font-bold uppercase rounded border border-zinc-600 bg-zinc-800 text-zinc-300 px-1.5 py-0.5">Quota exempt</span>}
                    {x.onLoa && <span className="text-[10px] font-bold uppercase rounded border border-sky-500/40 bg-sky-500/10 text-sky-300 px-1.5 py-0.5">On LOA</span>}
                    {x.flagged && <span className="text-[10px] font-bold uppercase rounded border border-amber-500/50 bg-amber-500/20 text-amber-300 px-1.5 py-0.5">Below expectation</span>}
                    <span className="ml-auto text-xs text-zinc-300">{Math.floor((Number(x.countedMinutes) || 0) / 60)}h {(Number(x.countedMinutes) || 0) % 60}m / {Math.floor(target / 60)}h {target % 60}m</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                    <div className={`h-full rounded-full ${x.flagged ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${pct}%` }} />
                  </div>
                  <p className="text-[11px] text-zinc-500 mt-1">{x.totalShifts} shift{x.totalShifts === 1 ? "" : "s"} this week{x.shortShifts > 0 ? ` · ${x.shortShifts} below the minimum (not counted)` : ""}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Department heads (management assigns) */}
      {state.isMgmt && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
          <h2 className="font-semibold text-white flex items-center gap-2"><Crown className="w-4 h-4 text-rose-400" /> Department Heads</h2>
          <p className="text-xs text-zinc-500 mt-1">One head per department. Heads manage their ranks &amp; roster and dispatch their board. Assigning a new head replaces the previous one.</p>
          <div className="mt-3 space-y-2">
            {(state.heads || []).map((h) => (
              <div key={h.division} className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/50 px-3 py-2">
                <span className="text-sm font-medium text-white w-40">{DIV_LABELS[h.division]}</span>
                <span className="text-sm text-zinc-300 flex-1 min-w-[140px]">
                  {h.discordId ? <>{h.username || h.discordId} <span className="text-zinc-500 text-xs">({h.discordId})</span></> : <span className="text-zinc-500">Vacant</span>}
                </span>
                <input value={headInputs[h.division] || ""} onChange={(e) => setHeadInputs({ ...headInputs, [h.division]: e.target.value.replace(/[^\d]/g, "").slice(0, 20) })} placeholder="Discord user ID" className={`${inpCls} w-44`} />
                <button disabled={busy === `head-${h.division}`} onClick={() => assignHead(h.division)} className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50">{h.discordId ? "Replace" : "Assign"}</button>
                {h.discordId && (
                  <button disabled={busy === `head-${h.division}`} onClick={() => removeHead(h.division, h.username || h.discordId)} className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300 hover:bg-red-500/20 disabled:opacity-50">Remove</button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Division tabs */}
      <div className="flex flex-wrap gap-2">
        {manageable.map((d) => (
          <button key={d} onClick={() => setTab(d)} className={`rounded-lg px-3 py-2 text-sm font-medium border ${tab === d ? "bg-rose-600 border-rose-500 text-white" : "bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800"}`}>
            {DIV_LABELS[d]}
          </button>
        ))}
      </div>

      {tab && (
        <>
          <CourtRecordLog division={tab} />
          {/* Ranks */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
            <h2 className="font-semibold text-white flex items-center gap-2"><GraduationCap className="w-4 h-4 text-rose-400" /> {DIV_LABELS[tab]} Ranks</h2>
            <p className="text-xs text-zinc-400 mt-1">Tick each rank&apos;s permissions - roster members holding the rank get them in CAD. Department head &amp; management always have every permission. Ranks saved before permissions existed default to Read reports only until you re-save them.</p>
            <div className="mt-3 space-y-2">
              {ranks.length === 0 && <p className="text-sm text-zinc-400">No ranks yet - add the first one below (lowest level first).</p>}
              {ranks.map((r) => {
                const edit = rankEdits[r._id] || {};
                const rowPerms = edit.perms ?? (Array.isArray(r.permissions) ? r.permissions : ["readReports"]);
                const togglePerm = (key, on) => {
                  const next = on ? [...new Set([...rowPerms, key])] : rowPerms.filter((p) => p !== key);
                  setRankEdits({ ...rankEdits, [r._id]: { ...edit, perms: next } });
                };
                return (
                  <div key={r._id} className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/50 px-3 py-2">
                    <span className="text-[11px] font-semibold rounded-full border border-zinc-700 bg-zinc-800/70 text-zinc-300 px-2 py-0.5 w-16 text-center shrink-0">LVL {r.level}</span>
                    <input value={edit.name ?? r.name} onChange={(e) => setRankEdits({ ...rankEdits, [r._id]: { ...edit, name: e.target.value } })} className={`${inpCls} flex-1 min-w-[140px]`} />
                    <input value={edit.level ?? r.level} onChange={(e) => setRankEdits({ ...rankEdits, [r._id]: { ...edit, level: e.target.value.replace(/[^\d]/g, "").slice(0, 3) } })} inputMode="numeric" className={`${inpCls} w-20`} title="Level (order)" />
                    <div className="w-full flex flex-wrap gap-x-4 gap-y-1 pl-1">
                      {CAD_PERMS.map((p) => (
                        <label key={p.key} className="inline-flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer" title={p.desc}>
                          <input type="checkbox" checked={rowPerms.includes(p.key)} onChange={(e) => togglePerm(p.key, e.target.checked)} className="accent-rose-500 w-3.5 h-3.5" />
                          {p.label}
                        </label>
                      ))}
                    </div>
                    <button disabled={busy === `rank-${r._id}`} onClick={() => saveRank(r)} className="rounded-lg border border-zinc-700 bg-zinc-800/70 px-3 py-2 text-sm text-zinc-200 hover:bg-zinc-800 disabled:opacity-50">Save</button>
                    <button disabled={busy === `rank-${r._id}`} onClick={() => deleteRank(r)} className="rounded-lg border border-red-500/40 bg-red-500/10 p-2 text-red-300 hover:bg-red-500/20 disabled:opacity-50" title="Delete rank"><Trash2 className="w-4 h-4" /></button>
                  </div>
                );
              })}
            </div>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); createRank(); }}>
              <input value={rankForm.name} onChange={(e) => setRankForm({ ...rankForm, name: e.target.value })} placeholder="New rank name (e.g. Sergeant)" className={`${inpCls} flex-1 min-w-[160px]`} />
              <input value={rankForm.level} onChange={(e) => setRankForm({ ...rankForm, level: e.target.value.replace(/[^\d]/g, "").slice(0, 3) })} inputMode="numeric" placeholder="Level (optional)" className={`${inpCls} w-36`} />
              <button disabled={busy === "rank-add"} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50"><Plus className="w-4 h-4" /> Add rank</button>
              <div className="w-full flex flex-wrap gap-x-4 gap-y-1 items-center">
                <span className="text-xs text-zinc-500 font-semibold">Permissions for new rank:</span>
                {CAD_PERMS.map((p) => (
                  <label key={p.key} className="inline-flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer" title={p.desc}>
                    <input type="checkbox" checked={rankForm.permissions.includes(p.key)} onChange={(e) => setRankForm({ ...rankForm, permissions: e.target.checked ? [...rankForm.permissions, p.key] : rankForm.permissions.filter((x) => x !== p.key) })} className="accent-rose-500 w-3.5 h-3.5" />
                    {p.label}
                  </label>
                ))}
              </div>
            </form>
          </div>

          {/* Human dispatchers */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
            <h2 className="font-semibold text-white flex items-center gap-2"><Radio className="w-4 h-4 text-rose-400" /> {DIV_LABELS[tab]} Dispatchers</h2>
            <p className="text-xs text-zinc-400 mt-1">Human dispatchers get full dispatch powers on this board (create &amp; assign calls, see every unit, run the radio panel) without being the department head. Assign more than one so dispatch is covered around the clock.</p>
            <div className="mt-3 space-y-2">
              {(state.dispatchers?.[tab] || []).length === 0 && <p className="text-sm text-zinc-400">No human dispatchers yet - AI dispatch only.</p>}
              {(state.dispatchers?.[tab] || []).map((r) => (
                <div key={r._id} className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/50 px-3 py-2">
                  <span className="text-sm text-white flex-1 truncate">{r.username || "Unknown user"} <span className="text-zinc-500 text-xs font-mono">({r.discordId})</span></span>
                  <span className="text-[11px] font-semibold rounded-full border border-rose-500/40 bg-rose-500/10 text-rose-300 px-2 py-0.5 shrink-0">DISPATCHER</span>
                  <button disabled={busy === `disp-${r._id}`} onClick={() => removeDispatcher(r)} className="rounded-lg border border-red-500/40 bg-red-500/10 p-2 text-red-300 hover:bg-red-500/20 disabled:opacity-50" title="Remove dispatcher"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
            </div>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); addDispatcher(); }}>
              <input value={dispId} onChange={(e) => setDispId(e.target.value.replace(/[^\d]/g, "").slice(0, 20))} inputMode="numeric" placeholder="Discord user ID" className={`${inpCls} w-44`} />
              <button disabled={busy === "disp-add"} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50"><Plus className="w-4 h-4" /> Add dispatcher</button>
            </form>
          </div>

          {/* Bodycam access */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
            <h2 className="font-semibold text-white flex items-center gap-2"><Video className="w-4 h-4 text-rose-400" /> {DIV_LABELS[tab]} Bodycam access</h2>
            <p className="text-xs text-zinc-400 mt-1">Minimum roster rank <b>level</b> that can watch this division&apos;s bodycam footage in CAD. Leave blank = department head &amp; management only. Recording is open to any logged-in unit of the division.</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-sm text-zinc-300">Min. rank level:</span>
              <input value={bcLevelInput} onChange={(e) => setBcLevelInput(e.target.value.replace(/[^\d]/g, "").slice(0, 3))} inputMode="numeric" placeholder="Heads only" className={`${inpCls} w-28`} />
              <button disabled={busy === "bc-save"} onClick={saveBodycamAccess} className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50">Save bodycam access</button>
              <span className="text-xs text-zinc-500">Current: {state.bodycamMinLevels?.[tab] == null ? "heads & management only" : `level ${state.bodycamMinLevels[tab]}+`}</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-800 pt-3">
              <span className="text-sm text-zinc-300">Footage storage channel:</span>
              {state.isMgmt ? (
                <>
                  <input value={bcChannelInput} onChange={(e) => setBcChannelInput(e.target.value.replace(/[^\d]/g, "").slice(0, 20))} inputMode="numeric" placeholder="Discord channel ID" className={`${inpCls} w-44`} />
                  <button disabled={busy === "bc-chan"} onClick={saveBodycamChannel} className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50">Save channel</button>
                </>
              ) : null}
              <span className={`text-xs ${state.bodycamConfigured ? "text-emerald-400" : "text-amber-400"}`}>
                {state.bodycamConfigured
                  ? `Configured${state.bodycamChannelId ? ` - channel ${state.bodycamChannelId}` : ""} (recordings save here; make sure the bot can post files in it)`
                  : "Not configured - management: create a private footage channel, paste its ID here and save (or set CAD_BODYCAM_CHANNEL_ID on the API). Recordings stay disabled until then."}
              </span>
            </div>
          </div>

          {/* Deployment ping roles (management) */}
          {state.isMgmt && (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
              <h2 className="font-semibold text-white flex items-center gap-2"><Megaphone className="w-4 h-4 text-rose-400" /> Deployment ping roles</h2>
              <p className="text-xs text-zinc-400 mt-1">Deployments post to the Discord channel <span className="font-mono text-zinc-300">{state.deploymentChannelId}</span> and ping these roles. Defaults are each team&apos;s CAD access roles - change them if the team that should be pinged differs (comma-separated role IDs, right-click a role in Discord → Copy Role ID).</p>
              <div className="mt-3 space-y-2">
                {["le", "fd", "dot"].map((d) => (
                  <div key={d} className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/50 px-3 py-2">
                    <span className="text-sm font-medium text-white w-40">{DIV_LABELS[d]}</span>
                    <input value={depRoleInputs[d] || ""} onChange={(e) => setDepRoleInputs({ ...depRoleInputs, [d]: e.target.value })} placeholder="Role ID(s), comma-separated" className={`${inpCls} flex-1 min-w-[220px] font-mono`} />
                    <button disabled={busy === `dep-${d}`} onClick={() => saveDepRoles(d)} className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50">Save</button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Roster */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
            <h2 className="font-semibold text-white flex items-center gap-2"><Users className="w-4 h-4 text-rose-400" /> {DIV_LABELS[tab]} Roster</h2>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); addRosterEntry(); }}>
              <input value={rosterForm.discordId} onChange={(e) => setRosterForm({ ...rosterForm, discordId: e.target.value.replace(/[^\d]/g, "").slice(0, 20) })} placeholder="Discord user ID" className={`${inpCls} w-44`} />
              <Select value={rosterForm.rankId} onChange={(v) => setRosterForm({ ...rosterForm, rankId: v })} className={selCls}>
                <option value="">No rank</option>
                {ranks.map((r) => <option key={r._id} value={r._id}>{r.name}</option>)}
              </Select>
              <Select value={rosterForm.status} onChange={(v) => setRosterForm({ ...rosterForm, status: v })} className={selCls}>
                {ROSTER_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
              </Select>
              <input value={rosterForm.notes} onChange={(e) => setRosterForm({ ...rosterForm, notes: e.target.value })} placeholder="Notes (optional)" className={`${inpCls} flex-1 min-w-[140px]`} />
              <button disabled={busy === "roster-add"} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50"><Plus className="w-4 h-4" /> Add to roster</button>
            </form>
            <p className="text-[11px] text-zinc-500 mt-1.5">If the person has a CAD character on this division it links automatically. Changing division moves them (rank clears - set the new rank after).</p>

            <div className="mt-3 space-y-2">
              {roster.length === 0 && <p className="text-sm text-zinc-400">Nobody on this roster yet.</p>}
              {roster.map((en) => (
                <div key={en._id} className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/50 px-3 py-2">
                  <div className="min-w-[150px]">
                    <div className="text-sm text-white font-medium">{en.username || en.discordId}</div>
                    <div className="text-[11px] text-zinc-500">{en.characterName ? `${en.characterCallsign || ""} · ${en.characterName}` : "No CAD character yet"}{en.notes ? ` · ${en.notes}` : ""}</div>
                  </div>
                  <Select value={en.rankId || ""} disabled={busy === `entry-${en._id}`} onChange={(v) => patchEntry(en, { rankId: v || null }, "Rank updated.")} className={selCls}>
                    <option value="">No rank</option>
                    {ranks.map((r) => <option key={r._id} value={r._id}>{r.name}</option>)}
                  </Select>
                  <Select value={en.status || "active"} disabled={busy === `entry-${en._id}`} onChange={(v) => patchEntry(en, { status: v }, "Status updated.")} className={selCls}>
                    {ROSTER_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                  </Select>
                  <Select value={en.division} disabled={busy === `entry-${en._id}`} onChange={(v) => patchEntry(en, { division: v }, `Moved to ${DIV_LABELS[v]}.`)} className={selCls} title="Assign to a different division">
                    {DIVS.map((d) => <option key={d} value={d}>{DIV_LABELS[d]}</option>)}
                  </Select>
                  <button disabled={busy === `entry-${en._id}`} onClick={() => removeEntry(en)} className="ml-auto rounded-lg border border-red-500/40 bg-red-500/10 p-2 text-red-300 hover:bg-red-500/20 disabled:opacity-50" title="Remove from roster"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
            </div>
          </div>

          {/* All characters (grouped by person) */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
            <h2 className="font-semibold text-white flex items-center gap-2"><Users className="w-4 h-4 text-rose-400" /> All characters</h2>
            <p className="text-xs text-zinc-400 mt-1">Every CAD character ever created, grouped by person - a department character and their linked civilian mirror count as one person - the linked civilian mirror isn&rsquo;t listed separately, so nobody shows up twice. Expand a person for their full character info (licenses, mirror links, created date) and add or remove money on their civilian balance.</p>
            <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); loadCharacters(); }}>
              <input value={charQuery} onChange={(e) => setCharQuery(e.target.value)} placeholder="Search name, callsign, Roblox username or Discord ID..." className={`${inpCls} flex-1 min-w-[220px]`} />
              <Select value={charDiv} onChange={(v) => setCharDiv(v)} className={selCls}>
                <option value="">All divisions</option>
                {DIVS.map((d) => <option key={d} value={d}>{DIV_LABELS[d]}</option>)}
              </Select>
              <button className="rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500">Search</button>
            </form>
            <div className="mt-3 space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {charGroups === null && <p className="text-sm text-zinc-400">Loading characters...</p>}
              {charGroups && charGroups.length === 0 && <p className="text-sm text-zinc-400">No characters found.</p>}
              {(charGroups || []).map((g) => {
                const key = g.discordId || g.displayName;
                const open = !!charOpen[key];
                const mf = charMoney[key] || {};
                const licBadge = (ok, conf) => <span className={ok ? "text-emerald-300 font-bold" : conf ? "text-amber-300 font-bold" : "text-red-300 font-bold"}>{ok ? "Valid" : conf ? "Confiscated" : "None"}</span>;
                return (
                  <div key={key} className="rounded-xl border border-zinc-800 bg-zinc-950/50 px-3 py-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm text-white font-medium">{g.displayName}</span>
                      {g.discordId && <span className="text-[11px] text-zinc-500 font-mono">{g.discordId}</span>}
                      <span className="text-[11px] font-semibold rounded-full border border-zinc-700 bg-zinc-800/70 text-zinc-300 px-2 py-0.5">{g.characters.length} character{g.characters.length === 1 ? "" : "s"}</span>
                      <span className="text-[11px] font-semibold rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 px-2 py-0.5">Balance ${Number(g.balance || 0).toLocaleString()}</span>
                      {Number(g.unpaidTotal || 0) > 0 && <span className="text-[11px] font-semibold rounded-full border border-red-500/40 bg-red-500/10 text-red-300 px-2 py-0.5">Unpaid fines ${Number(g.unpaidTotal).toLocaleString()}</span>}
                      <button onClick={() => setCharOpen({ ...charOpen, [key]: !open })} className="ml-auto rounded-lg border border-zinc-700 bg-zinc-800/70 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800">{open ? "Hide info" : "View character info"}</button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {g.characters.map((c) => (
                        <span key={c._id} className="text-[11px] rounded-full border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-zinc-300">{DIV_LABELS[c.division] || c.division} · {c.callsign}{c.isMirror ? " · civilian mirror" : ""}</span>
                      ))}
                    </div>
                    {open && (
                      <div className="mt-3 space-y-2">
                        {g.characters.map((c) => (
                          <div key={c._id} className="rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-xs text-zinc-400 space-y-1">
                            <p className="text-sm text-white font-medium">{c.name} <span className="text-zinc-500">· {c.callsign} · {DIV_LABELS[c.division] || c.division}{c.isMirror ? " · linked civilian mirror" : ""}</span></p>
                            <p>Roblox: <span className="text-zinc-200">{c.robloxUsername || "-"}</span>{c.discordName ? <> · Discord: <span className="text-zinc-200">{c.discordName}</span></> : null}{c.job ? <> · Job: <span className="text-zinc-200">{c.job}</span></> : null}</p>
                            <p>Licenses - Driver: {licBadge(c.licenses?.drivers, (c.confiscatedLicenses || []).some((x) => x.type === "drivers"))} · Firearms: {licBadge(c.licenses?.firearms, (c.confiscatedLicenses || []).some((x) => x.type === "firearms"))} · Business: {licBadge(c.licenses?.business, (c.confiscatedLicenses || []).some((x) => x.type === "business"))} · Watercraft: {licBadge(c.licenses?.watercraft, (c.confiscatedLicenses || []).some((x) => x.type === "watercraft"))}</p>
                            {(c.confiscatedLicenses || []).map((x) => (
                              <p key={x.type} className="text-amber-300/90">{LIC_LABELS[x.type] || x.type} confiscated{x.at ? ` on ${new Date(x.at).toLocaleDateString()}` : ""}{x.by ? ` by ${x.by}` : ""}{x.reason ? ` - ${x.reason}` : ""}</p>
                            ))}
                            {["drivers", "firearms", "business", "watercraft"].filter((t) => c.licenses?.[t]).map((t) => (
                              <div key={t} className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                <span className="text-zinc-500">{LIC_LABELS[t]}:</span>
                                <button disabled={busy === `lic-${c._id}-${t}-confiscate`} onClick={() => revokeLicense(c, t, "confiscate")} className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-300 hover:bg-amber-500/20 disabled:opacity-50">Confiscate</button>
                                <button disabled={busy === `lic-${c._id}-${t}-remove`} onClick={() => revokeLicense(c, t, "remove")} className="rounded-md border border-red-500/40 bg-red-500/10 px-2 py-1 text-[11px] font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-50">Remove</button>
                              </div>
                            ))}
                            <p>Created: {c.createdAt ? new Date(c.createdAt).toLocaleString() : "-"}{c.isMirror && c.linkedCharacterId ? ` · Linked to department character ${c.linkedCharacterId}` : ""}</p>
                          </div>
                        ))}
                        {(g.discordId || g.characters.some((c) => c.robloxUsername)) && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <input value={mf.amount || ""} onChange={(e) => setCharMoney({ ...charMoney, [key]: { ...mf, amount: e.target.value.replace(/[^\d]/g, "").slice(0, 8) } })} inputMode="numeric" placeholder="Amount ($)" className={`${inpCls} w-32`} />
                            <input value={mf.reason || ""} onChange={(e) => setCharMoney({ ...charMoney, [key]: { ...mf, reason: e.target.value } })} placeholder="Reason (optional)" className={`${inpCls} flex-1 min-w-[150px]`} />
                            <button disabled={busy === `charmoney-${key}-add`} onClick={() => adjustMoney(g, "add")} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"><Plus className="w-4 h-4" /> Add money</button>
                            <button disabled={busy === `charmoney-${key}-remove`} onClick={() => adjustMoney(g, "remove")} className="inline-flex items-center gap-1 rounded-lg border border-red-500/50 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-50">Remove money</button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Add money (management / Dept Admin / Civilian head) */}
          {(state.isMgmt || state.isDeptAdmin || (state.headOf || []).includes("civ")) && (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
              <h2 className="font-semibold text-white flex items-center gap-2"><DollarSign className="w-4 h-4 text-rose-400" /> Add money</h2>
              <p className="text-xs text-zinc-400 mt-1">Credit a civilian&apos;s CAD balance instantly. It lands in their Licenses/bank ledger as income, they get a DM, and the credit is audit-logged under your name. Use a Discord ID or their Roblox username (any CAD character or verified Roblox account works).</p>
              <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); addMoney(); }}>
                <input value={moneyForm.discordId} onChange={(e) => setMoneyForm({ ...moneyForm, discordId: e.target.value.replace(/[^\d]/g, "").slice(0, 20) })} inputMode="numeric" placeholder="Discord user ID" className={`${inpCls} w-44`} />
                <input value={moneyForm.robloxName} onChange={(e) => setMoneyForm({ ...moneyForm, robloxName: e.target.value })} placeholder="Roblox username (instead)" className={`${inpCls} w-48`} />
                <input value={moneyForm.amount} onChange={(e) => setMoneyForm({ ...moneyForm, amount: e.target.value.replace(/[^\d]/g, "").slice(0, 8) })} inputMode="numeric" placeholder="Amount ($)" className={`${inpCls} w-36`} />
                <input value={moneyForm.reason} onChange={(e) => setMoneyForm({ ...moneyForm, reason: e.target.value })} placeholder="Reason (optional)" className={`${inpCls} flex-1 min-w-[160px]`} />
                <button disabled={busy === "money-add"} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50"><DollarSign className="w-4 h-4" /> Add money</button>
              </form>
            </div>
          )}
        </>
      )}
    {!requireDeptAdmin && <OwnerGate title="Verify owner password for data wipes" description="CAD data deletion requires the server owner password or your assigned Web Developer rank password." password={password} setPassword={setPassword} logout={logout}>
      <TargetedDataWipe password={password} />
    </OwnerGate>}
    </div>
  );
}
