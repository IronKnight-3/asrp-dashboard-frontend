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
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0a] text-gray-500">
        Loading…
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0a] p-4">
        <div className="bg-[#1a1a1a] p-8 rounded-2xl border border-gray-800 text-center max-w-md w-full">
          <Shield className="w-14 h-14 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">ASRP Panel</h1>
          <p className="text-gray-400 mb-6 text-sm">Login with Discord to access the dashboard.</p>
          <a
            href="/api/auth/discord"
            className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-lg font-bold"
          >
            <LogIn className="w-5 h-5" /> Sign in with Discord
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      {/* Mobile Header */}
      <div className="md:hidden fixed top-0 left-0 right-0 bg-[#141414] border-b border-gray-800 p-4 flex items-center justify-between z-50">
        <h1 className="text-red-500 font-bold text-lg">ASRP Panel</h1>
        <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="text-white p-1">
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 bg-black/60 z-40" onClick={() => setMobileMenuOpen(false)}>
          <div
            className="absolute top-16 left-0 right-0 bottom-0 bg-[#141414] p-4 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <Sidebar mobile onClose={() => setMobileMenuOpen(false)} user={user} />
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <div className="hidden md:block fixed left-0 top-0 bottom-0 w-64 z-30">
        <Sidebar user={user} />
      </div>

      {/* Main Content - properly offset from sidebar */}
      <main className="md:ml-64 min-h-screen p-4 md:p-6 lg:p-8">
        <div className="max-w-[1600px] mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}