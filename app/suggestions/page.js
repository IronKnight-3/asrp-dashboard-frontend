"use client";
import { useCallback, useEffect, useState } from "react";
import { Lightbulb, Lock, ThumbsUp, ThumbsDown, Send, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction } from "@/lib/dialog";
import { isMemberRole } from "@/lib/roles";

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const fmtD = (d) => d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "-";
const BADGE = {
  approved: "bg-emerald-500/10 text-emerald-300 border-emerald-500/25",
  denied: "bg-rose-500/10 text-rose-300 border-rose-500/25",
  pending: "bg-amber-500/10 text-amber-300 border-amber-500/25",
};

export default function SuggestionsPage() {
  const [role, setRole] = useState(null);
  const [isMember, setIsMember] = useState(false);
  const [roleChecked, setRoleChecked] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [denyFor, setDenyFor] = useState(null);
  const [denyReason, setDenyReason] = useState("");

  const load = useCallback(() => {
    apiFetch("/api/suggestions")
      .then((r) => r.json())
      .then((d) => setItems(Array.isArray(d.suggestions) ? d.suggestions : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => { setRole(d.role || null); setIsMember(!!d.isMember); }).catch(() => {}).finally(() => setRoleChecked(true));
  }, []);

  useEffect(() => { if (isMemberRole(role)) load(); }, [role, load]);
  useAutoRefresh(["suggestions"], () => { if (isMemberRole(role)) load(); }, 30000);

  if (roleChecked && !isMemberRole(role) && !isMember) {
    return (
      <div className="card p-10 text-center max-w-lg mx-auto mt-10">
        <Lock className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
        <h3 className="text-white font-extrabold">Members only</h3>
        <p className="text-zinc-500 text-sm mt-1.5">Sign in with Discord (you need the server Member role) to view and vote on suggestions.</p>
      </div>
    );
  }

  const submit = async () => {
    if (content.trim().length < 10) { notify("Your suggestion needs at least 10 characters.", "error"); return; }
    setSubmitting(true);
    try {
      const r = await apiFetch("/api/suggestions", { method: "POST", body: JSON.stringify({ content: content.trim() }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.success !== false) { notify("Suggestion posted - it now appears below and in Discord."); setContent(""); load(); }
      else notify(d.error || "Could not post the suggestion.", "error");
    } catch (e) { notify(e.message, "error"); }
    finally { setSubmitting(false); }
  };

  const vote = async (sg, direction) => {
    if (busyId) return;
    setBusyId(sg.suggestionId);
    try {
      const r = await apiFetch(`/api/suggestions/${encodeURIComponent(sg.suggestionId)}/vote`, { method: "POST", body: JSON.stringify({ vote: direction }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.success !== false) {
        setItems((prev) => prev.map((x) => x.suggestionId === sg.suggestionId ? { ...x, upvotes: d.upvotes, downvotes: d.downvotes, myVote: d.myVote } : x));
      } else notify(d.error || "Vote failed.", "error");
    } catch (e) { notify(e.message, "error"); }
    finally { setBusyId(null); }
  };

  const decide = async (sg, decision) => {
    setBusyId(sg.suggestionId);
    try {
      const r = await apiFetch(`/api/suggestions/${encodeURIComponent(sg.suggestionId)}/decide`, { method: "POST", body: JSON.stringify({ decision, reason: decision === "denied" ? denyReason.trim() || undefined : undefined }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.success !== false) { notify(`Suggestion ${decision}.`); setDenyFor(null); setDenyReason(""); load(); }
      else notify(d.error || "Decision failed.", "error");
    } catch (e) { notify(e.message, "error"); }
    finally { setBusyId(null); }
  };

  const removeSuggestion = async (sg) => {
    if (!(await confirmAction({ title: "Delete this suggestion?", message: `Delete ${sg.suggestionId} (${String(sg.content || "").slice(0, 80)}${String(sg.content || "").length > 80 ? "..." : ""})? It will be removed from the dashboard and the Discord suggestions board. This can't be undone.`, confirmText: "Delete", danger: true }))) return;
    setBusyId(sg.suggestionId);
    try {
      const r = await apiFetch(`/api/suggestions/${encodeURIComponent(sg.suggestionId)}`, { method: "DELETE" });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.success !== false) {
        setItems((prev) => prev.filter((x) => x.suggestionId !== sg.suggestionId));
        if (denyFor === sg.suggestionId) { setDenyFor(null); setDenyReason(""); }
        notify("Suggestion deleted.", "success");
      } else notify(d.error || "Delete failed.", "error");
    } catch (e) { notify(e.message, "error"); }
    finally { setBusyId(null); }
  };

  const isOwnership = role === "ownership";
  const canDeleteSuggestions = role === "administration" || role === "ownership";

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-white flex items-center gap-2.5"><Lightbulb className="w-6 h-6 text-rose-400" /> Suggestions</h2>
        <p className="text-zinc-500 text-sm mt-1.5">Ideas for the server - the same board the bot&apos;s <span className="font-mono text-zinc-300">/suggest</span> posts to. Vote on anything still pending review.</p>
      </div>

      <div className="card p-6 space-y-3">
        <label className="text-zinc-400 text-xs font-bold uppercase tracking-widest">New suggestion</label>
        <textarea className={INPUT} rows={3} maxLength={2000} placeholder="What would make AKSRP better? (minimum 10 characters)" value={content} onChange={(e) => setContent(e.target.value)} />
        <button disabled={submitting} onClick={submit} className="bg-rose-600 hover:bg-rose-500 text-white px-4 py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer flex items-center gap-2"><Send className="w-4 h-4" /> {submitting ? "Posting..." : "Post suggestion"}</button>
      </div>

      {loading ? <p className="text-zinc-500 text-sm italic py-10 text-center">Loading suggestions...</p>
        : items.length === 0 ? <p className="text-zinc-500 text-sm italic py-10 text-center">No suggestions yet - be the first to post one.</p>
        : (
          <div className="space-y-3">
            {items.map((sg) => (
              <div key={sg.suggestionId} className="card p-5">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <p className="text-sm text-zinc-300"><span className="text-white font-bold">{sg.username || sg.userId}</span> <span className="text-zinc-600 font-mono text-[11px]">{sg.suggestionId}</span></p>
                    <p className="text-zinc-500 text-[11px] mt-0.5">{fmtD(sg.timestamp)}</p>
                  </div>
                  <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-1 rounded-md border shrink-0 ${BADGE[sg.status] || BADGE.pending}`}>{sg.status}</span>
                </div>
                <p className="text-sm text-zinc-200 mt-2.5 whitespace-pre-wrap break-words">{sg.content}</p>
                {sg.status !== "pending" && sg.actionedBy && (
                  <p className="text-xs text-zinc-500 mt-2">Actioned by <span className="font-mono">{sg.actionedBy}</span>{sg.actionReason ? <span className="text-rose-300"> - {sg.actionReason}</span> : null}</p>
                )}
                <div className="flex items-center gap-2 mt-3.5 flex-wrap">
                  <button disabled={busyId === sg.suggestionId || sg.status !== "pending"} onClick={() => vote(sg, "up")} className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg border transition-all disabled:opacity-50 cursor-pointer ${sg.myVote === "up" ? "bg-emerald-600/20 text-emerald-300 border-emerald-600/40" : "bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10"}`}><ThumbsUp className="w-3.5 h-3.5" /> {sg.upvotes}</button>
                  <button disabled={busyId === sg.suggestionId || sg.status !== "pending"} onClick={() => vote(sg, "down")} className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg border transition-all disabled:opacity-50 cursor-pointer ${sg.myVote === "down" ? "bg-rose-600/20 text-rose-300 border-rose-600/40" : "bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10"}`}><ThumbsDown className="w-3.5 h-3.5" /> {sg.downvotes}</button>
                  {isOwnership && sg.status === "pending" && (
                    <>
                      <button disabled={busyId === sg.suggestionId} onClick={() => decide(sg, "approved")} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-600/15 text-emerald-300 border border-emerald-600/25 hover:bg-emerald-600/25 transition-all disabled:opacity-50 cursor-pointer">Approve</button>
                      <button disabled={busyId === sg.suggestionId} onClick={() => { setDenyFor(denyFor === sg.suggestionId ? null : sg.suggestionId); setDenyReason(""); }} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-rose-600/15 text-rose-300 border border-rose-600/25 hover:bg-rose-600/25 transition-all disabled:opacity-50 cursor-pointer">Deny</button>
                    </>
                  )}
                  {canDeleteSuggestions && (
                    <button disabled={busyId === sg.suggestionId} onClick={() => removeSuggestion(sg)} className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-rose-600/10 text-rose-300 border border-rose-600/25 hover:bg-rose-600 hover:text-white transition-all disabled:opacity-50 cursor-pointer ml-auto"><Trash2 className="w-3.5 h-3.5" /> Delete</button>
                  )}
                </div>
                {denyFor === sg.suggestionId && (
                  <div className="flex gap-2 mt-3">
                    <input value={denyReason} onChange={(e) => setDenyReason(e.target.value)} placeholder="Reason for denial (optional)" className={INPUT} />
                    <button disabled={busyId === sg.suggestionId} onClick={() => decide(sg, "denied")} className="text-xs font-bold px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white shrink-0 disabled:opacity-50 cursor-pointer">Confirm deny</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
    </div>
  );
}
