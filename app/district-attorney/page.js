"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Briefcase } from "lucide-react";
import DistrictAttorney from "@/components/DistrictAttorney";
import Select from "@/components/Select";

export default function DistrictAttorneyPage() {
  const [division, setDivision] = useState("le");
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-white/10 bg-gradient-to-br from-zinc-900 via-zinc-900 to-rose-950/30">
        <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
          <Link href="/court" className="mb-5 inline-flex items-center gap-2 text-xs font-bold text-zinc-400 hover:text-white"><ArrowLeft size={15} /> Court docket</Link>
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.22em] text-rose-300">Justice system · ER:LC roleplay</p>
              <h1 className="mt-1 text-3xl font-bold">District Attorney</h1>
              <p className="mt-1 text-sm text-zinc-400">Prosecution docket · Charging, bail, and plea administration</p>
            </div>
            <label className="min-w-52"><span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[.18em] text-zinc-400">Court division</span><Select value={division} onChange={setDivision} className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white"><option value="le">Law enforcement</option><option value="fd">Fire / EMS</option><option value="dot">Transportation</option></Select></label>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-8">
        <div className="mb-4 rounded-xl border border-rose-400/15 bg-rose-500/5 p-4 text-sm text-zinc-300"><Briefcase className="mr-2 inline h-4 w-4 text-rose-300" />DA staff review criminal cases, file or amend charges, set bail, and offer plea agreements. Case assignments are recorded on the court case.</div>
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 shadow-xl shadow-black/10 sm:p-6"><DistrictAttorney division={division} /></section>
      </div>
    </main>
  );
}
