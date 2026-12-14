"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Landmark, RefreshCw, Send, Store, TrendingDown, TrendingUp, Gavel, ArrowRight } from "lucide-react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction } from "@/lib/dialog";

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const LABEL = "block text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5";
const BTN_PRIMARY = "inline-flex items-center justify-center gap-2 font-bold rounded-xl transition-all duration-200 ease-out active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/30 hover:scale-[1.02] px-4 py-2.5 text-sm";
const BTN_GHOST = "inline-flex items-center justify-center gap-2 font-bold rounded-xl transition-all duration-200 ease-out active:scale-[0.96] disabled:opacity-50 cursor-pointer bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800 px-3 py-2 text-xs";

const fmt$ = (n) => `$${Number(n || 0).toLocaleString()}`;
const fmtDate = (d) => (d ? new Date(d).toLocaleString() : "-");

async function fetchJson(path) {
  try {
    const r = await apiFetch(path);
    return await r.json().catch(() => ({}));
  } catch {
    return {};
  }
}

const FILTERS = [
  { id: "all", label: "All" },
  { id: "income", label: "Money in" },
  { id: "expense", label: "Money out" },
  { id: "fine", label: "Fines" },
  { id: "transfer", label: "Transfers" },
];

export default function BankPage() {
  const [entries, setEntries] = useState(null);
  const [balance, setBalance] = useState(0);
  const [unpaidTotal, setUnpaidTotal] = useState(0);
  const [businesses, setBusinesses] = useState([]);
  const [filter, setFilter] = useState("all");
  const [busyId, setBusyId] = useState("");
  const [sendForm, setSendForm] = useState({ to: "", amount: "", note: "" });
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    const [d1, d2] = await Promise.all([fetchJson("/api/civ-ledger/mine"), fetchJson("/api/businesses/mine")]);
    if (!d1.error) { setEntries(Array.isArray(d1.entries) ? d1.entries : []); setBalance(d1.balance || 0); setUnpaidTotal(d1.unpaidTotal || 0); }
    if (!d2.error) setBusinesses(Array.isArray(d2.businesses) ? d2.businesses : []);
  }, []);
  useEffect(() => { load(); }, [load]);
  useAutoRefresh(["economy"], load, 30000);

  const list = entries || [];
  const unpaidFines = useMemo(() => list.filter((e) => e.kind === "fine" && e.status !== "paid"), [list]);
  const recentIn = useMemo(() => list.filter((e) => e.kind === "income").reduce((s, e) => s + (Number(e.amount) || 0), 0), [list]);
  const recentOut = useMemo(() => list.filter((e) => e.kind === "expense").reduce((s, e) => s + (Number(e.amount) || 0), 0), [list]);

  const visible = useMemo(() => {
    if (filter === "all") return list;
    if (filter === "transfer") return list.filter((e) => e.counterpartyDiscordId);
    return list.filter((e) => e.kind === filter);
  }, [list, filter]);

  const bizSales = (b) => list
    .filter((e) => e.kind === "income" && (String(e.businessId || "") === String(b._id) || String(e.reason || "").includes(`@ ${b.businessName}`)))
    .reduce((s, e) => s + (Number(e.amount) || 0), 0);

  async function payFine(e) {
    if (!(await confirmAction({ title: `Pay fine of ${fmt$(e.amount)}?`, message: e.reason ? `"${e.reason}" - this comes straight out of your balance.` : "This comes straight out of your balance.", confirmText: "Pay fine" }))) return;
    setBusyId(e._id);
    try {
      const r = await apiFetch(`/api/civ-ledger/${e._id}/pay`, { method: "PATCH" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { notify(d.error || "Payment failed.", "error"); return; }
      notify(`Fine paid. New balance ${fmt$(d.balance)}.`);
      load();
    } catch (err) {
      notify(err.message || "Payment failed.", "error");
    } finally {
      setBusyId("");
    }
  }

  async function sendMoney() {
    const to = sendForm.to.trim();
    const amount = Math.round(Number(sendForm.amount) || 0);
    if (!to) return notify("Enter who you're sending to (Discord ID or Roblox username).", "error");
    if (!(amount >= 1)) return notify("Enter an amount of at least $1.", "error");
    if (amount > balance) return notify(`That's more than your balance (${fmt$(balance)}).`, "error");
    if (!(await confirmAction({ title: `Send ${fmt$(amount)}?`, message: `To: ${to}${sendForm.note.trim() ? `\nNote: ${sendForm.note.trim()}` : ""}\n\nThis is immediate and can't be undone.`, confirmText: "Send money" }))) return;
    setSending(true);
    try {
      const isId = /^\d{17,20}$/.test(to);
      const r = await apiFetch("/api/civ-ledger/transfer", {
        method: "POST",
        body: JSON.stringify({ targetDiscordId: isId ? to : "", robloxName: isId ? "" : to, amount, note: sendForm.note.trim() }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) { notify(d.error || "Transfer failed.", "error"); return; }
      notify(`Sent ${fmt$(amount)}. New balance ${fmt$(d.balance)}.`);
      setSendForm({ to: "", amount: "", note: "" });
      load();
    } catch (err) {
      notify(err.message || "Transfer failed.", "error");
    } finally {
      setSending(false);
    }
  }

  const kindIcon = (e) => {
    if (e.kind === "fine") return <Gavel size={15} className="text-amber-300 shrink-0" />;
    if (e.kind === "income") return <TrendingUp size={15} className="text-emerald-300 shrink-0" />;
    return <TrendingDown size={15} className="text-rose-300 shrink-0" />;
  };
  const signedAmount = (e) => {
    if (e.kind === "income") return { text: `+${fmt$(e.amount)}`, cls: "text-emerald-300" };
    if (e.kind === "fine") return { text: e.status === "paid" ? `-${fmt$(e.amount)}` : fmt$(e.amount), cls: e.status === "paid" ? "text-rose-300" : "text-amber-300" };
    return { text: `-${fmt$(e.amount)}`, cls: "text-rose-300" };
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight flex items-center gap-3"><Landmark className="w-8 h-8 text-rose-400" /> Bank</h1>
          <p className="text-zinc-400 mt-1">Your civilian money in one place - wages, business sales, fines and transfers. Everything settles into the same ledger the CAD and Licenses page use.</p>
        </div>
        <button onClick={load} className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 text-xs font-bold"><RefreshCw className="w-3.5 h-3.5" /> Refresh</button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Balance</p>
          <p className={`text-3xl font-black mt-1 ${balance < 0 ? "text-rose-300" : "text-white"}`}>{fmt$(balance)}</p>
          <p className="text-zinc-500 text-xs mt-1">Spendable across licenses, fines and transfers.</p>
        </div>
        <div className="card p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Unpaid fines</p>
          <p className={`text-3xl font-black mt-1 ${unpaidTotal > 0 ? "text-amber-300" : "text-white"}`}>{fmt$(unpaidTotal)}</p>
          <p className="text-zinc-500 text-xs mt-1">{unpaidFines.length} outstanding</p>
        </div>
        <div className="card p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Recent ledger</p>
          <p className="text-sm mt-2"><span className="text-emerald-300 font-bold">+{fmt$(recentIn)} in</span> <span className="text-zinc-600">·</span> <span className="text-rose-300 font-bold">-{fmt$(recentOut)} out</span></p>
          <p className="text-zinc-500 text-xs mt-1">From your latest transactions below.</p>
        </div>
      </div>

      {unpaidFines.length > 0 && (
        <div className="card p-5 space-y-3 border-amber-500/20">
          <h2 className="text-white font-extrabold flex items-center gap-2"><Gavel size={16} className="text-amber-300" /> Unpaid fines ({unpaidFines.length})</h2>
          {unpaidFines.map((e) => (
            <div key={e._id} className="flex flex-wrap items-center gap-3 bg-black/40 border border-amber-500/20 rounded-xl px-4 py-3 text-sm">
              <div className="flex-1 min-w-[200px]">
                <p className="text-amber-200 font-bold">{fmt$(e.amount)}</p>
                <p className="text-zinc-500 text-xs">{e.reason || "Fine"} · {fmtDate(e.createdAt)}</p>
              </div>
              <button onClick={() => payFine(e)} disabled={busyId === e._id} className={`${BTN_PRIMARY} !px-3 !py-2 !text-xs`}>{busyId === e._id ? "Paying..." : "Pay now"}</button>
            </div>
          ))}
        </div>
      )}

      <div className="card p-5 space-y-3">
        <h2 className="text-white font-extrabold flex items-center gap-2"><Send size={16} className="text-rose-400" /> Send money</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={LABEL}>Recipient - Discord ID or Roblox username</label>
            <input className={INPUT} value={sendForm.to} onChange={(e) => setSendForm((f) => ({ ...f, to: e.target.value }))} placeholder="Roblox username or Discord ID" />
          </div>
          <div>
            <label className={LABEL}>Amount ($)</label>
            <input className={INPUT} inputMode="numeric" value={sendForm.amount} onChange={(e) => setSendForm((f) => ({ ...f, amount: e.target.value.replace(/[^\d]/g, "") }))} placeholder="0" />
          </div>
        </div>
        <div>
          <label className={LABEL}>Note (optional)</label>
          <input className={INPUT} value={sendForm.note} onChange={(e) => setSendForm((f) => ({ ...f, note: e.target.value }))} placeholder="What's it for?" />
        </div>
        <button onClick={sendMoney} disabled={sending} className={BTN_PRIMARY}><Send size={15} /> {sending ? "Sending..." : "Send money"}</button>
        <p className="text-zinc-600 text-xs">The recipient gets a DM and the money lands in their ledger instantly. Transfers can't be reversed.</p>
      </div>

      {businesses.filter((b) => b.status === "approved").length > 0 && (
        <div className="card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-white font-extrabold flex items-center gap-2"><Store size={16} className="text-rose-400" /> My businesses</h2>
            <Link href="/businesses" className="text-xs font-bold text-rose-300 hover:underline inline-flex items-center gap-1">Manage <ArrowRight size={12} /></Link>
          </div>
          {businesses.filter((b) => b.status === "approved").map((b) => (
            <div key={b._id} className="flex flex-wrap items-center gap-3 bg-black/40 border border-white/5 rounded-xl px-4 py-3 text-sm">
              <div className="flex-1 min-w-[180px]">
                <p className="text-white font-bold">{b.businessName}</p>
                <p className="text-zinc-500 text-xs capitalize">{String(b.type || "").replace(/_/g, " ")}{b.location ? ` · ${b.location}` : ""}</p>
              </div>
              <span className="text-zinc-400 text-xs">Recorded sales <span className="text-emerald-300 font-bold">{fmt$(bizSales(b))}</span></span>
              <span className={`text-[10px] font-bold uppercase rounded-full border px-1.5 py-0.5 ${b.open ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" : "bg-white/5 text-zinc-400 border-white/10"}`}>{b.open ? "Open" : "Closed"}</span>
            </div>
          ))}
        </div>
      )}

      <div className="card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-white font-extrabold">Transactions</h2>
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button key={f.id} onClick={() => setFilter(f.id)} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${filter === f.id ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-400 border-white/10 hover:bg-white/10"}`}>{f.label}</button>
            ))}
          </div>
        </div>
        {entries === null ? (
          <p className="text-zinc-500 text-sm italic">Loading your ledger...</p>
        ) : visible.length === 0 ? (
          <p className="text-zinc-500 text-sm italic">{filter === "all" ? "No transactions yet - earn wages in-game with a job, sell through your business, or receive a transfer." : "Nothing in this filter yet."}</p>
        ) : (
          <div className="space-y-1.5">
            {visible.map((e) => {
              const amt = signedAmount(e);
              return (
                <div key={e._id} className="flex items-center gap-3 bg-black/40 border border-white/5 rounded-xl px-4 py-2.5 text-sm">
                  {kindIcon(e)}
                  <div className="flex-1 min-w-0">
                    <p className="text-zinc-100 font-semibold truncate">{e.reason || (e.kind === "fine" ? "Fine" : e.kind)}</p>
                    <p className="text-zinc-500 text-[11px]">{fmtDate(e.createdAt)}{e.kind === "fine" && e.status === "paid" ? " · Paid" : ""}</p>
                  </div>
                  <span className={`font-extrabold tabular-nums shrink-0 ${amt.cls}`}>{amt.text}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
