export default function Home() {
  return (
    <div>
      <h1 className="text-3xl font-bold text-white mb-6">Dashboard Overview</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-discord-sidebar p-6 rounded-lg border border-discord-darker shadow-lg">
          <h3 className="text-gray-400 text-sm font-semibold mb-2">Total Members</h3>
          <p className="text-4xl font-bold text-white">1,240</p>
        </div>
        <div className="bg-discord-sidebar p-6 rounded-lg border border-discord-darker shadow-lg">
          <h3 className="text-gray-400 text-sm font-semibold mb-2">Active Shifts</h3>
          <p className="text-4xl font-bold text-green-400">5</p>
        </div>
        <div className="bg-discord-sidebar p-6 rounded-lg border border-discord-darker shadow-lg">
          <h3 className="text-gray-400 text-sm font-semibold mb-2">Pending Watchdog Alerts</h3>
          <p className="text-4xl font-bold text-red-400">2</p>
        </div>
      </div>
    </div>
  )
}