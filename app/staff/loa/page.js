"use client";
import { useState, useEffect } from "react";
import { CalendarOff, Check, X } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function LOAPage() {
  const [loas, setLoas] = useState([]);
  const [days, setDays] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchLoas = () => {
    apiFetch('/api/staff/loa/me').then(r => r.json()).then(setLoas).catch(() => {});
  };

  useEffect(() => { fetchLoas(); }, []);

  const submitLOA = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch('/api/staff/loa', {
        method: 'POST',
        body: JSON.stringify({ days: parseInt(days), reason })
      });
      const data = await res.json();
      if (res.ok) {
        alert("LOA Requested!");
        setDays(""); setReason("");
        fetchLoas();
      } else {
        alert(`Error: ${data.error}`);
      }
    } catch (err) {
      alert(err.message);
    }
    setLoading(false);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="bg-[#141414] border border-gray-800 rounded-xl p-6 md:p-8">
        <h1 className="text-2xl font-bold text-white mb-6 flex items-center gap-3">
          <CalendarOff className="text-green-500 w-7 h-7" /> Request Leave of Absence
        </h1>
        <form onSubmit={submitLOA} className="space-y-5">
          <div>
            <label className="text-gray-400 text-sm font-medium mb-1 block">How many days? (Minimum 7)</label>
            <input 
              type="number" min="7" value={days} onChange={(e) => setDays(e.target.value)} required 
              className="w-full bg-[#0a0a0a] border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-green-500 transition-colors" 
            />
          </div>
          <div>
            <label className="text-gray-400 text-sm font-medium mb-1 block">Reason</label>
            <textarea 
              value={reason} onChange={(e) => setReason(e.target.value)} required placeholder="Please provide a detailed reason..."
              className="w-full bg-[#0a0a0a] border border-gray-700 rounded-lg px-4 py-3 text-white h-32 focus:outline-none focus:border-green-500 transition-colors" 
            />
          </div>
          <button type="submit" disabled={loading} className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg font-bold transition-colors shadow-lg shadow-green-900/20">
            {loading ? "Submitting..." : "Submit LOA Request"}
          </button>
        </form>
      </div>

      <div className="bg-[#141414] border border-gray-800 rounded-xl p-6 md:p-8">
        <h2 className="text-lg font-bold text-white mb-4">My LOA History</h2>
        {loas.length === 0 ? (
          <p className="text-gray-500 text-sm italic">You have no LOA history.</p>
        ) : (
          <div className="space-y-3">
            {loas.map((loa) => (
              <div key={loa._id} className="bg-[#0a0a0a] p-4 rounded-lg border border-gray-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <p className="text-white font-medium">{loa.days} Days - {loa.reason}</p>
                  <p className="text-gray-500 text-xs mt-1">Starts: {new Date(loa.startsAt).toLocaleDateString()}</p>
                </div>
                <span className={`px-3 py-1 rounded text-xs font-bold w-fit ${
                  loa.status === 'approved' ? 'bg-green-900/50 text-green-400 border border-green-800' :
                  loa.status === 'denied' ? 'bg-red-900/50 text-red-400 border border-red-800' :
                  'bg-yellow-900/50 text-yellow-400 border border-yellow-800'
                }`}>
                  {loa.status.toUpperCase()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}