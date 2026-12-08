"use client";
import { useRole } from "@/components/RoleContext";
export default function AdministrationPage() {
  const { role } = useRole();
  if(role!=="ownership") return <p className="text-red-500">Access denied – Ownership only.</p>;
  return <div><h1 className="text-3xl font-bold text-white">Administration</h1><p className="text-gray-400 mt-2">Coming next – tell me what you want here.</p></div>;
}