"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { GraduationCap, Clock, Users, X, Check, Lock, RefreshCw, Plus, ChevronDown, BookOpen, Eye, ClipboardList, Megaphone } from "lucide-react";
import HandbookSection from "@/components/HandbookSection";
import TrainingQuiz from "@/components/TrainingQuiz";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction } from "@/lib/dialog";

import Select from "@/components/Select";
const BASE_BTN = "inline-flex items-center justify-center gap-2 font-bold rounded-xl transition-all duration-200 ease-out active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";
const BTN_PRIMARY = `${BASE_BTN} bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/30 hover:scale-[1.02]`;
const BTN_GHOST = `${BASE_BTN} bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800`;
const BTN_GREEN = `${BASE_BTN} bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-200 border border-emerald-500/40`;
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const SCORE_INPUT = "w-16 bg-black/50 border border-white/10 rounded-lg px-2 py-1.5 text-white text-xs text-center focus:outline-none focus:border-rose-500/50";
// Fallback mirrors of the API checklistItems (bot utils/training.js).
const DEFAULT_CHECKLIST_ITEMS = [
  { key: "ontime", label: "Arrived on time & stayed for the full training" },
  { key: "instructions", label: "Followed trainer instructions" },
  { key: "driving", label: "Driving met the required standard" },
  { key: "spag", label: "SPaG was acceptable" },
  { key: "modcall", label: "Modcall handling demonstrated" },
  { key: "professionalism", label: "Professionalism & conduct throughout" },
  { key: "rules", label: "Understands key rules (RDM/VDM/SEV, scenes)" },
];

const fmtDT = (d) => (d ? new Date(d).toLocaleString(undefined, { day: "2-digit", month: "short", hour: "numeric", minute: "2-digit" }) : "-");
const fmtD = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "-");
function toLocalInput(d) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
const STATUS_CHIP = {
  announced: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  completed: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  cancelled: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  expired: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
};

// Personal Settings trainer-notes template, fetched once per page load.
let _notesTemplateCache = null;
function loadNotesTemplate() {
  if (!_notesTemplateCache) _notesTemplateCache = apiFetch("/api/me/preferences").then((r) => r.json()).then((p) => p?.sessionNoteTemplate || "").catch(() => "");
  return _notesTemplateCache;
}

function AttendeeRow({ training, attendee, canManage, onSaved, checklistItems }) {
  const items = checklistItems?.length ? checklistItems : DEFAULT_CHECKLIST_ITEMS;
  const [checklist, setChecklist] = useState(() => { const c = attendee.checklist || {}; const out = {}; for (const it of items) out[it.key] = c[it.key] !== false; return out; });
  const [result, setResult] = useState(attendee.result || "");
  const [scores, setScores] = useState({
    driving: attendee.scores?.driving ?? "", spag: attendee.scores?.spag ?? "",
    modcallHandling: attendee.scores?.modcallHandling ?? "", professionalism: attendee.scores?.professionalism ?? "",
  });
  const [notes, setNotes] = useState(attendee.notes || "");
  const [notesTemplate, setNotesTemplate] = useState("");
  useEffect(() => { loadNotesTemplate().then(setNotesTemplate).catch(() => {}); }, []);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const r = await apiFetch(`/api/trainings/${training._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "attendee", traineeId: attendee.discordId, result: result || null,
          scores: { driving: scores.driving === "" ? null : Number(scores.driving), spag: scores.spag === "" ? null : Number(scores.spag), modcallHandling: scores.modcallHandling === "" ? null : Number(scores.modcallHandling), professionalism: scores.professionalism === "" ? null : Number(scores.professionalism) },
          checklist,
          notes,
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { notify(d.error || "Could not save the result.", "error"); return; }
      setDirty(false);
      notify("Result saved.");
      onSaved?.();
    } catch { notify("Could not save the result.", "error"); }
    finally { setBusy(false); }
  }

  const resultChip = attendee.result === "pass"
    ? <span className="text-emerald-300 font-bold text-xs">PASS</span>
    : attendee.result === "fail"
      ? <span className="text-rose-300 font-bold text-xs">FAIL</span>
      : <span className="text-zinc-500 text-xs italic">No result yet</span>;

  return (
    <div className="bg-black/40 border border-white/5 rounded-xl px-3.5 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-zinc-100 font-bold text-sm flex-1 min-w-[120px]">{attendee.name || attendee.discordId}</span>
        {attendee.quiz && <span className={`text-[10px] font-bold rounded-full border px-2 py-0.5 uppercase ${attendee.quiz.passed ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" : "bg-rose-500/15 text-rose-300 border-rose-500/30"}`} title={`Quiz ${attendee.quiz.score}/${attendee.quiz.total} · ${fmtDT(attendee.quiz.at)}`}>Quiz {attendee.quiz.score}/{attendee.quiz.total} {attendee.quiz.passed ? "Passed" : "Failed"}</span>}
        {!canManage && resultChip}
        <span className="text-zinc-600 text-[11px]">signed up {fmtDT(attendee.signedUpAt)}</span>
      </div>
      {canManage ? (
        <div className="mt-2.5">
          <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-wider mb-1.5">End-of-training checklist - untick anything not met</p>
          <div className="grid sm:grid-cols-2 gap-x-4 gap-y-1.5 mb-2.5">
            {items.map((it) => (
              <label key={it.key} className="flex items-start gap-2 text-xs text-zinc-300 cursor-pointer">
                <input type="checkbox" checked={!!checklist[it.key]} onChange={(e) => { setChecklist((c) => ({ ...c, [it.key]: e.target.checked })); setDirty(true); }} className="mt-0.5 accent-rose-500" />
                <span>{it.label}</span>
              </label>
            ))}
          </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-left">
            <span className="block text-zinc-500 text-[10px] font-bold uppercase tracking-wider mb-1">Result</span>
            <Select value={result} onChange={(v) => { setResult(v); setDirty(true); }} className={`${INPUT} !w-auto py-1.5 text-xs`}>
              <option value="">-</option><option value="pass">Pass</option><option value="fail">Fail</option>
            </Select>
          </label>
          {[["driving", "Driving"], ["spag", "SPaG"], ["modcallHandling", "Modcall"], ["professionalism", "Professionalism"]].map(([k, label]) => (
            <label key={k} className="text-left">
              <span className="block text-zinc-500 text-[10px] font-bold uppercase tracking-wider mb-1">{label}</span>
              <input type="number" min="0" max="100" placeholder="-" value={scores[k]} onChange={(e) => { setScores((s) => ({ ...s, [k]: e.target.value })); setDirty(true); }} className={SCORE_INPUT} />
            </label>
          ))}
          <input value={notes} onChange={(e) => { setNotes(e.target.value); setDirty(true); }} placeholder="Trainer notes..." className="flex-1 min-w-[160px] bg-black/50 border border-white/10 rounded-lg px-2.5 py-1.5 text-white text-xs focus:outline-none focus:border-rose-500/50" />
          {notesTemplate && <button type="button" title="Insert my notes template (Personal Settings)" onClick={() => { setNotes((n) => (n ? `${n} ${notesTemplate}` : notesTemplate)); setDirty(true); }} className={`${BTN_GHOST} px-2.5 py-1.5 text-xs`}>Template</button>}
          <button onClick={save} disabled={busy || !dirty} className={`${BTN_PRIMARY} px-3.5 py-1.5 text-xs`}><Check className="w-3.5 h-3.5" /> {busy ? "Saving..." : "Save result"}</button>
        </div>
        </div>
      ) : (
        <div className="mt-1.5 text-xs text-zinc-400 flex flex-wrap gap-x-3 gap-y-1">
          {attendee.result && <>
            <span>Driving: <b className="text-zinc-200">{attendee.scores?.driving ?? "-"}</b></span>
            <span>SPaG: <b className="text-zinc-200">{attendee.scores?.spag ?? "-"}</b></span>
            <span>Modcall handling: <b className="text-zinc-200">{attendee.scores?.modcallHandling ?? "-"}</b></span>
            <span>Professionalism: <b className="text-zinc-200">{attendee.scores?.professionalism ?? "-"}</b></span>
          </>}
          {attendee.checklist && <span className="basis-full flex flex-wrap gap-x-3 gap-y-0.5 mt-1">{items.map((it) => attendee.checklist[it.key] === false
            ? <span key={it.key} className="text-rose-300 font-semibold">✗ {it.label}</span>
            : <span key={it.key} className="text-emerald-300/80">✓ {it.label}</span>)}</span>}
          {attendee.notes && <span className="text-zinc-500 italic">"{attendee.notes}"</span>}
          {attendee.resultSubmittedAt && <span className="text-zinc-600">submitted {fmtDT(attendee.resultSubmittedAt)}</span>}
        </div>
      )}
    </div>
  );
}

// Trainer summary (moved out of the quiz tab): recent quiz attempts
// across all trainees. Only rendered for trainers/management.
// My training passport: own training history + recertification status.
function PassportCard() {
  const [p, setP] = useState(null);
  useEffect(() => {
    (async () => {
      try {
        const r = await apiFetch("/api/trainings/passport/me");
        const d = await r.json().catch(() => ({}));
        if (!d.error) setP(d);
      } catch { /* passport is best-effort */ }
    })();
  }, []);
  if (!p) return null;
  const rec = p.recert || {};
  const recCls = rec.status === "overdue" ? "border-rose-500/40 bg-rose-500/10 text-rose-200" : rec.status === "due-soon" ? "border-amber-500/40 bg-amber-500/10 text-amber-200" : rec.status === "current" ? "border-emerald-500/30 bg-emerald-500/5 text-emerald-200" : "border-white/10 bg-white/5 text-zinc-300";
  const recTxt = rec.status === "overdue" ? `Recertification OVERDUE - was due ${fmtDT(rec.dueAt)}. Join a training to renew.`
    : rec.status === "due-soon" ? `Recertification due ${fmtDT(rec.dueAt)} - join a training soon to renew.`
    : rec.status === "current" ? `Recertification current - next due ${fmtDT(rec.dueAt)} (${rec.days}-day cycle).`
    : "No passed training yet - join a training to start your passport.";
  const passedEntries = (p.entries || []).filter((e) => e.result === "pass").slice(0, 8);
  return (
    <div className="card p-5">
      <h3 className="text-white font-extrabold text-sm mb-1">My training passport</h3>
      <p className="text-zinc-500 text-xs mb-3">Your training history across the server. {p.passedCount || 0} passed · {p.attemptedCount || 0} attended · quiz: {p.quiz?.passed || 0}/{p.quiz?.attempts || 0} passed</p>
      <div className={`border rounded-xl px-3.5 py-2.5 text-xs font-semibold mb-3 ${recCls}`}>{recTxt}</div>
      {passedEntries.length === 0 ? (
        <p className="text-zinc-600 text-sm italic">No passed trainings yet.</p>
      ) : (
        <div className="space-y-1.5">
          {passedEntries.map((e, i) => (
            <div key={`${e.trainingId}-${i}`} className="flex flex-wrap items-center gap-2 text-xs bg-black/40 border border-white/5 rounded-lg px-3 py-2">
              <span className="text-emerald-300 font-bold">Passed</span>
              <span className="text-zinc-100 font-semibold">{e.trainerName}</span>
              <span className="text-zinc-500">{fmtDT(e.resultSubmittedAt || e.startAt)}</span>
              {e.checklist && <span className="text-zinc-400 ml-auto">Checklist: {Object.values(e.checklist).filter(Boolean).length}/{Object.keys(e.checklist).length} met</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TrainerQuizSummary() {
  const [attempts, setAttempts] = useState(null);
  const [openId, setOpenId] = useState(null);
  useEffect(() => {
    (async () => {
      try {
        const r = await apiFetch("/api/trainings/quiz/attempts");
        const d = await r.json().catch(() => ({}));
        if (!d.error) setAttempts(d.attempts || []);
      } catch { /* staff-only section stays hidden */ }
    })();
  }, []);
  if (!attempts) return null;
  return (
    <div className="card p-5">
      <h3 className="text-white font-extrabold text-sm mb-1">Quiz results - your trainees</h3>
      <p className="text-zinc-500 text-xs mb-3">Quiz attempts by trainees who attended YOUR trainings (management sees all). Click an attempt to see their answers. The quiz is only one part of a training - record each attendee&apos;s overall result on the training itself.</p>
      {attempts.length === 0 ? (
        <p className="text-zinc-600 text-sm italic">No quiz attempts from your trainees yet. Open the quiz on a training and attendees will appear here after they submit.</p>
      ) : (
        <div className="space-y-1.5">
          {attempts.slice(0, 20).map((a) => {
            const open = openId === a._id;
            return (
              <div key={a._id} className="bg-black/40 border border-white/5 rounded-lg px-3 py-2">
                <button type="button" onClick={() => setOpenId(open ? null : a._id)} className="w-full flex flex-wrap items-center gap-2 text-xs cursor-pointer text-left">
                  <span className="text-zinc-100 font-semibold">{a.username || a.discordId}</span>
                  <span className={`font-bold ${a.passed ? "text-emerald-300" : "text-rose-300"}`}>{a.score}/{a.total} {a.passed ? "Passed" : "Failed"}</span>
                  {a.trainingId && <span className="text-zinc-500">training <span className="font-mono">{a.trainingId}</span></span>}
                  <span className="text-zinc-500 ml-auto">{fmtDT(a.at)}</span>
                  <ChevronDown className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${open ? "rotate-180" : ""}`} />
                </button>
                {open && (
                  <div className="mt-2 space-y-2 border-t border-white/5 pt-2">
                    {(a.answers || []).map((ans) => (
                      <div key={ans.id} className="text-xs">
                        <p className="flex items-start gap-1.5 text-zinc-200 font-semibold">
                          {ans.correct ? <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-px" /> : <X className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-px" />}
                          <span>{ans.prompt}</span>
                        </p>
                        <p className="text-zinc-500 ml-5 mt-0.5">You said: "{ans.yourAnswer || "-"}"</p>
                        {!ans.correct && ans.answerLabel && <p className="text-zinc-400 ml-5 mt-0.5">Correct: <span className="text-zinc-200">{ans.answerLabel}</span></p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Trainee training request - web mirror of the bot's /training
// request: posts the same embed to the training requests channel,
// pings the Training Team, 1/hour, only during a Session startup.
function RequestTrainingCard({ trainingRequest, onRequested }) {
  const [busy, setBusy] = useState(false);
  if (!trainingRequest?.isTraineeRole) return null;
  const nextAt = trainingRequest.nextAvailableAt ? new Date(trainingRequest.nextAvailableAt) : null;
  const onCooldown = nextAt && nextAt.getTime() > Date.now();
  async function request() {
    if (!(await confirmAction("Request a staff training?\n\nYour request posts to the training requests channel and pings the Training Team. You can request again in 1 hour.", { confirmLabel: "Send request" }))) return;
    setBusy(true);
    try {
      const r = await apiFetch("/api/trainings/request", { method: "POST", body: JSON.stringify({}) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { notify(d.error || "Could not send the request.", "error"); return; }
      notify("Training requested - the Training Team has been pinged in the requests channel.");
      onRequested?.();
    } catch (e) {
      notify(e.message || "Could not send the request.", "error");
    } finally { setBusy(false); }
  }
  return (
    <div className="card p-5">
      <h2 className="text-white font-extrabold flex items-center gap-2"><ClipboardList className="w-5 h-5 text-rose-400" /> Request a training</h2>
      <p className="text-zinc-500 text-xs mt-1.5">Need a training session? Request one and the Training Team gets pinged in the training requests channel - same as the bot&apos;s <span className="font-mono text-zinc-300">/training request</span>. One request per hour.</p>
      {!trainingRequest.sessionActive ? (
        <p className="text-amber-300 text-xs font-bold mt-3 flex items-center gap-2"><Lock className="w-3.5 h-3.5" /> Requests are closed right now - they open while a Session Management startup is active.</p>
      ) : onCooldown ? (
        <p className="text-zinc-400 text-xs font-bold mt-3">You can request another training at {nextAt.toLocaleString()}.</p>
      ) : (
        <button onClick={request} disabled={busy} className={`${BTN_PRIMARY} px-4 py-2.5 text-sm mt-3`}>{busy ? "Sending..." : "Request training"}</button>
      )}
    </div>
  );
}

export default function TrainingsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [form, setForm] = useState({ startAt: toLocalInput(new Date(Date.now() + 10 * 60 * 1000)), capacity: "" }); // default start: 10 min from now (trainer can change it)
  const [announceErr, setAnnounceErr] = useState("");
  const [announcing, setAnnouncing] = useState(false);
  const [view, setView] = useState("manage");
  const showHandbook = view === "handbook";
  const showQuiz = view === "quiz";

  // Tab clicks must sync the URL hash (selectView below) - otherwise
  // the hash poll reverts the view within ~300ms because the hash
  // never changed. Empty hash = ignore (initial /trainings).
  // Tabs: "feed" = Trainings (notices/results board for trainees +
  // trainers, incl. the trainee-only passport), "manage" = trainer
  // console. The feed keeps the legacy #trainings hash so old links
  // and sidebar entries still land there.
  const selectView = (v) => { setView(v); try { window.history.replaceState(null, "", v === "feed" ? "#trainings" : `#${v}`); } catch {} };

  // Sidebar deep-links (/trainings#handbook, /trainings#quiz): Next.js
  // swaps #hash via pushState (no hashchange event), so also poll.
  useEffect(() => {
    const applyHash = (raw) => { const h = String(raw ?? (window.location.hash || "").replace("#", "")); if (!h) return; setView(h === "handbook" ? "handbook" : h === "quiz" ? "quiz" : h === "manage" ? "manage" : "feed"); };
    const fromEvent = (e) => applyHash(e?.detail);
    const poll = () => applyHash();
    applyHash();
    const iv = setInterval(poll, 300);
    window.addEventListener("hashchange", poll);
    window.addEventListener("pageshow", poll);
    window.addEventListener("aksrp:nav-hash", fromEvent);
    return () => { clearInterval(iv); window.removeEventListener("hashchange", poll); window.removeEventListener("pageshow", poll); window.removeEventListener("aksrp:nav-hash", fromEvent); };
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await apiFetch("/api/trainings");
      const d = await r.json().catch(() => ({}));
      if (r.status === 403 || d.error === "Training Team, trainees, or management only.") { setDenied(true); return; }
      if (d.error) { notify(d.error, "error"); return; }
      setDenied(false);
      setData(d);
    } catch { notify("Could not load trainings.", "error"); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(["trainings"], load, 0);

  // Live board: attendance and results change from Discord (bot
  // Attend button / result modal) and other trainers without a
  // manual refresh. Polling swaps the data wholesale; attendee-row
  // editing state survives via stable keys.
  useEffect(() => {
    const iv = setInterval(() => { if (!document.hidden) load(); }, 15000);
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => { clearInterval(iv); window.removeEventListener("focus", onFocus); };
  }, [load]);

  // Pop-up: when a trainer opens the quiz on a training this user
  // attends, surface it immediately (once per training per session)
  // instead of relying on the trainee noticing the tab change.
  // NOTE: hooks must live up here with the other top-level hooks -
  // the loading/denied early returns below would change hook order
  // between renders and crash the page.
  const [quizPopup, setQuizPopup] = useState(null);
  const dismissQuizPopup = (trainingId) => { try { sessionStorage.setItem(`aksrp:quizpop:${trainingId}`, "1"); } catch {} setQuizPopup(null); };
  useEffect(() => {
    if (view === "quiz") { setQuizPopup(null); return; }
    const list = data?.trainings || [];
    const open = list.find((t) => t.quizOpen && t.mine && t.status === "announced" && !sessionStorage.getItem(`aksrp:quizpop:${t.trainingId}`));
    setQuizPopup(open || null);
  }, [data, view]);

  // Landing default (no hash): trainees land on the Trainings feed;
  // trainers/management land on the console. Runs once, only when
  // there is no explicit hash to honor.
  const defaultedRef = useRef(false);
  useEffect(() => {
    if (!data || defaultedRef.current) return;
    defaultedRef.current = true;
    if (window.location.hash) return;
    const v = data.viewer || {};
    setView(v.isTrainee && !v.isTrainer ? "feed" : "manage");
  }, [data]);

  async function announce(e) {
    e.preventDefault();
    setAnnounceErr(""); setAnnouncing(true);
    try {
      const r = await apiFetch("/api/trainings", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ startAt: new Date(form.startAt).toISOString(), capacity: Number(form.capacity) }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { setAnnounceErr(d.error || "Could not save the training."); return; }
      notify("Training saved privately - use 'Make visible to trainees' when you are ready to publish it.");
      setForm((f) => ({ ...f, capacity: "" }));
      await load();
      if (d.training?._id) setSelectedId(d.training._id);
    } catch { setAnnounceErr("Could not save the training."); }
    finally { setAnnouncing(false); }
  }

  async function patchTraining(t, action) {
    const verb = action === "cancel" ? "cancel" : action === "publish" ? "publish" : action === "quiz-open" ? "open the quiz on" : action === "quiz-close" ? "close the quiz on" : "complete";
    if (action === "cancel" && !(await confirmAction(`Cancel this training announcement? Trainees who signed up will see it as cancelled.`, { confirmLabel: "Yes, cancel it" }))) return;
    if (action === "publish" && !(await confirmAction(`Make this training visible to trainees?\n\nIt posts to the training notices channel (ER:LC needs at least ${data?.trainingSettings?.minPlayers ?? 30} players) and trainees can reserve spots.`, { confirmLabel: "Make visible" }))) return;
    if (action === "quiz-open" && !(await confirmAction(`Open the training quiz for this training?\n\nOnly trainees attending THIS training will then be able to see and take the quiz (Training Quiz tab).`, { confirmLabel: "Open quiz" }))) return;
    if (action === "quiz-close" && !(await confirmAction(`Close the quiz for this training?\n\nAttendees will no longer be able to access it.`, { confirmLabel: "Close quiz" }))) return;
    setBusyId(t._id);
    try {
      const r = await apiFetch(`/api/trainings/${t._id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { notify(d.error || `Could not ${verb} the training.`, "error"); return; }
      notify(action === "cancel" ? "Training cancelled." : action === "publish" ? "Training is now visible to trainees and posted to the training notices channel." : action === "quiz-open" ? "Quiz opened - attendees of this training can now take it from the Training Quiz tab." : action === "quiz-close" ? "Quiz closed for this training's attendees." : "Training completed.");
      await load();
    } catch { notify(`Could not ${verb} the training.`, "error"); }
    finally { setBusyId(null); }
  }

  async function enroll(t) {
    setBusyId(t._id);
    try {
      const r = await apiFetch(`/api/trainings/${t._id}/enroll`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { notify(d.error || "Could not reserve your spot.", "error"); return; }
      notify("Spot reserved. Be in-game 5 minutes before the start.");
      await load();
    } catch { notify("Could not reserve your spot.", "error"); }
    finally { setBusyId(null); }
  }

  if (loading) return <div className="card p-5"><p className="text-zinc-500 text-sm italic">Loading trainings...</p></div>;
  if (denied || !data) return (
    <div className="card p-8 text-center">
      <Lock className="w-8 h-8 text-rose-400 mx-auto mb-3" />
      <h2 className="text-white font-extrabold text-lg">Trainings</h2>
      <p className="text-zinc-500 text-sm mt-1">This page is for the Training Team, trainees, and management. If you are a trainee and can&apos;t see this, check you have the Trainee role in Discord.</p>
    </div>
  );

  const viewer = data.viewer || {};
  // Role Preview fidelity: when previewing as Trainee, mirror the real
  // trainee view (no Handbook tab) even though the API viewer is the
  // previewer's real trainer/management account.
  const previewAsTrainee = (() => { try { return sessionStorage.getItem("aksrp-role-preview") === "trainee"; } catch { return false; } })();
  const canSeeHandbook = !!viewer.isTrainer && !previewAsTrainee;
  const trainings = data.trainings || [];
  const upcoming = trainings.filter((t) => t.status === "announced").sort((a, b) => new Date(a.startAt) - new Date(b.startAt));
  const past = trainings.filter((t) => t.status !== "announced").sort((a, b) => new Date(b.startAt) - new Date(a.startAt));
  const selected = trainings.find((t) => t._id === selectedId) || null;
  const myResults = trainings.filter((t) => t.mine && (t.attendees || []).some((a) => a.result)).sort((a, b) => new Date(b.startAt) - new Date(a.startAt));
  const canManageConsole = !!viewer.isTrainer && !previewAsTrainee;
  const effectiveTrainee = previewAsTrainee || (!!viewer.isTrainee && !viewer.isTrainer);
  // The quiz tab only appears for a trainee once a trainer has opened
  // the quiz on a training they attend (Manage Trainings button).
  // Quiz access ends when the training ends (completed/cancelled):
  // the tab and pop-up only exist while it is still announced.
  const quizForMe = trainings.some((t) => t.quizOpen && t.mine && t.status === "announced");
  const canSeeQuiz = effectiveTrainee ? quizForMe : true;

  const showFeed = view === "feed" || (view === "quiz" && !canSeeQuiz) || (!canManageConsole && view !== "quiz" && view !== "handbook");
  const notices = upcoming.filter((t) => t.visibleToTrainees !== false);
  const completed = past.filter((t) => t.status === "completed");

  const TrainingCard = ({ t, compact }) => {
    const signedUp = (t.attendees || []).length;
    const full = signedUp >= (t.capacity || 0);
    const started = new Date(t.startAt).getTime() <= Date.now();
    return (
      <div className="bg-black/40 border border-white/5 rounded-xl px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <GraduationCap className="w-4 h-4 text-rose-400 shrink-0" />
          <span className="text-zinc-100 font-bold text-sm">Staff Training</span>
          <span className={`text-[10px] font-bold rounded-full border px-2 py-0.5 uppercase ${STATUS_CHIP[t.status] || STATUS_CHIP.expired}`}>{t.status}</span>
          {t.visibleToTrainees === false && <span className="text-[10px] font-bold rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 px-2 py-0.5 uppercase">Hidden from trainees</span>}
          {t.visibleToTrainees !== false && viewer.isTrainer && <span className="text-[10px] font-bold rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 uppercase">Visible to trainees</span>}
          {t.mine && <span className="text-[10px] font-bold rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30 px-2 py-0.5 uppercase">You&apos;re in</span>}
          <span className="flex-1" />
          <span className="text-zinc-500 text-xs flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> {fmtDT(t.startAt)}{started && t.status === "announced" ? " · started" : ""}</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs text-zinc-400">
          <span>Trainer: <b className="text-zinc-200">{t.trainerName || t.trainerId}</b></span>
          <span className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5" /> {signedUp}/{t.capacity} trainees{full ? " · full" : ` · ${t.capacity - signedUp} spot${t.capacity - signedUp === 1 ? "" : "s"} left`}</span>
          <span className="text-zinc-600 font-mono">ID {t.trainingId}</span>
        </div>
        {!compact && (
          <div className="flex flex-wrap gap-2 mt-3">
            <button onClick={() => setSelectedId(selectedId === t._id ? null : t._id)} className={`${BTN_GHOST} px-3.5 py-1.5 text-xs`}>
              {selectedId === t._id ? <X className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />} {selectedId === t._id ? "Hide details" : "Details & results"}
            </button>
            {viewer.isTrainee && t.status === "announced" && t.visibleToTrainees !== false && !t.mine && !full && (
              <button onClick={() => enroll(t)} disabled={busyId === t._id} className={`${BTN_GREEN} px-3.5 py-1.5 text-xs`}><Check className="w-3.5 h-3.5" /> Reserve my spot</button>
            )}
            {t.canManage && t.status === "announced" && <>
              {t.visibleToTrainees === false && <button onClick={() => patchTraining(t, "publish")} disabled={busyId === t._id} className={`${BTN_PRIMARY} px-3.5 py-1.5 text-xs`}><Eye className="w-3.5 h-3.5" /> Make visible to trainees</button>}
              {t.quizOpen
                ? <><span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-2.5 py-1.5">Quiz open to {(t.attendees || []).length} attendee{(t.attendees || []).length === 1 ? "" : "s"}</span><button onClick={() => patchTraining(t, "quiz-close")} disabled={busyId === t._id} className={`${BTN_GHOST} px-3.5 py-1.5 text-xs`}><Lock className="w-3.5 h-3.5" /> Close quiz</button></>
                : <button onClick={() => patchTraining(t, "quiz-open")} disabled={busyId === t._id} className={`${BTN_GHOST} px-3.5 py-1.5 text-xs`}><ClipboardList className="w-3.5 h-3.5" /> Open quiz to attendees</button>}
              <button onClick={() => patchTraining(t, "complete")} disabled={busyId === t._id} className={`${BTN_GREEN} px-3.5 py-1.5 text-xs`}><Check className="w-3.5 h-3.5" /> Complete training</button>
              <button onClick={() => patchTraining(t, "cancel")} disabled={busyId === t._id} className={`${BTN_GHOST} px-3.5 py-1.5 text-xs !text-rose-300 !border-rose-500/40`}><X className="w-3.5 h-3.5" /> Cancel</button>
            </>}
          </div>
        )}
      </div>
    );
  };

  const detailsCard = selected ? (
    <div className="card p-5">
      <h3 className="text-white font-extrabold text-sm mb-1">Training details</h3>
      <p className="text-zinc-500 text-xs mb-3">Hosted by <b className="text-zinc-300">{selected.trainerName || selected.trainerId}</b> · {fmtDT(selected.startAt)} · {selected.status} · {(selected.attendees || []).length}/{selected.capacity} trainees</p>
      {selected.visibleToTrainees === false && selected.canManage && <p className="text-amber-300 text-xs font-semibold mb-3">Hidden from trainees - only you and management can see this training until you click "Make visible to trainees".</p>}
      {(selected.attendees || []).length ? (
        <div className="space-y-2.5">
          {(selected.attendees || []).map((a) => (
            <AttendeeRow key={`${selected._id}-${a.discordId}`} training={selected} attendee={a} canManage={!!selected.canManage && selected.status !== "cancelled"} onSaved={load} checklistItems={data.checklistItems} />
          ))}
        </div>
      ) : <p className="text-zinc-600 text-sm italic">No trainees have signed up yet. The Discord Attend button and this page feed the same list.</p>}
    </div>
  ) : null;

  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap">
        <button onClick={() => selectView("feed")} className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer inline-flex items-center gap-1.5 ${showFeed ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10"}`}><Megaphone className="w-3.5 h-3.5" /> Trainings</button>
        {canManageConsole && <button onClick={() => selectView("manage")} className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer inline-flex items-center gap-1.5 ${view === "manage" ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10"}`}><GraduationCap className="w-3.5 h-3.5" /> Manage Trainings</button>}
        {canSeeQuiz && <button onClick={() => selectView("quiz")} className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer inline-flex items-center gap-1.5 ${showQuiz ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10"}`}><ClipboardList className="w-3.5 h-3.5" /> Training Quiz</button>}
        {canSeeHandbook && <button onClick={() => selectView("handbook")} className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer inline-flex items-center gap-1.5 ${showHandbook ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10"}`}><BookOpen className="w-3.5 h-3.5" /> Handbook</button>}
      </div>
      {quizPopup && view !== "quiz" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="card p-6 max-w-md w-full text-center space-y-3">
            <GraduationCap className="w-10 h-10 mx-auto text-rose-400" />
            <h3 className="text-white font-extrabold text-lg">Your training quiz is open</h3>
            <p className="text-zinc-400 text-sm">Your trainer opened the quiz for the staff training on <span className="text-zinc-200 font-semibold">{fmtD(quizPopup.startAt)}</span> hosted by {quizPopup.trainerName || "your trainer"}. Answer every question carefully - your quiz result and answers are shared with your trainer.</p>
            <div className="flex gap-2 justify-center pt-1">
              <button onClick={() => { dismissQuizPopup(quizPopup.trainingId); selectView("quiz"); }} className={BTN_PRIMARY}><ClipboardList className="w-4 h-4" /> Take the quiz</button>
              <button onClick={() => dismissQuizPopup(quizPopup.trainingId)} className={BTN_GHOST}>Later</button>
            </div>
          </div>
        </div>
      )}
      {showHandbook && canSeeHandbook ? (
        <HandbookSection area="trainings" heading="Trainings Handbook" description="Training Team handbooks - created and edited by Administration, readable by the Training Team only. Trainees do not see this handbook." />
      ) : showQuiz && canSeeQuiz ? (
        <TrainingQuiz />
      ) : showFeed ? (<>
      {effectiveTrainee && <PassportCard />}
      <RequestTrainingCard trainingRequest={data.trainingRequest} onRequested={load} />
      <div className="card p-5">
        <h3 className="text-white font-extrabold text-sm mb-1">Training notices</h3>
        <p className="text-zinc-500 text-xs mb-3">Announced trainings - the same notices the bot posts to the training notices channel. Reserve your spot here or with the Discord Attend button; sign-ups sync both ways.</p>
        {notices.length ? <div className="space-y-2.5">{notices.map((t) => <TrainingCard key={t._id} t={t} />)}</div>
          : <p className="text-zinc-600 text-sm italic">No trainings are announced right now. Trainers announce here or with the bot&apos;s <span className="font-mono">/training announce</span> command.</p>}
      </div>
      {detailsCard}
      {myResults.length > 0 && (
        <div className="card p-5">
          <h3 className="text-white font-extrabold text-sm mb-3">My training results</h3>
          <div className="space-y-2">
            {myResults.map((t) => {
              const mine = (t.attendees || []).find((a) => a.isMe && a.result) || (t.attendees || []).find((a) => a.result);
              return (
                <div key={t._id} className="flex flex-wrap items-center gap-2 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5 text-sm">
                  <span className="text-zinc-200 font-semibold">{fmtD(t.startAt)}</span>
                  <span className="text-zinc-500 text-xs">with {t.trainerName || t.trainerId}</span>
                  <span className={`text-[10px] font-bold rounded-full px-2 py-0.5 uppercase ${mine.result === "pass" ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"}`}>{mine.result}</span>
                  <span className="text-zinc-500 text-xs">Driving {mine.scores?.driving ?? "-"} · SPaG {mine.scores?.spag ?? "-"} · Modcall {mine.scores?.modcallHandling ?? "-"} · Professionalism {mine.scores?.professionalism ?? "-"}</span>
                  {mine.notes && <span className="text-zinc-500 text-xs italic">"{mine.notes}"</span>}
                </div>
              );
            })}
          </div>
        </div>
      )}
      <div className="card p-5">
        <h3 className="text-white font-extrabold text-sm mb-1">Training results</h3>
        <p className="text-zinc-500 text-xs mb-3">Recently completed trainings and how trainees did - the same results the bot posts to the training results channel.</p>
        {completed.length ? (
          <div className="space-y-2.5">
            {completed.slice(0, 20).map((t) => {
              const atts = t.attendees || [];
              const passed = atts.filter((a) => a.result === "pass").length;
              const failed = atts.filter((a) => a.result === "fail").length;
              const pending = atts.length - passed - failed;
              return (
                <div key={t._id}>
                  <TrainingCard t={t} compact />
                  <p className="text-xs text-zinc-500 mt-1.5 ml-1">{atts.length} attended · <span className="text-emerald-300 font-semibold">{passed} passed</span> · <span className="text-rose-300 font-semibold">{failed} failed</span>{pending > 0 ? ` · ${pending} awaiting result` : ""}</p>
                </div>
              );
            })}
          </div>
        ) : <p className="text-zinc-600 text-sm italic">No completed trainings yet. Results appear here after a trainer completes a training.</p>}
      </div>
      </>) : (<>
      <div className="card p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-white font-extrabold flex items-center gap-2 flex-1"><GraduationCap className="w-5 h-5 text-rose-400" /> Staff Trainings</h2>
          <button onClick={load} className={`${BTN_GHOST} px-3 py-1.5 text-xs`}><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
        </div>
        <p className="text-zinc-500 text-xs mt-1.5">Hosted through the same training module as the bot&apos;s <span className="font-mono text-zinc-300">/training</span> command. Trainings you create here start <b className="text-zinc-300">hidden from trainees</b> so you can plan ahead - click <b className="text-zinc-300">"Make visible to trainees"</b> on a training when you&apos;re ready. Publishing posts it to the training notices channel with the bot&apos;s Attend button (ER:LC needs at least {data.trainingSettings?.minPlayers ?? 30} players at that point) and sign-ups sync both ways. Trainings announced with the bot&apos;s <span className="font-mono text-zinc-300">/training announce</span> are published straight away, and a trainer can only have one published open announcement at a time.</p>
        {viewer.isTrainer && (
          <form onSubmit={announce} className="flex flex-wrap items-end gap-3 mt-4">
            <label className="text-left">
              <span className="block text-zinc-500 text-[10px] font-bold uppercase tracking-wider mb-1">Starts at</span>
              <input type="datetime-local" required value={form.startAt} onChange={(e) => setForm((f) => ({ ...f, startAt: e.target.value }))} className={`${INPUT} !w-auto`} />
            </label>
            <label className="text-left">
              <span className="block text-zinc-500 text-[10px] font-bold uppercase tracking-wider mb-1">Trainee capacity</span>
              <input type="number" min="1" max="50" required placeholder="e.g. 10" value={form.capacity} onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))} className={`${INPUT} !w-28`} />
            </label>
            <button type="submit" disabled={announcing} className={`${BTN_PRIMARY} px-5 py-2.5 text-sm`}><Plus className="w-4 h-4" /> {announcing ? "Saving..." : "Create training"}</button>
          </form>
        )}
        {announceErr && <p className="text-rose-300 text-xs font-semibold mt-3 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3.5 py-2.5">{announceErr}</p>}
      </div>

      <div className="card p-5">
        <h3 className="text-white font-extrabold text-sm mb-3">Upcoming trainings</h3>
        {upcoming.length ? <div className="space-y-2.5">{upcoming.map((t) => <TrainingCard key={t._id} t={t} />)}</div>
          : <p className="text-zinc-600 text-sm italic">No trainings are announced right now. Trainers announce here or with the bot&apos;s <span className="font-mono">/training announce</span> command.</p>}
      </div>

      {detailsCard}

      {past.length > 0 && (
        <div className="card p-5">
          <h3 className="text-white font-extrabold text-sm mb-3">{viewer.isTrainer ? "Training history" : "Past trainings"}</h3>
          <div className="space-y-2.5">{past.slice(0, 20).map((t) => <TrainingCard key={t._id} t={t} compact />)}</div>
          {past.length > 20 && <p className="text-zinc-600 text-xs mt-2">Showing the 20 most recent. Full history lives in the Management → Trainings mirror.</p>}
        </div>
      )}
      {viewer.isTrainer && <TrainerQuizSummary />}
      </>)}
    </div>
  );
}
