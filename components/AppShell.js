"use client";
import { useEffect, useState, useRef } from "react";
import { Shield, Menu, X, Eye, Lock } from "lucide-react";
import { moduleForPath, moduleLabel } from "@/lib/webControl";
import { devCanVisitPath } from "@/lib/devPerms";
import WebBlockedScreen from "./WebBlockedScreen";
import { apiFetch } from "@/lib/api";
import { ROLE_LABELS } from "@/lib/roles";
import Sidebar from "./Sidebar";
import DialogHost from "./DialogHost";
import CommandPalette from "./CommandPalette";
import SupportChat from "./SupportChat";
import CourtSessionOverlay from "./CourtSessionOverlay";
import { usePathname } from "next/navigation";

// 12h/24h clock preference (Personal Settings, aksrp-pref-clock): wrap
// Intl.DateTimeFormat once at module load so EVERY toLocaleString/
// toLocaleTimeString/date format site-wide honours it. Checked live per
// call, so changing the setting applies on the next render/navigation.
if (typeof window !== "undefined") {
  try {
    const _OrigDTF = Intl.DateTimeFormat;
    const _WrappedDTF = function (locale, options) {
      let opts = options;
      try {
        const pref = window.localStorage.getItem("aksrp-pref-clock");
        if (pref === "h12" || pref === "h23") {
          opts = { ...(options || {}), hourCycle: pref };
          delete opts.hour12;
        }
      } catch {}
      return new _OrigDTF(locale, opts);
    };
    _WrappedDTF.prototype = _OrigDTF.prototype;
    _WrappedDTF.supportedLocalesOf = _OrigDTF.supportedLocalesOf.bind(_OrigDTF);
    Intl.DateTimeFormat = _WrappedDTF;
  } catch {}
}

// Emergency owner unlock (shown on the Web Control lock screen): if the
// owner is ever locked out by their own site lock, entering the emergency
// owner password lifts it. Inline error text (the global toast host is not
// mounted on the lock screen).
function EmergencyUnlock() {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    if (!pw || busy) return;
    setBusy(true); setErr("");
    try {
      const r = await apiFetch("/api/webcontrol/emergency-unlock", { method: "POST", body: JSON.stringify({ password: pw }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || d.error) throw new Error(d.error || "Unlock failed.");
      window.location.reload();
    } catch (e2) {
      setErr(e2.message || "Unlock failed.");
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="mt-8 border-t border-white/10 pt-6">
      <p className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">Server owner locked out?</p>
      <div className="flex gap-2 mt-3">
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Emergency owner password" autoComplete="off" className="flex-1 min-w-0 bg-white/5 border border-white/10 rounded-lg px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-rose-500/50" />
        <button type="submit" disabled={busy} className="px-4 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-sm font-bold transition-all shrink-0">{busy ? "Unlocking..." : "Unlock"}</button>
      </div>
      {err && <p className="text-rose-400 text-xs mt-2">{err}</p>}
    </form>
  );
}

export default function AppShell({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [previewRole, setPreviewRole] = useState(null);
  const [webControl, setWebControl] = useState(null);
  const [webBlocked, setWebBlocked] = useState(false);
  const [apiDown, setApiDown] = useState(false);
  const wasDownRef = useRef(false);
  const pathname = usePathname();
  // Public pages that work without Discord sign-in (status + ban check).
  const isPublicPage = pathname === "/status" || pathname === "/ban-check" || pathname === "/changelog" || pathname === "/appeal-check" || pathname === "/offline";

  // Desktop sidebar collapse (icon rail), remembered per browser.
  useEffect(() => {
    try { if (localStorage.getItem("aksrp-sidebar-collapsed") === "1") setCollapsed(true); } catch {}
  }, []);

  // Personal Settings site prefs (this browser): reduced-motion toggle +
  // sidebar default, applied live when settings change them.
  useEffect(() => {
    const apply = () => {
      try {
        document.documentElement.classList.toggle("aksrp-reduced-motion", localStorage.getItem("aksrp-pref-motion") === "reduced");
        document.documentElement.classList.toggle("aksrp-compact", localStorage.getItem("aksrp-pref-density") === "compact");
        const accent = localStorage.getItem("aksrp-pref-accent") || "";
        if (["amber", "sky", "emerald", "violet"].includes(accent)) document.documentElement.dataset.accent = accent;
        else delete document.documentElement.dataset.accent;
        setCollapsed(localStorage.getItem("aksrp-sidebar-collapsed") === "1");
      } catch {}
    };
    apply();
    window.addEventListener("aksrp-prefs-changed", apply);
    return () => window.removeEventListener("aksrp-prefs-changed", apply);
  }, []);
  const toggleCollapsed = () => {
    setCollapsed((v) => {
      try { localStorage.setItem("aksrp-sidebar-collapsed", v ? "0" : "1"); } catch {}
      return !v;
    });
  };

  useEffect(() => {
    let cancelled = false;
    const load = () => fetch("/api/auth/me")
      .then((r) => { if (!r.ok) throw new Error("api-down"); return r.json(); })
      // /api/auth/me now returns the staff tier too - carry it on the user
      // object so Sidebar/page gating can use user.role everywhere.
      .then((data) => {
        if (cancelled) return;
        if (wasDownRef.current) { wasDownRef.current = false; window.location.reload(); return; }
        setApiDown(false);
        setWebControl(data.webControl || { siteLocked: false, lockedModules: [] });
        setWebBlocked(!!data.webBlocked);
        if (!data.user) { setUser(null); setLoading(false); return; }
        const actualRole = data.role || null;
        let merged = { ...data.user, role: actualRole, devPermissions: data.devPermissions || null, devRankId: data.devRankId || null, isMember: data.isMember, isServerOwner: data.isServerOwner, canViewDiscordStaff: data.canViewDiscordStaff, canReviewAppeals: data.canReviewAppeals, highRankAccess: data.highRankAccess, canAccessTrainings: !!data.canAccessTrainings, isTrainer: !!data.isTrainer, hasCadAccess: !!data.hasCadAccess, webControl: data.webControl || null };
        // Role preview (Administration → Role Preview): Administration /
        // Ownership can visually preview the site as another tier. Visual
        // only - the API still enforces the real role server-side.
        try {
          const stored = sessionStorage.getItem("aksrp-role-preview");
          const canPreview = actualRole === "administration" || actualRole === "ownership" || !!data.isServerOwner;
          if (stored && canPreview && stored !== actualRole) {
            merged = { ...merged, role: stored, isMember: stored === "member" || stored === "trainee", isServerOwner: false, canViewDiscordStaff: stored === "administration" || stored === "ownership", canReviewAppeals: false, highRankAccess: false, canAccessTrainings: stored === "trainee" ? true : !!data.canAccessTrainings, isTrainer: stored === "ownership" || stored === "management" };
            setPreviewRole(stored);
          }
        } catch {}
        setUser(merged); setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        wasDownRef.current = true;
        setApiDown(true);
        setLoading(false);
      });
    load();
    // Poll for recovery while the API is down; reload once it answers.
    const t = setInterval(() => { if (apiDown) load(); }, 5000);
    return () => { cancelled = true; clearInterval(t); };
  }, [apiDown]);

  const exitPreview = () => { try { sessionStorage.removeItem("aksrp-role-preview"); } catch {} window.location.reload(); };

  // Web Control: the server owner can lock the whole site or modules.
  // The API enforces this server-side; these screens mirror it. The
  // owner always bypasses (API reports unlocked state for them).
  const lockedModules = user?.isServerOwner ? [] : (webControl?.lockedModules || []);
  const currentModule = moduleForPath(pathname);
  const moduleLocked = !!(currentModule && lockedModules.includes(currentModule));
  const devBlocked = !!(user?.isDeveloper && !user?.isServerOwner && !devCanVisitPath(user?.devPermissions, pathname));

  // Presence: heartbeat whenever the user moves to another page, so Web
  // Control shows the section they are actually on (not just "online").
  // The path must be sent explicitly - the API only stores a section when
  // it receives one. Re-pinged every couple of minutes so a user who stays
  // on one page keeps showing as online.
  useEffect(() => {
    if (!user || !pathname) return;
    const ping = () => apiFetch("/api/presence/heartbeat", { method: "POST", body: { path: pathname } }).catch(() => null);
    ping();
    const t = setInterval(ping, 100000);
    return () => clearInterval(t);
  }, [user, pathname]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#09090b] text-zinc-500 gap-4">
        <Shield className="w-10 h-10 text-rose-500 animate-pulse" />
        <p className="text-sm font-bold tracking-widest uppercase">Loading AKSRP...</p>
      </div>
    );
  }

  if (apiDown) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#09090b] text-zinc-500 gap-4">
        <Shield className="w-10 h-10 text-rose-500 animate-pulse" />
        <p className="text-sm font-bold tracking-widest uppercase">Service temporarily unavailable</p>
        <p className="text-xs text-zinc-600">Reconnecting automatically…</p>
      </div>
    );
  }
  if (webControl?.siteLocked && !user?.isServerOwner) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090b] relative overflow-hidden">
        <div className="bg-[#18181b]/80 backdrop-blur-2xl p-10 rounded-3xl border border-zinc-800 shadow-2xl text-center max-w-md w-full relative z-10">
          <div className="mx-auto mb-5 w-16 h-16 rounded-2xl bg-rose-600/15 border border-rose-500/30 flex items-center justify-center"><Lock className="w-8 h-8 text-rose-400" /></div>
          <h1 className="text-2xl font-extrabold text-white">Website Locked</h1>
          <p className="text-zinc-400 mt-2 text-sm">The server owner has locked the website. Only they can access it right now - please check back later.</p>
          {user && <a href="/api/auth/logout" className="inline-block mt-6 text-sm font-bold text-zinc-400 hover:text-rose-300 transition-colors">Sign out</a>}
          <EmergencyUnlock />
        </div>
      </div>
    );
  }

  if (webBlocked) return <WebBlockedScreen />;

  if (devBlocked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090b] relative overflow-hidden">
        <div className="bg-[#18181b]/80 backdrop-blur-2xl p-10 rounded-3xl border border-zinc-800 shadow-2xl text-center max-w-md w-full relative z-10">
          <div className="mx-auto mb-5 w-16 h-16 rounded-2xl bg-rose-600/15 border border-rose-500/30 flex items-center justify-center"><Lock className="w-8 h-8 text-rose-400" /></div>
          <h1 className="text-2xl font-extrabold text-white">No access to this section</h1>
          <p className="text-zinc-400 mt-2 text-sm">Your developer rank does not include this area. Ask the server owner to grant it in Web Control → Developer ranks.</p>
          <a href="/" className="inline-block mt-6 text-sm font-bold text-zinc-400 hover:text-rose-300 transition-colors">Back to the dashboard</a>
        </div>
      </div>
    );
  }

  if (!user && !isPublicPage) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090b] relative overflow-hidden">
        {/* Background Glow */}
        
        <div className="bg-[#18181b]/80 backdrop-blur-2xl p-10 rounded-3xl border border-zinc-800 shadow-2xl text-center max-w-md w-full relative z-10">
          <img src="/logo.svg" alt="Arkansas State Roleplay" className="w-24 h-24 mx-auto mb-5 drop-shadow-[0_0_28px_rgba(185,28,28,0.5)]" />
          <h1 className="text-2xl font-extrabold text-white mb-2 tracking-tight">AKSRP Dashboard</h1>
          <p className="text-zinc-400 mb-8 text-sm">Please sign in with Discord to access the panel.</p>
          <a href="/api/auth/discord" className="flex items-center justify-center gap-2 bg-[#5865F2] hover:bg-[#4752C4] text-white px-6 py-3.5 rounded-xl font-bold transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-[#5865F2]/25">
            Sign in with Discord
          </a>
        </div>
      </div>
    );
  }

  if (!user && isPublicPage) {
    return <>{children}</>;
  }

  return (
    <div className="relative z-0 flex h-screen w-full bg-[#09090b] overflow-hidden text-zinc-200">
      <div className="aurora-bg" aria-hidden="true" />
      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 inset-x-0 h-16 bg-[#09090b]/80 backdrop-blur-xl border-b border-zinc-800 flex items-center justify-between px-4 z-40">
        <div className="flex items-center gap-2 font-extrabold text-white tracking-tight">
          <img src="/logo.svg" alt="" className="w-7 h-7 rounded-lg" /> AKSRP Panel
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
      <CommandPalette user={user} />
      <SupportChat />
      <CourtSessionOverlay user={user} />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 h-full overflow-y-auto pt-16 lg:pt-0 relative">
        {/* Subtle top glow */}
        <div className="absolute top-0 inset-x-0 h-64 bg-gradient-to-b from-zinc-800/20 to-transparent pointer-events-none -z-10" />
        
        <div className="p-4 md:p-6 lg:p-8 w-full max-w-[1600px] mx-auto animate-fade-in pb-20">
          {previewRole && (
            <div className="sticky top-0 z-30 mb-4 flex items-center gap-2 flex-wrap bg-amber-500/15 border border-amber-400/30 text-amber-200 rounded-xl px-4 py-2.5 text-xs font-bold backdrop-blur-md">
              <Eye className="w-4 h-4 shrink-0" /> Previewing the site as {ROLE_LABELS[previewRole] || previewRole} - visual only, your real permissions are unchanged.
              <button onClick={exitPreview} className="ml-auto inline-flex items-center gap-1 bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 rounded-lg px-2.5 py-1 cursor-pointer"><X className="w-3.5 h-3.5" /> Exit preview</button>
            </div>
          )}
          {moduleLocked ? (
            <div className="min-h-[50vh] flex items-center justify-center">
              <div className="bg-[#18181b]/80 backdrop-blur-2xl p-10 rounded-3xl border border-zinc-800 shadow-2xl text-center max-w-md w-full">
                <div className="mx-auto mb-5 w-16 h-16 rounded-2xl bg-rose-600/15 border border-rose-500/30 flex items-center justify-center"><Lock className="w-8 h-8 text-rose-400" /></div>
                <h1 className="text-2xl font-extrabold text-white">{moduleLabel(currentModule)} Locked</h1>
                <p className="text-zinc-400 mt-2 text-sm">The server owner has locked this module. Use another section from the sidebar, or check back later.</p>
              </div>
            </div>
          ) : children}
        </div>
      </main>
    </div>
  );
}
