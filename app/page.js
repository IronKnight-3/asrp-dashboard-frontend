"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Users, Shield, AlertTriangle, Activity, TrendingUp } from "lucide-react";

export default function Home() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.user) {
          setUser(data.user);
          // Fetch stats
          fetch("/api/stats/dashboard")
            .then((r) => r.json())
            .then((s) => {
              setStats(s);
              setLoading(false);
            })
            .catch(() => setLoading(false));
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
          <a
            href="/api/auth/discord"
            className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-lg font-bold"
          >
            Sign in with Discord
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-white">Dashboard</h1>
        <p className="text-gray-400">Welcome back, {user.global_name || user.username}!</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800">
          <div className="flex items-center gap-3 mb-3">
            <Users className="w-8 h-8 text-blue-500" />
            <span className="text-gray-400 text-sm">Discord Members</span>
          </div>
          <p className="text-3xl font-bold text-white">{stats?.memberCount || 0}</p>
        </div>

        <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800">
          <div className="flex items-center gap-3 mb-3">
            <Shield className="w-8 h-8 text-green-500" />
            <span className="text-gray-400 text-sm">Active Shifts</span>
          </div>
          <p className="text-3xl font-bold text-white">{stats?.activeShifts || 0}</p>
        </div>

        <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800">
          <div className="flex items-center gap-3 mb-3">
            <AlertTriangle className="w-8 h-8 text-yellow-500" />
            <span className="text-gray-400 text-sm">Today's Punishments</span>
          </div>
          <p className="text-3xl font-bold text-white">{stats?.todayPunishments || 0}</p>
        </div>

        <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800">
          <div className="flex items-center gap-3 mb-3">
            <Activity className="w-8 h-8 text-purple-500" />
            <span className="text-gray-400 text-sm">Online Staff</span>
          </div>
          <p className="text-3xl font-bold text-white">{stats?.onlineStaff || 0}</p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800">
        <h2 className="text-xl font-bold text-white mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            onClick={() => router.push("/staff")}
            className="bg-red-600 hover:bg-red-700 text-white p-6 rounded-lg font-bold flex items-center justify-center gap-2"
          >
            <Shield className="w-5 h-5" /> Staff Panel
          </button>
          <button
            onClick={() => router.push("/management")}
            className="bg-orange-600 hover:bg-orange-700 text-white p-6 rounded-lg font-bold flex items-center justify-center gap-2"
          >
            <TrendingUp className="w-5 h-5" /> Management
          </button>
          <button
            onClick={() => router.push("/administration")}
            className="bg-purple-600 hover:bg-purple-700 text-white p-6 rounded-lg font-bold flex items-center justify-center gap-2"
          >
            <Users className="w-5 h-5" /> Administration
          </button>
        </div>
      </div>
    </div>
  );
}