'use client';
import { useEffect, useState } from 'react';
import { Activity, Users, ShieldAlert, MessageSquare, Mic } from 'lucide-react';

export default function Home() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Put your actual Render API URL here!
    fetch('https://asrp-dash-start.onrender.com/api/stats')
      .then(res => res.json())
      .then(data => {
        setStats(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-discord-primary"></div>
        <p className="ml-4 text-gray-400">Waking up API server (this takes ~50s on free tier)...</p>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <h1 className="text-3xl font-bold text-white mb-8">Dashboard Overview</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Card 1: Members */}
        <div className="bg-white/5 backdrop-blur-md p-6 rounded-xl border border-white/10 hover:border-discord-primary/50 transition-colors">
          <div className="flex items-center gap-3 mb-4">
            <Users className="text-discord-primary" size={24} />
            <h3 className="text-gray-400 text-sm font-semibold">Total Members</h3>
          </div>
          <p className="text-4xl font-bold text-white">{stats?.members || 0}</p>
        </div>

        {/* Card 2: Active Shifts */}
        <div className="bg-white/5 backdrop-blur-md p-6 rounded-xl border border-white/10 hover:border-green-500/50 transition-colors">
          <div className="flex items-center gap-3 mb-4">
            <Activity className="text-green-400" size={24} />
            <h3 className="text-gray-400 text-sm font-semibold">Active Shifts</h3>
          </div>
          <p className="text-4xl font-bold text-white">{stats?.activeShifts || 0}</p>
        </div>

        {/* Card 3: Watchdog Alerts */}
        <div className="bg-white/5 backdrop-blur-md p-6 rounded-xl border border-white/10 hover:border-red-500/50 transition-colors">
          <div className="flex items-center gap-3 mb-4">
            <ShieldAlert className="text-red-400" size={24} />
            <h3 className="text-gray-400 text-sm font-semibold">Pending Alerts</h3>
          </div>
          <p className="text-4xl font-bold text-white">{stats?.pendingAlerts || 0}</p>
        </div>

        {/* Card 4: Daily Messages */}
        <div className="bg-white/5 backdrop-blur-md p-6 rounded-xl border border-white/10 hover:border-blue-500/50 transition-colors">
          <div className="flex items-center gap-3 mb-4">
            <MessageSquare className="text-blue-400" size={24} />
            <h3 className="text-gray-400 text-sm font-semibold">Messages Today</h3>
          </div>
          <p className="text-4xl font-bold text-white">{stats?.messagesToday || 0}</p>
        </div>

      </div>
    </div>
  )
}