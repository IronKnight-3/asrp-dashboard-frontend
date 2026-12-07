'use client';
import './globals.css'
import { Shield, LayoutDashboard, Activity, Users, ShoppingCart, LogOut, ShieldAlert } from 'lucide-react'
import { SessionProvider, useSession, signIn, signOut } from 'next-auth/react'
import { usePathname } from 'next/navigation'

function DashboardLayout({ children }) {
  const { data: session, status } = useSession();
  const pathname = usePathname();

  if (status === "loading") {
    return <div className="flex h-screen items-center justify-center bg-[#0c0d0f] text-[#ED4245] font-bold text-xl animate-pulse">Checking Authorization...</div>;
  }

  if (!session) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-[#0c0d0f] gap-6">
        <Shield className="text-[#ED4245] mb-2" size={64} />
        <h1 className="text-4xl font-bold text-white mb-4">ASRP Staff Panel</h1>
        <button onClick={() => signIn('discord')} className="bg-[#ED4245] hover:bg-[#d33c3f] text-white px-8 py-3 rounded-lg font-bold text-lg transition-all shadow-lg shadow-[#ED4245]/30">
          Login with Discord
        </button>
      </div>
    );
  }

  if (!session.user.isStaff && !session.user.isManager) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-[#0c0d0f] gap-4">
        <ShieldAlert className="text-red-500 mb-2" size={64} />
        <h1 className="text-3xl font-bold text-white">Access Denied</h1>
        <p className="text-gray-400">You do not have the required Staff role to view this dashboard.</p>
        <button onClick={() => signOut()} className="mt-4 bg-white/10 hover:bg-white/20 text-white px-6 py-2 rounded-lg transition-all">Logout</button>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#0c0d0f]">
      <aside className="w-64 bg-[#1e1f22] flex flex-col border-r border-[#1a1b1e] shadow-2xl z-10">
        <div className="p-6 border-b border-[#1a1b1e] flex items-center gap-3">
          <Shield className="text-[#ED4245]" size={28} />
          <h1 className="font-bold text-xl text-white tracking-wide">ASRP Panel</h1>
        </div>
        <nav className="flex-1 p-4 space-y-2">
          <a href="/" className={`flex items-center gap-3 p-3 rounded-lg transition-all font-medium ${pathname === '/' ? 'bg-[#ED4245] text-white shadow-lg' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}>
            <LayoutDashboard size={20} /> Dashboard
          </a>
          <a href="/watchdog" className={`flex items-center gap-3 p-3 rounded-lg transition-all font-medium ${pathname === '/watchdog' ? 'bg-[#ED4245] text-white shadow-lg' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}>
            <Activity size={20} /> Moderation
          </a>
          {session.user.isManager && (
            <>
              <div className="pt-4 pb-2 px-3 text-xs font-bold text-gray-500 uppercase tracking-wider">Manager Only</div>
              <a href="/shifts" className={`flex items-center gap-3 p-3 rounded-lg transition-all font-medium ${pathname === '/shifts' ? 'bg-[#ED4245] text-white shadow-lg' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}>
                <Users size={20} /> Shift Management
              </a>
              <a href="/marketplace" className={`flex items-center gap-3 p-3 rounded-lg transition-all font-medium ${pathname === '/marketplace' ? 'bg-[#ED4245] text-white shadow-lg' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`}>
                <ShoppingCart size={20} /> Marketplace
              </a>
            </>
          )}
        </nav>
        <div className="p-4 border-t border-[#1a1b1e] bg-[#151619]">
           <button onClick={() => signOut()} className="flex items-center gap-3 p-3 w-full rounded-lg text-red-400 hover:bg-red-500/10 transition-all font-medium">
            <LogOut size={20} /> Logout
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-10 bg-gradient-to-br from-[#0c0d0f] to-[#111214]">
        <div className="max-w-7xl mx-auto">{children}</div>
      </main>
    </div>
  )
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <SessionProvider>
          <DashboardLayout>{children}</DashboardLayout>
        </SessionProvider>
      </body>
    </html>
  )
}