"use client";
import { useEffect, useState } from "react";
import { Users, UserPlus, Check, X, Scale, Vote } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction, promptAction } from "@/lib/dialog";

export default function JurySelection({ division }) {
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [juryManageCaseIds, setJuryManageCaseIds] = useState([]);
  const [myJuryNames, setMyJuryNames] = useState([]);
  const [myJuryName, setMyJuryName] = useState("");
  const [selectedCase, setSelectedCase] = useState(null);
  const [jurorName, setJurorName] = useState("");

  const load = async () => {
    try {
      const res = await apiFetch(`/api/cad/cases?division=${division}`);
      const d = await res.json().catch(() => ({}));
      setCases(d.cases || []);
      setJuryManageCaseIds(Array.isArray(d.juryManageCaseIds) ? d.juryManageCaseIds : []);
      const names = Array.isArray(d.myJuryNames) ? d.myJuryNames : [];
      setMyJuryNames(names);
      setMyJuryName((old) => names.includes(old) ? old : names[0] || "");
    } catch {
      setCases([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [division]);
  useAutoRefresh(["court"], load, 30000);

  async function addJuror(c) {
    if (!jurorName.trim()) return notify("Enter juror name.", "error");
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/jury`, { method: "POST", body: JSON.stringify({ jurorName: jurorName.trim() }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Juror added to the pool.");
      setJurorName("");
      load();
    } catch (e) { notify(e.message || "Failed.", "error"); }
  }

  async function finalizeJury(c) {
    const ok = await confirmAction({ title: `Finalize jury for ${c.caseNumber}?`, message: "This will lock the jury panel and begin trial.", confirmText: "Finalize" });
    if (!ok) return;
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/jury/finalize`, { method: "PATCH" });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Jury finalized. Trial can begin.");
      load();
    } catch (e) { notify(e.message || "Failed.", "error"); }
  }

  async function castVote(c, vote) {
    if (!myJuryName) return notify("Choose a civilian CAD character to vote.", "error");
    try {
      const res = await apiFetch(`/api/cad/cases/${c._id}/jury/vote`, { method: "PATCH", body: JSON.stringify({ jurorName: myJuryName, vote }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify(`Your vote was recorded: ${vote.replace("_", " ")}.`);
      load();
    } catch (e) { notify(e.message || "Failed.", "error"); }
  }

  function tally(c) {
    const votes = c.juryVotes || [];
    const guilty = votes.filter((v) => v.vote === "guilty").length;
    const notGuilty = votes.filter((v) => v.vote === "not_guilty").length;
    return { guilty, notGuilty, total: votes.length, needed: c.jury?.length || 0 };
  }

  return (
    <div className="space-y-4">
      <h3 className="text-white text-sm font-extrabold flex items-center gap-2">
        <Users size={16} className="text-violet-400" /> Jury selection &amp; deliberation
      </h3>
      <p className="text-zinc-500 text-xs">A judge selects at least six civilian CAD characters and locks the panel. Each juror signs in with their own account to cast one vote.</p>
      {juryManageCaseIds.length === 0 && <p className="text-amber-700 text-xs">Jury selection is available to the assigned judge and court management. Jurors can vote on a finalized panel using their own CAD character.</p>}
      {loading ? (
        <p className="text-zinc-500 text-sm italic">Loading cases...</p>
      ) : cases.length === 0 ? (
        <p className="text-zinc-500 text-sm italic">No cases available.</p>
      ) : (
        <div className="space-y-2">
          {cases.map((c) => {
            const t = tally(c);
            return (
              <div key={c._id} className="bg-black/40 border border-white/10 rounded-xl px-3.5 py-3 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-white text-sm font-bold">{c.caseNumber} · {c.defendantName}</span>
                  <span className="text-[10px] text-zinc-500">{(c.jury || []).length} jurors {c.juryFinalized ? "· finalized" : ""}</span>
                </div>
                <p className="text-zinc-500 text-[11px]">{(c.charges || []).join(" · ") || "No charges"}</p>

                {!c.juryFinalized && (
                  <>
                    {juryManageCaseIds.includes(c._id) && selectedCase?._id === c._id ? (
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <input value={jurorName} onChange={(e) => setJurorName(e.target.value)} placeholder="Juror name (civilian)" className="flex-1 bg-[#09090b] border border-zinc-800 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500/50" />
                          <button onClick={() => addJuror(c)} className="px-3 py-2 rounded-lg bg-violet-600/80 hover:bg-violet-500 text-white text-[11px] font-bold">Add</button>
                        </div>
                        {(c.jury || []).length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {(c.jury || []).map((j, i) => (
                              <span key={i} className="text-[10px] font-bold px-2 py-1 rounded-lg bg-violet-500/15 text-violet-300 border border-violet-500/30">{j}</span>
                            ))}
                          </div>
                        )}
                        {(c.jury || []).length >= 6 && (
                          <button onClick={() => finalizeJury(c)} className="px-3 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-bold">Finalize jury ({(c.jury || []).length} members)</button>
                        )}
                      </div>
                    ) : juryManageCaseIds.includes(c._id) ? (
                      <button onClick={() => setSelectedCase(c)} className="px-3 py-1.5 rounded-lg bg-violet-600/80 hover:bg-violet-500 text-white text-[11px] font-bold">Select jurors</button>
                    ) : <p className="text-zinc-500 text-[11px]">A judge has not finalized a jury panel for this case.</p>}
                  </>
                )}

                {c.juryFinalized && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {(c.jury || []).map((j, i) => {
                        const v = (c.juryVotes || []).find((x) => x.jurorName === j);
                        return (
                          <span key={i} className={`text-[10px] font-bold px-2 py-1 rounded-lg border ${v?.vote === "guilty" ? "bg-red-500/15 text-red-300 border-red-500/30" : v?.vote === "not_guilty" ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" : "bg-violet-500/15 text-violet-300 border-violet-500/30"}`}>
                            {j} {v ? (v.vote === "guilty" ? "· G" : "· NG") : ""}
                          </span>
                        );
                      })}
                    </div>
                    {myJuryNames.length > 0 && <div className="flex flex-wrap items-center gap-2"><select value={myJuryName} onChange={(e) => setMyJuryName(e.target.value)} className="rounded-lg border border-zinc-700 bg-[#09090b] px-2 py-1 text-xs text-white">{myJuryNames.map((name) => <option key={name}>{name}</option>)}</select>{c.jury.includes(myJuryName) ? <><button onClick={() => castVote(c, "guilty")} className="px-2 py-1 rounded-lg bg-red-600/80 hover:bg-red-500 text-white text-[10px] font-bold">Guilty</button><button onClick={() => castVote(c, "not_guilty")} className="px-2 py-1 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[10px] font-bold">Not guilty</button></> : <span className="text-zinc-500 text-[11px]">Only listed jurors can vote.</span>}</div>}
                    <div className="text-[11px] text-zinc-400">
                      Tally: <span className="text-red-300 font-bold">{t.guilty} guilty</span> · <span className="text-emerald-300 font-bold">{t.notGuilty} not guilty</span> · {t.total}/{t.needed} voted
                    </div>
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
