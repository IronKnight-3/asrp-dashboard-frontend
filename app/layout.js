import './globals.css'
import { Shield, LayoutDashboard, Activity, Users, ShoppingCart } from 'lucide-react'

export const metadata = {
  title: 'ASRP Dashboard',
  description: 'Staff Dashboard for Arkansas State Roleplay',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="flex h-screen overflow-hidden">
        {/* Sidebar */}
        <aside className="w-64 bg-discord-sidebar flex flex-col border-r border-discord-darker">
          <div className="p-4 border-b border-discord-darker flex items-center gap-3">
            <Shield className="text-discord-primary" size={28} />
            <h1 className="font-bold text-lg text-white">ASRP Staff</h1>
          </div>
          <nav className="flex-1 p-4 space-y-2">
            <a href="/" className="flex items-center gap-3 p-3 rounded-md hover:bg-discord-primary hover:text-white transition-colors text-gray-300">
              <LayoutDashboard size={20} /> Dashboard
            </a>
            <a href="/watchdog" className="flex items-center gap-3 p-3 rounded-md hover:bg-discord-primary hover:text-white transition-colors text-gray-300">
              <Activity size={20} /> Watchdog
            </a>
            <a href="/shifts" className="flex items-center gap-3 p-3 rounded-md hover:bg-discord-primary hover:text-white transition-colors text-gray-300">
              <Users size={20} /> Shift Management
            </a>
            <a href="/marketplace" className="flex items-center gap-3 p-3 rounded-md hover:bg-discord-primary hover:text-white transition-colors text-gray-300">
              <ShoppingCart size={20} /> Marketplace
            </a>
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-8">
          {children}
        </main>
      </body>
    </html>
  )
}