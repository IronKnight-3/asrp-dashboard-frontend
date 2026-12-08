"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Play, Square, Pause, FileText, CalendarOff, Zap, Search, Send, AlertTriangle, Shield, Check, X, FileWarning } from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

export default function StaffPage() {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [shift, setShift] = useState(null);
  const [logs, setLogs] = useState([]);
  const [bolos, setBolos] = useState([]);
  const [watchdogAlerts, setWatchdogAlerts] = useState([]);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("punish");
  const [form, setForm] = useState({ user: "", reason: "", action: "warn" });
  const [boloForm, setBoloForm] = useState({ user: "", reason: "" });
  const [request, setRequest] = useState({ reason: "", robloxUsername: "" });
  const [mobileTab, setMobileTab] = useState("shift");
  const [loading, setLoading] = useState(false);

  // Check if user has admin+ role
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
    if (hasAdminAccess) fetchBolos();
    const i = setInterval(fetchShift, 15000);
    return () => clearInterval(i);
  }, []);

  const fetchShift = () => fetch(`${API}/api/staff/shift/me`).then((r) => r.json()).then((d) => setShift(d.shift)).catch(() => {});
  const fetchLogs = () => fetch(`${API}/api/erlc/punishments`).then((r) => r.json()).then(setLogs).catch(() => {});
  const fetchWatchdog = () => fetch(`${API}/api/watchdog`).then((r) => r.json()).then(setWatchdogAlerts).catch(() => {});
  const fetchBolos = () => fetch(`${API}/api/management/bolo/pending`).then((r) => r.json()).then(setBolos).catch(() => {});

  const shiftAction = async (a) => {
    setLoading(true);
    try {
      await fetch(`${API}/api/staff/shift/${a}`, { method: "POST" });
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
      const res = await fetch(`${API}/api/erlc/punish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
      const res = await fetch(`${API}/api/erlc/bolo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
      const res = await fetch(`${API}/api/management/bolo/${punishmentId}/${action}`, { method: "POST" });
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

  const submitRequest = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await fetch(`${API}/api/staff/request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      setRequest({ reason: "", robloxUsername: "" });
      alert("Staff request sent");
    } catch (err) {
      alert("Failed");
    }
    setLoading(false);
  };

  const filtered = logs.filter((l) => l.robloxUsername?.toLowerCase().includes(search.toLowerCase()));
  const onDuty = shift && shift.status === "active";
  const onBreak = shift && shift.status === "break";

  return (
    <div className="space-y-4">
      {/* Mobile Tab Switcher */}
      <div className="md:hidden flex gap-2 overflow-x-auto pb-2">
        {["shift", "log", "punishments", "bolos", "watchdog"].filter(t => t !== "bolos" || hasAdminAccess).map((t) => (
          <button
            key={t}
            onClick={() => setMobileTab(t)}
            className={`px-4 py-2 rounded-lg text-sm whitespace-nowrap ${mobileTab === t ? "bg-red-600 text-white" : "bg-gray-800 text-gray-400"}`}
          >
            {t === "shift" ? "Shift" : t === "log" ? "Create Log" : t === "punishments" ? "Logs" : t === "bolos" ? "BOLOs" : "Watchdog"}
          </button>
        ))}
      </div>

      <div className="flex flex-col md:flex-row gap-4 md:gap-6">
        {/* LEFT: Profile + Shift + Toolbox */}
        <div className={`w-full md:w-72 shrink-0 space-y-4 ${mobileTab !== "shift" ? "hidden md:block" : ""}`}>
          <div className="flex items-center gap-3">
            {user?.avatar && (
              <img src={`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`} className="w-12 h-12 rounded-full" alt="" />
            )}
            <div>
              <p className="text-white font-bold text-sm md:text-base">Hey, {user?.global_name || user?.username}!</p>
              <span className={`text-xs ${onDuty ? "text-green-500" : onBreak ? "text-yellow-500" : "text-red-500"}`}>
                ● {onDuty ? "On Duty" : onBreak ? "On Break" : "Offline"}
              </span>
            </div>
          </div>

          {!shift && (
            <button onClick={() => shiftAction("start")} disabled={loading} className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg font-bold">
              Start Shift
            </button>
          )}
          {onDuty && (
            <div className="flex gap-2">
              <button onClick={() => shiftAction("pause")} disabled={loading} className="flex-1 bg-yellow-600 hover:bg-yellow-700 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-1">
                <Pause className="w-4 h-4" /> Break
              </button>
              <button onClick={() => shiftAction("end")} disabled={loading} className="flex-1 bg-red-600 hover:bg-red-700 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-1">
                <Square className="w-4 h-4" /> End
              </button>
            </div>
          )}
          {onBreak && (
            <button onClick={() => shiftAction("resume")} disabled={loading} className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-1">
              <Play className="w-4 h-4" /> Resume
            </button>
          )}

          <div>
            <p className="text-gray-400 text-sm font-bold mb-3">Toolbox</p>
            <div className="space-y-2">
              <Link href="/staff/loa" className="flex items-center gap-2 bg-green-700 hover:bg-green-600 text-white px-4 py-3 rounded-lg text-sm">
                <CalendarOff className="w-5 h-5" /> Manage LOA
              </Link>
              <div className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-3 rounded-lg text-sm">
                <FileText className="w-5 h-5" /> Actions
              </div>
              <Link href="/management" className="flex items-center gap-2 bg-orange-600 hover:bg-orange-700 text-white px-4 py-3 rounded-lg text-sm">
                <Zap className="w-5 h-5" /> Manage Session
              </Link>
            </div>
          </div>
        </div>

        {/* MIDDLE: Create Log */}
        <div className={`flex-1 bg-[#1a1a1a] p-4 md:p-6 rounded-xl border border-gray-800 ${mobileTab !== "log" ? "hidden md:block" : ""}`}>
          <h2 className="text-lg md:text-xl font-bold text-white mb-4">Create New Log</h2>
          <div className="flex gap-2 mb-4 flex-wrap">
            <button onClick={() => setTab("punish")} className={`px-4 py-2 rounded-lg text-sm ${tab === "punish" ? "bg-red-600 text-white" : "bg-gray-800 text-gray-400"}`}>
              Punishment
            </button>
            <button onClick={() => setTab("bolo")} className={`px-4 py-2 rounded-lg text-sm ${tab === "bolo" ? "bg-red-600 text-white" : "bg-gray-800 text-gray-400"}`}>
              BOLO
            </button>
            <button onClick={() => setTab("request")} className={`px-4 py-2 rounded-lg text-sm ${tab === "request" ? "bg-red-600 text-white" : "bg-gray-800 text-gray-400"}`}>
              Request Staff Help
            </button>
          </div>

          {tab === "punish" && (
            <form onSubmit={submitPunish} className="space-y-4">
              <div>
                <label className="text-gray-400 text-sm">User *</label>
                <input value={form.user} onChange={(e) => setForm({ ...form, user: e.target.value })} placeholder="Enter username" required className="w-full bg-[#0f0f0f] border border-gray-700 rounded-lg px-4 py-3 text-white mt-1" />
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
                <textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} required className="w-full bg-[#0f0f0f] border border-gray-700 rounded-lg px-4 py-3 text-white h-24 mt-1" />
              </div>
              <button type="submit" disabled={loading} className="w-full bg-red-600 hover:bg-red-700 text-white py-3 rounded-lg font-bold disabled:opacity-50">
                {loading ? "Submitting..." : "Log Punishment"}
              </button>
            </form>
          )}

          {tab === "bolo" && (
            <form onSubmit={submitBolo} className="space-y-4">
              <div>
                <label className="text-gray-400 text-sm">Target Username *</label>
                <input value={boloForm.user} onChange={(e) => setBoloForm({ ...boloForm, user: e.target.value })} placeholder="Enter username" required className="w-full bg-[#0f0f0f] border border-gray-700 rounded-lg px-4 py-3 text-white mt-1" />
              </div>
              <div>
                <label className="text-gray-400 text-sm">Reason *</label>
                <textarea value={boloForm.reason} onChange={(e) => setBoloForm({ ...boloForm, reason: e.target.value })} required placeholder="Why should this player be banned?" className="w-full bg-[#0f0f0f] border border-gray-700 rounded-lg px-4 py-3 text-white h-24 mt-1" />
              </div>
              <button type="submit" disabled={loading} className="w-full bg-orange-600 hover:bg-orange-700 text-white py-3 rounded-lg font-bold disabled:opacity-50">
                {loading ? "Submitting..." : "Create BOLO"}
              </button>
            </form>
          )}

          {tab === "request" && (
            <form onSubmit={submitRequest} className="space-y-4">
              <div>
                <label className="text-gray-400 text-sm">Roblox Username</label>
                <input value={request.robloxUsername} onChange={(e) => setRequest({ ...request, robloxUsername: e.target.value })} placeholder="e.g. thunderflare_48525" className="w-full bg-[#0f0f0f] border border-gray-700 rounded-lg px-4 py-3 text-white mt-1" />
              </div>
              <div>
                <label className="text-gray-400 text-sm">Situation *</label>
                <textarea value={request.reason} onChange={(e) => setRequest({ ...request, reason: e.target.value })} required placeholder="Describe the situation..." className="w-full bg-[#0f0f0f] border border-gray-700 rounded-lg px-4 py-3 text-white h-24 mt-1" />
              </div>
              <button type="submit" disabled={loading} className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-lg font-bold disabled:opacity-50">
                <Send className="w-4 h-4" /> {loading ? "Sending..." : "Request Help"}
              </button>
            </form>
          )}
        </div>

        {/* RIGHT: Punishment Logs + BOLOs + Watchdog */}
        <div className={`w-full md:w-96 shrink-0 space-y-4 ${mobileTab !== "punishments" && mobileTab !== "bolos" && mobileTab !== "watchdog" ? "hidden md:block" : ""}`}>
          {/* BOLO Approval (Admin+ only) */}
          {mobileTab === "bolos" && hasAdminAccess && (
            <div className="bg-[#1a1a1a] p-4 md:p-6 rounded-xl border border-gray-800">
              <h2 className="text-lg md:text-xl font-bold text-white mb-4 flex items-center gap-2">
                <FileWarning className="w-6 h-6 text-orange-500" /> Pending BOLOs ({bolos.length})
              </h2>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {bolos.length === 0 ? (
                  <p className="text-gray-500 text-sm">No pending BOLOs.</p>
                ) : (
                  bolos.map((b) => (
                    <div key={b._id} className="bg-[#0f0f0f] p-3 rounded-lg border border-gray-700">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-white text-sm font-medium">{b.robloxUsername}</span>
                        <span className="text-orange-500 text-xs">PENDING</span>
                      </div>
                      <p className="text-gray-400 text-xs mb-2">{b.reason}</p>
                      <div className="flex gap-2">
                        <button onClick={() => boloAction(b.punishmentId, "approve")} disabled={loading} className="flex-1 bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-xs flex items-center justify-center gap-1">
                          <Check className="w-3 h-3" /> Approve
                        </button>
                        <button onClick={() => boloAction(b.punishmentId, "deny")} disabled={loading} className="flex-1 bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-xs flex items-center justify-center gap-1">
                          <X className="w-3 h-3" /> Deny
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Watchdog Alerts */}
          {mobileTab === "watchdog" && (
            <div className="bg-[#1a1a1a] p-4 md:p-6 rounded-xl border border-gray-800">
              <h2 className="text-lg md:text-xl font-bold text-white mb-4 flex items-center gap-2">
                <AlertTriangle className="w-6 h-6 text-yellow-500" /> Watchdog Alerts
              </h2>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {watchdogAlerts.length === 0 ? (
                  <p className="text-gray-500 text-sm">No active alerts.</p>
                ) : (
                  watchdogAlerts.map((alert) => (
                    <div key={alert._id} className="bg-[#0f0f0f] p-3 rounded-lg border border-gray-700">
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
            <div className="bg-[#1a1a1a] p-4 md:p-6 rounded-xl border border-gray-800">
              <h2 className="text-lg md:text-xl font-bold text-white mb-4">Punishment Logs</h2>
              <div className="relative mb-4">
                <Search className="w-4 h-4 text-gray-500 absolute left-3 top-3" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by username" className="w-full bg-[#0f0f0f] border border-gray-700 rounded-lg pl-9 pr-3 py-2 text-white text-sm" />
              </div>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {filtered.length === 0 ? (
                  <p className="text-gray-500 text-sm">No logs found.</p>
                ) : (
                  filtered.map((l) => (
                    <div key={l._id} className="bg-[#0f0f0f] p-3 rounded-lg border border-gray-700">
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