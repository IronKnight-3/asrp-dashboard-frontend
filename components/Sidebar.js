"use client";
import { useState, useEffect, useRef } from "react";
import { Users, BarChart3, Crown, LogOut, Home, Shield, Settings, Gamepad2, Gavel, UserCheck, Flag, Lightbulb, Medal, Scale, PanelLeftClose, PanelLeftOpen, Siren, CreditCard, Store, ChevronDown, ClipboardList, FileWarning, Map as MapIcon, GraduationCap, Star, CalendarOff, Gauge, ShieldAlert, Activity, BadgeCheck, TicketCheck, Server, Trophy, Bell, BellOff, BookOpen, Eye, LayoutTemplate, Gift, Search, Smartphone, ScrollText, Download, Megaphone, TimerReset, Handshake, Zap, Bot, Globe, Clock, Target, FileText, TrendingUp, History, LayoutDashboard, Building2, Landmark } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ROLE_LABELS } from "@/lib/roles";
import { apiFetch } from "@/lib/api";
import { notify } from "@/lib/dialog";
import { moduleForPath } from "@/lib/webControl";
import { devCanVisitPath, devHas } from "@/lib/devPerms";

export default function Sidebar({ user, collapsed = false, onToggleCollapse = null }) {
  const pathname = usePathname();
  const role = user?.role || null;
  const isMgmtSidebar = role === "management" || role === "ownership";
  const canDsSidebar = role === "administration" || role === "ownership" || !!user?.canViewDiscordStaff;
  const [pendingCounts, setPendingCounts] = useState(null);
  const prevPendingRef = useRef(null);
  const prevReportsRef = useRef(null);
  const mutedRef = useRef(false);
  const [notifState, setNotifState] = useState("unsupported");
  const [notifMuted, setNotifMuted] = useState(false);
  useEffect(() => {
    if (typeof Notification === "undefined") return;
    setNotifState(Notification.permission);
    try { if (localStorage.getItem("aksrp-notif-muted") === "1") { setNotifMuted(true); mutedRef.current = true; } } catch {}
    // Personal Settings can flip this too - stay in sync live.
    const applyNotifPref = () => { try { const m = localStorage.getItem("aksrp-notif-muted") === "1"; setNotifMuted(m); mutedRef.current = m; } catch {} };
    window.addEventListener("aksrp-prefs-changed", applyNotifPref);
    return () => window.removeEventListener("aksrp-prefs-changed", applyNotifPref);
  }, []);
  const toggleNotifications = async () => {
    if (typeof Notification === "undefined") { notify("Browser notifications are not supported in this browser.", "error"); return; }
    if (Notification.permission === "granted") {
      const next = !notifMuted;
      setNotifMuted(next); mutedRef.current = next;
      try { localStorage.setItem("aksrp-notif-muted", next ? "1" : "0"); } catch {}
      if (!next) { try { new Notification("AKSRP notifications on", { body: "You'll be pinged here when new items arrive for review.", tag: "aksrp-pending-test" }); } catch {} }
      return;
    }
    if (Notification.permission === "denied") { notify("Notifications are blocked for this site in your browser settings - allow them there first.", "error"); return; }
    const perm = await Notification.requestPermission();
    setNotifState(perm);
    if (perm === "granted") { setNotifMuted(false); mutedRef.current = false; try { localStorage.setItem("aksrp-notif-muted", "0"); } catch {} notify("Browser notifications enabled - you'll be pinged when the review queue grows.", "success"); }
  };
  const [openGroups, setOpenGroups] = useState({});
  const [clock, setClock] = useState(() => new Date());
  const [erlcStatus, setErlcStatus] = useState(null);
  useEffect(() => { const t = setInterval(() => setClock(new Date()), 1000); return () => clearInterval(t); }, []);
  // PWA install prompt: capture beforeinstallprompt and only offer the
  // button when the browser says the app is installable (and we're not
  // already running installed/standalone).
  const [installPrompt, setInstallPrompt] = useState(null);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    if (standalone) return;
    const onPrompt = (e) => { e.preventDefault(); setInstallPrompt(e); };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);
  useEffect(() => {
    if (!role) return;
    const load = () => apiFetch("/api/member/server-status").then((r) => r.json()).then((d) => { if (d && !d.error) setErlcStatus(d); }).catch(() => {});
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [role]);
  const [hash, setHash] = useState("");
  useEffect(() => {
    const read = () => setHash(window.location.hash || "");
    read();
    const iv = setInterval(read, 300);
    window.addEventListener("hashchange", read);
    return () => { clearInterval(iv); window.removeEventListener("hashchange", read); };
  }, []);
  // Pending-review badges: Management queue (mgmt) + Discord Staff count
  // (user reports + ban requests) for DS viewers. Both are DS-owned -
  // they never count toward Management's badge, and DS gets its own
  // badge/notify.
  useEffect(() => {
    if (!isMgmtSidebar && !canDsSidebar) return;
    let alive = true;
    const load = () => apiFetch("/api/management/pending-counts").then((r) => r.json()).then((d) => {
      if (!alive || !d || d.error) return;
      setPendingCounts(d);
      const total = Number(d.total ?? 0);
      const prev = prevPendingRef.current;
      prevPendingRef.current = total;
      if (prev !== null && total > prev && !mutedRef.current) {
        const lines = Object.entries(d).filter(([k, v]) => k !== "total" && k !== "userReports" && k !== "banRequests" && k !== "dsTotal" && Number.isFinite(Number(v)) && Number(v) > 0).slice(0, 4).map(([k, v]) => `${v} ${k}`).join(" · ");
        // In-site toast always fires (browser Notification only if permission granted)
        notify(`AKSRP - ${total - prev} new item${total - prev === 1 ? "" : "s"} awaiting review`, "success");
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          try { new Notification(`AKSRP - ${total - prev} new item${total - prev === 1 ? "" : "s"} awaiting review`, { body: lines || `${total} total pending`, tag: "aksrp-pending" }); } catch {}
        }
      }
      const reports = Number(d.dsTotal ?? ((Number(d.userReports) || 0) + (Number(d.banRequests) || 0)));
      const prevReports = prevReportsRef.current;
      prevReportsRef.current = reports;
      if (prevReports !== null && reports > prevReports && !mutedRef.current) {
        notify(`AKSRP - ${reports - prevReports} new Discord Staff item${reports - prevReports === 1 ? "" : "s"} awaiting review`, "success");
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          try { new Notification(`AKSRP - ${reports - prevReports} new Discord Staff item${reports - prevReports === 1 ? "" : "s"} awaiting review`, { body: "User reports and ban requests are reviewed on the Discord Staff page.", tag: "aksrp-user-report" }); } catch {}
        }
      }
    }).catch(() => {});
    load();
    const iv = setInterval(load, 30000);
    return () => { alive = false; clearInterval(iv); };
  }, [isMgmtSidebar, canDsSidebar, pathname]);

  const STAFF = ["moderation", "administration", "internal_affairs", "management", "ownership"];
  const EVERYONE = [...STAFF, "member"];
  const MGMT = ["management", "ownership"];

  // Grouped nav: main → CAD dropdown → community → staff → management.
  // Fail closed: while the role is loading (or unresolved) nothing shows
  // rather than flashing every link (High Ranks still relies on its
  // flag). The API enforces access server-side regardless.
  const sections = [
    { id: "main", label: null, items: [
      { name: "Dashboard", href: "/", icon: Home, roles: STAFF },
      { name: "Play", href: "/play", icon: Gamepad2, roles: EVERYONE },
    ]},
    { id: "cad", label: "CAD System", items: [
      { name: "CAD", kind: "group", icon: Siren, roles: EVERYONE, children: [
        { name: "CAD Board", href: "/cad", icon: Siren },
        { name: "MDT", href: "/cad/mdt", icon: Smartphone },
        { name: "Licenses", href: "/licenses", icon: CreditCard },
        { name: "Businesses", href: "/businesses", icon: Store },
        { name: "Bank", href: "/bank", icon: Landmark },
        { name: "Map History", href: "/map-history", icon: MapIcon },
        { name: "Court", href: "/court", icon: Gavel },
        { name: "CAD Admin", href: "/cad/admin", icon: Settings },
      ]},
      { name: "Department Administration", href: "/department-admin", icon: Building2, roles: [], flag: (u) => !!u?.isDeptAdmin },
    ]},
    { id: "community", label: "Community", items: [
      { name: "Suggestions", href: "/suggestions", icon: Lightbulb, roles: EVERYONE },
      { name: "Appeals & User Reports", href: "/appeals", icon: Scale, roles: EVERYONE },
      { name: "Report Player", href: "/report", icon: Flag, roles: EVERYONE },
      { name: "Giveaways", href: "/giveaways", icon: Gift, roles: EVERYONE },
      { name: "Changelog", href: "/changelog", icon: ScrollText, roles: EVERYONE },
    ]},
    { id: "staff", label: "Staff", items: [
      { name: "Staff Panel", kind: "group", icon: Users, roles: STAFF, children: [
        { name: "Overview", href: "/staff", icon: Users },
        { name: "Handbook", href: "/staff#handbook", icon: BookOpen },
      ]},
      { name: "My Staff", href: "/my-staff", icon: UserCheck, roles: STAFF },
      { name: "Trainings", kind: "group", icon: GraduationCap, roles: [], flag: (u) => !!u?.canAccessTrainings || u?.role === "management" || u?.role === "ownership", children: [
        { name: "Trainings", href: "/trainings#trainings", icon: Megaphone },
        { name: "Manage Trainings", href: "/trainings#manage", icon: GraduationCap, flag: (u) => !!u?.isTrainer },
        { name: "Training Quiz", href: "/trainings#quiz", icon: ClipboardList },
        { name: "Handbook", href: "/trainings#handbook", icon: BookOpen, flag: (u) => !!u?.isTrainer },
      ]},
      { name: "Leaderboards", href: "/leaderboard", icon: Trophy, roles: STAFF },
    ]},
    { id: "highranks", label: "High Ranks", items: [
      { name: "High Ranks", kind: "group", icon: Medal, roles: [], flag: (u) => !!u?.highRankAccess, children: [
        { name: "Overview", href: "/high-ranks", icon: Medal },
        { name: "Applications", href: "/high-ranks#applications", icon: ClipboardList },
        { name: "Infractions", href: "/high-ranks#infractions", icon: FileWarning },
        { name: "Tickets", href: "/high-ranks#tickets", icon: TicketCheck },
        { name: "Staff Feedback", href: "/high-ranks#feedback", icon: Star },
        { name: "Handbook", href: "/high-ranks#handbook", icon: BookOpen },
      ]},
      { name: "Investigations", href: "/investigations", icon: Search, roles: ["management", "ownership", "administration", "internal_affairs", "moderation"] },
    ]},
    { id: "management", label: "Management", items: [
      { name: "Management", kind: "group", icon: BarChart3, roles: MGMT, children: [
        { name: "Overview", href: "/management", icon: LayoutDashboard },
        { name: "Tickets", href: "/management#tickets", icon: TicketCheck },
        { name: "Duty", href: "/management#duty", icon: Clock },
        { name: "Sessions", href: "/management#sessions", icon: Server },
        { name: "Staff", href: "/management#staff", icon: Users },
        { name: "Infractions", href: "/management#infractions", icon: FileWarning },
        { name: "Infraction Appeals", href: "/management#infraction-appeals", icon: Scale },
        { name: "Promotions", href: "/management#promotions", icon: TrendingUp },
        { name: "Quotas", href: "/management#quotas", icon: Target },
        { name: "LOA", href: "/management#loa", icon: CalendarOff },
        { name: "Audit", href: "/management#audit", icon: FileText },
        { name: "Activity Heatmap", href: "/management#heatmap", icon: Activity },
        { name: "Member Timeline", href: "/management#timeline", icon: Search },
        { name: "Application Funnel", href: "/management#funnel", icon: BarChart3 },
        { name: "Call Analytics", href: "/management#calls", icon: MapIcon },
        { name: "Applications", href: "/management#applications", icon: ClipboardList },
        { name: "Trainings", href: "/management#trainings", icon: GraduationCap },
        { name: "Staff Feedback", href: "/management#feedback", icon: Star },
        { name: "Handbook", href: "/management#handbook", icon: BookOpen },
        { name: "Onboarding", href: "/management#onboarding", icon: UserCheck },
        { name: "CAD Audit", href: "/management#auditcad", icon: History },
      ]},
      { name: "Discord Staff", kind: "group", icon: Gavel, roles: ["administration", "ownership"], flag: (u) => !!u?.canViewDiscordStaff, children: [
        { name: "Appeals & Reports", href: "/discord-staff#review", icon: Gavel },
        { name: "Infractions", href: "/discord-staff#infractions", icon: FileWarning },
        { name: "Promotions", href: "/discord-staff#promotions", icon: Medal },
        { name: "Ban Requests", href: "/discord-staff#banrequests", icon: ShieldAlert },
        { name: "Handbook", href: "/discord-staff#handbook", icon: BookOpen },
      ]},
    ]},
    { id: "administration", label: "Administration", items: [
      { name: "Administration", kind: "group", icon: Crown, roles: ["administration", "ownership"], children: [
        // One sidebar entry per Administration tab. The merged hubs
        // (Community / Audit / Automations) each get a single entry -
        // their sub-entries (Marketplace, Partnerships, Giveaways,
        // Role Audit, Audit Log, Watchdog, Embed Editor) live as
        // sub-nav buttons inside the hub page, not as duplicate
        // sidebar shortcuts. Old hash links still land correctly.
        { name: "Overview", href: "/administration#overview", icon: Gauge },
        { name: "Staff Activity", href: "/administration#activity", icon: Activity },
        { name: "Community", href: "/administration#community", icon: Handshake },
        { name: "Quotas", href: "/administration#quotas", icon: TimerReset },
        { name: "Discord", href: "/administration#discord", icon: Server },
        { name: "Tickets", href: "/administration#tickets", icon: TicketCheck },
        { name: "Verified Members", href: "/administration#verified", icon: BadgeCheck },
        { name: "Member Profiles", href: "/administration#members360", icon: Users },
        { name: "ER:LC Hints", href: "/administration#hints", icon: Zap },
        { name: "Analytics", href: "/administration#analytics", icon: BarChart3 },
        { name: "Changelog", href: "/administration#changelog", icon: ScrollText },
        { name: "Handbook", href: "/administration#handbook", icon: BookOpen },
        { name: "Role Preview", href: "/administration#preview", icon: Eye },
        { name: "Audit", href: "/administration#audit", icon: History },
        { name: "Automations", href: "/administration#automations", icon: Zap },
        { name: "Training Requirements", href: "/administration#trainingsettings", icon: GraduationCap },
        { name: "Infraction Appeals", href: "/administration#appealsettings", icon: Gavel },
        { name: "Data Export", href: "/administration#export", icon: Download },
        { name: "Bot Control", href: "/administration#botcontrol", icon: Bot, flag: (u) => !!u?.isServerOwner || (!!u?.isDeveloper && devHas(u?.devPermissions, "action:botcontrol")) },
        { name: "Web Control", href: "/administration#webcontrol", icon: Globe, flag: (u) => !!u?.isServerOwner || (!!u?.isDeveloper && devHas(u?.devPermissions, "action:webcontrol")) },
      ]},
    ]},
  ];

  // Web Control: hide nav entries for modules the server owner locked
  // (the server owner always sees everything - API reports no locks).
  const lockedModules = user?.isServerOwner ? [] : (user?.webControl?.lockedModules || []);
  const pathModuleLocked = (href) => { if (!href || !lockedModules.length) return false; const m = moduleForPath(href.split("#")[0] || "/"); return !!m && lockedModules.includes(m); };
  for (const s of sections) {
    s.items = s.items.filter((t) => !pathModuleLocked(t.href));
    for (const t of s.items) if (t.children) t.children = t.children.filter((c) => !pathModuleLocked(c.href) && (!c.flag || c.flag(user)));
  }

  // Non-staff members see ONLY the allowlisted pages - an allowlisted
  // flagged item (Department Administration) additionally requires its
  // flag, so nothing leaks to plain members.
  const MEMBER_ALLOWED = new Set(["Play", "CAD", "Department Administration", "Suggestions", "Appeals & User Reports", "Report Player", "Giveaways", "Changelog"]);
  const devPathOk = (href) => !user?.isDeveloper || user?.isServerOwner || devCanVisitPath(user?.devPermissions, (href || "/").split("#")[0] || "/");
  const itemVisible = (t) => {
    if (!devPathOk(t.href)) return false;
    if (role === "member" || role === "trainee") {
      // Members see only the allowlist. Trainees (real: member role +
      // canAccessTrainings from the Discord Trainee role; preview:
      // the "trainee" pseudo-tier) additionally see Trainings - quizzes
      // and trainings they can join.
      const trainingsOk = role === "trainee" || !!user?.canAccessTrainings;
      return (MEMBER_ALLOWED.has(t.name) || (t.name === "Trainings" && trainingsOk)) && (!t.flag || t.flag(user));
    }
    return (role && t.roles && t.roles.includes(role)) || (t.flag && t.flag(user));
  };
  const childActive = (c) => {
    const idx = c.href.indexOf("#");
    const base = idx >= 0 ? c.href.slice(0, idx) : c.href;
    const h = idx >= 0 ? c.href.slice(idx) : "";
    return pathname === base && hash === h;
  };
  // Sidebar deep-link click: update active styling AND notify the target
  // page immediately (same-page hash nav via Next Link can lag the URL
  // swap, which used to leave tab pages stuck on their default tab until
  // a second click). Pages listen for "aksrp:nav-hash" to switch instantly.
  const navHash = (href) => {
    const id = href.includes("#") ? href.slice(href.indexOf("#") + 1) : "";
    setHash(id ? `#${id}` : "");
    if (id) { try { window.dispatchEvent(new CustomEvent("aksrp:nav-hash", { detail: id })); } catch {} }
  };
  const groupActive = (g) => g.children.some((c) => pathname === c.href.split("#")[0]);
  const isOpen = (g) => openGroups[g.name] ?? groupActive(g);

  const linkCls = (active) => `flex items-center ${collapsed ? "justify-center px-0" : "gap-3 px-3"} py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 group ${
    active
      ? "bg-rose-500/10 text-rose-300 border border-rose-500/25 shadow-[0_0_18px_rgba(225,29,72,0.12)]"
      : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100 border border-transparent"
  }`;

  const renderItem = (t) => {
    if (t.kind === "group") {
      if (!t.children?.length) return null;
      const active = groupActive(t);
      if (collapsed) {
        return (
          <div key={t.name} className="space-y-1">
            <Link href={t.children[0].href} title={t.name} onClick={() => navHash(t.children[0].href)} className={`${linkCls(active)} relative`}>
              <t.icon className={`w-4 h-4 shrink-0 ${active ? "text-rose-400" : "text-zinc-500"}`} />
              {t.name === "Management" && pendingCounts?.total > 0 && <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-extrabold flex items-center justify-center" title={`${pendingCounts.total} pending reviews`}>{pendingCounts.total > 99 ? "99+" : pendingCounts.total}</span>}
              {t.name === "Discord Staff" && pendingCounts?.dsTotal > 0 && <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-extrabold flex items-center justify-center" title={`Discord Staff pending - ${pendingCounts.userReports || 0} user report(s), ${pendingCounts.banRequests || 0} ban request(s)`}>{pendingCounts.dsTotal > 99 ? "99+" : pendingCounts.dsTotal}</span>}
            </Link>
            {t.children.map((c) => (
              <Link key={c.name} href={c.href} title={c.name} onClick={() => navHash(c.href)} className={`flex items-center justify-center py-1.5 rounded-lg transition-all ${childActive(c) ? "bg-rose-500/10 text-rose-300" : "text-zinc-500 hover:text-zinc-100 hover:bg-white/5"}`}>
                <c.icon className="w-3.5 h-3.5 shrink-0" />
              </Link>
            ))}
          </div>
        );
      }
      const open = isOpen(t);
      return (
        <div key={t.name}>
          <button
            onClick={() => setOpenGroups((s) => ({ ...s, [t.name]: !open }))}
            className={`w-full cursor-pointer ${linkCls(active)}`}
            aria-expanded={open}
          >
            <t.icon className={`w-4 h-4 shrink-0 transition-colors ${active ? "text-rose-400" : "text-zinc-500 group-hover:text-zinc-300"}`} />
            <span className="truncate">{t.name}</span>
            {t.name === "Management" && pendingCounts?.total > 0 && <span className="ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-red-500 text-white text-[11px] font-extrabold flex items-center justify-center shadow-[0_0_10px_rgba(239,68,68,0.55)] shrink-0" title={`${pendingCounts.total} pending reviews`}>{pendingCounts.total > 99 ? "99+" : pendingCounts.total}</span>}
            {t.name === "Discord Staff" && pendingCounts?.dsTotal > 0 && <span className="ml-auto min-w-[20px] h-5 px-1.5 rounded-full bg-red-500 text-white text-[11px] font-extrabold flex items-center justify-center shadow-[0_0_10px_rgba(239,68,68,0.55)] shrink-0" title={`Discord Staff pending - ${pendingCounts.userReports || 0} user report(s), ${pendingCounts.banRequests || 0} ban request(s)`}>{pendingCounts.dsTotal > 99 ? "99+" : pendingCounts.dsTotal}</span>}
            <ChevronDown className={`w-4 h-4 shrink-0 text-zinc-500 transition-transform duration-200 ${open ? "" : "-rotate-90"} ${(t.name === "Management" && pendingCounts?.total > 0) || (t.name === "Discord Staff" && pendingCounts?.dsTotal > 0) ? "" : "ml-auto"}`} />
          </button>
          {open && (
            <div className="ml-4 mt-1 space-y-0.5 border-l border-white/10 pl-2">
              {t.children.map((c) => {
                const ca = childActive(c);
                return (
                  <Link
                    key={c.name}
                    href={c.href}
                    title={c.name}
                    onClick={() => navHash(c.href)}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-semibold transition-all duration-200 ${
                      ca ? "bg-rose-500/10 text-rose-300" : "text-zinc-400 hover:bg-white/5 hover:text-zinc-100"
                    }`}
                  >
                    <c.icon className={`w-3.5 h-3.5 shrink-0 ${ca ? "text-rose-400" : "text-zinc-500"}`} />
                    <span className="truncate">{c.name}</span>
                    {c.name === "Applications" && ((pendingCounts?.jobs || 0) + (pendingCounts?.licenses || 0)) > 0 && <span className="ml-auto min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0" title="Pending applications">{(pendingCounts.jobs || 0) + (pendingCounts.licenses || 0)}</span>}
                    {c.name === "Ban Requests" && (pendingCounts?.banRequests || 0) > 0 && <span className="ml-auto min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-extrabold flex items-center justify-center shrink-0" title="Pending ban requests">{pendingCounts.banRequests}</span>}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      );
    }
    const active = pathname === t.href;
    return (
      <Link key={t.name} href={t.href} title={t.name} className={linkCls(active)} onClick={t.href === "/" ? () => { try { sessionStorage.setItem("aksrp-explicit-home", "1"); } catch {} } : undefined}>
        <t.icon className={`w-4 h-4 shrink-0 transition-colors ${active ? "text-rose-400" : "text-zinc-500 group-hover:text-zinc-300"}`} />
        {!collapsed && <span className="truncate">{t.name}</span>}
        {!collapsed && active && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.9)] shrink-0" />}
      </Link>
    );
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Brand */}
      <div className={`h-16 flex items-center ${collapsed ? "px-2 justify-center" : "px-5"} border-b border-white/5 shrink-0`}>
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="relative shrink-0">
            <img src="/logo.svg" alt="AKSRP logo" className="w-9 h-9 rounded-lg drop-shadow-[0_0_10px_rgba(185,28,28,0.5)]" />
            {new Date().getMonth() === 11 && (
              <svg viewBox="0 0 64 44" aria-hidden="true" className="absolute -top-5 -right-3 w-9 h-7 rotate-[12deg] drop-shadow-[0_2px_3px_rgba(0,0,0,0.5)]">
                {/* Santa hat: fluffy brim, conical body with shading, pom-pom */}
                <ellipse cx="31" cy="38" rx="30" ry="6" fill="#f1f5f9" />
                <ellipse cx="31" cy="38" rx="30" ry="6" fill="url(#brimGrad)" opacity="0.6" />
                <path d="M4 36 C9 20 19 8 34 4 C44 1 54 6 52 15 C51 22 41 27 31 30 L5 38 Z" fill="#dc2626" />
                <path d="M4 36 C9 20 19 8 34 4 C44 1 54 6 52 15 C44 16 35 20 26 25 L5 38 Z" fill="#991b1b" opacity="0.5" />
                <path d="M4 36 C9 20 19 8 34 4 C38 3 42 3 45 4 C40 5 34 8 28 14 L5 38 Z" fill="#ef4444" opacity="0.4" />
                <circle cx="53" cy="7" r="7" fill="#f8fafc" />
                <circle cx="53" cy="7" r="7" fill="url(#pomGrad)" opacity="0.5" />
                <defs>
                  <radialGradient id="brimGrad" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="100%" stopColor="#cbd5e1" />
                  </radialGradient>
                  <radialGradient id="pomGrad" cx="40%" cy="40%" r="60%">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="100%" stopColor="#e2e8f0" />
                  </radialGradient>
                </defs>
              </svg>
            )}
          </span>
          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <p className="text-white font-extrabold text-[15px] tracking-tight truncate">AKSRP Panel</p>
              <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest truncate">Web Dashboard</p>
            </div>
          )}
        </div>
        {onToggleCollapse && !collapsed && (
          <button onClick={onToggleCollapse} title="Collapse sidebar" aria-label="Collapse sidebar" className="ml-auto shrink-0 p-2 rounded-lg text-zinc-500 hover:text-white hover:bg-white/5 transition-colors cursor-pointer">
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>
      {onToggleCollapse && collapsed && (
        <button onClick={onToggleCollapse} title="Expand sidebar" aria-label="Expand sidebar" className="mx-3 mt-3 shrink-0 flex items-center justify-center p-2 rounded-lg text-zinc-500 hover:text-white hover:bg-white/5 transition-colors cursor-pointer">
          <PanelLeftOpen className="w-4 h-4" />
        </button>
      )}

      {/* Live strip: ER:LC player count + local clock */}
      {!collapsed && role && (
        <div className="px-5 py-2 border-b border-white/5 flex items-center gap-2 text-[11px] shrink-0" title="ER:LC server status">
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${erlcStatus?.isOnline ? "bg-emerald-400 animate-pulse" : "bg-zinc-600"}`} />
          <span className="text-zinc-400 font-semibold truncate">{erlcStatus && erlcStatus.isOnline ? `${erlcStatus.players}/${erlcStatus.maxPlayers} in-game` : erlcStatus ? "ER:LC offline" : "ER:LC status..."}</span>
          <span className="ml-auto font-mono text-zinc-500 shrink-0">{clock.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 p-3.5 space-y-4 overflow-y-auto min-h-0">
        {sections.map((sec) => {
          const items = sec.items.filter(itemVisible);
          if (!items.length) return null;
          return (
            <div key={sec.id}>
              {!collapsed && sec.label && (
                <p className="px-3 text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2 mt-1">{sec.label}</p>
              )}
              <div className="space-y-1">
                {items.map(renderItem)}
              </div>
            </div>
          );
        })}
      </nav>

      {/* User Profile */}
      <div className="p-3.5 border-t border-white/5 shrink-0">
        <div className={`flex items-center ${collapsed ? "justify-center px-2 flex-col gap-2" : "gap-3"} bg-white/[0.03] p-3 rounded-xl border border-white/5 mb-3 hover:border-white/10 transition-colors`}>
          {user.avatar ? (
            <img src={`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`} className="w-9 h-9 rounded-full object-cover border border-white/10 shrink-0" alt="" />
          ) : (
            <div className="w-9 h-9 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-300 font-bold border border-white/10 shrink-0">
              {(user.username || "?")[0].toUpperCase()}
            </div>
          )}
          {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="text-white text-sm font-bold truncate">{user.global_name || user.username}</p>
            <p className="text-zinc-500 text-[11px] font-mono truncate">@{user.username}</p>
            {role && (
              <span className="inline-block mt-1 text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-300 border border-rose-500/20">
                {ROLE_LABELS[role] || role}
              </span>
            )}
          </div>
          )}
          {role !== "member" && role !== "trainee" && (
          <Link
            href="/settings"
            title="Personal settings"
            aria-label="Personal settings"
            className={`shrink-0 p-1.5 -m-1.5 rounded-lg transition-all duration-300 hover:bg-white/5 group/gear ${pathname === "/settings" ? "text-rose-400" : "text-zinc-500 hover:text-zinc-200"}`}
          >
            <Settings className="w-4 h-4 transition-transform duration-300 group-hover/gear:rotate-90" />
          </Link>
          )}
        </div>

        {isMgmtSidebar && (
          <button onClick={toggleNotifications} title={notifState === "granted" ? (notifMuted ? "Unmute review notifications" : "Mute review notifications") : "Get a browser notification when new items need review"} className="flex items-center justify-center gap-2 text-zinc-400 hover:text-rose-300 bg-white/[0.03] hover:bg-rose-500/10 border border-white/5 hover:border-rose-500/25 px-3 py-2.5 rounded-xl text-sm font-bold transition-all duration-200 cursor-pointer">
            {notifState === "granted" && !notifMuted ? <Bell className="w-4 h-4 shrink-0" /> : <BellOff className="w-4 h-4 shrink-0" />} {!collapsed && (notifState === "granted" ? (notifMuted ? "Notifications muted" : "Notifications on") : notifState === "denied" ? "Notifications blocked" : "Enable notifications")}
          </button>
        )}
        {installPrompt && !collapsed && (
          <button onClick={async () => { try { installPrompt.prompt(); const choice = await installPrompt.userChoice; if (choice?.outcome === "accepted") setInstallPrompt(null); } catch {} }} title="Install the AKSRP Dashboard app" className="w-full flex items-center justify-center gap-2 text-rose-200 bg-rose-600/15 hover:bg-rose-600/25 border border-rose-500/30 px-3 py-2.5 rounded-xl text-sm font-bold transition-all duration-200 cursor-pointer">
            <Download className="w-4 h-4 shrink-0" /> Install App
          </button>
        )}
        <a href="/api/auth/logout" title="Sign Out" className="flex items-center justify-center gap-2 text-zinc-400 hover:text-rose-300 bg-white/[0.03] hover:bg-rose-500/10 border border-white/5 hover:border-rose-500/25 px-3 py-2.5 rounded-xl text-sm font-bold transition-all duration-200">
          <LogOut className="w-4 h-4 shrink-0" /> {!collapsed && "Sign Out"}
        </a>
      </div>
    </div>
  );
}
