"use client";
import { useEffect, useState } from "react";
import { Shield, LogIn, Menu, X } from "lucide-react";
import Sidebar from "./Sidebar";

export default function AppShell({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
      {/* Desktop Sidebar */}
      <div style={{ display: "none", width: "256px", flexShrink: 0 }} className="md:block">
        <Sidebar user={user} />
      </div>

      {/* Mobile Header */}
      <div style={{ display: "flex", position: "fixed", top: 0, left: 0, right: 0, background: "#141414", borderBottom: "1px solid #1f2937", padding: "1rem", alignItems: "center", justifyContent: "space-between", zIndex: 50 }} className="md:hidden">
        <h1 style={{ color: "#ef4444", fontWeight: "bold", fontSize: "1.125rem" }}>ASRP Panel</h1>
        <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} style={{ color: "white", padding: "0.25rem", background: "none", border: "none", cursor: "pointer" }}>
          {mobileMenuOpen ? <X style={{ width: "1.5rem", height: "1.5rem" }} /> : <Menu style={{ width: "1.5rem", height: "1.5rem" }} />}
        </button>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 40 }} className="md:hidden" onClick={() => setMobileMenuOpen(false)}>
          <div
            style={{ position: "absolute", top: "4rem", left: 0, right: 0, bottom: 0, background: "#141414", padding: "1rem", overflowY: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            <Sidebar mobile onClose={() => setMobileMenuOpen(false)} user={user} />
          </div>
        </div>
      )}

      {/* Main Content */}
      <main style={{ flex: 1, padding: "1rem", overflowY: "auto" }} className="md:p-6">
        <div style={{ maxWidth: "100rem", margin: "0 auto", marginTop: mobileMenuOpen ? "4rem" : "0" }} className="md:mt-0">
          {children}
        </div>
      </main>
    </div>
  );
}