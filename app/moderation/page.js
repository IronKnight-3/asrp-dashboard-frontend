"use client";
import { useState, useEffect } from "react";
import { ShieldAlert, Ban, AlertTriangle, Gavel, RefreshCw, Search, Edit2, Check, X, FileWarning, Users } from "lucide-react";

export default function ModerationPage() {
  const [players, setPlayers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [actionTarget, setActionTarget] = useState(null);
  const [actionType, setActionType] = useState("ban");
  const [reason, setReason] = useState("");
  const [editingLog, setEditingLog] = useState(null);
  const [editReason, setEditReason] = useState("");
  const [boloUsername, setBoloUsername] = useState("");
  const [boloReason, setBoloReason] = useState("");

  const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

  const fetchPlayers = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/erlc/players`);
      const data = await res.json();
      setPlayers(data.players || []);
    } catch (err) {
      console.error("Failed to fetch players:", err);
    }
    setLoading(false);
  };

  const fetchLogs = async () => {
    try {
      const res = await fetch(`${API_URL}/api/erlc/punishments`);
      const data = await res.json();
      setLogs(data || []);
    } catch (err) {
      console.error("Failed to fetch logs:", err);
    }
  };

  useEffect(() => {
    fetchPlayers();
    fetchLogs();
  }, []);

  const executeAction = async () => {
    if (!actionTarget || !reason) return alert("Username and reason required");
    try {
      const res = await fetch(`${API_URL}/api/erlc/punish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUsername: actionTarget, action: actionType, reason })
      });
      const data = await res.json();
      if (data.success) {
        alert(`${actionType.toUpperCase()} executed!`);
        setActionTarget(null);
        setReason("");
        fetchLogs();
      } else {
        alert(`Error: ${data.error}`);
      }
    } catch (err) {
      alert("Failed");
    }
  };

  const createBOLO = async () => {
    if (!boloUsername || !boloReason) return alert("Username and reason required");
    try {
      const res = await fetch(`${API_URL}/api/erlc/bolo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUsername: boloUsername, reason: boloReason })
      });
      const data = await res.json();
      if (data.success) {
        alert("BOLO created!");
        setBoloUsername("");
        setBoloReason("");
        fetchLogs();
      }
    } catch (err) {
      alert("Failed");
    }
  };

  const updateLog = async (id, updates) => {
    try {
      const res = await fetch(`${API_URL}/api/erlc/punishments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates)
      });
      if (res.ok) {
        setEditingLog(null);
        fetchLogs();
      }
    } catch (err) {
      alert("Failed to update");
    }
  };

  const filteredPlayers = players.filter(p =>
    p.username.toLowerCase().includes(search.toLowerCase())
  );

  const formatDuration = (ms) => {
    const totalMinutes = Math.floor(ms / 60000);
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold text-white">ER:LC Moderation Panel</h1>

      {/* Live Player List */}
      <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Users className="w-6 h-6 text-red-500" /> Live Server Players ({players.length})
          </h2>
          <button onClick={fetchPlayers} disabled={loading} className="flex items-center gap-2 bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded-lg transition-colors">
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search players..."
          className="w-full bg-[#0f0f0f] border border-gray-700 rounded-lg px-4 py-3 text-white mb-4 focus:outline-none focus:border-red-500"
        />

        <div className="space-y-2 max-h-96 overflow-y-auto">
          {filteredPlayers.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No players found or server offline</p>
          ) : (
            filteredPlayers.map((player, idx) => (
              <div key={idx} className="bg-[#0f0f0f] p-4 rounded-lg border border-gray-700 flex items-center justify-between">
                <div>
                  <p className="text-white font-medium">{player.username}</p>
                  {player.robloxId && <p className="text-gray-500 text-xs">ID: {player.robloxId}</p>}
                </div>
                <div className="flex gap-2">
                  <button onClick={() => { setActionTarget(player.username); setActionType("warn"); }} className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded text-sm">Warn</button>
                  <button onClick={() => { setActionTarget(player.username); setActionType("kick"); }} className="bg-yellow-600 hover:bg-yellow-700 text-white px-3 py-1 rounded text-sm">Kick</button>
                  <button onClick={() => { setActionTarget(player.username); setActionType("ban"); }} className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 rounded text-sm">Ban</button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Action Modal */}
      {actionTarget && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800 w-full max-w-md">
            <h3 className="text-xl font-bold text-white mb-4">Execute {actionType.toUpperCase()} on {actionTarget}</h3>
            <div className="grid grid-cols-3 gap-2 mb-4">
              {["warn", "kick", "ban"].map(type => (
                <button key={type} onClick={() => setActionType(type)} className={`px-4 py-2 rounded-lg font-medium ${actionType === type ? "bg-red-600 text-white" : "bg-gray-800 text-gray-400"}`}>
                  {type.toUpperCase()}
                </button>
              ))}
            </div>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason..." className="w-full bg-[#0f0f0f] border border-gray-700 rounded-lg px-4 py-3 text-white h-24 mb-4 focus:outline-none focus:border-red-500" />
            <div className="flex gap-2">
              <button onClick={executeAction} className="flex-1 bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg font-bold">Execute</button>
              <button onClick={() => { setActionTarget(null); setReason(""); }} className="bg-gray-700 hover:bg-gray-600 text-white px-6 py-3 rounded-lg">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* BOLO Section */}
      <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800">
        <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-4">
          <FileWarning className="w-6 h-6 text-orange-500" /> Create BOLO (Ban On Look Out)
        </h2>
        <div className="grid grid-cols-2 gap-4">
          <input type="text" value={boloUsername} onChange={(e) => setBoloUsername(e.target.value)} placeholder="Roblox Username" className="bg-[#0f0f0f] border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-red-500" />
          <input type="text" value={boloReason} onChange={(e) => setBoloReason(e.target.value)} placeholder="Reason" className="bg-[#0f0f0f] border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-red-500" />
        </div>
        <button onClick={createBOLO} className="mt-4 bg-orange-600 hover:bg-orange-700 text-white px-6 py-3 rounded-lg font-bold">Submit BOLO</button>
      </div>

      {/* Punishment Logs (Melonly-Style Editable) */}
      <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800">
        <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-6">
          <ShieldAlert className="w-6 h-6 text-red-500" /> Punishment Logs
        </h2>
        <div className="space-y-2 max-h-[500px] overflow-y-auto">
          {logs.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No punishments yet</p>
          ) : (
            logs.map((log) => (
              <div key={log._id} className="bg-[#0f0f0f] p-4 rounded-lg border border-gray-700">
                {editingLog === log._id ? (
                  <div className="space-y-3">
                    <input type="text" value={editReason} onChange={(e) => setEditReason(e.target.value)} className="w-full bg-[#1a1a1a] border border-gray-700 rounded px-3 py-2 text-white" />
                    <div className="flex gap-2">
                      <button onClick={() => updateLog(log._id, { reason: editReason })} className="bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-sm flex items-center gap-1"><Check className="w-4 h-4" /> Save</button>
                      <button onClick={() => setEditingLog(null)} className="bg-gray-700 hover:bg-gray-600 text-white px-3 py-1 rounded text-sm"><X className="w-4 h-4" /></button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-3">
                        {log.type === 'ban' ? <Ban className="w-5 h-5 text-red-500" /> :
                         log.type === 'kick' ? <AlertTriangle className="w-5 h-5 text-yellow-500" /> :
                         log.type === 'bolo' ? <FileWarning className="w-5 h-5 text-orange-500" /> :
                         <Gavel className="w-5 h-5 text-blue-500" />}
                        <span className="text-white font-bold">{log.robloxUsername}</span>
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                          log.type === 'ban' ? 'bg-red-900 text-red-300' :
                          log.type === 'kick' ? 'bg-yellow-900 text-yellow-300' :
                          log.type === 'bolo' ? 'bg-orange-900 text-orange-300' :
                          'bg-blue-900 text-blue-300'
                        }`}>{log.type.toUpperCase()}</span>
                        <span className={`px-2 py-0.5 rounded text-xs ${
                          log.status === 'active' ? 'bg-green-900 text-green-300' :
                          log.status === 'pending' ? 'bg-yellow-900 text-yellow-300' :
                          log.status === 'approved' ? 'bg-blue-900 text-blue-300' :
                          log.status === 'denied' ? 'bg-gray-700 text-gray-300' :
                          'bg-gray-800 text-gray-400'
                        }`}>{log.status}</span>
                      </div>
                      <button onClick={() => { setEditingLog(log._id); setEditReason(log.reason); }} className="text-gray-400 hover:text-white"><Edit2 className="w-4 h-4" /></button>
                    </div>
                    <p className="text-gray-300 text-sm mb-1">{log.reason}</p>
                    <p className="text-gray-500 text-xs">By: {log.loggedByUsername} • {new Date(log.timestamp).toLocaleString()}</p>
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}