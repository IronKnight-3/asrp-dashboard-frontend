"use client";
import { useSession } from "next-auth/react";
import { Shield, LogIn, Menu, X } from "lucide-react";
import Sidebar from "./Sidebar";
import { useState } from "react";

function LoginScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0f0f0f] p-4">
      <div className="bg-[#1a1a1a] p-8 rounded-2xl border border-gray-800 text-center max-w-md w-full">
        <Shield className="w-14 h-14 text-red-500 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-white mb-2">ASRP Panel</h1>
        <p className="text-gray-400 mb-6 text-sm">Login with Discord to verify your staff role and access the dashboard.</p>
        <a href="/api/auth/signin/discord" className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-lg font-bold">
          <LogIn className="w-5 h-5" /> Login with Discord
        </a>
      </div>
    </div>
  );
}

export default function AppShell({ children }) {
  const { status } = useSession();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (status === "loading") return <div className="min-h-screen flex items-center justify-center bg-[#0f0f0f] text-gray-500">Loading…</div>;
  if (status === "unauthenticated") return <LoginScreen />;

  return (
    <div className="min-h-screen bg-[#0f0f0f]">
      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 bg-[#1a1a1a] border-b border-gray-800 p-4 flex items-center justify-between z-50">
        <h1 className="text-red-500 font-bold text-lg">ASRP Panel</h1>
        <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="text-white">
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 bg-black/50 z-40" onClick={() => setMobileMenuOpen(false)}>
          <div className="absolute top-16 left-0 right-0 bg-[#1a1a1a] border-b border-gray-800 p-4" onClick={e => e.stopPropagation()}>
            <Sidebar mobile onClose={() => setMobileMenuOpen(false)} />
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <div className="hidden md:block">
        <Sidebar />
      </div>

      {/* Main Content */}
      <main className="md:ml-64 pt-16 md:pt-0 p-4 md:p-8">
        {children}
      </main>
    </div>
  );
}