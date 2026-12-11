"use client";
import { useCallback, useEffect, useState } from "react";
import { Medal, Lock, RefreshCw, BadgeCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction } from "@/lib/dialog";

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const fmtD = (d) => d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "—";

function EntryList({ obj }) {
  if (!obj || typeof obj !== "object") return obj ? <p className="text-zinc-300 text-sm whitespace-pre-wrap break-words">{String(obj)}</p> : null;
  const entries = Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== "");
  if (entries.length === 0) return <p className="text-zinc-600 text-xs italic">No answers recorded.</p>;
  return (
    <div className="space-y-2">
      {entries.map(([k, v]) => (
        <div key={k}>
          <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest">{k}</p>
          <p className="text-zinc-200 text-sm whitespace-pre-wrap break-words">{Array.isArray(v) ? v.join(", ") : String(v)}</p>
        </div>
      ))}
    </div>
  );
}

export default function HighRanksPage() {
  const [access, setAccess] = useState(null);
  const [view, setView] = useState("pending");
  const [apps, setApps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [denyFor, setDenyFor] = useState(null);
  const [denyReason, setDenyReason] = useState("");

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setAccess(!!d.highRankAccess)).catch(() => setAccess(false));
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    apiFetch(`/api/highranks/applications?view=${view}`)
      .then((r) => r.json())
      .then((d) => setApps(Array.isArray(d.applications) ? d.applications : []))
      .catch((e) => { setApps([]); if (view === "pending") notify(e.message, "error"); })
      .finally(() => setLoading(false));
  }, [view]);

  useEffect(() => { if (access) load(); }, [access, load]);

  if (access === null) return <p className="text-zinc-500 text-sm italic py-10 text-center">Checking your access…</p>;

  if (!access) {
    return (
      <div className="card p-10 text-center max-w-lg mx-auto mt-10">
        <Lock className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
        <h3 className="text-white font-extrabold">High Ranks only</h3>
        <p className="text-zinc-500 text-sm mt-1.5">Application review from the web dashboard requires your Discord role to be at or above the High Rank role — the same gate the bot uses.</p>
      </div>
    );
  }

  const decide = async (app, decision) => {
    const reason = decision === "deny" ? denyReason.trim() : "";
    if (decision === "deny" && reason.length < 3) { notify("A denial reason (at least 3 characters) is required.", "error"); return; }
    if (decision === "approve" && !(await confirmAction({ title: "Approve this application?", message: `Approve ${app.applicantName || app.applicantId}'s ${app.typeLabel}? They'll receive the role(s) and a result DM, and the result will post in the applications channel.`, confirmText: "Approve application" }))) return;
    setBusyId(app.id);
    try {
      const r = await apiFetch(`/api/highranks/applications/${encodeURIComponent(app.id)}/decide`, { method: "POST", body: JSON.stringify({ decision, reason: reason || undefined }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.success !== false) {
        notify(decision === "approve" ? "Application approved — roles assigned and applicant DMed." : "Application denied — applicant DMed with the reason.");
        if (d.editWarning) notify("Note: the Discord review message could not be updated.", "error");
        setDenyFor(null); setDenyReason(""); load();
      } else notify(d.error || "Decision failed.", "error");
    } catch (e) { notify(e.message, "error"); }
    finally { setBusyId(null); }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-2xl font-extrabold text-white flex items-center gap-2.5"><Medal className="w-6 h-6 text-rose-400" /> High Ranks — Applications</h2>
          <p className="text-zinc-500 text-sm mt-1.5">Review staff applications exactly like the bot: approving assigns the roles, posts the result and DMs the applicant; denying requires a reason.</p>
        </div>
        <button onClick={load} disabled={loading} className="bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all disabled:opacity-50 cursor-pointer"><RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh</button>
      </div>

      <div className="flex gap-1.5">
        <button onClick={() => setView("pending")} className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${view === "pending" ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10"}`}>Pending review</button>
        <button onClick={() => setView("recent")} className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${view === "recent" ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10"}`}>Recent decisions</button>
      </div>

      {loading ? <p className="text-zinc-500 text-sm italic py-10 text-center">Loading applications…</p>
        : apps.length === 0 ? <p className="text-zinc-500 text-sm italic py-10 text-center">{view === "pending" ? "No applications waiting for review." : "No reviewed applications yet."}</p>
        : (
          <div className="space-y-4">
            {apps.map((a) => (
              <div key={a.id} className="card p-5">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <p className="text-sm">
                      <span className="text-white font-extrabold">{a.applicantName || a.applicantId}</span>{" "}
                      <span className="text-zinc-500 font-mono text-xs">{a.applicantId}</span>
                    </p>
                    <p className="text-xs text-zinc-400 mt-1">
                      {a.typeLabel} · submitted {fmtD(a.submittedAt)}
                      {a.verifiedRoblox && <span className="text-emerald-300 inline-flex items-center gap-1 ml-2"><BadgeCheck className="w-3.5 h-3.5" /> Roblox verified</span>}
                      {view === "recent" && a.decision && <span className={`ml-2 font-bold ${a.decision === "approved" ? "text-emerald-300" : "text-rose-300"}`}>{a.decision}</span>}
                    </p>
                  </div>
                  {view === "pending" && (
                    <div className="flex gap-2 shrink-0">
                      <button disabled={busyId === a.id} onClick={() => decide(a, "approve")} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-600/15 text-emerald-300 border border-emerald-600/25 hover:bg-emerald-600/25 transition-all disabled:opacity-50 cursor-pointer">Approve</button>
                      <button disabled={busyId === a.id} onClick={() => { setDenyFor(denyFor === a.id ? null : a.id); setDenyReason(""); }} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-rose-600/15 text-rose-300 border border-rose-600/25 hover:bg-rose-600/25 transition-all disabled:opacity-50 cursor-pointer">Deny</button>
                    </div>
                  )}
                </div>

                <div className="bg-black/40 border border-white/5 rounded-xl p-4 mt-3.5">
                  <EntryList obj={a.answers} />
                </div>
                {a.screening && (
                  <div className="mt-3">
                    <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest mb-1.5">Screening checks</p>
                    <EntryList obj={a.screening} />
                  </div>
                )}
                {view === "recent" && a.reviewReason && <p className="text-xs text-zinc-400 mt-3">Reason: <span className="text-zinc-200">{a.reviewReason}</span> · reviewed {fmtD(a.reviewedAt)}</p>}

                {denyFor === a.id && (
                  <div className="flex gap-2 mt-3.5">
                    <input value={denyReason} onChange={(e) => setDenyReason(e.target.value)} placeholder="Denial reason (required, at least 3 characters) — sent to the applicant" className={INPUT} />
                    <button disabled={busyId === a.id || denyReason.trim().length < 3} onClick={() => decide(a, "deny")} className="text-xs font-bold px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white shrink-0 disabled:opacity-50 cursor-pointer">Confirm deny</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
    </div>
  );
}
