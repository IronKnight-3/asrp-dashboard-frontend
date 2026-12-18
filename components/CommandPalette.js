"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, CornerDownLeft, User, Car } from "lucide-react";
import { apiFetch } from "@/lib/api";

// Ctrl/Cmd+K command palette: jump to any page/tab (role-aware, mirrors
// the sidebar) or search members straight into their investigation file.
const STAFF = ["moderation", "administration", "internal_affairs", "management", "ownership"];
const DOSSIER_ROLES = ["management", "ownership", "administration", "internal_affairs", "moderation"];
const MGMT = ["management", "ownership"];

// [label, href, group, gate] - gate: null=everyone, staff, mgmt, dossier, ds, highrank, trainings, admin, deptadmin
const PAGES = [
  ["Dashboard", "/", "Main", "staff"],
  ["Play", "/play", "Main", null],
  ["CAD Board", "/cad", "CAD", null],
  ["MDT", "/cad/mdt", "CAD", null],
  ["CAD Admin", "/cad/admin", "CAD", null],
  ["Department Administration", "/department-admin", "CAD", "deptadmin"],
  ["Licenses", "/licenses", "CAD", null],
  ["Businesses", "/businesses", "CAD", null],
  ["Court", "/court", "CAD", null],
  ["Suggestions", "/suggestions", "Community", null],
  ["Appeals & User Reports", "/appeals", "Community", null],
  ["Report Player", "/report", "Community", null],
  ["Giveaways", "/giveaways", "Community", null],
  ["Changelog", "/changelog", "Community", null],
  ["Ban Check", "/ban-check", "Community", null],
  ["Appeal Check", "/appeal-check", "Community", null],
  ["Server Status", "/status", "Community", null],
  ["Staff Overview", "/staff", "Staff", "staff"],
  ["My Staff", "/my-staff", "Staff", "staff"],
  ["Leaderboards", "/leaderboard", "Staff", "staff"],
  ["Trainings", "/trainings", "Staff", "trainings"],
  ["High Ranks", "/high-ranks", "High Ranks", "highrank"],
  ["Investigations", "/investigations", "High Ranks", "dossier"],
  ["Management Overview", "/management", "Management", "mgmt"],
  ["Management - Tickets", "/management#tickets", "Management", "mgmt"],
  ["Management - Duty", "/management#duty", "Management", "mgmt"],
  ["Management - Sessions", "/management#sessions", "Management", "mgmt"],
  ["Management - Staff", "/management#staff", "Management", "mgmt"],
  ["Management - Infractions", "/management#infractions", "Management", "mgmt"],
  ["Management - Promotions", "/management#promotions", "Management", "mgmt"],
  ["Management - Quotas", "/management#quotas", "Management", "mgmt"],
  ["Management - LOA", "/management#loa", "Management", "mgmt"],
  ["Management - Audit", "/management#audit", "Management", "mgmt"],
  ["Management - Activity Heatmap", "/management#heatmap", "Management", "mgmt"],
  ["Management - Member Timeline", "/management#timeline", "Management", "mgmt"],
  ["Management - Application Funnel", "/management#funnel", "Management", "mgmt"],
  ["Management - Call Analytics", "/management#calls", "Management", "mgmt"],
  ["Management - Applications", "/management#applications", "Management", "mgmt"],
  ["Management - Trainings", "/management#trainings", "Management", "mgmt"],
  ["Management - Staff Feedback", "/management#feedback", "Management", "mgmt"],
  ["Management - Handbook", "/management#handbook", "Management", "mgmt"],
  ["Management - Onboarding", "/management#onboarding", "Management", "mgmt"],
  ["Management - CAD Audit", "/management#auditcad", "Management", "mgmt"],
  ["Discord Staff - Appeals & Reports", "/discord-staff#review", "Discord Staff", "ds"],
  ["Discord Staff - Infractions", "/discord-staff#infractions", "Discord Staff", "ds"],
  ["Discord Staff - Promotions", "/discord-staff#promotions", "Discord Staff", "ds"],
  ["Discord Staff - Ban Requests", "/discord-staff#banrequests", "Discord Staff", "ds"],
  ["Administration - Overview", "/administration#overview", "Administration", "admin"],
  ["Administration - Staff Activity", "/administration#activity", "Administration", "admin"],
  ["Administration - Marketplace", "/administration#marketplace", "Administration", "admin"],
  ["Administration - Quotas", "/administration#quotas", "Administration", "admin"],
  ["Administration - Discord", "/administration#discord", "Administration", "admin"],
  ["Administration - Embed Editor", "/administration#embed", "Administration", "admin"],
  ["Administration - Giveaways", "/administration#giveaways", "Administration", "admin"],
  ["Administration - Tickets", "/administration#tickets", "Administration", "admin"],
  ["Administration - Verified Members", "/administration#verified", "Administration", "admin"],
  ["Administration - Automations", "/administration#automations", "Administration", "admin"],
  ["Administration - Members 360", "/administration#members360", "Administration", "admin"],
  ["Administration - Role Audit", "/administration#roleaudit", "Administration", "admin"],
  ["Administration - Partnerships", "/administration#partnerships", "Administration", "admin"],
  ["Administration - ER:LC Hints", "/administration#hints", "Administration", "admin"],
  ["Administration - Analytics", "/administration#analytics", "Administration", "admin"],
  ["Administration - Changelog", "/administration#changelog", "Administration", "admin"],
  ["Administration - Handbook", "/administration#handbook", "Administration", "admin"],
  ["Administration - Bot Control", "/administration#botcontrol", "Administration", "admin"],
  ["Administration - Role Preview", "/administration#preview", "Administration", "admin"],
  ["Administration - Web Control", "/administration#webcontrol", "Administration", "admin"],
];

function gateAllows(gate, user) {
  if (!gate) return true;
  const role = user?.role || null;
  if (gate === "staff") return STAFF.includes(role);
  if (gate === "mgmt") return MGMT.includes(role);
  if (gate === "dossier") return DOSSIER_ROLES.includes(role);
  if (gate === "ds") return !!user?.canViewDiscordStaff;
  if (gate === "highrank") return !!user?.highRankAccess;
  if (gate === "trainings") return !!user?.canAccessTrainings || MGMT.includes(role);
  if (gate === "deptadmin") return !!user?.isDeptAdmin;
  if (gate === "admin") return ["administration", "ownership"].includes(role);
  return true;
}

export default function CommandPalette({ user }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [members, setMembers] = useState([]);
  const [cadResults, setCadResults] = useState({ characters: [], vehicles: [] });
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const canDossier = DOSSIER_ROLES.includes(user?.role);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) {
      setQ("");
      setMembers([]);
      setCadResults({ characters: [], vehicles: [] });
      setActive(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    if (!open || !canDossier) return;
    const query = q.trim();
    if (query.length < 2) { setMembers([]); return; }
    const t = setTimeout(async () => {
      try {
        const r = await apiFetch(`/api/investigations/search?q=${encodeURIComponent(query)}`);
        const d = await r.json().catch(() => ({}));
        setMembers(Array.isArray(d.results) ? d.results : []);
      } catch { setMembers([]); }
    }, 250);
    return () => clearTimeout(t);
  }, [q, open, canDossier]);

  useEffect(() => {
    if (!open) return;
    const query = q.trim();
    if (query.length < 2) { setCadResults({ characters: [], vehicles: [] }); return; }
    const t = setTimeout(async () => {
      try {
        const r = await apiFetch(`/api/cad/search?q=${encodeURIComponent(query)}`);
        const d = await r.json().catch(() => ({}));
        setCadResults({ characters: Array.isArray(d.characters) ? d.characters : [], vehicles: Array.isArray(d.vehicles) ? d.vehicles : [] });
      } catch { setCadResults({ characters: [], vehicles: [] }); }
    }, 300);
    return () => clearTimeout(t);
  }, [q, open]);

  const items = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const pages = PAGES.filter(([, , , gate]) => gateAllows(gate, user))
      .filter(([label, , group]) => !needle || `${label} ${group}`.toLowerCase().includes(needle))
      .map(([label, href, group]) => ({ kind: "page", label, sub: group, href }));
    const memberItems = canDossier
      ? members.map((m) => ({ kind: "member", label: m.globalName || m.username || m.id, sub: m.username && m.globalName ? `@${m.username}` : m.id, href: `/investigations?id=${m.id}` }))
      : [];
    const cadItems = [
      ...cadResults.characters.map((c) => ({ kind: "cadchar", label: c.name, sub: `${c.division ? c.division.toUpperCase() : "CAD"}${c.callsign ? ` · ${c.callsign}` : ""}${c.discordId ? ` · ${c.discordId}` : ""}`, href: c.discordId ? `/player/${c.discordId}` : "/cad" })),
      ...cadResults.vehicles.map((v) => ({ kind: "cadveh", label: v.name || "Vehicle", sub: `${v.plate}${v.ownerCharacter ? ` · ${v.ownerCharacter}` : v.ownerName ? ` · ${v.ownerName}` : ""}`, href: v.ownerDiscordId ? `/player/${v.ownerDiscordId}` : "/cad" })),
    ];
    return [...pages, ...memberItems, ...cadItems];
  }, [q, user, members, canDossier, cadResults]);

  useEffect(() => { setActive(0); }, [q, members, cadResults]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  if (!open) return null;

  const go = (item) => {
    if (!item) return;
    setOpen(false);
    router.push(item.href);
  };

  const onInputKey = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(a + 1, Math.max(0, items.length - 1))); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); go(items[active]); }
    else if (e.key === "Escape") { setOpen(false); }
  };

  let lastGroup = null;
  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true" aria-label="Quick navigation">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setOpen(false)} />
      <div className="relative w-full max-w-xl rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl overflow-hidden animate-fade-in">
        <div className="flex items-center gap-2.5 border-b border-white/10 px-4">
          <Search className="w-4 h-4 text-zinc-500 shrink-0" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onInputKey}
            placeholder="Jump to a page, member, CAD character or plate..."
            className="w-full bg-transparent py-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
            aria-label="Search pages and members"
          />
          <kbd className="text-[10px] font-bold text-zinc-400 border border-white/10 rounded px-1.5 py-0.5 shrink-0">ESC</kbd>
        </div>
        <div ref={listRef} className="max-h-[50vh] overflow-y-auto p-2">
          {items.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-zinc-500 italic">No matching pages{q.trim() ? ` for "${q.trim()}"` : ""}.</p>
          ) : items.map((item, i) => {
            const group = item.kind === "member" ? "Members" : item.kind === "cadchar" ? "CAD Characters" : item.kind === "cadveh" ? "CAD Vehicles" : item.sub;
            const header = group !== lastGroup ? group : null;
            lastGroup = group;
            return (
              <div key={`${item.kind}-${item.href}-${i}`}>
                {header && <p className="px-3 pt-2 pb-1 text-[10px] font-extrabold tracking-[0.18em] text-zinc-500 uppercase">{header}</p>}
                <button
                  data-idx={i}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(item)}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm cursor-pointer ${i === active ? "bg-rose-600/20 text-white" : "text-zinc-300"}`}
                >
                  {item.kind === "cadveh" ? <Car className="w-4 h-4 text-rose-400 shrink-0" /> : item.kind === "member" || item.kind === "cadchar" ? <User className="w-4 h-4 text-rose-400 shrink-0" /> : <Search className="w-4 h-4 text-zinc-500 shrink-0" />}
                  <span className="flex-1 min-w-0 truncate font-semibold">{item.label}</span>
                  <span className="text-[11px] text-zinc-500 truncate shrink-0">{item.kind === "member" ? item.sub : item.href}</span>
                  {i === active && <CornerDownLeft className="w-3.5 h-3.5 text-rose-300 shrink-0" />}
                </button>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-3 border-t border-white/10 px-4 py-2 text-[11px] text-zinc-500">
          <span><kbd className="font-bold text-zinc-300">↑↓</kbd> navigate</span>
          <span><kbd className="font-bold text-zinc-300">↵</kbd> open</span>
          <span><kbd className="font-bold text-zinc-300">Ctrl+K</kbd> toggle</span>
        </div>
      </div>
    </div>
  );
}
