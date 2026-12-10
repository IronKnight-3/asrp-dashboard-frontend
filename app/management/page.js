"use client";
import { useState, useEffect, useMemo } from "react";
import {
  LayoutDashboard, Clock, Users, FileWarning, Target, FileText,
  RefreshCw, Server, Shield, Square, Save, Plus, X, CheckCircle,
  Pencil, MessageSquare, ExternalLink, Ticket as TicketIcon
} from "lucide-react";
import { apiFetch } from "@/lib/api";

const BASE_BTN = "inline-flex items-center justify-center gap-2 font-bold transition-all duration-200 ease-out active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";
const BTN_PRIMARY = `${BASE_BTN} bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/30 hover:scale-[1.02]`;
const BTN_GHOST = `${BASE_BTN} bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800`;
const BTN_DANGER_SOFT = `${BASE_BTN} bg-rose-600/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-600/30`;
const BTN_SUCCESS_SOFT = `${BASE_BTN} bg-emerald-600/10 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-600/30`;
const BTN_DISCORD = `${BASE_BTN} bg-[#5865F2]/10 hover:bg-[#5865F2] text-[#5865F2] hover:text-white border border-[#5865F2]/30`;
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";

const TABS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "tickets", label: "Tickets", icon: TicketIcon },
  { id: "duty", label: "Duty", icon: Clock },
  { id: "staff", label: "Staff", icon: Users },
  { id: "infractions", label: "Infractions", icon: FileWarning },
  { id: "quotas", label: "Quotas", icon: Target },
  { id: "audit", label: "Audit", icon: FileText },
];

// You'll need your actual Discord Guild ID here to make the jump links work
const GUILD_ID = "1459609014475166024"; 

function fmtDuration(ms) {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function ManagementPage() {
  const [tab, setTab] = useState("overview");
  const [role, setRole] = useState(null);

  useEffect(() => { fetch("/api/auth/me").then(r => r.json()).then(d => setRole(d.role)).catch(() => {}); }, []);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap gap-2 bg-[#18181b] border border-zinc-800/80 rounded-2xl p-2 shadow-xl shadow-black/20">
        {TABS.map(t => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button key={t.id} onClick={() => setTab(t.id)} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all duration-200 active:scale-[0.97] ${active ? "bg-rose-600 text-white shadow-lg shadow-rose-900/40" : "text-zinc-400 hover:text-white hover:bg-zinc-800"}`}>
              <Icon className="w-4 h-4" />{t.label}
            </button>
          );
        })}
      </div>

      {role && !["management", "ownership"].includes(role) ? (
        <div className="bg-rose-500/10 border border-rose-500/20 rounded-2xl p-8 text-rose-400 font-bold text-center">Management access required.</div>
      ) : (
        <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-6 min-h-[500px]">
          {tab === "overview" && <OverviewTab />}
          {tab === "tickets" && <TicketsTab />}
          {tab === "duty" && <DutyTab />}
          {tab === "staff" && <StaffTab />}
          {tab === "infractions" && <InfractionsTab />}
          {tab === "quotas" && <QuotasTab />}
          {tab === "audit" && <AuditTab />}
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// TICKETS TAB
// ════════════════════════════════════════════════════════════════
function TicketsTab() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiFetch("/api/management/tickets")
      .then(r => r.json())
      .then(setTickets)
      .catch(e => alert(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); const i = setInterval(load, 30000); return () => clearInterval(i); }, []);

  const statusColor = {
    open: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    claimed: "bg-purple-500/10 text-purple-400 border-purple-500/20",
    pending: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-white font-bold text-lg flex items-center gap-2">
          <TicketIcon className="w-5 h-5 text-blue-400" /> 
          Open Tickets ({tickets.length})
        </h2>
        <button onClick={load} disabled={loading} className={`${BTN_GHOST} p-2 rounded-xl`}>
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {loading && tickets.length === 0 ? (
        <p className="text-zinc-500 text-sm text-center py-10 animate-pulse">Loading tickets…</p>
      ) : tickets.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-zinc-800 rounded-xl">
          <TicketIcon className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
          <p className="text-zinc-500 text-sm italic">No open tickets right now.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {tickets.map(t => (
            <div key={t._id || t.channelId} className="bg-[#09090b] border border-zinc-800 rounded-xl p-4 flex flex-col hover:border-zinc-700 transition-colors group">
              
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase tracking-wider ${statusColor[t.status] || statusColor.open}`}>
                      {t.status || 'Open'}
                    </span>
                    {t.ticketNumber && <span className="text-zinc-500 text-xs font-mono">#{t.ticketNumber}</span>}
                  </div>
                  <p className="text-white font-bold text-sm truncate">
                    {/* Fallback to ticket topic/reason if available */}
                    {t.topic || t.reason || `Ticket Channel`}
                  </p>
                </div>
                
                {/* Jump to Discord Link */}
                {t.channelId && (
                  <a 
                    href={`https://discord.com/channels/${GUILD_ID}/${t.channelId}`} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className={`${BTN_DISCORD} text-xs px-3 py-1.5 rounded-lg shrink-0`}
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Jump
                  </a>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 mt-auto pt-3 border-t border-zinc-800/50 text-xs">
                <div>
                  <p className="text-zinc-500 font-bold uppercase tracking-wider mb-0.5">Opened By</p>
                  <p className="text-zinc-300 truncate font-mono">{t.userId || t.creatorId || 'Unknown'}</p>
                </div>
                <div>
                  <p className="text-zinc-500 font-bold uppercase tracking-wider mb-0.5">Claimed By</p>
                  <p className={`truncate font-mono ${t.claimedBy ? 'text-purple-400 font-bold' : 'text-zinc-600 italic'}`}>
                    {t.claimedBy || 'Unclaimed'}
                  </p>
                </div>
              </div>

            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// OVERVIEW
// ════════════════════════════════════════════════════════════════
function OverviewTab() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = () => { setLoading(true); apiFetch("/api/management/overview").then(r => r.json()).then(setData).catch(e => alert(e.message)).finally(() => setLoading(false)); };
  useEffect(load, []);

  if (!data) return <div className="text-zinc-500 text-sm text-center py-10">Loading overview…</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-end"><button onClick={load} disabled={loading} className={`${BTN_GHOST} px-4 py-2 rounded-xl text-xs`}><RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Refresh</button></div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Open Tickets", value: data.openTickets, color: "text-rose-400" },
          { label: "On Duty", value: data.onDuty, color: "text-emerald-400" },
          { label: "On Break", value: data.onBreak, color: "text-amber-400" },
          { label: "Pending LOA", value: data.pendingLOA, color: "text-blue-400" },
          { label: "Pending BOLO", value: data.pendingBOLO, color: "text-orange-400" },
          { label: "Open Infractions", value: data.activeInfractions, color: "text-rose-400" },
          { label: "Punishments Today", value: data.todayPunishments, color: "text-purple-400" },
        ].map(c => (
          <div key={c.label} className="bg-[#09090b] border border-zinc-800 rounded-xl p-5 hover:border-zinc-700 transition-colors">
            <p className="text-zinc-500 text-[10px] uppercase tracking-widest font-bold">{c.label}</p>
            <p className={`${c.color} text-3xl font-extrabold mt-1 tabular-nums`}>{c.value ?? "—"}</p>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data.erlc && (
          <div className="bg-[#09090b] border border-zinc-800 rounded-xl p-5 hover:border-zinc-700 transition-colors">
            <div className="flex items-center gap-2 mb-4"><Server className="w-5 h-5 text-rose-500" /><h3 className="text-white font-bold">ER:LC</h3><span className={`ml-auto text-xs px-2.5 py-1 rounded-md font-bold ${data.erlc.isOnline ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"}`}>{data.erlc.isOnline ? "ONLINE" : "OFFLINE"}</span></div>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Players</p><p className="text-white text-xl font-bold">{data.erlc.players}<span className="text-zinc-500 text-xs">/{data.erlc.maxPlayers}</span></p></div>
              <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Queue</p><p className="text-white text-xl font-bold">{data.erlc.queue}</p></div>
              <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Staff</p><p className="text-white text-xl font-bold">{data.erlc.staff}</p></div>
            </div>
          </div>
        )}
        {data.discord && (
          <div className="bg-[#09090b] border border-zinc-800 rounded-xl p-5 hover:border-zinc-700 transition-colors">
            <div className="flex items-center gap-2 mb-4"><Shield className="w-5 h-5 text-indigo-500" /><h3 className="text-white font-bold">Discord</h3></div>
            <div className="grid grid-cols-2 gap-3 text-center">
              <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Members</p><p className="text-white text-2xl font-extrabold">{data.discord.memberCount}</p></div>
              <div><p className="text-zinc-500 text-[10px] uppercase font-bold">Online</p><p className="text-emerald-400 text-2xl font-extrabold">{data.discord.onlineCount}</p></div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// DUTY
// ════════════════════════════════════════════════════════════════
function DutyTab() {
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = () => { setLoading(true); apiFetch("/api/management/shifts/active").then(r => r.json()).then(setShifts).catch(e => alert(e.message)).finally(() => setLoading(false)); };
  useEffect(() => { load(); const i = setInterval(load, 15000); return () => clearInterval(i); }, []);

  const forceEnd = async (id) => {
    const reason = prompt("Reason for force-end?") || "Force ended by management";
    try {
      const r = await apiFetch(`/api/management/shifts/${id}/force-end`, { method: "POST", body: JSON.stringify({ reason }) });
      const d = await r.json(); if (d.success) load(); else alert(d.error);
    } catch (e) { alert(e.message); }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-white font-bold text-lg flex items-center gap-2"><Clock className="w-5 h-5 text-blue-400" /> Active Shifts ({shifts.length})</h2>
        <button onClick={load} disabled={loading} className={`${BTN_GHOST} p-2 rounded-xl`}><RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /></button>
      </div>
      {shifts.length === 0 ? <p className="text-zinc-500 text-sm italic py-10 text-center border border-dashed border-zinc-800 rounded-xl">No one is on duty.</p> : (
        <div className="space-y-3">
          {shifts.map(s => (
            <div key={s._id} className="bg-[#09090b] border border-zinc-800 rounded-xl p-4 flex items-center justify-between gap-4 hover:border-zinc-700 transition-colors">
              <div><p className="text-white text-sm font-bold">{s.robloxUsername || s.discordId}</p><p className="text-zinc-500 text-xs mt-1"><span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase mr-2 ${s.status === "break" ? "bg-amber-500/10 text-amber-400" : "bg-emerald-500/10 text-emerald-400"}`}>{s.status === "break" ? "Break" : "On Duty"}</span>{fmtDuration(Date.now() - new Date(s.startedAt).getTime())}</p></div>
              <div className="flex gap-2">
                <button onClick={() => setEditing(s)} className={`${BTN_GHOST} text-xs px-3 py-2 rounded-lg`}><Pencil className="w-3.5 h-3.5" /> Edit</button>
                <button onClick={() => forceEnd(s._id)} className={`${BTN_DANGER_SOFT} text-xs px-3 py-2 rounded-lg`}><Square className="w-3.5 h-3.5" /> Force end</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {editing && <ShiftEditModal shift={editing} onClose={() => setEditing(null)} onSaved={load} />}
    </div>
  );
}

function ShiftEditModal({ shift, onClose, onSaved }) {
  const [startedAt, setStartedAt] = useState(new Date(shift.startedAt).toISOString().slice(0, 16));
  const [endedAt, setEndedAt] = useState(shift.endedAt ? new Date(shift.endedAt).toISOString().slice(0, 16) : "");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const body = { reason };
      if (startedAt) body.startedAt = new Date(startedAt).toISOString();
      if (endedAt) body.endedAt = new Date(endedAt).toISOString();
      const r = await apiFetch(`/api/management/shifts/${shift._id}`, { method: "PATCH", body: JSON.stringify(body) });
      const d = await r.json(); if (d.success) { onSaved(); onClose(); } else alert(d.error);
    } catch (e) { alert(e.message); }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in" onClick={onClose}>
      <div className="bg-[#18181b] border border-zinc-800 rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5"><h3 className="text-white font-bold">Edit Shift</h3><button onClick={onClose} className={`${BTN_GHOST} p-1.5 rounded-md`}><X className="w-4 h-4" /></button></div>
        <div className="space-y-4">
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Started at</label><input type="datetime-local" value={startedAt} onChange={e => setStartedAt(e.target.value)} className={INPUT} /></div>
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Ended at</label><input type="datetime-local" value={endedAt} onChange={e => setEndedAt(e.target.value)} className={INPUT} /></div>
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Reason</label><input value={reason} onChange={e => setReason(e.target.value)} placeholder="Optional" className={INPUT} /></div>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className={`${BTN_GHOST} flex-1 py-2.5 rounded-xl text-sm`}>Cancel</button>
          <button onClick={save} disabled={saving} className={`${BTN_PRIMARY} flex-1 py-2.5 rounded-xl text-sm`}><Save className="w-4 h-4" />{saving ? "Saving…" : "Save"}</button>
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// STAFF
// ════════════════════════════════════════════════════════════════
function StaffTab() {
  const [staff, setStaff] = useState([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => { apiFetch("/api/management/staff").then(r => r.json()).then(setStaff).catch(e => alert(e.message)).finally(() => setLoading(false)); }, []);
  const filtered = useMemo(() => staff.filter(s => s.username.toLowerCase().includes(q.toLowerCase()) || s.role.toLowerCase().includes(q.toLowerCase())), [staff, q]);

  const rankColors = { ownership: "bg-purple-500/10 text-purple-400 border-purple-500/20", management: "bg-rose-500/10 text-rose-400 border-rose-500/20", internal_affairs: "bg-orange-500/10 text-orange-400 border-orange-500/20", administration: "bg-amber-500/10 text-amber-400 border-amber-500/20", moderation: "bg-blue-500/10 text-blue-400 border-blue-500/20" };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <h2 className="text-white font-bold text-lg flex items-center gap-2"><Users className="w-5 h-5 text-indigo-400" /> Staff Team ({staff.length})</h2>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name or rank…" className={`${INPUT} w-64`} />
      </div>
      {loading ? <p className="text-zinc-500 text-sm text-center py-10">Loading team…</p> : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map(s => (
            <div key={s.discordId} className="bg-[#09090b] border border-zinc-800 rounded-xl p-3 flex items-center gap-3 hover:border-zinc-700 transition-colors group">
              {s.avatar ? <img src={`https://cdn.discordapp.com/avatars/${s.discordId}/${s.avatar}.png`} className="w-10 h-10 rounded-lg border border-zinc-800" alt="" /> : <div className="w-10 h-10 rounded-lg bg-zinc-800 border border-zinc-700 flex items-center justify-center text-xs text-zinc-400 font-bold">{s.username[0]}</div>}
              <div className="flex-1 min-w-0"><p className="text-white text-sm font-bold truncate group-hover:text-rose-400 transition-colors">{s.username}</p><p className="text-zinc-500 text-xs font-mono">{s.discordId}</p></div>
              <span className={`text-[10px] px-2.5 py-1 rounded-md border font-bold uppercase tracking-wider ${rankColors[s.role] || "bg-zinc-800 text-zinc-300 border-zinc-700"}`}>{s.role.replace("_", " ")}</span>
            </div>
          ))}
          {filtered.length === 0 && <p className="text-zinc-500 text-sm italic text-center col-span-2 py-10">No matching staff.</p>}
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// INFRACTIONS
// ════════════════════════════════════════════════════════════════
function InfractionsTab() {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [creating, setCreating] = useState(false);

  const load = () => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (statusFilter) params.set("status", statusFilter);
    apiFetch(`/api/management/infractions?${params}`).then(r => r.json()).then(setRows).catch(e => alert(e.message));
  };
  useEffect(load, [q, statusFilter]);

  const updateStatus = async (id, status) => {
    try { const r = await apiFetch(`/api/management/infractions/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }); const d = await r.json(); if (d.success) load(); else alert(d.error); } catch (e) { alert(e.message); }
  };

  const severityColor = { high: "bg-rose-500/10 text-rose-400 border-rose-500/20", medium: "bg-amber-500/10 text-amber-400 border-amber-500/20", low: "bg-blue-500/10 text-blue-400 border-blue-500/20" };
  const statusColor = { open: "bg-rose-500/10 text-rose-400 border-rose-500/20", resolved: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20", archived: "bg-zinc-800 text-zinc-400 border-zinc-700" };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <h2 className="text-white font-bold text-lg flex items-center gap-2"><FileWarning className="w-5 h-5 text-orange-400" /> Infractions ({rows.length})</h2>
        <div className="flex flex-wrap gap-2">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search…" className={`${INPUT} w-48`} />
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className={`${INPUT} w-32`}><option value="">All</option><option value="open">Open</option><option value="resolved">Resolved</option><option value="archived">Archived</option></select>
          <button onClick={() => setCreating(true)} className={`${BTN_PRIMARY} px-4 py-2 rounded-xl text-sm`}><Plus className="w-4 h-4" /> New</button>
        </div>
      </div>
      <div className="space-y-3">
        {rows.length === 0 ? <p className="text-zinc-500 text-sm italic text-center py-10 border border-dashed border-zinc-800 rounded-xl">No infractions.</p> : rows.map(r => (
          <div key={r._id} className="bg-[#09090b] border border-zinc-800 rounded-xl p-4 hover:border-zinc-700 transition-colors">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex flex-wrap items-center gap-2"><span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${severityColor[r.severity] || severityColor.low}`}>{r.severity || "low"}</span><span className="text-white text-sm font-bold">{r.staffName || r.staffId}</span><span className="text-zinc-500 text-xs">· {r.type}</span></div>
              <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase border ${statusColor[r.status]}`}>{r.status}</span>
            </div>
            <p className="text-zinc-400 text-sm mb-3">{r.reason}</p>
            <div className="flex items-center justify-between gap-2">
              <p className="text-zinc-600 text-[10px]">{new Date(r.createdAt).toLocaleString()} · by {r.issuedBy}</p>
              {r.status === "open" && <button onClick={() => updateStatus(r._id, "resolved")} className={`${BTN_SUCCESS_SOFT} text-xs px-3 py-1.5 rounded-lg`}><CheckCircle className="w-3.5 h-3.5" /> Resolve</button>}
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
  const [form, setForm] = useState({ staffId: "", staffName: "", type: "warning", reason: "", severity: "low", evidenceUrls: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => { apiFetch("/api/management/staff").then(r => r.json()).then(setStaffList).catch(() => {}); }, []);

  const save = async () => {
    setSaving(true);
    try {
      const body = { ...form, evidenceUrls: form.evidenceUrls.split(/[\s,]+/).filter(Boolean) };
      const r = await apiFetch("/api/management/infractions", { method: "POST", body: JSON.stringify(body) });
      const d = await r.json(); if (d.success) { onCreated(); onClose(); } else alert(d.error);
    } catch (e) { alert(e.message); }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in" onClick={onClose}>
      <div className="bg-[#18181b] border border-zinc-800 rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5"><h3 className="text-white font-bold">New Infraction</h3><button onClick={onClose} className={`${BTN_GHOST} p-1.5 rounded-md`}><X className="w-4 h-4" /></button></div>
        <div className="space-y-4">
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Staff member</label><select value={form.staffId} onChange={e => { const s = staffList.find(x => x.discordId === e.target.value); setForm({ ...form, staffId: e.target.value, staffName: s?.username || "" }); }} className={INPUT}><option value="">Select…</option>{staffList.map(s => <option key={s.discordId} value={s.discordId}>{s.username} ({s.role})</option>)}</select></div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="text-zinc-400 text-xs font-bold block mb-2">Type</label><select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })} className={INPUT}><option value="warning">Warning</option><option value="strike">Strike</option><option value="termination">Termination</option><option value="other">Other</option></select></div>
            <div><label className="text-zinc-400 text-xs font-bold block mb-2">Severity</label><select value={form.severity} onChange={e => setForm({ ...form, severity: e.target.value })} className={INPUT}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></div>
          </div>
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Reason</label><textarea value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} className={`${INPUT} h-24`} /></div>
          <div><label className="text-zinc-400 text-xs font-bold block mb-2">Evidence URLs</label><input value={form.evidenceUrls} onChange={e => setForm({ ...form, evidenceUrls: e.target.value })} placeholder="Comma separated" className={INPUT} /></div>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onClose} className={`${BTN_GHOST} flex-1 py-2.5 rounded-xl text-sm`}>Cancel</button>
          <button onClick={save} disabled={saving || !form.staffId || !form.reason} className={`${BTN_PRIMARY} flex-1 py-2.5 rounded-xl text-sm`}><Save className="w-4 h-4" />{saving ? "Saving…" : "Create"}</button>
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// QUOTAS
// ════════════════════════════════════════════════════════════════
function QuotasTab() {
  const [period, setPeriod] = useState("weekly");
  const [data, setData] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editingTarget, setEditingTarget] = useState("");

  const load = () => { apiFetch(`/api/management/quotas?period=${period}`).then(r => r.json()).then(setData).catch(e => alert(e.message)); };
  useEffect(load, [period]);

  const saveTarget = async (discordId) => {
    try { const r = await apiFetch(`/api/management/quotas/${discordId}`, { method: "PATCH", body: JSON.stringify({ targetMinutes: parseInt(editingTarget) }) }); const d = await r.json(); if (d.success) { setEditingId(null); load(); } else alert(d.error); } catch (e) { alert(e.message); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
        <h2 className="text-white font-bold text-lg flex items-center gap-2"><Target className="w-5 h-5 text-emerald-400" /> Quotas</h2>
        <div className="flex gap-1 bg-[#09090b] p-1 rounded-xl border border-zinc-800">{[ "daily", "weekly", "monthly" ].map(p => (<button key={p} onClick={() => setPeriod(p)} className={`text-xs px-4 py-1.5 rounded-lg font-bold uppercase tracking-wider transition-all ${period === p ? "bg-rose-600 text-white shadow-md" : "text-zinc-400 hover:text-white hover:bg-zinc-800"}`}>{p}</button>))}</div>
      </div>
      {!data ? <p className="text-zinc-500 text-sm text-center py-10">Loading…</p> : (
        <div className="space-y-3">
          {data.quotas.length === 0 && <p className="text-zinc-500 text-sm italic text-center py-10 border border-dashed border-zinc-800 rounded-xl">No completed shifts this period.</p>}
          {data.quotas.map(q => (
            <div key={q.discordId} className="bg-[#09090b] border border-zinc-800 rounded-xl p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <p className="text-white text-sm font-bold font-mono">{q.discordId}</p>
                {editingId === q.discordId ? (
                  <div className="flex gap-2"><input value={editingTarget} onChange={e => setEditingTarget(e.target.value)} type="number" className="bg-[#18181b] border border-zinc-700 rounded-lg px-2 py-1 text-white text-xs w-20 focus:outline-none focus:border-rose-500" /><button onClick={() => saveTarget(q.discordId)} className={`${BTN_PRIMARY} text-xs px-3 py-1 rounded-md`}>Save</button><button onClick={() => setEditingId(null)} className={`${BTN_GHOST} text-xs px-3 py-1 rounded-md`}>Cancel</button></div>
                ) : <button onClick={() => { setEditingId(q.discordId); setEditingTarget(String(q.targetMinutes)); }} className="text-xs text-zinc-400 hover:text-white flex items-center gap-1.5 transition-colors">Target: {q.targetMinutes}m <Pencil className="w-3 h-3" /></button>}
              </div>
              <div className="w-full bg-[#18181b] rounded-full h-2.5 mb-2 overflow-hidden border border-zinc-800"><div className={`h-full rounded-full transition-all duration-500 ${q.percent >= 100 ? "bg-emerald-500" : q.percent >= 50 ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: `${q.percent}%` }} /></div>
              <p className="text-zinc-500 text-xs">{q.completedMinutes}m / {q.targetMinutes}m · <span className={q.percent >= 100 ? "text-emerald-400 font-bold" : "text-zinc-400"}>{q.percent}%</span> · {q.shifts} shifts</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════
// AUDIT
// ════════════════════════════════════════════════════════════════
function AuditTab() {
  const [logs, setLogs] = useState([]);
  useEffect(() => { apiFetch("/api/management/audit?limit=200").then(r => r.json()).then(setLogs).catch(e => alert(e.message)); }, []);
  return (
    <div>
      <h2 className="text-white font-bold text-lg flex items-center gap-2 mb-6"><FileText className="w-5 h-5 text-purple-400" /> Audit Log ({logs.length})</h2>
      <div className="space-y-2">
        {logs.map(l => (
          <div key={l._id} className="bg-[#09090b] border border-zinc-800 rounded-lg p-3 text-xs hover:border-zinc-700 transition-colors">
            <div className="flex items-center justify-between mb-1"><span className="text-purple-400 font-mono font-bold">{l.action}</span><span className="text-zinc-600">{new Date(l.timestamp).toLocaleString()}</span></div>
            <p className="text-zinc-400"><span className="text-white font-semibold">{l.actorId}</span><span className="text-zinc-600 mx-1">→</span>{l.targetType}:{l.targetId}</p>
          </div>
        ))}
        {logs.length === 0 && <p className="text-zinc-500 text-sm italic text-center py-10">No actions logged.</p>}
      </div>
    </div>
  );
}