"use client";
import { Users, BarChart3, Crown, LogOut, Home, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const STAFF = ["moderation", "administration", "internal_affairs", "management", "ownership"];
const MGMT = ["management", "ownership"];

export default function Sidebar({ user, closeSidebar }) {
  const pathname = usePathname();

  const tabs = [
    { name: "Dashboard", href: "/", icon: Home, roles: STAFF },
    { name: "Staff", href: "/staff", icon: Users, roles: STAFF },
    { name: "Management", href: "/management", icon: BarChart3, roles: MGMT },
    { name: "Administration", href: "/administration", icon: Crown, roles: ["ownership"] },
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-5 border-b border-gray-800 flex items-center justify-between">
        <div>
          <h1 className="text-red-500 font-bold text-lg flex items-center gap-2">
            <Crown className="w-5 h-5" /> ASRP Panel
          </h1>
          {user && (
            <div className="flex items-center gap-3 mt-4">
              {user.avatar && (
                <img src={`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`} className="w-10 h-10 rounded-full border-2 border-gray-700" alt="" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-white text-sm font-medium truncate">{user.global_name || user.username}</p>
                <p className="text-gray-500 text-xs truncate">@{user.username}</p>
              </div>
            </div>
          )}
        </div>
        {/* Mobile Close Button */}
        <button onClick={closeSidebar} className="lg:hidden text-gray-400 hover:text-white">
          <X className="w-6 h-6" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {tabs.map((t) => {
          const active = pathname === t.href;
          return (
            <Link
              key={t.name}
              href={t.href}
              onClick={closeSidebar}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                active ? "bg-red-600 text-white font-medium" : "text-gray-400 hover:bg-gray-800 hover:text-white"
              }`}
            >
              <t.icon className="w-4 h-4" /> {t.name}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-gray-800">
        <a href="/api/auth/logout" className="flex items-center gap-2 text-red-400 hover:bg-red-500/10 px-3 py-2 rounded-lg text-sm transition-colors">
          <LogOut className="w-4 h-4" /> Logout
        </a>
      </div>
    </div>
  );
}