"use client";
import { useEffect, useState } from "react";
import { Shield, LogIn, Menu, X } from "lucide-react";
import Sidebar from "./Sidebar";

export default function AppShell({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    // 1. Silently ping the Render API to wake it up while the user is looking at the dashboard
    const API = process.env.NEXT_PUBLIC_API_URL || 'https://asrp-dash-start.onrender.com';
    fetch(`${API}/`).catch(() => {});

    // 2. Load the user from the secure cookie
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
          <a href="/api/auth/discord" className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-lg font-bold transition-colors">
            <LogIn className="w-5 h-5" /> Sign in with Discord
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full bg-[#0a0a0a] overflow-hidden text-gray-200">
      
      {/* Mobile Top Header */}
      <div className="lg:hidden fixed top-0 inset-x-0 h-16 bg-[#141414] border-b border-gray-800 flex items-center justify-between px-4 z-40">
        <div className="flex items-center gap-2 font-bold text-white">
          <Shield className="text-red-500 w-6 h-6" /> ASRP Panel
        </div>
        <button onClick={() => setIsOpen(true)} className="text-gray-400 hover:text-white p-2">
          <Menu className="w-6 h-6" />
        </button>
      </div>

      {/* Desktop Sidebar */}
      <div className="hidden lg:flex w-64 flex-col bg-[#141414] border-r border-gray-800 shrink-0 h-full">
        <Sidebar user={user} />
      </div>

      {/* Mobile Sidebar Drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setIsOpen(false)} />
          <div className="relative w-64 max-w-[80%] flex flex-col bg-[#141414] border-r border-gray-800 animate-in slide-in-from-left duration-200 h-full">
            <button onClick={() => setIsOpen(false)} className="absolute top-4 right-4 text-gray-400 hover:text-white z-50">
              <X className="w-6 h-6" />
            </button>
            <Sidebar user={user} />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto pt-16 lg:pt-0">
        <div className="p-4 lg:p-8 w-full max-w-[1400px] mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}