"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Briefcase, Landmark } from "lucide-react";
import DistrictAttorney from "@/components/DistrictAttorney";
import Select from "@/components/Select";

export default function DistrictAttorneyPage() {
  const [division, setDivision] = useState("le");
  return (
    <main className="min-h-screen bg-[#eee9df] text-[#182b40]">
      <header className="border-b-4 border-[#b99458] bg-[#132b45] text-[#fffdf8]">
        <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-10">
          <Link href="/court" className="mb-5 inline-flex items-center gap-2 text-xs font-bold text-blue-100/70 hover:text-white"><ArrowLeft size={15} /> Court docket</Link>
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#d7bd85] text-[#e2c98e]"><Landmark size={26} /></div>
              <div><p className="text-[10px] font-bold uppercase tracking-[.24em] text-[#e2c98e]">State of Arkansas · ER:LC Roleplay</p><h1 className="mt-1 text-3xl font-bold" style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}>Office of the District Attorney</h1><p className="mt-1 text-sm text-blue-100/70">Prosecution docket · Charging, bail, and plea administration</p></div>
            </div>
            <label className="min-w-52"><span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[.18em] text-blue-100/65">Court division</span><Select value={division} onChange={setDivision} className="w-full rounded-lg border border-[#47617a] bg-[#1d3a59] px-3 py-2.5 text-sm text-white"><option value="le">Law enforcement</option><option value="fd">Fire / EMS</option><option value="dot">Transportation</option></Select></label>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-8">
        <div className="mb-4 rounded-xl border border-[#d8d0c0] bg-[#fffdf8] p-4 text-sm text-[#526276]"><Briefcase className="mr-2 inline h-4 w-4 text-[#a9803d]" />DA staff review criminal cases, file or amend charges, set bail, and offer plea agreements. Case assignments are recorded on the court case.</div>
        <section className="court-content rounded-xl border border-[#d8d0c0] bg-[#fffdf8] p-4 shadow-sm sm:p-6"><DistrictAttorney division={division} /></section>
      </div>
      <style jsx global>{`.court-content [class*="bg-zinc-950"],.court-content [class*="bg-zinc-900"]{background-color:#f7f4ed!important}.court-content [class*="bg-black/40"]{background-color:#f2eee5!important}.court-content [class*="border-zinc-800"],.court-content [class*="border-zinc-700"]{border-color:#d7cebd!important}.court-content [class*="text-zinc-100"],.court-content [class*="text-zinc-200"],.court-content [class*="text-zinc-300"],.court-content .text-white:not(button){color:#20364e!important}.court-content [class*="text-zinc-500"],.court-content [class*="text-zinc-600"]{color:#687586!important}.court-content input{color:#20364e}`}</style>
    </main>
  );
}
