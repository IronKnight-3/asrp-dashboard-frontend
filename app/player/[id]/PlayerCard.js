"use client";
import { User, Car, CreditCard, Building2, Gavel, ShieldAlert, UserX } from "lucide-react";

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "-");
const prettyType = (t) => String(t || "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

function Section({ icon: Icon, title, children, empty }) {
  return (
    <div className="bg-[#18181b]/80 backdrop-blur-2xl border border-zinc-800 rounded-2xl p-5 shadow-2xl">
      <h2 className="text-white font-extrabold flex items-center gap-2 mb-3"><Icon className="w-4 h-4 text-rose-400" /> {title}</h2>
      {empty ? <p className="text-zinc-500 text-sm italic">{empty}</p> : children}
    </div>
  );
}

export default function PlayerCard({ profile: p, id }) {
  if (!p?.found) {
    return (
      <main className="text-white relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-rose-600/10 rounded-full blur-[120px] pointer-events-none" />
        <div className="relative w-full max-w-xl mx-auto px-4 pt-20 pb-16 text-center">
          <UserX className="w-12 h-12 text-rose-500 mx-auto mb-4" />
          <h1 className="text-xl font-extrabold">Player not found</h1>
          <p className="text-zinc-400 text-sm mt-2">No CAD character is registered for Discord user <span className="font-mono text-zinc-300">{id}</span> yet.</p>
        </div>
      </main>
    );
  }
  const validLicenses = (p.licenses || []).filter((l) => l.valid).length;
  return (
    <main className="text-white relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-rose-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="relative w-full max-w-3xl mx-auto px-4 pt-12 pb-16 space-y-4">
        <div className="bg-[#18181b]/80 backdrop-blur-2xl border border-zinc-800 rounded-2xl p-6 shadow-2xl flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
          {p.avatar
            ? <img src={p.avatar} alt={p.username} className="w-20 h-20 rounded-full border-2 border-rose-500/60 object-cover shrink-0" />
            : <div className="w-20 h-20 rounded-full bg-rose-600/20 border-2 border-rose-500/60 flex items-center justify-center shrink-0"><User className="w-9 h-9 text-rose-400" /></div>}
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold tracking-tight truncate">{p.username}</h1>
            <div className="flex flex-wrap justify-center sm:justify-start gap-1.5 mt-2">
              {(p.characters || []).map((c, i) => (
                <span key={i} className="inline-flex items-center gap-1.5 text-xs font-bold bg-white/5 border border-white/10 rounded-full px-2.5 py-1">
                  <span className={`w-1.5 h-1.5 rounded-full ${c.available ? "bg-emerald-400" : "bg-zinc-600"}`} />
                  {c.name}{c.callsign ? ` · ${c.callsign}` : ""}{c.division ? ` · ${c.division.toUpperCase()}` : ""}
                </span>
              ))}
            </div>
            <p className="text-zinc-500 text-xs mt-2">{(p.vehicles || []).length} vehicle(s) · {validLicenses} valid license(s) · {(p.businesses || []).length} business(es)</p>
          </div>
        </div>

        {p.activeWarrants > 0 && (
          <div className="flex items-center gap-3 bg-rose-500/10 border border-rose-500/40 rounded-2xl px-5 py-4 shadow-2xl">
            <ShieldAlert className="w-6 h-6 text-rose-400 shrink-0" />
            <p className="text-rose-200 font-bold text-sm">{p.activeWarrants} active warrant{p.activeWarrants === 1 ? "" : "s"} on record</p>
          </div>
        )}

        <Section icon={CreditCard} title="Licenses" empty={(p.licenses || []).length === 0 ? "No licenses on record." : undefined}>
          <div className="space-y-1.5">
            {(p.licenses || []).map((l, i) => (
              <div key={i} className="flex items-center justify-between gap-3 bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-sm">
                <span className="font-bold">{prettyType(l.type)}</span>
                <span className="flex items-center gap-2">
                  {l.expiresAt && <span className="text-zinc-500 text-xs">expires {fmtDate(l.expiresAt)}</span>}
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${l.valid ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" : "bg-rose-500/15 text-rose-300 border-rose-500/30"}`}>{l.valid ? "Valid" : "Expired / revoked"}</span>
                </span>
              </div>
            ))}
            {p.licensePoints > 0 && (
              <p className="text-xs text-rose-300 font-semibold px-1 pt-1">{p.licensePoints} license demerit point{p.licensePoints === 1 ? "" : "s"} on record</p>
            )}
          </div>
        </Section>

        <Section icon={Car} title="Vehicles" empty={(p.vehicles || []).length === 0 ? "No vehicles currently registered in the city." : undefined}>
          <div className="space-y-1.5">
            {(p.vehicles || []).map((v, i) => (
              <div key={i} className="flex items-center justify-between gap-3 bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-sm">
                <span className="flex items-center gap-2 font-bold">
                  {v.colorHex && <span className="w-3.5 h-3.5 rounded border border-white/20 inline-block" style={{ background: v.colorHex }} />}
                  {v.name || "Vehicle"}
                </span>
                <span className="font-mono text-zinc-300">{v.plate}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section icon={Building2} title="Businesses" empty={(p.businesses || []).length === 0 ? "No owned businesses." : undefined}>
          <div className="space-y-1.5">
            {(p.businesses || []).map((b, i) => (
              <div key={i} className="flex items-center justify-between gap-3 bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-sm">
                <span className="font-bold">{b.name}</span>
                <span className="text-zinc-400 text-xs">{prettyType(b.type)}{b.location ? ` · ${b.location}` : ""}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section icon={Gavel} title="Court record" empty={!(p.sentences || []).length && !(p.courtCases || []).length ? "No court record on file." : undefined}>
          <div className="space-y-1.5">
            {(p.sentences || []).map((s, i) => (
              <div key={i} className="flex items-center justify-between gap-3 bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="font-bold block truncate">{s.charge}</span>
                  <span className="text-zinc-500 text-xs">{s.subjectName} · {s.durationMin != null ? `${s.durationMin} min` : ""} · {fmtDate(s.at)}</span>
                </span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md border bg-white/5 text-zinc-300 border-white/10 shrink-0">{s.status}</span>
              </div>
            ))}
            {(p.courtCases || []).map((c, i) => (
              <div key={`case-${i}`} className="flex items-center justify-between gap-3 bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="font-bold block truncate">{c.caseNumber ? `Case ${c.caseNumber} · ` : ""}{(c.charges || []).join(", ") || "Court case"}</span>
                  <span className="text-zinc-500 text-xs">
                    {c.status === "decided"
                      ? `${c.outcome === "guilty" ? "Guilty" : c.outcome === "not_guilty" ? "Not guilty" : "Dismissed"}${c.sentenceMinutes ? ` · ${c.sentenceMinutes} min jail` : ""}${c.fineAmount ? ` · $${Number(c.fineAmount).toLocaleString()} fine` : ""}`
                      : c.hearingAt ? `Hearing ${new Date(c.hearingAt).toLocaleString()}` : "Awaiting hearing"}
                    {` · ${fmtDate(c.at)}`}
                  </span>
                </span>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${c.status === "decided" ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" : "bg-violet-500/15 text-violet-300 border-violet-500/30"}`}>{c.status === "decided" ? "Decided" : "Open"}</span>
              </div>
            ))}
          </div>
        </Section>

        <p className="text-center text-zinc-600 text-xs">Public RP information from the AKSRP CAD · Arkansas State Roleplay</p>
      </div>
    </main>
  );
}
