"use client";
import { useState, useEffect } from "react";
const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
export default function LoaPage() {
  const [loas, setLoas] = useState([]);
  const [f, setF] = useState({ startDate:"", endDate:"", reason:"" });
  const fetchLoas = () => fetch(`${API}/api/staff/loa/me`).then(r=>r.json()).then(setLoas).catch(()=>{});
  useEffect(()=>{fetchLoas();},[]);
  const submit = async e => { e.preventDefault(); await fetch(`${API}/api/staff/loa`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(f)}); setF({startDate:"",endDate:"",reason:""}); fetchLoas(); };
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-3xl font-bold text-white">Manage Leave of Absence</h1>
      <form onSubmit={submit} className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div><label className="text-gray-400 text-sm">Start</label><input type="date" value={f.startDate} onChange={e=>setF({...f,startDate:e.target.value})} required className="w-full bg-[#0f0f0f] border border-gray-700 rounded px-3 py-2 text-white mt-1"/></div>
          <div><label className="text-gray-400 text-sm">End</label><input type="date" value={f.endDate} onChange={e=>setF({...f,endDate:e.target.value})} required className="w-full bg-[#0f0f0f] border border-gray-700 rounded px-3 py-2 text-white mt-1"/></div>
        </div>
        <div><label className="text-gray-400 text-sm">Reason</label><textarea value={f.reason} onChange={e=>setF({...f,reason:e.target.value})} required className="w-full bg-[#0f0f0f] border border-gray-700 rounded px-3 py-2 text-white h-24 mt-1"/></div>
        <button className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-bold">Request LOA</button>
      </form>
      <div className="space-y-2">
        <h2 className="text-xl font-bold text-white">My LOAs</h2>
        {loas.map(l=>(<div key={l._id} className="bg-[#1a1a1a] p-4 rounded-lg border border-gray-800 flex justify-between"><span className="text-white">{new Date(l.startDate).toLocaleDateString()} → {new Date(l.endDate).toLocaleDateString()}</span><span className={`text-sm capitalize ${l.status==="approved"?"text-green-500":l.status==="denied"?"text-red-500":"text-yellow-500"}`}>{l.status}</span></div>))}
      </div>
    </div>
  );
}