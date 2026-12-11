"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { UserCheck, Lock, Clock, CalendarOff, Gavel, Medal, Timer } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { isStaff } from "@/lib/roles";

const fmtD = (d) => d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "—";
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

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setRole(d.role || null)).catch(() => {}).finally(() => setRoleChecked(true));
  }, []);

  useEffect(() => {
    if (!isStaff(role)) { setLoading(false); return; }
    apiFetch("/api/me/staff-summary")
      .then((r) => r.json())
      .then((d) => { if (d && !d.error) setData(d); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [role]);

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
        <p className="text-zinc-500 text-sm mt-1.5">Your quota progress, current shift, LOA status and moderation activity — the same data the bot and Management panel use.</p>
      </div>

      {loading || !data ? (
        <p className="text-zinc-500 text-sm italic py-10 text-center">Loading your staff summary…</p>
      ) : (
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
      )}
    </div>
  );
}
