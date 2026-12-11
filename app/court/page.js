"use client";
import { useEffect, useState } from "react";
import { Gavel, Check, X, RefreshCw, Scale } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction, promptAction } from "@/lib/dialog";

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-rose-500/50 placeholder:text-zinc-600";
const CHARGES = ["Failure to appear", "Evading arrest", "Resisting arrest", "Assault on an officer", "Felony speeding", "Reckless driving", "DUI", "Criminal mischief", "Disorderly conduct", "Other"];

export default function CourtPage() {
  const [pending, setPending] = useState([]);
  const [history, setHistory] = useState([]);
  const [notJudge, setNotJudge] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sel, setSel] = useState({}); // warrantId -> {charge, minutes}

  const load = async () => {
    setLoading(true);
    try {
      const [p, h] = await Promise.all([
        apiFetch("/api/cad/warrants/pending?division=le").then((r) => r.json()).catch(() => ({})),
        apiFetch("/api/cad/warrants?division=le&status=history").then((r) => r.json()).catch(() => ({})),
      ]);
      if (p.error) { setNotJudge(true); setPending([]); }
      else { setNotJudge(false); setPending(p.warrants || []); }
      setHistory(h.warrants || []);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  async function decide(w, decision) {
    const charge = sel[w._id]?.charge || "";
    const minutes = Number(sel[w._id]?.minutes || 0);
    let reason = "";
    if (decision === "deny") {
      reason = await promptAction({ title: `Deny warrant — ${w.subjectName}?`, message: "The requesting officer gets this reason by DM.", placeholder: "Reason for denying…", confirmText: "Deny warrant", danger: true, required: true });
      if (!reason) return;
    } else {
      const ok = await confirmAction({ title: `Sign warrant — ${w.subjectName}?`, message: minutes > 0 ? `It becomes active now and ${w.subjectName} is sentenced to ${minutes} minute(s) in jail (${charge || w.reason || "court sentence"}).` : "It becomes active immediately on calls and record checks.", confirmText: "Sign warrant" });
      if (!ok) return;
    }
    const res = await apiFetch(`/api/cad/warrants/${w._id}/sign`, { method: "PATCH", body: JSON.stringify({ decision, reason, charge, sentenceMinutes: minutes, hearingAt: sel[w._id]?.hearing ? new Date(sel[w._id].hearing).toISOString() : null }) });
    const d = await res.json().catch(() => ({}));
    if (d.error) return notify(d.error, "error");
    notify(decision === "deny" ? "Warrant denied — officer DM'd." : d.sentence ? `Warrant signed — ${w.subjectName} jailed for ${minutes} minute(s).` : "Warrant signed and active.");
    load();
  }

  async function setHearing(w) {
    const v = sel[w._id]?.hearing || "";
    if (!v) return notify("Pick a hearing date/time first.", "error");
    const res = await apiFetch(`/api/cad/warrants/${w._id}/hearing`, { method: "PATCH", body: JSON.stringify({ hearingAt: new Date(v).toISOString() }) });
    const d = await res.json().catch(() => ({}));
    if (d.error) return notify(d.error, "error");
    notify(`Hearing set for ${w.subjectName} — they get a DM reminder.`);
    load();
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight flex items-center gap-3"><Gavel className="w-8 h-8 text-rose-400" /> Court</h1>
          <p className="text-zinc-400 mt-1">Warrant requests from LEO land here for a judge&apos;s signature. Signing can include charges and an immediate jail sentence.</p>
        </div>
        <button onClick={load} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-bold"><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
      </div>

      {notJudge ? (
        <div className="card p-5 text-zinc-400 text-sm">Only characters with the <span className="text-zinc-100 font-bold">Judge</span> job (or LE heads / management) can access the court docket. Apply for Judge on the <a href="/licenses" className="text-rose-300 font-bold hover:underline">Licenses page</a> — staff approve applications.</div>
      ) : (
        <div className="card p-5 space-y-3">
          <h2 className="text-white font-extrabold">Waiting for signature ({pending.length})</h2>
          {loading ? <p className="text-zinc-500 text-sm italic">Loading docket…</p> : pending.length === 0 ? (
            <p className="text-zinc-500 text-sm italic">No warrant requests waiting. LEO can request warrants from the Record check panel on the LEO CAD board.</p>
          ) : pending.map((w) => (
            <div key={w._id} className="bg-black/40 border border-red-500/20 rounded-xl p-4 space-y-3">
              <div>
                <p className="text-white font-extrabold">{w.subjectName}</p>
                <p className="text-zinc-500 text-xs">Requested by {w.issuedByName || "—"} · {w.createdAt ? new Date(w.createdAt).toLocaleString() : ""}{w.reason ? ` · ${w.reason}` : ""}</p>
              </div>
              <div className="flex flex-wrap gap-2 items-center">
                <select value={sel[w._id]?.charge || ""} onChange={(e) => setSel({ ...sel, [w._id]: { ...sel[w._id], charge: e.target.value } })} className={`${INPUT} max-w-[220px]`}>
                  <option value="">Charge (optional)…</option>
                  {CHARGES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input value={sel[w._id]?.minutes || ""} onChange={(e) => setSel({ ...sel, [w._id]: { ...sel[w._id], minutes: e.target.value.replace(/[^\d]/g, "").slice(0, 5) } })} inputMode="numeric" placeholder="Sentence (minutes, 0 = none)" className={`${INPUT} max-w-[210px]`} />
                <input type="datetime-local" value={sel[w._id]?.hearing || ""} onChange={(e) => setSel({ ...sel, [w._id]: { ...sel[w._id], hearing: e.target.value } })} className={`${INPUT} max-w-[220px]`} title="Court hearing date/time (optional)" />
                <button onClick={() => decide(w, "sign")} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600/80 hover:bg-emerald-500 text-white text-xs font-bold"><Check className="w-3.5 h-3.5" /> Sign warrant</button>
                <button onClick={() => decide(w, "deny")} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-600/80 hover:bg-red-500 text-white text-xs font-bold"><X className="w-3.5 h-3.5" /> Deny</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="card p-5 space-y-3">
        <h2 className="text-white font-extrabold">Decided warrants</h2>
        {history.length === 0 ? <p className="text-zinc-500 text-sm italic">Nothing decided yet.</p> : history.map((w) => (
          <div key={w._id} className="flex flex-wrap items-center gap-2 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5">
            <span className={`text-[10px] font-bold uppercase rounded-full border px-1.5 py-0.5 ${w.status === "denied" ? "bg-red-500/15 text-red-300 border-red-500/30" : w.status === "expired" ? "bg-amber-500/15 text-amber-300 border-amber-500/30" : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"}`}>{w.status === "denied" ? "Denied" : w.status === "expired" ? "Expired" : "Signed"}</span>
            <span className="text-white text-sm font-bold">{w.subjectName}</span>
            <span className="text-zinc-500 text-xs">{w.status === "denied" ? w.denyReason || "No reason given" : w.reason || "Signed"}</span>
            {w.hearingAt && <span className="text-[11px] font-bold text-violet-300 flex items-center gap-1"><Scale className="w-3.5 h-3.5" /> Hearing {new Date(w.hearingAt).toLocaleString()}</span>}
            {w.status === "active" && w.expiresAt && <span className="text-[11px] text-zinc-500">expires {new Date(w.expiresAt).toLocaleDateString()}</span>}
            {w.status === "active" && (
              <span className="flex items-center gap-1.5 ml-auto">
                <input type="datetime-local" value={sel[w._id]?.hearing || ""} onChange={(e) => setSel({ ...sel, [w._id]: { ...sel[w._id], hearing: e.target.value } })} className="bg-[#09090b] border border-zinc-800 rounded-lg px-2 py-1 text-zinc-100 text-xs" />
                <button onClick={() => setHearing(w)} className="px-2 py-1 rounded-lg bg-violet-600/80 hover:bg-violet-500 text-white text-[11px] font-bold">Set hearing</button>
              </span>
            )}
            <span className="text-zinc-600 text-[11px]">by {w.signedByName || "—"} · {w.signedAt ? new Date(w.signedAt).toLocaleString() : ""}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
