"use client";
import { useState, useEffect } from "react";
import { ShieldAlert, Ban, AlertTriangle, Gavel, RefreshCw, Search, Edit2, Check, X, FileWarning, Users } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction } from "@/lib/dialog";
import { isHighRank } from "@/lib/roles";

// BUG FIXES vs the old version of this page:
// - It fetched the API directly (no auth header, localhost fallback), so
//   every request 401'd. Now it goes through the /api/proxy like every
//   other page via apiFetch().
// - It called GET /api/erlc/players, which didn't exist on the API
//   (that endpoint now exists, but player data comes from session status).
// - The Edit button showed for everyone; editing punishments is High Rank+.

const INPUT = "bg-black/40 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";

export default function ModerationPage() {
  const [players, setPlayers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [actionTarget, setActionTarget] = useState(null);
  const [actionType, setActionType] = useState("ban");
  const [reason, setReason] = useState("");
  const [editingLog, setEditingLog] = useState(null);
  const [editReason, setEditReason] = useState("");
  const [boloUsername, setBoloUsername] = useState("");
  const [boloReason, setBoloReason] = useState("");

  const highRank = isHighRank(role);

  const fetchPlayers = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await apiFetch("/api/admin/session/status");
      const data = await res.json();
      setPlayers(Array.isArray(data.playerList) ? data.playerList : []);
    } catch (err) {
      console.error("Failed to fetch players:", err);
    }
    if (!silent) setLoading(false);
  };

  const fetchLogs = async () => {
    try {
      const res = await apiFetch("/api/erlc/punishments");
      const data = await res.json();
      setLogs(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Failed to fetch logs:", err);
    }
  };

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setRole(d.role || null)).catch(() => {});
    fetchPlayers();
    fetchLogs();
    const iv = setInterval(() => { fetchPlayers(true); fetchLogs(); }, 30000);
    return () => clearInterval(iv);
  }, []);
  useAutoRefresh(["staff-ops", "status"], () => { fetchPlayers(true); fetchLogs(); }, 0);

  const executeAction = async () => {
    if (!actionTarget || !reason) return notify("Username and reason required");
    try {
      const res = await apiFetch("/api/erlc/punish", {
        method: "POST",
        body: JSON.stringify({ targetUsername: actionTarget, action: actionType, reason }),
      });
      const data = await res.json();
      if (data.success) {
        notify(`${actionType.toUpperCase()} executed!`);
        setActionTarget(null);
        setReason("");
        fetchLogs();
      } else {
        notify(`Error: ${data.error}`);
      }
    } catch (err) {
      notify(err.message || "Failed");
    }
  };

  const createBOLO = async () => {
    if (!boloUsername || !boloReason) return notify("Username and reason required");
    try {
      const res = await apiFetch("/api/erlc/bolo", {
        method: "POST",
        body: JSON.stringify({ targetUsername: boloUsername, reason: boloReason }),
      });
      const data = await res.json();
      if (data.success) {
        notify("BOLO created!");
        setBoloUsername("");
        setBoloReason("");
        fetchLogs();
      } else {
        notify(`Error: ${data.error}`);
      }
    } catch (err) {
      notify(err.message || "Failed");
    }
  };

  const updateLog = async (id, updates) => {
    try {
      const res = await apiFetch(`/api/erlc/punishments/${id}`, {
        method: "PATCH",
        body: JSON.stringify(updates),
      });
      const data = await res.json().catch(() => ({}));
      if (data.success) {
        setEditingLog(null);
        fetchLogs();
      } else {
        notify(`Error: ${data.error || "Failed to update"}`);
      }
    } catch (err) {
      notify("Failed to update");
    }
  };

  const filteredPlayers = players.filter((p) =>
    (p.username || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">ER:LC Moderation Panel</h1>
        <p className="text-zinc-400 mt-1 text-sm">Live players, quick actions and punishment logs. Editing logs is High Rank+ only.</p>
      </div>

      {/* Live Player List */}
      <div className="card p-6">
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-rose-500" /> Live Server Players ({players.length})
          </h2>
          <button onClick={fetchPlayers} disabled={loading} className="flex items-center gap-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white px-4 py-2 rounded-xl text-sm font-bold transition-all active:scale-[0.97] disabled:opacity-50">
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>

        <div className="relative mb-4">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search players..."
            className={`${INPUT} w-full pl-10`}
          />
        </div>

        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {filteredPlayers.length === 0 ? (
            <p className="text-zinc-500 text-center py-8 italic text-sm">No players found or server offline</p>
          ) : (
            filteredPlayers.map((player, idx) => (
              <div key={`${player.username}-${idx}`} className="bg-black/40 p-4 rounded-xl border border-white/5 flex items-center justify-between gap-3 min-w-0">
                <div className="min-w-0">
                  <p className="text-white font-bold truncate">{player.username}</p>
                  {player.robloxId && <p className="text-zinc-500 text-xs font-mono">ID: {player.robloxId}</p>}
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={() => { setActionTarget(player.username); setActionType("warn"); }} className="bg-blue-600/15 hover:bg-blue-600 text-blue-300 hover:text-white border border-blue-600/25 px-3.5 py-1.5 rounded-lg text-sm font-bold transition-all">Warn</button>
                  <button onClick={() => { setActionTarget(player.username); setActionType("kick"); }} className="bg-amber-600/15 hover:bg-amber-600 text-amber-300 hover:text-white border border-amber-600/25 px-3.5 py-1.5 rounded-lg text-sm font-bold transition-all">Kick</button>
                  <button onClick={() => { setActionTarget(player.username); setActionType("ban"); }} className="bg-rose-600/15 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-600/25 px-3.5 py-1.5 rounded-lg text-sm font-bold transition-all">Ban</button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Action Modal */}
      {actionTarget && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setActionTarget(null)}>
          <div className="bg-zinc-900 border border-white/10 p-6 rounded-2xl w-full max-w-md shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-xl font-bold text-white mb-4">Execute {actionType.toUpperCase()} on {actionTarget}</h3>
            <div className="grid grid-cols-3 gap-2 mb-4">
              {["warn", "kick", "ban"].map(type => (
                <button key={type} onClick={() => setActionType(type)} className={`px-4 py-2 rounded-lg font-bold text-sm transition-all ${actionType === type ? "bg-rose-600 text-white shadow-lg shadow-rose-900/30" : "bg-white/5 text-zinc-400 hover:text-white border border-white/5"}`}>{type}</button>
              ))}
            </div>
            <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason..." className={`${INPUT} w-full h-24 mb-4`} />
            <div className="flex gap-2">
              <button onClick={executeAction} className="flex-1 inline-flex items-center justify-center bg-rose-600 hover:bg-rose-500 text-white px-6 py-2.5 rounded-xl font-bold text-sm transition-all active:scale-[0.97]">Execute</button>
              <button onClick={() => { setActionTarget(null); setReason(""); }} className="bg-white/5 hover:bg-white/10 border border-white/10 text-white px-6 py-2.5 rounded-xl font-bold text-sm transition-all">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* BOLO Section */}
      <div className="card p-6">
        <h2 className="text-lg font-bold text-white flex items-center gap-2 mb-4">
          <FileWarning className="w-5 h-5 text-orange-500" /> Create BOLO <span className="text-zinc-500 text-sm font-semibold">(Ban On Look Out)</span>
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input type="text" value={boloUsername} onChange={(e) => setBoloUsername(e.target.value)} placeholder="Roblox Username" className={INPUT} />
          <input type="text" value={boloReason} onChange={(e) => setBoloReason(e.target.value)} placeholder="Reason" className={INPUT} />
        </div>
        <button onClick={createBOLO} className="mt-4 bg-orange-600 hover:bg-orange-500 text-white px-6 py-2.5 rounded-xl font-bold text-sm transition-all active:scale-[0.97] shadow-lg shadow-orange-900/20">Submit BOLO</button>
      </div>

      {/* Punishment Logs */}
      <div className="card p-6">
        <h2 className="text-lg font-bold text-white flex items-center gap-2 mb-6">
          <ShieldAlert className="w-5 h-5 text-rose-500" /> Punishment Logs
          {!highRank && <span className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold ml-1">view only</span>}
        </h2>
        <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
          {logs.length === 0 ? (
            <p className="text-zinc-500 text-center py-8 italic text-sm">No punishments yet</p>
          ) : (
            logs.map((log) => {
              const type = (log.type || log.action || "warning").toLowerCase();
              return (
                <div key={log._id} className="bg-black/40 p-4 rounded-xl border border-white/5 hover:border-white/10 transition-colors">
                  {editingLog === log._id ? (
                    <div className="space-y-3">
                      <input type="text" value={editReason} onChange={(e) => setEditReason(e.target.value)} className={`${INPUT} w-full`} />
                      <div className="flex gap-2">
                        <button onClick={() => updateLog(log._id, { reason: editReason })} className="bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-1.5 rounded-lg text-sm font-bold flex items-center gap-1.5 transition-all"><Check className="w-4 h-4" /> Save</button>
                        <button onClick={() => setEditingLog(null)} className="bg-white/5 hover:bg-white/10 border border-white/10 text-white px-3.5 py-1.5 rounded-lg text-sm font-bold transition-all"><X className="w-4 h-4" /></button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between mb-2 gap-3">
                        <div className="flex items-center gap-3 min-w-0 flex-wrap">
                          {type === "ban" ? <Ban className="w-5 h-5 text-rose-500 shrink-0" /> :
                           type === "kick" ? <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" /> :
                           type === "bolo" ? <FileWarning className="w-5 h-5 text-orange-500 shrink-0" /> :
                           <Gavel className="w-5 h-5 text-blue-500 shrink-0" />}
                          <span className="text-white font-bold truncate">{log.robloxUsername}</span>
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                            type === "ban" ? "bg-rose-500/10 text-rose-300 border-rose-500/20" :
                            type === "kick" ? "bg-amber-500/10 text-amber-300 border-amber-500/20" :
                            type === "bolo" ? "bg-orange-500/10 text-orange-300 border-orange-500/20" :
                            "bg-blue-500/10 text-blue-300 border-blue-500/20"
                          }`}>{type}</span>
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                            log.status === "active" ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/20" :
                            log.status === "pending" ? "bg-amber-500/10 text-amber-300 border-amber-500/20" :
                            log.status === "approved" ? "bg-blue-500/10 text-blue-300 border-blue-500/20" :
                            log.status === "denied" ? "bg-zinc-500/10 text-zinc-300 border-zinc-500/20" :
                            "bg-white/5 text-zinc-400 border-white/10"
                          }`}>{log.status || "active"}</span>
                        </div>
                        {highRank && log.status !== "voided" && (
                          <button onClick={() => { setEditingLog(log._id); setEditReason(log.reason || ""); }} title="Edit punishment (High Rank+)" className="text-zinc-500 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 p-2 rounded-lg transition-all shrink-0"><Edit2 className="w-4 h-4" /></button>
                        )}
                      </div>
                      <p className="text-zinc-300 text-sm mb-1">{log.reason}</p>
                      <p className="text-zinc-500 text-xs">By: {log.loggedByUsername || "Dashboard"} • {log.timestamp ? new Date(log.timestamp).toLocaleString() : ""}</p>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
