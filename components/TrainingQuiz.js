"use client";
import { useCallback, useEffect, useState } from "react";
import { GraduationCap, Check, X, Trophy, RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify } from "@/lib/dialog";

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const LABEL = "block text-sm font-bold text-zinc-200 mb-1.5";
const BTN_PRIMARY = "inline-flex items-center justify-center gap-2 font-bold rounded-xl transition-all duration-200 ease-out active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/30 hover:scale-[1.02] px-4 py-2.5 text-sm";
const BTN_GHOST = "inline-flex items-center justify-center gap-2 font-bold rounded-xl transition-all duration-200 ease-out active:scale-[0.96] disabled:opacity-50 cursor-pointer bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 px-4 py-2.5 text-sm";
const fmt = (d) => (d ? new Date(d).toLocaleString() : "—");

export default function TrainingQuiz() {
  const [questions, setQuestions] = useState(null);
  const [roleAwardedCfg, setRoleAwardedCfg] = useState(false);
  const [mine, setMine] = useState(null);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [retaking, setRetaking] = useState(false);
  const [staffAttempts, setStaffAttempts] = useState(null);
  const [roleIdDraft, setRoleIdDraft] = useState(null);
  const [savingRole, setSavingRole] = useState(false);

  const loadMine = useCallback(async () => {
    try {
      const r = await apiFetch("/api/trainings/quiz/mine");
      const d = await r.json().catch(() => ({}));
      if (!d.error) setMine(d);
    } catch { /* keep previous state */ }
  }, []);

  useEffect(() => {
    loadMine();
    (async () => {
      try {
        const r = await apiFetch("/api/trainings/quiz");
        const d = await r.json().catch(() => ({}));
        if (!d.error) { setQuestions(d.questions || []); setRoleAwardedCfg(!!d.roleAwarded); }
      } catch { /* quiz unavailable */ }
      try {
        const r = await apiFetch("/api/trainings/quiz/attempts");
        const d = await r.json().catch(() => ({}));
        if (!d.error) setStaffAttempts(d.attempts || []);
      } catch { /* not staff — section stays hidden */ }
      try {
        const r = await apiFetch("/api/admin/quiz-settings");
        const d = await r.json().catch(() => ({}));
        if (!d.error) setRoleIdDraft(d.roleId || "");
      } catch { /* not administration — setting stays hidden */ }
    })();
  }, [loadMine]);

  async function submit() {
    const missing = (questions || []).filter((q) => !String(answers[q.id] || "").trim());
    if (missing.length) return notify(`Answer every question first (${missing.length} left).`, "error");
    setBusy(true);
    try {
      const r = await apiFetch("/api/trainings/quiz/submit", { method: "POST", body: JSON.stringify({ answers }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { notify(d.error || "Could not submit the quiz.", "error"); return; }
      setResult(d);
      setRetaking(false);
      loadMine();
      if (d.passed) notify(d.roleAwarded ? `Passed ${d.score}/${d.total} — the trained role has been awarded.` : `Passed ${d.score}/${d.total}!`);
      else notify(`Scored ${d.score}/${d.total} — review the corrections and try again in a couple of minutes.`, "error");
    } catch (e) {
      notify(e.message || "Submit failed.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function saveRole() {
    setSavingRole(true);
    try {
      const r = await apiFetch("/api/admin/quiz-settings", { method: "PUT", body: JSON.stringify({ roleId: String(roleIdDraft || "").trim() }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) return notify(d.error || "Could not save.", "error");
      setRoleIdDraft(d.roleId || "");
      setRoleAwardedCfg(!!d.roleId);
      notify(d.roleId ? "Pass role saved — future passes will award it." : "Pass role cleared.");
    } catch (e) {
      notify(e.message || "Save failed.", "error");
    } finally {
      setSavingRole(false);
    }
  }

  function retake() {
    setResult(null);
    setAnswers({});
    setRetaking(true);
  }

  const showForm = questions && !result && (!mine?.passed || retaking);

  return (
    <div className="card p-5 space-y-4">
      <div>
        <h3 className="text-white font-extrabold text-sm flex items-center gap-2"><GraduationCap size={16} className="text-rose-400" /> Knowledge quiz</h3>
        <p className="text-zinc-500 text-xs mt-1">
          Five staff-knowledge questions, auto-graded. You need all {(questions || []).length || 5} correct to pass
          {roleAwardedCfg ? " — passing awards the trained role" : ""}. Answers are written in your own words.
        </p>
      </div>

      {mine?.passed && !result && !retaking && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 flex flex-wrap items-center gap-3">
          <Trophy size={18} className="text-emerald-300 shrink-0" />
          <div className="flex-1 min-w-[200px]">
            <p className="text-emerald-200 font-bold text-sm">Quiz passed{ mine.passedAt ? ` · ${fmt(mine.passedAt)}` : ""}</p>
            <p className="text-emerald-300/70 text-xs">Best score {mine.bestScore}/{(questions || []).length || 5} · {mine.attempts?.length || 0} attempt{(mine.attempts?.length || 0) === 1 ? "" : "s"} logged</p>
          </div>
          <button onClick={retake} className={BTN_GHOST}><RefreshCw size={14} /> Retake</button>
        </div>
      )}

      {showForm && (
        <div className="space-y-4">
          {questions.map((q, i) => (
            <div key={q.id}>
              <label className={LABEL}>{i + 1}. {q.prompt}</label>
              {q.type === "keywords" ? (
                <textarea className={INPUT} rows={3} value={answers[q.id] || ""} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} placeholder="Write your answer…" />
              ) : (
                <input className={INPUT} value={answers[q.id] || ""} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))} placeholder="Your answer" />
              )}
            </div>
          ))}
          <button onClick={submit} disabled={busy} className={BTN_PRIMARY}>{busy ? "Grading…" : "Submit quiz"}</button>
        </div>
      )}

      {result && (
        <div className="space-y-3">
          <div className={`rounded-xl border px-4 py-3 flex items-center gap-3 ${result.passed ? "border-emerald-500/30 bg-emerald-500/10" : "border-rose-500/30 bg-rose-500/10"}`}>
            {result.passed ? <Trophy size={18} className="text-emerald-300 shrink-0" /> : <X size={18} className="text-rose-300 shrink-0" />}
            <p className={`font-bold text-sm ${result.passed ? "text-emerald-200" : "text-rose-200"}`}>
              {result.passed
                ? `Passed — ${result.score}/${result.total}${result.roleAwarded ? " · role awarded" : result.alreadyPassed ? " · already held the role" : ""}`
                : `Not passed — ${result.score}/${result.total}. Check the corrections below.`}
            </p>
            <button onClick={retake} className={`${BTN_GHOST} ml-auto`}><RefreshCw size={14} /> Retake</button>
          </div>
          <div className="space-y-2">
            {(result.results || []).map((r) => (
              <div key={r.id} className={`rounded-xl border px-3.5 py-2.5 text-sm ${r.correct ? "border-emerald-500/25 bg-emerald-500/[0.06]" : "border-rose-500/25 bg-rose-500/[0.06]"}`}>
                <p className="text-zinc-100 font-semibold flex items-start gap-2">
                  {r.correct ? <Check size={16} className="text-emerald-300 shrink-0 mt-0.5" /> : <X size={16} className="text-rose-300 shrink-0 mt-0.5" />}
                  <span>{r.prompt}</span>
                </p>
                <p className="text-zinc-500 text-xs mt-1 ml-6">You said: {r.yourAnswer ? `“${r.yourAnswer}”` : "—"}</p>
                {!r.correct && <p className="text-zinc-200 text-xs mt-1 ml-6"><span className="font-bold">Correct:</span> {r.answerLabel}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {mine && mine.attempts?.length > 0 && !result && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">Your attempts</p>
          <div className="space-y-1.5">
            {mine.attempts.slice(0, 5).map((a) => (
              <div key={a._id} className="flex items-center gap-2 text-xs bg-black/40 border border-white/5 rounded-lg px-3 py-2">
                <span className={`font-bold ${a.passed ? "text-emerald-300" : "text-rose-300"}`}>{a.score}/{a.total} {a.passed ? "· Passed" : "· Failed"}</span>
                <span className="text-zinc-500 ml-auto">{fmt(a.createdAt)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {staffAttempts && (
        <div className="border-t border-white/10 pt-4 space-y-3">
          <h4 className="text-white text-sm font-extrabold">Recent quiz attempts (staff view)</h4>
          {staffAttempts.length === 0 ? (
            <p className="text-zinc-600 text-xs italic">No attempts yet.</p>
          ) : (
            <div className="space-y-1.5">
              {staffAttempts.slice(0, 20).map((a) => (
                <div key={a._id} className="flex flex-wrap items-center gap-2 text-xs bg-black/40 border border-white/5 rounded-lg px-3 py-2">
                  <span className="text-zinc-100 font-semibold">{a.username || a.discordId}</span>
                  <span className={`font-bold ${a.passed ? "text-emerald-300" : "text-rose-300"}`}>{a.score}/{a.total} {a.passed ? "Passed" : "Failed"}{a.roleAwarded ? " · role awarded" : ""}</span>
                  <span className="text-zinc-500 ml-auto">{fmt(a.at)}</span>
                </div>
              ))}
            </div>
          )}
          {roleIdDraft !== null && (
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex-1 min-w-[240px]">
                <label className={LABEL}>Role awarded on pass (blank = none)</label>
                <input className={INPUT} value={roleIdDraft} onChange={(e) => setRoleIdDraft(e.target.value)} placeholder="Discord role ID" />
              </div>
              <button onClick={saveRole} disabled={savingRole} className={BTN_GHOST}>{savingRole ? "Saving…" : "Save role"}</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
