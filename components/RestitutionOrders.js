"use client";
import { useEffect, useState } from "react";
import { DollarSign, User, Check, Clock, AlertTriangle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction, promptAction } from "@/lib/dialog";

export default function RestitutionOrders({ division }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/cad/restitution?division=${division}`);
      const d = await res.json().catch(() => ({}));
      setOrders(Array.isArray(d.orders) ? d.orders.map(o => ({ ...o.restitution, _id: o._id, caseNumber: o.caseNumber })) : (Array.isArray(d) ? d : []));
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [division, load]);
  useAutoRefresh(["court"], load, 30000);

  async function createOrder() {
    const defendant = await promptAction({ title: "Create restitution order", message: "Defendant name:", placeholder: "John Doe", confirmText: "Next" });
    if (!defendant) return;
    const victim = await promptAction({ title: "Create restitution order", message: "Victim name:", placeholder: "Jane Smith", confirmText: "Next" });
    if (!victim) return;
    const amount = await promptAction({ title: "Create restitution order", message: "Amount ($):", placeholder: "5000", confirmText: "Next" });
    if (!amount) return;
    const reason = await promptAction({ title: "Create restitution order", message: "Reason:", placeholder: "Property damage from burglary", confirmText: "Create" });
    if (!reason) return;
    try {
      const res = await apiFetch("/api/cad/restitution", { method: "POST", body: JSON.stringify({ division, defendantName: defendant, victimName: victim, amount: Number(amount), reason }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Restitution order created.");
      load();
    } catch (e) { notify(e.message || "Failed.", "error"); }
  }

  async function markPaid(o) {
    const ok = await confirmAction({ title: `Mark restitution paid - ${o.defendantName}?`, message: `$${Number(o.amount).toLocaleString()} to ${o.victimName}.`, confirmText: "Mark paid" });
    if (!ok) return;
    try {
      const res = await apiFetch(`/api/cad/restitution/${o._id}/pay`, { method: "PATCH" });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Restitution marked as paid.");
      load();
    } catch (e) { notify(e.message || "Failed.", "error"); }
  }

  const totalOwed = orders.filter((o) => o.status !== "paid").reduce((s, o) => s + (o.amount || 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h3 className="text-white text-sm font-extrabold flex items-center gap-2">
          <DollarSign size={16} className="text-emerald-400" /> Restitution orders ({orders.length})
        </h3>
        <button onClick={createOrder} className="px-3 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-bold">Create order</button>
      </div>
      {totalOwed > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-3.5 py-2.5">
          <p className="text-amber-300 text-xs font-bold">Total outstanding: ${totalOwed.toLocaleString()}</p>
        </div>
      )}
      {loading ? (
        <p className="text-zinc-500 text-sm italic">Loading restitution orders...</p>
      ) : orders.length === 0 ? (
        <p className="text-zinc-500 text-sm italic">No restitution orders. Create one to order defendant payments to victims.</p>
      ) : (
        <div className="space-y-2">
          {orders.map((o) => (
            <div key={o._id} className="bg-black/40 border border-white/10 rounded-xl px-3.5 py-3 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-[10px] font-bold uppercase rounded-full border px-1.5 py-0.5 ${o.status === "paid" ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" : "bg-amber-500/15 text-amber-300 border-amber-500/30"}`}>
                  {o.status || "pending"}
                </span>
                <span className="text-white text-sm font-bold">{o.defendantName} → {o.victimName}</span>
                <span className="text-emerald-300 text-sm font-extrabold ml-auto">${Number(o.amount).toLocaleString()}</span>
              </div>
              <p className="text-zinc-500 text-[11px]">{o.reason} · {o.createdAt ? new Date(o.createdAt).toLocaleDateString() : ""}</p>
              {o.status !== "paid" && (
                <button onClick={() => markPaid(o)} className="px-2.5 py-1.5 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-bold">Mark paid</button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
EOF
echo "Created"