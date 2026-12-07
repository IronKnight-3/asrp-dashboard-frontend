"use client";
import { useState, useEffect } from "react";
import { Clock, Play, Pause, Square, CheckCircle, TrendingUp } from "lucide-react";

export default function StaffPage() {
  const [shift, setShift] = useState(null);
  const [weekly, setWeekly] = useState({ totalMs: 0, quotaMs: 0, percentage: 0, shiftCount: 0 });
  const [loading, setLoading] = useState(false);
  const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

  const fetchShift = async () => {
    try {
      const res = await fetch(`${API_URL}/api/staff/shift/me`);
      const data = await res.json();
      setShift(data.shift);
    } catch (err) { console.error(err); }
  };

  const fetchWeekly = async () => {
    try {
      const res = await fetch(`${API_URL}/api/staff/shift/weekly`);
      const data = await res.json();
      setWeekly(data);
    } catch (err) { console.error(err); }
  };

  useEffect(() => {
    fetchShift();
    fetchWeekly();
    const interval = setInterval(fetchShift, 30000); // Refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const shiftAction = async (endpoint) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/staff/shift/${endpoint}`, { method: "POST" });
      const data = await res.json();
      if (data.success) {
        fetchShift();
        fetchWeekly();
      } else {
        alert(data.error);
      }
    } catch (err) { alert("Failed"); }
    setLoading(false);
  };

  const formatMs = (ms) => {
    const totalMinutes = Math.floor(ms / 60000);
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  const getCurrentDuration = () => {
    if (!shift) return 0;
    const elapsed = Date.now() - new Date(shift.startedAt).getTime();
    const breakTime = shift.status === 'break' && shift.breakStartedAt
      ? Date.now() - new Date(shift.breakStartedAt).getTime()
      : 0;
    return elapsed - (shift.totalBreakMs || 0) - breakTime;
  };

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold text-white">Staff Tools</h1>

      {/* Shift Status Card */}
      <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Clock className="w-6 h-6 text-green-500" /> Shift Manager
            </h2>
            <p className="text-gray-400 mt-1">
              Status: <span className={shift ? "text-green-500 font-bold" : "text-red-500 font-bold"}>
                {shift ? (shift.status === 'break' ? 'On Break' : 'On Duty') : 'Off Duty'}
              </span>
            </p>
            {shift && (
              <p className="text-2xl font-bold text-white mt-2">{formatMs(getCurrentDuration())}</p>
            )}
          </div>
          <div className="flex gap-2">
            {!shift && (
              <button onClick={() => shiftAction('start')} disabled={loading} className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-bold">
                <Play className="w-5 h-5" /> Start Shift
              </button>
            )}
            {shift?.status === 'active' && (
              <button onClick={() => shiftAction('pause')} disabled={loading} className="flex items-center gap-2 bg-yellow-600 hover:bg-yellow-700 text-white px-6 py-3 rounded-lg font-bold">
                <Pause className="w-5 h-5" /> Go On Break
              </button>
            )}
            {shift?.status === 'break' && (
              <button onClick={() => shiftAction('resume')} disabled={loading} className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-bold">
                <CheckCircle className="w-5 h-5" /> Resume
              </button>
            )}
            {shift && (
              <button onClick={() => shiftAction('end')} disabled={loading} className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg font-bold">
                <Square className="w-5 h-5" /> End Shift
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Weekly Quota */}
      <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800">
        <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-4">
          <TrendingUp className="w-6 h-6 text-blue-500" /> Weekly Quota
        </h2>
        <div className="space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Progress</span>
            <span className="text-white font-bold">{formatMs(weekly.totalMs)} / {formatMs(weekly.quotaMs)} ({weekly.percentage}%)</span>
          </div>
          <div className="w-full bg-gray-800 rounded-full h-3">
            <div className="bg-gradient-to-r from-blue-500 to-green-500 h-3 rounded-full transition-all" style={{ width: `${weekly.percentage}%` }}></div>
          </div>
          <div className="flex justify-between text-xs text-gray-500">
            <span>{weekly.shiftCount} shifts this week</span>
            <span>{weekly.percentage >= 100 ? '✅ Quota met!' : `${formatMs(weekly.quotaMs - weekly.totalMs)} remaining`}</span>
          </div>
        </div>
      </div>
    </div>
  );
}