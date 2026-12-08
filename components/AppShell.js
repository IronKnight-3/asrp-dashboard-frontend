"use client";
import { useEffect, useState } from "react";
import { Shield, LogIn } from "lucide-react";
import Sidebar from "./Sidebar";

export default function AppShell({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        setUser(data.user);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0a0a", color: "#6b7280" }}>
        Loading…
      </div>
    );
  }

  if (!user) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0a0a", padding: "1rem" }}>
        <div style={{ background: "#1a1a1a", padding: "2rem", borderRadius: "1rem", border: "1px solid #1f2937", textAlign: "center", maxWidth: "28rem", width: "100%" }}>
          <Shield style={{ width: "3.5rem", height: "3.5rem", color: "#ef4444", margin: "0 auto 1rem" }} />
          <h1 style={{ fontSize: "1.5rem", fontWeight: "bold", color: "white", marginBottom: "0.5rem" }}>ASRP Panel</h1>
          <p style={{ color: "#9ca3af", marginBottom: "1.5rem", fontSize: "0.875rem" }}>Login with Discord to access the dashboard.</p>
          <a
            href="/api/auth/discord"
            style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", background: "#4f46e5", color: "white", padding: "0.75rem 1.5rem", borderRadius: "0.5rem", fontWeight: "bold", textDecoration: "none" }}
          >
            <LogIn style={{ width: "1.25rem", height: "1.25rem" }} /> Sign in with Discord
          </a>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#0a0a0a" }}>
      {/* Sidebar - immer links, feste Breite */}
      <div style={{ width: "256px", flexShrink: 0, height: "100vh", position: "sticky", top: 0 }}>
        <Sidebar user={user} />
      </div>

      {/* Main Content - nimmt restlichen Platz */}
      <main style={{ flex: 1, padding: "1.5rem", overflowY: "auto", minHeight: "100vh" }}>
        <div style={{ maxWidth: "100rem", margin: "0 auto" }}>
          {children}
        </div>
      </main>
    </div>
  );
}