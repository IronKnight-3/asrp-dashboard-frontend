"use client";
import { Users, BarChart3, Crown, LogOut, Home, Shield, Settings, Gamepad2, Gavel, UserCheck, Flag, Lightbulb, Medal, Scale, PanelLeftClose, PanelLeftOpen, Siren, CreditCard, Store } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ROLE_LABELS } from "@/lib/roles";

export default function Sidebar({ user, collapsed = false, onToggleCollapse = null }) {
  const pathname = usePathname();
  const role = user?.role || null;

  const STAFF = ["moderation", "administration", "internal_affairs", "management", "ownership"];
  const tabs = [
    { name: "Dashboard", href: "/", icon: Home, roles: STAFF },
    { name: "Play", href: "/play", icon: Gamepad2, roles: [...STAFF, "member"] },
    { name: "CAD", href: "/cad", icon: Siren, roles: [...STAFF, "member"] },
    { name: "Staff Panel", href: "/staff", icon: Users, roles: STAFF },
    { name: "My Staff", href: "/my-staff", icon: UserCheck, roles: STAFF },
    { name: "High Ranks", href: "/high-ranks", icon: Medal, roles: [], flag: (u) => !!u?.highRankAccess },
    { name: "Report Player", href: "/report", icon: Flag, roles: [...STAFF, "member"] },
    { name: "Suggestions", href: "/suggestions", icon: Lightbulb, roles: [...STAFF, "member"] },
    { name: "Appeals", href: "/appeals", icon: Scale, roles: [...STAFF, "member"] },
    { name: "Licenses", href: "/licenses", icon: CreditCard, roles: [...STAFF, "member"] },
    { name: "Businesses", href: "/businesses", icon: Store, roles: [...STAFF, "member"] },
    { name: "Court", href: "/court", icon: Gavel, roles: [...STAFF, "member"] },
    { name: "Management", href: "/management", icon: BarChart3, roles: ["management", "ownership"] },
    { name: "Administration", href: "/administration", icon: Crown, roles: ["ownership"] },
    { name: "Discord Staff", href: "/discord-staff", icon: Gavel, roles: ["administration", "ownership"], flag: (u) => !!u?.canViewDiscordStaff },
  ];

  // Fail closed: while the role is loading (or unresolved) show nothing
  // rather than flashing every link. Community members (role 'member')
  // only ever see Play. The API enforces access server-side regardless.
  const visibleTabs = tabs.filter((t) => (role && t.roles.includes(role)) || (t.flag && t.flag(user)));

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Brand */}
      <div className={`h-16 flex items-center ${collapsed ? "px-2 justify-center" : "px-5"} border-b border-white/5 shrink-0`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <img src="/logo.svg" alt="AKSRP logo" className="w-9 h-9 rounded-lg shrink-0 drop-shadow-[0_0_10px_rgba(185,28,28,0.5)]" />
          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <p className="text-white font-extrabold text-[15px] tracking-tight truncate">AKSRP Panel</p>
              <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest truncate">Web Dashboard</p>
            </div>
          )}
        </div>
        {onToggleCollapse && !collapsed && (
          <button onClick={onToggleCollapse} title="Collapse sidebar" aria-label="Collapse sidebar" className="ml-auto shrink-0 p-2 rounded-lg text-zinc-500 hover:text-white hover:bg-white/5 transition-colors cursor-pointer">
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>
      {onToggleCollapse && collapsed && (
        <button onClick={onToggleCollapse} title="Expand sidebar" aria-label="Expand sidebar" className="mx-3 mt-3 shrink-0 flex items-center justify-center p-2 rounded-lg text-zinc-500 hover:text-white hover:bg-white/5 transition-colors cursor-pointer">
          <PanelLeftOpen className="w-4 h-4" />
        </button>
      )}

      {/* Nav */}
      <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto min-h-0">
        {!collapsed && <p className="px-3 text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2.5 mt-1">Menu</p>}
        {visibleTabs.map((t) => {
          const active = pathname === t.href;
          return (
            <Link
              key={t.name}
              href={t.href}
              title={t.name}
              className={`flex items-center ${collapsed ? "justify-center px-0" : "gap-3 px-3"} py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                active
                  ? "bg-rose-500/10 text-rose-300 border border-rose-500/25 shadow-[0_0_18px_rgba(225,29,72,0.12)]"
                  : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100 border border-transparent"
              }`}
            >
              <t.icon className={`w-4 h-4 shrink-0 transition-colors ${active ? "text-rose-400" : "text-zinc-500 group-hover:text-zinc-300"}`} />
              {!collapsed && <span className="truncate">{t.name}</span>}
              {!collapsed && active && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.9)] shrink-0" />}
            </Link>
          );
        })}
      </nav>

      {/* User Profile */}
      <div className="p-3.5 border-t border-white/5 shrink-0">
        <div className={`flex items-center ${collapsed ? "justify-center px-2 flex-col gap-2" : "gap-3"} bg-white/[0.03] p-3 rounded-xl border border-white/5 mb-3 hover:border-white/10 transition-colors`}> 
          {user.avatar ? (
            <img src={`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`} className="w-9 h-9 rounded-full object-cover border border-white/10 shrink-0" alt="" />
          ) : (
            <div className="w-9 h-9 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-300 font-bold border border-white/10 shrink-0">
              {(user.username || "?")[0].toUpperCase()}
            </div>
          )}
          {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="text-white text-sm font-bold truncate">{user.global_name || user.username}</p>
            <p className="text-zinc-500 text-[11px] font-mono truncate">@{user.username}</p>
            {role && (
              <span className="inline-block mt-1 text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-300 border border-rose-500/20">
                {ROLE_LABELS[role] || role}
              </span>
            )}
          </div>
          )}
          {role !== "member" && (
          <Link
            href="/settings"
            title="Personal settings"
            aria-label="Personal settings"
            className={`shrink-0 p-1.5 -m-1.5 rounded-lg transition-all duration-300 hover:bg-white/5 group/gear ${pathname === "/settings" ? "text-rose-400" : "text-zinc-500 hover:text-zinc-200"}`}
          >
            <Settings className="w-4 h-4 transition-transform duration-300 group-hover/gear:rotate-90" />
          </Link>
          )}
        </div>

        <a href="/api/auth/logout" title="Sign Out" className="flex items-center justify-center gap-2 text-zinc-400 hover:text-rose-300 bg-white/[0.03] hover:bg-rose-500/10 border border-white/5 hover:border-rose-500/25 px-3 py-2.5 rounded-xl text-sm font-bold transition-all duration-200">
          <LogOut className="w-4 h-4 shrink-0" /> {!collapsed && "Sign Out"}
        </a>
      </div>
    </div>
  );
}
