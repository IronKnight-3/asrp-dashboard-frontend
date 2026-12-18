"use client";
import { useEffect, useState } from "react";
import {
  FolderSearch, Scale, Info, Flag, Archive, RefreshCw, Lock,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify } from "@/lib/dialog";

// Investigations - every open and past investigation with its result.
// Files are only ever created by an "Investigation" staff infraction, so
// there is no search or manual creation here. API: routes/investigations.js
// (GET /recent, GET /mine, PATCH /:id, PATCH /:id/close, PATCH /:id/archive).
const STAFF_ROLES = ["management", "ownership", "administration", "internal_affairs", "moderation"];
const ARCHIVE_ROLES = ["ownership", "management"];
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const CARD = "bg-[#09090b] border border-zinc-800 rounded-xl p-4";
const BTN = "inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-[0.95] disabled:opacity-50 cursor-pointer";
const BTN_RED = `${BTN} bg-rose-600/15 hover:bg-rose-600 text-rose-200 hover:text-white border border-rose-600/30`;
const BTN_GHOST = `${BTN} bg-white/5 hover:bg-white/10 text-zinc-200 border border-white/10`;
function NoteInput({ invId, onAdd }) {
  const [value, setValue] = useState("");
  return (
    <div className="flex gap-1 mt-1">
      <input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Add a note..." className="flex-1 bg-black/40 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white" />
      <button onClick={() => { if (value.trim()) { onAdd(invId, value.trim()); setValue(""); } }} className={BTN_GHOST}>Add</button>
    </div>
  );
}

function EvidenceInputs({ invId, uploading, onAdd, onUpload }) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  return (
    <div className="space-y-1 mt-1">
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Evidence name" className="w-full bg-black/40 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white" />
      <div className="flex gap-1">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Image / file URL" className="flex-1 bg-black/40 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white" />
        <button onClick={() => { if (url.trim()) { onAdd(invId, name || "Evidence", url.trim()); setName(""); setUrl(""); } }} className={BTN_GHOST}>Add</button>
      </div>
      <label className={`${BTN_GHOST} w-full justify-center cursor-pointer ${uploading ? "opacity-50" : ""}`}>
        {uploading ? "Uploading..." : "Upload file"}
        <input type="file" accept="image/*,video/*" multiple hidden disabled={uploading} onChange={(e) => { onUpload(invId, e.target.files); e.target.value = ""; }} />
      </label>
    </div>
  );
}

const fmtDate = (d) => (d ? new Date(d).toLocaleString() : "-");
const fmtDay = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "-");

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

const RESULT_OPTIONS = [
  ["none", "Close with no action"],
  ["warning", "Warning"],
  ["suspension", "Suspension"],
  ["demotion", "Demotion"],
  ["termination", "Termination"],
];

// Choose investigation results - required notes unless "none".
function ResultModal({ open, onClose, onPick, busy, ranks }) {
  const [chosen, setChosen] = useState("none");
  const [notes, setNotes] = useState("");
  const [days, setDays] = useState(3);
  const [newRankId, setNewRankId] = useState("");
  const [blacklisted, setBlacklisted] = useState(false);
  useEffect(() => {
    if (open) { setChosen("none"); setNotes(""); setDays(3); setNewRankId(""); setBlacklisted(false); }
  }, [open]);
  if (!open) return null;
  const needsNotes = chosen !== "none";
  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#09090b] border border-zinc-800 rounded-xl w-full max-w-lg p-6">
        <h3 className="text-white font-bold text-lg mb-1 flex items-center gap-2"><Scale className="w-5 h-5 text-rose-400" /> Choose investigation results</h3>
        <p className="text-zinc-400 text-sm mb-4">The chosen result is applied to the member and the file is closed.</p>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {RESULT_OPTIONS.map(([v, label]) => (
            <label key={v} className={`flex items-center gap-3 rounded-lg border px-3 py-2 cursor-pointer text-sm ${chosen === v ? "border-rose-500/50 bg-rose-500/10 text-white" : "border-zinc-800 text-zinc-300 hover:bg-white/5"}`}>
              <input type="radio" name="result" value={v} checked={chosen === v} onChange={() => setChosen(v)} className="accent-rose-500" />
              {label}
            </label>
          ))}
        </div>
        {chosen === "suspension" && (
          <div className="mt-3">
            <label className="text-zinc-400 text-xs font-bold uppercase tracking-wider">Suspension duration (days)</label>
            <input type="number" min={1} max={30} value={days} onChange={(e) => setDays(Math.min(30, Math.max(1, parseInt(e.target.value, 10) || 1)))} className={`${INPUT} mt-1`} />
          </div>
        )}
        {chosen === "demotion" && (
          <div className="mt-3">
            <label className="text-zinc-400 text-xs font-bold uppercase tracking-wider">New rank</label>
            <select value={newRankId} onChange={(e) => setNewRankId(e.target.value)} className={`${INPUT} mt-1`}>
              <option value="">Select a rank…</option>
              {(ranks || []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
        )}
        {chosen === "termination" && (
          <div className="mt-3 flex items-center gap-3">
            <label className="text-zinc-400 text-xs font-bold uppercase tracking-wider">Blacklist?</label>
            <label className="flex items-center gap-2 text-sm text-zinc-300"><input type="radio" name="bl" checked={blacklisted === true} onChange={() => setBlacklisted(true)} className="accent-rose-500" /> Yes</label>
            <label className="flex items-center gap-2 text-sm text-zinc-300"><input type="radio" name="bl" checked={blacklisted === false} onChange={() => setBlacklisted(false)} className="accent-rose-500" /> No</label>
          </div>
        )}
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder={needsNotes ? "Result notes (required)..." : "Result notes (optional)..."} className={`${INPUT} mt-3`} />
        <div className="flex gap-2 mt-4">
          <button disabled={busy || (needsNotes && !notes.trim()) || (chosen === "demotion" && !newRankId) || (chosen === "termination" && blacklisted === null)} onClick={() => onPick(chosen, notes, { days, newRankId, blacklisted })} className={BTN_RED}>Submit result</button>
          <button onClick={onClose} className={BTN_GHOST}>Cancel</button>
        </div>
      </div>
    </div>
  );
}

export default function InvestigationsPage() {
  const [role, setRole] = useState(null);
  const [roleChecked, setRoleChecked] = useState(false);
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [modalFor, setModalFor] = useState(null);
  const [busy, setBusy] = useState(false);
  const [ranks, setRanks] = useState([]);

  const isStaff = STAFF_ROLES.includes(role);
  const canArchive = ARCHIVE_ROLES.includes(role);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setRole(d.role || null)).catch(() => {}).finally(() => setRoleChecked(true));
  }, []);

  const load = async () => {
    setLoading(true);
    try {
      const r = await apiFetch(isStaff ? "/api/investigations/recent" : "/api/investigations/mine");
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      setList(Array.isArray(d.investigations) ? d.investigations : []);
    } catch (e) { notify(e.message, "error"); setList([]); }
    finally { setLoading(false); }
  };
  useEffect(() => { if (roleChecked) load(); /* eslint-disable-next-line */ }, [roleChecked, role]);
  useEffect(() => {
    if (!modalFor) return;
    apiFetch("/api/management/infraction-ranks").then((r) => r.json()).then((d) => { if (Array.isArray(d)) setRanks(d); }).catch(() => {});
  }, [modalFor]);

  const patchFile = async (id, body) => {
    setBusy(true);
    try {
      const r = await apiFetch(`/api/investigations/${id}`, { method: "PATCH", body: JSON.stringify(body) });
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      await load();
      notify("Saved.", "success");
    } catch (e) { notify(e.message, "error"); }
    finally { setBusy(false); }
  };

  const addNote = (id, text) => { if (text) patchFile(id, { note: text }); };

  const addEvidence = (id, name, url) => {
    if (!url.trim()) return;
    patchFile(id, { evidence: { name: name || "Evidence", url } });
  };

  // Upload a screenshot/clip as proof - same endpoint as the infraction forms,
  // so the file lands on Discord's CDN and the URL is what the log renders.
  const uploadEvidence = async (id, fileList) => {
    const files = [...(fileList || [])].filter(Boolean).slice(0, 5);
    if (!files.length) return;
    setUploading(true);
    try {
      for (const file of files) {
        if (!/^(image|video)\//.test(file.type || "")) { notify(`"${file.name}" is not an image or video.`, "error"); continue; }
        if (file.size > 25 * 1024 * 1024) { notify(`"${file.name}" is over the 25MB limit.`, "error"); continue; }
        const dataBase64 = await new Promise((resolve, reject) => { const rd = new FileReader(); rd.onload = () => resolve(String(rd.result || "").split(",")[1] || ""); rd.onerror = reject; rd.readAsDataURL(file); });
        const r = await apiFetch("/api/evidence/upload", { method: "POST", body: JSON.stringify({ name: file.name, mime: file.type, dataBase64 }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.url) { notify(d.error || `Upload failed for ${file.name}`, "error"); continue; }
        await patchFile(id, { evidence: { name: d.filename || file.name, url: d.url } });
      }
    } catch (e) { notify(e.message, "error"); }
    finally { setUploading(false); }
  };

  const submitResult = async (result, notes, opts = {}) => {
    const inv = list.find((i) => i._id === modalFor);
    if (!inv) return;
    setBusy(true);
    try {
      let infractionId = null;
      // Apply the result: "none" only closes the file.
      if (result !== "none") {
        const body = {
          staffId: inv.userId,
          type: result,
          reason: `Investigation result (Case #${inv.caseNumber || "?"}): ${notes}`,
          evidenceUrls: (inv.evidence || []).map((e) => e.url).filter(Boolean).slice(0, 5),
        };
        if (result === "suspension") body.durationDays = opts.days || 3;
        if (result === "demotion") body.newRankId = opts.newRankId;
        if (result === "termination") body.blacklisted = !!opts.blacklisted;
        const r = await apiFetch("/api/management/infractions", {
          method: "POST",
          body: JSON.stringify(body),
        });
        const d = await r.json();
        if (d.error) throw new Error(d.error);
        infractionId = d.infraction?._id ? String(d.infraction._id) : null;
      }
      const c = await apiFetch(`/api/investigations/${modalFor}/close`, { method: "PATCH", body: JSON.stringify({ result, resultNotes: notes, infractionId }) });
      const cd = await c.json();
      if (cd.error) throw new Error(cd.error);
      setModalFor(null);
      await load();
      notify(result === "none" ? "Investigation closed." : "Result applied and investigation closed.", "success");
    } catch (e) { notify(e.message, "error"); }
    finally { setBusy(false); }
  };

  const toggleArchive = async (id) => {
    try {
      const r = await apiFetch(`/api/investigations/${id}/archive`, { method: "PATCH" });
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      await load();
      notify(d.visibleTo === "ownership" ? "Archived." : "Visible again.", "success");
    } catch (e) { notify(e.message, "error"); }
  };

  const open = list.filter((i) => i.status === "open");
  const closed = list.filter((i) => i.status !== "open");

  const Card = ({ inv }) => {
    const isOpen = inv.status === "open";
    return (
      <div className={`${CARD} space-y-3`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-white font-bold text-sm">{inv.title || `Investigation${inv.caseNumber ? ` - Case #${inv.caseNumber}` : ""}`}</span>
          <ProgressBadge progress={inv.progress} />
          <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${isOpen ? "bg-emerald-500/15 text-emerald-300" : "bg-zinc-800 text-zinc-300"}`}>{inv.status}</span>
          {inv.visibleTo === "ownership" && <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-300 flex items-center gap-1"><Archive className="w-3 h-3" /> archived</span>}
          <span className="ml-auto text-xs text-zinc-500 font-mono">{inv.userId}</span>
        </div>
        <p className="text-zinc-500 text-xs">Started {fmtDate(inv.startedAt)}{inv.closedAt ? ` · closed ${fmtDate(inv.closedAt)}` : ""}</p>
        {inv.reason && <p className="text-zinc-300 text-sm">Reason: {inv.reason}</p>}
        <ProgressBar progress={inv.progress} />

        {/* Notes + evidence */}
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <p className="text-zinc-400 text-xs font-bold uppercase tracking-wider mb-1 flex items-center gap-1"><Info className="w-3 h-3" /> Notes ({(inv.notes || []).length})</p>
            {(inv.notes || []).map((n, ix) => (
              <div key={ix} className="text-xs text-zinc-300 border-l-2 border-rose-500/40 pl-2 py-0.5 mb-1">{n.text}<span className="text-zinc-600 block">{fmtDate(n.createdAt)}</span></div>
            ))}
            {isStaff && isOpen && (
              <div className="flex gap-1 mt-1">
<input key={inv._id + "." + note[inv._id]} value={note[inv._id] || ""} onChange={(e) => setNote((n) => ({ ...n, [inv._id]: e.target.value }))} placeholder="Add a note..." className="flex-1 bg-black/40 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white" />
                <button onClick={() => addNote(inv._id)} className={BTN_GHOST}>Add</button>
              </div>
            )}
          </div>
          <div>
            <p className="text-zinc-400 text-xs font-bold uppercase tracking-wider mb-1 flex items-center gap-1"><Flag className="w-3 h-3" /> Evidence ({(inv.evidence || []).length})</p>
            {(inv.evidence || []).map((ev, ix) => (
              <div key={ix} className="text-xs mb-1">
                <a href={ev.url} target="_blank" rel="noreferrer" className="text-rose-300 font-semibold hover:underline">{ev.name}</a>
                <span className="text-zinc-600 block">{fmtDate(ev.addedAt)}</span>
              </div>
            ))}
            {isStaff && isOpen && (
              <div className="space-y-1 mt-1">
                <input value={evName} onChange={(e) => setEvName(e.target.value)} placeholder="Evidence name" className="w-full bg-black/40 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white" />
                <div className="flex gap-1">
                  <input value={evUrl} onChange={(e) => setEvUrl(e.target.value)} placeholder="Image / file URL" className="flex-1 bg-black/40 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white" />
                  <button onClick={() => addEvidence(inv._id)} className={BTN_GHOST}>Add</button>
                </div>
                <label className={`${BTN_GHOST} w-full justify-center cursor-pointer ${uploading ? "opacity-50" : ""}`}>
                  {uploading ? "Uploading..." : "Upload file"}
                  <input type="file" accept="image/*,video/*" multiple hidden disabled={uploading} onChange={(e) => { uploadEvidence(inv._id, e.target.files); e.target.value = ""; }} />
                </label>
              </div>
            )}
          </div>
        </div>

        {/* Controls */}
        {isStaff && isOpen && (
          <div className="flex flex-wrap gap-2 border-t border-zinc-800/60 pt-3">
            <select value={inv.progress} onChange={(e) => patchFile(inv._id, { progress: e.target.value })} className="bg-black/40 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white">
              <option value="investigating">Investigating</option>
              <option value="on-break">Taking a break</option>
              <option value="choosing-result">Choosing result</option>
            </select>
            <button onClick={() => setModalFor(inv._id)} className={BTN_RED}><Scale className="w-3.5 h-3.5" /> Choose results</button>
          </div>
        )}
        {canArchive && !isOpen && (
          <div className="border-t border-zinc-800/60 pt-3">
            <button onClick={() => toggleArchive(inv._id)} className={BTN_GHOST}><Archive className="w-3.5 h-3.5" /> {inv.visibleTo === "ownership" ? "Make visible to staff" : "Archive"}</button>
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
  };

  return (
    <div className="space-y-4 w-full">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-white font-bold text-xl flex items-center gap-2"><FolderSearch className="w-5 h-5 text-rose-400" /> Investigations</h2>
          <p className="text-zinc-500 text-sm mt-0.5">
            {isStaff ? "Every open and past investigation, with notes, evidence and results." : "Investigations opened for you - follow the progress here."}
          </p>
        </div>
        <button onClick={load} disabled={loading} className={BTN_GHOST}><RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh</button>
      </div>

      {loading && <p className="text-zinc-500 text-sm">Loading...</p>}
      {!loading && list.length === 0 && <p className="text-zinc-500 text-sm italic">No investigations on record.</p>}

      {open.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-zinc-300 text-xs font-bold uppercase tracking-wider">Ongoing ({open.length})</h3>
          {open.map((inv) => <Card key={inv._id} inv={inv} />)}
        </div>
      )}
      {closed.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-zinc-300 text-xs font-bold uppercase tracking-wider">Past ({closed.length})</h3>
          {closed.map((inv) => <Card key={inv._id} inv={inv} />)}
        </div>
      )}

      <ResultModal open={!!modalFor} busy={busy} ranks={ranks} onClose={() => setModalFor(null)} onPick={submitResult} />
    </div>
  );
}
