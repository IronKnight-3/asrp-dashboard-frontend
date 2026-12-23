"use client";
import { useState } from "react";
import { Building2, AlertTriangle, Trash2 } from "lucide-react";
import CadAdminPanel from "@/components/CadAdminPanel";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction } from "@/lib/dialog";

// Department Administration tab - visible to holders of the Department
// Administration Discord role (1459609014823424075) and the management
// team. The panel (department heads, ranks, dispatchers, bodycam,
// deployment pings, per-division rosters) is the same one served at
// /cad/admin; requireDeptAdmin locks this surface to dept admins +
// management even though heads keep /cad/admin access. The API
// enforces the same rule on every mutation.
export default function DepartmentAdminPage() {
  const [resetting, setResetting] = useState(false);
  async function doReset(scope) {
    if (!(await confirmAction({ title: `Reset ${scope}?`, message: `This permanently deletes all ${scope === 'all' ? 'CAD data (warrants, arrests, sentences, BOLOs, calls, court cases)' : scope} for this guild. This cannot be undone.`, confirmText: "Reset", danger: true }))) return;
    setResetting(true);
    try {
      const r = await apiFetch("/api/cad/admin/reset", { method: "POST", body: JSON.stringify({ scope }) });
      const d = await r.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify(`Reset complete: ${JSON.stringify(d.results)}`);
    } catch { notify("Could not reach the server.", "error"); }
    finally { setResetting(false); }
  }
  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 space-y-5">
      <div className="flex items-center gap-2">
        <span className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center"><Building2 className="w-5 h-5 text-rose-400" /></span>
        <div>
          <h1 className="text-xl font-bold text-white leading-tight">Department Administration</h1>
          <p className="text-xs text-zinc-400">CAD departments - heads, ranks, rosters, dispatchers &amp; settings for every division.</p>
        </div>
      </div>
      <CadAdminPanel embedded requireDeptAdmin />
      <div className="card p-5 space-y-3 border border-red-500/30 bg-red-500/5">
        <h2 className="text-white font-extrabold flex items-center gap-2"><AlertTriangle className="w-5 h-5 text-red-400" /> Danger zone - CAD data reset</h2>
        <p className="text-zinc-400 text-xs">Permanently delete CAD records for this guild. Administration+ only. Cannot be undone.</p>
        <div className="flex flex-wrap gap-2">
          {['all', 'warrants', 'arrests', 'sentences', 'bolos', 'calls', 'court'].map((s) => (
            <button key={s} onClick={() => doReset(s)} disabled={resetting} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-600/80 hover:bg-red-500 text-white text-xs font-bold disabled:opacity-50"><Trash2 className="w-3.5 h-3.5" /> Reset {s}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
