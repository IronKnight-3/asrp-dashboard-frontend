"use client";
import { useEffect, useState } from "react";
import { Flag, Lock, Send } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify } from "@/lib/dialog";
import { isMemberRole } from "@/lib/roles";

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";

export default function ReportPage() {
  const [role, setRole] = useState(null);
  const [roleChecked, setRoleChecked] = useState(false);
  const [form, setForm] = useState({ player: "", rule: "", description: "", evidence: "" });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setRole(d.role || null)).catch(() => {}).finally(() => setRoleChecked(true));
  }, []);

  if (roleChecked && !isMemberRole(role)) {
    return (
      <div className="card p-10 text-center max-w-lg mx-auto mt-10">
        <Lock className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
        <h3 className="text-white font-extrabold">Members only</h3>
        <p className="text-zinc-500 text-sm mt-1.5">Sign in with Discord (you need the server Member role) to report an in-game player.</p>
      </div>
    );
  }

  const submit = async () => {
    if (!form.player.trim() || !form.rule.trim() || !form.description.trim()) {
      notify("Player username, rule broken and a description are required.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const r = await apiFetch("/api/member/report", { method: "POST", body: JSON.stringify({ player: form.player.trim(), rule: form.rule.trim(), description: form.description.trim(), evidence: form.evidence.trim() || undefined }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.success !== false) {
        notify("Report submitted — staff will review it in Discord.");
        setForm({ player: "", rule: "", description: "", evidence: "" });
      } else notify(d.error || "Could not submit the report.", "error");
    } catch (e) { notify(e.message, "error"); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-white flex items-center gap-2.5"><Flag className="w-6 h-6 text-rose-400" /> Report a Player</h2>
        <p className="text-zinc-500 text-sm mt-1.5">Saw someone breaking rules in-game? Send a report straight to the staff review channel — the same flow as the bot&apos;s report command. Staff decisions are handled in Discord.</p>
      </div>

      <div className="card p-6 space-y-3">
        <div>
          <label className="text-zinc-400 text-xs font-bold uppercase tracking-widest">Player&apos;s Roblox username *</label>
          <input className={`${INPUT} mt-1.5`} placeholder="Exactly as shown in-game" value={form.player} onChange={(e) => setForm({ ...form, player: e.target.value })} />
        </div>
        <div>
          <label className="text-zinc-400 text-xs font-bold uppercase tracking-widest">Rule broken *</label>
          <input className={`${INPUT} mt-1.5`} placeholder="e.g. RDM, FRP, Fail RP traffic stop…" value={form.rule} onChange={(e) => setForm({ ...form, rule: e.target.value })} />
        </div>
        <div>
          <label className="text-zinc-400 text-xs font-bold uppercase tracking-widest">What happened *</label>
          <textarea className={`${INPUT} mt-1.5`} rows={5} placeholder="Describe the incident: where, when, and what they did…" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div>
          <label className="text-zinc-400 text-xs font-bold uppercase tracking-widest">Evidence link (optional)</label>
          <input className={`${INPUT} mt-1.5`} placeholder="Clip / screenshot / video link" value={form.evidence} onChange={(e) => setForm({ ...form, evidence: e.target.value })} />
        </div>
        <button disabled={submitting} onClick={submit} className="w-full bg-rose-600 hover:bg-rose-500 text-white py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"><Send className="w-4 h-4" /> {submitting ? "Sending…" : "Submit report"}</button>
        <p className="text-zinc-600 text-[11px]">False reports may be acted on. Staff review every report in the staff channel; if action is taken you may be contacted for evidence.</p>
      </div>
    </div>
  );
}
