"use client";
import { useEffect, useState } from "react";
import { Shield, Menu, X } from "lucide-react";
import Sidebar from "./Sidebar";
import DialogHost from "./DialogHost";
import SupportChat from "./SupportChat";

export default function AppShell({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // Desktop sidebar collapse (icon rail), remembered per browser.
  useEffect(() => {
    try { if (localStorage.getItem("aksrp-sidebar-collapsed") === "1") setCollapsed(true); } catch {}
  }, []);
  const toggleCollapsed = () => {
    setCollapsed((v) => {
      try { localStorage.setItem("aksrp-sidebar-collapsed", v ? "0" : "1"); } catch {}
      return !v;
    });
  };

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      // /api/auth/me now returns the staff tier too — carry it on the user
      // object so Sidebar/page gating can use user.role everywhere.
      .then((data) => { setUser(data.user ? { ...data.user, role: data.role, isMember: data.isMember, isServerOwner: data.isServerOwner, canViewDiscordStaff: data.canViewDiscordStaff, canReviewAppeals: data.canReviewAppeals, highRankAccess: data.highRankAccess } : null); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#09090b] text-zinc-500 gap-4">
        <Shield className="w-10 h-10 text-rose-500 animate-pulse" />
        <p className="text-sm font-bold tracking-widest uppercase">Loading ASRP...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090b] relative overflow-hidden">
        {/* Background Glow */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-rose-600/10 rounded-full blur-[120px] pointer-events-none" />
        
        <div className="bg-[#18181b]/80 backdrop-blur-2xl p-10 rounded-3xl border border-zinc-800 shadow-2xl text-center max-w-md w-full relative z-10">
          <div className="w-16 h-16 bg-rose-500/10 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-rose-500/20">
            <Shield className="w-8 h-8 text-rose-500" />
          </div>
          <h1 className="text-2xl font-extrabold text-white mb-2 tracking-tight">ASRP Dashboard</h1>
          <p className="text-zinc-400 mb-8 text-sm">Please sign in with Discord to access the panel.</p>
          <a href="/api/auth/discord" className="flex items-center justify-center gap-2 bg-[#5865F2] hover:bg-[#4752C4] text-white px-6 py-3.5 rounded-xl font-bold transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-[#5865F2]/25">
            Sign in with Discord
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full bg-[#09090b] overflow-hidden text-zinc-200">
      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 inset-x-0 h-16 bg-[#09090b]/80 backdrop-blur-xl border-b border-zinc-800 flex items-center justify-between px-4 z-40">
        <div className="flex items-center gap-2 font-extrabold text-white tracking-tight">
          <img src="/logo.svg" alt="" className="w-7 h-7 rounded-lg" /> ASRP Panel
        </div>
        <button onClick={() => setIsOpen(true)} className="text-zinc-400 hover:text-white p-2 rounded-lg hover:bg-zinc-800 transition-colors">
          <Menu className="w-6 h-6" />
        </button>
      </div>

      {/* Desktop Sidebar (collapsible to an icon rail) */}
      <div className={`hidden lg:flex ${collapsed ? "w-[76px]" : "w-[264px]"} transition-[width] duration-200 flex-col bg-zinc-950/80 backdrop-blur-xl border-r border-white/5 shrink-0 h-full z-20 overflow-hidden`}>
        <Sidebar user={user} collapsed={collapsed} onToggleCollapse={toggleCollapsed} />
      </div>

      {/* Mobile Sidebar Overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={() => setIsOpen(false)} />
          <div className="relative w-[260px] max-w-[80%] flex flex-col bg-[#09090b] border-r border-zinc-800 animate-fade-in h-full shadow-2xl">
            <button onClick={() => setIsOpen(false)} className="absolute top-4 right-4 text-zinc-400 hover:text-white z-50 p-2 rounded-lg hover:bg-zinc-800">
              <X className="w-5 h-5" />
            </button>
            <Sidebar user={user} />
          </div>
        </div>
      )}

      <DialogHost />
      <SupportChat />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto pt-16 lg:pt-0 relative">
        {/* Subtle top glow */}
        <div className="absolute top-0 inset-x-0 h-64 bg-gradient-to-b from-zinc-800/20 to-transparent pointer-events-none -z-10" />
        
        <div className="p-4 md:p-6 lg:p-8 w-full max-w-[1600px] mx-auto animate-fade-in pb-20">
          {children}
        </div>
      </main>
    </div>
  );
}