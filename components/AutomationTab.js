"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Zap, Plus, Trash2, Power, Pencil, X, MessageSquare, Mail, UserPlus, UserMinus, ChevronDown, Check } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction } from "@/lib/dialog";

const INPUT = "w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500/50";
const LABEL = "block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5";
const BTN_PRIMARY = "inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-500 transition disabled:opacity-50";
const BTN_GHOST = "inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-zinc-300 hover:bg-white/10 transition";
const fmt = (d) => (d ? new Date(d).toLocaleString() : "never");

const TRIGGERS = [
  { value: "ticket.created", label: "New ticket created", group: "Tickets", params: [{ key: "typeKey", label: "Ticket type key (blank = all tickets)", type: "text", def: "" }], vars: ["mentionable", "ticketNumber", "ticketType", "channelMention", "channelId", "openerId", "openerUsername", "createdAt"] },
  { value: "ticket.unclaimed", label: "Ticket left unclaimed", group: "Tickets", params: [{ key: "minutes", label: "Unclaimed for at least (minutes)", type: "number", def: 10 }], vars: ["mentionable", "ticketNumber", "ticketType", "channelMention", "waitingMinutes", "openerUsername", "openerId"] },
  { value: "ticket.claimed", label: "Ticket claimed by staff", group: "Tickets", params: [], vars: ["mentionable", "ticketNumber", "ticketType", "channelMention", "openerUsername", "claimedAt"] },
  { value: "ticket.closed", label: "Ticket closed", group: "Tickets", params: [], vars: ["mentionable", "ticketNumber", "ticketType", "channelMention", "openerUsername", "closedAt", "closeReason"] },
  { value: "appeal.submitted", label: "New appeal submitted", group: "Appeals & applications", params: [], vars: ["mentionable", "appealType", "caseNumber", "robloxUsername", "createdAt"] },
  { value: "appeal.decided", label: "Appeal decided", group: "Appeals & applications", params: [], vars: ["mentionable", "appealType", "caseNumber", "appealStatus", "reviewNote", "reviewedAt"] },
  { value: "application.submitted", label: "Staff application submitted", group: "Appeals & applications", params: [], vars: ["mentionable", "applicationType", "submittedAt"] },
  { value: "application.decided", label: "Staff application decided", group: "Appeals & applications", params: [], vars: ["mentionable", "applicationType", "decision", "reviewReason", "reviewedAt"] },
  { value: "report.created", label: "New player report submitted", group: "Reports & moderation", params: [], vars: ["mentionable", "player", "robloxId", "reporterId", "reason", "evidence"] },
  { value: "report.decided", label: "Player report decided", group: "Reports & moderation", params: [], vars: ["mentionable", "player", "robloxId", "status", "reason", "reviewedAt"] },
  { value: "infraction.issued", label: "Staff infraction issued", group: "Reports & moderation", params: [], vars: ["mentionable", "caseNumber", "infractionType", "reason", "issuedById", "timestamp"] },
  { value: "modcase.created", label: "Member punishment recorded (warn/timeout/kick/ban)", group: "Reports & moderation", params: [], vars: ["mentionable", "caseId", "action", "reason", "moderatorId", "timestamp"] },
  { value: "promotion.recorded", label: "Promotion recorded", group: "Reports & moderation", params: [], vars: ["mentionable", "oldRankName", "newRankName", "promotedById", "reason", "timestamp"] },
  { value: "watchdog.alert", label: "New watchdog alert", group: "Reports & moderation", params: [], vars: ["targetUsername", "targetRobloxId", "alertType", "reason"] },
  { value: "member.verified", label: "Member verified (Roblox linked)", group: "Members, shifts & LOA", params: [], vars: ["mentionable", "robloxId", "verifiedAt", "actorId"] },
  { value: "session.started", label: "Shift session started", group: "Members, shifts & LOA", params: [], vars: ["mentionable", "startedAt", "actorId"] },
  { value: "shift.ended", label: "Shift ended", group: "Members, shifts & LOA", params: [], vars: ["mentionable", "startedAt", "endedAt", "hours", "durationMs", "source"] },
  { value: "loa.ending", label: "LOA ending soon", group: "Members, shifts & LOA", params: [{ key: "hours", label: "Ends within (hours)", type: "number", def: 24 }], vars: ["mentionable", "endsAt", "days", "reason", "actorId"] },
  { value: "loa.overdue", label: "LOA overdue (ended but still on LOA)", group: "Members, shifts & LOA", params: [], vars: ["mentionable", "endsAt", "overdueDays", "days", "reason"] },
  { value: "training.announced", label: "Training announced", group: "Trainings", params: [], vars: ["mentionable", "trainingId", "startAt", "capacity", "traineeCount"] },
  { value: "training.completed", label: "Training completed", group: "Trainings", params: [], vars: ["mentionable", "trainingId", "completedAt", "traineeCount", "passedCount", "failedCount"] },
  { value: "training.result", label: "Training result submitted", group: "Trainings", params: [], vars: ["mentionable", "trainingId", "result", "trainerNotes", "resultSubmittedAt"] },
  { value: "court.caseFiled", label: "Court case filed", group: "Court", params: [], vars: ["mentionable", "caseNumber", "defendantName", "division", "charges", "hearingAt", "judgeName", "lawyerName"] },
  { value: "court.hearingSoon", label: "Court hearing coming up", group: "Court", params: [{ key: "hours", label: "Hearing within (hours)", type: "number", def: 24 }], vars: ["mentionable", "caseNumber", "defendantName", "hearingAt", "judgeName", "lawyerName", "charges"] },
  { value: "court.verdict", label: "Court verdict recorded", group: "Court", params: [], vars: ["mentionable", "caseNumber", "defendantName", "outcome", "sentenceMinutes", "fineAmount", "licensePoints"] },
  { value: "erlc.playersAbove", label: "ER:LC player count reaches", group: "ER:LC & giveaways", params: [{ key: "count", label: "Player count at least", type: "number", def: 30 }], vars: ["players", "maxPlayers", "threshold"] },
  { value: "erlc.teamJoined", label: "Someone joined an ER:LC team", group: "ER:LC & giveaways", params: [{ key: "team", label: "Team name (empty = any team)", type: "text", def: "" }], vars: ["robloxUsername", "robloxId", "team", "players", "maxPlayers"] },
  { value: "giveaway.endingSoon", label: "Giveaway ending soon", group: "ER:LC & giveaways", params: [{ key: "hours", label: "Ending within (hours)", type: "number", def: 1 }], vars: ["mentionable", "prize", "entries", "endsAt"] },
  { value: "marketplace.pending", label: "Marketplace ad waiting for review", group: "Marketplace & changelog", params: [], vars: ["mentionable", "robloxId", "gamepassId", "prize", "queuedAt"] },
  { value: "changelog.published", label: "Changelog entry published", group: "Marketplace & changelog", params: [], vars: ["mentionable", "title", "tag", "publishedAt"] },
];
const TRIGGER_MAP = Object.fromEntries(TRIGGERS.map((t) => [t.value, t]));
const NO_ACTOR_TRIGGERS = ["watchdog.alert", "erlc.playersAbove", "erlc.teamJoined"];

const emptyAction = (type = "message.channel") => {
  if (type === "message.dm") return { type, target: "actor", userId: "", content: "" };
  if (type === "role.add" || type === "role.remove") return { type, roleId: "" };
  return { type: "message.channel", channelId: "", content: "" };
};
const defaultParams = (triggerType) => {
  const out = {};
  for (const p of TRIGGER_MAP[triggerType]?.params || []) out[p.key] = p.def;
  return out;
};
const emptyForm = () => ({ name: "", enabled: true, triggerType: "ticket.created", triggerParams: defaultParams("ticket.created"), cooldownMinutes: 0, actions: [emptyAction()] });

// Website-styled dropdown (replaces native <select>s in the builder):
// dark panel, rose highlight for the current choice, optional group
// headings, outside-click / Escape to close.
function SelectMenu({ value, onChange, options, placeholder = "Select...", className = "" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);
  const selected = (options || []).find((o) => String(o.value) === String(value));
  let lastGroup = null;
  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white transition hover:border-white/20 focus:border-rose-500/50 focus:outline-none"
      >
        <span className={`truncate ${selected ? "" : "text-zinc-500"}`}>{selected ? selected.label : placeholder}</span>
        <ChevronDown size={16} className={`shrink-0 text-zinc-500 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div role="listbox" className="absolute left-0 right-0 top-full z-50 mt-2 max-h-80 min-w-full overflow-y-auto rounded-xl border border-white/10 bg-zinc-950 p-1.5 shadow-2xl shadow-black/70">
          {(options || []).map((o) => {
            const isSel = String(o.value) === String(value);
            const groupHead = o.group && o.group !== lastGroup ? o.group : null;
            lastGroup = o.group || lastGroup;
            return (
              <div key={String(o.value)}>
                {groupHead && <div className="px-2.5 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-zinc-500 first:pt-1">{groupHead}</div>}
                <button
                  type="button"
                  role="option"
                  aria-selected={isSel}
                  onClick={() => { onChange(o.value); setOpen(false); }}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition ${isSel ? "bg-rose-600/15 font-semibold text-rose-200" : "text-zinc-300 hover:bg-white/5 hover:text-white"}`}
                >
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  {isSel && <Check size={15} className="shrink-0 text-rose-400" />}
                </button>
              </div>
            );
          })}
          {(options || []).length === 0 && <div className="px-2.5 py-2 text-sm text-zinc-500">Nothing available</div>}
        </div>
      )}
    </div>
  );
}

function actionSummary(a, channels) {
  if (a.type === "message.channel") {
    const c = (channels || []).find((x) => String(x.id) === String(a.channelId));
    return `Message ${c ? `#${c.name}` : a.channelId || "(no channel)"}`;
  }
  if (a.type === "message.dm") return a.target === "explicit" ? `DM user ${a.userId || "(unset)"}` : "DM the member";
  if (a.type === "role.add") return `Add role ${a.roleId || "(unset)"}`;
  if (a.type === "role.remove") return `Remove role ${a.roleId || "(unset)"}`;
  return a.type;
}
function triggerSummary(rule) {
  const t = TRIGGER_MAP[rule.triggerType];
  const p = rule.triggerParams || {};
  let extra = "";
  if (rule.triggerType === "ticket.unclaimed") extra = ` · after ${p.minutes ?? 10} min`;
  if (rule.triggerType === "loa.ending") extra = ` · within ${p.hours ?? 24}h`;
  if (rule.triggerType === "erlc.playersAbove") extra = ` · ${p.count ?? 30}+ players`;
  if (rule.triggerType === "ticket.created" && p.typeKey) extra = ` · type ${p.typeKey}`;
  if (rule.triggerType === "giveaway.endingSoon") extra = ` · within ${p.hours ?? 1}h`;
  return `${t ? t.label : rule.triggerType}${extra}`;
}

export default function AutomationTab() {
  const [rules, setRules] = useState([]);
  const [channels, setChannels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch("/api/admin/automations");
      const d = await res.json().catch(() => ({}));
      if (d.error) throw new Error(d.error);
      setRules(Array.isArray(d.rules) ? d.rules : []);
      setError("");
    } catch (e) {
      setError(e.message || "Failed to load automations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(["audit"], load, 60000);
  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch("/api/admin/discord/channels");
        const d = await res.json().catch(() => ({}));
        const list = Array.isArray(d.channels) ? d.channels.filter((c) => c.type === 0 || c.type === undefined) : [];
        setChannels(list);
      } catch { setChannels([]); }
    })();
  }, []);

  const openNew = () => { setEditingId(null); setForm(emptyForm()); };
  const openEdit = (rule) => {
    setEditingId(rule._id);
    const actions = (rule.actions || []).map((a) => ({ ...emptyAction(a.type), ...a, userId: a.userId || "", content: a.content || "", channelId: a.channelId || "", roleId: a.roleId || "" }));
    setForm({
      name: rule.name || "",
      enabled: rule.enabled !== false,
      triggerType: rule.triggerType,
      triggerParams: { ...defaultParams(rule.triggerType), ...(rule.triggerParams || {}) },
      cooldownMinutes: rule.cooldownMinutes || 0,
      actions: actions.length ? actions : [emptyAction()],
    });
  };
  const closeForm = () => { setForm(null); setEditingId(null); };

  const setTrigger = (v) => setForm((f) => ({ ...f, triggerType: v, triggerParams: defaultParams(v) }));
  const setParam = (key, val) => setForm((f) => ({ ...f, triggerParams: { ...f.triggerParams, [key]: val } }));
  const patchAction = (i, patch) => setForm((f) => ({ ...f, actions: f.actions.map((a, j) => (j === i ? { ...a, ...patch } : a)) }));
  const setActionType = (i, type) => setForm((f) => ({ ...f, actions: f.actions.map((a, j) => (j === i ? emptyAction(type) : a)) }));
  const removeAction = (i) => setForm((f) => ({ ...f, actions: f.actions.filter((_, j) => j !== i) }));
  const addAction = (type) => setForm((f) => ({ ...f, actions: [...f.actions, emptyAction(type)] }));

  const insertVar = (name) => {
    const token = `{{${name}}}`;
    setForm((f) => {
      const idx = f.actions.findIndex((a) => a.type === "message.channel" || a.type === "message.dm");
      if (idx === -1) return f;
      return { ...f, actions: f.actions.map((a, j) => (j === idx ? { ...a, content: `${a.content || ""}${token}` } : a)) };
    });
  };

  const validate = () => {
    if (!form.name.trim()) return "Give the rule a name.";
    if (!form.actions.length) return "Add at least one action.";
    for (const a of form.actions) {
      if (a.type === "message.channel" && (!a.channelId || !a.content?.trim())) return "Every channel message needs a channel and content.";
      if (a.type === "message.dm" && (!a.content?.trim() || (a.target === "explicit" && !a.userId?.trim()))) return "Every DM needs content (and a user when targeting a specific user).";
      if ((a.type === "role.add" || a.type === "role.remove") && !a.roleId?.trim()) return "Every role action needs a role ID.";
    }
    return "";
  };

  const save = async () => {
    const problem = validate();
    if (problem) { notify(problem, "error"); return; }
    setSaving(true);
    try {
      const body = { ...form, cooldownMinutes: Number(form.cooldownMinutes) || 0 };
      if (editingId) await apiFetch(`/api/admin/automations/${editingId}`, { method: "PUT", body: JSON.stringify(body) });
      else await apiFetch("/api/admin/automations", { method: "POST", body: JSON.stringify(body) });
      notify(editingId ? "Automation updated." : "Automation created - the bot will pick it up within a minute.", "success");
      closeForm();
      await load();
    } catch (e) {
      notify(e.message || "Save failed.", "error");
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (rule) => {
    try {
      await apiFetch(`/api/admin/automations/${rule._id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: rule.name, enabled: !rule.enabled, triggerType: rule.triggerType,
          triggerParams: rule.triggerParams || {}, cooldownMinutes: rule.cooldownMinutes || 0, actions: rule.actions || [],
        }),
      });
      await load();
    } catch (e) { notify(e.message || "Toggle failed.", "error"); }
  };

  const remove = async (rule) => {
    if (!(await confirmAction(`Delete automation "${rule.name}"? It will stop firing immediately.`, "Delete"))) return;
    try {
      await apiFetch(`/api/admin/automations/${rule._id}`, { method: "DELETE" });
      notify("Automation deleted.", "success");
      await load();
    } catch (e) { notify(e.message || "Delete failed.", "error"); }
  };

  const triggerDef = useMemo(() => (form ? TRIGGER_MAP[form.triggerType] : null), [form]);
  const hasActor = form ? !NO_ACTOR_TRIGGERS.includes(form.triggerType) : true;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-white flex items-center gap-2"><Zap size={17} className="text-rose-400" /> Automations</h3>
          <p className="text-xs text-zinc-500 mt-1 max-w-xl">
            Rules the bot checks every minute. When a trigger happens, its actions run in Discord - channel messages,
            DMs, or role changes - exactly once per event. Message content can use <span className="text-zinc-300 font-mono">{"{{variables}}"}</span> from the trigger.
          </p>
        </div>
        {!form && <button onClick={openNew} className={BTN_PRIMARY}><Plus size={15} /> New automation</button>}
      </div>

      {error && <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error}</div>}

      {form && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-white">{editingId ? "Edit automation" : "New automation"}</h4>
            <button onClick={closeForm} className="text-zinc-500 hover:text-white transition"><X size={17} /></button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className={LABEL}>Rule name</label>
              <input className={INPUT} value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Ping staff on unclaimed tickets" />
            </div>
            <div>
              <label className={LABEL}>Cooldown (minutes between fires, 0 = every event)</label>
              <input className={INPUT} type="number" min="0" value={form.cooldownMinutes} onChange={(e) => setForm((f) => ({ ...f, cooldownMinutes: e.target.value }))} />
            </div>
          </div>

          <div>
            <label className={LABEL}>When this happens</label>
            <SelectMenu value={form.triggerType} onChange={setTrigger} options={TRIGGERS} placeholder="Pick a trigger..." />
            {(triggerDef?.params || []).map((p) => (
              <div key={p.key} className="mt-3 max-w-xs">
                <label className={LABEL}>{p.label}</label>
                <input
                  className={INPUT}
                  type={p.type}
                  value={form.triggerParams?.[p.key] ?? p.def}
                  onChange={(e) => setParam(p.key, p.type === "number" ? e.target.value : e.target.value)}
                  placeholder={String(p.def)}
                />
              </div>
            ))}
            {(triggerDef?.vars || []).length > 0 && (
              <div className="mt-3">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Variables - click to insert into the first message</span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {triggerDef.vars.map((v) => (
                    <button key={v} onClick={() => insertVar(v)} className="rounded-lg border border-white/10 bg-black/40 px-2 py-1 font-mono text-[11px] text-rose-300 hover:bg-rose-500/10 transition">{`{{${v}}}`}</button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <label className={LABEL}>Then do this</label>
            <div className="space-y-3">
              {form.actions.map((a, i) => (
                <div key={i} className="rounded-xl border border-white/10 bg-black/30 p-3 space-y-3">
                  <div className="flex items-center gap-2">
                    <SelectMenu
                      className="max-w-xs flex-1"
                      value={a.type}
                      onChange={(v) => setActionType(i, v)}
                      options={[
                        { value: "message.channel", label: "Send message to a channel" },
                        { value: "message.dm", label: "DM a member" },
                        { value: "role.add", label: "Add a role to the member" },
                        { value: "role.remove", label: "Remove a role from the member" },
                      ]}
                    />
                    <button onClick={() => removeAction(i)} className="ml-auto text-zinc-500 hover:text-rose-400 transition" title="Remove action"><Trash2 size={15} /></button>
                  </div>

                  {a.type === "message.channel" && (
                    <>
                      <div>
                        <label className={LABEL}>Channel</label>
                        {channels.length > 0 ? (
                          <SelectMenu value={a.channelId} onChange={(v) => patchAction(i, { channelId: v })} options={channels.map((c) => ({ value: String(c.id), label: `#${c.name}` }))} placeholder="Select a channel..." />
                        ) : (
                          <input className={INPUT} value={a.channelId} onChange={(e) => patchAction(i, { channelId: e.target.value })} placeholder="Channel ID" />
                        )}
                      </div>
                      <div>
                        <label className={LABEL}>Message</label>
                        <textarea className={INPUT} rows={3} value={a.content} onChange={(e) => patchAction(i, { content: e.target.value })} placeholder={"Ticket {{ticketNumber}} has been waiting {{waitingMinutes}} minutes - {{channelMention}}"} />
                      </div>
                    </>
                  )}

                  {a.type === "message.dm" && (
                    <>
                      <div className="grid gap-3 md:grid-cols-2">
                        <div>
                          <label className={LABEL}>Who gets the DM</label>
                          <SelectMenu value={a.target} onChange={(v) => patchAction(i, { target: v })} options={[{ value: "actor", label: "The member who triggered it" }, { value: "explicit", label: "A specific user" }]} />
                        </div>
                        {a.target === "explicit" && (
                          <div>
                            <label className={LABEL}>Discord user ID</label>
                            <input className={INPUT} value={a.userId} onChange={(e) => patchAction(i, { userId: e.target.value })} placeholder="User ID" />
                          </div>
                        )}
                      </div>
                      <div>
                        <label className={LABEL}>Message</label>
                        <textarea className={INPUT} rows={3} value={a.content} onChange={(e) => patchAction(i, { content: e.target.value })} placeholder="Your LOA ends at {{endsAt}}." />
                      </div>
                      {!hasActor && a.target !== "explicit" && (
                        <p className="text-xs text-amber-300">This trigger has no specific member - pick "A specific user", or use a channel message instead.</p>
                      )}
                    </>
                  )}

                  {(a.type === "role.add" || a.type === "role.remove") && (
                    <>
                      <div>
                        <label className={LABEL}>Role ID</label>
                        <input className={INPUT} value={a.roleId} onChange={(e) => patchAction(i, { roleId: e.target.value })} placeholder="Role ID" />
                      </div>
                      <p className="text-xs text-zinc-500">Applies to the member who triggered the event{hasActor ? "" : " - this trigger has no member, so it will be skipped"}.</p>
                    </>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={() => addAction("message.channel")} className={BTN_GHOST}><MessageSquare size={13} /> Channel message</button>
              <button onClick={() => addAction("message.dm")} className={BTN_GHOST}><Mail size={13} /> DM</button>
              <button onClick={() => addAction("role.add")} className={BTN_GHOST}><UserPlus size={13} /> Add role</button>
              <button onClick={() => addAction("role.remove")} className={BTN_GHOST}><UserMinus size={13} /> Remove role</button>
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-zinc-300 cursor-pointer">
            <input type="checkbox" checked={form.enabled} onChange={(e) => setForm((f) => ({ ...f, enabled: e.target.checked }))} className="accent-rose-500" />
            Enabled
          </label>

          <div className="flex gap-2">
            <button onClick={save} disabled={saving} className={BTN_PRIMARY}>Save automation</button>
            <button onClick={closeForm} className={BTN_GHOST}>Cancel</button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-8 text-center text-sm text-zinc-500">Loading automations...</div>
      ) : rules.length === 0 && !form ? (
        <div className="rounded-xl border border-dashed border-white/15 px-4 py-10 text-center">
          <Zap size={22} className="mx-auto text-zinc-600" />
          <p className="mt-2 text-sm font-bold text-zinc-300">No automations yet</p>
          <p className="mt-1 text-xs text-zinc-500">Create your first rule - for example, ping staff when a ticket sits unclaimed for 10 minutes.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {rules.map((rule) => (
            <div key={rule._id} className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 flex flex-wrap items-center gap-3">
              <button onClick={() => toggle(rule)} title={rule.enabled ? "Disable" : "Enable"} className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${rule.enabled ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20" : "border-white/10 bg-white/5 text-zinc-400 hover:bg-white/10"}`}>
                <Power size={12} /> {rule.enabled ? "On" : "Off"}
              </button>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-white truncate">{rule.name}</div>
                <div className="text-xs text-zinc-500">{triggerSummary(rule)}</div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {(rule.actions || []).map((a, j) => (
                    <span key={j} className="rounded-md bg-black/40 border border-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">{actionSummary(a, channels)}</span>
                  ))}
                </div>
              </div>
              <div className="text-right text-[11px] text-zinc-500">
                <div>Last fired {fmt(rule.lastFiredAt)}</div>
                <div>{rule.fireCount || 0} time{(rule.fireCount || 0) === 1 ? "" : "s"}{rule.cooldownMinutes ? ` · ${rule.cooldownMinutes}m cooldown` : ""}</div>
              </div>
              <div className="flex items-center gap-1.5">
                <button onClick={() => openEdit(rule)} className={BTN_GHOST} title="Edit"><Pencil size={13} /> Edit</button>
                <button onClick={() => remove(rule)} className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-zinc-300 hover:bg-rose-500/15 hover:text-rose-300 transition" title="Delete"><Trash2 size={13} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
