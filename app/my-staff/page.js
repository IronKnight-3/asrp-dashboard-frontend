"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { UserCheck, Lock, Clock, CalendarOff, Gavel, Medal, Timer, History, Users, Flag, Trophy, TrendingUp } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { isStaff } from "@/lib/roles";

const fmtD = (d) => d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "-";
const fmtHours = (mins) => mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;

function StatCard({ icon: Icon, label, children }) {
  return (
    <div className="card p-5">
      <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5"><Icon className="w-3.5 h-3.5 text-rose-400" /> {label}</p>
      <div className="mt-2.5">{children}</div>
    </div>
  );
}

export default function MyStaffPage() {
  const [role, setRole] = useState(null);
  const [roleChecked, setRoleChecked] = useState(false);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [onDuty, setOnDuty] = useState([]);
  const loadOnDuty = () => {
    apiFetch("/api/staff/on-duty").then((r) => r.json()).then((d) => { if (d && !d.error) setOnDuty(d.onDuty || []); }).catch(() => {});
  };
  useEffect(loadOnDuty, []);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setRole(d.role || null)).catch(() => {}).finally(() => setRoleChecked(true));
  }, []);

  const loadSummary = () => {
    if (!isStaff(role)) return;
    apiFetch("/api/me/staff-summary")
      .then((r) => r.json())
      .then((d) => { if (d && !d.error) setData(d); })
      .catch(() => {});
  };
  useEffect(() => {
    if (!isStaff(role)) { setLoading(false); return; }
    loadSummary();
    setLoading(false);
  }, [role]);
  useAutoRefresh(["activity"], () => { loadOnDuty(); loadSummary(); }, 30000);

  if (roleChecked && !isStaff(role)) {
    return (
      <div className="card p-10 text-center max-w-lg mx-auto mt-10">
        <Lock className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
        <h3 className="text-white font-extrabold">Staff only</h3>
        <p className="text-zinc-500 text-sm mt-1.5">Your personal staff summary is available to AKSRP staff team members.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-white flex items-center gap-2.5"><UserCheck className="w-6 h-6 text-rose-400" /> My Staff</h2>
        <p className="text-zinc-500 text-sm mt-1.5">Your quota progress, current shift, LOA status and moderation activity - the same data the bot and Management panel use.</p>
      </div>

      {loading || !data ? (
        <p className="text-zinc-500 text-sm italic py-10 text-center">Loading your staff summary...</p>
      ) : (
        <>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          <StatCard icon={Timer} label="Weekly quota">
            <p className="text-white font-extrabold text-xl">{fmtHours(data.completedMinutes)} <span className="text-zinc-500 text-sm font-bold">/ {fmtHours(data.targetMinutes)}</span></p>
            <div className="h-2 rounded-full bg-white/5 overflow-hidden mt-2.5">
              <div className={`h-full rounded-full transition-all ${data.percent >= 100 ? "bg-emerald-400" : data.percent >= 50 ? "bg-amber-400" : "bg-rose-500"}`} style={{ width: `${Math.max(2, data.percent)}%` }} />
            </div>
            <p className="text-zinc-500 text-xs mt-2">{data.percent}% of this week&apos;s quota · {data.shiftsThisWeek} shift{data.shiftsThisWeek === 1 ? "" : "s"} this week</p>
          </StatCard>

          <StatCard icon={Clock} label="Current shift">
            {data.activeShift ? (
              <>
                <p className="text-white font-extrabold text-xl capitalize">{data.activeShift.status}</p>
                <p className="text-zinc-500 text-xs mt-1.5">Clocked in {fmtD(data.activeShift.startedAt)}. Manage shifts from the Staff Panel.</p>
              </>
            ) : (
              <>
                <p className="text-white font-extrabold text-xl">Not on shift</p>
                <p className="text-zinc-500 text-xs mt-1.5">Clock in from the Staff Panel when you&apos;re patrolling.</p>
              </>
            )}
          </StatCard>

          <StatCard icon={CalendarOff} label="Leave of Absence">
            {data.loa ? (
              <>
                <p className="text-white font-extrabold text-xl capitalize">{data.loa.status}</p>
                <p className="text-zinc-500 text-xs mt-1.5">{data.loa.days} day{data.loa.days === 1 ? "" : "s"} · {fmtD(data.loa.startsAt)} → {fmtD(data.loa.endsAt)}</p>
              </>
            ) : (
              <>
                <p className="text-white font-extrabold text-xl">No LOA</p>
                <p className="text-zinc-500 text-xs mt-1.5">You have no pending or active Leave of Absence. Request one with <span className="font-mono text-zinc-300">/loa</span> in Discord.</p>
              </>
            )}
          </StatCard>

          <StatCard icon={Gavel} label="Infractions">
            <p className="text-white font-extrabold text-xl">{data.activeInfractions} <span className="text-zinc-500 text-sm font-bold">active on you</span></p>
            <p className="text-zinc-500 text-xs mt-1.5">You have issued {data.issuedCount} infraction{data.issuedCount === 1 ? "" : "s"} in total.</p>
          </StatCard>

          {data.pendingApplications > 0 && (
            <StatCard icon={Medal} label="Applications awaiting review">
              <p className="text-white font-extrabold text-xl">{data.pendingApplications} pending</p>
              <Link href="/high-ranks" className="text-rose-300 hover:text-rose-200 text-xs font-bold mt-1.5 inline-block">Review them on the High Ranks page →</Link>
            </StatCard>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          {[
            { href: "/staff", icon: Clock, label: "Staff Panel", sub: "Clock in, log actions" },
            { href: "/staff/loa", icon: CalendarOff, label: "Manage LOA", sub: "Request time off" },
            { href: "/report", icon: Flag, label: "Report Player", sub: "In-game rule breaks" },
            { href: "/leaderboard", icon: Trophy, label: "Leaderboards", sub: "Top staff this week" },
          ].map((q) => (
            <Link key={q.href} href={q.href} className="card card-hover p-4 flex items-center gap-3 group">
              <span className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/25 flex items-center justify-center shrink-0"><q.icon className="w-4 h-4 text-rose-400" /></span>
              <span className="min-w-0">
                <span className="block text-white text-sm font-bold truncate group-hover:text-rose-200 transition-colors">{q.label}</span>
                <span className="block text-zinc-500 text-[11px] truncate">{q.sub}</span>
              </span>
            </Link>
          ))}
        </div>

        <div className="grid lg:grid-cols-2 gap-4 mt-6">
          <div className="card p-5">
            <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 mb-3"><History className="w-3.5 h-3.5 text-rose-400" /> Recent shifts</p>
            {(data.recentShifts || []).length === 0 ? (
              <p className="text-zinc-500 text-sm italic py-3 text-center">No shifts logged yet - clock in from the Staff Panel.</p>
            ) : (
              <div className="space-y-1.5">
                {data.recentShifts.map((s, i) => (
                  <div key={i} className="flex items-center gap-2.5 bg-black/40 border border-white/5 rounded-lg px-3 py-2 text-xs">
                    <span className="text-zinc-300 font-bold">{fmtD(s.startedAt)}</span>
                    <span className="text-zinc-500">{s.startTime || ""}{s.endTime ? ` → ${s.endTime}` : ""}</span>
                    <span className="ml-auto text-zinc-300 font-bold">{s.status === "active" || s.status === "break" ? "In progress" : fmtHours(Math.round((s.durationMs || 0) / 60000))}</span>
                    <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border ${s.status === "ended" ? "bg-white/5 text-zinc-400 border-white/10" : "bg-emerald-500/15 text-emerald-300 border-emerald-500/25"}`}>{s.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card p-5">
            <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 mb-3"><TrendingUp className="w-3.5 h-3.5 text-rose-400" /> Quota - last 4 weeks</p>
            <div className="flex items-end gap-3 h-28 px-1">
              {(data.weeklyHistory || []).map((w, i) => {
                const pct = data.targetMinutes > 0 ? Math.min(100, Math.round((w.minutes / data.targetMinutes) * 100)) : 0;
                return (
                  <div key={i} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end" title={`${fmtHours(w.minutes)} worked (${pct}% of quota)`}>
                    <span className="text-[10px] font-bold text-zinc-400">{fmtHours(w.minutes)}</span>
                    <div className="w-full max-w-[44px] rounded-t-lg transition-all duration-500" style={{ height: `${Math.max(4, pct)}%`, background: w.current ? "linear-gradient(to top, #065f46, #34d399)" : "linear-gradient(to top, #881337, #f43f5e)" }} />
                    <span className="text-[10px] text-zinc-500 font-semibold">{w.current ? "This week" : fmtD(w.weekStart)}</span>
                  </div>
                );
              })}
            </div>
            <p className="text-zinc-600 text-[11px] mt-3">Target {fmtHours(data.targetMinutes)}/week · bar height = % of quota reached.</p>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-4 mt-6">
          <div className="card p-5">
            <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 mb-3"><Users className="w-3.5 h-3.5 text-rose-400" /> On duty now ({onDuty.length})</p>
            {onDuty.length === 0 ? (
              <p className="text-zinc-500 text-sm italic py-3 text-center">Nobody is on duty right now.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {onDuty.map((p) => (
                  <span key={p.discordId} className="inline-flex items-center gap-1.5 bg-black/40 border border-white/10 rounded-full px-2.5 py-1 text-[11px] font-bold text-zinc-200" title={p.since ? `Since ${new Date(p.since).toLocaleString()}` : ""}>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    {p.name}
                    {p.division && <span className="text-zinc-500 font-semibold">{({ le: "LEO", fd: "FD", dot: "DOT" })[p.division] || p.division}</span>}
                    {p.callsign && <span className="text-rose-300 font-mono">{p.callsign}</span>}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="card p-5">
            <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 mb-3"><Gavel className="w-3.5 h-3.5 text-rose-400" /> Recently issued by you</p>
            {(data.recentIssued || []).length === 0 ? (
              <p className="text-zinc-500 text-sm italic py-3 text-center">No infractions issued yet.</p>
            ) : (
              <div className="space-y-1.5">
                {data.recentIssued.map((r, i) => (
                  <div key={i} className="flex items-center gap-2.5 bg-black/40 border border-white/5 rounded-lg px-3 py-2 text-xs min-w-0">
                    <span className="text-white font-bold truncate">{r.targetName}</span>
                    <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border bg-rose-500/10 text-rose-300 border-rose-500/25 shrink-0">{r.type}</span>
                    <span className="text-zinc-500 truncate flex-1">{r.reason}</span>
                    <span className="text-zinc-600 shrink-0">{fmtD(r.timestamp)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        </>
      )}
    </div>
  );
}
