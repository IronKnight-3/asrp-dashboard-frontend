"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Play, Square, Pause, CalendarOff, Zap, Search, Send, AlertTriangle, Shield, Check, X, FileWarning, Server, Users, Clock } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function StaffPage() {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [shift, setShift] = useState(null);
  const [logs, setLogs] = useState([]);
  const [bolos, setBolos] = useState([]);
  const [erlcStats, setErlcStats] = useState(null);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("punish");
  const [form, setForm] = useState({ user: "", reason: "", action: "warn" });
  const [boloForm, setBoloForm] = useState({ user: "", reason: "" });
  const [loading, setLoading] = useState(false);

  const hasAdminAccess = role && ['administration', 'internal_affairs', 'management', 'ownership'].includes(role);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        setUser(data.user);
        setRole(data.role);
        if (['administration', 'internal_affairs', 'management', 'ownership'].includes(data.role)) fetchBolos();
      })
      .catch(() => {});
    fetchShift(); fetchLogs(); fetchErlcStats();
    const i = setInterval(fetchShift, 15000);
    return () => clearInterval(i);
  }, []);

  const fetchShift = () => apiFetch('/api/staff/shift/me').then((r) => r.json()).then((d) => setShift(d.shift)).catch(() => {});
  const fetchLogs = () => apiFetch('/api/erlc/punishments').then((r) => r.json()).then(setLogs).catch(() => {});
  const fetchBolos = () => apiFetch('/api/management/bolo/pending').then((r) => r.json()).then(setBolos).catch(() => {});
  const fetchErlcStats = () => apiFetch('/api/admin/session/status').then((r) => r.json()).then(setErlcStats).catch(() => {});

  const shiftAction = async (a) => {
    setLoading(true);
    try {
      await apiFetch(`/api/staff/shift/${a}`, { method: "POST" });
    } catch (err) {
      alert(err.message);
    } finally {
      // FIXED: ALWAYS refresh the shift state, even if the request failed
      await fetchShift();
      setLoading(false);
    }
  };

  const submitPunish = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch('/api/erlc/punish', { method: "POST", body: JSON.stringify({ targetUsername: form.user, action: form.action, reason: form.reason }) });
      const data = await res.json();
      if (data.success) { setForm({ user: "", reason: "", action: "warn" }); fetchLogs(); alert("Punishment logged!"); } 
      else { alert(`Error: ${data.error}`); }
    } catch (err) { alert(err.message); }
    setLoading(false);
  };

  const submitBolo = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch('/api/erlc/bolo', { method: "POST", body: JSON.stringify({ targetUsername: boloForm.user, reason: boloForm.reason }) });
      const data = await res.json();
      if (data.success) { setBoloForm({ user: "", reason: "" }); fetchLogs(); if (hasAdminAccess) fetchBolos(); alert("BOLO created!"); } 
      else { alert(`Error: ${data.error}`); }
    } catch (err) { alert(err.message); }
    setLoading(false);
  };

  const boloAction = async (punishmentId, action) => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/management/bolo/${punishmentId}/${action}`, { method: "POST" });
      const data = await res.json();
      if (data.success) { fetchBolos(); fetchLogs(); alert(`BOLO ${action}d!`); } 
      else { alert(`Error: ${data.error}`); }
    } catch (err) { alert(err.message); }
    setLoading(false);
  };

  const requestStaffHelp = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/staff/request', { method: 'POST' });
      const data = await res.json();
      if (data.success) alert("Staff request sent!");
      else alert(`Error: ${data.error}`);
    } catch (err) { alert(err.message); }
    setLoading(false);
  };

  const filtered = logs.filter((l) => l.robloxUsername?.toLowerCase().includes(search.toLowerCase()));
  const onDuty = shift && shift.status === "active";
  const onBreak = shift && shift.status === "break";

  return (
    <div className="space-y-6">
      {/* ER:LC Server Info Bar */}
      {erlcStats && (
        <div className="bg-[#141414] border border-gray-800 rounded-xl p-5">
          <div className="flex items-center gap-3 mb-4">
            <Server className="w-5 h-5 text-red-500" />
            <h3 className="text-white font-bold text-lg">ER:LC Server</h3>
            <span className={`ml-auto px-3 py-1 rounded-md text-xs font-bold ${erlcStats.isOnline ? "bg-green-900/50 text-green-400 border border-green-800" : "bg-red-900/50 text-red-400 border border-red-800"}`}>
              {erlcStats.isOnline ? "ONLINE" : "OFFLINE"}
            </span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-[#0a0a0a] p-3 rounded-lg border border-gray-800">
              <div className="flex items-center gap-2 text-gray-400 text-xs mb-1"><Users className="w-3 h-3" /> Players</div>
              <p className="text-white font-bold text-xl">{erlcStats.players}<span className="text-gray-500 text-sm">/{erlcStats.maxPlayers}</span></p>
            </div>
            <div className="bg-[#0a0a0a] p-3 rounded-lg border border-gray-800">
              <div className="flex items-center gap-2 text-gray-400 text-xs mb-1"><Clock className="w-3 h-3" /> Queue</div>
              <p className="text-white font-bold text-xl">{erlcStats.queue}</p>
            </div>
            <div className="bg-[#0a0a0a] p-3 rounded-lg border border-gray-800">
              <div className="flex items-center gap-2 text-gray-400 text-xs mb-1"><Shield className="w-3 h-3" /> Staff</div>
              <p className="text-white font-bold text-xl">{erlcStats.staff}</p>
            </div>
            <div className="bg-[#0a0a0a] p-3 rounded-lg border border-gray-800">
              <div className="flex items-center gap-2 text-gray-400 text-xs mb-1"><Server className="w-3 h-3" /> Join Code</div>
              <p className="text-red-500 font-bold text-xl font-mono">{erlcStats.joinCode}</p>
            </div>
          </div>
        </div>
      )}

      {/* Main Grid: Stacks on mobile, 3 columns on large screens */}
      <div className="grid grid-cols-1 xl:grid-cols-[280px_1fr_320px] gap-6">
        
        {/* LEFT COLUMN: Profile + Shift + Toolbox */}
        <div className="space-y-6">
          {/* Profile Card */}
          <div className="bg-[#141414] border border-gray-800 rounded-xl p-4 flex items-center gap-3">
            {user?.avatar && <img src={`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`} className="w-12 h-12 rounded-full border-2 border-gray-700" alt="" />}
            <div className="min-w-0 flex-1">
              <p className="text-white font-bold text-sm truncate">{user?.global_name || user?.username}</p>
              <span className={`text-xs font-medium ${onDuty ? "text-green-500" : onBreak ? "text-yellow-500" : "text-red-500"}`}>
                ● {onDuty ? "On Duty" : onBreak ? "On Break" : "Offline"}
              </span>
            </div>
          </div>

          {/* Shift Controls */}
          <div className="bg-[#141414] border border-gray-800 rounded-xl p-5">
            <p className="text-gray-400 text-xs font-bold uppercase mb-3 tracking-wider">Shift Controls</p>
            {!shift && (
              <button onClick={() => shiftAction("start")} disabled={loading} className="w-full bg-green-600 hover:bg-green-700 text-white py-2.5 rounded-lg font-bold text-sm transition-colors shadow-lg shadow-green-900/20">
                Start Shift
              </button>
            )}
            {onDuty && (
              <div className="flex gap-2">
                <button onClick={() => shiftAction("pause")} disabled={loading} className="flex-1 bg-yellow-600 hover:bg-yellow-700 text-white py-2.5 rounded-lg font-bold text-sm transition-colors flex items-center justify-center gap-1.5">
                  <Pause className="w-4 h-4" /> Break
                </button>
                <button onClick={() => shiftAction("end")} disabled={loading} className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2.5 rounded-lg font-bold text-sm transition-colors flex items-center justify-center gap-1.5 shadow-lg shadow-red-900/20">
                  <Square className="w-4 h-4" /> End
                </button>
              </div>
            )}
            {onBreak && (
              <button onClick={() => shiftAction("resume")} disabled={loading} className="w-full bg-green-600 hover:bg-green-700 text-white py-2.5 rounded-lg font-bold text-sm transition-colors flex items-center justify-center gap-1.5">
                <Play className="w-4 h-4" /> Resume
              </button>
            )}
          </div>

          {/* Toolbox */}
          <div className="bg-[#141414] border border-gray-800 rounded-xl p-5">
            <p className="text-gray-400 text-xs font-bold uppercase mb-3 tracking-wider">Toolbox</p>
            <div className="space-y-2">
              <Link href="/staff/loa" className="flex items-center gap-2.5 bg-green-700/20 hover:bg-green-700 text-green-400 hover:text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-all border border-green-800/50">
                <CalendarOff className="w-4 h-4" /> Manage LOA
              </Link>
              <button onClick={requestStaffHelp} disabled={loading} className="flex items-center gap-2.5 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-400 hover:text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-all w-full border border-indigo-800/50">
                <Send className="w-4 h-4" /> {loading ? "Sending..." : "Request Staff Help"}
              </button>
              <Link href="/management" className="flex items-center gap-2.5 bg-orange-600/20 hover:bg-orange-600 text-orange-400 hover:text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-all border border-orange-800/50">
                <Zap className="w-4 h-4" /> Manage Session
              </Link>
            </div>
          </div>
        </div>

        {/* MIDDLE COLUMN: Create Log */}
        <div className="bg-[#141414] border border-gray-800 rounded-xl p-6">
          <h2 className="text-xl font-bold text-white mb-5">Create New Log</h2>
          <div className="flex gap-2 mb-5 bg-[#0a0a0a] p-1 rounded-lg w-fit">
            <button onClick={() => setTab("punish")} className={`px-5 py-2 rounded-md text-sm font-medium transition-all ${tab === "punish" ? "bg-red-600 text-white shadow-lg" : "text-gray-400 hover:text-white"}`}>
              Punishment
            </button>
            <button onClick={() => setTab("bolo")} className={`px-5 py-2 rounded-md text-sm font-medium transition-all ${tab === "bolo" ? "bg-red-600 text-white shadow-lg" : "text-gray-400 hover:text-white"}`}>
              BOLO
            </button>
          </div>

          {tab === "punish" && (
            <form onSubmit={submitPunish} className="space-y-4">
              <div>
                <label className="text-gray-400 text-sm font-medium mb-1 block">User *</label>
                <input value={form.user} onChange={(e) => setForm({ ...form, user: e.target.value })} placeholder="Enter Roblox username" required className="w-full bg-[#0a0a0a] border border-gray-700 rounded-lg px-4 py-3 text-white text-sm focus:outline-none focus:border-red-500 transition-colors" />
              </div>
              <div>
                <label className="text-gray-400 text-sm font-medium mb-1 block">Type</label>
                <div className="flex gap-2">
                  {["warn", "kick", "ban"].map((t) => (
                    <button type="button" key={t} onClick={() => setForm({ ...form, action: t })} className={`flex-1 py-2 rounded-lg text-sm font-bold transition-colors ${form.action === t ? "bg-red-600 text-white shadow-lg" : "bg-[#0a0a0a] text-gray-400 border border-gray-800 hover:bg-gray-800"}`}>
                      {t.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-gray-400 text-sm font-medium mb-1 block">Reason *</label>
                <textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} required placeholder="Enter reason for punishment..." className="w-full bg-[#0a0a0a] border border-gray-700 rounded-lg px-4 py-3 text-white text-sm h-28 focus:outline-none focus:border-red-500 transition-colors" />
              </div>
              <button type="submit" disabled={loading} className="w-full bg-red-600 hover:bg-red-700 text-white py-3 rounded-lg font-bold transition-colors disabled:opacity-50 shadow-lg shadow-red-900/20">
                {loading ? "Submitting..." : "Log Punishment"}
              </button>
            </form>
          )}

          {tab === "bolo" && (
            <form onSubmit={submitBolo} className="space-y-4">
              <div>
                <label className="text-gray-400 text-sm font-medium mb-1 block">Target Username *</label>
                <input value={boloForm.user} onChange={(e) => setBoloForm({ ...boloForm, user: e.target.value })} placeholder="Enter Roblox username" required className="w-full bg-[#0a0a0a] border border-gray-700 rounded-lg px-4 py-3 text-white text-sm focus:outline-none focus:border-red-500 transition-colors" />
              </div>
              <div>
                <label className="text-gray-400 text-sm font-medium mb-1 block">Reason *</label>
                <textarea value={boloForm.reason} onChange={(e) => setBoloForm({ ...boloForm, reason: e.target.value })} required placeholder="Why should this player be banned?" className="w-full bg-[#0a0a0a] border border-gray-700 rounded-lg px-4 py-3 text-white text-sm h-28 focus:outline-none focus:border-red-500 transition-colors" />
              </div>
              <button type="submit" disabled={loading} className="w-full bg-orange-600 hover:bg-orange-700 text-white py-3 rounded-lg font-bold transition-colors disabled:opacity-50 shadow-lg shadow-orange-900/20">
                {loading ? "Submitting..." : "Create BOLO"}
              </button>
            </form>
          )}
        </div>

        {/* RIGHT COLUMN: Logs & BOLOs */}
        <div className="space-y-6">
          {hasAdminAccess && (
            <div className="bg-[#141414] border border-gray-800 rounded-xl p-5">
              <h2 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
                <FileWarning className="w-4 h-4 text-orange-500" /> Pending BOLOs ({bolos.length})
              </h2>
              <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
                {bolos.length === 0 ? (
                  <p className="text-gray-500 text-sm italic">No pending BOLOs.</p>
                ) : (
                  bolos.map((b) => (
                    <div key={b._id} className="bg-[#0a0a0a] p-3 rounded-lg border border-gray-800">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-white text-sm font-bold">{b.robloxUsername}</span>
                        <span className="text-orange-500 text-[10px] font-bold uppercase tracking-wider bg-orange-500/10 px-2 py-0.5 rounded">Pending</span>
                      </div>
                      <p className="text-gray-400 text-xs mb-3">{b.reason}</p>
                      <div className="flex gap-2">
                        <button onClick={() => boloAction(b.punishmentId, "approve")} disabled={loading} className="flex-1 bg-green-600/20 hover:bg-green-600 text-green-400 hover:text-white py-1.5 rounded text-xs font-bold transition-colors border border-green-800/50 flex items-center justify-center gap-1">
                          <Check className="w-3 h-3" /> Approve
                        </button>
                        <button onClick={() => boloAction(b.punishmentId, "deny")} disabled={loading} className="flex-1 bg-red-600/20 hover:bg-red-600 text-red-400 hover:text-white py-1.5 rounded text-xs font-bold transition-colors border border-red-800/50 flex items-center justify-center gap-1">
                          <X className="w-3 h-3" /> Deny
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          <div className="bg-[#141414] border border-gray-800 rounded-xl p-5">
            <h2 className="text-sm font-bold text-white mb-4">Punishment Logs</h2>
            <div className="relative mb-4">
              <Search className="w-4 h-4 text-gray-500 absolute left-3 top-3" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by username" className="w-full bg-[#0a0a0a] border border-gray-800 rounded-lg pl-9 pr-3 py-2.5 text-white text-sm focus:outline-none focus:border-gray-600" />
            </div>
            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2">
              {filtered.length === 0 ? (
                <p className="text-gray-500 text-sm italic">No logs found.</p>
              ) : (
                filtered.map((l) => (
                  <div key={l._id} className="bg-[#0a0a0a] p-3 rounded-lg border border-gray-800">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${l.type === "ban" ? "bg-red-500/10 text-red-500" : l.type === "kick" ? "bg-yellow-500/10 text-yellow-500" : l.type === "bolo" ? "bg-orange-500/10 text-orange-500" : "bg-blue-500/10 text-blue-500"}`}>
                        {l.type.toUpperCase()}
                      </span>
                      <span className="text-white text-sm font-bold">{l.robloxUsername}</span>
                    </div>
                    <p className="text-gray-400 text-xs line-clamp-2">{l.reason}</p>
                    <p className="text-gray-600 text-[10px] mt-1">{new Date(l.timestamp).toLocaleString()}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}