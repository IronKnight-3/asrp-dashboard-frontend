"use client";
import { useEffect, useState } from "react";
import {
  Search, FolderSearch, ShieldAlert, Ticket, Scale, Gavel, UserX, History,
  Users, Info, Flag, ArrowUpRight, CalendarDays, GraduationCap, Clock, Lock, Archive,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify } from "@/lib/dialog";

// Investigations - staff investigation files. Replaces the old User Dossier.
// API: /api/investigations/search, /mine, /:userId/file, POST /, PATCH /:id,
// PATCH /:id/close, PATCH /:id/archive (routes/investigations.js).
const STAFF_ROLES = ["management", "ownership", "administration", "internal_affairs", "moderation"];
const ARCHIVE_ROLES = ["ownership", "management"];
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const CARD = "bg-[#09090b] border border-zinc-800 rounded-xl p-4";
const BTN = "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-[0.95] disabled:opacity-50 cursor-pointer";
const BTN_RED = `${BTN} bg-rose-600/15 hover:bg-rose-600 text-rose-200 hover:text-white border border-rose-600/30`;
const BTN_GHOST = `${BTN} bg-white/5 hover:bg-white/10 text-zinc-200 border border-white/10`;

const fmtDate = (d) => (d ? new Date(d).toLocaleString() : "-");
const fmtDay = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "-");
const fmtMins = (ms) => (ms ? `${Math.round(ms / 60000)}m` : "-");

const PROGRESS = {
  investigating: { label: "Investigating", cls: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
  "choosing-result": { label: "Choosing result", cls: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  "on-break": { label: "Taking a break", cls: "bg-sky-500/15 text-sky-300 border-sky-500/30" },
  resolved: { label: "Resolved", cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
};
function ProgressBadge({ progress }) {
  const p = PROGRESS[progress] || { label: progress || "Investigating", cls: "bg-zinc-800 text-zinc-300 border-zinc-700" };
  return <span className={`inline-flex items-center text-xs font-bold px-2.5 py-1 rounded-lg border ${p.cls}`}>{p.label}</span>;
}

const STEPS = ["investigating", "choosing-result", "on-break", "resolved"];
// Progress bar - the investigated member sees this too.
function ProgressBar({ progress }) {
  const idx = Math.max(0, STEPS.indexOf(progress));
  const done = progress === "resolved";
  return (
    <div className="w-full">
      <div className="flex items-center gap-1">
        {STEPS.map((s, i) => (
          <div key={s} className={`h-1.5 flex-1 rounded-full ${done || i < idx ? "bg-rose-500" : i === idx ? "bg-rose-400 animate-pulse" : "bg-zinc-800"}`} />
        ))}
      </div>
      <div className="flex justify-between mt-1.5 text-[10px] uppercase tracking-wider font-bold text-zinc-500">
        {STEPS.map((s, i) => <span key={s} className={i === idx ? "text-rose-300" : ""}>{PROGRESS[s].label}</span>)}
      </div>
    </div>
  );
}

function Row({ title, sub, right }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2 border-b border-zinc-800/60 last:border-0">
      <div className="min-w-0">
        <p className="text-zinc-200 text-sm font-semibold truncate">{title}</p>
        {sub && <p className="text-zinc-500 text-xs truncate">{sub}</p>}
      </div>
      {right && <span className="shrink-0 text-xs text-zinc-400">{right}</span>}
    </div>
  );
}
function Section({ icon: Icon, title, count, children, empty }) {
  return (
    <div className={CARD}>
      <h3 className="text-white font-bold text-sm flex items-center gap-2 mb-2">
        <Icon className="w-4 h-4 text-rose-400" /> {title}
        {typeof count === "number" && <span className="text-xs bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded-full font-bold">{count}</span>}
      </h3>
      {(!children || count === 0) ? <p className="text-zinc-500 text-sm italic">{empty || "None on record."}</p> : children}
    </div>
  );
}

// Modal - Choose investigation results (lives in the file).
function ResultModal({ open, onClose, onPick }) {
  const [chosen, setChosen] = useState("none");
  const [notes, setNotes] = useState("");
  if (!open) return null;
  const options = [
    ["none", "Do nothing - close with no action"],
    ["warning", "Issue a warning"],
    ["timeout", "Timeout"],
    ["kick", "Kick from server"],
    ["ban", "Ban from server"],
    ["unban", "Unban"],
    ["demotion", "Demotion"],
  ];
  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#09090b] border border-zinc-800 rounded-xl w-full max-w-lg p-6">
        <h3 className="text-white font-bold text-lg mb-1 flex items-center gap-2"><Scale className="w-5 h-5 text-rose-400" /> Choose investigation results</h3>
        <p className="text-zinc-400 text-sm mb-4">This closes the file and records the outcome.</p>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {options.map(([v, label]) => (
            <label key={v} className={`flex items-center gap-3 rounded-lg border px-3 py-2 cursor-pointer text-sm ${chosen === v ? "border-rose-500/50 bg-rose-500/10 text-white" : "border-zinc-800 text-zinc-300 hover:bg-white/5"}`}>
              <input type="radio" name="result" value={v} checked={chosen === v} onChange={() => setChosen(v)} className="accent-rose-500" />
              {label}
            </label>
          ))}
        </div>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Result notes (optional)..." className={`${INPUT} mt-3`} />
        <div className="flex gap-2 mt-4">
          <button onClick={() => onPick(chosen, notes)} className={BTN_RED}>Submit result</button>
          <button onClick={onClose} className={BTN_GHOST}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

export default function InvestigationsPage() {
  const [role, setRole] = useState(null);
  const [roleChecked, setRoleChecked] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState(null);
  const [recent, setRecent] = useState([]);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState("");
  const [evName, setEvName] = useState("");
  const [evUrl, setEvUrl] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const isStaff = STAFF_ROLES.includes(role);
  const canArchive = ARCHIVE_ROLES.includes(role);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setRole(d.role || null)).catch(() => {}).finally(() => setRoleChecked(true));
  }, []);

  const loadRecent = async () => {
    try {
      const r = await apiFetch("/api/investigations/recent");
      const d = await r.json();
      setRecent(Array.isArray(d.investigations) ? d.investigations : []);
    } catch { setRecent([]); }
  };
  useEffect(() => {
    if (!roleChecked) return;
    if (STAFF_ROLES.includes(role)) loadRecent();
    else apiFetch("/api/investigations/mine").then((r) => r.json())
      .then((d) => setRecent(Array.isArray(d.investigations) ? d.investigations : [])).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, roleChecked]);

  const search = async () => {
    if (!q.trim()) return;
    setLoading(true); setFile(null);
    try {
      const r = await apiFetch(`/api/investigations/search?q=${encodeURIComponent(q.trim())}`);
      const d = await r.json();
      setResults(Array.isArray(d.results) ? d.results : []);
      if (d.results?.length === 1) loadFile(d.results[0].id);
    } catch (e) { notify(e.message, "error"); setResults([]); }
    finally { setLoading(false); }
  };

  const loadFile = async (id) => {
    setLoading(true);
    try {
      const r = await apiFetch(`/api/investigations/${id}/file`);
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      setFile(d);
      setResults(null);
    } catch (e) { notify(e.message, "error"); setFile(null); }
    finally { setLoading(false); }
  };

  const refresh = () => file?.user?.id && loadFile(file.user.id);

  const openFile = async (invId) => {
    try {
      const r = await apiFetch(`/api/investigations/${invId}`, { method: "PATCH", body: JSON.stringify({ progress: "investigating" }) });
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      await refresh();
      return d.investigation;
    } catch (e) { notify(e.message, "error"); return null; }
  };

  const addNote = async (invId) => {
    if (!note.trim()) return;
    try {
      const r = await apiFetch(`/api/investigations/${invId}`, { method: "PATCH", body: JSON.stringify({ note }) });
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      setNote(""); await refresh(); notify("Note added.", "success");
    } catch (e) { notify(e.message, "error"); }
  };

  const addEvidence = async (invId) => {
    if (!evUrl.trim()) return;
    try {
      const r = await apiFetch(`/api/investigations/${invId}`, { method: "PATCH", body: JSON.stringify({ evidence: { name: evName || "Evidence", url: evUrl } }) });
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      setEvName(""); setEvUrl(""); await refresh(); notify("Evidence added.", "success");
    } catch (e) { notify(e.message, "error"); }
  };

  const setProgress = async (invId, progress) => {
    try {
      const r = await apiFetch(`/api/investigations/${invId}`, { method: "PATCH", body: JSON.stringify({ progress }) });
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      await refresh();
    } catch (e) { notify(e.message, "error"); }
  };

  const submitResult = async (result, notes) => {
    const inv = (file?.investigations || []).find((i) => i.status === "open");
    if (!inv) { notify("Open a file first.", "error"); return; }
    try {
      const r = await apiFetch(`/api/investigations/${inv._id}/close`, { method: "PATCH", body: JSON.stringify({ result, resultNotes: notes }) });
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      setModalOpen(false); await refresh(); notify("Investigation closed.", "success");
    } catch (e) { notify(e.message, "error"); }
  };

  const toggleArchive = async (invId) => {
    try {
      const r = await apiFetch(`/api/investigations/${invId}/archive`, { method: "PATCH" });
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      await refresh(); notify(d.visibleTo === "ownership" ? "Archived." : "Visible again.", "success");
    } catch (e) { notify(e.message, "error"); }
  };

  // Deep link: /investigations?id=<discordId>
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    if (id && /^\d{17,20}$/.test(id)) loadFile(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (roleChecked && !isStaff) {
    return (
      <div className="max-w-2xl mx-auto space-y-3">
        <h2 className="text-white font-bold text-xl flex items-center gap-2"><FolderSearch className="w-5 h-5 text-rose-400" /> Your investigations</h2>
        <p className="text-zinc-500 text-sm">Files opened for you. You can follow progress here - results appear once a file is closed.</p>
        {recent.length === 0 && <p className="text-zinc-500 text-sm italic">You have no investigations on record.</p>}
        {recent.map((inv) => (
          <div key={inv._id} className={CARD}>
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <span className="text-white font-bold text-sm">{inv.title || "Investigation"}</span>
              <ProgressBadge progress={inv.progress} />
              <span className="text-xs text-zinc-500 ml-auto">{fmtDay(inv.startedAt)}</span>
            </div>
            <ProgressBar progress={inv.progress} />
            {inv.status === "closed" && (
              <p className="text-sm text-zinc-300 mt-2">Result: <code className="text-rose-300">{inv.result || "none"}</code></p>
            )}
          </div>
        ))}
      </div>
    );
  }

  const openInv = (file?.investigations || []).find((i) => i.status === "open") || null;

  return (
    <div className="space-y-4 max-w-5xl">
      <div>
        <h2 className="text-white font-bold text-xl flex items-center gap-2"><FolderSearch className="w-5 h-5 text-rose-400" /> Investigations</h2>
        <p className="text-zinc-500 text-sm mt-0.5">Investigation files open automatically when a member is issued an <span className="text-zinc-300 font-semibold">Investigation</span> infraction. Search a member to read their file, history and past results.</p>
      </div>

      {recent.length > 0 && !file && (
        <div className={CARD}>
          <div className="flex items-center justify-between mb-2">
            <p className="text-zinc-400 text-xs font-bold uppercase tracking-wider">Recent files</p>
            <button onClick={loadRecent} className="text-xs text-zinc-400 hover:text-white cursor-pointer">Refresh</button>
          </div>
          {recent.map((inv) => (
            <button key={inv._id} onClick={() => loadFile(inv.userId)} className="w-full text-left py-2 border-b border-zinc-800/60 last:border-0 hover:bg-zinc-900/60 rounded px-2 -mx-2 cursor-pointer flex items-center gap-2 flex-wrap">
              <span className="text-white text-sm font-semibold font-mono">{inv.userId}</span>
              {inv.caseNumber && <span className="text-zinc-500 text-xs">Case #{inv.caseNumber}</span>}
              <ProgressBadge progress={inv.progress} />
              <span className="text-xs text-zinc-500 ml-auto">{fmtDay(inv.startedAt)}</span>
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-2 max-w-xl">
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") search(); }} placeholder="Search Discord username or paste a Discord ID..." className={INPUT} />
        <button onClick={search} disabled={loading} className="shrink-0 inline-flex items-center gap-1.5 font-bold bg-rose-600 hover:bg-rose-500 text-white px-4 rounded-xl text-sm transition-all active:scale-95 disabled:opacity-50 cursor-pointer">
          <Search className="w-4 h-4" /> {loading ? "..." : "Search"}
        </button>
      </div>

      {results && results.length > 0 && !file && (
        <div className={CARD}>
          <p className="text-zinc-400 text-xs font-bold uppercase tracking-wider mb-1">Pick a member</p>
          {results.map((r) => (
            <button key={r.id} onClick={() => loadFile(r.id)} className="w-full text-left py-2 border-b border-zinc-800/60 last:border-0 hover:bg-zinc-900/60 rounded px-2 -mx-2 cursor-pointer">
              <span className="text-white text-sm font-semibold">{r.username}</span>
              {r.globalName && <span className="text-zinc-400 text-sm"> ({r.globalName})</span>}
              {r.nick && <span className="text-zinc-500 text-xs"> · nick {r.nick}</span>}
              <span className="text-zinc-600 text-xs font-mono block">{r.id}</span>
            </button>
          ))}
        </div>
      )}
      {results && results.length === 0 && <p className="text-zinc-500 text-sm italic">No guild members match "{q}".</p>}

      {file && (
        <div className="space-y-4">
          <div className={`${CARD} flex flex-wrap items-center gap-4`}>
            <div>
              <p className="text-white text-lg font-bold">{file.user?.globalName || file.user?.username || file.user?.id}</p>
              <p className="text-zinc-400 text-sm font-mono">{file.user?.username} · {file.user?.id}</p>
              <p className="text-zinc-500 text-xs mt-0.5">Hired: <span className="text-zinc-300 font-semibold">{file.hireDate ? fmtDay(file.hireDate) : "unknown"}</span> · Role: <span className="text-zinc-300 font-semibold">{file.role || "member"}</span></p>
            </div>
            <div className="flex flex-wrap gap-1.5 ml-auto">
              <span className="text-xs font-bold bg-zinc-800 text-zinc-200 px-2.5 py-1 rounded-lg">{file.history?.staffInfractions?.length || 0} infractions</span>
              <span className="text-xs font-bold bg-rose-500/15 text-rose-300 px-2.5 py-1 rounded-lg">{file.history?.discordInfractions?.length || 0} DS infractions</span>
              <span className="text-xs font-bold bg-amber-500/15 text-amber-300 px-2.5 py-1 rounded-lg">{file.history?.modCases?.length || 0} mod cases</span>
              <span className="text-xs font-bold bg-emerald-500/15 text-emerald-300 px-2.5 py-1 rounded-lg">{file.history?.promotions?.length || 0} promotions</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Section icon={ShieldAlert} title="Staff infractions" count={file.history?.staffInfractions?.length || 0}>
              {(file.history?.staffInfractions || []).map((i) => <Row key={i._id} title={i.type} sub={[i.caseNumber && `Case ${i.caseNumber}`, i.reason].filter(Boolean).join(" · ")} right={fmtDate(i.at)} />)}
            </Section>
            <Section icon={Gavel} title="Discord Staff infractions" count={file.history?.discordInfractions?.length || 0}>
              {(file.history?.discordInfractions || []).map((i) => <Row key={i._id} title={i.type} sub={[i.caseNumber && `Case DC-${i.caseNumber}`, i.reason].filter(Boolean).join(" · ")} right={fmtDate(i.at)} />)}
            </Section>
            <Section icon={ArrowUpRight} title="Promotions" count={file.history?.promotions?.length || 0}>
              {(file.history?.promotions || []).map((p) => <Row key={p._id} title={`${p.from ? `${p.from} → ` : ""}${p.to || p.type}`} sub={p.reason} right={fmtDate(p.at)} />)}
            </Section>
            <Section icon={GraduationCap} title="Training history" count={file.history?.trainings?.length || 0}>
              {(file.history?.trainings || []).map((t) => <Row key={t._id} title={t.type} sub={t.result} right={fmtDate(t.at)} />)}
            </Section>
            <Section icon={Scale} title="Moderation cases" count={file.history?.modCases?.length || 0}>
              {(file.history?.modCases || []).map((c) => <Row key={c._id} title={`${c.action}${c.caseId ? ` · ${c.caseId}` : ""}`} sub={c.reason} right={fmtDate(c.at)} />)}
            </Section>
            <Section icon={Clock} title="Shift history" count={file.history?.shifts?.length || 0}>
              {(file.history?.shifts || []).map((s) => <Row key={s._id} title={fmtMins(s.durationMs)} sub={`Started ${fmtDate(s.startedAt)}`} right={s.status} />)}
            </Section>
          </div>

          {/* Investigation files */}
          <div className="space-y-3">
            <h3 className="text-white font-bold text-sm flex items-center gap-2"><History className="w-4 h-4 text-rose-400" /> Investigation records ({file.investigations?.length || 0})</h3>
            {(file.investigations || []).length === 0 && <p className="text-zinc-500 text-sm italic">No investigations on record for this member.</p>}
            {(file.investigations || []).map((inv) => {
              const isOpen = inv.status === "open";
              return (
                <div key={inv._id} className={`${CARD} space-y-3 ${!isOpen ? "opacity-90" : ""}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-white font-bold text-sm">{inv.title || `${inv.type} investigation`}</span>
                    <ProgressBadge progress={inv.progress} />
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${isOpen ? "bg-emerald-500/15 text-emerald-300" : "bg-zinc-800 text-zinc-300"}`}>{inv.status}</span>
                    {inv.visibleTo === "ownership" && <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-300 flex items-center gap-1"><Archive className="w-3 h-3" /> archived</span>}
                    <span className="ml-auto text-xs text-zinc-500">{fmtDate(inv.startedAt)}{inv.closedAt ? ` → ${fmtDate(inv.closedAt)}` : ""}</span>
                  </div>
                  {inv.reason && <p className="text-zinc-400 text-sm">{inv.reason}</p>}
                  <ProgressBar progress={inv.progress} />

                  {/* Notes + evidence */}
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <p className="text-zinc-400 text-xs font-bold uppercase tracking-wider mb-1 flex items-center gap-1"><Info className="w-3 h-3" /> Notes ({(inv.notes || []).length})</p>
                      {(inv.notes || []).map((n, ix) => <div key={ix} className="text-xs text-zinc-300 border-l-2 border-rose-500/40 pl-2 py-0.5 mb-1">{n.text}<span className="text-zinc-600 block">{fmtDate(n.createdAt)}</span></div>)}
                      {isStaff && isOpen && (
                        <div className="flex gap-1 mt-1">
                          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note..." className="flex-1 bg-black/40 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white" />
                          <button onClick={() => addNote(inv._id)} className={BTN_GHOST}>Add</button>
                        </div>
                      )}
                    </div>
                    <div>
                      <p className="text-zinc-400 text-xs font-bold uppercase tracking-wider mb-1 flex items-center gap-1"><Flag className="w-3 h-3" /> Evidence ({(inv.evidence || []).length})</p>
                      {(inv.evidence || []).map((ev, ix) => <div key={ix} className="text-xs mb-1"><a href={ev.url} target="_blank" rel="noreferrer" className="text-rose-300 font-semibold hover:underline">{ev.name}</a><span className="text-zinc-600 block">{fmtDate(ev.addedAt)}</span></div>)}
                      {isStaff && isOpen && (
                        <div className="space-y-1 mt-1">
                          <input value={evName} onChange={(e) => setEvName(e.target.value)} placeholder="Evidence name" className="w-full bg-black/40 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white" />
                          <div className="flex gap-1">
                            <input value={evUrl} onChange={(e) => setEvUrl(e.target.value)} placeholder="Image / file URL" className="flex-1 bg-black/40 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white" />
                            <button onClick={() => addEvidence(inv._id)} className={BTN_GHOST}>Add</button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Staff controls */}
                  {isStaff && isOpen && (
                    <div className="flex flex-wrap gap-2 border-t border-zinc-800/60 pt-3">
                      <select value={inv.progress} onChange={(e) => setProgress(inv._id, e.target.value)} className="bg-black/40 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white">
                        <option value="investigating">Investigating</option>
                        <option value="on-break">Taking a break</option>
                        <option value="choosing-result">Choosing result</option>
                      </select>
                      <button onClick={() => { setProgress(inv._id, "choosing-result"); setModalOpen(true); }} className={BTN_RED}><Scale className="w-3.5 h-3.5" /> Choose results</button>
                    </div>
                  )}
                  {canArchive && !isOpen && (
                    <div className="border-t border-zinc-800/60 pt-3">
                      <button onClick={() => toggleArchive(inv._id)} className={BTN_GHOST}><Archive className="w-3.5 h-3.5" /> {inv.visibleTo === "ownership" ? "Make visible to high ranks" : "Archive"}</button>
                    </div>
                  )}
                  {!isOpen && (
                    <div className="bg-zinc-800/30 rounded-lg p-2.5 text-sm">
                      <p className="text-white font-semibold">Result: <code className="text-rose-300">{inv.result || "none"}</code>
                        {inv.closedAt && <span className="text-zinc-500 text-xs font-normal"> · closed {fmtDate(inv.closedAt)}</span>}
                      </p>
                      {inv.resultNotes && <p className="text-zinc-400 text-xs mt-1">{inv.resultNotes}</p>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <ResultModal open={modalOpen} onClose={() => setModalOpen(false)} onPick={submitResult} />
    </div>
  );
}
