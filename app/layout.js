import './globals.css'
import { Shield, LayoutDashboard, Activity, Users, ShoppingCart } from 'lucide-react'

export const metadata = {
  title: 'ASRP Dashboard',
  description: 'Staff Dashboard',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="flex h-screen overflow-hidden bg-[#0c0d0f]">
        {/* Sidebar */}
        <aside className="w-64 bg-discord-sidebar flex flex-col border-r border-[#1a1b1e]">
          <div className="p-5 border-b border-[#1a1b1e] flex items-center gap-3">
            <Shield className="text-discord-primary" size={28} />
            <h1 className="font-bold text-xl text-white tracking-wide">ASRP</h1>
          </div>
          <nav className="flex-1 p-4 space-y-2">
            <a href="/" className="flex items-center gap-3 p-3 rounded-lg hover:bg-white/5 transition-all text-gray-400 hover:text-white">
              <LayoutDashboard size={20} /> Dashboard
            </a>
            <a href="/watchdog" className="flex items-center gap-3 p-3 rounded-lg hover:bg-white/5 transition-all text-gray-400 hover:text-white">
              <Activity size={20} /> Watchdog
            </a>
            <a href="/shifts" className="flex items-center gap-3 p-3 rounded-lg hover:bg-white/5 transition-all text-gray-400 hover:text-white">
              <Users size={20} /> Shift Management
            </a>
            <a href="/marketplace" className="flex items-center gap-3 p-3 rounded-lg hover:bg-white/5 transition-all text-gray-400 hover:text-white">
              <ShoppingCart size={20} /> Marketplace
            </a>
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-10">
          <div className="max-w-6xl mx-auto">
            {children}
          </div>
        </main>
      </body>
    </html>
  )
}