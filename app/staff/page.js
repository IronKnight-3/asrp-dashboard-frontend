"use client";
import { useState } from "react";
import { Clock, Send } from "lucide-react";

export default function StaffPage() {
  const [shiftActive, setShiftActive] = useState(false);
  const [reason, setReason] = useState("");

  const toggleShift = async () => {
    const endpoint = shiftActive ? "end" : "start";
    try {
      await fetch(`http://localhost:3000/api/staff/shift/${endpoint}`, { method: "POST" });
      setShiftActive(!shiftActive);
      alert(`Schicht ${shiftActive ? "beendet" : "gestartet"}!`);
    } catch (err) { alert("Error"); }
  };

  const sendRequest = async () => {
    try {
      await fetch(`http://localhost:3000/api/staff/request`, { 
        method: "POST", 
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ reason, robloxUsername: "TestUser" }) 
      });
      alert("Staff Request gesendet!");
      setReason("");
    } catch (err) { alert("Error"); }
  };

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold text-white">Staff Tools</h1>

      <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2"><Clock className="w-6 h-6 text-green-500" /> Shift Management</h2>
            <p className="text-gray-400 mt-1">Status: <span className={shiftActive ? "text-green-500" : "text-red-500"}>{shiftActive ? "Aktiv" : "Inaktiv"}</span></p>
          </div>
          <button onClick={toggleShift} className={`px-6 py-3 rounded-lg font-bold text-white transition-colors ${shiftActive ? "bg-red-600 hover:bg-red-700" : "bg-green-600 hover:bg-green-700"}`}>
            {shiftActive ? "Schicht beenden" : "Schicht starten"}
          </button>
        </div>
      </div>

      <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800">
        <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-4"><Send className="w-6 h-6 text-red-500" /> Staff Request (ER:LC Hilfe)</h2>
        <textarea 
          value={reason} 
          onChange={(e) => setReason(e.target.value)} 
          placeholder="Beschreibe die Situation..."
          className="w-full bg-[#0f0f0f] border border-gray-700 rounded-lg p-4 text-white h-32 focus:outline-none focus:border-red-500"
        />
        <button onClick={sendRequest} className="mt-4 flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg font-medium">
          <Send className="w-5 h-5" /> Request absenden
        </button>
      </div>
    </div>
  );
}