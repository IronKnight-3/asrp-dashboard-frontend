export default function Watchdog() {
  const mockAlerts = [
    { id: 1, user: 'TrollGuy123', reason: 'Mass RDM detected', time: '2 mins ago' },
    { id: 2, user: 'BadDriver99', reason: 'VDM suspected', time: '15 mins ago' },
  ]

  return (
    <div>
      <h1 className="text-3xl font-bold text-white mb-6">Watchdog Alerts</h1>
      
      <div className="bg-discord-sidebar rounded-lg border border-discord-darker shadow-lg overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-discord-darker text-gray-400 text-sm">
              <th className="p-4 border-b border-discord-darker">Time</th>
              <th className="p-4 border-b border-discord-darker">Target User</th>
              <th className="p-4 border-b border-discord-darker">Reason</th>
              <th className="p-4 border-b border-discord-darker text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {mockAlerts.map(alert => (
              <tr key={alert.id} className="border-b border-discord-darker hover:bg-[#35373c]">
                <td className="p-4 text-gray-400">{alert.time}</td>
                <td className="p-4 font-semibold text-white">{alert.user}</td>
                <td className="p-4 text-red-400">{alert.reason}</td>
                <td className="p-4 text-right space-x-2">
                  <button className="bg-green-600 hover:bg-green-500 text-white px-3 py-1 rounded text-sm transition-colors">Approve</button>
                  <button className="bg-red-600 hover:bg-red-500 text-white px-3 py-1 rounded text-sm transition-colors">Deny</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}