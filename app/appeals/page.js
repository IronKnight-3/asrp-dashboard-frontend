"use client";
import { useEffect, useState } from "react";
import { Scale, Send, RefreshCw, Clock, CheckCircle2, XCircle, FolderOpen, Search, Paperclip, Upload, X } from "lucide-react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify } from "@/lib/dialog";

import Select from "@/components/Select";
// Public appeals page - open to ANYONE signed in with Discord (including
// banned users who are no longer in the guild - that's the point). The
// form asks why you were banned, when, and what you'd do if somebody else
// did it; the appeal automatically includes your basic Discord info and
// the mod case on record for you. Submissions post to the Discord Staff
// appeal log and are reviewed on the staff-only Discord Staff page;
// approving a ban appeal unbans you, approving a ticket-blacklist appeal
// removes the blacklist.
const APPEAL_TYPES = [
  { value: "ban", label: "Ban appeal" },
  { value: "erlc_ban", label: "ER:LC ban appeal" },
  { value: "ticket_blacklist", label: "Ticket blacklist appeal" },
  { value: "other", label: "Report a Discord user" },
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
  const [context, setContext] = useState(null);
  const [mine, setMine] = useState([]);
  const [loadingMine, setLoadingMine] = useState(true);
  const [form, setForm] = useState({ type: "ban", robloxUsername: "", reportedUser: "", caseNumber: "", whyBanned: "", bannedWhen: "", whatWouldYouDo: "", statement: "" });
  const [submitting, setSubmitting] = useState(false);
  const [evidenceFiles, setEvidenceFiles] = useState([]);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);

  const loadMine = (silent = false) => {
    if (!silent) setLoadingMine(true);
    apiFetch("/api/appeals/mine")
      .then((r) => r.json())
      .then((d) => setMine(Array.isArray(d) ? d : []))
      .catch(() => {})
      .finally(() => setLoadingMine(false));
  };

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setUser(d.user || null)).catch(() => {});
    apiFetch("/api/appeals/context").then((r) => r.json()).then((d) => {
      if (d && !d.error) {
        setContext(d);
        // Default to an appeal type the account is actually eligible for.
        if (d.eligibility) {
          setForm((prev) => (d.eligibility[prev.type] === false ? { ...prev, type: "other" } : prev));
        }
      }
    }).catch(() => {});
    loadMine();
    // Keep the tracker fresh while staff review (decisions can land at any
    // time): silent refetch every 30s and whenever the tab regains focus.
    const interval = setInterval(() => loadMine(true), 30000);
    const onFocus = () => loadMine(true);
    window.addEventListener("focus", onFocus);
    return () => { clearInterval(interval); window.removeEventListener("focus", onFocus); };
  }, []);

  useAutoRefresh(["appeals", "infractions"], () => loadMine(true), 0);

  const uploadEvidence = async (fileList) => {
    const files = [...(fileList || [])].filter(Boolean).slice(0, 5 - evidenceFiles.length);
    if (!files.length) return;
    setUploadingEvidence(true);
    try {
      const uploaded = [];
      for (const file of files) {
        if (!/^(image|video)\//.test(file.type || "")) { notify(`"${file.name}" is not an image or video.`, "error"); continue; }
        if (file.size > 25 * 1024 * 1024) { notify(`"${file.name}" is over the 25MB limit.`, "error"); continue; }
        const dataBase64 = await new Promise((resolve, reject) => { const rd = new FileReader(); rd.onload = () => resolve(String(rd.result || "").split(",")[1] || ""); rd.onerror = reject; rd.readAsDataURL(file); });
        const r = await apiFetch("/api/evidence/upload", { method: "POST", body: JSON.stringify({ name: file.name, mime: file.type, dataBase64, purpose: "appeal" }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.url) { notify(d.error || `Upload failed for ${file.name}`, "error"); continue; }
        uploaded.push({ name: d.filename || file.name, url: d.url });
      }
      if (uploaded.length) setEvidenceFiles((prev) => [...prev, ...uploaded].slice(0, 5));
    } catch (err) { notify(err.message, "error"); }
    setUploadingEvidence(false);
  };

  const submit = async (e) => {
    e.preventDefault();
    const isReport = form.type === "other";
    if (isReport && form.reportedUser.trim().length < 2) { notify("Please tell us who you're reporting - their Discord username or user ID.", "error"); return; }
    if (form.whyBanned.trim().length < 10) { notify(isReport ? "Please describe what happened (at least 10 characters)." : "Please tell us why you were banned (at least 10 characters).", "error"); return; }
    if (!isReport && form.whatWouldYouDo.trim().length < 10) { notify("Please tell us what you would do if somebody else did the same (at least 10 characters).", "error"); return; }
    setSubmitting(true);
    try {
      const res = await apiFetch("/api/appeals", { method: "POST", body: JSON.stringify({ ...form, evidenceUrls: evidenceFiles.map((f) => f.url) }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success) {
        notify(isReport ? "Report submitted! Discord Staff will review it and DM you the outcome." : "Appeal submitted! Discord Staff will review it and DM you the outcome.", "success");
        setForm({ type: "ban", robloxUsername: "", reportedUser: "", caseNumber: "", whyBanned: "", bannedWhen: "", whatWouldYouDo: "", statement: "" });
        setEvidenceFiles([]);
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

  const mc = context?.latestCase;
  const isReport = form.type === "other";

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <div>
        <h1 className="text-white text-2xl font-extrabold flex items-center gap-2.5"><Scale className="w-6 h-6 text-rose-400" /> Appeals &amp; User Reports</h1>
        <p className="text-zinc-500 text-sm mt-1">
          Banned or blacklisted from tickets? File an appeal below - you don&apos;t need to be in the Discord
          anymore, signing in here is enough. It goes straight to the Discord Staff team&apos;s appeal log, and
          you&apos;ll be DM&apos;d when it&apos;s reviewed. Need to report a Discord user instead? Choose &quot;Report a Discord user&quot; in the form - it goes to the Discord Staff team too. {user && <>Signed in as <span className="text-zinc-300 font-bold">@{user.username}</span>.</>}
        </p>
      </div>

      <div className="card p-4 flex gap-3 items-start">
        <Search className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
        <div className="text-sm min-w-0">
          <p className="text-zinc-300 font-bold text-white">Applied for a staff team?</p>
          <p className="text-zinc-400 mt-1">Track your application or appeal status with your Discord User ID.</p>
          <Link href="/track" className="inline-flex items-center gap-1.5 mt-2 text-xs font-bold px-3 py-1.5 rounded-lg bg-rose-600/15 text-rose-300 border border-rose-600/25 hover:bg-rose-600/25 transition-all">Track application / appeal status</Link>
        </div>
      </div>

      {context && (
        <div className="card p-4 flex gap-3 items-start">
          <FolderOpen className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div className="text-sm min-w-0">
            <p className="text-zinc-300">
              <span className="font-bold text-white">@{context.username || user?.username || "you"}</span>
              {context.accountCreatedAt && <span className="text-zinc-500"> · Discord account created {new Date(context.accountCreatedAt).toLocaleDateString()}</span>}
            </p>
            {mc ? (
              <p className="text-zinc-400 mt-1">
                Latest mod case on record for you: <span className="font-mono text-zinc-200">{mc.caseId}</span> ({mc.action})
                {mc.timestamp && <span className="text-zinc-500"> · {new Date(mc.timestamp).toLocaleDateString()}</span>}
                <span className="block text-zinc-400 mt-0.5">"{mc.reason}"</span>
                <span className="text-zinc-600 text-xs">This case gets attached to your appeal automatically so staff see exactly what happened.</span>
              </p>
            ) : (
              <p className="text-zinc-500 mt-1">No mod case found for your account - if you were banned a long time ago it may have aged out of the records. Staff will still see your answers below.</p>
            )}
          </div>
        </div>
      )}

      <form onSubmit={submit} className="card p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-zinc-400 text-xs font-bold block mb-1.5">{isReport ? "What is this?" : "Appeal type"}</label>
            <Select value={form.type} onChange={(v) => setForm({ ...form, type: v })} className={INPUT}>
              {APPEAL_TYPES.map((t) => {
                const ineligible = context?.eligibility && context.eligibility[t.value] === false;
                const suffix = t.value === "ban" ? " (no ban on record)" : t.value === "erlc_ban" ? " (no ER:LC ban on record)" : t.value === "ticket_blacklist" ? " (not blacklisted)" : "";
                return <option key={t.value} value={t.value} disabled={ineligible}>{t.label}{ineligible ? suffix : ""}</option>;
              })}
            </Select>
            {form.type !== "other" && context?.eligibility && context.eligibility[form.type] === false && (
              <p className="text-amber-300/90 text-[11px] mt-1.5">No matching record for this type - if someone broke the rules, use &quot;Report a Discord user&quot; below.</p>
            )}
          </div>
          {isReport ? (
            <div>
              <label className="text-zinc-400 text-xs font-bold block mb-1.5">Reported Discord user</label>
              <input value={form.reportedUser} onChange={(e) => setForm({ ...form, reportedUser: e.target.value })} placeholder="@username or user ID" className={INPUT} />
            </div>
          ) : (
            <div>
              <label className="text-zinc-400 text-xs font-bold block mb-1.5">Roblox username <span className="text-zinc-600 font-normal">(optional)</span></label>
              <input value={form.robloxUsername} onChange={(e) => setForm({ ...form, robloxUsername: e.target.value })} placeholder="Your in-game name" className={INPUT} />
            </div>
          )}
          {!isReport && (
            <div>
              <label className="text-zinc-400 text-xs font-bold block mb-1.5">Case # <span className="text-zinc-600 font-normal">(optional)</span></label>
              <input value={form.caseNumber} onChange={(e) => setForm({ ...form, caseNumber: form.type === "erlc_ban" ? e.target.value.replace(/[^A-Za-z0-9-]/g, "").slice(0, 64) : e.target.value.replace(/[^\d]/g, "") })} placeholder={form.type === "erlc_ban" ? "e.g. PUN-BAN-XXXX" : "e.g. 128"} className={INPUT} />
            </div>
          )}
        </div>

        <div>
          <label className="text-zinc-400 text-xs font-bold block mb-1.5">{isReport ? "What did they do?" : "Why were you banned?"}</label>
          <textarea value={form.whyBanned} onChange={(e) => setForm({ ...form, whyBanned: e.target.value })} rows={4} maxLength={2000}
            placeholder={isReport ? "Describe what the reported user did wrong - what happened, where, and why staff should look at it." : "In your own words: what happened, and why do you believe you were banned (or why it was a mistake)?"}
            className={`${INPUT} resize-y`} />
        </div>

        <div>
          <label className="text-zinc-400 text-xs font-bold block mb-1.5">{isReport ? "When did it happen?" : "When were you banned?"}</label>
          <input type="date" value={form.bannedWhen} onChange={(e) => setForm({ ...form, bannedWhen: e.target.value })} className={INPUT} />
          <p className="text-zinc-600 text-[11px] mt-1">Roughly is fine if you don&apos;t remember the exact day.</p>
        </div>

        {!isReport && (
          <div>
            <label className="text-zinc-400 text-xs font-bold block mb-1.5">What would you do if somebody else does it?</label>
            <textarea value={form.whatWouldYouDo} onChange={(e) => setForm({ ...form, whatWouldYouDo: e.target.value })} rows={4} maxLength={2000}
              placeholder="If another user did the same thing you're appealing, how would you handle it? What would you tell them or do differently in their place?"
              className={`${INPUT} resize-y`} />
          </div>
        )}

        <div>
          <label className="text-zinc-400 text-xs font-bold block mb-1.5">Anything else? <span className="text-zinc-600 font-normal">(optional)</span></label>
          <textarea value={form.statement} onChange={(e) => setForm({ ...form, statement: e.target.value })} rows={3} maxLength={4000}
            placeholder="Anything else staff should know - links, context, apologies, proof, etc."
            className={`${INPUT} resize-y`} />
        </div>

        <div>
          <label className="text-zinc-400 text-xs font-bold block mb-1.5">Evidence <span className="text-zinc-600 font-normal">(optional - screenshots or clips that support your {isReport ? "report" : "appeal"})</span></label>
          <label className="flex items-center justify-center gap-2 border border-dashed border-zinc-700 hover:border-rose-500/60 rounded-xl px-3 py-3 text-xs font-bold text-zinc-300 cursor-pointer transition-colors">
            <Upload className="w-4 h-4 text-rose-400" /> {uploadingEvidence ? "Uploading..." : "Upload screenshots / clips"}
            <input type="file" accept="image/*,video/*" multiple className="hidden" disabled={uploadingEvidence} onChange={(e) => { uploadEvidence(e.target.files); e.target.value = ""; }} />
          </label>
          {evidenceFiles.length > 0 && (
            <div className="mt-2 space-y-1">
              {evidenceFiles.map((f) => (
                <div key={f.url} className="flex items-center gap-2 bg-white/[0.04] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs">
                  <Paperclip className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  <a href={f.url} target="_blank" rel="noopener noreferrer" className="text-zinc-200 truncate flex-1 hover:underline">{f.name}</a>
                  <button type="button" onClick={() => setEvidenceFiles(evidenceFiles.filter((x) => x.url !== f.url))} className="text-zinc-500 hover:text-rose-300 shrink-0" title="Remove"><X className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>
          )}
          <p className="text-zinc-600 text-[11px] mt-1.5">Uploaded proof is posted spoilered in the staff appeal log (up to 5 files, 25MB each).</p>
        </div>

        <button type="submit" disabled={submitting || uploadingEvidence} className={`${BTN} bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/30 hover:scale-[1.02] px-5 py-2.5 rounded-xl text-sm w-full sm:w-auto`}>
          <Send className="w-4 h-4" /> {submitting ? "Submitting..." : isReport ? "Submit report" : "Submit appeal"}
        </button>
        <p className="text-zinc-600 text-[11px]">{isReport ? "One pending report at a time. Reports go to the Discord Staff team, who will DM you the outcome." : "One pending appeal at a time. After a denial there's a 7-day wait before you can appeal again."}</p>
      </form>

      <div className="card p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-white font-extrabold">Your appeals and reports</h2>
          <button onClick={loadMine} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300" title="Refresh"><RefreshCw className="w-4 h-4" /></button>
        </div>
        {loadingMine ? (
          <p className="text-zinc-500 text-sm italic py-4 text-center">Loading your appeals...</p>
        ) : mine.length === 0 ? (
          <p className="text-zinc-500 text-sm italic py-4 text-center">You haven&apos;t submitted any appeals or reports yet.</p>
        ) : (
          <div className="space-y-2.5">
            {mine.map((a) => (
              <div key={a._id} className="bg-black/40 border border-white/5 rounded-xl p-4">
                <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                  <p className="text-white text-sm font-bold">{TYPE_LABELS[a.type] || a.type}{a.caseNumber ? <span className="text-zinc-500 font-mono font-normal"> · case #{a.caseNumber}</span> : null}</p>
                  <StatusBadge status={a.status} />
                </div>
                {a.whyBanned ? (
                  <div className="text-sm space-y-1.5">
                    {a.reportedUser && <p className="text-zinc-300"><span className="text-zinc-500 font-bold">Reported user:</span> {a.reportedUser}</p>}
                    <p className="text-zinc-300"><span className="text-zinc-500 font-bold">{a.type === "other" ? "What happened:" : "Why banned:"}</span> <span className="whitespace-pre-wrap break-words">{a.whyBanned}</span></p>
                    {a.bannedWhen && <p className="text-zinc-400 text-xs"><span className="text-zinc-500 font-bold">When:</span> {a.bannedWhen}</p>}
                    {a.type !== "other" && a.whatWouldYouDo && <p className="text-zinc-300"><span className="text-zinc-500 font-bold">If somebody else does it:</span> <span className="whitespace-pre-wrap break-words">{a.whatWouldYouDo}</span></p>}
                    {a.statement && <p className="text-zinc-400 whitespace-pre-wrap break-words line-clamp-3">{a.statement}</p>}
                  </div>
                ) : (
                  <p className="text-zinc-400 text-sm whitespace-pre-wrap break-words line-clamp-4">{a.statement}</p>
                )}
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
