"use client";
import { useEffect, useState } from "react";
import { Gavel, RefreshCw, ShieldAlert, CheckCircle2, XCircle, Clock, Ban, UserMinus, Hammer, Eye, Search, History, UserRound, TriangleAlert, Lightbulb, ThumbsUp, ThumbsDown } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction, promptAction } from "@/lib/dialog";

// Discord Staff page — visible to the Administration tier + holders of the
// Discord Staff role (1459609014865236030). Only Ownership and the appeal
// reviewer roles (1482018691439923374 / 1482018254158565416 /
// 1482018777347395766) can approve/deny appeals; everyone else with access
// is read-only here. The API enforces both gates server-side.
const TYPE_LABELS = { ban: "Ban appeal", kick: "Kick appeal", ticket_blacklist: "Ticket blacklist appeal", other: "Other appeal" };
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const BTN = "inline-flex items-center justify-center gap-2 font-bold transition-all duration-200 ease-out active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";

function StatusBadge({ status }) {
  if (status === "approved") return <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border uppercase bg-emerald-500/10 text-emerald-400 border-emerald-500/20"><CheckCircle2 className="w-3 h-3" /> Approved</span>;
  if (status === "denied") return <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border uppercase bg-rose-500/10 text-rose-400 border-rose-500/20"><XCircle className="w-3 h-3" /> Denied</span>;
  return <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border uppercase bg-amber-500/10 text-amber-400 border-amber-500/20"><Clock className="w-3 h-3" /> Pending</span>;
}

const ACTION_META = {
  ban: { label: "BAN", icon: Ban, cls: "bg-rose-500/10 text-rose-400 border-rose-500/20" },
  unban: { label: "UNBAN", icon: CheckCircle2, cls: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" },
  kick: { label: "KICK", icon: UserMinus, cls: "bg-amber-500/10 text-amber-400 border-amber-500/20" },
  timeout: { label: "TIMEOUT", icon: Hammer, cls: "bg-purple-500/10 text-purple-400 border-purple-500/20" },
  timeout_removed: { label: "TIMEOUT REMOVED", icon: Clock, cls: "bg-zinc-500/10 text-zinc-400 border-zinc-500/20" },
};

export default function DiscordStaffPage() {
  const [checked, setChecked] = useState(false);
  const [canView, setCanView] = useState(false);
  const [canReview, setCanReview] = useState(false);
  const [canReviewErlc, setCanReviewErlc] = useState(false);
  const [appeals, setAppeals] = useState([]);
  const [statusFilter, setStatusFilter] = useState("pending");
  const [loading, setLoading] = useState(true);
  const [moderations, setModerations] = useState([]);
  const [modsError, setModsError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [reviewNote, setReviewNote] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [lookupInput, setLookupInput] = useState("");
  const [lookupData, setLookupData] = useState(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [appealCounts, setAppealCounts] = useState(null);
  const [appealSearch, setAppealSearch] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsError, setSuggestionsError] = useState(null);
  const [myRole, setMyRole] = useState(null);
  const [decidingId, setDecidingId] = useState(null);

  const doLookup = async (overrideId) => {
    const id = String(overrideId || lookupInput || "").trim();
    if (!id) return;
    setLookupLoading(true); setLookupError(""); setLookupData(null);
    try {
      const r = await apiFetch(`/api/discord-staff/lookup?userId=${encodeURIComponent(id)}`);
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { setLookupError(d.error || "Lookup failed."); return; }
      setLookupData(d);
    } catch (e) { setLookupError(e.message || "Lookup failed."); }
    finally { setLookupLoading(false); }
  };

  const loadAppeals = () => {
    setLoading(true);
    apiFetch(`/api/discord-staff/appeals?status=${statusFilter}`)
      .then((r) => r.json())
      .then((d) => {
        setAppeals(Array.isArray(d.appeals) ? d.appeals : []);
        if (d.counts) setAppealCounts(d.counts);
        if (typeof d.canReviewAppeals === "boolean") setCanReview(d.canReviewAppeals);
        if (typeof d.canReviewErlcAppeals === "boolean") setCanReviewErlc(d.canReviewErlcAppeals);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };
  const loadModerations = () => {
    apiFetch("/api/discord-staff/moderations")
      .then(async (r) => { const d = await r.json().catch(() => null); if (!r.ok) throw new Error(d?.error || `Request failed (${r.status})`); return d; })
      .then((d) => { setModerations(Array.isArray(d) ? d : []); setModsError(null); })
      .catch((e) => setModsError(e.message || "Could not load moderations."));
  };

  const loadSuggestions = () => {
    apiFetch("/api/suggestions")
      .then(async (r) => { const d = await r.json().catch(() => null); if (!r.ok) throw new Error(d?.error || `Request failed (${r.status})`); return d; })
      .then((d) => { setSuggestions(Array.isArray(d.suggestions) ? d.suggestions : []); setSuggestionsError(null); })
      .catch((e) => setSuggestionsError(e.message || "Could not load suggestions."));
  };
  const decideSuggestion = async (sg, decision) => {
    let reason = "";
    if (decision === "denied") {
      reason = await promptAction({ title: "Deny this suggestion?", message: "The suggestion card in Discord updates with the outcome.", placeholder: "Reason for denying (optional)…", confirmText: "Deny", danger: true });
      if (reason === null) return;
    } else if (!(await confirmAction({ title: "Approve this suggestion?", message: "It will be marked approved on the Discord card and the Suggestions page.", confirmText: "Approve" }))) return;
    setDecidingId(sg.suggestionId);
    try {
      const r = await apiFetch(`/api/suggestions/${encodeURIComponent(sg.suggestionId)}/decide`, { method: "POST", body: JSON.stringify({ decision, reason: reason || undefined }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.success) { notify(`Suggestion ${decision}.`, "success"); loadSuggestions(); }
      else notify(d.error || "Could not decide this suggestion", "error");
    } catch (e) { notify(e.message, "error"); }
    finally { setDecidingId(null); }
  };

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        const view = !!d.canViewDiscordStaff || d.role === "administration" || d.role === "ownership";
        setMyRole(d.role || null);
        setCanView(view);
        setCanReview(!!d.canReviewAppeals || d.role === "ownership");
        setCanReviewErlc(!!d.canReviewErlcAppeals || !!d.canReviewAppeals || d.role === "ownership");
      })
      .catch(() => {})
      .finally(() => setChecked(true));
  }, []);

  useEffect(() => {
    if (canView) { loadAppeals(); loadModerations(); loadSuggestions(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canView, statusFilter]);

  const review = async (status) => {
    if (!selected) return;
    const verb = status === "approved" ? "Approve" : "Deny";
    const effectNote = status === "approved" && selected.type === "ban"
      ? " Approving will unban this user from the Discord server."
      : status === "approved" && selected.type === "ticket_blacklist"
        ? " Approving will remove them from the ticket blacklist."
        : "";
    if (!(await confirmAction({ title: `${verb} this appeal?`, message: `The appellant will be DM'd the outcome.${effectNote}`, confirmText: verb, danger: status === "denied" }))) return;
    setReviewing(true); setReviewError("");
    try {
      const res = await apiFetch(`/api/discord-staff/appeals/${selected._id}`, { method: "PATCH", body: JSON.stringify({ status, note: reviewNote }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success) {
        notify(`Appeal ${status}${d.effects && d.effects.length ? ` — ${d.effects.join(", ")}` : ""}.`, "success");
        // Update the list immediately (and re-fetch to confirm), so a
        // decided appeal never lingers in the Pending view looking stuck.
        setAppeals((prev) => statusFilter === "pending" ? prev.filter((a) => a._id !== selected._id) : prev.map((a) => a._id === selected._id ? { ...a, status } : a));
        setSelected(null);
        setReviewNote("");
        loadAppeals();
      } else {
        setReviewError(d.error || "Failed to review appeal");
        notify(d.error || "Failed to review appeal", "error");
      }
    } catch (e) {
      setReviewError(e.message || "Failed to review appeal");
      notify(e.message, "error");
    } finally {
      setReviewing(false);
    }
  };

  const visibleAppeals = (() => {
    const q = appealSearch.trim().toLowerCase();
    if (!q) return appeals;
    return appeals.filter((a) => [a.discordUsername, a.robloxUsername, a.discordId, a.caseNumber ? `#${a.caseNumber}` : "", String(a.caseNumber || ""), TYPE_LABELS[a.type] || a.type, a.status].some((v) => String(v || "").toLowerCase().includes(q)));
  })();
  const isOwner = myRole === "ownership";
  const pendingSuggestions = suggestions.filter((s) => s.status === "pending");
  const decidedSuggestions = suggestions.filter((s) => s.status !== "pending");

  if (!checked) return <p className="text-zinc-500 text-sm italic py-10 text-center">Checking access…</p>;
  if (!canView) {
    return (
      <div className="card p-8 max-w-lg mx-auto text-center mt-10">
        <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto mb-3" />
        <h1 className="text-white font-extrabold text-lg mb-1">Discord Staff only</h1>
        <p className="text-zinc-500 text-sm">This page is locked to Administration and holders of the Discord Staff role. If you think you should have access, let Ownership know.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-white text-2xl font-extrabold flex items-center gap-2.5"><Gavel className="w-6 h-6 text-rose-400" /> Discord Staff</h1>
        <p className="text-zinc-500 text-sm mt-1">
          Ban/kick/blacklist appeals submitted on the public <span className="text-zinc-300 font-bold">/appeals</span> page, plus recent Discord moderations, member suggestions and a user mod-history lookup.
          {!canReview && !canReviewErlc && <span className="text-amber-300/90"> You have view-only access — only Ownership and the appeal reviewer roles can approve or deny.</span>}
        </p>
      </div>

      <div className="card p-5">
        <h2 className="text-white font-extrabold flex items-center gap-2 mb-1"><Search className="w-4 h-4 text-rose-400" /> User lookup</h2>
        <p className="text-zinc-500 text-xs mb-3">Check a user before you decide: account age, server membership + roles, bot mod-case history, prior appeals, ticket blacklist and any active ER:LC ban. Paste an ID or a mention.</p>
        <div className="flex gap-2">
          <input value={lookupInput} onChange={(e) => setLookupInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") doLookup(); }} placeholder="Discord user ID or <@…> mention" className={`${INPUT} font-mono`} />
          <button onClick={() => doLookup()} disabled={lookupLoading} className={`${BTN} bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white px-4 py-2.5 rounded-xl text-sm shrink-0`}><Search className="w-4 h-4" /> {lookupLoading ? "Looking…" : "Look up"}</button>
        </div>
        {lookupError && <p className="text-rose-300 text-xs bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2 mt-3">{lookupError}</p>}
        {lookupData && (
          <div className="mt-4 space-y-4">
            <div className="flex items-center gap-3 flex-wrap">
              {lookupData.user?.avatar ? (
                <img src={`https://cdn.discordapp.com/avatars/${lookupData.userId}/${lookupData.user.avatar}.png?size=64`} alt="" className="w-11 h-11 rounded-full border border-white/10" />
              ) : (
                <span className="w-11 h-11 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-zinc-400"><UserRound className="w-5 h-5" /></span>
              )}
              <div className="min-w-0">
                <p className="text-white font-extrabold truncate">{lookupData.user?.globalName || lookupData.user?.username || "Unknown user"} {lookupData.user?.bot && <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/25 align-middle">Bot</span>}</p>
                <p className="text-zinc-500 text-xs truncate">{lookupData.user?.username ? `@${lookupData.user.username} · ` : ""}<span className="font-mono">{lookupData.userId}</span></p>
              </div>
              <span className={`ml-auto inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${lookupData.member?.inGuild ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-zinc-500/10 text-zinc-400 border-zinc-500/20"}`}>{lookupData.member?.inGuild ? "In server" : "Not in server"}</span>
            </div>
            <p className="text-zinc-500 text-xs">
              Account created <span className="text-zinc-200 font-semibold">{lookupData.accountCreatedAt ? new Date(lookupData.accountCreatedAt).toLocaleDateString() : "—"}</span>
              {lookupData.member?.joinedAt ? <> · Joined <span className="text-zinc-200 font-semibold">{new Date(lookupData.member.joinedAt).toLocaleDateString()}</span></> : null}
              {" · Roblox: "}{lookupData.verification ? <span className="text-zinc-200 font-semibold">{lookupData.verification.robloxUsername || lookupData.verification.robloxId || "linked"}</span> : <span className="text-zinc-600">not linked</span>}
            </p>
            {lookupData.member?.roleNames?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {lookupData.member.roleNames.slice(0, 14).map((rn) => <span key={rn} className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-zinc-300">{rn}</span>)}
                {lookupData.member.roleNames.length > 14 && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-zinc-500">+{lookupData.member.roleNames.length - 14} more</span>}
              </div>
            )}
            {lookupData.blacklist && (
              <p className="flex items-start gap-2 text-amber-300 text-xs bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2"><TriangleAlert className="w-4 h-4 shrink-0" /><span>Ticket-blacklisted{lookupData.blacklist.reason ? ` — ${lookupData.blacklist.reason}` : ""}{lookupData.blacklist.blacklistedBy ? <> by <span className="font-mono">&lt;@{lookupData.blacklist.blacklistedBy}&gt;</span></> : ""}{lookupData.blacklist.at ? ` · ${new Date(lookupData.blacklist.at).toLocaleString()}` : ""}</span></p>
            )}
            {(lookupData.erlcBans || []).map((b) => (
              <p key={b.punishmentId} className="flex items-start gap-2 text-rose-300 text-xs bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2"><Ban className="w-4 h-4 shrink-0" /><span>Active ER:LC ban <span className="font-mono">{b.punishmentId}</span>{b.reason ? ` — ${b.reason}` : ""}{b.timestamp ? ` · ${new Date(b.timestamp).toLocaleString()}` : ""}</span></p>
            ))}
            <div>
              <h3 className="text-zinc-300 text-xs font-bold uppercase tracking-widest mb-2 flex items-center gap-1.5"><History className="w-3.5 h-3.5 text-rose-400" /> Mod history ({lookupData.modCases?.length || 0})</h3>
              {(lookupData.modCases || []).length === 0 ? (
                <p className="text-zinc-600 text-xs italic">No mod cases on record for this user.</p>
              ) : (
                <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                  {lookupData.modCases.map((c, i) => (
                    <div key={c.caseId ? String(c.caseId) : i} className="flex items-center gap-2.5 bg-black/40 border border-white/5 rounded-lg px-3 py-2 text-xs">
                      <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-zinc-200 shrink-0">{c.action}</span>
                      {c.caseId ? <span className="font-mono text-zinc-500 shrink-0">#{c.caseId}</span> : null}
                      <span className="text-zinc-300 truncate flex-1">{c.reason || "No reason recorded"}</span>
                      {c.moderatorId ? <span className="font-mono text-zinc-500 shrink-0">&lt;@{c.moderatorId}&gt;</span> : null}
                      <span className="text-zinc-600 shrink-0">{c.timestamp ? new Date(c.timestamp).toLocaleString() : ""}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {(lookupData.appeals || []).length > 0 && (
              <div>
                <h3 className="text-zinc-300 text-xs font-bold uppercase tracking-widest mb-2">Appeal history ({lookupData.appeals.length})</h3>
                <div className="space-y-1.5">
                  {lookupData.appeals.map((a) => (
                    <div key={a._id} className="flex items-center gap-2.5 bg-black/40 border border-white/5 rounded-lg px-3 py-2 text-xs">
                      <span className="text-zinc-200 font-semibold">{TYPE_LABELS[a.type] || a.type}</span>
                      {a.caseNumber ? <span className="font-mono text-zinc-500">case #{a.caseNumber}</span> : null}
                      <span className="ml-auto text-zinc-600">{a.createdAt ? new Date(a.createdAt).toLocaleString() : ""}</span>
                      <StatusBadge status={a.status} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="card p-5">
        <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
          <h2 className="text-white font-extrabold flex items-center gap-2"><Scale2 /> Appeals</h2>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex gap-1 bg-black/40 border border-white/5 rounded-xl p-1">
              {["pending", "approved", "denied", "all"].map((s) => (
                <button key={s} onClick={() => setStatusFilter(s)} className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-all ${statusFilter === s ? "bg-rose-600 text-white" : "text-zinc-400 hover:text-white"}`}>{s}</button>
              ))}
            </div>
            <button onClick={() => { loadAppeals(); loadModerations(); loadSuggestions(); }} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300" title="Refresh"><RefreshCw className="w-4 h-4" /></button>
          </div>
        </div>
        {appealCounts && (
          <div className="flex flex-wrap gap-2 mb-4">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300"><Clock className="w-3.5 h-3.5" /> {appealCounts.pending} pending</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300"><CheckCircle2 className="w-3.5 h-3.5" /> {appealCounts.approved} approved</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-300"><XCircle className="w-3.5 h-3.5" /> {appealCounts.denied} denied</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white/5 border border-white/10 text-zinc-300"><Gavel className="w-3.5 h-3.5" /> {appealCounts.total} total</span>
          </div>
        )}
        <div className="relative mb-3">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input value={appealSearch} onChange={(e) => setAppealSearch(e.target.value)} placeholder="Search appeals by username, Roblox name, case # or ID…" className={`${INPUT} pl-10`} />
        </div>
        {loading ? (
          <p className="text-zinc-500 text-sm italic py-6 text-center">Loading appeals…</p>
        ) : visibleAppeals.length === 0 ? (
          <p className="text-zinc-500 text-sm italic py-6 text-center">{appealSearch.trim() ? "No appeals match your search." : <>No {statusFilter === "all" ? "" : `${statusFilter} `}appeals right now.</>}</p>
        ) : (
          <div className="space-y-2">
            {visibleAppeals.map((a) => (
              <button key={a._id} onClick={() => { setSelected(a); setReviewNote(""); setReviewError(""); }} className="w-full flex items-center gap-3 bg-black/40 border border-white/5 rounded-xl px-4 py-3 hover:border-white/15 transition-colors text-left">
                <div className="min-w-0 flex-1">
                  <p className="text-white text-sm font-bold truncate">
                    {TYPE_LABELS[a.type] || a.type}
                    <span className="text-zinc-500 font-normal"> · @{a.discordUsername}</span>
                    {a.caseNumber ? <span className="text-zinc-500 font-mono font-normal"> · case #{a.caseNumber}</span> : null}
                  </p>
                  <p className="text-zinc-500 text-[11px] truncate">{a.whyBanned || a.statement}</p>
                </div>
                <StatusBadge status={a.status} />
                <Eye className="w-4 h-4 text-zinc-500 shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="card p-5">
        <h2 className="text-white font-extrabold mb-1 flex items-center gap-2"><Hammer className="w-5 h-5 text-rose-400" /> Recent Discord Moderations</h2>
        <p className="text-zinc-500 text-xs mb-4">Bans, unbans, kicks and timeouts from the Discord audit log and bot case records.</p>
        {moderations.length === 0 ? (
          modsError ? (
            <p className="text-rose-400 text-sm py-6 text-center">Couldn’t load moderations: {modsError}</p>
          ) : (
            <p className="text-zinc-500 text-sm italic py-6 text-center">No recent moderations found.</p>
          )
        ) : (
          <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
            {moderations.map((m) => {
              const meta = ACTION_META[m.action] || ACTION_META.timeout;
              const Icon = meta.icon;
              return (
                <div key={m.id} className="flex items-center gap-3 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5">
                  <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border shrink-0 ${meta.cls}`}><Icon className="w-3 h-3" /> {meta.label}</span>
                  <p className="text-zinc-300 text-xs min-w-0 flex-1 truncate">
                    <span className="font-bold text-zinc-100">{m.executorName}</span> → <span className="font-bold text-zinc-100">{m.targetName}</span>
                    {m.reason ? <span className="text-zinc-500"> · {m.reason}</span> : null}
                  </p>
                  <span className="text-zinc-600 text-[11px] shrink-0">{m.at ? new Date(m.at).toLocaleString() : ""}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="card p-5">
        <h2 className="text-white font-extrabold flex items-center gap-2 mb-1"><Lightbulb className="w-5 h-5 text-rose-400" /> Suggestions {pendingSuggestions.length > 0 && <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-300">{pendingSuggestions.length} pending</span>}</h2>
        <p className="text-zinc-500 text-xs mb-4">Member suggestions submitted with <span className="text-zinc-300 font-bold">/suggestion</span> or the Suggestions page, newest first. {isOwner ? "As Ownership you can approve or deny them right here — the Discord card updates too." : "Deciding suggestions is Ownership-only, so these are read-only for you."}</p>
        {suggestions.length === 0 ? (
          suggestionsError ? (
            <p className="text-rose-400 text-sm py-6 text-center">Couldn’t load suggestions: {suggestionsError}</p>
          ) : (
            <p className="text-zinc-500 text-sm italic py-6 text-center">No suggestions yet.</p>
          )
        ) : (
          <div className="space-y-2">
            {[...pendingSuggestions, ...decidedSuggestions].map((sg) => (
              <div key={sg.suggestionId} className="bg-black/40 border border-white/5 rounded-xl px-4 py-3">
                <div className="flex items-start gap-3 flex-wrap">
                  <div className="min-w-0 flex-1">
                    <p className="text-zinc-100 text-sm whitespace-pre-wrap break-words">{sg.content}</p>
                    <p className="text-zinc-500 text-[11px] mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-bold text-zinc-300">@{sg.username || sg.userId}</span>
                      <span className="font-mono">{sg.suggestionId}</span>
                      {sg.timestamp ? <span>{new Date(sg.timestamp).toLocaleString()}</span> : null}
                      <span className="inline-flex items-center gap-1 text-emerald-300/90"><ThumbsUp className="w-3 h-3" /> {sg.upvotes}</span>
                      <span className="inline-flex items-center gap-1 text-rose-300/90"><ThumbsDown className="w-3 h-3" /> {sg.downvotes}</span>
                    </p>
                    {sg.actionReason && <p className="text-zinc-500 text-[11px] mt-0.5">Reason: <span className="text-zinc-300">{sg.actionReason}</span>{sg.actionedBy ? <> · by <span className="font-mono">&lt;@{sg.actionedBy}&gt;</span></> : null}</p>}
                  </div>
                  <StatusBadge status={sg.status} />
                </div>
                {isOwner && sg.status === "pending" && (
                  <div className="flex gap-2 mt-3">
                    <button disabled={decidingId === sg.suggestionId} onClick={() => decideSuggestion(sg, "approved")} className={`${BTN} bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white px-3.5 py-2 rounded-xl text-xs flex-1`}><CheckCircle2 className="w-3.5 h-3.5" /> {decidingId === sg.suggestionId ? "Working…" : "Approve"}</button>
                    <button disabled={decidingId === sg.suggestionId} onClick={() => decideSuggestion(sg, "denied")} className={`${BTN} bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white px-3.5 py-2 rounded-xl text-xs flex-1`}><XCircle className="w-3.5 h-3.5" /> Deny</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={() => setSelected(null)}>
          <div className="card p-6 w-full max-w-2xl shadow-2xl max-h-[88vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 mb-3">
              <h3 className="text-white font-extrabold">{TYPE_LABELS[selected.type] || selected.type}</h3>
              <StatusBadge status={selected.status} />
            </div>
            <div className="space-y-1.5 text-sm mb-4">
              <p className="text-zinc-400">Appellant: <span className="text-zinc-100 font-bold">&lt;@{selected.discordId}&gt;</span> <span className="font-mono text-zinc-500">@{selected.discordUsername} · {selected.discordId}</span></p>
              {selected.robloxUsername && <p className="text-zinc-400">Roblox: <span className="text-zinc-100 font-bold">{selected.robloxUsername}</span></p>}
              {selected.caseNumber && <p className="text-zinc-400">Case: <span className="font-mono text-zinc-100">#{selected.caseNumber}</span></p>}
              <p className="text-zinc-500 text-xs">Submitted {selected.createdAt ? new Date(selected.createdAt).toLocaleString() : ""}</p>
            </div>
            <p className="text-zinc-500 text-xs mb-3">Discord account created: <span className="text-zinc-200 font-bold">{selected.discordAccountCreatedAt ? new Date(selected.discordAccountCreatedAt).toLocaleDateString() : "—"}</span></p>
            <button onClick={() => { const id = selected.discordId; setSelected(null); setLookupInput(id); doLookup(id); }} className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-300 hover:text-rose-200 mb-4 transition-colors"><History className="w-3.5 h-3.5" /> View mod history for this user</button>
            {selected.latestModCase ? (
              <div className="bg-amber-500/[0.06] border border-amber-500/20 rounded-xl p-4 mb-4">
                <p className="text-amber-300 text-[10px] font-bold uppercase tracking-widest mb-1">Mod case on record</p>
                <p className="text-zinc-200 text-sm">Case <span className="font-mono font-bold">{selected.latestModCase.caseId}</span> ({selected.latestModCase.action}){selected.latestModCase.moderatorId ? <> by <span className="font-mono">&lt;@{selected.latestModCase.moderatorId}&gt;</span></> : ""}{selected.latestModCase.timestamp ? <> · {new Date(selected.latestModCase.timestamp).toLocaleString()}</> : ""}</p>
                <p className="text-zinc-300 text-sm mt-1 whitespace-pre-wrap break-words">“{selected.latestModCase.reason}”</p>
              </div>
            ) : (
              <p className="text-zinc-500 text-xs mb-4 italic">No matching mod case found for this user in the bot records.</p>
            )}
            {selected.blacklistSnapshot && (
              <p className="text-zinc-400 text-xs mb-4">Ticket blacklist: {selected.blacklistSnapshot.reason || "no reason recorded"}{selected.blacklistSnapshot.blacklistedBy ? <> by <span className="font-mono">&lt;@{selected.blacklistSnapshot.blacklistedBy}&gt;</span></> : ""}</p>
            )}
            {selected.whyBanned ? (
              <div className="space-y-3 mb-4">
                <div>
                  <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest mb-1.5">Why were you banned?</p>
                  <div className="bg-black/40 border border-white/5 rounded-xl p-4"><p className="text-zinc-200 text-sm whitespace-pre-wrap break-words">{selected.whyBanned}</p></div>
                </div>
                <div>
                  <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest mb-1.5">When were you banned?</p>
                  <p className="text-zinc-200 text-sm">{selected.bannedWhen || "Not specified"}</p>
                </div>
                <div>
                  <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest mb-1.5">What would you do if somebody else does it?</p>
                  <div className="bg-black/40 border border-white/5 rounded-xl p-4"><p className="text-zinc-200 text-sm whitespace-pre-wrap break-words">{selected.whatWouldYouDo}</p></div>
                </div>
                {selected.statement && (
                  <div>
                    <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest mb-1.5">Anything else</p>
                    <div className="bg-black/40 border border-white/5 rounded-xl p-4"><p className="text-zinc-200 text-sm whitespace-pre-wrap break-words">{selected.statement}</p></div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest mb-1.5">Statement</p>
                <div className="bg-black/40 border border-white/5 rounded-xl p-4 mb-4">
                  <p className="text-zinc-200 text-sm whitespace-pre-wrap break-words">{selected.statement}</p>
                </div>
              </>
            )}
            {selected.status !== "pending" ? (
              <p className="text-zinc-500 text-xs">
                Reviewed by <span className="font-mono text-zinc-300">&lt;@{selected.reviewedBy}&gt;</span>{selected.reviewedAt ? ` · ${new Date(selected.reviewedAt).toLocaleString()}` : ""}
                {selected.reviewNote ? <><br />Note: <span className="text-zinc-300">{selected.reviewNote}</span></> : null}
              </p>
            ) : (canReview || (selected.type === "erlc_ban" && canReviewErlc)) ? (
              <div className="space-y-3">
                {reviewError && <p className="text-rose-300 text-xs bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">{reviewError}</p>}
                <textarea value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} rows={3} maxLength={1000} placeholder="Review note (optional — included in the DM to the appellant)" className={`${INPUT} resize-y`} />
                <div className="flex gap-2">
                  <button onClick={() => review("approved")} disabled={reviewing} className={`${BTN} bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2.5 rounded-xl text-sm flex-1`}><CheckCircle2 className="w-4 h-4" /> {reviewing ? "Working…" : "Approve"}</button>
                  <button onClick={() => review("denied")} disabled={reviewing} className={`${BTN} bg-rose-600 hover:bg-rose-500 text-white px-4 py-2.5 rounded-xl text-sm flex-1`}><XCircle className="w-4 h-4" /> Deny</button>
                </div>
                {selected.type === "ban" && <p className="text-zinc-600 text-[11px]">Approving unbans this user from the Discord server and removes the ban record.</p>}
                {selected.type === "erlc_ban" && <p className="text-zinc-600 text-[11px]">Approving lifts the in-game ER:LC ban automatically and removes the ban record.</p>}
                {selected.type === "ticket_blacklist" && <p className="text-zinc-600 text-[11px]">Approving removes them from the ticket blacklist.</p>}
              </div>
            ) : (
              <p className="text-amber-300/90 text-xs bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">View-only: only Ownership and the appeal reviewer roles can approve or deny this appeal{selected.type === "erlc_ban" ? " (ER:LC ban appeals can also be decided by High Rank+)" : ""}.</p>
            )}
            <button onClick={() => setSelected(null)} className="w-full mt-4 bg-white/5 hover:bg-white/10 text-zinc-200 py-2.5 rounded-xl text-sm font-bold">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Scale2() {
  return <span className="text-rose-400 font-black text-lg leading-none">§</span>;
}
