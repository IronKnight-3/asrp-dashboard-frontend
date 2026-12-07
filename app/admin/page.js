"use client";
import { useState } from "react";
import { Play, Square, Activity } from "lucide-react";

export default function AdminPage() {
  const [loading, setLoading] = useState(false);

  const handleSessionAction = async (action) => {
    setLoading(true);
    try {
      const res = await fetch(`http://localhost:3000/api/admin/session/${action}`, { method: "POST" });
      const data = await res.json();
      alert(data.success ? "Erfolgreich!" : "Fehlgeschlagen!");
    } catch (err) { alert("Error"); }
    setLoading(false);
  };

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold text-white">Administration Panel</h1>
      
      <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800">
        <h2 className="text-xl font-bold text-white mb-6">Server Session Steuerung</h2>
        <div className="flex gap-4">
          <button onClick={() => handleSessionAction("start")} disabled={loading} className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg font-medium transition-colors">
            <Play className="w-5 h-5" /> Start Session
          </button>
          <button onClick={() => handleSessionAction("shutdown")} disabled={loading} className="flex items-center gap-2 bg-gray-700 hover:bg-gray-600 text-white px-6 py-3 rounded-lg font-medium transition-colors">
            <Square className="w-5 h-5" /> Shutdown
          </button>
        </div>
      </div>
    </div>
  );
}