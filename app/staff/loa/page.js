"use client";
import { useState, useEffect } from "react";
import { CalendarOff, Check, X, Clock } from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

export default function LoaPage() {
  const [loas, setLoas] = useState([]);
  const [role, setRole] = useState(null);
  const [f, setF] = useState({ days: 7, reason: "" });
  const [msg, setMsg] = useState(null);

  const fetchLoas = () => fetch(`${API}/api/staff/loa/me`).then(r => r.json()).then(setLoas).catch(() => {});

  useEffect(() => {
    fetch("/api/auth/me").then(r => r.json()).then(d => setRole(d.user?.role || null)).catch(() => {});
    fetchLoas();
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    const res = await fetch(`${API}/api/staff/loa`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ days: parseInt(f.days), reason: f.reason }),
    });
    const data = await res.json();
    if (data.success) { setMsg({ ok: true, text: "LOA request submitted!" }); setF({ days: 7, reason: "" }); fetchLoas(); }
    else setMsg({ ok: false, text: data.error });
  };

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold text-white">Leave of Absence</h1>
      {msg && <div className={`p-3 rounded-lg text-sm ${msg.ok ? "bg-green-900 text-green-300" : "bg-red-900 text-red-300"}`}>{msg.text}</div>}
      <form onSubmit={submit} className="bg-[#1a1a1a] p-5 rounded-xl border border-gray-800 space-y-4">
        <div><label className="text-gray-400 text-sm">Duration (days, min 7)</label>
          <input type="number" value={f.days} onChange={e => setF({ ...f, days: e.target.value })} min="7" required className="w-full bg-[#0f0f0f] border border-gray-700 rounded px-3 py-2 text-white mt-1" /></div>
        <div><label className="text-gray-400 text-sm">Reason (be specific)</label>
          <textarea value={f.reason} onChange={e => setF({ ...f, reason: e.target.value })} required placeholder="e.g. University exams from Dec 15-22" className="w-full bg-[#0f0f0f] border border-gray-700 rounded px-3 py-2 text-white h-24 mt-1" /></div>
        <button className="flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white px-5 py-3 rounded-lg font-bold"><CalendarOff className="w-4 h-4" />Request LOA</button>
      </form>
      <div className="space-y-2">
        <h2 className="text-xl font-bold text-white">My LOAs</h2>
        {loas.length === 0 ? <p className="text-gray-500">No LOA requests yet.</p> :
          loas.map(l => (
            <div key={l._id} className="bg-[#1a1a1a] p-4 rounded-lg border border-gray-800 flex items-center justify-between">
              <div>
                <p className="text-white text-sm">{l.days} days — {l.reason}</p>
                <p className="text-gray-500 text-xs">{new Date(l.startsAt).toLocaleDateString()} → {new Date(l.endsAt).toLocaleDateString()}</p>
              </div>
              <span className={`text-xs capitalize px-2 py-1 rounded ${l.status === "approved" ? "bg-green-900 text-green-300" : l.status === "denied" ? "bg-red-900 text-red-300" : "bg-yellow-900 text-yellow-300"}`}>{l.status}</span>
            </div>
          ))}
      </div>
    </div>
  );
}