"use client";
import { Users, BarChart3, Crown, LogOut, Home } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const STAFF = ["moderation", "administration", "internal_affairs", "management", "ownership"];
const MGMT = ["management", "ownership"];

export default function Sidebar({ mobile, onClose, user }) {
  const pathname = usePathname();

  const tabs = [
    { name: "Dashboard", href: "/", icon: Home, roles: STAFF },
    { name: "Staff", href: "/staff", icon: Users, roles: STAFF },
    { name: "Management", href: "/management", icon: BarChart3, roles: MGMT },
    { name: "Administration", href: "/administration", icon: Crown, roles: ["ownership"] },
  ];

  const handleClick = () => {
    if (onClose) onClose();
  };

  return (
    <div style={{ width: mobile ? "100%" : "256px", height: mobile ? "auto" : "100vh", background: "#141414", display: "flex", flexDirection: "column", borderRight: "1px solid #1f2937" }}>
      {/* Header */}
      <div style={{ padding: "1.25rem", borderBottom: "1px solid #1f2937" }}>
        <h1 style={{ color: "#ef4444", fontWeight: "bold", fontSize: "1.125rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Crown style={{ width: "1.25rem", height: "1.25rem" }} /> ASRP Panel
        </h1>
        {user && (
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginTop: "1rem" }}>
            {user.avatar && (
              <img
                src={`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`}
                style={{ width: "2.5rem", height: "2.5rem", borderRadius: "9999px", border: "2px solid #374151" }}
                alt=""
              />
            )}
            <div style={{ minWidth: 0, flex: 1 }}>
              <p style={{ color: "white", fontSize: "0.875rem", fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user.global_name || user.username}</p>
              <p style={{ color: "#6b7280", fontSize: "0.75rem", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>@{user.username}</p>
            </div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav style={{ flex: 1, padding: "1rem 0.75rem", display: "flex", flexDirection: "column", gap: "0.25rem", overflowY: "auto" }}>
        {tabs.map((t) => {
          const active = pathname === t.href;
          return (
            <Link
              key={t.name}
              href={t.href}
              onClick={handleClick}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.75rem",
                padding: "0.625rem 0.75rem",
                borderRadius: "0.5rem",
                fontSize: "0.875rem",
                textDecoration: "none",
                transition: "background 0.15s",
                background: active ? "#dc2626" : "transparent",
                color: active ? "white" : "#9ca3af",
                fontWeight: active ? 500 : 400,
              }}
            >
              <t.icon style={{ width: "1rem", height: "1rem" }} /> {t.name}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div style={{ padding: "0.75rem", borderTop: "1px solid #1f2937" }}>
        <a
          href="/api/auth/logout"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            color: "#f87171",
            padding: "0.5rem 0.75rem",
            borderRadius: "0.5rem",
            textDecoration: "none",
            fontSize: "0.875rem",
          }}
        >
          <LogOut style={{ width: "1rem", height: "1rem" }} /> Logout
        </a>
      </div>
    </div>
  );
}