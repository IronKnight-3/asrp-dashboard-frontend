"use client";
import { ShieldAlert, Gavel } from "lucide-react";

export default function ModerationPage() {
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold text-white">Moderation Panel</h1>
      
      <div className="grid grid-cols-2 gap-6">
        <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800">
          <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-4"><ShieldAlert className="w-6 h-6 text-red-500" /> Heavy Moderation (Admins)</h2>
          <p className="text-gray-400">Bans und schwere Strafen werden hier gelogt und ausgeführt. (Nur Administration+)</p>
        </div>
        <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800">
          <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-4"><Gavel className="w-6 h-6 text-yellow-500" /> Light Moderation (Alle Staff)</h2>
          <p className="text-gray-400">Kicks, Warns und Timeouts für das gesamte Moderationsteam.</p>
        </div>
      </div>
    </div>
  );
}