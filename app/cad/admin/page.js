"use client";
import CadAdminPanel from "@/components/CadAdminPanel";

// The CAD admin panel now lives in components/CadAdminPanel.js so the
// Department Administration tab (/department-admin) can reuse it for
// Dept Admin role holders + management. This route stays for existing
// links (CAD page, sidebar, command palette) and department heads.
export default function CadAdminPage() {
  return <CadAdminPanel />;
}
