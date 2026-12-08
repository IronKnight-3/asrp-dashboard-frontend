"use client";
import { useState, useEffect } from "react";
import { Play, Square, Zap, Users, Clock, Shield, FileWarning, CalendarOff, Check, X } from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

export default function ManagementPage() {
  const [s, setS] = useState({});
  const [loas, setLoas] = useState([]);
  const [bolos, setBolos] = useState([]);
  const [shifts, setShifts] = useState([]);

  const fetchAll = () => {
    fetch(`${API}/api/admin/session/status`).then(r => r.json()).then(setS).catch(() => {});
    fetch(`${API}/api/management/loa/pending`).then(r => r.json()).then(setLoas).catch(() => {});
    fetch(`${API}/api/management/bolo/pending`).then(r => r.json()).then(setBolos).catch(() => {});
    fetch(`${API}/api/management/shifts/active`).then(r => r.json()).then(setShifts).catch(() => {});
  };

  useEffect(() => { fetchAll(); const i = setInterval(fetchAll, 30000); return () => clearInterval(i); }, []);

  const act = (a) => fetch(`${API}/api/admin/session/${a}`, { method: "POST" }).then(fetchAll);
  const loaAction = (id, action) => fetch(`${API}/api/management/loa/${id}/${action}`, { method: "POST" }).then(fetchAll);
  const boloAction = (id, action) => fetch(`${API}/api/management/bolo/${id}/${action}`, { method: "POST" }).then(fetchAll);
  const forceEnd = (id) => fetch(`${API}/api/management/shifts/${id}/force-end`, { method: "POST" }).then(fetchAll);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold text-white">Management Control</h1>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-[#1a1a1a] p-4 rounded-xl border border-gray-800"><Users className="w-6 h-6 text-blue-500 mb-1" /><p className="text-gray-400 text-xs">Players</p><p className="text-2xl font-bold text-white">{s.players}</p></div>
        <div className="bg-[#1a1a1a] p-4 rounded-xl border border-gray-800"><Clock className="w-6 h-6 text-yellow-500 mb-1" /><p className="text-gray-400 text-xs">Queue</p><p className="text-2xl font-bold text-white">{s.queue}</p></div>
        <div className="bg-[#1a1a1a] p-4 rounded-xl border border-gray-800"><Shield className="w-6 h-6 text-green-500 mb-1" /><p className="text-gray-400 text-xs">Staff</p><p className="text-2xl font-bold text-white">{s.staff}</p></div>
        <div className="bg-[#1a1a1a] p-4 rounded-xl border border-gray-800"><p className="text-gray-400 text-xs">Status</p><p className={`text-2xl font-bold ${s.isOnline ? "text-green-500" : "text-red-500"}`}>{s.isOnline ? "Online" : "Offline"}</p></div>
      </div>

      <div className="bg-[#1a1a1a] p-5 rounded-xl border border-gray-800 flex flex-col md:flex-row gap-3">
        <button onClick={() => act("start")} className="flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-5 py-3 rounded-lg font-bold flex-1"><Play className="w-4 h-4" />Start</button>
        <button onClick={() => act("boost")} className="flex items-center justify-center gap-2 bg-yellow-600 hover:bg-yellow-700 text-white px-5 py-3 rounded-lg font-bold flex-1"><Zap className="w-4 h-4" />Boost</button>
        <button onClick={() => act("shutdown")} className="flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white px-5 py-3 rounded-lg font-bold flex-1"><Square className="w-4 h-4" />Shutdown</button>
      </div>

      {/* Pending LOAs */}
      <div className="bg-[#1a1a1a] p-5 rounded-xl border border-gray-800">
        <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><CalendarOff className="w-5 h-5 text-green-500" />Pending LOA Requests ({loas.length})</h2>
        {loas.length === 0 ? <p className="text-gray-500 text-sm">No pending LOAs.</p> :
          loas.map(l => (
            <div key={l._id} className="bg-[#0f0f0f] p-3 rounded-lg border border-gray-700 mb-2 flex items-center justify-between flex-wrap gap-2">
              <div><p className="text-white text-sm font-medium">{l.reason}</p><p className="text-gray-500 text-xs">{l.days} days • <t>{new Date(l.startsAt).toLocaleDateString()}</t></p></div>
              <div className="flex gap-2">
                <button onClick={() => loaAction(l._id, "approve")} className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-sm flex items-center gap-1"><Check className="w-4 h-4" />Approve</button>
                <button onClick={() => loaAction(l._id, "deny")} className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-sm flex items-center gap-1"><X className="w-4 h-4" />Deny</button>
              </div>
            </div>
          ))}
      </div>

      {/* Pending BOLOs */}
      <div className="bg-[#1a1a1a] p-5 rounded-xl border border-gray-800">
        <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><FileWarning className="w-5 h-5 text-orange-500" />Pending BOLOs ({bolos.length})</h2>
        {bolos.length === 0 ? <p className="text-gray-500 text-sm">No pending BOLOs.</p> :
          bolos.map(b => (
            <div key={b._id} className="bg-[#0f0f0f] p-3 rounded-lg border border-gray-700 mb-2 flex items-center justify-between flex-wrap gap-2">
              <div><p className="text-white text-sm font-medium">{b.robloxUsername}</p><p className="text-gray-500 text-xs">{b.reason}</p></div>
              <div className="flex gap-2">
                <button onClick={() => boloAction(b.punishmentId, "approve")} className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-sm flex items-center gap-1"><Check className="w-4 h-4" />Approve Ban</button>
                <button onClick={() => boloAction(b.punishmentId, "deny")} className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-sm flex items-center gap-1"><X className="w-4 h-4" />Deny</button>
              </div>
            </div>
          ))}
      </div>

      {/* Active Shifts */}
      <div className="bg-[#1a1a1a] p-5 rounded-xl border border-gray-800">
        <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2"><Clock className="w-5 h-5 text-blue-500" />Active Shifts ({shifts.length})</h2>
        {shifts.length === 0 ? <p className="text-gray-500 text-sm">Nobody on duty.</p> :
          shifts.map(sh => (
            <div key={sh._id} className="bg-[#0f0f0f] p-3 rounded-lg border border-gray-700 mb-2 flex items-center justify-between">
              <div><p className="text-white text-sm font-medium">{sh.discordId}</p><p className="text-gray-500 text-xs">Since {new Date(sh.startedAt).toLocaleString()} • {sh.status}</p></div>
              <button onClick={() => forceEnd(sh._id)} className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-sm">Force End</button>
            </div>
          ))}
      </div>
    </div>
  );
}