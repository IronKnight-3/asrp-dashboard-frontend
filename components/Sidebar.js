"use client";
import { useSession, signOut } from "next-auth/react";
import { Users, BarChart3, Crown, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRole } from "./RoleContext";

const STAFF = ["moderation", "administration", "internal_affairs", "management", "ownership"];
const MGMT = ["management", "ownership"];

export default function Sidebar({ mobile, onClose }) {
  const { data: session } = useSession();
  const { role } = useRole();
  const pathname = usePathname();

  const tabs = [
    { name: "Staff", href: "/staff", icon: Users, roles: STAFF },
    { name: "Management", href: "/management", icon: BarChart3, roles: MGMT },
    { name: "Administration", href: "/administration", icon: Crown, roles: ["ownership"] },
  ];

  const handleClick = () => {
    if (onClose) onClose();
  };

  return (
    <div className={`${mobile ? "w-full" : "w-64 h-screen fixed left-0 top-0"} bg-[#1a1a1a] flex flex-col border-r border-gray-800`}>
      {!mobile && (
        <div className="p-6">
          <h1 className="text-red-500 font-bold text-xl flex items-center gap-2">
            <Crown className="w-6 h-6" /> ASRP Panel
          </h1>
          {role && <p className="text-gray-500 text-xs mt-1 capitalize">Role: {role}</p>}
        </div>
      )}
      <nav className="flex-1 px-4 space-y-2">
        {tabs.map((t) => {
          if (!role || !t.roles.includes(role)) return null;
          const active = pathname === t.href;
          return (
            <Link key={t.name} href={t.href} onClick={handleClick}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${active ? "bg-red-600 text-white" : "text-gray-400 hover:bg-gray-800 hover:text-white"}`}>
              <t.icon className="w-5 h-5" /> {t.name}
            </Link>
          );
        })}
      </nav>
      <div className="p-4 border-t border-gray-800">
        <div className="flex items-center gap-3 px-2 mb-3">
          <img src={session?.user?.image} className="w-9 h-9 rounded-full" alt="" />
          <span className="text-white text-sm truncate">{session?.user?.name}</span>
        </div>
        <button onClick={() => signOut()} className="flex items-center gap-2 text-red-400 hover:text-red-300 w-full px-4 py-2">
          <LogOut className="w-5 h-5" /> Logout
        </button>
      </div>
    </div>
  );
}