"use client";
import { useSession } from "next-auth/react";
import { Shield, LogIn } from "lucide-react";
import Sidebar from "./Sidebar";

function LoginScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0f0f0f]">
      <div className="bg-[#1a1a1a] p-10 rounded-2xl border border-gray-800 text-center max-w-md w-full">
        <Shield className="w-14 h-14 text-red-500 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-white mb-2">ASRP Panel</h1>
        <p className="text-gray-400 mb-6">Login with Discord to verify your staff role and access the dashboard.</p>
        <a href="/api/auth/signin/discord" className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-lg font-bold">
          <LogIn className="w-5 h-5" /> Login with Discord
        </a>
      </div>
    </div>
  );
}

export default function AppShell({ children }) {
  const { status } = useSession();
  if (status === "loading") return <div className="min-h-screen flex items-center justify-center bg-[#0f0f0f] text-gray-500">Loading…</div>;
  if (status === "unauthenticated") return <LoginScreen />;
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 ml-64 p-8">{children}</main>
    </div>
  );
}