"use client";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction } from "@/lib/dialog";
import { FileText, X, Trash2, Pencil, Search, Check } from "lucide-react";

import Select from "@/components/Select";
const OUTCOMES = ["", "Cleared", "Arrest", "Citation", "Warning", "Medical aid", "Vehicle tow", "No action", "Other"];
const inp = "w-full rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm text-zinc-100 focus:outline-none focus:border-rose-500/50";
const sel = "rounded-lg bg-zinc-950 border border-zinc-800 px-2 py-2 text-sm text-zinc-100";

async function j(path, opts = {}) {
  const r = await apiFetch(path, { ...opts, cadToken: opts.cadToken || undefined });
  return r.json().catch(() => ({}));
}
const fmt = (iso) => (iso ? new Date(iso).toLocaleString() : "");

export function ReportCard({ report, cadToken, onChanged }) {
  const [editing, setEditing] = useState(false);
  const [draftBody, setDraftBody] = useState(report.body || "");
  const [draftTitle, setDraftTitle] = useState(report.title || "");
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!draftBody.trim()) return notify("Report body cannot be empty.", "error");
    setBusy(true);
    try {
      const d = await j(`/api/cad/reports/${report._id}`, { method: "PATCH", body: JSON.stringify({ title: draftTitle.trim(), body: draftBody.trim() }), cadToken });
      if (d.error) return notify(d.error, "error");
      notify("Report updated.");
      setEditing(false);
      if (onChanged) onChanged();
    } finally { setBusy(false); }
  }
  async function remove() {
    if (!(await confirmAction({ title: "Delete this report?", message: "This permanently deletes the report. This cannot be undone.", confirmText: "Delete report", danger: true }))) return;
    setBusy(true);
    try {
      const d = await j(`/api/cad/reports/${report._id}`, { method: "DELETE", cadToken });
      if (d.error) return notify(d.error, "error");
      notify("Report deleted.");
      if (onChanged) onChanged();
    } finally { setBusy(false); }
  }

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 px-3.5 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-white font-semibold flex-1 min-w-[160px]">{report.title}</p>
        {report.outcome && <span className="text-[11px] font-bold rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 px-2 py-0.5">{report.outcome}</span>}
        {(report.canEdit || report.canDelete) && (
          <span className="flex gap-1.5">
            {report.canEdit && !editing && <button disabled={busy} onClick={() => { setDraftBody(report.body || ""); setDraftTitle(report.title || ""); setEditing(true); }} className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-200 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg px-2 py-1 disabled:opacity-50 cursor-pointer"><Pencil className="w-3 h-3" /> Edit</button>}
            {report.canDelete && <button disabled={busy} onClick={remove} className="inline-flex items-center gap-1 text-[11px] font-bold text-red-200 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 rounded-lg px-2 py-1 disabled:opacity-50 cursor-pointer"><Trash2 className="w-3 h-3" /> Delete</button>}
          </span>
        )}
      </div>
      <p className="text-[11px] text-zinc-500 mt-0.5">{report.callsign} · {report.name} · {fmt(report.createdAt)}{report.editedAt ? ` · edited ${fmt(report.editedAt)}` : ""}</p>
      {editing ? (
        <div className="mt-2 space-y-2">
          <input value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} maxLength={120} className={inp} placeholder="Report title" />
          <textarea value={draftBody} onChange={(e) => setDraftBody(e.target.value)} rows={5} maxLength={4000} className={`${inp} resize-y`} />
          <div className="flex gap-2">
            <button disabled={busy} onClick={save} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50 cursor-pointer"><Check className="w-4 h-4" /> Save</button>
            <button disabled={busy} onClick={() => setEditing(false)} className="rounded-lg border border-zinc-700 bg-zinc-800/70 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-800 cursor-pointer">Cancel</button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-zinc-300 whitespace-pre-wrap mt-1.5 leading-relaxed">{report.body}</p>
      )}
    </div>
  );
}

export function CallReportsModal({ call, cadToken, onClose, onFiled }) {
  const [reports, setReports] = useState(null);
  const [canWrite, setCanWrite] = useState(false);
  const [form, setForm] = useState({ title: "", outcome: "", body: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const d = await j(`/api/cad/calls/${call._id}/reports`, { cadToken });
    if (d.error) return notify(d.error, "error");
    setReports(d.reports || []);
    setCanWrite(!!d.canWrite);
  }, [call._id, cadToken]);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh([], load);

  async function submit(e) {
    e.preventDefault();
    if (!form.body.trim()) return notify("Write the report body first.", "error");
    setBusy(true);
    try {
      const d = await j(`/api/cad/calls/${call._id}/reports`, { method: "POST", body: JSON.stringify({ title: form.title.trim() || undefined, outcome: form.outcome || undefined, body: form.body.trim() }), cadToken });
      if (d.error) return notify(d.error, "error");
      notify("Report filed on this call.");
      setForm({ title: "", outcome: "", body: "" });
      load();
      if (typeof onFiled === "function") onFiled();
    } finally { setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-3" onClick={onClose}>
      <div className="bg-zinc-950 border border-white/10 rounded-2xl w-full max-w-2xl max-h-[88vh] overflow-y-auto p-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-white font-extrabold text-lg flex items-center gap-2"><FileText className="w-5 h-5 text-rose-400" /> Call reports</h3>
            <p className="text-zinc-400 text-sm mt-0.5">{call.type} · {call.location || "-"}{call.assignedCallsign ? ` · ${call.assignedCallsign}` : ""} · {call.status}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 shrink-0 cursor-pointer" title="Close"><X className="w-4 h-4" /></button>
        </div>

        <div className="mt-4 space-y-2.5">
          {reports === null ? (
            <p className="text-zinc-500 text-sm italic">Loading reports...</p>
          ) : reports.length === 0 ? (
            <p className="text-zinc-500 text-sm italic">No reports on this call yet.</p>
          ) : reports.map((r) => <ReportCard key={r._id} report={r} cadToken={cadToken} onChanged={load} />)}
        </div>

        {canWrite && (
          <form onSubmit={submit} className="mt-5 border-t border-zinc-800 pt-4 space-y-2.5">
            <p className="text-sm font-semibold text-white">Write a report</p>
            <div className="flex flex-wrap gap-2">
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={120} placeholder="Title (optional - defaults to the call)" className={`${inp} flex-1 min-w-[200px]`} />
              <Select value={form.outcome} onChange={(v) => setForm({ ...form, outcome: v })} className={sel}>
                <option value="">Outcome...</option>
                {OUTCOMES.filter(Boolean).map((o) => <option key={o} value={o}>{o}</option>)}
              </Select>
            </div>
            <textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} rows={5} maxLength={4000} placeholder="What happened? Who was involved? What did you do? Victims, suspects, evidence, hospital/tow, charges..." className={`${inp} resize-y`} />
            <button disabled={busy || !form.body.trim()} className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50 cursor-pointer"><FileText className="w-4 h-4" /> File report</button>
          </form>
        )}
      </div>
    </div>
  );
}

export function ReportsSection({ division, cadToken }) {
  const [reports, setReports] = useState(null);
  const [canReadAll, setCanReadAll] = useState(true);
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState(null);

  const load = useCallback(async (query) => {
    const d = await j(`/api/cad/reports?division=${division}${query ? `&q=${encodeURIComponent(query)}` : ""}`, { cadToken });
    if (d.error) { setReports([]); return; }
    setReports(d.reports || []);
    setCanReadAll(d.canReadAll !== false);
  }, [division, cadToken]);

  useEffect(() => { setReports(null); setOpenId(null); load(""); }, [load]);
  useAutoRefresh([`cad:${division}`], () => load(q.trim()), 30000);

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold text-white flex items-center gap-2 flex-1"><FileText className="w-4 h-4 text-rose-400" /> Call reports</h2>
        <div className="flex gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") load(q.trim()); }} placeholder="Search reports..." maxLength={80} className="rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-1.5 text-sm text-zinc-100 w-52" />
          <button onClick={() => load(q.trim())} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800/70 px-3 py-1.5 text-sm text-zinc-200 hover:bg-zinc-800 cursor-pointer"><Search className="w-4 h-4" /> Search</button>
        </div>
      </div>
      <p className="text-xs text-zinc-500 mt-1">
        {canReadAll
          ? "Every report filed on this board's calls. Open a call's Reports button to write one (assigned & attached units can)."
          : "Your rank does not have the Read Reports permission - you only see your own reports here."}
      </p>
      <div className="mt-3 space-y-2">
        {reports === null ? (
          <p className="text-zinc-500 text-sm italic">Loading reports...</p>
        ) : reports.length === 0 ? (
          <p className="text-zinc-400 text-sm">No reports found{canReadAll ? "" : " by you"} on this board{q ? ` for "${q}"` : ""}.</p>
        ) : reports.map((r) => (
          <div key={r._id} className="rounded-xl border border-zinc-800 bg-zinc-950/50 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-white font-semibold flex-1 min-w-[160px] truncate">{r.title}</span>
              {r.outcome && <span className="text-[11px] font-bold rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 px-2 py-0.5">{r.outcome}</span>}
              <span className="text-[11px] text-zinc-500">{r.callType} · {r.callLocation || "-"}</span>
              <button onClick={() => setOpenId(openId === r._id ? null : r._id)} className="text-[11px] font-bold text-rose-200 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 rounded-lg px-2 py-1 cursor-pointer">{openId === r._id ? "Hide" : "View"}</button>
            </div>
            <p className="text-[11px] text-zinc-500 mt-0.5">{r.callsign} · {r.name} · {fmt(r.createdAt)}</p>
            {openId === r._id && (
              <div className="mt-2">
                <ReportCard report={r} cadToken={cadToken} onChanged={() => load(q.trim())} />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
