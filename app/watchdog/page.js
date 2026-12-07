'use client';
import { useEffect, useState } from 'react';
import { ShieldAlert } from 'lucide-react';

export default function Watchdog() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('https://asrp-dash-start.onrender.com/api/watchdog')
      .then(res => res.json())
      .then(data => {
        setAlerts(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-red-500"></div>
        <p className="ml-4 text-gray-400">Waking up API server (this takes ~50s on free tier)...</p>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <h1 className="text-3xl font-bold text-white mb-8 flex items-center gap-3">
        <ShieldAlert className="text-red-500" /> Watchdog Alerts
      </h1>
      
      <div className="bg-white/5 backdrop-blur-md rounded-xl border border-white/10 overflow-hidden shadow-2xl">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-white/5 text-gray-400 text-sm">
              <th className="p-5 border-b border-white/10 font-semibold">Target User</th>
              <th className="p-5 border-b border-white/10 font-semibold">Reason</th>
              <th className="p-5 border-b border-white/10 font-semibold">Time</th>
              <th className="p-5 border-b border-white/10 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {alerts.length === 0 ? (
              <tr>
                <td colSpan="4" className="p-8 text-center text-gray-500">
                  No pending watchdog alerts. The server is safe! 🛡️
                </td>
              </tr>
            ) : (
              alerts.map(alert => (
                <tr key={alert._id} className="border-b border-white/5 hover:bg-white/5 transition-colors group">
                  <td className="p-5 font-semibold text-white">{alert.targetUsername}</td>
                  <td className="p-5 text-red-400 text-sm">{alert.alertType} - {alert.aiReason}</td>
                  <td className="p-5 text-gray-400 text-sm">
                    {new Date(alert.createdAt).toLocaleTimeString()}
                  </td>
                  <td className="p-5 text-right space-x-3">
                    <button className="bg-green-500/10 text-green-400 border border-green-500/20 hover:bg-green-500 hover:text-white px-4 py-2 rounded-lg text-sm font-medium transition-all">Approve</button>
                    <button className="bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500 hover:text-white px-4 py-2 rounded-lg text-sm font-medium transition-all">Deny</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}