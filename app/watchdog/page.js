'use client';
import { useEffect, useState } from 'react';
import { ShieldAlert, Activity, Power, Play, RefreshCw } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAutoRefresh } from '@/lib/realtime';
import { notify, confirmAction } from "@/lib/dialog";

export default function Watchdog() {
  const [alerts, setAlerts] = useState([]);
  const [erlc, setErlc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);

  const fetchData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [alertsRes, erlcRes] = await Promise.all([
        apiFetch('/api/watchdog'),
        apiFetch('/api/admin/session/status')
      ]);
      setAlerts(await alertsRes.json());
      setErlc(await erlcRes.json());
    } catch (e) {
      console.error(e);
    }
    if (!silent) setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);
  useAutoRefresh(["staff-ops"], () => fetchData(true), 0);

  useEffect(() => {
    const iv = setInterval(() => fetchData(true), 30000);
    return () => clearInterval(iv);
  }, []);

  const handleAction = async (id, action) => {
    setActionLoading(`${id}-${action}`);
    try {
      await apiFetch(`/api/watchdog/${id}/action`, {
        method: 'POST', 
        body: JSON.stringify({ action })
      });
      setAlerts(alerts.filter(a => a._id !== id));
    } catch (err) {
      notify("Action failed");
    }
    setActionLoading(null);
  };

  const handleSession = async (action) => {
    setActionLoading(action);
    try {
      await apiFetch(`/api/admin/session/${action}`, {
        method: 'POST', 
        body: JSON.stringify({ action })
      });
      notify(`Session ${action} executed!`);
    } catch (err) {
      notify("Failed to execute session command");
    }
    setActionLoading(null);
  };

  if (loading) return <div className="text-white text-center mt-20 animate-pulse">Connecting to API...</div>;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      <div className="bg-[#1e1f22] p-8 rounded-xl border border-white/5 shadow-2xl flex flex-col md:flex-row gap-6 justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-white flex items-center gap-2 mb-2"><Activity className="text-[#ED4245]"/> ER:LC Status</h2>
          <div className="flex gap-6 text-gray-400 text-sm">
            <p>Players: <span className="text-white font-bold">{erlc?.players || 0}/{erlc?.maxPlayers || 40}</span></p>
            <p>Queue: <span className="text-white font-bold">{erlc?.queue || 0}</span></p>
            <p>Join Code: <span className="text-white font-bold bg-white/10 px-2 py-1 rounded">{erlc?.joinCode || 'N/A'}</span></p>
          </div>
        </div>
        <div className="flex gap-3">
          <button onClick={() => handleSession('start')} disabled={actionLoading === 'start'} className="flex items-center gap-2 bg-[#ED4245] hover:bg-[#d33c3f] text-white px-6 py-2 rounded-lg font-medium transition-all shadow-lg shadow-[#ED4245]/20">
             <Play size={18}/> Start Session
          </button>
          <button onClick={() => handleSession('shutdown')} disabled={actionLoading === 'shutdown'} className="flex items-center gap-2 bg-gray-700 hover:bg-gray-600 text-white px-6 py-2 rounded-lg font-medium transition-all">
             <Power size={18}/> Shutdown
          </button>
          <button onClick={fetchData} className="bg-white/10 hover:bg-white/20 text-white p-2 rounded-lg transition-all"><RefreshCw size={20}/></button>
        </div>
      </div>

      <div>
        <h2 className="text-2xl font-bold text-white flex items-center gap-2 mb-4"><ShieldAlert className="text-red-500"/> Watchdog Alerts</h2>
        <div className="bg-[#1e1f22] rounded-xl border border-white/5 overflow-x-auto">
          <table className="w-full min-w-[620px] text-left">
            <thead>
              <tr className="bg-white/5 text-gray-400 text-sm">
                <th className="p-4 border-b border-white/10">Target</th>
                <th className="p-4 border-b border-white/10">Reason</th>
                <th className="p-4 border-b border-white/10 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {alerts.length === 0 ? (
                <tr><td colSpan="3" className="p-6 text-center text-gray-500">No active alerts.</td></tr>
              ) : alerts.map(alert => (
                <tr key={alert._id} className="border-b border-white/5 hover:bg-white/5">
                  <td className="p-4 font-bold text-white">{alert.targetUsername}
                    {alert.suggestedPunishment && <span className="block mt-1 text-[11px] font-bold text-amber-300">Suggested: {alert.suggestedPunishment}{typeof alert.repeatWindowCount === "number" && alert.repeatWindowCount > 0 ? ` · alert #${alert.repeatWindowCount + 1} in 7 days` : ""}</span>}
                  </td>
                  <td className="p-4 text-red-400 text-sm">{alert.alertType}</td>
                  <td className="p-4 text-right space-x-2">
                    <button onClick={() => handleAction(alert._id, 'warn')} className={`bg-amber-500/20 text-amber-400 px-4 py-1 rounded hover:bg-amber-500 hover:text-white transition-all ${String(alert.suggestedPunishment || "").toLowerCase() === 'warn' ? 'ring-2 ring-amber-400' : ''}`}>Warn</button>
                    <button onClick={() => handleAction(alert._id, 'kick')} className={`bg-orange-500/20 text-orange-400 px-4 py-1 rounded hover:bg-orange-500 hover:text-white transition-all ${String(alert.suggestedPunishment || "").toLowerCase() === 'kick' ? 'ring-2 ring-orange-400' : ''}`}>Kick</button>
                    <button onClick={() => handleAction(alert._id, 'ban')} className={`bg-red-500/20 text-red-400 px-4 py-1 rounded hover:bg-red-500 hover:text-white transition-all ${String(alert.suggestedPunishment || "").toLowerCase() === 'ban' ? 'ring-2 ring-red-400' : ''}`}>Ban</button>
                    <button onClick={() => handleAction(alert._id, 'dismiss')} className="bg-gray-500/20 text-gray-400 px-4 py-1 rounded hover:bg-gray-500 hover:text-white transition-all">Dismiss</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}