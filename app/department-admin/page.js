"use client";
import { Building2 } from "lucide-react";
import CadAdminPanel from "@/components/CadAdminPanel";

// Department Administration tab — visible to holders of the Department
// Administration Discord role (1459609014823424075) and the management
// team. The panel (department heads, ranks, dispatchers, bodycam,
// deployment pings, per-division rosters) is the same one served at
// /cad/admin; requireDeptAdmin locks this surface to dept admins +
// management even though heads keep /cad/admin access. The API
// enforces the same rule on every mutation.
export default function DepartmentAdminPage() {
  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 space-y-5">
      <div className="flex items-center gap-2">
        <span className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center"><Building2 className="w-5 h-5 text-rose-400" /></span>
        <div>
          <h1 className="text-xl font-bold text-white leading-tight">Department Administration</h1>
          <p className="text-xs text-zinc-400">CAD departments — heads, ranks, rosters, dispatchers &amp; settings for every division.</p>
        </div>
      </div>
      <CadAdminPanel embedded requireDeptAdmin />
    </div>
  );
}
