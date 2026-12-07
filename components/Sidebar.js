"use client";
import { useSession, signIn, signOut } from "next-auth/react";
import { LayoutDashboard, Shield, Users, LogOut, Briefcase, LogIn } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

export default function Sidebar() {
  const { data: session } = useSession();
  const pathname = usePathname();

  // ⚠️ Zum Testen hardcoden wir die Rolle. Später kommt sie aus der API.
  const [userRole] = useState("ownership");

  const links = [
    { name: "Dashboard", href: "/", icon: LayoutDashboard, roles: ["all"] },
    { name: "Administration", href: "/admin", icon: Shield, roles: ["ownership", "management"] },
    { name: "Moderation", href: "/moderation", icon: Users, roles: ["ownership", "management", "internal_affairs", "administration", "moderation"] },
    { name: "Staff Tools", href: "/staff", icon: Briefcase, roles: ["ownership", "management", "internal_affairs", "administration", "moderation"] },
  ];

  return (
    <div className="w-64 bg-[#1a1a1a] h-screen flex flex-col border-r border-gray-800 fixed left-0 top-0">
      <div className="p-6">
        <h1 className="text-red-500 font-bold text-xl flex items-center gap-2">
          <Shield className="w-6 h-6" /> ASRP Panel
        </h1>
      </div>

      <nav className="flex-1 px-4 space-y-2">
        {links.map((link) => {
          if (!link.roles.includes("all") && !link.roles.includes(userRole)) return null;
          const isActive = pathname === link.href;
          return (
            <Link
              key={link.name}
              href={link.href}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                isActive ? "bg-red-600 text-white" : "text-gray-400 hover:bg-gray-800 hover:text-white"
              }`}
            >
              <link.icon className="w-5 h-5" />
              {link.name}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-gray-800">
        {session ? (
          <button
            onClick={() => signOut()}
            className="flex items-center gap-2 text-red-400 hover:text-red-300 w-full px-4 py-2 transition-colors"
          >
            <LogOut className="w-5 h-5" /> Logout
          </button>
        ) : (
          <button
            onClick={() => signIn("discord")}
            className="flex items-center gap-2 text-green-400 hover:text-green-300 w-full px-4 py-2 transition-colors"
          >
            <LogIn className="w-5 h-5" /> Login with Discord
          </button>
        )}
      </div>
    </div>
  );
}