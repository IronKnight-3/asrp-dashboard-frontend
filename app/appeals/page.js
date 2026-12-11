"use client";
import { useEffect, useState } from "react";
import { Scale, Send, RefreshCw, Clock, CheckCircle2, XCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify } from "@/lib/dialog";

// Public appeals page — open to ANYONE signed in with Discord (including
// banned users, who obviously can't pass the member/staff checks). Your
// appeal is posted to the Discord Staff team's appeal log and reviewed on
// the staff-only Discord Staff page; approving a ban appeal unbans you,
// approving a ticket-blacklist appeal removes the blacklist.
const APPEAL_TYPES = [
  { value: "ban", label: "Ban appeal" },
  { value: "kick", label: "Kick appeal" },
  { value: "ticket_blacklist", label: "Ticket blacklist appeal" },
  { value: "other", label: "Something else" },
];
const TYPE_LABELS = Object.fromEntries(APPEAL_TYPES.map((t) => [t.value, t.label]));

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const BTN = "inline-flex items-center justify-center gap-2 font-bold transition-all duration-200 ease-out active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";

function StatusBadge({ status }) {
  if (status === "approved") return <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border uppercase bg-emerald-500/10 text-emerald-400 border-emerald-500/20"><CheckCircle2 className="w-3 h-3" /> Approved</span>;
  if (status === "denied") return <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border uppercase bg-rose-500/10 text-rose-400 border-rose-500/20"><XCircle className="w-3 h-3" /> Denied</span>;
  return <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border uppercase bg-amber-500/10 text-amber-400 border-amber-500/20"><Clock className="w-3 h-3" /> Pending</span>;
}

export default function AppealsPage() {
  const [user, setUser] = useState(null);
  const [mine, setMine] = useState([]);
  const [loadingMine, setLoadingMine] = useState(true);
  const [form, setForm] = useState({ type: "ban", robloxUsername: "", caseNumber: "", statement: "" });
  const [submitting, setSubmitting] = useState(false);

  const loadMine = () => {
    setLoadingMine(true);
    apiFetch("/api/appeals/mine")
      .then((r) => r.json())
      .then((d) => setMine(Array.isArray(d) ? d : []))
      .catch(() => {})
      .finally(() => setLoadingMine(false));
  };

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setUser(d.user || null)).catch(() => {});
    loadMine();
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (form.statement.trim().length < 20) {
      notify("Please write a fuller statement (at least 20 characters) so staff can review it properly.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/appeals", { method: "POST", body: JSON.stringify(form) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success) {
        notify("Appeal submitted! Discord Staff will review it and DM you the outcome.", "success");
        setForm({ type: "ban", robloxUsername: "", caseNumber: "", statement: "" });
        loadMine();
      } else {
        notify(d.error || "Failed to submit appeal", "error");
      }
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div>
        <h1 className="text-white text-2xl font-extrabold flex items-center gap-2.5"><Scale className="w-6 h-6 text-rose-400" /> Appeals</h1>
        <p className="text-zinc-500 text-sm mt-1">
          Banned, kicked, or blacklisted from tickets? File an appeal below — it goes straight to the Discord Staff
          team&apos;s appeal log. You&apos;ll be DM&apos;d when it&apos;s reviewed. {user && <>Signed in as <span className="text-zinc-300 font-bold">@{user.username}</span>.</>}
        </p>
      </div>

      <form onSubmit={submit} className="card p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-zinc-400 text-xs font-bold block mb-1.5">Appeal type</label>
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className={INPUT}>
              {APPEAL_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div>
            <label className="text-zinc-400 text-xs font-bold block mb-1.5">Roblox username <span className="text-zinc-600 font-normal">(optional)</span></label>
            <input value={form.robloxUsername} onChange={(e) => setForm({ ...form, robloxUsername: e.target.value })} placeholder="Your in-game name" className={INPUT} />
          </div>
          <div>
            <label className="text-zinc-400 text-xs font-bold block mb-1.5">Case # <span className="text-zinc-600 font-normal">(optional)</span></label>
            <input value={form.caseNumber} onChange={(e) => setForm({ ...form, caseNumber: e.target.value.replace(/[^\d]/g, "") })} placeholder="e.g. 128" inputMode="numeric" className={INPUT} />
          </div>
        </div>
        <div>
          <label className="text-zinc-400 text-xs font-bold block mb-1.5">Your statement</label>
          <textarea
            value={form.statement}
            onChange={(e) => setForm({ ...form, statement: e.target.value })}
            rows={7}
            maxLength={4000}
            placeholder="Explain what happened, why you think the punishment was unfair or mistaken, and what you'd do differently. Be honest — staff can see the full case history."
            className={`${INPUT} resize-y`}
          />
          <p className="text-zinc-600 text-[11px] mt-1">{form.statement.trim().length} characters{form.statement.trim().length > 0 && form.statement.trim().length < 20 ? " — at least 20 needed" : ""}</p>
        </div>
        <button type="submit" disabled={submitting} className={`${BTN} bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/30 hover:scale-[1.02] px-5 py-2.5 rounded-xl text-sm w-full sm:w-auto`}>
          <Send className="w-4 h-4" /> {submitting ? "Submitting…" : "Submit appeal"}
        </button>
      </form>

      <div className="card p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-white font-extrabold">Your appeals</h2>
          <button onClick={loadMine} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300" title="Refresh"><RefreshCw className="w-4 h-4" /></button>
        </div>
        {loadingMine ? (
          <p className="text-zinc-500 text-sm italic py-4 text-center">Loading your appeals…</p>
        ) : mine.length === 0 ? (
          <p className="text-zinc-500 text-sm italic py-4 text-center">You haven&apos;t submitted any appeals yet.</p>
        ) : (
          <div className="space-y-2.5">
            {mine.map((a) => (
              <div key={a._id} className="bg-black/40 border border-white/5 rounded-xl p-4">
                <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                  <p className="text-white text-sm font-bold">{TYPE_LABELS[a.type] || a.type}{a.caseNumber ? <span className="text-zinc-500 font-mono font-normal"> · case #{a.caseNumber}</span> : null}</p>
                  <StatusBadge status={a.status} />
                </div>
                <p className="text-zinc-400 text-sm whitespace-pre-wrap break-words line-clamp-4">{a.statement}</p>
                <p className="text-zinc-600 text-[11px] mt-2">Submitted {a.createdAt ? new Date(a.createdAt).toLocaleString() : ""}{a.reviewedAt ? ` · reviewed ${new Date(a.reviewedAt).toLocaleString()}` : ""}</p>
                {a.reviewNote && (
                  <p className="text-zinc-300 text-xs mt-2 bg-white/[0.03] border border-white/5 rounded-lg px-3 py-2">Staff note: {a.reviewNote}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
