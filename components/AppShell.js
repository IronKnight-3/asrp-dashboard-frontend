"use client";
import { useEffect, useState } from "react";
import { Shield, LogIn, Menu, X } from "lucide-react";
import Sidebar from "./Sidebar";

export default function AppShell({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => { setUser(data.user); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090b] text-zinc-500">
        <div className="flex flex-col items-center gap-4">
          <Shield className="w-10 h-10 text-rose-500 animate-pulse" />
          <p className="text-sm font-medium tracking-widest uppercase">Authenticating…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090b] p-4 relative overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-rose-600/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="bg-[#18181b]/80 backdrop-blur-xl p-10 rounded-3xl border border-zinc-800/80 text-center max-w-md w-full shadow-2xl relative z-10">
          <div className="w-20 h-20 bg-rose-600/20 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-rose-500/30">
            <Shield className="w-10 h-10 text-rose-500" />
          </div>
          <h1 className="text-3xl font-extrabold text-white mb-2 tracking-tight">ASRP Panel</h1>
          <p className="text-zinc-400 mb-8 text-sm">Login with Discord to access the dashboard.</p>
          <a href="/api/auth/discord" className="flex items-center justify-center gap-2 bg-[#5865F2] hover:bg-[#4752C4] text-white px-6 py-3.5 rounded-xl font-bold transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-[#5865F2]/30">
            <LogIn className="w-5 h-5" /> Sign in with Discord
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full bg-[#09090b] overflow-hidden text-zinc-200">
      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 inset-x-0 h-16 bg-[#09090b]/80 backdrop-blur-md border-b border-zinc-800 flex items-center justify-between px-4 z-40">
        <div className="flex items-center gap-2 font-bold text-white">
          <Shield className="text-rose-500 w-6 h-6" /> ASRP
        </div>
        <button onClick={() => setIsOpen(true)} className="text-zinc-400 hover:text-white p-2 rounded-lg hover:bg-zinc-800 transition-colors">
          <Menu className="w-6 h-6" />
        </button>
      </div>

      {/* Desktop Sidebar */}
      <div className="hidden lg:flex w-64 flex-col bg-[#09090b] border-r border-zinc-800 shrink-0 h-full">
        <Sidebar user={user} />
      </div>

      {/* Mobile Sidebar overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={() => setIsOpen(false)} />
          <div className="relative w-64 max-w-[80%] flex flex-col bg-[#09090b] border-r border-zinc-800 animate-fade-in h-full shadow-2xl">
            <button onClick={() => setIsOpen(false)} className="absolute top-4 right-4 text-zinc-400 hover:text-white z-50 p-2 rounded-lg hover:bg-zinc-800">
              <X className="w-6 h-6" />
            </button>
            <Sidebar user={user} />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto pt-16 lg:pt-0 relative">
        {/* Subtle background glow */}
        <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-rose-500/5 rounded-full blur-[120px] pointer-events-none -z-10" />
        
        <div className="p-4 lg:p-8 w-full max-w-[1400px] mx-auto animate-fade-in">
          {children}
        </div>
      </main>
    </div>
  );
}