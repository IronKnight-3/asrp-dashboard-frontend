"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Scale, Gavel, Plus, ChevronDown, ChevronRight, FileText, DollarSign, User, Calendar, Check, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction } from "@/lib/dialog";

import Select from "@/components/Select";
const INPUT = "w-full bg-zinc-900/60 border border-zinc-700 rounded-lg px-3 py-2.5 text-white text-sm focus:outline-none focus:border-amber-500/60 placeholder:text-zinc-500";
const BTN_SM = "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-600/80 hover:bg-amber-500 text-white text-[11px] font-bold transition disabled:opacity-50";
const BTN_GHOST = "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-zinc-700 text-zinc-200 text-[11px] font-bold transition disabled:opacity-50";

const fmt = (d) => (d ? new Date(d).toLocaleString() : "-");
const STATUS_PILL = {
  filed: "bg-white/5 text-zinc-300 border-zinc-700",
  scheduled: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  decided: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  settled: "bg-sky-500/15 text-sky-300 border-sky-500/30",
};
const OUTCOME_LABEL = { plaintiff_wins: "Plaintiff wins", defendant_wins: "Defendant wins", settled: "Settled", dismissed: "Dismissed" };

export default function CivilCourt({ division }) {
  const [cases, setCases] = useState([]);
  const [staffView, setStaffView] = useState(false);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [people, setPeople] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [draft, setDraft] = useState({ plaintiffName: "", defendantName: "", claim: "", damages: "", reason: "" });
  const [evDraft, setEvDraft] = useState({});
  const [assignSel, setAssignSel] = useState({});
  const [hearingSel, setHearingSel] = useState({});
  const [verdictSel, setVerdictSel] = useState({});
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/cad/civil-cases?division=${division}`);
      if (res.status === 404) { setCases([]); setStaffView(false); return; }
      const d = await res.json().catch(() => ({}));
      if (d.error) throw new Error(d.error);
      setCases(Array.isArray(d.cases) ? d.cases : []);
      setStaffView(!!d.staffView);
    } catch {
      setCases([]);
      setStaffView(false);
    } finally {
      setLoading(false);
    }
  }, [division]);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(["court"], load, 30000);
  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch(`/api/cad/court/people?division=${division}`);
        const d = await res.json().catch(() => ({}));
        if (d.error) throw new Error(d.error);
        setPeople({ judges: d.judges || [], lawyers: d.lawyers || [] });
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
      if (c.status === "decided" || c.status === "settled" || c.status === "dismissed") decided.push(c);
      else if (c.hearingAt && new Date(c.hearingAt).getTime() >= now) upcoming.push(c);
      else open.push(c);
    }
    upcoming.sort((a, b) => new Date(a.hearingAt) - new Date(b.hearingAt));
    decided.sort((a, b) => new Date(b.decidedAt || b.updatedAt) - new Date(a.decidedAt || a.updatedAt));
    return { upcoming, open, decided };
  }, [cases]);

  async function createCase() {
    if (!draft.plaintiffName.trim()) return notify("Plaintiff name is required.", "error");
    if (!draft.defendantName.trim()) return notify("Defendant name is required.", "error");
    if (!draft.claim.trim()) return notify("Claim/reason is required.", "error");
    try {
      const res = await apiFetch("/api/cad/civil-cases", { method: "POST", body: JSON.stringify({ division, plaintiffName: draft.plaintiffName.trim(), defendantName: draft.defendantName.trim(), claim: draft.claim.trim(), damages: Number(draft.damages) || 0, reason: draft.reason.trim() }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify(`Civil case ${d.case?.caseNumber || ""} filed.`);
      setDraft({ plaintiffName: "", defendantName: "", claim: "", damages: "", reason: "" });
      setCreateOpen(false);
      load();
    } catch (e) { notify(e.message || "Could not file the case.", "error"); }
  }

  async function addEvidence(c) {
    const draftEv = evDraft[c._id] || {};
    if (!/^https:\/\//i.test(String(draftEv.url || "").trim())) return notify("Evidence must be an https link.", "error");
    setBusyId(c._id);
    try {
      const res = await apiFetch(`/api/cad/civil-cases/${c._id}/evidence`, { method: "POST", body: JSON.stringify({ url: draftEv.url.trim(), label: draftEv.label || "" }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Evidence added to the case file.");
      setEvDraft((m) => ({ ...m, [c._id]: { url: "", label: "" } }));
      load();
    } catch (e) { notify(e.message || "Could not add evidence.", "error"); } finally { setBusyId(""); }
  }

  async function applyAssign(c) {
    const sel = assignSel[c._id] || {};
    setBusyId(c._id);
    try {
      const res = await apiFetch(`/api/cad/civil-cases/${c._id}/assign`, { method: "PATCH", body: JSON.stringify({ judgeId: sel.judgeId ?? c.judgeId ?? "", lawyerId: sel.lawyerId ?? c.lawyerId ?? "" }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Assignments updated - judge gets a DM.");
      load();
    } catch (e) { notify(e.message || "Assignment failed.", "error"); } finally { setBusyId(""); }
  }

  async function setHearing(c, clear) {
    const v = clear ? null : hearingSel[c._id];
    if (!clear && !v) return notify("Pick a hearing date/time first.", "error");
    setBusyId(c._id);
    try {
      const res = await apiFetch(`/api/cad/civil-cases/${c._id}/hearing`, { method: "PATCH", body: JSON.stringify({ hearingAt: v ? new Date(v).toISOString() : null }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify(clear ? "Hearing cleared." : "Hearing set - parties get a DM.");
      load();
    } catch (e) { notify(e.message || "Hearing update failed.", "error"); } finally { setBusyId(""); }
  }

  async function recordVerdict(c) {
    const s = verdictSel[c._id] || {};
    const outcome = s.outcome || "plaintiff_wins";
    const parts = [];
    if (Number(s.damages) > 0) parts.push(`$${Number(s.damages).toLocaleString()} damages`);
    if (s.note) parts.push(s.note);
    const ok = await confirmAction({
      title: `Verdict - ${c.plaintiffName} v. ${c.defendantName}?`,
      message: `${OUTCOME_LABEL[outcome] || outcome}${parts.length ? ` (${parts.join(", ")})` : ""}. This applies immediately.`,
      confirmText: "Record verdict",
    });
    if (!ok) return;
    setBusyId(c._id);
    try {
      const res = await apiFetch(`/api/cad/civil-cases/${c._id}/verdict`, {
        method: "PATCH",
        body: JSON.stringify({
          outcome,
          damages: Number(s.damages) || 0,
          note: s.note || "",
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify(`Verdict recorded: ${OUTCOME_LABEL[outcome] || outcome}.`);
      load();
    } catch (e) { notify(e.message || "Verdict failed.", "error"); } finally { setBusyId(""); }
  }

  function caseCard(c) {
    const isOpen = expanded === c._id;
    const decided = c.status === "decided" || c.status === "settled" || c.status === "dismissed";
    const overdue = !decided && c.hearingAt && new Date(c.hearingAt).getTime() < Date.now();
    return (
      <div key={c._id} className="bg-zinc-900/40 border border-zinc-700 rounded-xl overflow-hidden">
        <button onClick={() => setExpanded(isOpen ? null : c._id)} className="w-full flex flex-wrap items-center gap-2 px-3.5 py-2.5 text-left hover:bg-white/[0.03] transition">
          {isOpen ? <ChevronDown size={15} className="text-zinc-500 shrink-0" /> : <ChevronRight size={15} className="text-zinc-500 shrink-0" />}
          <span className="min-w-0 flex-1">
            <span className="text-white text-sm font-extrabold">{c.caseNumber || "Civil Case"} · {c.plaintiffName} v. {c.defendantName}</span>
            <span className="block text-zinc-500 text-[11px] truncate">
              {c.claim || "No claim listed"}
              {c.judgeName ? ` · Judge ${c.judgeName}` : ""}{c.lawyerName ? ` · Lawyer ${c.lawyerName}` : ""}
            </span>
          </span>
          {c.hearingAt && !decided && (
            <span className={`text-[11px] font-bold flex items-center gap-1 ${overdue ? "text-rose-300" : "text-amber-300"}`}>
              <Scale size={12} /> {fmt(c.hearingAt)}{overdue ? " (overdue)" : ""}
            </span>
          )}
          <span className={`text-[10px] font-bold uppercase rounded-full border px-1.5 py-0.5 ${(STATUS_PILL[c.status] || STATUS_PILL.filed)}`}>
            {decided ? (OUTCOME_LABEL[c.verdict?.outcome] || "Decided") : c.status}
          </span>
        </button>

        {isOpen && (
          <div className="border-t border-zinc-700 px-3.5 py-3 space-y-3">
            <div className="grid gap-2 text-xs sm:grid-cols-2">
              <div><span className="text-zinc-500 font-bold">Plaintiff:</span> <span className="text-zinc-200">{c.plaintiffName}</span></div>
              <div><span className="text-zinc-500 font-bold">Defendant:</span> <span className="text-zinc-200">{c.defendantName}</span></div>
              <div><span className="text-zinc-500 font-bold">Filed by:</span> <span className="text-zinc-200">{c.createdByName || "-"} · {fmt(c.createdAt)}</span></div>
              <div><span className="text-zinc-500 font-bold">Judge:</span> <span className="text-zinc-200">{c.judgeName || "Unassigned"}</span></div>
              <div><span className="text-zinc-500 font-bold">Lawyer:</span> <span className="text-zinc-200">{c.lawyerName || "Unassigned"}</span></div>
              {c.hearingAt && <div><span className="text-zinc-500 font-bold">Hearing:</span> <span className="text-zinc-200">{fmt(c.hearingAt)}</span></div>}
              {c.claim && <div className="sm:col-span-2"><span className="text-zinc-500 font-bold">Claim:</span> <span className="text-zinc-200">{c.claim}</span></div>}
              {c.damagesSought && <div><span className="text-zinc-500 font-bold">Damages sought:</span> <span className="text-zinc-200">${Number(c.damagesSought).toLocaleString()}</span></div>}
              {c.reason && <div className="sm:col-span-2"><span className="text-zinc-500 font-bold">Summary:</span> <span className="text-zinc-200">{c.reason}</span></div>}
            </div>

            {decided && c.verdict && (
              <div className="rounded-lg bg-zinc-900/40 border border-emerald-500/25 px-3 py-2 text-xs text-zinc-200">
                <span className="font-extrabold text-emerald-300">{OUTCOME_LABEL[c.verdict.outcome] || c.verdict.outcome}</span>
                {c.verdict.damages ? ` · $${Number(c.verdict.damages).toLocaleString()} damages` : ""}
                {c.verdict.note ? ` · ${c.verdict.note}` : ""}
              </div>
            )}

            {!decided && staffView && (
              <div className="space-y-2">
                {people && (
                  <div className="flex flex-wrap gap-2 items-center">
                    <Select value={assignSel[c._id]?.judgeId ?? c.judgeId ?? ""} onChange={(v) => setAssignSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), judgeId: v } }))} className={`${INPUT} !w-auto min-w-[140px]`}>
                      <option value="">Judge (none)</option>
                      {people.judges.map((j) => <option key={j.discordId} value={j.discordId}>{j.name}</option>)}
                    </Select>
                    <Select value={assignSel[c._id]?.lawyerId ?? c.lawyerId ?? ""} onChange={(v) => setAssignSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), lawyerId: v } }))} className={`${INPUT} !w-auto min-w-[140px]`}>
                      <option value="">Lawyer (none)</option>
                      {people.lawyers.map((l) => <option key={l.discordId} value={l.discordId}>{l.name}</option>)}
                    </Select>
                    <button onClick={() => applyAssign(c)} disabled={busyId === c._id} className={BTN_SM}>Apply</button>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 items-center">
                  <input type="datetime-local" value={hearingSel[c._id] ?? (c.hearingAt ? new Date(c.hearingAt).toISOString().slice(0, 16) : "")} onChange={(e) => setHearingSel((m) => ({ ...m, [c._id]: e.target.value }))} className={`${INPUT} !w-auto`} />
                  <button onClick={() => setHearing(c, false)} disabled={busyId === c._id} className={BTN_SM}>Set hearing</button>
                  {c.hearingAt && <button onClick={() => setHearing(c, true)} disabled={busyId === c._id} className={BTN_GHOST}>Clear</button>}
                </div>

                <div className="flex flex-wrap gap-2 items-center">
                  <input value={(evDraft[c._id] || {}).url || ""} onChange={(e) => setEvDraft((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), url: e.target.value } }))} placeholder="Evidence URL (https://...)" className={`${INPUT} flex-1 min-w-[180px]`} />
                  <input value={(evDraft[c._id] || {}).label || ""} onChange={(e) => setEvDraft((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), label: e.target.value } }))} placeholder="Label" className={`${INPUT} !w-auto min-w-[100px]`} />
                  <button onClick={() => addEvidence(c)} disabled={busyId === c._id} className={BTN_SM}>Add evidence</button>
                </div>
                {(c.evidence || []).length > 0 && (
                  <div className="space-y-1">
                    {c.evidence.map((e, i) => (
                      <a key={i} href={e.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[11px] text-amber-300 hover:text-amber-200">
                        <FileText size={12} /> {e.label || e.url}
                      </a>
                    ))}
                  </div>
                )}

                <div className="space-y-2 pt-2 border-t border-zinc-700">
                  <p className="text-white text-xs font-extrabold">Record verdict</p>
                  <div className="flex flex-wrap gap-2 items-center">
                    <Select value={(verdictSel[c._id] || {}).outcome || "plaintiff_wins"} onChange={(v) => setVerdictSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), outcome: v } }))} className={`${INPUT} !w-auto`}>
                      <option value="plaintiff_wins">Plaintiff wins</option>
                      <option value="defendant_wins">Defendant wins</option>
                      <option value="settled">Settled</option>
                      <option value="dismissed">Dismissed</option>
                    </Select>
                    <input type="number" value={(verdictSel[c._id] || {}).damages || ""} onChange={(e) => setVerdictSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), damages: e.target.value } }))} placeholder="Damages ($)" className={`${INPUT} !w-auto min-w-[100px]`} />
                    <input value={(verdictSel[c._id] || {}).note || ""} onChange={(e) => setVerdictSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), note: e.target.value } }))} placeholder="Note" className={`${INPUT} flex-1 min-w-[120px]`} />
                    <button onClick={() => recordVerdict(c)} disabled={busyId === c._id} className={BTN_SM}>Record verdict</button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h3 className="text-white text-sm font-extrabold flex items-center gap-2"><Scale size={16} className="text-amber-400" /> Civil cases ({cases.length})</h3>
        <button onClick={() => setCreateOpen((v) => !v)} className={BTN_SM}><Plus size={14} /> File a civil case</button>
      </div>

      {createOpen && (
        <div className="bg-zinc-900/40 border border-zinc-700 rounded-xl p-3 space-y-2">
          <div className="grid gap-2 sm:grid-cols-2">
            <input value={draft.plaintiffName} onChange={(e) => setDraft((d) => ({ ...d, plaintiffName: e.target.value }))} placeholder="Plaintiff name" className={INPUT} />
            <input value={draft.defendantName} onChange={(e) => setDraft((d) => ({ ...d, defendantName: e.target.value }))} placeholder="Defendant name" className={INPUT} />
          </div>
          <input value={draft.claim} onChange={(e) => setDraft((d) => ({ ...d, claim: e.target.value }))} placeholder="Claim (e.g., breach of contract, property damage)" className={INPUT} />
          <div className="grid gap-2 sm:grid-cols-2">
            <input type="number" value={draft.damages} onChange={(e) => setDraft((d) => ({ ...d, damages: e.target.value }))} placeholder="Damages sought ($)" className={INPUT} />
            <input value={draft.reason} onChange={(e) => setDraft((d) => ({ ...d, reason: e.target.value }))} placeholder="Summary / details" className={INPUT} />
          </div>
          <div className="flex gap-2">
            <button onClick={createCase} className={BTN_SM}>File case</button>
            <button onClick={() => setCreateOpen(false)} className={BTN_GHOST}>Cancel</button>
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-zinc-500 text-sm italic">Loading civil cases...</p>
      ) : cases.length === 0 ? (
        <p className="text-zinc-500 text-sm italic">No civil cases filed yet. Click "File a civil case" to start one. (Note: API endpoints need to be set up on the backend.)</p>
      ) : (
        <div className="space-y-2">
          {groups.upcoming.length > 0 && (
            <div className="space-y-1">
              <p className="text-[10px] font-extrabold tracking-widest text-amber-300">UPCOMING HEARINGS ({groups.upcoming.length})</p>
              {groups.upcoming.map(caseCard)}
            </div>
          )}
          {groups.open.length > 0 && (
            <div className="space-y-1">
              <p className="text-[10px] font-extrabold tracking-widest text-zinc-400">OPEN CASES ({groups.open.length})</p>
              {groups.open.map(caseCard)}
            </div>
          )}
          {groups.decided.length > 0 && (
            <div className="space-y-1">
              <p className="text-[10px] font-extrabold tracking-widest text-emerald-300">DECIDED ({groups.decided.length})</p>
              {groups.decided.map(caseCard)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
