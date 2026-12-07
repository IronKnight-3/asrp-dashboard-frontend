'use client';
import { useEffect, useState } from 'react';
import { Users, Activity, ShieldAlert, MessageSquare, ArrowRight, Server, Clock } from 'lucide-react';
import { useSession } from 'next-auth/react';

export default function Home() {
  const { data: session } = useSession();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    fetch('https://asrp-dash-start.onrender.com/api/stats')
      .then(res => res.json())
      .then(data => setStats(data))
      .catch(() => {});
  }, []);

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-700 space-y-8">
      
      {/* Welcome Banner with RED Gradient */}
      <div className="bg-gradient-to-r from-[#ED4245] to-[#A12426] rounded-2xl p-8 flex justify-between items-center shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl -mr-20 -mt-20"></div>
        <div className="relative z-10">
          <h1 className="text-3xl font-bold text-white mb-2">Welcome back, {session?.user?.name || 'Staff'}!</h1>
          <p className="text-red-100">Here is what is happening in the Arkansas State Roleplay community today.</p>
        </div>
        <ShieldAlert size={80} className="text-white/20 absolute right-8 top-4" />
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-[#1e1f22] p-6 rounded-xl border border-white/5 shadow-xl hover:border-[#ED4245]/50 transition-all group">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 bg-[#ED4245]/10 rounded-lg group-hover:bg-[#ED4245]/20 transition-all">
              <Users className="text-[#ED4245]" size={24} />
            </div>
            <span className="text-xs font-bold text-green-400 bg-green-400/10 px-2 py-1 rounded">Active</span>
          </div>
          <h3 className="text-gray-400 text-sm font-semibold mb-1">Total Members</h3>
          <p className="text-3xl font-bold text-white">{stats?.members || 0}</p>
        </div>

        <div className="bg-[#1e1f22] p-6 rounded-xl border border-white/5 shadow-xl hover:border-green-500/50 transition-all group">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 bg-green-500/10 rounded-lg group-hover:bg-green-500/20 transition-all">
              <Clock className="text-green-400" size={24} />
            </div>
          </div>
          <h3 className="text-gray-400 text-sm font-semibold mb-1">Active Shifts</h3>
          <p className="text-3xl font-bold text-white">{stats?.activeShifts || 0}</p>
        </div>

        <div className="bg-[#1e1f22] p-6 rounded-xl border border-white/5 shadow-xl hover:border-red-500/50 transition-all group">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 bg-red-500/10 rounded-lg group-hover:bg-red-500/20 transition-all">
              <ShieldAlert className="text-red-400" size={24} />
            </div>
            {stats?.pendingAlerts > 0 && <span className="text-xs font-bold text-red-400 bg-red-400/10 px-2 py-1 rounded animate-pulse">Action Needed</span>}
          </div>
          <h3 className="text-gray-400 text-sm font-semibold mb-1">Pending Alerts</h3>
          <p className="text-3xl font-bold text-white">{stats?.pendingAlerts || 0}</p>
        </div>

        <div className="bg-[#1e1f22] p-6 rounded-xl border border-white/5 shadow-xl hover:border-blue-500/50 transition-all group">
          <div className="flex justify-between items-start mb-4">
            <div className="p-3 bg-blue-500/10 rounded-lg group-hover:bg-blue-500/20 transition-all">
              <MessageSquare className="text-blue-400" size={24} />
            </div>
          </div>
          <h3 className="text-gray-400 text-sm font-semibold mb-1">Messages Today</h3>
          <p className="text-3xl font-bold text-white">{stats?.messagesToday || 0}</p>
        </div>
      </div>

      {/* Quick Links / Info Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#1e1f22] p-6 rounded-xl border border-white/5 shadow-xl">
          <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2"><Server size={20} className="text-[#ED4245]"/> Server Infrastructure</h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-white/5 rounded-lg">
              <span className="text-gray-300">Discord Gateway</span>
              <span className="text-green-400 font-bold flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-green-400"></div> Online</span>
            </div>
            <div className="flex items-center justify-between p-4 bg-white/5 rounded-lg">
              <span className="text-gray-300">API Server (Render)</span>
              <span className="text-green-400 font-bold flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-green-400"></div> Online</span>
            </div>
            <div className="flex items-center justify-between p-4 bg-white/5 rounded-lg">
              <span className="text-gray-300">Database (MongoDB)</span>
              <span className="text-green-400 font-bold flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-green-400"></div> Connected</span>
            </div>
          </div>
        </div>

        <div className="bg-[#1e1f22] p-6 rounded-xl border border-white/5 shadow-xl">
          <h2 className="text-xl font-bold text-white mb-4">Quick Actions</h2>
          <div className="space-y-3">
            <a href="/watchdog" className="flex items-center justify-between p-4 bg-white/5 hover:bg-white/10 rounded-lg transition-all group">
              <span className="text-gray-300 font-medium group-hover:text-white">Go to Moderation Panel</span>
              <ArrowRight size={18} className="text-gray-500 group-hover:text-white transition-all" />
            </a>
            {session?.user?.isManager && (
              <a href="/marketplace" className="flex items-center justify-between p-4 bg-white/5 hover:bg-white/10 rounded-lg transition-all group">
                <span className="text-gray-300 font-medium group-hover:text-white">View Marketplace Queue</span>
                <ArrowRight size={18} className="text-gray-500 group-hover:text-white transition-all" />
              </a>
            )}
            <div className="flex items-center justify-between p-4 bg-white/5 rounded-lg opacity-50 cursor-not-allowed">
              <span className="text-gray-300 font-medium">View Server Logs (Coming Soon)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}