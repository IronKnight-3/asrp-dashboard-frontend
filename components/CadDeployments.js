"use client";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction } from "@/lib/dialog";
import { Megaphone, Send, Check, Flag } from "lucide-react";

const DIV_LABELS = { le: "Law Enforcement", fd: "Fire / EMS", dot: "DOT" };
const STATUS_STYLES = {
  active: "bg-red-500/15 text-red-300 border-red-500/40",
  "stood-down": "bg-zinc-700/40 text-zinc-300 border-zinc-600/60",
  completed: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
};
const inp = "rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-rose-500/50";
const ago = (iso) => {
  if (!iso) return "";
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  return m < 60 ? `${m}m ago` : `${Math.floor(m / 60)}h ago`;
};

async function j(path, opts = {}) {
  try {
    const r = await apiFetch(path, { ...opts, cadToken: opts.cadToken || undefined });
    return r.json().catch(() => ({}));
  } catch (e) { return { error: e?.message || "Request failed" }; }
}

export function DeploymentsPanel({ division, permissionsByDiv, cadToken, myCharDivision }) {
  const [list, setList] = useState(null);
  const [team, setTeam] = useState(division);
  const [form, setForm] = useState({ title: "", location: "", details: "", requestedCount: "" });
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    const d = await j(`/api/cad/deployments?division=${division}`, { cadToken });
    if (d.error) return;
    setList(d.deployments || []);
  }, [division, cadToken]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setTeam(division); }, [division]);

  const canSend = !!permissionsByDiv?.[team]?.manageDeployments;

  async function send(e) {
    e.preventDefault();
    if (!form.title.trim()) return notify("Deployment title is required.", "error");
    setBusy("send");
    try {
      const d = await j("/api/cad/deployments", { method: "POST", body: JSON.stringify({ division: team, title: form.title.trim(), location: form.location.trim() || undefined, details: form.details.trim() || undefined, requestedCount: form.requestedCount === "" ? 0 : Number(form.requestedCount) }), cadToken });
      if (d.error) return notify(d.error, "error");
      notify(`Deployment posted — the ${DIV_LABELS[team]} team has been pinged in Discord.`);
      setForm({ title: "", location: "", details: "", requestedCount: "" });
      load();
    } finally { setBusy(""); }
  }

  async function ack(dep) {
    setBusy(`ack-${dep._id}`);
    try {
      const d = await j(`/api/cad/deployments/${dep._id}/acknowledge`, { method: "POST", body: "{}", cadToken });
      if (d.error) return notify(d.error, "error");
      notify("Marked as responding to this deployment.");
      load();
    } finally { setBusy(""); }
  }

  async function setStatus(dep, status) {
    const label = status === "stood-down" ? "stand down" : status === "completed" ? "complete" : "reactivate";
    if (!(await confirmAction({ title: `${label[0].toUpperCase()}${label.slice(1)} this deployment?`, message: `“${dep.title}” (${DIV_LABELS[dep.division]}) will be marked ${status} and the Discord message updates too.`, confirmText: label[0].toUpperCase() + label.slice(1) }))) return;
    setBusy(`status-${dep._id}`);
    try {
      const d = await j(`/api/cad/deployments/${dep._id}`, { method: "PATCH", body: JSON.stringify({ status }), cadToken });
      if (d.error) return notify(d.error, "error");
      load();
    } finally { setBusy(""); }
  }

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
      <h2 className="font-semibold text-white flex items-center gap-2"><Megaphone className="w-4 h-4 text-rose-400" /> Deployments — {DIV_LABELS[team]}</h2>
      <p className="text-xs text-zinc-500 mt-1">Sending a deployment posts in the Discord deployments channel and pings that team&apos;s role. You need the <span className="text-zinc-300 font-semibold">Manage Deployments</span> permission on your rank for the team you pick (heads &amp; management always can).</p>

      <form onSubmit={send} className="mt-3 flex flex-wrap gap-2 items-start">
        <select value={team} onChange={(e) => setTeam(e.target.value)} className={`${inp} py-2`} title="Team to deploy">
          {Object.keys(DIV_LABELS).map((d) => <option key={d} value={d}>{DIV_LABELS[d]}</option>)}
        </select>
        <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={120} placeholder="Deployment title (e.g. Structure fire — Maple Ave)" className={`${inp} flex-1 min-w-[220px]`} />
        <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} maxLength={140} placeholder="Location" className={`${inp} flex-1 min-w-[160px]`} />
        <input value={form.details} onChange={(e) => setForm({ ...form, details: e.target.value })} maxLength={1000} placeholder="Details (optional)" className={`${inp} flex-1 min-w-[200px]`} />
        <input value={form.requestedCount} onChange={(e) => setForm({ ...form, requestedCount: e.target.value.replace(/[^\d]/g, "").slice(0, 2) })} inputMode="numeric" placeholder="Units" title="Units requested (optional)" className={`${inp} w-24`} />
        <button disabled={busy === "send" || !canSend || !form.title.trim()} title={canSend ? "Post deployment to Discord" : "Your rank lacks Manage Deployments for this team"} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"><Send className="w-4 h-4" /> Send deployment</button>
      </form>
      {!canSend && <p className="text-[11px] text-zinc-500 mt-1.5">You can&apos;t send {DIV_LABELS[team]} deployments with your current rank — pick a team you have permission for, or ask that team&apos;s head to enable Manage Deployments on your rank in CAD Admin.</p>}

      <div className="mt-3 space-y-2">
        {list === null ? (
          <p className="text-zinc-500 text-sm italic">Loading deployments…</p>
        ) : list.length === 0 ? (
          <p className="text-zinc-400 text-sm">No deployments for {DIV_LABELS[team]} yet.</p>
        ) : list.map((dep) => (
          <div key={dep._id} className="rounded-xl border border-zinc-800 bg-zinc-950/50 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-white font-semibold flex-1 min-w-[180px]">{dep.title}</span>
              <span className={`text-[11px] font-bold rounded-full border px-2 py-0.5 ${STATUS_STYLES[dep.status] || STATUS_STYLES.active}`}>{dep.status === "stood-down" ? "Stood down" : dep.status === "completed" ? "Completed" : "Active"}</span>
              <span className="text-[11px] text-zinc-500">{DIV_LABELS[dep.division]}{dep.location ? ` · ${dep.location}` : ""}{Number(dep.requestedCount) > 0 ? ` · ${dep.requestedCount} units requested` : ""}</span>
            </div>
            <p className="text-[11px] text-zinc-500 mt-0.5">
              Issued by <span className="text-zinc-300 font-semibold">{dep.issuedByCallsign ? `${dep.issuedByCallsign} · ` : ""}{dep.issuedByName}</span> · {ago(dep.createdAt)}{dep.stoodDownAt ? ` · ${dep.status === "completed" ? "completed" : "stood down"} ${ago(dep.stoodDownAt)}` : ""}
              {` · Responding: ${(dep.acknowledgedBy || []).length === 0 ? "nobody yet" : (dep.acknowledgedBy || []).map((a) => `${a.callsign} ${a.name}`).join(", ")}`}
            </p>
            {dep.details && <p className="text-sm text-zinc-300 mt-1">{dep.details}</p>}
            <div className="flex flex-wrap gap-2 mt-2">
              {dep.status === "active" && myCharDivision === dep.division && cadToken && !dep.ackedByMe && (
                <button disabled={busy === `ack-${dep._id}`} onClick={() => ack(dep)} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50 cursor-pointer"><Check className="w-3.5 h-3.5" /> I&apos;m responding</button>
              )}
              {dep.status === "active" && dep.ackedByMe && <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-300"><Check className="w-3.5 h-3.5" /> You&apos;re responding</span>}
              {dep.canManage && dep.status === "active" && (
                <>
                  <button disabled={busy === `status-${dep._id}`} onClick={() => setStatus(dep, "stood-down")} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/70 px-2.5 py-1.5 text-xs font-bold text-zinc-200 hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"><Flag className="w-3.5 h-3.5" /> Stand down</button>
                  <button disabled={busy === `status-${dep._id}`} onClick={() => setStatus(dep, "completed")} className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50 cursor-pointer">Complete</button>
                </>
              )}
              {dep.canManage && dep.status !== "active" && (
                <button disabled={busy === `status-${dep._id}`} onClick={() => setStatus(dep, "active")} className="rounded-lg border border-zinc-700 bg-zinc-800/70 px-2.5 py-1.5 text-xs font-bold text-zinc-200 hover:bg-zinc-800 disabled:opacity-50 cursor-pointer">Reactivate</button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
