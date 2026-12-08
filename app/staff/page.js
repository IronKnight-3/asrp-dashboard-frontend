"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Play, Square, Pause, FileText, CalendarOff, Zap, Search, Send } from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

export default function StaffPage() {
  const [user, setUser] = useState(null);
  const [shift, setShift] = useState(null);
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("punish");
  const [form, setForm] = useState({ user: "", reason: "", action: "warn" });
  const [request, setRequest] = useState({ reason: "", robloxUsername: "" });
  const [mobileTab, setMobileTab] = useState("shift");

  useEffect(() => {
    fetch("/api/auth/me")
      .then(r => r.json())
      .then(data => setUser(data.user))
      .catch(() => {});
    fetchShift();
    fetchLogs();
    const i = setInterval(fetchShift, 15000);
    return () => clearInterval(i);
  }, []);

  const fetchShift = () => fetch(`${API}/api/staff/shift/me`).then(r => r.json()).then(d => setShift(d.shift)).catch(() => {});
  const fetchLogs = () => fetch(`${API}/api/erlc/punishments`).then(r => r.json()).then(setLogs).catch(() => {});

  const shiftAction = async (a) => {
    await fetch(`${API}/api/staff/shift/${a}`, { method: "POST" });
    fetchShift();
  };

  const submitPunish = async (e) => {
    e.preventDefault();
    await fetch(`${API}/api/erlc/punish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetUsername: form.user, action: form.action, reason: form.reason })
    });
    setForm({ user: "", reason: "", action: "warn" });
    fetchLogs();
  };

  const submitRequest = async (e) => {
    e.preventDefault();
    await fetch(`${API}/api/staff/request`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request)
    });
    setRequest({ reason: "", robloxUsername: "" });
    alert("Staff request sent");
  };

  const filtered = logs.filter(l => l.robloxUsername?.toLowerCase().includes(search.toLowerCase()));
  const onDuty = shift && shift.status === "active";
  const onBreak = shift && shift.status === "break";

  return (
    <div className="space-y-4">
      <div className="md:hidden flex gap-2 overflow-x-auto pb-2">
        {["shift", "log", "punishments"].map(t => (
          <button key={t} onClick={() => setMobileTab(t)} className={`px-4 py-2 rounded-lg text-sm whitespace-nowrap ${mobileTab === t ? "bg-red-600 text-white" : "bg-gray-800 text-gray-400"}`}>
            {t === "shift" ? "Shift" : t === "log" ? "Create Log" : "Punishments"}
          </button>
        ))}
      </div>

      <div className="flex flex-col md:flex-row gap-4 md:gap-6">
        <div className={`w-full md:w-72 shrink-0 space-y-4 md:space-y-5 ${mobileTab !== "shift" ? "hidden md:block" : ""}`}>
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

          {!shift && <button onClick={() => shiftAction("start")} className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg font-bold">Start Shift</button>}
          {onDuty && (
            <div className="flex gap-2">
              <button onClick={() => shiftAction("pause")} className="flex-1 bg-yellow-600 hover:bg-yellow-700 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-1"><Pause className="w-4 h-4" />Break</button>
              <button onClick={() => shiftAction("end")} className="flex-1 bg-red-600 hover:bg-red-700 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-1"><Square className="w-4 h-4" />End</button>
            </div>
          )}
          {onBreak && <button onClick={() => shiftAction("resume")} className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-1"><Play className="w-4 h-4" />Resume</button>}

          <div>
            <p className="text-gray-400 text-sm font-bold mb-3">Toolbox</p>
            <div className="space-y-2">
              <Link href="/staff/loa" className="flex items-center gap-2 bg-green-700 hover:bg-green-600 text-white px-4 py-3 rounded-lg text-sm"><CalendarOff className="w-5 h-5" />Manage LOA</Link>
              <div className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-3 rounded-lg text-sm"><FileText className="w-5 h-5" />Actions</div>
              <Link href="/management" className="flex items-center gap-2 bg-orange-600 hover:bg-orange-700 text-white px-4 py-3 rounded-lg text-sm"><Zap className="w-5 h-5" />Manage Session</Link>
            </div>
          </div>
        </div>

        <div className={`flex-1 bg-[#1a1a1a] p-4 md:p-6 rounded-xl border border-gray-800 ${mobileTab !== "log" ? "hidden md:block" : ""}`}>
          <h2 className="text-lg md:text-xl font-bold text-white mb-4">Create New Log</h2>
          <div className="flex gap-2 mb-4">
            <button onClick={() => setTab("punish")} className={`px-4 py-2 rounded-lg text-sm ${tab === "punish" ? "bg-red-600 text-white" : "bg-gray-800 text-gray-400"}`}>Punishment</button>
            <button onClick={() => setTab("request")} className={`px-4 py-2 rounded-lg text-sm ${tab === "request" ? "bg-red-600 text-white" : "bg-gray-800 text-gray-400"}`}>Request Staff Help</button>
          </div>

          {tab === "punish" ? (
            <form onSubmit={submitPunish} className="space-y-4">
              <div><label className="text-gray-400 text-sm">User *</label><input value={form.user} onChange={e => setForm({ ...form, user: e.target.value })} placeholder="Enter username" required className="w-full bg-[#0f0f0f] border border-gray-700 rounded-lg px-4 py-3 text-white mt-1" /></div>
              <div><label className="text-gray-400 text-sm">Type</label><div className="flex gap-2 mt-1">{["warn", "kick", "ban"].map(t => <button type="button" key={t} onClick={() => setForm({ ...form, action: t })} className={`px-4 py-2 rounded-lg text-sm ${form.action === t ? "bg-red-600 text-white" : "bg-gray-800 text-gray-400"}`}>{t.toUpperCase()}</button>)}</div></div>
              <div><label className="text-gray-400 text-sm">Reason *</label><textarea value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} required className="w-full bg-[#0f0f0f] border border-gray-700 rounded-lg px-4 py-3 text-white h-24 mt-1" /></div>
              <button type="submit" className="w-full bg-red-600 hover:bg-red-700 text-white py-3 rounded-lg font-bold">Log Punishment</button>
            </form>
          ) : (
            <form onSubmit={submitRequest} className="space-y-4">
              <div><label className="text-gray-400 text-sm">Roblox Username</label><input value={request.robloxUsername} onChange={e => setRequest({ ...request, robloxUsername: e.target.value })} placeholder="e.g. thunderflare_48525" className="w-full bg-[#0f0f0f] border border-gray-700 rounded-lg px-4 py-3 text-white mt-1" /></div>
              <div><label className="text-gray-400 text-sm">Situation *</label><textarea value={request.reason} onChange={e => setRequest({ ...request, reason: e.target.value })} required placeholder="Describe the situation..." className="w-full bg-[#0f0f0f] border border-gray-700 rounded-lg px-4 py-3 text-white h-24 mt-1" /></div>
              <button type="submit" className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-lg font-bold"><Send className="w-4 h-4" />Request Help</button>
            </form>
          )}
        </div>

        <div className={`w-full md:w-96 shrink-0 bg-[#1a1a1a] p-4 md:p-6 rounded-xl border border-gray-800 ${mobileTab !== "punishments" ? "hidden md:block" : ""}`}>
          <h2 className="text-lg md:text-xl font-bold text-white mb-4">Punishment Logs</h2>
          <div className="relative mb-4"><Search className="w-4 h-4 text-gray-500 absolute left-3 top-3" /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by username" className="w-full bg-[#0f0f0f] border border-gray-700 rounded-lg pl-9 pr-3 py-2 text-white text-sm" /></div>
          <div className="space-y-2 max-h-[60vh] overflow-y-auto">
            {filtered.length === 0 ? <p className="text-gray-500 text-sm">No logs found.</p> :
              filtered.map(l => (
                <div key={l._id} className="bg-[#0f0f0f] p-3 rounded-lg border border-gray-700">
                  <div className="flex items-center gap-2"><span className={`text-xs font-bold ${l.type === "ban" ? "text-red-500" : l.type === "kick" ? "text-yellow-500" : "text-blue-500"}`}>{l.type.toUpperCase()}</span><span className="text-white text-sm font-medium">{l.robloxUsername}</span></div>
                  <p className="text-gray-400 text-xs mt-1">{l.reason}</p>
                  <p className="text-gray-600 text-xs">{new Date(l.timestamp).toLocaleString()}</p>
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}