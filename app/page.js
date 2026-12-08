"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Users, Shield, AlertTriangle, Activity, Server } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function Home() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);
  const [erlcStats, setErlcStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.user) {
          setUser(data.user);
          Promise.all([
            apiFetch("/api/stats/dashboard").then((r) => r.json()).catch(() => null),
            apiFetch("/api/admin/session/status").then((r) => r.json()).catch(() => null),
          ]).then(([s, e]) => {
            setStats(s);
            setErlcStats(e);
            setLoading(false);
          });
        } else {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f0f0f] text-gray-500">
        Loading…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f0f0f] p-4">
        <div className="bg-[#1a1a1a] p-8 rounded-2xl border border-gray-800 text-center max-w-md w-full">
          <h1 className="text-2xl font-bold text-white mb-2">ASRP Dashboard</h1>
          <p className="text-gray-400 mb-6 text-sm">Please sign in to access the dashboard.</p>
          <a href="/api/auth/discord" className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-lg font-bold">
            Sign in with Discord
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 min-w-0">
      <div className="flex items-center justify-between flex-wrap gap-2 min-w-0">
        <h1 className="text-2xl md:text-3xl font-bold text-white truncate">Dashboard</h1>
        <p className="text-gray-400 text-sm md:text-base truncate">Welcome back, {user.global_name || user.username}!</p>
      </div>

      {erlcStats && (
        <div className="bg-[#1a1a1a] p-5 rounded-xl border border-gray-800">
          <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <Server className="w-5 h-5 text-red-500" /> ER:LC Server Status
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-[#0f0f0f] p-3 rounded-lg min-w-0">
              <p className="text-gray-400 text-xs">Players</p>
              <p className="text-xl font-bold text-white">{erlcStats.players}/{erlcStats.maxPlayers}</p>
            </div>
            <div className="bg-[#0f0f0f] p-3 rounded-lg min-w-0">
              <p className="text-gray-400 text-xs">Queue</p>
              <p className="text-xl font-bold text-white">{erlcStats.queue}</p>
            </div>
            <div className="bg-[#0f0f0f] p-3 rounded-lg min-w-0">
              <p className="text-gray-400 text-xs">Staff Online</p>
              <p className="text-xl font-bold text-white">{erlcStats.staff}</p>
            </div>
            <div className="bg-[#0f0f0f] p-3 rounded-lg min-w-0">
              <p className="text-gray-400 text-xs">Join Code</p>
              <p className="text-xl font-bold text-red-500 font-mono">{erlcStats.joinCode}</p>
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span className={`px-3 py-1 rounded text-sm font-bold ${erlcStats.isOnline ? "bg-green-900 text-green-300" : "bg-red-900 text-red-300"}`}>
              {erlcStats.isOnline ? "ONLINE" : "OFFLINE"}
            </span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#1a1a1a] p-5 rounded-xl border border-gray-800 min-w-0">
          <div className="flex items-center gap-3 mb-2">
            <Users className="w-6 h-6 text-blue-500" />
            <span className="text-gray-400 text-sm">Discord Members</span>
          </div>
          <p className="text-2xl font-bold text-white">{stats?.memberCount || 0}</p>
        </div>

        <div className="bg-[#1a1a1a] p-5 rounded-xl border border-gray-800 min-w-0">
          <div className="flex items-center gap-3 mb-2">
            <Shield className="w-6 h-6 text-green-500" />
            <span className="text-gray-400 text-sm">Active Shifts</span>
          </div>
          <p className="text-2xl font-bold text-white">{stats?.activeShifts || 0}</p>
        </div>

        <div className="bg-[#1a1a1a] p-5 rounded-xl border border-gray-800 min-w-0">
          <div className="flex items-center gap-3 mb-2">
            <AlertTriangle className="w-6 h-6 text-yellow-500" />
            <span className="text-gray-400 text-sm">Today's Punishments</span>
          </div>
          <p className="text-2xl font-bold text-white">{stats?.todayPunishments || 0}</p>
        </div>

        <div className="bg-[#1a1a1a] p-5 rounded-xl border border-gray-800 min-w-0">
          <div className="flex items-center gap-3 mb-2">
            <Activity className="w-6 h-6 text-purple-500" />
            <span className="text-gray-400 text-sm">Online Staff</span>
          </div>
          <p className="text-2xl font-bold text-white">{stats?.onlineStaff || 0}</p>
        </div>
      </div>

      <div className="bg-[#1a1a1a] p-5 rounded-xl border border-gray-800">
        <h2 className="text-lg font-bold text-white mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button onClick={() => router.push("/staff")} className="bg-red-600 hover:bg-red-700 text-white p-4 rounded-lg font-bold flex items-center justify-center gap-2 text-sm md:text-base">
            <Shield className="w-5 h-5" /> Staff Panel
          </button>
          <button onClick={() => router.push("/management")} className="bg-orange-600 hover:bg-orange-700 text-white p-4 rounded-lg font-bold flex items-center justify-center gap-2 text-sm md:text-base">
            <Activity className="w-5 h-5" /> Management
          </button>
          <button onClick={() => router.push("/administration")} className="bg-purple-600 hover:bg-purple-700 text-white p-4 rounded-lg font-bold flex items-center justify-center gap-2 text-sm md:text-base">
            <Users className="w-5 h-5" /> Administration
          </button>
        </div>
      </div>
    </div>
  );
}