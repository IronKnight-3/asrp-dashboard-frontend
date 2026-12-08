"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { useSession } from "next-auth/react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
const Ctx = createContext({ role: null, loading: true });

export function RoleProvider({ children }) {
  const { data: session } = useSession();
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session?.accessToken) { setLoading(false); return; }
    setLoading(true);
    fetch(`${API}/api/me/role`, { headers: { Authorization: `Bearer ${session.accessToken}` } })
      .then(r => r.ok ? r.json() : { role: null })
      .then(d => { setRole(d.role); setLoading(false); })
      .catch(() => { setRole(null); setLoading(false); });
  }, [session?.accessToken]);

  return <Ctx.Provider value={{ role, loading }}>{children}</Ctx.Provider>;
}
export const useRole = () => useContext(Ctx);