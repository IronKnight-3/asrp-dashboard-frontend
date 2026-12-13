"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Zap, Plus, Trash2, Power, Pencil, X, MessageSquare, Mail, UserPlus, UserMinus } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction } from "@/lib/dialog";

const INPUT = "w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500/50";
const LABEL = "block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5";
const BTN_PRIMARY = "inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-500 transition disabled:opacity-50";
const BTN_GHOST = "inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-bold text-zinc-300 hover:bg-white/10 transition";
const fmt = (d) => (d ? new Date(d).toLocaleString() : "never");

const TRIGGERS = [
  { value: "ticket.created", label: "New ticket created", params: [{ key: "typeKey", label: "Ticket type key (blank = all tickets)", type: "text", def: "" }], vars: ["ticketNumber", "ticketType", "channelMention", "channelId", "openerId", "openerUsername", "createdAt"] },
  { value: "ticket.unclaimed", label: "Ticket left unclaimed", params: [{ key: "minutes", label: "Unclaimed for at least (minutes)", type: "number", def: 10 }], vars: ["ticketNumber", "ticketType", "channelMention", "waitingMinutes", "openerUsername", "openerId"] },
  { value: "report.created", label: "New player report submitted", params: [], vars: ["player", "robloxId", "reporterId", "reason", "evidence"] },
  { value: "loa.ending", label: "LOA ending soon", params: [{ key: "hours", label: "Ends within (hours)", type: "number", def: 24 }], vars: ["actorId", "endsAt", "days", "reason"] },
  { value: "watchdog.alert", label: "New watchdog alert", params: [], vars: ["targetUsername", "targetRobloxId", "alertType", "reason"] },
  { value: "member.verified", label: "Member verified (Roblox linked)", params: [], vars: ["actorId", "robloxId", "verifiedAt"] },
  { value: "session.started", label: "Shift session started", params: [], vars: ["actorId", "startedAt"] },
  { value: "erlc.playersAbove", label: "ER:LC player count reaches", params: [{ key: "count", label: "Player count at least", type: "number", def: 30 }], vars: ["players", "maxPlayers", "threshold"] },
  { value: "court.caseFiled", label: "Court case filed", params: [], vars: ["caseNumber", "defendantName", "division", "charges", "hearingAt", "judgeName", "lawyerName"] },
  { value: "court.hearingSoon", label: "Court hearing coming up", params: [{ key: "hours", label: "Hearing within (hours)", type: "number", def: 24 }], vars: ["caseNumber", "defendantName", "hearingAt", "judgeName", "lawyerName", "charges"] },
  { value: "court.verdict", label: "Court verdict recorded", params: [], vars: ["caseNumber", "defendantName", "outcome", "sentenceMinutes", "fineAmount", "licensePoints"] },
];
const TRIGGER_MAP = Object.fromEntries(TRIGGERS.map((t) => [t.value, t]));
const NO_ACTOR_TRIGGERS = ["watchdog.alert", "erlc.playersAbove"];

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
      notify(editingId ? "Automation updated." : "Automation created — the bot will pick it up within a minute.", "success");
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
            Rules the bot checks every minute. When a trigger happens, its actions run in Discord — channel messages,
            DMs, or role changes — exactly once per event. Message content can use <span className="text-zinc-300 font-mono">{"{{variables}}"}</span> from the trigger.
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
            <select className={INPUT} value={form.triggerType} onChange={(e) => setTrigger(e.target.value)}>
              {TRIGGERS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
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
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Variables — click to insert into the first message</span>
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
                    <select className={`${INPUT} max-w-xs`} value={a.type} onChange={(e) => setActionType(i, e.target.value)}>
                      <option value="message.channel">Send message to a channel</option>
                      <option value="message.dm">DM a member</option>
                      <option value="role.add">Add a role to the member</option>
                      <option value="role.remove">Remove a role from the member</option>
                    </select>
                    <button onClick={() => removeAction(i)} className="ml-auto text-zinc-500 hover:text-rose-400 transition" title="Remove action"><Trash2 size={15} /></button>
                  </div>

                  {a.type === "message.channel" && (
                    <>
                      <div>
                        <label className={LABEL}>Channel</label>
                        {channels.length > 0 ? (
                          <select className={INPUT} value={a.channelId} onChange={(e) => patchAction(i, { channelId: e.target.value })}>
                            <option value="">Select a channel…</option>
                            {channels.map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}
                          </select>
                        ) : (
                          <input className={INPUT} value={a.channelId} onChange={(e) => patchAction(i, { channelId: e.target.value })} placeholder="Channel ID" />
                        )}
                      </div>
                      <div>
                        <label className={LABEL}>Message</label>
                        <textarea className={INPUT} rows={3} value={a.content} onChange={(e) => patchAction(i, { content: e.target.value })} placeholder={"Ticket {{ticketNumber}} has been waiting {{waitingMinutes}} minutes — {{channelMention}}"} />
                      </div>
                    </>
                  )}

                  {a.type === "message.dm" && (
                    <>
                      <div className="grid gap-3 md:grid-cols-2">
                        <div>
                          <label className={LABEL}>Who gets the DM</label>
                          <select className={INPUT} value={a.target} onChange={(e) => patchAction(i, { target: e.target.value })}>
                            <option value="actor">The member who triggered it</option>
                            <option value="explicit">A specific user</option>
                          </select>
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
                        <p className="text-xs text-amber-300">This trigger has no specific member — pick “A specific user”, or use a channel message instead.</p>
                      )}
                    </>
                  )}

                  {(a.type === "role.add" || a.type === "role.remove") && (
                    <>
                      <div>
                        <label className={LABEL}>Role ID</label>
                        <input className={INPUT} value={a.roleId} onChange={(e) => patchAction(i, { roleId: e.target.value })} placeholder="Role ID" />
                      </div>
                      <p className="text-xs text-zinc-500">Applies to the member who triggered the event{hasActor ? "" : " — this trigger has no member, so it will be skipped"}.</p>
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
        <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-8 text-center text-sm text-zinc-500">Loading automations…</div>
      ) : rules.length === 0 && !form ? (
        <div className="rounded-xl border border-dashed border-white/15 px-4 py-10 text-center">
          <Zap size={22} className="mx-auto text-zinc-600" />
          <p className="mt-2 text-sm font-bold text-zinc-300">No automations yet</p>
          <p className="mt-1 text-xs text-zinc-500">Create your first rule — for example, ping staff when a ticket sits unclaimed for 10 minutes.</p>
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
