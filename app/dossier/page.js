"use client";
import { useEffect, useState } from "react";
import { Search, FolderSearch, ShieldAlert, FileWarning, Ticket, Scale, CalendarOff, Clock, Gavel, UserX, Eye, Gamepad2, History, Users } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify } from "@/lib/dialog";

// User dossier - one-page investigation view for a member: staff +
// Discord Staff infractions, moderation cases, tickets, appeals, LOAs
// and recent shifts. API: GET /api/management/dossier/search + /:id
// (management / ownership / administration / internal_affairs only).
const DOSSIER_ROLES = ["management", "ownership", "administration", "internal_affairs"];
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const CARD = "bg-[#09090b] border border-zinc-800 rounded-xl p-4";

const fmtDate = (d) => (d ? new Date(d).toLocaleString() : "-");
const fmtDay = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "-");
const fmtMins = (ms) => (ms ? `${Math.round(ms / 60000)}m` : "-");

function Row({ title, sub, right }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2 border-b border-zinc-800/60 last:border-0">
      <div className="min-w-0">
        <p className="text-zinc-200 text-sm font-semibold truncate">{title}</p>
        {sub && <p className="text-zinc-500 text-xs truncate">{sub}</p>}
      </div>
      {right && <span className="shrink-0 text-xs text-zinc-400">{right}</span>}
    </div>
  );
}
function Section({ icon: Icon, title, count, children, empty }) {
  return (
    <div className={CARD}>
      <h3 className="text-white font-bold text-sm flex items-center gap-2 mb-2">
        <Icon className="w-4 h-4 text-rose-400" /> {title}
        {typeof count === "number" && <span className="text-xs bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded-full font-bold">{count}</span>}
      </h3>
      {(!children || count === 0) ? <p className="text-zinc-500 text-sm italic">{empty || "None on record."}</p> : children}
    </div>
  );
}

export default function DossierPage() {
  const [role, setRole] = useState(null);
  const [roleChecked, setRoleChecked] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState(null);
  const [dossier, setDossier] = useState(null);
  const [timeline, setTimeline] = useState(null);
  const [dossierId, setDossierId] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me").then(r => r.json()).then(d => setRole(d.role || null)).catch(() => {}).finally(() => setRoleChecked(true));
  }, []);

  const search = async () => {
    if (!q.trim()) return;
    setLoading(true); setDossier(null);
    try {
      const r = await apiFetch(`/api/management/dossier/search?q=${encodeURIComponent(q.trim())}`);
      const d = await r.json();
      setResults(Array.isArray(d.results) ? d.results : []);
      if (d.results?.length === 1) loadDossier(d.results[0].id);
    } catch (e) { notify(e.message, "error"); setResults([]); }
    finally { setLoading(false); }
  };

  const loadDossier = async (id) => {
    setDossierId(id);
    setLoading(true); setTimeline(null);
    try {
      const r = await apiFetch(`/api/management/dossier/${id}`);
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      setDossier(d);
      apiFetch(`/api/management/dossier/${id}/timeline`).then(r2 => r2.json()).then(t => setTimeline(Array.isArray(t.events) ? t.events : [])).catch(() => setTimeline([]));
    } catch (e) { notify(e.message, "error"); }
    finally { setLoading(false); }
  };

  // Silent refresh of the open dossier when its underlying records
  // change (a new punishment/infraction while staff are viewing it) -
  // no spinner, no timeline reset.
  useAutoRefresh(["staff-ops", "infractions"], () => {
    if (!dossierId) return;
    apiFetch(`/api/management/dossier/${dossierId}`).then((r) => r.json()).then((d) => { if (!d.error) setDossier(d); }).catch(() => {});
    apiFetch(`/api/management/dossier/${dossierId}/timeline`).then((r2) => r2.json()).then((t) => setTimeline(Array.isArray(t.events) ? t.events : [])).catch(() => {});
  }, 0);

  // Deep link from the Ctrl+K palette / member links: /dossier?id=<discordId>
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    if (id && /^\d{17,20}$/.test(id)) loadDossier(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (roleChecked && !DOSSIER_ROLES.includes(role)) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center">
        <UserX className="w-10 h-10 text-rose-500 mx-auto mb-3" />
        <h2 className="text-white text-lg font-bold">No access</h2>
        <p className="text-zinc-400 text-sm mt-1">User dossiers are limited to Management, Ownership, Administration and Internal Affairs.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-5xl">
      <div>
        <h2 className="text-white font-bold text-xl flex items-center gap-2"><FolderSearch className="w-5 h-5 text-rose-400" /> User Dossier</h2>
        <p className="text-zinc-500 text-sm mt-0.5">One-page record for any member - infractions, cases, tickets, appeals, LOAs and shifts.</p>
      </div>

      <div className="flex gap-2 max-w-xl">
        <input value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === "Enter") search(); }} placeholder="Search Discord username or paste a Discord ID..." className={INPUT} />
        <button onClick={search} disabled={loading} className="shrink-0 inline-flex items-center gap-1.5 font-bold bg-rose-600 hover:bg-rose-500 text-white px-4 rounded-xl text-sm transition-all active:scale-95 disabled:opacity-50 cursor-pointer">
          <Search className="w-4 h-4" /> {loading ? "..." : "Search"}
        </button>
      </div>

      {results && results.length > 0 && !dossier && (
        <div className={CARD}>
          <p className="text-zinc-400 text-xs font-bold uppercase tracking-wider mb-1">Pick a member</p>
          {results.map(r => (
            <button key={r.id} onClick={() => loadDossier(r.id)} className="w-full text-left py-2 border-b border-zinc-800/60 last:border-0 hover:bg-zinc-900/60 rounded px-2 -mx-2 cursor-pointer">
              <span className="text-white text-sm font-semibold">{r.username}</span>
              {r.globalName && <span className="text-zinc-400 text-sm"> ({r.globalName})</span>}
              {r.nick && <span className="text-zinc-500 text-xs"> · nick {r.nick}</span>}
              <span className="text-zinc-600 text-xs font-mono block">{r.id}</span>
            </button>
          ))}
        </div>
      )}
      {results && results.length === 0 && <p className="text-zinc-500 text-sm italic">No guild members match "{q}".</p>}

      {dossier && (
        <div className="space-y-4">
          <div className={`${CARD} flex flex-wrap items-center gap-4`}>
            <div>
              <p className="text-white text-lg font-bold">{dossier.user?.globalName || dossier.user?.username || dossier.user?.id}</p>
              <p className="text-zinc-400 text-sm font-mono">{dossier.user?.username} · {dossier.user?.id}</p>
              {dossier.verification && <p className="text-zinc-400 text-sm">Roblox: <span className="text-zinc-100 font-semibold">{dossier.verification.robloxUsername || "-"}</span> <span className="font-mono text-xs text-zinc-500">({dossier.verification.robloxId || "no ID"})</span>{dossier.verification.verifiedAt ? <span className="text-zinc-500 text-xs"> · verified {fmtDate(dossier.verification.verifiedAt)}</span> : null}</p>}
            </div>
            <div className="flex flex-wrap gap-1.5 ml-auto">
              <span className="text-xs font-bold bg-zinc-800 text-zinc-200 px-2.5 py-1 rounded-lg">Role: {dossier.role || "member"}</span>
              <span className="text-xs font-bold bg-rose-500/15 text-rose-300 px-2.5 py-1 rounded-lg">{dossier.staffInfractions?.length || 0} staff infractions</span>
              <span className="text-xs font-bold bg-rose-500/15 text-rose-300 px-2.5 py-1 rounded-lg">{dossier.discordStaffInfractions?.length || 0} DS infractions</span>
              <span className="text-xs font-bold bg-amber-500/15 text-amber-300 px-2.5 py-1 rounded-lg">{dossier.modCases?.length || 0} mod cases</span>
              <span className="text-xs font-bold bg-sky-500/15 text-sky-300 px-2.5 py-1 rounded-lg">{dossier.tickets?.length || 0} tickets</span>
              <span className="text-xs font-bold bg-violet-500/15 text-violet-300 px-2.5 py-1 rounded-lg">{dossier.appeals?.length || 0} appeals</span>
              {(dossier.watchdogAlerts?.length || 0) > 0 && <span className="text-xs font-bold bg-rose-500/15 text-rose-300 px-2.5 py-1 rounded-lg">{dossier.watchdogAlerts.length} watchdog alerts</span>}
              {dossier.altRisk === "banned-link" && <span className="text-xs font-bold bg-rose-500/15 text-rose-300 px-2.5 py-1 rounded-lg">Alt link to banned account</span>}
              {dossier.altRisk === "shared-roblox" && <span className="text-xs font-bold bg-amber-500/15 text-amber-300 px-2.5 py-1 rounded-lg">Shared-Roblox alt link</span>}
              {(dossier.erlcPunishments?.length || 0) > 0 && <span className="text-xs font-bold bg-amber-500/15 text-amber-300 px-2.5 py-1 rounded-lg">{dossier.erlcPunishments.length} ER:LC punishments</span>}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Section icon={Users} title="Alt links (shared Roblox)" count={dossier.altLinks?.length || 0} empty={dossier.verification ? "No other Discord accounts share this member's Roblox account." : "No linked Roblox account."}>
              {(dossier.altLinks || []).map((l, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5 text-sm mb-1.5">
                  <span className="min-w-0 flex-1">
                    <span className="text-white font-bold block truncate">{l.username || l.discordId}</span>
                    <span className="text-zinc-500 text-[11px]">{l.discordId} · Roblox {l.robloxId || "-"}{l.firstSeenAt ? ` · linked since ${fmtDate(l.firstSeenAt)}` : ""}</span>
                  </span>
                  {l.banned && <span className="text-[11px] font-bold px-2 py-0.5 rounded-md border bg-rose-500/15 text-rose-300 border-rose-500/30">Blacklisted / banned</span>}
                  <a href={`/player/${l.discordId}`} target="_blank" rel="noreferrer" className="text-rose-300 text-[11px] font-bold hover:underline shrink-0">Public profile</a>
                </div>
              ))}
              {dossier.altRisk === "banned-link" && <p className="text-rose-300 text-xs font-semibold mt-1">One of these linked accounts is blacklisted or banned - treat this member as a possible ban evasion and check their history before acting.</p>}
            </Section>
            <Section icon={ShieldAlert} title="Staff infractions" count={dossier.staffInfractions?.length || 0}>
              {(dossier.staffInfractions || []).map((i, ix) => <Row key={i._id || ix} title={i.type || i.action || "Infraction"} sub={[i.caseNumber && `Case ${i.caseNumber}`, i.reason].filter(Boolean).join(" · ")} right={fmtDate(i.timestamp || i.createdAt)} />)}
            </Section>
            <Section icon={Gavel} title="Discord Staff infractions" count={dossier.discordStaffInfractions?.length || 0}>
              {(dossier.discordStaffInfractions || []).map((i, ix) => <Row key={i._id || ix} title={i.type || i.action || "Infraction"} sub={[i.caseNumber && `Case DC-${i.caseNumber}`, i.reason].filter(Boolean).join(" · ")} right={fmtDate(i.timestamp || i.createdAt)} />)}
            </Section>
            <Section icon={FileWarning} title="Mod cases (bot)" count={dossier.modCases?.length || 0}>
              {(dossier.modCases || []).map((c, ix) => <Row key={c._id || ix} title={`${c.action || "case"}${c.caseId ? ` · ${c.caseId}` : ""}`} sub={c.reason} right={fmtDate(c.timestamp || c.createdAt)} />)}
            </Section>
            <Section icon={Ticket} title="Support tickets opened" count={dossier.tickets?.length || 0}>
              {(dossier.tickets || []).map((t) => <Row key={t._id} title={`Ticket #${t.ticketNumber ?? "-"} · ${t.typeKey || "general"}`} sub={`Opened ${fmtDate(t.createdAt)}${t.closedAt ? ` · closed ${fmtDate(t.closedAt)}` : ""}`} right={t.status} />)}
            </Section>
            <Section icon={Eye} title="Watchdog alerts (in-game)" count={dossier.watchdogAlerts?.length || 0} empty={dossier.verification ? "No watchdog alerts for their linked Roblox account." : "No linked Roblox account - watchdog history unavailable."}>
              {(dossier.watchdogAlerts || []).map((a) => <Row key={a._id} title={`${a.type} - ${a.status}${a.suggestedPunishment ? ` · Suggested: ${a.suggestedPunishment}` : ""}${typeof a.repeatWindowCount === "number" ? ` · alert #${a.repeatWindowCount + 1} in window` : ""}`} sub={[a.reason, a.kills ? `${a.kills} recent kills` : null].filter(Boolean).join(" · ")} right={fmtDate(a.createdAt)} />)}
            </Section>
            <Section icon={Gamepad2} title="ER:LC punishments" count={dossier.erlcPunishments?.length || 0} empty={dossier.verification ? "No ER:LC punishments on their linked Roblox account." : "No linked Roblox account - ER:LC history unavailable."}>
              {(dossier.erlcPunishments || []).map((p) => <Row key={p._id} title={`${p.type}${p.punishmentId ? ` · ${p.punishmentId}` : ""}`} sub={p.reason} right={`${p.status || ""} · ${fmtDate(p.createdAt)}`} />)}
            </Section>
            <Section icon={Ticket} title="Tickets handled (as staff)" count={dossier.handledTickets?.length || 0}>
              {(dossier.handledTickets || []).map((t) => <Row key={t._id} title={`Ticket #${t.ticketNumber ?? "-"} · ${t.typeKey || "general"}`} sub={t.closedAt ? `Closed ${fmtDate(t.closedAt)}` : `Opened ${fmtDate(t.createdAt)}`} right={t.status} />)}
            </Section>
            <Section icon={Scale} title="Appeals & reports filed" count={dossier.appeals?.length || 0}>
              {(dossier.appeals || []).map((a) => <Row key={a._id} title={`${a.type}${a.reportedUser ? ` → ${a.reportedUser}` : ""}`} sub={a.reason} right={`${a.status} · ${fmtDate(a.createdAt)}`} />)}
            </Section>
            <Section icon={CalendarOff} title="Leaves of absence" count={dossier.loas?.length || 0}>
              {(() => { const recent = (dossier.loas || []).filter((l) => l.status === "approved" && new Date(l.requestedAt || l.createdAt) > Date.now() - 90 * 86400000); const days = recent.reduce((acc, l) => acc + (Number(l.days) || Math.max(0, Math.round((new Date(l.endsAt) - new Date(l.startsAt)) / 86400000)) || 0), 0); return recent.length >= 2 ? <p className="text-amber-300 text-xs font-bold bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2 mb-2">{recent.length} approved LOAs in the last 90 days · {days} days total - worth a look.</p> : null; })()}
              {(dossier.loas || []).map((l, ix) => { const dcount = Number(l.days) || Math.max(0, Math.round((new Date(l.endsAt) - new Date(l.startsAt)) / 86400000)) || 0; return <Row key={l._id || ix} title={`${l.status || "LOA"}${dcount ? ` · ${dcount}d` : ""}`} sub={[`Requested ${fmtDay(l.requestedAt || l.createdAt)}`, l.reason && String(l.reason).slice(0, 90)].filter(Boolean).join(" · ")} right={l.startsAt && l.endsAt ? `${fmtDay(l.startsAt)} → ${fmtDay(l.endsAt)}` : fmtDay(l.endsAt || l.endDate)} />; })}
            </Section>
          </div>

          <Section icon={Clock} title="Recent shifts" count={(dossier.recentShifts || []).length}>
            {(dossier.recentShifts || []).map((s, ix) => <Row key={ix} title={fmtMins(s.durationMs)} sub={`Started ${fmtDate(s.startedAt)}`} right={s.status} />)}
          </Section>

          <Section icon={History} title="Timeline" count={timeline?.length || 0} empty={timeline === null ? "Loading timeline..." : "No events on record."}>
            {(timeline || []).map((e, ix) => <Row key={ix} title={`${e.kind}${e.title ? ` - ${e.title}` : ""}`} sub={e.detail} right={fmtDate(e.at)} />)}
          </Section>
        </div>
      )}
    </div>
  );
}
