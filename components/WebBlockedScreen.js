"use client";
import { useEffect, useState } from "react";
import { ShieldOff, Send, CheckCircle2, LogOut } from "lucide-react";
import { apiFetch } from "@/lib/api";

// Shown when a user is blocked from the website (Web Control blacklist).
// They can read the reason and file ONE appeal, which appears in Web Control.
export default function WebBlockedScreen() {
  const [state, setState] = useState(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [sent, setSent] = useState(false);

  const load = () => apiFetch("/api/web-block/state").then((r) => r.json()).then(setState).catch(() => setState({ blocked: true }));
  useEffect(() => { load(); }, []);

  const submit = async () => {
    if (text.trim().length < 10) { setErr("Please explain why you should be unblocked (at least 10 characters)."); return; }
    setBusy(true); setErr(null);
    try {
      const r = await apiFetch("/api/web-block/appeal", { method: "POST", body: { reason: text } });
      const d = await r.json().catch(() => ({}));
      if (d.error) throw new Error(d.error);
      setSent(true);
      load();
    } catch (e) { setErr(e.message); }
    finally { setBusy(false); }
  };

  const pending = sent || state?.pendingAppeal;
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#09090b] p-4">
      <div className="bg-[#18181b]/80 backdrop-blur-2xl p-10 rounded-3xl border border-zinc-800 shadow-2xl max-w-lg w-full">
        <div className="mx-auto mb-5 w-16 h-16 rounded-2xl bg-rose-600/15 border border-rose-500/30 flex items-center justify-center"><ShieldOff className="w-8 h-8 text-rose-400" /></div>
        <h1 className="text-2xl font-extrabold text-white text-center">Website access blocked</h1>
        <p className="text-zinc-400 mt-2 text-sm text-center">A developer or the server owner blocked your access to the AKSRP dashboard.</p>
        {state?.reason && <p className="mt-4 rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-zinc-300"><span className="text-zinc-500 font-bold text-xs uppercase tracking-wider block mb-1">Reason</span>{state.reason}</p>}
        {pending ? (
          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
            <span>Your appeal is waiting for review. Web Control staff will decide on it - if it's approved you'll get access back automatically.</span>
          </div>
        ) : (
          <div className="mt-5 space-y-2">
            <label className="text-zinc-400 text-xs font-bold block">Appeal this block</label>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={2000} placeholder="Explain why you should be unblocked..." className="w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 resize-y" />
            {err && <p className="text-rose-300 text-xs">{err}</p>}
            <button onClick={submit} disabled={busy} className="w-full inline-flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-xl px-4 py-2.5 text-sm disabled:opacity-50 cursor-pointer"><Send className="w-4 h-4" /> {busy ? "Sending..." : "Submit appeal"}</button>
          </div>
        )}
        <a href="/api/auth/logout" className="mt-6 mx-auto flex items-center justify-center gap-1.5 text-sm font-bold text-zinc-400 hover:text-rose-300 transition-colors"><LogOut className="w-4 h-4" /> Sign out</a>
      </div>
    </div>
  );
}
