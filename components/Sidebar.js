"use client";
import { Users, BarChart3, Crown, LogOut, Home, Shield, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const STAFF = ["moderation", "administration", "internal_affairs", "management", "ownership"];
const MGMT = ["management", "ownership"];

export default function Sidebar({ user }) {
  const pathname = usePathname();

  const tabs = [
    { name: "Dashboard", href: "/", icon: Home, roles: STAFF },
    { name: "Staff Panel", href: "/staff", icon: Users, roles: STAFF },
    { name: "Management", href: "/management", icon: BarChart3, roles: MGMT },
    { name: "Administration", href: "/administration", icon: Crown, roles: ["ownership"] },
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className="h-16 flex items-center px-6 border-b border-zinc-800/50">
        <h1 className="text-white font-extrabold text-lg flex items-center gap-2.5 tracking-tight">
          <div className="w-7 h-7 rounded-lg bg-rose-500/20 flex items-center justify-center border border-rose-500/30">
            <Shield className="w-4 h-4 text-rose-500" />
          </div>
          ASRP Panel
        </h1>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        <p className="px-3 text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-3 mt-2">Menu</p>
        {tabs.map((t) => {
          const active = pathname === t.href;
          return (
            <Link
              key={t.name}
              href={t.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
                active 
                  ? "bg-rose-500/10 text-rose-400 border border-rose-500/20 shadow-[0_0_15px_rgba(225,29,72,0.1)]" 
                  : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100 border border-transparent"
              }`}
            >
              <t.icon className={`w-4 h-4 transition-colors ${active ? "text-rose-400" : "text-zinc-500 group-hover:text-zinc-300"}`} /> 
              {t.name}
              {active && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(225,29,72,0.8)]" />}
            </Link>
          );
        })}
      </nav>

      {/* User Profile */}
      <div className="p-4 border-t border-zinc-800/50">
        <div className="flex items-center gap-3 bg-[#18181b] p-3 rounded-xl border border-zinc-800/80 mb-4 hover:border-zinc-700 transition-colors cursor-pointer">
          {user.avatar ? (
            <img src={`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`} className="w-9 h-9 rounded-full object-cover border border-zinc-700" alt="" />
          ) : (
            <div className="w-9 h-9 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-400 font-bold border border-zinc-700">
              {user.username[0].toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-white text-sm font-bold truncate">{user.global_name || user.username}</p>
            <p className="text-zinc-500 text-[11px] font-mono truncate">@{user.username}</p>
          </div>
          <Settings className="w-4 h-4 text-zinc-600 hover:text-white transition-colors" />
        </div>
        
        <a href="/api/auth/logout" className="flex items-center justify-center gap-2 text-zinc-400 hover:text-rose-400 bg-zinc-900 hover:bg-rose-500/10 border border-zinc-800 hover:border-rose-500/30 px-3 py-2.5 rounded-xl text-sm font-bold transition-all duration-200">
          <LogOut className="w-4 h-4" /> Sign Out
        </a>
      </div>
    </div>
  );
}