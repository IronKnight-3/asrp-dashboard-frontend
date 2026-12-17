"use client";
import { useCallback, useEffect, useState } from "react";
import { Ban, RefreshCw, ShieldOff, Check, X, Undo2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction } from "@/lib/dialog";

// Web Control → Website blacklist. Block a Discord user from the whole
// dashboard (they see a blocked screen with an appeal form) and decide
// their appeals here. Approving an appeal unblocks them automatically.
const CARD = "border border-white/10 bg-white/[0.02] rounded-xl p-4";

export default function WebBlacklistSection() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [id, setId] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const load = useCallback(async () => {
    try {
      const r = await apiFetch("/api/webcontrol/blocked");
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      setData(d);
    } catch (e) { setErr(e.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const block = async () => {
    if (!/^\d{17,20}$/.test(id.trim())) { setErr("Enter a valid Discord user ID (or paste it from the presence list)."); return; }
    setBusy(true); setErr(null);
    try {
      const r = await apiFetch("/api/webcontrol/blocked", { method: "POST", body: { discordId: id.trim(), reason } });
      const d = await r.json().catch(() => ({}));
      if (d.error) throw new Error(d.error);
      setId(""); setReason(""); notify("User blocked from the website.", "success"); load();
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  };

  const unblock = async (discordId) => {
    if (!(await confirmAction({ title: "Unblock?", message: `${discordId} gets full website access back.`, confirmLabel: "Unblock" }))) return;
    await apiFetch(`/api/webcontrol/blocked/${discordId}`, { method: "DELETE" }).catch(() => null);
    notify("User unblocked.", "success"); load();
  };

  const decide = async (appealId, decision) => {
    if (!(await confirmAction({ title: decision === "approve" ? "Approve appeal?" : "Deny appeal?", message: decision === "approve" ? "This unblocks the user right away." : "The user stays blocked.", confirmLabel: decision === "approve" ? "Approve" : "Deny" }))) return;
    const r = await apiFetch(`/api/webcontrol/blocked-appeals/${appealId}/decide`, { method: "POST", body: { decision } });
    const d = await r.json().catch(() => ({}));
    if (d.error) return notify(d.error, "error");
    notify(`Appeal ${decision}d.`, "success"); load();
  };

  const pending = (data?.appeals || []).filter((a) => a.status === "pending");
  const decided = (data?.appeals || []).filter((a) => a.status !== "pending");

  return (
    <section className="mt-8">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-white flex items-center gap-2"><Ban className="w-5 h-5 text-rose-400" /> Website blacklist</h2>
        <button onClick={load} className="text-zinc-400 hover:text-white transition-colors cursor-pointer" title="Refresh"><RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /></button>
      </div>
      <p className="text-zinc-500 text-xs mt-1">Blocked users can only see a blocked screen with an appeal form - they can't open any page of the dashboard. Appeals show up here.</p>

      <div className={`${CARD} mt-3`}>
        <div className="grid sm:grid-cols-[1fr_1.4fr_auto] gap-2">
          <input value={id} onChange={(e) => setId(e.target.value)} placeholder="Discord user ID" className="bg-[#09090b] border border-zinc-800 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-rose-500/50" />
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional, shown to the user)" maxLength={500} className="bg-[#09090b] border border-zinc-800 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-rose-500/50" />
          <button onClick={block} disabled={busy} className="inline-flex items-center justify-center gap-1.5 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl px-4 py-2 text-sm disabled:opacity-50 cursor-pointer"><ShieldOff className="w-4 h-4" /> Block</button>
        </div>
        {err && <p className="text-rose-300 text-xs mt-2">{err}</p>}
      </div>

      {pending.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-bold text-white mb-2">Appeals waiting ({pending.length})</h3>
          <div className="space-y-2">
            {pending.map((a) => (
              <div key={a.id} className="rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-sm text-white font-bold">{a.username || "unknown"} <span className="text-zinc-500 font-normal">· {a.discordId}</span></p>
                  <p className="text-zinc-500 text-xs">{new Date(a.createdAt).toLocaleString()}</p>
                </div>
                <p className="text-zinc-300 text-sm mt-1.5 whitespace-pre-wrap">{a.reason}</p>
                <div className="flex gap-2 mt-2">
                  <button onClick={() => decide(a.id, "approve")} className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg px-3 py-1.5 text-xs cursor-pointer"><Check className="w-3.5 h-3.5" /> Approve &amp; unblock</button>
                  <button onClick={() => decide(a.id, "deny")} className="inline-flex items-center gap-1 bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 font-bold rounded-lg px-3 py-1.5 text-xs cursor-pointer"><X className="w-3.5 h-3.5" /> Deny</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4">
        <h3 className="text-sm font-bold text-white mb-2">Blocked users ({data?.blocked?.length || 0})</h3>
        {loading ? <p className="text-zinc-500 text-sm">Loading...</p> : !data?.blocked?.length ? <p className="text-zinc-500 text-sm">Nobody is blocked.</p> : (
          <div className="space-y-1.5">
            {data.blocked.map((b) => (
              <div key={b.discordId} className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-white/[0.015] px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm text-white font-bold truncate">{b.globalName || b.username || "unknown"} <span className="text-zinc-500 font-normal">· {b.discordId}</span></p>
                  <p className="text-zinc-500 text-xs truncate">{b.reason ? `Reason: ${b.reason} · ` : ""}{b.blockedAt ? new Date(b.blockedAt).toLocaleString() : ""}</p>
                </div>
                <button onClick={() => unblock(b.discordId)} className="inline-flex items-center gap-1 text-zinc-400 hover:text-emerald-300 text-xs font-bold shrink-0 cursor-pointer"><Undo2 className="w-3.5 h-3.5" /> Unblock</button>
              </div>
            ))}
          </div>
        )}
      </div>

      {decided.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-bold text-white mb-2">Past appeals</h3>
          <div className="space-y-1.5">
            {decided.slice(0, 10).map((a) => (
              <div key={a.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-white/[0.015] px-3.5 py-2 text-xs">
                <span className="text-zinc-300 truncate">{a.username || a.discordId}</span>
                <span className={a.status === "approved" ? "text-emerald-300 font-bold" : "text-rose-300 font-bold"}>{a.status === "approved" ? "Approved" : "Denied"}</span>
                <span className="text-zinc-500 shrink-0">{a.decidedAt ? new Date(a.decidedAt).toLocaleDateString() : ""}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
