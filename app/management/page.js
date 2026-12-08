"use client";
import { useState, useEffect } from "react";
import { useRole } from "@/components/RoleContext";
import { Play, Square, Zap, Users, Clock, Shield } from "lucide-react";
const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
export default function ManagementPage() {
  const { role } = useRole();
  const [s, setS] = useState({});
  useEffect(()=>{ if(["management","ownership"].includes(role)){ const f=()=>fetch(`${API}/api/admin/session/status`).then(r=>r.json()).then(setS); f(); const i=setInterval(f,30000); return ()=>clearInterval(i);} },[role]);
  if(!["management","ownership"].includes(role)) return <p className="text-red-500">Access denied.</p>;
  const act = a => fetch(`${API}/api/admin/session/${a}`,{method:"POST"}).then(()=>fetch(`${API}/api/admin/session/status`).then(r=>r.json()).then(setS));
  return (
    <div className="space-y-4 md:space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold text-white">Management – Session Control</h1>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <div className="bg-[#1a1a1a] p-4 md:p-5 rounded-xl border border-gray-800"><Users className="w-6 h-6 md:w-7 md:h-7 text-blue-500 mb-2"/><p className="text-gray-400 text-xs md:text-sm">Players</p><p className="text-xl md:text-2xl font-bold text-white">{s.players}</p></div>
        <div className="bg-[#1a1a1a] p-4 md:p-5 rounded-xl border border-gray-800"><Clock className="w-6 h-6 md:w-7 md:h-7 text-yellow-500 mb-2"/><p className="text-gray-400 text-xs md:text-sm">Queue</p><p className="text-xl md:text-2xl font-bold text-white">{s.queue}</p></div>
        <div className="bg-[#1a1a1a] p-4 md:p-5 rounded-xl border border-gray-800"><Shield className="w-6 h-6 md:w-7 md:h-7 text-green-500 mb-2"/><p className="text-gray-400 text-xs md:text-sm">Staff</p><p className="text-xl md:text-2xl font-bold text-white">{s.staff}</p></div>
        <div className="bg-[#1a1a1a] p-4 md:p-5 rounded-xl border border-gray-800"><p className="text-gray-400 text-xs md:text-sm">Status</p><p className={`text-xl md:text-2xl font-bold ${s.isOnline?"text-green-500":"text-red-500"}`}>{s.isOnline?"Online":"Offline"}</p></div>
      </div>
      <div className="bg-[#1a1a1a] p-4 md:p-6 rounded-xl border border-gray-800 flex flex-col md:flex-row gap-3 md:gap-4">
        <button onClick={()=>act("start")} className="flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white px-4 md:px-6 py-3 rounded-lg font-bold flex-1"><Play className="w-4 h-4"/>Start</button>
        <button onClick={()=>act("boost")} className="flex items-center justify-center gap-2 bg-yellow-600 hover:bg-yellow-700 text-white px-4 md:px-6 py-3 rounded-lg font-bold flex-1"><Zap className="w-4 h-4"/>Boost</button>
        <button onClick={()=>act("shutdown")} className="flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 md:px-6 py-3 rounded-lg font-bold flex-1"><Square className="w-4 h-4"/>Shutdown</button>
      </div>
    </div>
  );
}