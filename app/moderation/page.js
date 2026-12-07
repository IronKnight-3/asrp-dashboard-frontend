"use client";
import { useState, useEffect } from "react";
import { ShieldAlert, Gavel, Ban, AlertTriangle, Clock, User } from "lucide-react";

export default function ModerationPage() {
  const [actionType, setActionType] = useState("ban");
  const [targetId, setTargetId] = useState("");
  const [reason, setReason] = useState("");
  const [duration, setDuration] = useState(60);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  // Fetch recent moderation logs
  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"}/api/moderation/bans`)
      .then(res => res.json())
      .then(data => setLogs(data))
      .catch(err => console.error("Failed to fetch logs:", err));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    const endpoint = actionType === "ban" ? "/api/moderation/ban" : "/api/moderation/light";
    const payload = {
      targetId,
      action: actionType,
      reason,
      duration: actionType === "timeout" ? duration : undefined
    };

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        alert(`${actionType.toUpperCase()} successful!`);
        setTargetId("");
        setReason("");
        setDuration(60);
      } else {
        alert(`Error: ${data.error}`);
      }
    } catch (err) {
      alert("Failed to execute action");
    }
    setLoading(false);
  };

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold text-white">Moderation Panel</h1>

      <div className="grid grid-cols-2 gap-6">
        {/* Action Form */}
        <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800">
          <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-6">
            <Gavel className="w-6 h-6 text-red-500" /> Execute Action
          </h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Action Type */}
            <div>
              <label className="block text-gray-400 text-sm mb-2">Action Type</label>
              <div className="grid grid-cols-4 gap-2">
                {["ban", "kick", "warn", "timeout"].map(type => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setActionType(type)}
                    className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                      actionType === type
                        ? "bg-red-600 text-white"
                        : "bg-gray-800 text-gray-400 hover:bg-gray-700"
                    }`}
                  >
                    {type.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            {/* Target User ID */}
            <div>
              <label className="block text-gray-400 text-sm mb-2">Target Discord User ID</label>
              <input
                type="text"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                placeholder="e.g. 123456789012345678"
                required
                className="w-full bg-[#0f0f0f] border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-red-500"
              />
            </div>

            {/* Duration (only for timeout) */}
            {actionType === "timeout" && (
              <div>
                <label className="block text-gray-400 text-sm mb-2">Duration (minutes)</label>
                <input
                  type="number"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  min="1"
                  className="w-full bg-[#0f0f0f] border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-red-500"
                />
              </div>
            )}

            {/* Reason */}
            <div>
              <label className="block text-gray-400 text-sm mb-2">Reason</label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. RDM, FailRP, Toxic behavior"
                required
                className="w-full bg-[#0f0f0f] border border-gray-700 rounded-lg px-4 py-3 text-white h-24 focus:outline-none focus:border-red-500"
              />
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg font-bold transition-colors disabled:opacity-50"
            >
              {loading ? "Processing..." : `Execute ${actionType.toUpperCase()}`}
            </button>
          </form>
        </div>

        {/* Info Cards */}
        <div className="space-y-6">
          <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800">
            <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-3">
              <ShieldAlert className="w-5 h-5 text-red-500" /> Heavy Moderation
            </h3>
            <p className="text-gray-400 text-sm">
              Bans and severe punishments. Only Administration+ roles can execute bans.
            </p>
          </div>

          <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800">
            <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-3">
              <Gavel className="w-5 h-5 text-yellow-500" /> Light Moderation
            </h3>
            <p className="text-gray-400 text-sm">
              Kicks, warns, and timeouts for all staff members.
            </p>
          </div>

          <div className="bg-[#1a1a1a] p-6 rounded-xl border border-gray-800">
            <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-3">
              <AlertTriangle className="w-5 h-5 text-orange-500" /> Recent Bans
            </h3>
            <p className="text-gray-400 text-sm mb-3">Last 10 ban actions</p>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {logs.length === 0 ? (
                <p className="text-gray-500 text-sm">No recent bans</p>
              ) : (
                logs.slice(0, 10).map((log, idx) => (
                  <div key={idx} className="bg-[#0f0f0f] p-3 rounded-lg border border-gray-700">
                    <div className="flex items-center gap-2 text-sm">
                      <Ban className="w-4 h-4 text-red-500" />
                      <span className="text-white font-medium">User: {log.userId}</span>
                    </div>
                    <p className="text-gray-400 text-xs mt-1">Reason: {log.reason}</p>
                    <p className="text-gray-500 text-xs">
                      {new Date(log.timestamp).toLocaleString()}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}