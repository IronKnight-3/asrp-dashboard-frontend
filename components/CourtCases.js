"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Briefcase, ChevronDown, ChevronRight, ExternalLink, Paperclip, Plus, Scale, UserCheck, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh, useRealtime } from "@/lib/realtime";
import { notify, confirmAction } from "@/lib/dialog";

import Select from "@/components/Select";
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-rose-500/50 placeholder:text-zinc-600";
const BTN_SM = "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-violet-600/80 hover:bg-violet-500 text-white text-[11px] font-bold transition disabled:opacity-50";
const BTN_GHOST = "inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 text-[11px] font-bold transition disabled:opacity-50";

const fmt = (d) => (d ? new Date(d).toLocaleString() : "-");
const STATUS_PILL = {
  filed: "bg-white/5 text-zinc-300 border-white/10",
  scheduled: "bg-violet-500/15 text-violet-300 border-violet-500/30",
  decided: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
};
const SIDE_PILL = {
  prosecution: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  defense: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  court: "bg-violet-500/15 text-violet-300 border-violet-500/30",
};
const OUTCOME_LABEL = { guilty: "Guilty", not_guilty: "Not guilty", dismissed: "Dismissed" };

export default function CourtCases({ division }) {
  const [cases, setCases] = useState([]);
  const [staffView, setStaffView] = useState(false);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [benchView, setBenchView] = useState(false);
  const [benchCaseId, setBenchCaseId] = useState(null);
  const [verdictModal, setVerdictModal] = useState(null);
  const [pendingVerdictId, setPendingVerdictId] = useState(null);
  const [people, setPeople] = useState(null);
  const [characters, setCharacters] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [draft, setDraft] = useState({ defendantName: "", robloxId: "", charges: "", reason: "" });
  const [evDraft, setEvDraft] = useState({});
  const [pleaDraft, setPleaDraft] = useState({});
  const [assignSel, setAssignSel] = useState({});
  const [hearingSel, setHearingSel] = useState({});
  const [verdictSel, setVerdictSel] = useState({});
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/cad/cases?division=${division}`);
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
  useRealtime(["court"], (m) => {
    if (m && m.verdictCaseId) setPendingVerdictId(m.verdictCaseId);
  });
  useEffect(() => {
    if (!pendingVerdictId) return;
    const c = (cases || []).find((x) => x._id === pendingVerdictId);
    if (c && c.verdict) { setVerdictModal({ ...c, verdict: c.verdict }); setPendingVerdictId(null); }
  }, [cases, pendingVerdictId]);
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
        const res = await apiFetch(`/api/cad/court/people?division=`);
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
    decided.sort((a, b) => new Date(b.decidedAt || b.updatedAt) - new Date(a.decidedAt || a.updatedAt));
    return { upcoming, open, decided };
  }, [cases]);

  async function createCase() {
    if (!draft.defendantName.trim()) return notify("Defendant name is required.", "error");
    try {
      const res = await apiFetch("/api/cad/cases", { method: "POST", body: JSON.stringify({ division, defendantName: draft.defendantName.trim(), robloxId: draft.robloxId.trim(), charges: draft.charges, reason: draft.reason.trim() }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify(`Case ${d.case?.caseNumber || ""} filed for ${draft.defendantName.trim()}.`);
      setDraft({ defendantName: "", robloxId: "", charges: "", reason: "" });
      setCreateOpen(false);
      load();
    } catch (e) { notify(e.message || "Could not file the case.", "error"); }
  }

  async function addEvidence(c) {
    const draftEv = evDraft[c._id] || {};
    if (!/^https:\/\//i.test(String(draftEv.url || "").trim())) return notify("Evidence must be an https link.", "error");
    setBusyId(c._id);
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/evidence`, { method: "POST", body: JSON.stringify({ url: draftEv.url.trim(), label: draftEv.label || "" }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Evidence added to the case file.");
      setEvDraft((m) => ({ ...m, [c._id]: { url: "", label: "" } }));
      load();
    } catch (e) { notify(e.message || "Could not add evidence.", "error"); } finally { setBusyId(""); }
  }

  async function uploadEvidenceFile(c, file) {
    if (!file) return;
    setBusyId(c._id);
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result);
        r.onerror = reject;
        r.readAsDataURL(file);
      });
      const res = await apiFetch(`/api/cad/cases/${c._id}/evidence/upload`, { method: "POST", body: JSON.stringify({ dataUrl, label: file.name }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("File uploaded to the case file.");
      load();
    } catch (e) { notify(e.message || "Upload failed.", "error"); } finally { setBusyId(""); }
  }

  async function applyAssign(c) {
    const sel = assignSel[c._id] || {};
    setBusyId(c._id);
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/assign`, { method: "PATCH", body: JSON.stringify({ judgeId: sel.judgeId ?? c.judgeId ?? "", lawyerId: sel.lawyerId ?? c.lawyerId ?? "", prosecutorId: sel.prosecutorId ?? c.prosecutorId ?? "" }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Assignments updated - judge and lawyer get a DM.");
      load();
    } catch (e) { notify(e.message || "Assignment failed.", "error"); } finally { setBusyId(""); }
  }

  async function setHearing(c, clear) {
    const v = clear ? null : hearingSel[c._id];
    if (!clear && !v) return notify("Pick a hearing date/time first.", "error");
    setBusyId(c._id);
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/hearing`, { method: "PATCH", body: JSON.stringify({ hearingAt: v ? new Date(v).toISOString() : null }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify(clear ? "Hearing cleared." : `Hearing set - ${c.defendantName} gets a DM.`);
      if (!clear) { try { localStorage.setItem("aksrp-court-session", "1"); } catch {} }
      load();
    } catch (e) { notify(e.message || "Hearing update failed.", "error"); } finally { setBusyId(""); }
  }

  async function startHearing(c) {
    setBusyId(c._id);
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/hearing/start`, { method: "PATCH" });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      try { localStorage.setItem("aksrp-court-session", "1"); } catch {}
      notify(`Hearing started for ${c.defendantName}.`);
      load();
    } catch (e) { notify(e.message || "Failed to start hearing.", "error"); } finally { setBusyId(""); }
  }

  async function offerPlea(c) {
    const d = pleaDraft[c._id] || {};
    if (!d.charge) return notify("Enter a charge for the plea.", "error");
    setBusyId(c._id);
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/plea`, { method: "POST", body: JSON.stringify({ charge: d.charge, sentenceMinutes: Number(d.sentenceMinutes) || 0, fineAmount: Number(d.fineAmount) || 0 }) });
      const data = await res.json().catch(() => ({}));
      if (data.error) return notify(data.error, "error");
      notify("Plea deal offered to the defendant.");
      setPleaDraft((m) => ({ ...m, [c._id]: {} }));
      load();
    } catch (e) { notify(e.message || "Failed to offer plea.", "error"); } finally { setBusyId(""); }
  }

  async function recordVerdict(c) {
    const s = verdictSel[c._id] || {};
    const outcome = s.outcome || "guilty";
    const parts = [];
    if (outcome === "guilty") {
      if (Number(s.sentenceMinutes) > 0) parts.push(`${s.sentenceMinutes} minute(s) jail`);
      if (Number(s.fineAmount) > 0) parts.push(`$${Number(s.fineAmount).toLocaleString()} fine`);
      if (Number(s.licensePoints) > 0) parts.push(`+${s.licensePoints} license points`);
    }
    const ok = await confirmAction({
      title: `Verdict - ${c.defendantName}?`,
      message: `${OUTCOME_LABEL[outcome] || outcome}${parts.length ? ` (${parts.join(", ")})` : ""}. This applies immediately and cannot be undone here.`,
      confirmText: "Record verdict",
      danger: outcome === "guilty",
    });
    if (!ok) return;
    setBusyId(c._id);
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/verdict`, {
        method: "PATCH",
        body: JSON.stringify({
          outcome,
          sentenceMinutes: Number(s.sentenceMinutes) || 0,
          fineAmount: Number(s.fineAmount) || 0,
          licensePoints: Number(s.licensePoints) || 0,
          note: s.note || "",
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      const a = d.applied || {};
      const appliedBits = [
        a.sentenceId ? "jail sentence started" : "",
        a.fineLedgerId ? "fine added to ledger" : "",
        a.licensePointsApplied ? `+${a.licensePointsApplied} license point(s)` : "",
      ].filter(Boolean);
      notify(`Verdict recorded${appliedBits.length ? ` - ${appliedBits.join(", ")}` : "."}`);
      setVerdictModal({ ...c, verdict: { outcome, sentenceMinutes: Number(s.sentenceMinutes) || 0, fineAmount: Number(s.fineAmount) || 0, licensePoints: Number(s.licensePoints) || 0, note: s.note || "" } });
      load();
    } catch (e) { notify(e.message || "Verdict failed.", "error"); } finally { setBusyId(""); }
  }

  const selFor = (map, id, init) => (map[id] !== undefined ? map[id] : init);

  function caseCard(c) {
    const isOpen = expanded === c._id;
    const decided = c.status === "decided";
    const overdue = !decided && c.hearingAt && new Date(c.hearingAt).getTime() < Date.now();
    return (
      <div key={c._id} className="bg-black/40 border border-white/10 rounded-xl overflow-hidden">
        <button onClick={() => setExpanded(isOpen ? null : c._id)} className="w-full flex flex-wrap items-center gap-2 px-3.5 py-2.5 text-left hover:bg-white/[0.03] transition">
          {isOpen ? <ChevronDown size={15} className="text-zinc-500 shrink-0" /> : <ChevronRight size={15} className="text-zinc-500 shrink-0" />}
          <span className="min-w-0 flex-1">
            <span className="text-white text-sm font-extrabold">{c.caseNumber || "Case"} · {c.defendantName}</span>
            <span className="block text-zinc-500 text-[11px] truncate">
              {(c.charges || []).join(" · ") || "No charges listed"}
              {c.judgeName ? ` · Judge ${c.judgeName}` : ""}{c.lawyerName ? ` · Lawyer ${c.lawyerName}` : ""}
            </span>
          </span>
          {c.hearingAt && !decided && (
            <span className={`text-[11px] font-bold flex items-center gap-1 ${overdue ? "text-rose-300" : "text-violet-300"}`}>
              <Scale size={12} /> {fmt(c.hearingAt)}{overdue ? " (overdue)" : ""}
            </span>
          )}
          <span className={`text-[10px] font-bold uppercase rounded-full border px-1.5 py-0.5 ${(STATUS_PILL[c.status] || STATUS_PILL.filed)}`}>
            {decided ? (OUTCOME_LABEL[c.verdict?.outcome] || "Decided") : c.status}
          </span>
        </button>

        {isOpen && (
          <div className="border-t border-white/10 px-3.5 py-3 space-y-3">
            <div className="grid gap-2 text-xs sm:grid-cols-2">
              <div><span className="text-zinc-500 font-bold">Defendant:</span> <span className="text-zinc-200">{c.defendantName}{c.defendantRobloxId ? ` (${c.defendantRobloxId})` : ""}</span></div>
              <div><span className="text-zinc-500 font-bold">Filed by:</span> <span className="text-zinc-200">{c.createdByName || "-"} · {fmt(c.createdAt)}</span></div>
              <div><span className="text-zinc-500 font-bold">Judge:</span> <span className="text-zinc-200">{c.judgeName || "Unassigned"}</span></div>
              <div><span className="text-zinc-500 font-bold">Lawyer:</span> <span className="text-zinc-200">{c.lawyerName || "Unassigned"}</span></div>
              {c.hearingAt && <div><span className="text-zinc-500 font-bold">Hearing:</span> <span className="text-zinc-200">{fmt(c.hearingAt)}</span></div>}
              {c.reason && <div className="sm:col-span-2"><span className="text-zinc-500 font-bold">Summary:</span> <span className="text-zinc-200">{c.reason}</span></div>}
            </div>

            {decided && c.verdict && (
              <div className="rounded-lg bg-black/40 border border-emerald-500/25 px-3 py-2 text-xs text-zinc-200">
                <span className="font-extrabold text-emerald-300">{OUTCOME_LABEL[c.verdict.outcome] || c.verdict.outcome}</span>
                {c.verdict.sentenceMinutes ? ` · ${c.verdict.sentenceMinutes} minute(s) jail` : ""}
                {c.verdict.fineAmount ? ` · $${Number(c.verdict.fineAmount).toLocaleString()} fine` : ""}
                {c.verdict.licensePoints ? ` · +${c.verdict.licensePoints} license points` : ""}
                <span className="block text-zinc-500 mt-0.5">by {c.verdict.byName || "-"} · {fmt(c.verdict.at)}{c.verdict.note ? ` - ${c.verdict.note}` : ""}</span>
              </div>
            )}

            <div>
              <h4 className="text-white text-xs font-extrabold flex items-center gap-1.5 mb-1.5"><Paperclip size={13} className="text-zinc-500" /> Evidence ({(c.evidence || []).length})</h4>
              {(c.evidence || []).length === 0 ? (
                <p className="text-zinc-600 text-xs italic">No evidence attached yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {(c.evidence || []).map((e, i) => (
                    <div key={i} className="flex flex-wrap items-center gap-2 bg-black/40 border border-white/5 rounded-lg px-3 py-2 text-xs">
                      <span className={`text-[10px] font-bold uppercase rounded-full border px-1.5 py-0.5 ${SIDE_PILL[e.side] || SIDE_PILL.court}`}>{e.side}</span>
                      {e.uploaded && /^data:image\//.test(e.url) ? (
                        <img src={e.url} alt={e.label || "evidence"} className="max-h-32 rounded-lg border border-white/10" />
                      ) : (
                        <a href={e.url} target="_blank" rel="noopener noreferrer" className="text-rose-300 font-semibold hover:underline inline-flex items-center gap-1 break-all">
                          {e.label || "Evidence link"} <ExternalLink size={11} />
                        </a>
                      )}
                      <span className="text-zinc-500 ml-auto shrink-0">{e.byName || ""} · {fmt(e.at)}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-2 mt-2">
                <input className={`${INPUT} flex-1 min-w-[220px]`} placeholder="https:// evidence link..." value={evDraft[c._id]?.url || ""} onChange={(e) => setEvDraft((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), url: e.target.value } }))} />
                <input className={`${INPUT} max-w-[200px]`} placeholder="Label (optional)" value={evDraft[c._id]?.label || ""} onChange={(e) => setEvDraft((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), label: e.target.value } }))} />
                <button onClick={() => addEvidence(c)} disabled={busyId === c._id} className={BTN_SM}><Plus size={13} /> Add link</button>
                <label className={`${BTN_SM} cursor-pointer`}>
                  <input type="file" accept="image/*,.pdf" className="hidden" onChange={(e) => uploadEvidenceFile(c, e.target.files?.[0])} />
                  <Paperclip size={13} /> Upload file
                </label>
              </div>

              {/* Victim impact statements + subpoenas (collapsible) */}
              <details className="mt-2">
                <summary className="text-[11px] font-bold text-zinc-400 cursor-pointer hover:text-zinc-200">Victim statements &amp; subpoenas ({(c.victimStatements || []).length + (c.subpoenas || []).length})</summary>
                <div className="mt-2 space-y-2">
                  {(c.victimStatements || []).map((v, i) => (
                    <div key={i} className="bg-black/40 border border-rose-500/20 rounded-lg px-3 py-2 text-xs">
                      <p className="text-zinc-200">{v.text}</p>
                      <p className="text-zinc-500 text-[10px] mt-1">— {v.byName} · {v.at ? new Date(v.at).toLocaleString() : ""}</p>
                    </div>
                  ))}
                  {(c.subpoenas || []).map((s, i) => (
                    <div key={i} className="bg-black/40 border border-amber-500/20 rounded-lg px-3 py-2 text-xs flex items-center gap-2">
                      <span className="text-amber-300 font-bold">Subpoena:</span>
                      <span className="text-zinc-200">{s.witnessName}</span>
                      <span className="text-zinc-500 text-[10px] ml-auto">{s.status} · {s.at ? new Date(s.at).toLocaleDateString() : ""}</span>
                    </div>
                  ))}
                  <div className="flex flex-wrap gap-2">
                    <input className={`${INPUT} flex-1 min-w-[220px]`} placeholder="Victim impact statement..." onKeyDown={(e) => { if (e.key === "Enter" && e.target.value.trim()) { apiFetch(`/api/cad/cases/${c._id}/victim-statement`, { method: "PATCH", body: JSON.stringify({ text: e.target.value.trim() }) }).then(() => { notify("Statement added."); load(); e.target.value = ""; }).catch(() => notify("Failed.", "error")); } }} />
                    <button className={BTN_SM} onClick={() => { const name = prompt("Witness name to subpoena:"); if (name) apiFetch(`/api/cad/cases/${c._id}/subpoena`, { method: "PATCH", body: JSON.stringify({ witnessName: name }) }).then(() => { notify("Subpoena issued."); load(); }).catch(() => notify("Failed.", "error")); }}>Subpoena witness</button>
                  </div>
                </div>
              </details>
            </div>

            {people && !decided && (
              <div className="space-y-3 rounded-lg border border-violet-500/20 bg-violet-500/[0.04] p-3">
                <div className="flex flex-wrap items-end gap-2">
                  <div className="flex-1 min-w-[180px]">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1">Judge</label>
                    <Select className={INPUT} value={selFor(assignSel, c._id, {})?.judgeId ?? c.judgeId ?? ""} onChange={(v) => setAssignSel((m) => ({ ...m, [c._id]: { ...(selFor(m, c._id, {}) || {}), judgeId: v } }))}>
                      <option value="">Unassigned</option>
                      {people.judges.map((p) => <option key={p.discordId} value={p.discordId}>{p.name}</option>)}
                    </Select>
                  </div>
                  <div className="flex-1 min-w-[180px]">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1">Lawyer</label>
                    <Select className={INPUT} value={selFor(assignSel, c._id, {})?.lawyerId ?? c.lawyerId ?? ""} onChange={(v) => setAssignSel((m) => ({ ...m, [c._id]: { ...(selFor(m, c._id, {}) || {}), lawyerId: v } }))}>
                      <option value="">Unassigned</option>
                      {people.lawyers.map((p) => <option key={p.discordId} value={p.discordId}>{p.name}</option>)}
                    </Select>
                  </div>
                  <div className="flex-1 min-w-[180px]">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1">Prosecutor</label>
                    <Select className={INPUT} value={selFor(assignSel, c._id, {})?.prosecutorId ?? c.prosecutorId ?? ""} onChange={(v) => setAssignSel((m) => ({ ...m, [c._id]: { ...(selFor(m, c._id, {}) || {}), prosecutorId: v } }))}>
                      <option value="">Unassigned</option>
                      {(people.prosecutors || []).map((p) => <option key={p.discordId} value={p.discordId}>{p.name}</option>)}
                    </Select>
                  </div>
                  <button onClick={() => applyAssign(c)} disabled={busyId === c._id} className={BTN_SM}><UserCheck size={13} /> Assign</button>
                </div>

                <div className="flex flex-wrap items-end gap-2">
                  <div className="flex-1 min-w-[200px]">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500 mb-1">Hearing date &amp; time</label>
                    <input type="datetime-local" className={INPUT} value={hearingSel[c._id] || ""} onChange={(e) => setHearingSel((m) => ({ ...m, [c._id]: e.target.value }))} />
                  </div>
                  <button onClick={() => setHearing(c, false)} disabled={busyId === c._id} className={BTN_SM}><Scale size={13} /> Set hearing</button>
                  {c.hearingAt && <button onClick={() => setHearing(c, true)} disabled={busyId === c._id} className={BTN_GHOST}>Clear</button>}
                  {c.status === "scheduled" && c.hearingAt && <button onClick={() => startHearing(c)} disabled={busyId === c._id} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-bold"><Scale size={13} /> Start hearing</button>}
                  {c.status === "in_hearing" && <span className="text-[11px] font-bold text-emerald-300 px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30">Hearing in progress</span>
                  {!decided && (
                    <div className="w-full mt-2 pt-2 border-t border-white/5">
                      <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-1">Plea deal offer</p>
                      <div className="flex flex-wrap gap-2">
                        <input className={`${INPUT} max-w-[160px]`} placeholder="Charge" value={pleaDraft[c._id]?.charge || ""} onChange={(e) => setPleaDraft((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), charge: e.target.value } }))} />
                        <input className={`${INPUT} max-w-[120px]`} inputMode="numeric" placeholder="Jail (min)" value={pleaDraft[c._id]?.sentenceMinutes || ""} onChange={(e) => setPleaDraft((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), sentenceMinutes: e.target.value.replace(/[^\d]/g, "") } }))} />
                        <input className={`${INPUT} max-w-[120px]`} inputMode="numeric" placeholder="Fine ($)" value={pleaDraft[c._id]?.fineAmount || ""} onChange={(e) => setPleaDraft((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), fineAmount: e.target.value.replace(/[^\d]/g, "") } }))} />
                        <button onClick={() => offerPlea(c)} disabled={busyId === c._id} className={BTN_SM}>Offer plea</button>
                      </div>
                      {c.pleaOffer && c.pleaOffer.status === "pending" && (
                        <p className="text-[11px] text-amber-300 mt-1">Pending plea: {c.pleaOffer.charge} · {c.pleaOffer.sentenceMinutes}m · ${c.pleaOffer.fineAmount} (awaiting defendant response)</p>
                      )}
                    </div>
                  )
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <Select className={`${INPUT} max-w-[170px]`} value={verdictSel[c._id]?.outcome || "guilty"} onChange={(v) => setVerdictSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), outcome: v } }))}>
                      <option value="guilty">Guilty</option>
                      <option value="not_guilty">Not guilty</option>
                      <option value="dismissed">Dismissed</option>
                    </Select>
                    <input className={`${INPUT} max-w-[150px]`} inputMode="numeric" placeholder="Jail (minutes)" value={verdictSel[c._id]?.sentenceMinutes || ""} onChange={(e) => setVerdictSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), sentenceMinutes: e.target.value.replace(/[^\d]/g, "") } }))} />
                    <input className={`${INPUT} max-w-[150px]`} inputMode="numeric" placeholder="Fine ($)" value={verdictSel[c._id]?.fineAmount || ""} onChange={(e) => setVerdictSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), fineAmount: e.target.value.replace(/[^\d]/g, "") } }))} />
                    <input className={`${INPUT} max-w-[150px]`} inputMode="numeric" placeholder="License points" value={verdictSel[c._id]?.licensePoints || ""} onChange={(e) => setVerdictSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), licensePoints: e.target.value.replace(/[^\d]/g, "") } }))} />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input className={`${INPUT} flex-1 min-w-[220px]`} placeholder="Verdict note (optional)" value={verdictSel[c._id]?.note || ""} onChange={(e) => setVerdictSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), note: e.target.value } }))} />
                    <button onClick={() => recordVerdict(c)} disabled={busyId === c._id} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-bold transition disabled:opacity-50"><Scale size={13} /> Record verdict</button>
                  </div>
                  <p className="text-[11px] text-zinc-500">Guilty can start a jail sentence, add an unpaid fine to the defendant&apos;s ledger, and add license demerit points - all immediately.</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  const groupSection = (title, list, empty) => (
    <div className="space-y-2">
      <h3 className="text-white text-sm font-extrabold">{title} ({list.length})</h3>
      {list.length === 0 ? <p className="text-zinc-600 text-xs italic">{empty}</p> : list.map(caseCard)}
    </div>
  );

  const activeHearing = (cases || []).find((c) => c.status === "in_hearing");
  return (
    <div className="card p-5 space-y-3">
      {activeHearing && (
        <div className="relative overflow-hidden rounded-2xl border-2 border-amber-400/60 bg-gradient-to-br from-amber-900/40 via-zinc-900 to-zinc-950 p-6 text-center shadow-[0_0_60px_rgba(245,158,11,0.25)]">
          <div className="absolute inset-0 opacity-20 pointer-events-none" style={{backgroundImage:"repeating-linear-gradient(45deg, transparent 0 14px, rgba(255,255,255,0.05) 14px 15px)"}} />
          <p className="text-[11px] font-bold tracking-[0.4em] text-amber-300/80 uppercase mb-2">Hearing in progress</p>
          <h2 className="text-2xl md:text-3xl font-extrabold text-white mb-1" style={{fontFamily:"Georgia, serif"}}>{activeHearing.caseNumber || "Case"}</h2>
          <p className="text-zinc-300 text-sm mb-1">Defendant: <span className="text-white font-bold">{activeHearing.defendantName}</span></p>
          <p className="text-zinc-400 text-xs mb-3">{(activeHearing.charges || []).join(" · ") || "No charges listed"}</p>
          <p className="text-zinc-500 text-xs">Judge: {activeHearing.judgeName || "Unassigned"} · Lawyer: {activeHearing.lawyerName || "Unassigned"} · Prosecutor: {activeHearing.prosecutorName || "Unassigned"}</p>
          <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/20 border border-amber-500/40">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            <span className="text-amber-200 text-xs font-extrabold tracking-widest">VERDICT PENDING</span>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-white font-extrabold flex items-center gap-2"><Briefcase size={16} className="text-rose-400" /> Court cases</h2>
          <p className="text-zinc-500 text-xs mt-0.5">
            {staffView ? "Arrest case files for this division - evidence, judge/lawyer assignment, hearings and verdicts." : "Cases where you are the defendant or the assigned lawyer appear here."}
          </p>
        </div>
        {staffView && (
          <button onClick={() => setCreateOpen((v) => !v)} className={BTN_SM}>
            {createOpen ? <X size={13} /> : <Plus size={13} />} {createOpen ? "Close" : "File a case"}
          </button>
        )}
        {staffView && (
          <button onClick={() => setBenchView((v) => !v)} className={BTN_SM}>
            <Scale size={13} /> {benchView ? "List view" : "Bench view"}
          </button>
        )}
      </div>

      {createOpen && staffView && (
        <div className="rounded-xl border border-white/10 bg-black/30 p-3.5 space-y-2.5">
          <div className="grid gap-2 sm:grid-cols-2">
            <select className={INPUT} value={draft.defendantName} onChange={(e) => { const c = characters.find((x) => x.name === e.target.value); setDraft((d) => ({ ...d, defendantName: e.target.value, robloxId: c?.callsign || d.robloxId })); }}>
              <option value="">Select defendant (CAD character) *</option>
              {characters.map((c) => <option key={c.discordId + c.name} value={c.name}>{c.label || c.name}</option>)}
            </select>
            <input className={INPUT} placeholder="Defendant Roblox username (optional)" value={draft.robloxId} onChange={(e) => setDraft((d) => ({ ...d, robloxId: e.target.value }))} />
          </div>
          <input className={INPUT} placeholder="Charges - comma separated (e.g. Felony speeding, Evading arrest)" value={draft.charges} onChange={(e) => setDraft((d) => ({ ...d, charges: e.target.value }))} />
          <input className={INPUT} placeholder="Summary / arrest notes (optional)" value={draft.reason} onChange={(e) => setDraft((d) => ({ ...d, reason: e.target.value }))} />
          <button onClick={createCase} className={BTN_SM}><Briefcase size={13} /> File case</button>
        </div>
      )}

      {loading ? (
        <p className="text-zinc-500 text-sm italic">Loading cases...</p>
      ) : benchView ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
            <p className="text-zinc-400 text-[10px] font-extrabold tracking-widest">DOCKET</p>
            {(cases || []).map((c) => (
              <button key={c._id} onClick={() => setBenchCaseId(c._id)} className={`w-full text-left px-3 py-2 rounded-lg border text-xs ${benchCaseId === c._id ? "bg-amber-500/15 border-amber-500/40 text-amber-200" : "bg-black/40 border-white/10 text-zinc-200 hover:bg-white/5"}`}>
                <span className="font-bold">{c.caseNumber || "Case"}</span> · {c.defendantName}
                <span className="block text-[10px] text-zinc-500">{c.status}{c.hearingAt ? ` · ${new Date(c.hearingAt).toLocaleString()}` : ""}</span>
              </button>
            ))}
          </div>
          <div className="space-y-2">
            {(() => {
              const c = (cases || []).find((x) => x._id === benchCaseId);
              if (!c) return <p className="text-zinc-500 text-sm italic">Select a case from the docket.</p>;
              return (
                <div className="bg-black/40 border border-white/10 rounded-xl p-3.5 space-y-3">
                  <div>
                    <h3 className="text-white font-extrabold">{c.caseNumber} · {c.defendantName}</h3>
                    <p className="text-zinc-500 text-xs">{(c.charges || []).join(" · ") || "No charges"}</p>
                    <p className="text-zinc-500 text-[11px] mt-1">Judge: {c.judgeName || "Unassigned"} · Lawyer: {c.lawyerName || "Unassigned"} · Prosecutor: {c.prosecutorName || "Unassigned"}</p>
                  </div>
                  {c.status !== "decided" && (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-2">
                        <Select className={`${INPUT} max-w-[170px]`} value={verdictSel[c._id]?.outcome || "guilty"} onChange={(v) => setVerdictSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), outcome: v } }))}>
                          <option value="guilty">Guilty</option>
                          <option value="not_guilty">Not guilty</option>
                          <option value="dismissed">Dismissed</option>
                        </Select>
                        <input className={`${INPUT} max-w-[120px]`} inputMode="numeric" placeholder="Jail (min)" value={verdictSel[c._id]?.sentenceMinutes || ""} onChange={(e) => setVerdictSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), sentenceMinutes: e.target.value.replace(/[^\d]/g, "") } }))} />
                        <input className={`${INPUT} max-w-[120px]`} inputMode="numeric" placeholder="Fine ($)" value={verdictSel[c._id]?.fineAmount || ""} onChange={(e) => setVerdictSel((m) => ({ ...m, [c._id]: { ...(m[c._id] || {}), fineAmount: e.target.value.replace(/[^\d]/g, "") } }))} />
                      </div>
                      <button onClick={() => recordVerdict(c)} disabled={busyId === c._id} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-xs font-bold"><Scale size={13} /> Record verdict</button>
                    </div>
                  )}
                  {c.status === "decided" && c.verdict && (
                    <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/25 px-3 py-2 text-xs text-zinc-200">
                      <span className="font-extrabold text-emerald-300">{OUTCOME_LABEL[c.verdict.outcome] || c.verdict.outcome}</span>
                      {c.verdict.sentenceMinutes ? ` · ${c.verdict.sentenceMinutes}m jail` : ""}
                      {c.verdict.fineAmount ? ` · $${Number(c.verdict.fineAmount).toLocaleString()} fine` : ""}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      ) : (
        <>
          {groupSection("Upcoming hearings", groups.upcoming, "No hearings scheduled.")}
          {groupSection("Open cases", groups.open, "No open cases.")}
          {groupSection("Decided", groups.decided, "Nothing decided yet.")}
        </>
      )}
      {verdictModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={() => setVerdictModal(null)}>
          <div className="relative max-w-lg w-full mx-4 rounded-3xl border-2 border-amber-400/60 bg-gradient-to-br from-amber-900/60 via-zinc-900 to-zinc-950 p-8 text-center shadow-[0_0_80px_rgba(245,158,11,0.4)]" onClick={(e) => e.stopPropagation()}>
            <div className="absolute inset-0 opacity-20 pointer-events-none rounded-3xl" style={{backgroundImage:"repeating-linear-gradient(45deg, transparent 0 14px, rgba(255,255,255,0.05) 14px 15px)"}} />
            <p className="text-[11px] font-bold tracking-[0.4em] text-amber-300/80 uppercase mb-2">Verdict Rendered</p>
            <h2 className="text-3xl font-extrabold text-white mb-1" style={{fontFamily:"Georgia, serif"}}>{verdictModal.caseNumber || "Case"}</h2>
            <p className="text-zinc-300 text-sm mb-4">{verdictModal.defendantName}</p>
            <div className="text-5xl font-extrabold mb-4" style={{fontFamily:"Georgia, serif", color: verdictModal.verdict.outcome === "guilty" ? "#f87171" : verdictModal.verdict.outcome === "not_guilty" ? "#34d399" : "#fbbf24"}}>
              {(verdictModal.verdict.outcome || "").replace("_", " ").toUpperCase()}
            </div>
            <div className="text-zinc-300 text-sm space-y-1">
              {verdictModal.verdict.sentenceMinutes > 0 && <p>{verdictModal.verdict.sentenceMinutes} minutes jail</p>}
              {verdictModal.verdict.fineAmount > 0 && <p>${Number(verdictModal.verdict.fineAmount).toLocaleString()} fine</p>}
              {verdictModal.verdict.licensePoints > 0 && <p>+{verdictModal.verdict.licensePoints} license points</p>}
              {verdictModal.verdict.note && <p className="text-zinc-400 italic">{verdictModal.verdict.note}</p>}
            </div>
            <button onClick={() => setVerdictModal(null)} className="mt-6 px-6 py-2.5 rounded-xl bg-amber-500/80 hover:bg-amber-400 text-black text-sm font-extrabold">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
