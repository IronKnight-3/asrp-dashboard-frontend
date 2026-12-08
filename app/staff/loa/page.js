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
  const [watchdogAlerts, setWatchdogAlerts] = useState([]);
  const [erlcStats, setErlcStats] = useState(null);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("punish");
  const [form, setForm] = useState({ user: "", reason: "", action: "warn" });
  const [boloForm, setBoloForm] = useState({ user: "", reason: "" });
  const [mobileTab, setMobileTab] = useState("shift");
  const [loading, setLoading] = useState(false);

  const hasAdminAccess = role && ['administration', 'internal_affairs', 'management', 'ownership'].includes(role);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        setUser(data.user);
        setRole(data.role);
      })
      .catch(() => {});
    fetchShift();
    fetchLogs();
    fetchWatchdog();
    fetchErlcStats();
    if (hasAdminAccess) fetchBolos();
    const i = setInterval(fetchShift, 15000);
    return () => clearInterval(i);
  }, []);

  const fetchShift = () => apiFetch('/api/staff/shift/me').then((r) => r.json()).then((d) => setShift(d.shift)).catch(() => {});
  const fetchLogs = () => apiFetch('/api/erlc/punishments').then((r) => r.json()).then(setLogs).catch(() => {});
  const fetchWatchdog = () => apiFetch('/api/watchdog').then((r) => r.json()).then(setWatchdogAlerts).catch(() => {});
  const fetchBolos = () => apiFetch('/api/management/bolo/pending').then((r) => r.json()).then(setBolos).catch(() => {});
  const fetchErlcStats = () => apiFetch('/api/admin/session/status').then((r) => r.json()).then(setErlcStats).catch(() => {});

  const shiftAction = async (a) => {
    setLoading(true);
    try {
      await apiFetch(`/api/staff/shift/${a}`, { method: "POST" });
      fetchShift();
    } catch (err) {
      alert("Failed");
    }
    setLoading(false);
  };

  const submitPunish = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch('/api/erlc/punish', {
        method: "POST",
        body: JSON.stringify({ targetUsername: form.user, action: form.action, reason: form.reason }),
      });
      const data = await res.json();
      if (data.success) {
        setForm({ user: "", reason: "", action: "warn" });
        fetchLogs();
        alert("Punishment logged!");
      } else {
        alert(`Error: ${data.error}`);
      }
    } catch (err) {
      alert("Failed to submit");
    }
    setLoading(false);
  };

  const submitBolo = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch('/api/erlc/bolo', {
        method: "POST",
        body: JSON.stringify({ targetUsername: boloForm.user, reason: boloForm.reason }),
      });
      const data = await res.json();
      if (data.success) {
        setBoloForm({ user: "", reason: "" });
        fetchLogs();
        if (hasAdminAccess) fetchBolos();
        alert("BOLO created!");
      } else {
        alert(`Error: ${data.error}`);
      }
    } catch (err) {
      alert("Failed to submit");
    }
    setLoading(false);
  };

  const boloAction = async (punishmentId, action) => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/management/bolo/${punishmentId}/${action}`, { method: "POST" });
      const data = await res.json();
      if (data.success) {
        fetchBolos();
        fetchLogs();
        alert(`BOLO ${action}d!`);
      } else {
        alert(`Error: ${data.error}`);
      }
    } catch (err) {
      alert("Failed");
    }
    setLoading(false);
  };

  const requestStaffHelp = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/staff/request', { method: "POST" });
      const data = await res.json();
      if (data.success) {
        alert("Staff request sent!");
      } else {
        alert(`Error: ${data.error}`);
      }
    } catch (err) {
      alert("Failed to send request");
    }
    setLoading(false);
  };

  const filtered = logs.filter((l) => l.robloxUsername?.toLowerCase().includes(search.toLowerCase()));
  const onDuty = shift && shift.status === "active";
  const onBreak = shift && shift.status === "break";

  return (
    <div className="space-y-6">
      {/* ER:LC Server Info Bar */}
      {erlcStats && (
        <div className="bg-[#141414] border border-gray-800 rounded-xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <Server className="w-5 h-5 text-red-500" />
            <h3 className="text-white font-bold">ER:LC Server</h3>
            <span className={`ml-auto px-2 py-0.5 rounded text-xs font-bold ${erlcStats.isOnline ? "bg-green-900 text-green-300" : "bg-red-900 text-red-300"}`}>
              {erlcStats.isOnline ? "ONLINE" : "OFFLINE"}
            </span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-[#0a0a0a] p-3 rounded-lg">
              <div className="flex items-center gap-2 text-gray-400 text-xs mb-1">
                <Users className="w-3 h-3" /> Players
              </div>
              <p className="text-white font-bold text-lg">{erlcStats.players}<span className="text-gray-500 text-sm">/{erlcStats.maxPlayers}</span></p>
            </div>
            <div className="bg-[#0a0a0a] p-3 rounded-lg">
              <div className="flex items-center gap-2 text-gray-400 text-xs mb-1">
                <Clock className="w-3 h-3" /> Queue
              </div>
              <p className="text-white font-bold text-lg">{erlcStats.queue}</p>
            </div>
            <div className="bg-[#0a0a0a] p-3 rounded-lg">
              <div className="flex items-center gap-2 text-gray-400 text-xs mb-1">
                <Shield className="w-3 h-3" /> Staff
              </div>
              <p className="text-white font-bold text-lg">{erlcStats.staff}</p>
            </div>
            <div className="bg-[#0a0a0a] p-3 rounded-lg">
              <div className="flex items-center gap-2 text-gray-400 text-xs mb-1">
                <Server className="w-3 h-3" /> Join Code
              </div>
              <p className="text-red-500 font-bold text-lg font-mono">{erlcStats.joinCode}</p>
            </div>
          </div>
          {erlcStats.playerList && erlcStats.playerList.length > 0 && (
            <div className="mt-3 pt-3 border-t border-gray-800">
              <p className="text-gray-400 text-xs mb-2">Currently in-game:</p>
              <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                {erlcStats.playerList.map((p, i) => (
                  <span key={i} className="bg-gray-800 text-gray-300 text-xs px-2 py-1 rounded">
                    {p.username}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Mobile Tab Switcher */}
      <div className="md:hidden flex gap-2 overflow-x-auto pb-2">
        {["shift", "log", "punishments", "bolos", "watchdog"].filter(t => t !== "bolos" || hasAdminAccess).map((t) => (
          <button
            key={t}
            onClick={() => setMobileTab(t)}
            className={`px-4 py-2 rounded-lg text-sm whitespace-nowrap ${mobileTab === t ? "bg-red-600 text-white" : "bg-gray-800 text-gray-400"}`}
          >
            {t === "shift" ? "Shift" : t === "log" ? "Create" : t === "punishments" ? "Logs" : t === "bolos" ? "BOLOs" : "Watchdog"}
          </button>
        ))}
      </div>

      {/* Main Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr_320px] gap-6">
        {/* LEFT COLUMN: Profile + Shift + Toolbox */}
        <div className={`space-y-4 ${mobileTab !== "shift" ? "hidden lg:block" : ""}`}>
          {/* Profile Card */}
          <div className="bg-[#141414] border border-gray-800 rounded-xl p-4">
            <div className="flex items-center gap-3">
              {user?.avatar && (
                <img src={`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`} className="w-12 h-12 rounded-full border-2 border-gray-700" alt="" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-white font-bold text-sm truncate">{user?.global_name || user?.username}</p>
                <span className={`text-xs ${onDuty ? "text-green-500" : onBreak ? "text-yellow-500" : "text-red-500"}`}>
                  ● {onDuty ? "On Duty" : onBreak ? "On Break" : "Offline"}
                </span>
              </div>
            </div>
          </div>

          {/* Shift Controls */}
          <div className="bg-[#141414] border border-gray-800 rounded-xl p-4">
            <p className="text-gray-400 text-xs font-bold uppercase mb-3">Shift Controls</p>
            {!shift && (
              <button onClick={() => shiftAction("start")} disabled={loading} className="w-full bg-green-600 hover:bg-green-700 text-white py-2.5 rounded-lg font-bold text-sm">
                Start Shift
              </button>
            )}
            {onDuty && (
              <div className="flex gap-2">
                <button onClick={() => shiftAction("pause")} disabled={loading} className="flex-1 bg-yellow-600 hover:bg-yellow-700 text-white py-2.5 rounded-lg font-bold text-sm flex items-center justify-center gap-1">
                  <Pause className="w-4 h-4" /> Break
                </button>
                <button onClick={() => shiftAction("end")} disabled={loading} className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2.5 rounded-lg font-bold text-sm flex items-center justify-center gap-1">
                  <Square className="w-4 h-4" /> End
                </button>
              </div>
            )}
            {onBreak && (
              <button onClick={() => shiftAction("resume")} disabled={loading} className="w-full bg-green-600 hover:bg-green-700 text-white py-2.5 rounded-lg font-bold text-sm flex items-center justify-center gap-1">
                <Play className="w-4 h-4" /> Resume
              </button>
            )}
          </div>

          {/* Toolbox */}
          <div className="bg-[#141414] border border-gray-800 rounded-xl p-4">
            <p className="text-gray-400 text-xs font-bold uppercase mb-3">Toolbox</p>
            <div className="space-y-2">
              <Link href="/staff/loa" className="flex items-center gap-2 bg-green-700 hover:bg-green-600 text-white px-3 py-2.5 rounded-lg text-sm">
                <CalendarOff className="w-4 h-4" /> Manage LOA
              </Link>
              <button onClick={requestStaffHelp} disabled={loading} className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2.5 rounded-lg text-sm w-full">
                <Send className="w-4 h-4" /> {loading ? "Sending..." : "Request Staff Help"}
              </button>
              <Link href="/management" className="flex items-center gap-2 bg-orange-600 hover:bg-orange-700 text-white px-3 py-2.5 rounded-lg text-sm">
                <Zap className="w-4 h-4" /> Manage Session
              </Link>
            </div>
          </div>
        </div>

        {/* MIDDLE COLUMN: Create Log */}
        <div className={`bg-[#141414] border border-gray-800 rounded-xl p-5 ${mobileTab !== "log" ? "hidden lg:block" : ""}`}>
          <h2 className="text-lg font-bold text-white mb-4">Create New Log</h2>
          <div className="flex gap-2 mb-4 flex-wrap">
            <button onClick={() => setTab("punish")} className={`px-4 py-2 rounded-lg text-sm ${tab === "punish" ? "bg-red-600 text-white" : "bg-gray-800 text-gray-400"}`}>
              Punishment
            </button>
            <button onClick={() => setTab("bolo")} className={`px-4 py-2 rounded-lg text-sm ${tab === "bolo" ? "bg-red-600 text-white" : "bg-gray-800 text-gray-400"}`}>
              BOLO
            </button>
          </div>

          {tab === "punish" && (
            <form onSubmit={submitPunish} className="space-y-4">
              <div>
                <label className="text-gray-400 text-sm">User *</label>
                <input value={form.user} onChange={(e) => setForm({ ...form, user: e.target.value })} placeholder="Enter username" required className="w-full bg-[#0a0a0a] border border-gray-700 rounded-lg px-4 py-2.5 text-white mt-1 text-sm" />
              </div>
              <div>
                <label className="text-gray-400 text-sm">Type</label>
                <div className="flex gap-2 mt-1 flex-wrap">
                  {["warn", "kick", "ban"].map((t) => (
                    <button type="button" key={t} onClick={() => setForm({ ...form, action: t })} className={`px-4 py-2 rounded-lg text-sm ${form.action === t ? "bg-red-600 text-white" : "bg-gray-800 text-gray-400"}`}>
                      {t.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-gray-400 text-sm">Reason *</label>
                <textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} required className="w-full bg-[#0a0a0a] border border-gray-700 rounded-lg px-4 py-2.5 text-white h-24 mt-1 text-sm" />
              </div>
              <button type="submit" disabled={loading} className="w-full bg-red-600 hover:bg-red-700 text-white py-2.5 rounded-lg font-bold disabled:opacity-50 text-sm">
                {loading ? "Submitting..." : "Log Punishment"}
              </button>
            </form>
          )}

          {tab === "bolo" && (
            <form onSubmit={submitBolo} className="space-y-4">
              <div>
                <label className="text-gray-400 text-sm">Target Username *</label>
                <input value={boloForm.user} onChange={(e) => setBoloForm({ ...boloForm, user: e.target.value })} placeholder="Enter username" required className="w-full bg-[#0a0a0a] border border-gray-700 rounded-lg px-4 py-2.5 text-white mt-1 text-sm" />
              </div>
              <div>
                <label className="text-gray-400 text-sm">Reason *</label>
                <textarea value={boloForm.reason} onChange={(e) => setBoloForm({ ...boloForm, reason: e.target.value })} required placeholder="Why should this player be banned?" className="w-full bg-[#0a0a0a] border border-gray-700 rounded-lg px-4 py-2.5 text-white h-24 mt-1 text-sm" />
              </div>
              <button type="submit" disabled={loading} className="w-full bg-orange-600 hover:bg-orange-700 text-white py-2.5 rounded-lg font-bold disabled:opacity-50 text-sm">
                {loading ? "Submitting..." : "Create BOLO"}
              </button>
            </form>
          )}
        </div>

        {/* RIGHT COLUMN: Logs + BOLOs + Watchdog */}
        <div className={`space-y-4 ${mobileTab !== "punishments" && mobileTab !== "bolos" && mobileTab !== "watchdog" ? "hidden lg:block" : ""}`}>
          {/* BOLO Approval */}
          {mobileTab === "bolos" && hasAdminAccess && (
            <div className="bg-[#141414] border border-gray-800 rounded-xl p-5">
              <h2 className="text-base font-bold text-white mb-3 flex items-center gap-2">
                <FileWarning className="w-5 h-5 text-orange-500" /> Pending BOLOs ({bolos.length})
              </h2>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {bolos.length === 0 ? (
                  <p className="text-gray-500 text-sm">No pending BOLOs.</p>
                ) : (
                  bolos.map((b) => (
                    <div key={b._id} className="bg-[#0a0a0a] p-3 rounded-lg border border-gray-700">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-white text-sm font-medium">{b.robloxUsername}</span>
                        <span className="text-orange-500 text-xs">PENDING</span>
                      </div>
                      <p className="text-gray-400 text-xs mb-2">{b.reason}</p>
                      <div className="flex gap-2">
                        <button onClick={() => boloAction(b.punishmentId, "approve")} disabled={loading} className="flex-1 bg-green-600 hover:bg-green-700 text-white px-2 py-1.5 rounded text-xs flex items-center justify-center gap-1">
                          <Check className="w-3 h-3" /> Approve
                        </button>
                        <button onClick={() => boloAction(b.punishmentId, "deny")} disabled={loading} className="flex-1 bg-red-600 hover:bg-red-700 text-white px-2 py-1.5 rounded text-xs flex items-center justify-center gap-1">
                          <X className="w-3 h-3" /> Deny
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Watchdog */}
          {mobileTab === "watchdog" && (
            <div className="bg-[#141414] border border-gray-800 rounded-xl p-5">
              <h2 className="text-base font-bold text-white mb-3 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-yellow-500" /> Watchdog Alerts
              </h2>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {watchdogAlerts.length === 0 ? (
                  <p className="text-gray-500 text-sm">No active alerts.</p>
                ) : (
                  watchdogAlerts.map((alert) => (
                    <div key={alert._id} className="bg-[#0a0a0a] p-3 rounded-lg border border-gray-700">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-yellow-500" />
                        <span className="text-white text-sm font-medium">{alert.targetUsername}</span>
                      </div>
                      <p className="text-gray-400 text-xs mt-1">{alert.aiReason}</p>
                      <p className="text-gray-600 text-xs">{new Date(alert.createdAt).toLocaleString()}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Punishment Logs */}
          {mobileTab !== "watchdog" && mobileTab !== "bolos" && (
            <div className="bg-[#141414] border border-gray-800 rounded-xl p-5">
              <h2 className="text-base font-bold text-white mb-3">Punishment Logs</h2>
              <div className="relative mb-3">
                <Search className="w-4 h-4 text-gray-500 absolute left-3 top-2.5" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by username" className="w-full bg-[#0a0a0a] border border-gray-700 rounded-lg pl-9 pr-3 py-2 text-white text-sm" />
              </div>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {filtered.length === 0 ? (
                  <p className="text-gray-500 text-sm">No logs found.</p>
                ) : (
                  filtered.map((l) => (
                    <div key={l._id} className="bg-[#0a0a0a] p-3 rounded-lg border border-gray-700">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-bold ${l.type === "ban" ? "text-red-500" : l.type === "kick" ? "text-yellow-500" : l.type === "bolo" ? "text-orange-500" : "text-blue-500"}`}>
                          {l.type.toUpperCase()}
                        </span>
                        <span className="text-white text-sm font-medium">{l.robloxUsername}</span>
                      </div>
                      <p className="text-gray-400 text-xs mt-1">{l.reason}</p>
                      <p className="text-gray-600 text-xs">{new Date(l.timestamp).toLocaleString()}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}