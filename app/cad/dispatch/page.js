import CadPage from "../page";

export default function DispatchPage() {
  return (
    <div className="dispatch-mdt">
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
