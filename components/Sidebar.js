"use client";
import { Users, BarChart3, Crown, LogOut, Home, Shield } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const STAFF = ["moderation", "administration", "internal_affairs", "management", "ownership"];
const MGMT = ["management", "ownership"];

export default function Sidebar({ user }) {
  const pathname = usePathname();

  const tabs = [
    { name: "Dashboard", href: "/", icon: Home, roles: STAFF },
    { name: "Staff", href: "/staff", icon: Users, roles: STAFF },
    { name: "Management", href: "/management", icon: BarChart3, roles: MGMT },
    { name: "Administration", href: "/administration", icon: Crown, roles: ["ownership"] },
  ];

  return (
    <div className="flex flex-col h-full bg-[#09090b]">
      {/* Profile Header */}
      <div className="p-6 border-b border-zinc-800/50">
        <h1 className="text-white font-extrabold text-xl flex items-center gap-2 mb-6 tracking-tight">
          <Shield className="w-5 h-5 text-rose-500" /> ASRP Panel
        </h1>
        {user && (
          <div className="flex items-center gap-3 bg-zinc-900/50 p-2.5 rounded-xl border border-zinc-800/50">
            {user.avatar ? (
              <img src={`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`} className="w-10 h-10 rounded-lg object-cover" alt="" />
            ) : (
              <div className="w-10 h-10 rounded-lg bg-zinc-800 flex items-center justify-center text-zinc-400 font-bold">
                {user.username[0].toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-white text-sm font-bold truncate">{user.global_name || user.username}</p>
              <p className="text-zinc-500 text-xs truncate">@{user.username}</p>
            </div>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        <p className="px-3 text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2 mt-2">Menu</p>
        {tabs.map((t) => {
          const active = pathname === t.href;
          return (
            <Link
              key={t.name}
              href={t.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                active 
                  ? "bg-rose-500/10 text-rose-400 border border-rose-500/20 shadow-[0_0_15px_rgba(225,29,72,0.1)]" 
                  : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent"
              }`}
            >
              <t.icon className={`w-4 h-4 ${active ? "text-rose-400" : "text-zinc-500"}`} /> 
              {t.name}
            </Link>
          );
        })}
      </nav>

      {/* Logout */}
      <div className="p-4 border-t border-zinc-800/50">
        <a href="/api/auth/logout" className="flex items-center justify-center gap-2 text-zinc-400 hover:text-rose-400 bg-zinc-900 hover:bg-rose-500/10 border border-zinc-800 hover:border-rose-500/30 px-3 py-2.5 rounded-xl text-sm font-bold transition-all">
          <LogOut className="w-4 h-4" /> Sign Out
        </a>
      </div>
    </div>
  );
}