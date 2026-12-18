"use client";
import { useCallback, useEffect, useState } from "react";
import { Medal, Lock, RefreshCw, BadgeCheck, FileWarning, Ticket as TicketIcon, ExternalLink, Plus, X, CheckCircle, Ban, Star, Flag, Paperclip, Upload, BookOpen, FileText, Gauge } from "lucide-react";
import { apiFetch } from "@/lib/api"
import { RANK_ROLE_IDS } from "@/lib/rankIds";
import Select from "@/components/Select";
import { useAutoRefresh } from "@/lib/realtime";
import HandbookSection from "@/components/HandbookSection";
import TicketTranscriptModal from "@/components/TicketTranscriptModal";
import { notify, confirmAction } from "@/lib/dialog";

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const BTN_PRIMARY = "bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/30 font-bold transition-all active:scale-[0.98] cursor-pointer inline-flex items-center justify-center gap-2";
const BTN_GHOST = "bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 font-bold transition-all cursor-pointer inline-flex items-center justify-center gap-2";
const fmtD = (d) => d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "-";
const fmtDT = (d) => d ? new Date(d).toLocaleString() : "-";
const GUILD_ID = "1459609014475166024";

function EntryList({ obj }) {
  if (!obj || typeof obj !== "object") return obj ? <p className="text-zinc-300 text-sm whitespace-pre-wrap break-words">{String(obj)}</p> : null;
  const entries = Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== "");
  if (entries.length === 0) return <p className="text-zinc-600 text-xs italic">No answers recorded.</p>;
  return (
    <div className="space-y-2">
      {entries.map(([k, v]) => (
        <div key={k}>
          <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest">{k}</p>
          <p className="text-zinc-200 text-sm whitespace-pre-wrap break-words">{Array.isArray(v) ? v.join(", ") : String(v)}</p>
        </div>
      ))}
    </div>
  );
}

// ─── INFRACTIONS (same records + endpoints as Management → Infractions) ───
const INFRACTION_TYPE_LABELS = {
  verbal_warning: "Verbal Warning",
  warning: "Warning",
  strike: "Strike",
  suspension: "Suspension",
  investigation: "Investigation",
  demotion: "Demotion",
  termination: "Termination",
};
const INFRACTION_STATUS_STYLE = {
  active: "bg-rose-500/10 text-rose-400 border-rose-500/25",
  completed: "bg-emerald-500/10 text-emerald-400 border-emerald-500/25",
  lifted: "bg-amber-500/10 text-amber-400 border-amber-500/25",
  voided: "bg-zinc-800 text-zinc-500 border-zinc-700",
};
function ordinalShort(n) {
  const v = Number(n) || 0;
  if (!v) return "";
  const s = ["th", "st", "nd", "rd"];
  const m = v % 100;
  return v + (s[(m >= 11 && m <= 13) ? 0 : (v % 10 > 3 ? 0 : v % 10)] || "th");
}

function InfractionsPanel() {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (statusFilter) params.set("status", statusFilter);
    if (typeFilter) params.set("type", typeFilter);
    apiFetch(`/api/management/infractions?${params}`).then(r => r.json()).then(d => setRows(Array.isArray(d) ? d : [])).catch(e => notify(e.message, "error"));
  }, [q, statusFilter, typeFilter]);
  useEffect(load, [load]);
  useAutoRefresh(["infractions"], load, 30000);

  const endInfraction = async (r, status) => {
    const verb = status === "voided" ? "Void" : status === "lifted" ? "Lift" : "Complete";
    const ok = await confirmAction({
      title: `${verb} infraction #${r.caseNumber}?`,
      message: status === "voided"
        ? "This marks the case voided in the bot's infraction system (it stops counting toward strike thresholds) and restores any roles the bot stripped for it."
        : "This ends the case in the bot's infraction system and restores any roles the bot stripped for it.",
      confirmText: verb,
      danger: status === "voided",
    });
    if (!ok) return;
    setBusyId(r._id);
    try {
      const res = await apiFetch(`/api/management/infractions/${r._id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      const d = await res.json();
      if (d.success) { notify(`Infraction #${r.caseNumber} ${status}.`, "success"); load(); }
      else notify(d.error || "Failed to update infraction", "error");
    } catch (e) { notify(e.message, "error"); }
    finally { setBusyId(null); }
  };

  const resyncInfraction = async (r) => {
    setBusyId(r._id);
    try {
      const res = await apiFetch(`/api/management/infractions/${r._id}/resync`, { method: "POST", body: "{}" });
      const d = await res.json();
      if (d.success) notify(`Case #${r.caseNumber} Discord embeds refreshed.${d.ticketUnrestricted ? " Investigation ticket unrestricted." : ""}`, "success");
      else notify(d.error || "Resync failed", "error");
    } catch (e) { notify(e.message, "error"); }
    finally { setBusyId(null); }
  };

  // Voided cases are hidden everywhere except an explicit Voided filter (bot parity).
  const visibleRows = statusFilter === "voided" ? rows : rows.filter(r => r.status !== "voided");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-white font-extrabold flex items-center gap-2"><FileWarning className="w-5 h-5 text-orange-400" /> Staff Infractions ({visibleRows.length})</h3>
        <div className="flex flex-wrap gap-2">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search reason or case #..." className={`${INPUT} !w-52`} />
          <Select value={typeFilter} onChange={(v) => setTypeFilter(v)} className={`${INPUT} !w-40`}><option value="">All types</option>{Object.entries(INFRACTION_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
          <Select value={statusFilter} onChange={(v) => setStatusFilter(v)} className={`${INPUT} !w-32`}><option value="">All</option><option value="active">Active</option><option value="completed">Completed</option><option value="lifted">Lifted</option><option value="voided">Voided</option></Select>
          <button onClick={() => setCreating(true)} className={`${BTN_PRIMARY} px-4 py-2 rounded-xl text-sm`}><Plus className="w-4 h-4" /> New</button>
        </div>
      </div>
      <p className="text-zinc-500 text-xs">Same records the Discord bot uses - issuing here posts to the bot&apos;s infraction announcement + log channels and DMs the staff member. Demotions &amp; terminations stay in Discord.</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {visibleRows.length === 0 ? <p className="text-zinc-500 text-sm italic text-center py-16 border border-dashed border-zinc-800 rounded-xl bg-[#09090b]">No infractions found.</p> : visibleRows.map(r => (
          <div key={r._id} className="bg-[#09090b] border border-zinc-800 rounded-xl p-4 hover:border-zinc-700 transition-colors flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded border bg-orange-500/10 text-orange-400 border-orange-500/25 uppercase">{r.typeNumber ? `${ordinalShort(r.typeNumber)} ` : ""}{(INFRACTION_TYPE_LABELS[r.type] || r.type)}</span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded border bg-zinc-800 text-zinc-300 border-zinc-700">#{r.caseNumber}</span>
                <span className="text-white text-sm font-bold">{r.staffName || r.userId}</span>
              </div>
              <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${INFRACTION_STATUS_STYLE[r.status] || INFRACTION_STATUS_STYLE.active}`}>{r.status}</span>
            </div>
            <p className="text-zinc-400 text-sm mb-3 flex-1">{r.reason}</p>
            {(Array.isArray(r.evidenceUrls) && r.evidenceUrls.length > 0 || r.evidenceRef) && (
              <div className="flex flex-wrap items-center gap-1.5 mb-3">
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Proof:</span>
                {[...new Set([...(r.evidenceUrls || []), ...(r.evidenceRef ? [r.evidenceRef] : [])])].map((u, i) => (
                  <a key={i} href={u} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-white/5 border border-white/10 text-sky-300 hover:bg-white/10 transition-colors"><Paperclip className="w-3 h-3" /> {i + 1}</a>
                ))}
              </div>
            )}
            {r.type === "suspension" && r.endsAt && r.status === "active" && <p className="text-amber-400/90 text-xs mb-2">Suspended until {fmtDT(r.endsAt)}</p>}
            <div className="flex flex-wrap items-center justify-between gap-2 mt-auto pt-3 border-t border-zinc-800/50">
              <p className="text-zinc-600 text-[10px]">{fmtDT(r.timestamp || r.createdAt)} · by {r.issuerName || r.issuedById}</p>
              <div className="flex gap-1.5">
                {r.status === "active" && <>
                  {r.type === "investigation" && <button disabled={busyId === r._id} onClick={() => endInfraction(r, "completed")} title="Complete the investigation" className="inline-flex items-center gap-1 bg-emerald-600/10 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-600/30 text-[10px] font-bold px-2.5 py-1 rounded transition-all disabled:opacity-50 cursor-pointer"><CheckCircle className="w-3 h-3" /> Complete</button>}
                  <button disabled={busyId === r._id} onClick={() => endInfraction(r, "lifted")} title="Lift early (end it now, case still counts)" className="bg-amber-600/10 hover:bg-amber-600 text-amber-400 hover:text-white border border-amber-600/30 text-[10px] font-bold px-2.5 py-1 rounded transition-all disabled:opacity-50 cursor-pointer">Lift</button>
                  <button disabled={busyId === r._id} onClick={() => endInfraction(r, "voided")} title="Void - as if it never happened" className="inline-flex items-center gap-1 bg-rose-600/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-600/30 text-[10px] font-bold px-2.5 py-1 rounded transition-all disabled:opacity-50 cursor-pointer"><Ban className="w-3 h-3" /> Void</button>
                </>}
                <button disabled={busyId === r._id} onClick={() => resyncInfraction(r)} title="Re-render the Discord announcement + log embeds from the current case status (and unrestrict the investigation ticket if needed)" className="inline-flex items-center gap-1 bg-zinc-600/10 hover:bg-zinc-600 text-zinc-300 hover:text-white border border-zinc-600/30 text-[10px] font-bold px-2.5 py-1 rounded transition-all disabled:opacity-50 cursor-pointer"><RefreshCw className="w-3 h-3" /> Resync</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {creating && <InfractionModal onClose={() => setCreating(false)} onCreated={load} />}
    </div>
  );
}

function InfractionModal({ onClose, onCreated }) {
  const [staffList, setStaffList] = useState([]);
  const [rankRoles, setRankRoles] = useState([]);
  const [form, setForm] = useState({ staffId: "", type: "warning", reason: "", durationDays: 3, evidenceUrls: "", blacklisted: "", newRankId: "" });
  const [evidenceFiles, setEvidenceFiles] = useState([]);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch("/api/management/staff").then(r => r.json()).then(d => Array.isArray(d) && setStaffList(d)).catch(() => {});
    apiFetch("/api/management/infraction-ranks").then(r => r.json()).then(d => Array.isArray(d) && setRankRoles(d.filter(x => RANK_ROLE_IDS.has(x.id)))).catch(() => {});
  }, []);

  const uploadEvidence = async (fileList) => {
    const files = [...(fileList || [])].filter(Boolean).slice(0, 5 - evidenceFiles.length);
    if (!files.length) return;
    setUploadingEvidence(true);
    try {
      const uploaded = [];
      for (const file of files) {
        if (!/^(image|video)\//.test(file.type || "")) { notify(`"${file.name}" is not an image or video.`, "error"); continue; }
        if (file.size > 25 * 1024 * 1024) { notify(`"${file.name}" is over the 25MB limit.`, "error"); continue; }
        const dataBase64 = await new Promise((resolve, reject) => { const rd = new FileReader(); rd.onload = () => resolve(String(rd.result || "").split(",")[1] || ""); rd.onerror = reject; rd.readAsDataURL(file); });
        const r = await apiFetch("/api/evidence/upload", { method: "POST", body: JSON.stringify({ name: file.name, mime: file.type, dataBase64 }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.url) { notify(d.error || `Upload failed for ${file.name}`, "error"); continue; }
        uploaded.push({ name: d.filename || file.name, url: d.url });
      }
      if (uploaded.length) setEvidenceFiles((prev) => [...prev, ...uploaded].slice(0, 5));
    } catch (e) { notify(e.message, "error"); }
    setUploadingEvidence(false);
  };

  const save = async () => {
    if (form.type === "termination" && !["yes", "no"].includes(form.blacklisted)) return notify("For a termination, choose whether they are also blacklisted (yes or no).", "error");
    if (form.type === "demotion" && !form.newRankId) return notify("Choose the lower rank to demote them to.", "error");
    const proofUrls = [...evidenceFiles.map((f) => f.url), ...form.evidenceUrls.split(/[\s,]+/).filter(Boolean)];
    if (!proofUrls.some((u) => /^https?:\/\//i.test(u || ""))) return notify("Evidence (proof) is required - upload at least one screenshot/clip or paste a proof link.", "error");
    setSaving(true);
    try {
      const body = {
        staffId: form.staffId,
        type: form.type,
        reason: form.reason,
        evidenceUrls: proofUrls.slice(0, 5),
        ...(form.type === "suspension" ? { durationDays: Number(form.durationDays) || 3 } : {}),
        ...(form.type === "termination" ? { blacklisted: form.blacklisted === "yes" } : {}),
        ...(form.type === "demotion" ? { newRankId: form.newRankId } : {}),
      };
      const r = await apiFetch("/api/management/infractions", { method: "POST", body: JSON.stringify(body) });
      const d = await r.json();
      if (d.pendingApproval) { notify("Termination request sent to Management for approval in Discord - no roles have been changed yet."); onCreated(); onClose(); }
      else if (d.success) {
        const del = d.delivered || {};
        const failed = d.deliveryErrors && d.deliveryErrors.length ? ` Discord posting failed (${d.deliveryErrors.join(", ")}).` : "";
        notify(`Case #${d.infraction.caseNumber} created.${del.announcement || del.log ? " Posted to Discord." : ""}${del.dm ? " Member DM'd." : ""}${failed}`, failed ? "error" : "success");
        onCreated(); onClose();
      } else notify(d.error || "Failed to create infraction", "error");
    } catch (e) { notify(e.message, "error"); }
    setSaving(false);
  };

  const proofPresent = evidenceFiles.length > 0 || form.evidenceUrls.split(/[\s,]+/).some((u) => /^https?:\/\//i.test(u || ""));

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div className="bg-[#18181b] border border-zinc-800 rounded-2xl p-6 w-full max-w-md shadow-2xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5"><h3 className="text-white font-bold text-lg">New Infraction</h3><button onClick={onClose} className={`${BTN_GHOST} p-1.5 rounded-md`}><X className="w-4 h-4" /></button></div>
        <div className="space-y-4">
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Staff member</label><Select value={form.staffId} onChange={(v) => setForm({ ...form, staffId: v })} className={INPUT}><option value="">Select...</option>{staffList.map(s => <option key={s.discordId} value={s.discordId}>{s.username} ({s.role})</option>)}</Select></div>
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Type</label><Select value={form.type} onChange={(v) => setForm({ ...form, type: v })} className={INPUT}>{Object.entries(INFRACTION_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
          {form.type === "suspension" && <div><label className="text-zinc-400 text-xs font-bold block mb-2">Suspension length (days, 1-30)</label><input type="number" min="1" max="30" value={form.durationDays} onChange={e => setForm({ ...form, durationDays: e.target.value })} className={INPUT} /></div>}
          {form.type === "demotion" && <div><label className="text-zinc-400 text-xs font-bold block mb-2">New rank (must be below their current rank)</label><Select value={form.newRankId} onChange={(v) => setForm({ ...form, newRankId: v })} className={INPUT}><option value="">Select new rank...</option>{rankRoles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></div>}
          {form.type === "termination" && <div><label className="text-zinc-400 text-xs font-bold block mb-2">Also blacklist them from staff?</label><Select value={form.blacklisted} onChange={(v) => setForm({ ...form, blacklisted: v })} className={INPUT}><option value="">Choose...</option><option value="yes">Yes - blacklist</option><option value="no">No</option></Select><p className="text-zinc-600 text-[11px] mt-1">A blacklist blocks them from rejoining staff. As High Rank, your terminations need Management approval in Discord before they apply.</p></div>}
          <p className="text-zinc-600 text-[11px] leading-relaxed">Posts to the bot&apos;s infraction announcement + log channels and DMs the staff member. Demotions swap their rank roles exactly like <code>/infraction</code> in Discord - voiding a demotion puts their old rank back.</p>
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Reason</label><textarea value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} className={`${INPUT} h-24`} /></div>
          <div>
            <label className="text-zinc-400 text-xs font-bold block mb-2">Evidence (proof) <span className="text-rose-400">*</span></label>
            <label className="flex items-center justify-center gap-2 border border-dashed border-zinc-700 hover:border-rose-500/60 rounded-xl px-3 py-3 text-xs font-bold text-zinc-300 cursor-pointer transition-colors">
              <Upload className="w-4 h-4 text-rose-400" /> {uploadingEvidence ? "Uploading..." : "Upload screenshots / clips"}
              <input type="file" accept="image/*,video/*" multiple className="hidden" disabled={uploadingEvidence} onChange={e => { uploadEvidence(e.target.files); e.target.value = ""; }} />
            </label>
            {evidenceFiles.length > 0 && (
              <div className="mt-2 space-y-1">
                {evidenceFiles.map((f) => (
                  <div key={f.url} className="flex items-center gap-2 bg-white/[0.04] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs">
                    <Paperclip className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                    <a href={f.url} target="_blank" rel="noopener noreferrer" className="text-zinc-200 truncate flex-1 hover:underline">{f.name}</a>
                    <button onClick={() => setEvidenceFiles(evidenceFiles.filter((x) => x.url !== f.url))} className="text-zinc-500 hover:text-rose-300 shrink-0" title="Remove"><X className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </div>
            )}
            <input value={form.evidenceUrls} onChange={e => setForm({ ...form, evidenceUrls: e.target.value })} placeholder="...or paste proof URLs, comma separated" className={`${INPUT} mt-2`} />
            <p className="text-zinc-600 text-[11px] mt-1.5">Required - upload at least one screenshot/clip or paste a proof link. Uploaded proof is posted spoilered in the infraction log (up to 5 files).</p>
          </div>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className={`${BTN_GHOST} flex-1 py-2.5 rounded-xl text-sm`}>Cancel</button>
          <button onClick={save} disabled={saving || uploadingEvidence || !form.staffId || !form.reason || !proofPresent} className={`${BTN_PRIMARY} flex-1 py-2.5 rounded-xl text-sm`}>{saving ? "Saving..." : "Create"}</button>
        </div>
      </div>
    </div>
  );
}

// ─── TICKETS OVERVIEW (read-only, every ticket visible to High Ranks) ───
const TICKET_STATUS_STYLE = {
  open: "bg-emerald-500/10 text-emerald-300 border-emerald-500/25",
  claimed: "bg-blue-500/10 text-blue-300 border-blue-500/25",
  pending: "bg-amber-500/10 text-amber-300 border-amber-500/25",
  closed: "bg-zinc-500/10 text-zinc-400 border-zinc-500/25",
};
function StatCard({ label, value, sub }) {
  return (
    <div className="card p-4">
      <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest">{label}</p>
      <p className="text-white font-extrabold text-2xl mt-1">{value}</p>
      {sub && <p className="text-zinc-500 text-[11px] mt-0.5">{sub}</p>}
    </div>
  );
}

function TicketsPanel() {
  const [tickets, setTickets] = useState([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState(null);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [transcriptTicket, setTranscriptTicket] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams({ limit: "50" });
    if (status) params.set("status", status);
    if (q) params.set("q", q);
    apiFetch(`/api/highranks/tickets/overview?${params}`)
      .then(r => r.json())
      .then(d => { setTickets(Array.isArray(d.tickets) ? d.tickets : []); setTotal(d.total || 0); setStats(d.stats || null); })
      .catch(e => notify(e.message, "error"))
      .finally(() => setLoading(false));
  }, [status, q]);
  useEffect(load, [load]);
  useAutoRefresh(["tickets"], load, 30000);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-white font-extrabold flex items-center gap-2"><TicketIcon className="w-5 h-5 text-rose-400" /> Ticket Overview</h3>
        <div className="flex flex-wrap gap-2">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search opener or ticket #..." className={`${INPUT} !w-56`} />
          <Select value={status} onChange={(v) => setStatus(v)} className={`${INPUT} !w-36`}><option value="">All statuses</option><option value="open">Open</option><option value="claimed">Claimed</option><option value="pending">Pending</option><option value="closed">Closed</option></Select>
          <button onClick={load} disabled={loading} className={`${BTN_GHOST} px-3 py-2 rounded-xl text-xs`}><RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh</button>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
          <StatCard label="Open now" value={stats.openNow} sub={`${stats.pending} awaiting claim/review`} />
          <StatCard label="Opened today" value={stats.openedToday} />
          <StatCard label="Closed today" value={stats.closedToday} />
          <StatCard label="Matching filter" value={total} sub="all time" />
        </div>
      )}

      {loading && tickets.length === 0 ? <p className="text-zinc-500 text-sm italic py-10 text-center">Loading tickets...</p>
        : tickets.length === 0 ? <p className="text-zinc-500 text-sm italic py-10 text-center">No tickets match.</p>
        : (
          <div className="space-y-2">
            {tickets.map(t => (
              <div key={t._id} className="bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-3 flex items-center justify-between gap-3 flex-wrap hover:border-zinc-700 transition-colors">
                <div className="min-w-0">
                  <p className="text-sm text-zinc-200 truncate">
                    <span className="font-mono text-zinc-500">#{t.ticketNumber ?? "-"}</span>{" "}
                    <span className="font-bold">{t.typeKey || t.type || "Ticket"}</span>{" "}
                    <span className="text-zinc-500">· {t.openerUsername || t.openerId || "Unknown"}</span>
                  </p>
                  <p className="text-zinc-600 text-[11px] mt-0.5">{fmtDT(t.createdAt)}{t.closedAt ? ` · closed ${fmtDT(t.closedAt)}` : ""}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-1 rounded-md border ${TICKET_STATUS_STYLE[t.status] || TICKET_STATUS_STYLE.open}`}>{t.status}</span>
                  {t.status === "closed" && (
                    <button onClick={() => setTranscriptTicket(t)} title="View transcript" className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 transition-all cursor-pointer"><FileText className="w-3.5 h-3.5" /> Transcript</button>
                  )}
                  {t.channelId && (
                    <a href={`https://discord.com/channels/${GUILD_ID}/${t.channelId}`} target="_blank" rel="noreferrer" title="Open ticket channel in Discord" className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 transition-all"><ExternalLink className="w-3 h-3" /> Discord</a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      <p className="text-zinc-600 text-[11px]">Read-only overview for High Ranks - claim, reply and close tickets in Discord (Management can also close from the web). Directive tickets are Management-only and hidden here.</p>
      {transcriptTicket && <TicketTranscriptModal ticket={transcriptTicket} onClose={() => setTranscriptTicket(null)} />}
    </div>
  );
}

// ─── HIGH RANKS PAGE ───
// Overview: at-a-glance counters pulled from the same endpoints the tabs use,
// so numbers always match what you'd see inside each section.
function OverviewPanel({ onGo }) {
  const [stats, setStats] = useState(null);
  const [err, setErr] = useState(null);

  const load = useCallback(async () => {
    try {
      const r = await apiFetch("/api/highranks/overview");
      const d = await r.json().catch(() => ({}));
      if (d.error) throw new Error(d.error);
      setStats(d);
      setErr(null);
    } catch (e) { setErr(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useAutoRefresh(["highranks", "tickets", "infractions"], load);

  const Tile = ({ label, value, hint, icon: Icon, tone, go }) => (
    <button onClick={go} className={`text-left rounded-2xl border p-4 transition-all cursor-pointer hover:bg-white/[0.04] ${tone || "border-white/10 bg-white/[0.02]"}`}>
      <div className="flex items-center gap-2 text-zinc-400 text-[10px] font-extrabold tracking-widest uppercase"><Icon className="w-3.5 h-3.5" /> {label}</div>
      <p className="text-white text-3xl font-extrabold mt-2 tabular-nums">{value}</p>
      <p className="text-zinc-500 text-xs mt-0.5">{hint}</p>
    </button>
  );

  if (err) return <div className="card p-6"><p className="text-rose-300 text-sm">{err}</p></div>;
  if (!stats) return <p className="text-zinc-500 text-sm italic py-10 text-center">Loading overview...</p>;

  const t = stats.tickets || {};
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Tile label="Apps waiting" value={stats.pendingApplications ?? 0} hint="Pending application review" icon={Medal} tone="border-rose-500/30 bg-rose-500/[0.06]" go={() => onGo("applications")} />
        <Tile label="Tickets open now" value={t.openNow ?? "-"} hint={`${t.pending ?? 0} pending · ${t.openedToday ?? 0} opened today`} icon={TicketIcon} go={() => onGo("tickets")} />
        <Tile label="Flagged staff" value={stats.feedback?.flagged ?? 0} hint={`${stats.feedback?.totalRatings ?? 0} ratings · ${stats.highRankStaff ?? "-"} high ranks`} icon={Star} tone={stats.feedback?.flagged ? "border-amber-500/30 bg-amber-500/[0.06]" : undefined} go={() => onGo("feedback")} />
        <Tile label="Active infractions" value={stats.infractions?.active ?? 0} hint="Active or pending on staff" icon={FileWarning} go={() => onGo("infractions")} />
      </div>
      <div className="card p-5">
        <h3 className="text-white font-bold text-sm">What this page is for</h3>
        <ul className="text-zinc-400 text-sm mt-2 space-y-1.5 list-disc pl-5">
          <li><b className="text-zinc-200">Applications</b> - approve or deny staff applications; approvals assign roles and DM the applicant.</li>
          <li><b className="text-zinc-200">Infractions</b> - log and review staff infractions, with proof required.</li>
          <li><b className="text-zinc-200">Tickets</b> - read-only overview of support tickets (claiming and replying happens in Discord).</li>
          <li><b className="text-zinc-200">Feedback</b> - anonymous ratings of staff from the bot, with low-rated staff flagged.</li>
          <li><b className="text-zinc-200">Handbook</b> - the High Rank procedures Administration keeps up to date.</li>
        </ul>
        <p className="text-zinc-500 text-xs mt-3">Counters refresh when something actually changes - no constant reloading.</p>
      </div>
    </div>
  );
}

function FeedbackPanel() {
  const [staff, setStaff] = useState(null);
  const [flaggedCount, setFlaggedCount] = useState(0);
  const loadFeedback = () => {
    apiFetch("/api/management/feedback").then((r) => r.json()).then((d) => {
      if (d.error) { setStaff([]); return; }
      setStaff(d.staff || []); setFlaggedCount(d.flaggedCount || 0);
    }).catch(() => setStaff([]));
  };
  useEffect(loadFeedback, []);
  useAutoRefresh(["highranks"], loadFeedback, 30000);
  const flagged = (staff || []).filter((s) => s.flagged);
  return (
    <div className="card p-5 mt-6">
      <h2 className="text-white font-extrabold flex items-center gap-2.5 text-lg"><Star className="w-5 h-5 text-amber-300" /> Staff Feedback</h2>
      <p className="text-zinc-500 text-xs mt-1 mb-4">Anonymous ratings from the bot&apos;s /feedback command - submitters are never shown. Flagged staff have 3+ ratings in 30 days averaging 2.5 or lower. Full notes live in Management → Staff Feedback and Member 360.</p>
      {staff === null ? <p className="text-zinc-500 text-sm italic">Loading feedback...</p> : staff.length === 0 ? <p className="text-zinc-600 text-sm italic">No staff feedback yet.</p> : (
        <div className="space-y-4">
          <div>
            <p className="text-rose-300 text-xs font-extrabold uppercase tracking-wider mb-2 flex items-center gap-1.5"><Flag className="w-3.5 h-3.5" /> Flagged ({flaggedCount})</p>
            {flagged.length ? flagged.map((s) => (
              <div key={s.discordId} className="flex flex-wrap items-center gap-3 bg-rose-500/5 border border-rose-500/30 rounded-xl px-4 py-3 mb-2">
                <span className="text-zinc-100 font-bold text-sm flex-1 min-w-[140px]">{s.name}</span>
                <span className="text-rose-300 text-xs font-bold">{s.avg30d !== null && s.avg30d !== undefined ? Number(s.avg30d).toFixed(1) : "-"} / 5 · 30d</span>
                <span className="text-zinc-500 text-xs">{s.count30d} ratings in 30d · {s.count} total</span>
              </div>
            )) : <p className="text-zinc-600 text-sm italic">Nobody is flagged right now.</p>}
          </div>
          <div>
            <p className="text-zinc-400 text-xs font-extrabold uppercase tracking-wider mb-2">All staff with feedback</p>
            <div className="grid sm:grid-cols-2 gap-2">
              {staff.map((s) => (
                <div key={s.discordId} className={`flex items-center gap-2.5 bg-black/40 border rounded-xl px-3.5 py-2.5 ${s.flagged ? "border-rose-500/40" : "border-white/5"}`}>
                  <span className="text-zinc-200 font-semibold text-sm flex-1 truncate">{s.name}</span>
                  <span className="flex items-center gap-0.5 shrink-0">{[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`w-3.5 h-3.5 ${s.avg30d && n <= Math.round(s.avg30d) ? "text-amber-300 fill-amber-300" : "text-zinc-600"}`} />)}</span>
                  <span className="text-zinc-500 text-xs shrink-0">{s.count30d} · 30d</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function HighRanksPage() {
  const [access, setAccess] = useState(null);
  const [section, setSection] = useState("overview");
  const [view, setView] = useState("pending");
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [denyFor, setDenyFor] = useState(null);
  const [denyReason, setDenyReason] = useState("");

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setAccess(!!d.highRankAccess)).catch(() => setAccess(false));
  }, []);

  // Sidebar/page deep-links (/high-ranks#handbook etc.): Next.js swaps
  // #hash via pushState (no hashchange event), so also poll.
  useEffect(() => {
    const VALID = ["overview", "applications", "infractions", "tickets", "feedback", "handbook"];
    let last = null;
    const applyHash = (raw, force) => {
      const h = String(raw ?? (window.location.hash || "").replace("#", ""));
      if (!force && h === last) return;
      last = h;
      if (h && VALID.includes(h)) setSection(h);
    };
    const fromEvent = (e) => applyHash(e?.detail, true);
    const poll = () => applyHash();
    applyHash();
    const iv = setInterval(poll, 300);
    window.addEventListener("hashchange", poll);
    window.addEventListener("pageshow", poll);
    window.addEventListener("aksrp:nav-hash", fromEvent);
    return () => { clearInterval(iv); window.removeEventListener("hashchange", poll); window.removeEventListener("pageshow", poll); window.removeEventListener("aksrp:nav-hash", fromEvent); };
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    apiFetch(`/api/highranks/applications?view=${view}`)
      .then((r) => r.json())
      .then((d) => setApps(Array.isArray(d.applications) ? d.applications : []))
      .catch((e) => { setApps([]); if (view === "pending") notify(e.message, "error"); })
      .finally(() => setLoading(false));
  }, [view]);

  useEffect(() => { if (access && section === "applications") load(); }, [access, load, section]);
  useAutoRefresh(["highranks"], () => { if (access) load(); });

  if (access === null) return <p className="text-zinc-500 text-sm italic py-10 text-center">Checking your access...</p>;

  if (!access) {
    return (
      <div className="card p-10 text-center max-w-lg mx-auto mt-10">
        <Lock className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
        <h3 className="text-white font-extrabold">High Ranks only</h3>
        <p className="text-zinc-500 text-sm mt-1.5">Application review, infractions and the ticket overview require your Discord role to be at or above the High Rank role - the same gate the bot uses.</p>
      </div>
    );
  }

  const decide = async (app, decision) => {
    const reason = decision === "deny" ? denyReason.trim() : "";
    if (decision === "deny" && reason.length < 3) { notify("A denial reason (at least 3 characters) is required.", "error"); return; }
    if (decision === "approve" && !(await confirmAction({ title: "Approve this application?", message: `Approve ${app.applicantName || app.applicantId}'s ${app.typeLabel}? They'll receive the role(s) and a result DM, and the result will post in the applications channel.`, confirmText: "Approve application" }))) return;
    setBusyId(app.id);
    try {
      const r = await apiFetch(`/api/highranks/applications/${encodeURIComponent(app.id)}/decide`, { method: "POST", body: JSON.stringify({ decision, reason: reason || undefined }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.success !== false) {
        notify(decision === "approve" ? "Application approved - roles assigned and applicant DMed." : "Application denied - applicant DMed with the reason.");
        if (d.editWarning) notify("Note: the Discord review message could not be updated.", "error");
        setDenyFor(null); setDenyReason(""); load();
      } else notify(d.error || "Decision failed.", "error");
    } catch (e) { notify(e.message, "error"); }
    finally { setBusyId(null); }
  };

  const sectionBtn = (id, label, Icon) => (
    <button onClick={() => setSection(id)} className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer inline-flex items-center gap-1.5 ${section === id ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10"}`}><Icon className="w-3.5 h-3.5" /> {label}</button>
  );

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-2xl font-extrabold text-white flex items-center gap-2.5"><Medal className="w-6 h-6 text-rose-400" /> High Ranks</h2>
          <p className="text-zinc-500 text-sm mt-1.5">Application review, staff infractions and a ticket overview - gated by your Discord role being at or above High Rank, exactly like the bot.</p>
        </div>
        {section === "applications" && (
          <button onClick={load} disabled={loading} className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer"><RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh</button>
        )}
      </div>

      <div className="flex gap-1.5 flex-wrap">
        {sectionBtn("overview", "Overview", Gauge)}
        {sectionBtn("applications", "Applications", Medal)}
        {sectionBtn("infractions", "Infractions", FileWarning)}
        {sectionBtn("tickets", "Tickets", TicketIcon)}
        {sectionBtn("feedback", "Feedback", Star)}
        {sectionBtn("handbook", "Handbook", BookOpen)}
      </div>

      {section === "overview" && <OverviewPanel onGo={setSection} />}
      {section === "infractions" && <InfractionsPanel />}
      {section === "tickets" && <TicketsPanel />}
      {section === "feedback" && <FeedbackPanel />}
      {section === "handbook" && <HandbookSection area="highranks" heading="High Ranks Handbook" description="High Rank handbooks - created and edited by Administration, readable by everyone with High Rank access." />}

      {section === "applications" && (
        <>
          <div className="flex gap-1.5">
            <button onClick={() => setView("pending")} className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${view === "pending" ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10"}`}>Pending review</button>
            <button onClick={() => setView("recent")} className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${view === "recent" ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10"}`}>Recent decisions</button>
          </div>

          {loading ? <p className="text-zinc-500 text-sm italic py-10 text-center">Loading applications...</p>
            : apps.length === 0 ? <p className="text-zinc-500 text-sm italic py-10 text-center">{view === "pending" ? "No applications waiting for review." : "No reviewed applications yet."}</p>
            : (
              <div className="space-y-4">
                {apps.map((a) => (
                  <div key={a.id} className="card p-5">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="min-w-0">
                        <p className="text-sm">
                          <span className="text-white font-extrabold">{a.applicantName || a.applicantId}</span>{" "}
                          <span className="text-zinc-500 font-mono text-xs">{a.applicantId}</span>
                        </p>
                        <p className="text-xs text-zinc-400 mt-1">
                          {a.typeLabel} · submitted {fmtD(a.submittedAt)}
                          {a.verifiedRoblox && <span className="text-emerald-300 inline-flex items-center gap-1 ml-2"><BadgeCheck className="w-3.5 h-3.5" /> Roblox verified</span>}
                          {view === "recent" && a.decision && <span className={`ml-2 font-bold ${a.decision === "approved" ? "text-emerald-300" : "text-rose-300"}`}>{a.decision}</span>}
                        </p>
                      </div>
                      {view === "pending" && (
                        <div className="flex gap-2 shrink-0">
                          <button disabled={busyId === a.id} onClick={() => decide(a, "approve")} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-600/15 text-emerald-300 border border-emerald-600/25 hover:bg-emerald-600/25 transition-all disabled:opacity-50 cursor-pointer">Approve</button>
                          <button disabled={busyId === a.id} onClick={() => { setDenyFor(denyFor === a.id ? null : a.id); setDenyReason(""); }} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-rose-600/15 text-rose-300 border border-rose-600/25 hover:bg-rose-600/25 transition-all disabled:opacity-50 cursor-pointer">Deny</button>
                        </div>
                      )}
                    </div>

                    <div className="bg-black/40 border border-white/5 rounded-xl p-4 mt-3.5">
                      <EntryList obj={a.answers} />
                    </div>
                    {a.screening && (
                      <div className="mt-3">
                        <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest mb-1.5">Screening checks</p>
                        <EntryList obj={a.screening} />
                      </div>
                    )}
                    {view === "recent" && a.reviewReason && <p className="text-xs text-zinc-400 mt-3">Reason: <span className="text-zinc-200">{a.reviewReason}</span> · reviewed {fmtD(a.reviewedAt)}</p>}

                    {denyFor === a.id && (
                      <div className="flex gap-2 mt-3.5">
                        <input value={denyReason} onChange={(e) => setDenyReason(e.target.value)} placeholder="Denial reason (required, at least 3 characters) - sent to the applicant" className={INPUT} />
                        <button disabled={busyId === a.id || denyReason.trim().length < 3} onClick={() => decide(a, "deny")} className="text-xs font-bold px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white shrink-0 disabled:opacity-50 cursor-pointer">Confirm deny</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
        </>
      )}
    </div>
  );
}
