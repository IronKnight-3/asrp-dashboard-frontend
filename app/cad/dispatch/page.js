import CadPage from "../page";

export default function DispatchPage() {
  return (
    <div className="dispatch-mdt mx-auto w-full max-w-[1600px] rounded-2xl border border-white/15 bg-black/70 shadow-[0_30px_120px_-40px_rgba(0,0,0,0.95)] overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/10 bg-black/60 px-4 py-2">
        <span className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-rose-300">DISPATCH TABLET</span>
        <span className="font-mono text-[10px] text-zinc-500">AKSRP · LIVE</span>
      </div>
      <style>{`
        .dispatch-mdt { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: 0.02em; }
        .dispatch-mdt [class*="bg-zinc-900"] { background-color: rgba(0,0,0,0.62) !important; }
        .dispatch-mdt [class*="border-zinc-800"] { border-color: rgba(255,255,255,0.16) !important; }
        .dispatch-mdt [class*="border-zinc-700"] { border-color: rgba(255,255,255,0.16) !important; }
        .dispatch-mdt .rounded-2xl { border-radius: 0.75rem; }
        .dispatch-mdt h1, .dispatch-mdt h2, .dispatch-mdt h3 { letter-spacing: 0.08em; text-transform: uppercase; }
      `}</style>
      <CadPage />
    </div>
  );
}
