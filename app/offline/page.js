export const metadata = { title: "Offline - AKSRP Dashboard" };

// Served by the service worker when a navigation fails (no connection).
export default function OfflinePage() {
  return (
    <main className="min-h-screen bg-[#09090b] text-white relative overflow-hidden flex items-center justify-center px-4">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-rose-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="relative text-center max-w-md">
        <img src="/logo.svg" alt="Arkansas State Roleplay" className="w-16 h-16 mx-auto mb-4 rounded-2xl" />
        <h1 className="text-2xl font-extrabold tracking-tight">You&apos;re offline</h1>
        <p className="text-zinc-400 text-sm mt-2 leading-relaxed">
          The AKSRP Dashboard needs a connection for live CAD, tickets and staff tools.
          Check your connection and try again.
        </p>
        <a href="/" className="inline-flex items-center gap-2 mt-5 font-bold bg-rose-600 hover:bg-rose-500 text-white px-5 py-2.5 rounded-xl text-sm transition-all active:scale-95">
          Try again
        </a>
      </div>
    </main>
  );
}
