"use client";
import { useEffect, useState } from "react";
import { CreditCard, Check, X, Clock, Send } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify } from "@/lib/dialog";

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const TYPES = [
  { key: "drivers", label: "Driver's License" },
  { key: "business", label: "Business License" },
  { key: "watercraft", label: "Watercraft License" },
  { key: "pilot", label: "Pilot's License" },
];
const STATUS_STYLES = {
  pending: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  approved: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  denied: "bg-red-500/15 text-red-300 border-red-500/30",
};

export default function LicensesPage() {
  const [mine, setMine] = useState([]);
  const [form, setForm] = useState({ type: "drivers", robloxName: "", characterName: "", reason: "" });
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");

  const load = () => {
    apiFetch("/api/licenses/mine")
      .then((r) => r.json())
      .then((d) => { if (d.error) setLoadError(d.error); else setMine(d.applications || []); })
      .catch(() => setLoadError("Could not load your applications — are you signed in?"));
  };
  useEffect(load, []);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch("/api/licenses", { method: "POST", body: JSON.stringify(form) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Application sent — staff will review it and DM you the decision.");
      setForm({ type: "drivers", robloxName: "", characterName: "", reason: "" });
      load();
    } catch (err) { notify(err.message || "Failed to submit.", "error"); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl">
      <div>
        <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight flex items-center gap-3"><CreditCard className="w-8 h-8 text-rose-400" /> Licenses</h1>
        <p className="text-zinc-400 mt-1">Apply for roleplay licenses. Approval is reviewed by staff and the license then shows on your CAD character(s) — dispatch and officers can see it on a record check.</p>
      </div>

      {loadError && <div className="bg-rose-500/10 border border-rose-500/20 rounded-2xl p-4 text-rose-300 text-sm font-bold">{loadError}</div>}

      <div className="card p-5 space-y-4">
        <h2 className="text-white font-extrabold">Apply for a license</h2>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={INPUT}>
              {TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </select>
            <input value={form.robloxName} onChange={(e) => setForm({ ...form, robloxName: e.target.value })} placeholder="Roblox username" className={INPUT} />
          </div>
          <input value={form.characterName} onChange={(e) => setForm({ ...form, characterName: e.target.value })} placeholder="RP character name (optional)" className={INPUT} />
          <textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Why do you need this license? (roleplay background)" rows={3} className={INPUT} />
          <button disabled={busy} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold disabled:opacity-50"><Send className="w-4 h-4" /> {busy ? "Submitting…" : "Submit application"}</button>
        </form>
      </div>

      <div className="card p-5 space-y-3">
        <h2 className="text-white font-extrabold">My applications</h2>
        {mine.length === 0 ? (
          <p className="text-zinc-500 text-sm italic">No applications yet.</p>
        ) : mine.map((a) => (
          <div key={a._id} className="flex flex-wrap items-center gap-2 bg-black/40 border border-white/5 rounded-xl px-3.5 py-3">
            <CreditCard className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="text-white text-sm font-bold">{(TYPES.find((t) => t.key === a.type) || {}).label || a.type}</span>
            <span className="text-zinc-500 text-xs">{a.robloxName || "—"}{a.characterName ? ` · ${a.characterName}` : ""} · {new Date(a.createdAt).toLocaleDateString()}</span>
            {a.status === "denied" && a.denyReason && <span className="w-full text-red-300 text-xs">Denied: {a.denyReason}</span>}
            <span className={`ml-auto inline-flex items-center gap-1 text-[11px] font-bold uppercase rounded-full border px-2 py-0.5 ${STATUS_STYLES[a.status] || STATUS_STYLES.pending}`}>
              {a.status === "approved" ? <Check className="w-3 h-3" /> : a.status === "denied" ? <X className="w-3 h-3" /> : <Clock className="w-3 h-3" />} {a.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
