"use client";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { confirmAction, notify } from "@/lib/dialog";

const OPTIONS = [
  ["court", "Court records", "court cases, sessions, evidence, and expungement requests"],
  ["jail", "Jail records", "jail sentences and their CAD records"],
  ["warrants", "Warrants", "all warrant records"],
  ["arrests", "Arrests", "all arrest records"],
  ["bolos", "BOLOs", "all BOLO records"],
  ["calls", "Calls", "all CAD call records"],
  ["all", "All CAD records", "all warrants, arrests, jail records, BOLOs, calls, and court records"],
];

export default function TargetedDataWipe({ password }) {
  const [busy, setBusy] = useState("");
  async function wipe(scope, label, details) {
    if (!password) return notify("Enter and verify an owner password first.", "error");
    if (!(await confirmAction({ title: `Delete ${label.toLowerCase()}?`, message: `This permanently deletes ${details}. This cannot be undone.`, confirmText: `Delete ${label}`, danger: true }))) return;
    setBusy(scope);
    try {
      const res = await apiFetch("/api/cad/admin/reset", { method: "POST", body: JSON.stringify({ scope, password }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return notify(data.error || "Reset failed.", "error");
      const count = Object.values(data.results || {}).reduce((sum, value) => sum + Number(value || 0), 0);
      notify(`${label} deleted. ${count.toLocaleString()} record(s) removed.`, "success");
    } catch (e) { notify(e.message || "Could not reach the server.", "error"); }
    finally { setBusy(""); }
  }
  return (
    <div className="rounded-xl border border-red-500/30 bg-red-500/[0.04] p-4">
      <h3 className="text-white font-bold flex items-center gap-2"><Trash2 className="h-4 w-4 text-red-400" /> Targeted CAD data wipes</h3>
      <p className="mt-1 mb-3 text-xs text-zinc-400">Every action requires the verified owner or developer rank password and is audit logged.</p>
      <div className="flex flex-wrap gap-2">
        {OPTIONS.map(([scope, label, details]) => <button key={scope} disabled={!!busy} onClick={() => wipe(scope, label, details)} className="rounded-lg border border-red-500/25 bg-red-600/80 px-3 py-2 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-50"><Trash2 className="mr-1 inline h-3.5 w-3.5" />{busy === scope ? "Deleting..." : `Delete ${label}`}</button>)}
      </div>
    </div>
  );
}
