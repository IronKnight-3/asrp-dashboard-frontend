"use client";
import { useEffect, useState } from "react";
import { CreditCard, Check, X, Clock, Send } from "lucide-react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify } from "@/lib/dialog";

import Select from "@/components/Select";
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const TYPES = [
  { key: "drivers", label: "Driver's License", fee: 250 },
  { key: "firearms", label: "Firearm License", fee: 500 },
  { key: "business", label: "Business License", fee: 500 },
  { key: "watercraft", label: "Watercraft License", fee: 300 },
];
const JOBS = [
  { key: "judge", label: "Judge", blurb: "Signs or denies warrants requested by LEO (in Civilian CAD)" },
  { key: "lawyer", label: "Lawyer", blurb: "Defends clients in court RP" },
  { key: "district_attorney", label: "District Attorney", blurb: "Prosecutes cases on behalf of the state" },
  { key: "das_office", label: "DA's Office", blurb: "Works in the District Attorney's office" },
  { key: "mechanic", label: "Mechanic", blurb: "Repairs and services vehicles" },
  { key: "tow_operator", label: "Tow Operator", blurb: "Impounds and tows vehicles" },
  { key: "trucker", label: "Trucker", blurb: "Hauls freight around the county" },
  { key: "taxi_driver", label: "Taxi Driver", blurb: "Ferrying passengers for fares" },
  { key: "reporter", label: "Reporter", blurb: "Covers events and interviews" },
  { key: "farmer", label: "Farmer", blurb: "Works the land" },
  { key: "business_owner", label: "Business Owner", blurb: "Runs a local business" },
  { key: "real_estate_agent", label: "Real Estate Agent", blurb: "Sells property in-game" },
];
// Jobs set automatically by CAD character creation (merged civilian
// mirrors) - display labels only; not in the application list above.
const AUTO_JOB_LABELS = { law_enforcement: "Law Enforcement", firefighter: "Firefighter", dot_worker: "DOT Worker" };
const STATUS_STYLES = {
  pending: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  approved: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  denied: "bg-red-500/15 text-red-300 border-red-500/30",
};

export default function LicensesPage() {
  const [mine, setMine] = useState([]);
  const [held, setHeld] = useState([]);
  const [fees, setFees] = useState({});
  const [renewBusy, setRenewBusy] = useState("");
  const [form, setForm] = useState({ type: "drivers", robloxName: "", characterName: "", reason: "" });
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [jobApps, setJobApps] = useState([]);
  const [heldJobs, setHeldJobs] = useState([]);
  const [jobForm, setJobForm] = useState({ job: "judge", characterId: "", robloxName: "", reason: "" });
  const [jobBusy, setJobBusy] = useState(false);

  const load = () => {
    apiFetch("/api/licenses/mine")
      .then((r) => r.json())
      .then((d) => { if (d.error) setLoadError(d.error); else { setMine(d.applications || []); setHeld(d.held || []); setFees(d.fees || {}); } })
      .catch(() => setLoadError("Could not load your applications - are you signed in?"));
  };
  useEffect(() => { load(); loadJobs(); loadLedger(); }, []);
  useAutoRefresh(["economy"], () => { load(); loadJobs(); loadLedger(); }, 30000);

  const [ledger, setLedger] = useState([]);
  const [ledgerForm, setLedgerForm] = useState({ kind: "income", amount: "", reason: "" });
  const [wallet, setWallet] = useState({ balance: 0, unpaidTotal: 0 });
  function loadLedger() {
    apiFetch("/api/civ-ledger/mine").then((r) => r.json()).then((d) => { if (!d.error && Array.isArray(d.entries)) { setLedger(d.entries); setWallet({ balance: Number(d.balance || 0), unpaidTotal: Number(d.unpaidTotal || 0) }); } }).catch(() => {});
  }
  async function payFine(id) {
    const d = await apiFetch(`/api/civ-ledger/${id}/pay`, { method: "PATCH", body: JSON.stringify({}) }).then((r) => r.json()).catch((e) => ({ error: e.message }));
    if (d.error) return notify(d.error, "error");
    notify("Fine paid from your balance.");
    loadLedger();
  }
  async function renewLicense(type) {
    setRenewBusy(type);
    const d = await apiFetch("/api/licenses/renew", { method: "POST", body: JSON.stringify({ type }) }).then((r) => r.json()).catch((e) => ({ error: e.message }));
    setRenewBusy("");
    if (d.error) return notify(d.error, "error");
    notify(`Renewed - valid until ${d.expiresAt ? new Date(d.expiresAt).toLocaleDateString() : "-"}.`);
    load(); loadLedger();
  }
  async function submitLedger(e) {
    e.preventDefault();
    const amount = Number(ledgerForm.amount);
    if (!(amount >= 1)) return notify("Enter an amount.", "error");
    const res = await apiFetch("/api/civ-ledger", { method: "POST", body: JSON.stringify({ kind: ledgerForm.kind, amount, reason: ledgerForm.reason.trim() }) });
    const d = await res.json().catch(() => ({}));
    if (d.error) return notify(d.error, "error");
    notify("Ledger entry recorded.");
    setLedgerForm({ kind: "income", amount: "", reason: "" });
    loadLedger();
  }

  function loadJobs() {
    apiFetch("/api/jobs/mine")
      .then((r) => r.json())
      .then((d) => { if (!d.error) { const chars = d.characters || []; setJobApps(d.applications || []); setHeldJobs(chars); setJobForm((current) => ({ ...current, characterId: chars.some((c) => String(c._id) === String(current.characterId)) ? current.characterId : String(chars.find((c) => c.division === "civ")?._id || "") })); } })
      .catch(() => {});
  }
  async function submitJob(e) {
    e.preventDefault();
    if (!jobForm.characterId) return notify("Choose a civilian CAD character for this job application.", "error");
    setJobBusy(true);
    try {
      const res = await apiFetch("/api/jobs", { method: "POST", body: JSON.stringify(jobForm) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Job application sent - staff will review it and DM you the decision.");
      setJobForm({ job: "judge", characterId: "", robloxName: "", reason: "" });
      loadJobs();
    } catch (err) { notify(err.message || "Failed to submit.", "error"); }
    finally { setJobBusy(false); }
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch("/api/licenses", { method: "POST", body: JSON.stringify(form) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Application sent - staff will review it and DM you the decision.");
      setForm({ type: "drivers", robloxName: "", characterName: "", reason: "" });
      load();
    } catch (err) { notify(err.message || "Failed to submit.", "error"); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl">
      <div>
        <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight flex items-center gap-3"><CreditCard className="w-8 h-8 text-rose-400" /> Licenses</h1>
        <p className="text-zinc-400 mt-1">Apply for roleplay licenses. Approval is reviewed by staff and the license then shows on your CAD character(s) - dispatch and officers can see it on a record check.</p>
      </div>

      {loadError && <div className="bg-rose-500/10 border border-rose-500/20 rounded-2xl p-4 text-rose-300 text-sm font-bold">{loadError}</div>}

      <div className="card p-5 space-y-4">
        <h2 className="text-white font-extrabold">Apply for a license</h2>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <Select value={form.type} onChange={(v) => setForm({ ...form, type: v })} className={INPUT}>
              {TYPES.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
            </Select>
            <input value={form.robloxName} onChange={(e) => setForm({ ...form, robloxName: e.target.value })} placeholder="Roblox username" className={INPUT} />
          </div>
          <input value={form.characterName} onChange={(e) => setForm({ ...form, characterName: e.target.value })} placeholder="RP character name (optional)" className={INPUT} />
          <textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Why do you need this license? (roleplay background)" rows={3} className={INPUT} />
          <button disabled={busy} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold disabled:opacity-50"><Send className="w-4 h-4" /> {busy ? "Submitting..." : "Submit application"}</button>
        </form>
      </div>

      <div className="card p-5 space-y-3">
        <h2 className="text-white font-extrabold">My licenses</h2>
        {held.length === 0 ? <p className="text-zinc-500 text-sm italic">No active licenses yet - apply below and staff review decides.</p> : held.map((h) => {
          const t = TYPES.find((x) => x.key === h.type) || {};
          const expSoon = h.expiresAt && new Date(h.expiresAt).getTime() - Date.now() < 7 * 86400000;
          return (
            <div key={h.type} className="flex flex-wrap items-center gap-2 bg-black/40 border border-white/5 rounded-xl px-3.5 py-3">
              <CreditCard className={`w-4 h-4 shrink-0 ${h.valid ? "text-emerald-400" : "text-red-400"}`} />
              <span className="text-white text-sm font-bold">{t.label || h.type}</span>
              <span className="text-zinc-500 text-xs">{h.expiresAt ? (h.valid ? `valid until ${new Date(h.expiresAt).toLocaleDateString()}` : `expired ${new Date(h.expiresAt).toLocaleDateString()}`) : "no expiry on record"}</span>
              {(h.valid && !expSoon) ? <span className="ml-auto text-[11px] font-bold uppercase rounded-full border px-2 py-0.5 bg-emerald-500/15 text-emerald-300 border-emerald-500/30">Active</span>
                : <button onClick={() => renewLicense(h.type)} disabled={renewBusy === h.type} className="ml-auto px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold disabled:opacity-50">{renewBusy === h.type ? "Renewing..." : `Renew - $${Number(fees[h.type] ?? t.fee ?? 250).toLocaleString()}`}</button>}
            </div>
          );
        })}
        <p className="text-zinc-600 text-[11px]">Licenses last 30 days, then renew from your balance. You&apos;ll get a DM reminder 72h before expiry.</p>
      </div>

      <div className="card p-5 space-y-3">
        <h2 className="text-white font-extrabold">My applications</h2>
        {mine.length === 0 ? (
          <p className="text-zinc-500 text-sm italic">No applications yet.</p>
        ) : mine.map((a) => (
          <div key={a._id} className="flex flex-wrap items-center gap-2 bg-black/40 border border-white/5 rounded-xl px-3.5 py-3">
            <CreditCard className="w-4 h-4 text-rose-400 shrink-0" />
            <span className="text-white text-sm font-bold">{(TYPES.find((t) => t.key === a.type) || {}).label || a.type}</span>
            <span className="text-zinc-500 text-xs">{a.robloxName || "-"}{a.characterName ? ` · ${a.characterName}` : ""} · {new Date(a.createdAt).toLocaleDateString()}</span>
            {a.status === "denied" && a.denyReason && <span className="w-full text-red-300 text-xs">Denied: {a.denyReason}</span>}
            <span className={`ml-auto inline-flex items-center gap-1 text-[11px] font-bold uppercase rounded-full border px-2 py-0.5 ${STATUS_STYLES[a.status] || STATUS_STYLES.pending}`}>
              {a.status === "approved" ? <Check className="w-3 h-3" /> : a.status === "denied" ? <X className="w-3 h-3" /> : <Clock className="w-3 h-3" />} {a.status}
            </span>
          </div>
        ))}
      </div>

      <div className="card p-5 space-y-3">
        <div className="flex items-baseline justify-between flex-wrap gap-2">
          <h2 className="text-white font-extrabold">My ledger</h2>
          <span className="flex items-center gap-3 text-sm font-extrabold flex-wrap"><span>Balance <span className={wallet.balance >= 0 ? "text-emerald-300" : "text-red-300"}>${Number(wallet.balance).toLocaleString()}</span></span>{wallet.unpaidTotal > 0 && <span className="text-red-300">Unpaid fines ${Number(wallet.unpaidTotal).toLocaleString()}</span>}</span>
        </div>
        <p className="text-zinc-500 text-xs">Fines issued by staff land here (and in your DMs) - pay them from your balance below. Wages land every 30 min while you&apos;re in-game: job wage for civilians, duty wage for on-duty LEO/FD/DOT. Business owners can also record income/expenses to keep books.</p>
        {ledger.length === 0 ? <p className="text-zinc-500 text-sm italic">No ledger entries yet.</p> : (
          <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
            {ledger.map((e) => (
              <div key={e._id} className="flex flex-wrap items-center gap-2 bg-black/40 border border-white/5 rounded-lg px-3 py-2">
                <span className={`text-[10px] font-bold uppercase rounded-full border px-1.5 py-0.5 ${e.kind === "income" ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" : e.kind === "fine" ? "bg-red-500/15 text-red-300 border-red-500/30" : "bg-amber-500/15 text-amber-300 border-amber-500/30"}`}>{e.kind}</span>
                <span className={`text-sm font-extrabold tabular-nums ${e.kind === "income" ? "text-emerald-300" : "text-zinc-200"}`}>{e.kind === "income" ? "+" : "-"}${Number(e.amount).toLocaleString()}</span>
                <span className="text-zinc-400 text-xs flex-1 truncate">{e.reason || "-"}</span>
                {e.kind === "fine" ? (e.status === "paid" ? <span className="text-[10px] font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-full px-1.5 py-0.5">PAID</span> : <button onClick={() => payFine(e._id)} className="text-[11px] font-bold px-2 py-1 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white">Pay</button>) : null}
                <span className="text-zinc-600 text-[11px]">{e.createdAt ? new Date(e.createdAt).toLocaleDateString() : ""}</span>
              </div>
            ))}
          </div>
        )}
        <form onSubmit={submitLedger} className="flex flex-wrap gap-2 pt-1 border-t border-white/5">
          <Select value={ledgerForm.kind} onChange={(v) => setLedgerForm({ ...ledgerForm, kind: v })} className={`${INPUT} max-w-[150px]`}>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </Select>
          <input value={ledgerForm.amount} onChange={(e) => setLedgerForm({ ...ledgerForm, amount: e.target.value.replace(/[^\d]/g, "").slice(0, 9) })} inputMode="numeric" placeholder="$ amount" className={`${INPUT} max-w-[130px]`} />
          <input value={ledgerForm.reason} onChange={(e) => setLedgerForm({ ...ledgerForm, reason: e.target.value })} placeholder="Reason (e.g. Repair job)" className={`${INPUT} flex-1 min-w-[160px]`} />
          <button className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold">Record</button>
        </form>
      </div>

      <div className="card p-5 space-y-4">
        <h2 className="text-white font-extrabold">Civilian jobs</h2>
        <p className="text-zinc-500 text-xs">Apply for a role on one selected civilian CAD character. <span className="text-zinc-300 font-bold">Judges</span> sign or deny warrants requested by LEO from the Civilian CAD.</p>
        {heldJobs.filter((c) => c.job).length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {heldJobs.filter((c) => c.job).map((c) => (
              <span key={c._id || c.callsign} className="inline-flex items-center gap-1.5 text-[11px] font-bold rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 px-2 py-0.5">{c.name || c.callsign} · {(JOBS.find((j) => j.key === c.job) || {}).label || AUTO_JOB_LABELS[c.job] || c.job}<button onClick={async () => { if (!(await confirmAction({ title: `Quit job?`, message: `Quit ${(JOBS.find((j) => j.key === c.job) || {}).label || c.job} on ${c.name || c.callsign}?`, confirmText: "Quit", danger: true }))) return; const d = await apiFetch("/api/jobs/quit", { method: "POST", body: JSON.stringify({ job: c.job, characterId: c._id }) }).then((r) => r.json()).catch((e) => ({ error: e.message })); if (d.error) return notify(d.error, "error"); notify("Resigned from job."); loadJobs(); }} className="ml-1 text-rose-400 hover:text-rose-200 cursor-pointer font-extrabold" title="Quit job">×</button></span>
            ))}
          </div>
        )}
        <div className="grid sm:grid-cols-2 gap-2">
          {JOBS.map((j) => (
            <button type="button" key={j.key} onClick={() => setJobForm({ ...jobForm, job: j.key })} className={`text-left rounded-xl border px-3 py-2.5 transition-colors ${jobForm.job === j.key ? "border-rose-500/50 bg-rose-600/10" : "border-white/5 bg-black/40 hover:border-white/15"}`}>
              <span className="text-white text-sm font-bold block">{j.label}</span>
              <span className="text-zinc-500 text-[11px]">{j.blurb}</span>
            </button>
          ))}
        </div>
        {heldJobs.some((c) => c.division === "civ") ? (
          <label className="block space-y-1.5"><span className="text-xs font-bold text-zinc-300">Apply using civilian character</span><Select value={jobForm.characterId} onChange={(v) => setJobForm({ ...jobForm, characterId: v })} className={INPUT}><option value="">Choose a character...</option>{heldJobs.filter((c) => c.division === "civ").map((c) => <option key={c._id} value={c._id}>{c.name} · {c.callsign}{c.job ? ` · ${c.job.replace(/_/g, " ")}` : ""}</option>)}</Select><span className="block text-[11px] text-zinc-500">Approval will assign the job only to this character.</span></label>
        ) : <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-zinc-300">Create a civilian character in CAD before applying for a civilian job. <Link href="/cad" className="font-bold text-amber-300 underline">Open CAD</Link></div>}
        <form onSubmit={submitJob} className="space-y-3">
          <label className="block space-y-1.5"><span className="text-xs font-bold text-zinc-300">Why are you applying? <span className="font-normal text-zinc-500">(optional)</span></span><textarea value={jobForm.reason} onChange={(e) => setJobForm({ ...jobForm, reason: e.target.value })} placeholder="Share your roleplay background or plans for this role..." rows={3} maxLength={1000} className={INPUT} /></label>
          <button disabled={jobBusy || !jobForm.characterId} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold disabled:opacity-50"><Send className="w-4 h-4" /> {jobBusy ? "Submitting..." : `Apply for ${(JOBS.find((j) => j.key === jobForm.job) || {}).label || "job"}`}</button>
        </form>
        {jobApps.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-white/5">
            <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest">My job applications</p>
            {jobApps.map((a) => (
              <div key={a._id} className="flex flex-wrap items-center gap-2 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5">
                <span className="text-white text-sm font-bold">{(JOBS.find((j) => j.key === a.job) || {}).label || a.job}</span>
                <span className="text-zinc-500 text-xs">{a.characterName ? `${a.characterName} · ` : ""}{a.robloxName || "-"} · {new Date(a.createdAt).toLocaleDateString()}</span>
                {a.status === "denied" && a.denyReason && <span className="w-full text-red-300 text-xs">Denied: {a.denyReason}</span>}
                <span className={`ml-auto inline-flex items-center gap-1 text-[11px] font-bold uppercase rounded-full border px-2 py-0.5 ${STATUS_STYLES[a.status] || STATUS_STYLES.pending}`}>{a.status === "approved" ? <Check className="w-3 h-3" /> : a.status === "denied" ? <X className="w-3 h-3" /> : <Clock className="w-3 h-3" />} {a.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
