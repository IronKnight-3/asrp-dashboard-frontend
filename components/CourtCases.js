"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Briefcase, ChevronDown, ChevronRight, ExternalLink, Paperclip, Plus, Scale, UserCheck, X, Gavel, History } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction, promptAction } from "@/lib/dialog";

import Select from "@/components/Select";
import { ARKANSAS_CHARGES, ARKANSAS_CODE_SOURCE } from "@/lib/arkansasLaw";
const INPUT = "w-full bg-zinc-900/60 border border-zinc-700 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-amber-500/60 placeholder:text-zinc-500";
const BTN_SM = "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-600/80 hover:bg-amber-500 text-white text-[11px] font-bold transition disabled:opacity-50";
const BTN_GHOST = "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 text-[11px] font-bold transition disabled:opacity-50";
const CHARGE_SUGGESTIONS = [...new Map(ARKANSAS_CHARGES.map((item) => [item.charge, `${item.charge} (Ark. Code § ${item.statute})`])).values()];
const SIDE_PILL = {
  prosecution: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  defense: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  court: "bg-amber-500/15 text-amber-300 border-amber-500/30",
};
const OUTCOME_LABEL = { guilty: "Guilty", not_guilty: "Not guilty", dismissed: "Dismissed" };
const fmt = (d) => (d ? new Date(d).toLocaleString() : "-");

function PriorCourtHistory({ caseId }) {
  const [history, setHistory] = useState(null);
  useEffect(() => {
    let active = true;
    apiFetch(`/api/cad/cases/${caseId}/history`).then((r) => r.json()).then((d) => {
      if (active) setHistory(d.error ? { error: d.error, cases: [] } : { cases: d.cases || [] });
    }).catch(() => { if (active) setHistory({ error: "Could not load prior court history.", cases: [] }); });
    return () => { active = false; };
  }, [caseId]);

  return (
    <section className="rounded-xl border border-rose-500/15 bg-rose-500/[0.035] p-4">
      <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-zinc-200"><History size={14} className="text-rose-300" /> Prior court history</h4>
      {history === null ? <p className="mt-2 text-xs text-zinc-500">Loading linked cases…</p> : history.error ? <p className="mt-2 text-xs text-amber-300">{history.error}</p> : !history.cases.length ? <p className="mt-2 text-xs text-zinc-500">No earlier cases linked to this defendant.</p> : (
        <div className="mt-3 space-y-2">
          {history.cases.map((item, index) => (
            <article key={`${item.caseNumber || "prior"}-${index}`} className="rounded-lg border border-white/[0.07] bg-zinc-950/45 px-3 py-2.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                <span className="font-bold text-white">{item.caseNumber || "Case"}</span>
                <span className="text-zinc-400">{item.charges.join(" · ") || "No charges"}</span>
                <span className="ml-auto text-zinc-500">{item.decidedAt ? fmt(item.decidedAt) : `Filed ${fmt(item.at)}`}</span>
              </div>
              <p className="mt-1 text-xs text-zinc-300">{item.outcome ? <><span className="font-semibold text-rose-200">{OUTCOME_LABEL[item.outcome] || item.outcome}</span>{item.sentenceMinutes ? ` · ${item.sentenceMinutes}m jail` : ""}{item.fineAmount ? ` · $${Number(item.fineAmount).toLocaleString()} fine` : ""}{item.licensePoints ? ` · ${item.licensePoints} license points` : ""}</> : `Status: ${item.status}`}{item.judgeName ? ` · Judge ${item.judgeName}` : ""}</p>
              {item.verdictNote && <p className="mt-1 text-xs leading-relaxed text-zinc-400">Verdict note: {item.verdictNote}</p>}
              {!!item.recordLog?.length && <details className="mt-2 text-[11px] text-zinc-500"><summary className="cursor-pointer select-none hover:text-zinc-300">Record log ({item.recordLog.length})</summary><ol className="mt-2 space-y-1 border-l border-zinc-700 pl-3">{item.recordLog.map((event, eventIndex) => <li key={`${event.type}-${eventIndex}`}>{event.type.replaceAll("_", " ")} · {fmt(event.at)}{event.outcome ? ` · ${OUTCOME_LABEL[event.outcome] || event.outcome}` : ""}</li>)}</ol></details>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default function CourtCases({ division }) {
  const [cases, setCases] = useState([]);
  const [staffView, setStaffView] = useState(false);
  const [presideCaseIds, setPresideCaseIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [people, setPeople] = useState(null);
  const [characters, setCharacters] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [draft, setDraft] = useState({ defendantName: "", robloxId: "", charges: "", reason: "" });
  const [evDraft, setEvDraft] = useState({});
  const [assignSel, setAssignSel] = useState({});
  const [hearingSel, setHearingSel] = useState({});
  const [verdictSel, setVerdictSel] = useState({});
  const [busyId, setBusyId] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({ division, q: query, status: statusFilter });
      const res = await apiFetch(`/api/cad/cases?${params}`);
      const d = await res.json().catch(() => ({}));
      if (d.error) throw new Error(d.error);
      setCases(Array.isArray(d.cases) ? d.cases : []);
      setStaffView(!!d.staffView);
      setPresideCaseIds(Array.isArray(d.presideCaseIds) ? d.presideCaseIds : []);
    } catch {
      setCases([]);
      setStaffView(false);
    } finally {
      setLoading(false);
    }
  }, [division, query, statusFilter]);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(["court"], load, 30000);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch(`/api/cad/court/characters`);
        const d = await res.json().catch(() => ({}));
        setCharacters(Array.isArray(d.characters) ? d.characters : []);
      } catch {
        setCharacters([]);
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch(`/api/cad/court/people?division=${division}`);
        const d = await res.json().catch(() => ({}));
        if (d.error) throw new Error(d.error);
        setPeople({ judges: d.judges || [], lawyers: d.lawyers || [], prosecutors: d.prosecutors || [] });
      } catch {
        setPeople(null);
      }
    })();
  }, [division]);

  const groups = useMemo(() => {
    const now = Date.now();
    const upcoming = [];
    const open = [];
    const decided = [];
    for (const c of cases) {
      if (c.status === "decided") decided.push(c);
      else if (c.hearingAt && new Date(c.hearingAt).getTime() >= now) upcoming.push(c);
      else open.push(c);
    }
    upcoming.sort((a, b) => new Date(a.hearingAt) - new Date(b.hearingAt));
    return { upcoming, open, decided };
  }, [cases]);

  async function createCase() {
    if (!draft.defendantName) return notify("Select a defendant.", "error");
    setBusyId("create");
    try {
      const res = await apiFetch(`/api/cad/cases`, { method: "POST", body: JSON.stringify({ defendantName: draft.defendantName, robloxId: draft.robloxId, charges: draft.charges.split(",").map((s) => s.trim()).filter(Boolean), reason: draft.reason, division }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Case filed.");
      setDraft({ defendantName: "", robloxId: "", charges: "", reason: "" });
      setCreateOpen(false);
      load();
    } catch (e) { notify(e.message || "Failed to file case.", "error"); } finally { setBusyId(""); }
  }

  async function applyAssign(c) {
    const sel = assignSel[c._id] || {};
    const judgeId = sel.judgeId ?? c.judgeId ?? "";
    const prosecutorId = sel.prosecutorId ?? c.prosecutorId ?? "";
    if (!judgeId) return notify("A judge must be assigned before setting a hearing.", "error");
    if (!prosecutorId) return notify("A prosecutor must be assigned before setting a hearing.", "error");
    setBusyId(c._id);
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/assign`, { method: "PATCH", body: JSON.stringify({ judgeId, lawyerId: sel.lawyerId ?? c.lawyerId ?? "", prosecutorId }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Assignments updated. Judge and prosecutor assigned.");
      load();
    } catch (e) { notify(e.message || "Assignment failed.", "error"); } finally { setBusyId(""); }
  }

  async function setHearing(c, clear) {
    if (!clear) {
      const judgeId = (assignSel[c._id]?.judgeId ?? c.judgeId);
      const prosecutorId = (assignSel[c._id]?.prosecutorId ?? c.prosecutorId);
      if (!judgeId) return notify("Assign a judge before setting a hearing.", "error");
      if (!prosecutorId) return notify("Assign a prosecutor before setting a hearing.", "error");
    }
    const v = clear ? null : hearingSel[c._id];
    if (!clear && !v) return notify("Pick a hearing date/time first.", "error");
    setBusyId(c._id);
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/hearing`, { method: "PATCH", body: JSON.stringify({ hearingAt: v ? new Date(v).toISOString() : null }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      if (!clear) {
        notify(`Hearing scheduled for ${c.defendantName}. Open the session when the courtroom is ready.`);
      } else {
        notify("Hearing cleared.");
      }
      load();
    } catch (e) { notify(e.message || "Hearing update failed.", "error"); } finally { setBusyId(""); }
  }

  async function openHearing(c) {
    setBusyId(c._id);
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/hearing/start`, { method: "PATCH" });
      const d = await res.json().catch(() => ({}));
      if (d.error) throw new Error(d.error);
      load();
    } catch (e) { notify(e.message || "Could not open this hearing.", "error"); }
    finally { setBusyId(""); }
  }

  async function recordVerdict(c) {
    const s = verdictSel[c._id] || {};
    const outcome = s.outcome || "guilty";
    const ok = await confirmAction({ title: `Verdict - ${c.defendantName}?`, message: `${OUTCOME_LABEL[outcome] || outcome}. This applies immediately.`, confirmText: "Record verdict", danger: outcome === "guilty" });
    if (!ok) return;
    setBusyId(c._id);
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/verdict`, { method: "PATCH", body: JSON.stringify({ outcome, sentenceMinutes: Number(s.sentenceMinutes) || 0, fineAmount: Number(s.fineAmount) || 0, licensePoints: Number(s.licensePoints) || 0, note: s.note || "" }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Verdict recorded.");
      load();
    } catch (e) { notify(e.message || "Verdict failed.", "error"); } finally { setBusyId(""); }
  }

  async function addEvidence(c) {
    const draftEv = evDraft[c._id] || {};
    if (!/^https:\/\//i.test(String(draftEv.url || "").trim())) return notify("Evidence must be an https link.", "error");
    setBusyId(c._id);
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/evidence`, { method: "POST", body: JSON.stringify({ url: draftEv.url.trim(), label: draftEv.label || "" }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Evidence added.");
      setEvDraft((m) => ({ ...m, [c._id]: { url: "", label: "" } }));
      load();
    } catch (e) { notify(e.message || "Could not add evidence.", "error"); } finally { setBusyId(""); }
  }

  async function addVictimStatement(c) {
    const text = await promptAction({ title: `Victim statement - ${c.defendantName}`, message: "Enter the victim's statement.", placeholder: "Statement...", confirmText: "Submit", required: true });
    if (!text) return;
    setBusyId(c._id);
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/victim-statement`, { method: "PATCH", body: JSON.stringify({ text }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Victim statement added.");
      load();
    } catch (e) { notify(e.message || "Failed.", "error"); } finally { setBusyId(""); }
  }

  function caseCard(c) {
    const isOpen = expanded === c._id;
    const decided = c.status === "decided";
    const hasJudge = !!(c.judgeId || (assignSel[c._id]?.judgeId));
    const hasProsecutor = !!(c.prosecutorId || (assignSel[c._id]?.prosecutorId));
    return (
      <div key={c._id} className="bg-zinc-900/60 border border-zinc-800 rounded-lg overflow-hidden">
        <button onClick={() => setExpanded(isOpen ? null : c._id)} className="w-full flex flex-wrap items-center gap-2 px-4 py-3 text-left hover:bg-zinc-800/40 transition">
          {isOpen ? <ChevronDown size={15} className="text-zinc-500 shrink-0" /> : <ChevronRight size={15} className="text-zinc-500 shrink-0" />}
          <span className="min-w-0 flex-1">
            <span className="text-white text-sm font-bold">{c.caseNumber || "Case"} · {c.defendantName}</span>
            <span className="text-zinc-500 text-[11px] block truncate">{(c.charges || []).join(" · ") || "No charges"}{c.judgeName ? ` · Judge ${c.judgeName}` : " · No judge"}{c.prosecutorName ? ` · Prosecutor ${c.prosecutorName}` : " · No prosecutor"}</span>
          </span>
          <span className={`text-[10px] font-bold uppercase rounded-full border px-2 py-0.5 ${decided ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" : "bg-zinc-800 text-zinc-300 border-zinc-700"}`}>{decided ? (OUTCOME_LABEL[c.verdict?.outcome] || "Decided") : c.status}</span>
          {!hasJudge && <span className="text-[10px] font-bold text-red-400">⚠ No judge</span>}
          {!hasProsecutor && <span className="text-[10px] font-bold text-red-400">⚠ No prosecutor</span>}
        </button>
        {isOpen && (
          <div className="border-t border-zinc-800 px-4 py-4 space-y-4">
            <div className="grid gap-2 text-xs sm:grid-cols-2">
              <div><span className="text-zinc-500">Defendant:</span> <span className="text-zinc-200 ml-1">{c.defendantName}</span></div>
              <div><span className="text-zinc-500">Filed by:</span> <span className="text-zinc-200 ml-1">{c.createdByName || "-"} · {fmt(c.createdAt)}</span></div>
              <div><span className="text-zinc-500">Judge:</span> <span className="text-zinc-200 ml-1">{c.judgeName || "Unassigned"}</span></div>
              <div><span className="text-zinc-500">Lawyer:</span> <span className="text-zinc-200 ml-1">{c.lawyerName || "Unassigned"}</span></div>
              {c.prosecutorName && <div><span className="text-zinc-500">Prosecutor:</span> <span className="text-zinc-200 ml-1">{c.prosecutorName}</span></div>}
              {c.hearingAt && <div><span className="text-zinc-500">Hearing:</span> <span className="text-zinc-200 ml-1">{fmt(c.hearingAt)}</span></div>}
            {c.hearingAt && <button onClick={() => openHearing(c)} disabled={busyId === c._id} className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600/80 hover:bg-amber-500 text-white text-[11px] font-bold disabled:opacity-50"><Gavel size={13} /> Call case to order</button>}
            </div>
            {presideCaseIds.includes(c._id) && <PriorCourtHistory caseId={c._id} />}
            {decided && c.verdict && (
              <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/25 px-4 py-3 text-xs text-zinc-200">
                <span className="font-bold text-emerald-300">{OUTCOME_LABEL[c.verdict.outcome] || c.verdict.outcome}</span>
                {c.verdict.sentenceMinutes ? ` · ${c.verdict.sentenceMinutes}m jail` : ""}
                {c.verdict.fineAmount ? ` · $${Number(c.verdict.fineAmount).toLocaleString()} fine` : ""}
              </div>
            )}
            {!decided && staffView && (
              <div className="space-y-4 rounded-lg border border-zinc-700 bg-zinc-900/40 p-4">
                <h4 className="text-zinc-200 text-xs font-bold tracking-widest uppercase" >Assign court team (required before hearing)</h4>
                {people && people.judges.length === 0 && <p className="rounded-lg border border-amber-500/25 bg-amber-500/[0.05] p-2 text-[11px] text-amber-800">No Judge job is approved yet. Have the person apply for the civilian Judge job on <a href="/licenses" className="font-bold underline">Licenses</a>, then approve the application; they will appear here.</p>}
                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[160px]">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1">Judge *</label>
                    <Select className={INPUT} value={assignSel[c._id]?.judgeId ?? c.judgeId ?? ""} onChange={(v) => setAssignSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), judgeId: v } }))}>
                      <option value="">Unassigned</option>
                      {(people?.judges || []).map((p) => <option key={p.discordId} value={p.discordId}>{p.name}</option>)}
                    </Select>
                  </div>
                  <div className="flex-1 min-w-[160px]">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1">Lawyer</label>
                    <Select className={INPUT} value={assignSel[c._id]?.lawyerId ?? c.lawyerId ?? ""} onChange={(v) => setAssignSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), lawyerId: v } }))}>
                      <option value="">Unassigned</option>
                      {(people?.lawyers || []).map((p) => <option key={p.discordId} value={p.discordId}>{p.name}</option>)}
                    </Select>
                  </div>
                  <div className="flex-1 min-w-[160px]">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1">Prosecutor *</label>
                    <Select className={INPUT} value={assignSel[c._id]?.prosecutorId ?? c.prosecutorId ?? ""} onChange={(v) => setAssignSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), prosecutorId: v } }))}>
                      <option value="">Unassigned</option>
                      {(people?.prosecutors || []).map((p) => <option key={p.discordId} value={p.discordId}>{p.name}</option>)}
                    </Select>
                  </div>
                  <button onClick={() => applyAssign(c)} disabled={busyId === c._id} className={BTN_SM}><UserCheck size={13} /> Assign</button>
                </div>
                {!hasJudge && <p className="text-red-700 text-[11px]">A judge must be assigned before a hearing can be scheduled.</p>}
                {!hasProsecutor && <p className="text-red-700 text-[11px]">A prosecutor must be assigned before a hearing can be scheduled.</p>}
                {presideCaseIds.includes(c._id) && <>
                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[200px]">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1">Hearing date &amp; time</label>
                    <input type="datetime-local" className={INPUT} value={hearingSel[c._id] || ""} onChange={(e) => setHearingSel((m) => ({ ...m, [c._id]: e.target.value }))} />
                  </div>
                  <button onClick={() => setHearing(c, false)} disabled={busyId === c._id} className={BTN_SM}>Set hearing (auto-starts session)</button>
                  {c.hearingAt && <button onClick={() => setHearing(c, true)} disabled={busyId === c._id} className={BTN_GHOST}>Clear</button>}
                </div>
                {c.inSession && <div className="space-y-2 rounded-lg border border-emerald-500/25 bg-emerald-500/[0.04] p-3"><h4 className="text-[11px] font-bold uppercase tracking-widest text-emerald-300">Court is in session · verdict</h4>
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Select className={`${INPUT} max-w-[160px]`} value={verdictSel[c._id]?.outcome || "guilty"} onChange={(v) => setVerdictSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), outcome: v } }))}>
                      <option value="guilty">Guilty</option>
                      <option value="not_guilty">Not guilty</option>
                      <option value="dismissed">Dismissed</option>
                    </Select>
                    <input className={`${INPUT} max-w-[120px]`} inputMode="numeric" placeholder="Jail (min)" value={verdictSel[c._id]?.sentenceMinutes || ""} onChange={(e) => setVerdictSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), sentenceMinutes: e.target.value.replace(/[^\d]/g, "") } }))} />
                    <input className={`${INPUT} max-w-[120px]`} inputMode="numeric" placeholder="Fine ($)" value={verdictSel[c._id]?.fineAmount || ""} onChange={(e) => setVerdictSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), fineAmount: e.target.value.replace(/[^\d]/g, "") } }))} />
                    <input className={`${INPUT} max-w-[120px]`} inputMode="numeric" placeholder="License pts" value={verdictSel[c._id]?.licensePoints || ""} onChange={(e) => setVerdictSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), licensePoints: e.target.value.replace(/[^\d]/g, "") } }))} />
                  </div>
                  <input className={INPUT} placeholder="Verdict note (optional)" value={verdictSel[c._id]?.note || ""} onChange={(e) => setVerdictSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), note: e.target.value } }))} />
                  <button onClick={() => recordVerdict(c)} disabled={busyId === c._id} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-xs font-bold">Record verdict</button>
                </div>
                </div>}
                </>}
              </div>
            )}
            <div>
              <h4 className="text-zinc-300 text-xs font-bold mb-2 tracking-widest uppercase" >Evidence ({(c.evidence || []).length})</h4>
              {(c.evidence || []).length === 0 ? <p className="text-zinc-600 text-xs italic">No evidence attached.</p> : (
                <div className="space-y-1">
                  {(c.evidence || []).map((e, i) => (
                    <div key={i} className="flex flex-wrap items-center gap-2 bg-zinc-900/40 border border-zinc-800 rounded-lg px-3 py-2 text-xs">
                      <span className={`text-[10px] font-bold uppercase rounded-full border px-1.5 py-0.5 ${SIDE_PILL[e.side] || SIDE_PILL.court}`}>{e.side}</span>
                      <a href={e.url} target="_blank" rel="noopener noreferrer" className="text-amber-300 font-semibold hover:underline break-all">{e.label || "Evidence link"}</a>
                      <span className="text-zinc-500 ml-auto shrink-0 text-[10px]">{e.byName || ""} · {fmt(e.at)}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-2 mt-2">
                <input className={`${INPUT} flex-1 min-w-[200px]`} placeholder="https:// evidence link..." value={evDraft[c._id]?.url || ""} onChange={(e) => setEvDraft((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), url: e.target.value } }))} />
                <input className={`${INPUT} max-w-[180px]`} placeholder="Label" value={evDraft[c._id]?.label || ""} onChange={(e) => setEvDraft((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), label: e.target.value } }))} />
                <button onClick={() => addEvidence(c)} disabled={busyId === c._id} className={BTN_SM}>Add link</button>
              </div>
            </div>
            <div>
              <h4 className="text-zinc-300 text-xs font-bold mb-2 tracking-widest uppercase" >Victim statements ({(c.victimStatements || []).length})</h4>
              {(c.victimStatements || []).length === 0 ? <p className="text-zinc-600 text-xs italic">No victim statements.</p> : (
                <div className="space-y-1">
                  {(c.victimStatements || []).map((v, i) => (
                    <div key={i} className="bg-zinc-900/40 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200">
                      <p>{v.text}</p>
                      <p className="text-zinc-500 text-[10px] mt-1">{v.byName || ""} · {fmt(v.at)}</p>
                    </div>
                  ))}
                </div>
              )}
              <button onClick={() => addVictimStatement(c)} disabled={busyId === c._id} className={`${BTN_GHOST} mt-2`}>Add victim statement</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  const groupSection = (title, list, empty) => (
    <div className="space-y-2">
      <h3 className="text-zinc-300 text-xs font-bold tracking-widest uppercase" >{title} ({list.length})</h3>
      {list.length === 0 ? <p className="text-zinc-600 text-xs italic">{empty}</p> : list.map(caseCard)}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-zinc-100 font-bold text-sm tracking-widest uppercase flex items-center gap-2" ><Briefcase size={16} className="text-amber-400" /> Court cases</h2>
        <button onClick={() => setCreateOpen((v) => !v)} className={BTN_SM}>
          {createOpen ? <X size={13} /> : <Plus size={13} />} {createOpen ? "Close" : "File case"}
        </button>
      </div>
      <div className="rounded-lg border border-amber-500/25 bg-amber-500/[0.05] px-3 py-2 text-[11px] text-zinc-300">
        Court roster: {people ? `${people.judges.length} judge(s), ${people.prosecutors.length} DA staff, ${people.lawyers.length} lawyer(s)` : "loading"}. Assignments are made on each case below. <a href="/licenses" className="font-bold text-amber-300 underline">Apply or approve civilian court jobs in Licenses</a>.
      </div>
      <div className="flex flex-wrap gap-2">
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search case number, defendant, judge, or charge" className={`${INPUT} min-w-[240px] flex-1`} />
        <Select value={statusFilter} onChange={setStatusFilter} className={`${INPUT} w-auto min-w-[140px]`}><option value="all">All statuses</option><option value="filed">Filed</option><option value="scheduled">Scheduled</option><option value="in_hearing">In hearing</option><option value="deliberating">Deliberating</option><option value="decided">Decided</option></Select>
      </div>
      {createOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm" onMouseDown={(e) => { if (e.target === e.currentTarget) setCreateOpen(false); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="file-case-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/10 bg-zinc-900 shadow-2xl shadow-black/60">
          <header className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-zinc-900/95 px-5 py-4 backdrop-blur">
            <div><h3 id="file-case-title" className="font-bold text-white">File a court case</h3><p className="mt-1 text-xs text-zinc-400">Create a case record for this division.</p></div>
            <button type="button" onClick={() => setCreateOpen(false)} aria-label="Close case filing" className="rounded-lg border border-white/10 bg-white/5 p-2 text-zinc-300 hover:bg-white/10"><X size={16} /></button>
          </header>
          <div className="space-y-3 p-5">
          <div className="grid gap-2 sm:grid-cols-2">
            <Select className="w-full" buttonClassName="!bg-zinc-900/60 !border-zinc-700 !rounded-lg !px-3 !py-2.5 focus:!border-amber-500/60" value={draft.defendantName} onChange={(value) => { const c = characters.find((x) => x.name === value); setDraft((d) => ({ ...d, defendantName: value, robloxId: c?.robloxUsername || "" })); }} placeholder="Select defendant (CAD character) *">
              <option value="">Select defendant (CAD character) *</option>
              {characters.map((c) => <option key={c.discordId + c.name} value={c.name}>{c.label || c.name}</option>)}
            </Select>
            <input className={INPUT} placeholder="Defendant Roblox username (optional)" value={draft.robloxId} onChange={(e) => setDraft((d) => ({ ...d, robloxId: e.target.value }))} />
          </div>
          <input className={INPUT} list="arkansas-court-charge-suggestions" placeholder="Arkansas charges — comma separated; type to see statute suggestions" value={draft.charges} onChange={(e) => setDraft((d) => ({ ...d, charges: e.target.value }))} />
          <datalist id="arkansas-court-charge-suggestions">{CHARGE_SUGGESTIONS.map((charge) => <option key={charge} value={charge} />)}</datalist>
          <p className="text-[11px] text-zinc-500">Charge names link to Arkansas Code sections. The exact offense and grading depend on facts; use the current code and your server’s RP sentencing rules. <a href={ARKANSAS_CODE_SOURCE} target="_blank" rel="noopener noreferrer" className="font-bold text-amber-300 underline">Arkansas Legislature code reference</a>.</p>
          <input className={INPUT} placeholder="Summary / arrest notes (optional)" value={draft.reason} onChange={(e) => setDraft((d) => ({ ...d, reason: e.target.value }))} />
          <div className="flex justify-end gap-2 border-t border-white/10 pt-4"><button type="button" onClick={() => setCreateOpen(false)} className={BTN_GHOST}>Cancel</button><button onClick={createCase} className={BTN_SM}>File case</button></div>
          </div>
        </section>
        </div>
      )}
      {loading ? (
        <p className="text-zinc-500 text-sm italic">Loading cases...</p>
      ) : (
        <>
          {cases.length === 0 && <p className="text-zinc-500 text-sm italic">{staffView ? "No cases match this docket and filter. New filings will appear here." : "You do not have a case on this docket. File a case or contact court staff if you need access."}</p>}
          {cases.length > 0 && <>{groupSection("Upcoming hearings", groups.upcoming, "No hearings scheduled.")}
          {groupSection("Open cases", groups.open, "No open cases.")}
          {groupSection("Decided", groups.decided, "Nothing decided yet.")}</>}
        </>
      )}
    </div>
  );
}
