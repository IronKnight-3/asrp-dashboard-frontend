"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Users, Shield, AlertTriangle, Activity, Server, ArrowRight, Zap } from "lucide-react";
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
          ]).then(([s, e]) => { setStats(s); setErlcStats(e); setLoading(false); });
        } else setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-zinc-500 animate-pulse">Loading dashboard…</div>;
  if (!user) return null;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight">Dashboard</h1>
          <p className="text-zinc-400 mt-1">Welcome back, <span className="text-white font-semibold">{user.global_name || user.username}</span>.</p>
        </div>
        <div className="flex gap-2">
          <span className="flex items-center gap-2 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-4 py-2 rounded-xl text-sm font-bold shadow-[0_0_15px_rgba(16,185,129,0.1)]">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> System Online
          </span>
        </div>
      </div>

      {/* ER:LC Status Banner */}
      {erlcStats && (
        <div className="bg-gradient-to-r from-zinc-900 to-[#18181b] border border-zinc-800/80 rounded-2xl p-6 relative overflow-hidden group hover:border-zinc-700 transition-colors">
          <div className="absolute top-0 right-0 w-64 h-64 bg-rose-500/5 rounded-full blur-3xl group-hover:bg-rose-500/10 transition-colors pointer-events-none" />
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Server className="w-5 h-5 text-rose-500" /> ER:LC Live Server
            </h2>
            <span className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-widest border ${erlcStats.isOnline ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border-rose-500/20"}`}>
              {erlcStats.isOnline ? "Online" : "Offline"}
            </span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 relative z-10">
            <div className="bg-[#09090b] border border-zinc-800/50 p-4 rounded-xl hover:border-zinc-700 transition-colors">
              <p className="text-zinc-500 text-xs font-bold uppercase tracking-wider mb-1">Players</p>
              <p className="text-2xl font-extrabold text-white tabular-nums">{erlcStats.players}<span className="text-zinc-500 text-sm">/{erlcStats.maxPlayers}</span></p>
            </div>
            <div className="bg-[#09090b] border border-zinc-800/50 p-4 rounded-xl hover:border-zinc-700 transition-colors">
              <p className="text-zinc-500 text-xs font-bold uppercase tracking-wider mb-1">Queue</p>
              <p className="text-2xl font-extrabold text-white tabular-nums">{erlcStats.queue}</p>
            </div>
            <div className="bg-[#09090b] border border-zinc-800/50 p-4 rounded-xl hover:border-zinc-700 transition-colors">
              <p className="text-zinc-500 text-xs font-bold uppercase tracking-wider mb-1">Staff In-Game</p>
              <p className="text-2xl font-extrabold text-white tabular-nums">{erlcStats.staff}</p>
            </div>
            <div className="bg-[#09090b] border border-zinc-800/50 p-4 rounded-xl hover:border-zinc-700 transition-colors">
              <p className="text-zinc-500 text-xs font-bold uppercase tracking-wider mb-1">Join Code</p>
              <p className="text-2xl font-extrabold text-rose-400 font-mono tracking-wider">{erlcStats.joinCode}</p>
            </div>
          </div>
        </div>
      )}

      {/* Discord Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Discord Members", value: stats?.memberCount, icon: Users, color: "text-blue-400", bg: "bg-blue-500/10 border-blue-500/20" },
          { label: "Active Shifts", value: stats?.activeShifts, icon: Shield, color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20" },
          { label: "Today's Punishments", value: stats?.todayPunishments, icon: AlertTriangle, color: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/20" },
          { label: "Online Staff", value: stats?.onlineStaff, icon: Activity, color: "text-purple-400", bg: "bg-purple-500/10 border-purple-500/20" },
        ].map((s) => (
          <div key={s.label} className="bg-[#18181b] border border-zinc-800/80 p-5 rounded-2xl hover:border-zinc-700 transition-all hover:-translate-y-1 group">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-4 border ${s.bg} ${s.color}`}>
              <s.icon className="w-5 h-5" />
            </div>
            <p className="text-zinc-500 text-xs font-bold uppercase tracking-wider">{s.label}</p>
            <p className="text-3xl font-extrabold text-white mt-1 tabular-nums">{s.value || 0}</p>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-lg font-bold text-white mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <button onClick={() => router.push("/staff")} className="group relative overflow-hidden bg-[#18181b] border border-zinc-800 p-6 rounded-2xl text-left hover:border-rose-500/50 transition-all duration-300 hover:shadow-[0_0_30px_rgba(225,29,72,0.1)]">
            <div className="absolute inset-0 bg-gradient-to-r from-rose-500/0 to-rose-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
            <Shield className="w-8 h-8 text-rose-500 mb-4 group-hover:scale-110 transition-transform" />
            <h3 className="text-white font-bold text-lg">Staff Panel</h3>
            <p className="text-zinc-500 text-sm mt-1">Manage shifts & log punishments</p>
            <ArrowRight className="w-5 h-5 text-rose-500 absolute bottom-6 right-6 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
          </button>

          <button onClick={() => router.push("/management")} className="group relative overflow-hidden bg-[#18181b] border border-zinc-800 p-6 rounded-2xl text-left hover:border-amber-500/50 transition-all duration-300 hover:shadow-[0_0_30px_rgba(245,158,11,0.1)]">
            <div className="absolute inset-0 bg-gradient-to-r from-amber-500/0 to-amber-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
            <Activity className="w-8 h-8 text-amber-500 mb-4 group-hover:scale-110 transition-transform" />
            <h3 className="text-white font-bold text-lg">Management</h3>
            <p className="text-zinc-500 text-sm mt-1">Server sessions & LOA approvals</p>
            <ArrowRight className="w-5 h-5 text-amber-500 absolute bottom-6 right-6 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
          </button>

          <button onClick={() => router.push("/administration")} className="group relative overflow-hidden bg-[#18181b] border border-zinc-800 p-6 rounded-2xl text-left hover:border-purple-500/50 transition-all duration-300 hover:shadow-[0_0_30px_rgba(168,85,247,0.1)]">
            <div className="absolute inset-0 bg-gradient-to-r from-purple-500/0 to-purple-500/5 opacity-0 group-hover:opacity-100 transition-opacity" />
            <Users className="w-8 h-8 text-purple-500 mb-4 group-hover:scale-110 transition-transform" />
            <h3 className="text-white font-bold text-lg">Administration</h3>
            <p className="text-zinc-500 text-sm mt-1">Staff management & audits</p>
            <ArrowRight className="w-5 h-5 text-purple-500 absolute bottom-6 right-6 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
          </button>
        </div>
      </div>
    </div>
  );
}