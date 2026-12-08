"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Play, Square, Pause, CalendarOff, Zap, Search, Send, AlertTriangle, Shield, Check, X, FileWarning, Server, Users, Clock } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function StaffPage() {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [shift, setShift] = useState(null);
  const [logs, setLogs] = useState([]);
  const [bolos, setBolos] = useState([]);
  const [watchdogAlerts, setWatchdogAlerts] = useState([]);
  const [erlcStats, setErlcStats] = useState(null);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("punish");
  const [form, setForm] = useState({ user: "", reason: "", action: "warn" });
  const [boloForm, setBoloForm] = useState({ user: "", reason: "" });
  const [mobileTab, setMobileTab] = useState("shift");
  const [loading, setLoading] = useState(false);

  const hasAdminAccess = role && ['administration', 'internal_affairs', 'management', 'ownership'].includes(role);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        setUser(data.user);
        setRole(data.role);
        if (['administration', 'internal_affairs', 'management', 'ownership'].includes(data.role)) {
          fetchBolos();
        }
      })
      .catch(() => {});
    fetchShift();
    fetchLogs();
    fetchWatchdog();
    fetchErlcStats();
    const i = setInterval(fetchShift, 15000);
    return () => clearInterval(i);
  }, []);

  const fetchShift = () => apiFetch('/api/staff/shift/me').then((r) => r.json()).then((d) => setShift(d.shift)).catch(() => {});
  const fetchLogs = () => apiFetch('/api/erlc/punishments').then((r) => r.json()).then(setLogs).catch(() => {});
  const fetchWatchdog = () => apiFetch('/api/watchdog').then((r) => r.json()).then(setWatchdogAlerts).catch(() => {});
  const fetchBolos = () => apiFetch('/api/management/bolo/pending').then((r) => r.json()).then(setBolos).catch(() => {});
  const fetchErlcStats = () => apiFetch('/api/admin/session/status').then((r) => r.json()).then(setErlcStats).catch(() => {});

  const shiftAction = async (a) => {
    setLoading(true);
    try {
      await apiFetch(`/api/staff/shift/${a}`, { method: "POST" });
      fetchShift();
    } catch (err) {
      alert(err.message);
    }
    setLoading(false);
  };

  const submitPunish = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch('/api/erlc/punish', {
        method: "POST",
        body: JSON.stringify({ targetUsername: form.user, action: form.action, reason: form.reason }),
      });
      const data = await res.json();
      if (data.success) {
        setForm({ user: "", reason: "", action: "warn" });
        fetchLogs();
        alert("Punishment logged!");
      } else {
        alert(`Error: ${data.error}`);
      }
    } catch (err) {
      alert(err.message);
    }
    setLoading(false);
  };

  const submitBolo = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch('/api/erlc/bolo', {
        method: "POST",
        body: JSON.stringify({ targetUsername: boloForm.user, reason: boloForm.reason }),
      });
      const data = await res.json();
      if (data.success) {
        setBoloForm({ user: "", reason: "" });
        fetchLogs();
        if (hasAdminAccess) fetchBolos();
        alert("BOLO created!");
      } else {
        alert(`Error: ${data.error}`);
      }
    } catch (err) {
      alert(err.message);
    }
    setLoading(false);
  };

  const boloAction = async (punishmentId, action) => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/management/bolo/${punishmentId}/${action}`, { method: "POST" });
      const data = await res.json();
      if (data.success) {
        fetchBolos();
        fetchLogs();
        alert(`BOLO ${action}d!`);
      } else {
        alert(`Error: ${data.error}`);
      }
    } catch (err) {
      alert(err.message);
    }
    setLoading(false);
  };

  const requestStaffHelp = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/staff/request', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        alert("Staff request sent!");
      } else {
        alert(`Error: ${data.error}`);
      }
    } catch (err) {
      alert(err.message);
    }
    setLoading(false);
  };

  const filtered = logs.filter((l) => l.robloxUsername?.toLowerCase().includes(search.toLowerCase()));
  const onDuty = shift && shift.status === "active";
  const onBreak = shift && shift.status === "break";

  return (
    <div style={{ maxWidth: "100rem" }}>
      {/* ER:LC Server Info */}
      {erlcStats && (
        <div style={{ background: "#141414", border: "1px solid #1f2937", borderRadius: "0.75rem", padding: "1rem", marginBottom: "1.5rem" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
            <Server style={{ width: "1.25rem", height: "1.25rem", color: "#ef4444" }} />
            <h3 style={{ color: "white", fontWeight: "bold", margin: 0 }}>ER:LC Server</h3>
            <span style={{ 
              marginLeft: "auto", 
              padding: "0.25rem 0.5rem", 
              borderRadius: "0.25rem", 
              fontSize: "0.75rem", 
              fontWeight: "bold",
              background: erlcStats.isOnline ? "#064e3b" : "#7f1d1d",
              color: erlcStats.isOnline ? "#6ee7b7" : "#fca5a5"
            }}>
              {erlcStats.isOnline ? "ONLINE" : "OFFLINE"}
            </span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "0.75rem" }}>
            <div style={{ background: "#0a0a0a", padding: "0.75rem", borderRadius: "0.5rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.25rem", color: "#9ca3af", fontSize: "0.75rem", marginBottom: "0.25rem" }}>
                <Users style={{ width: "0.75rem", height: "0.75rem" }} /> Players
              </div>
              <p style={{ color: "white", fontWeight: "bold", fontSize: "1.125rem", margin: 0 }}>
                {erlcStats.players}<span style={{ color: "#6b7280", fontSize: "0.875rem" }}>/{erlcStats.maxPlayers}</span>
              </p>
            </div>
            <div style={{ background: "#0a0a0a", padding: "0.75rem", borderRadius: "0.5rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.25rem", color: "#9ca3af", fontSize: "0.75rem", marginBottom: "0.25rem" }}>
                <Clock style={{ width: "0.75rem", height: "0.75rem" }} /> Queue
              </div>
              <p style={{ color: "white", fontWeight: "bold", fontSize: "1.125rem", margin: 0 }}>{erlcStats.queue}</p>
            </div>
            <div style={{ background: "#0a0a0a", padding: "0.75rem", borderRadius: "0.5rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.25rem", color: "#9ca3af", fontSize: "0.75rem", marginBottom: "0.25rem" }}>
                <Shield style={{ width: "0.75rem", height: "0.75rem" }} /> Staff
              </div>
              <p style={{ color: "white", fontWeight: "bold", fontSize: "1.125rem", margin: 0 }}>{erlcStats.staff}</p>
            </div>
            <div style={{ background: "#0a0a0a", padding: "0.75rem", borderRadius: "0.5rem" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.25rem", color: "#9ca3af", fontSize: "0.75rem", marginBottom: "0.25rem" }}>
                <Server style={{ width: "0.75rem", height: "0.75rem" }} /> Join Code
              </div>
              <p style={{ color: "#ef4444", fontWeight: "bold", fontSize: "1.125rem", margin: 0, fontFamily: "monospace" }}>{erlcStats.joinCode}</p>
            </div>
          </div>
          {erlcStats.playerList && erlcStats.playerList.length > 0 && (
            <div style={{ marginTop: "0.75rem", paddingTop: "0.75rem", borderTop: "1px solid #1f2937" }}>
              <p style={{ color: "#9ca3af", fontSize: "0.75rem", marginBottom: "0.5rem" }}>Currently in-game:</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.375rem", maxHeight: "5rem", overflowY: "auto" }}>
                {erlcStats.playerList.map((p, i) => (
                  <span key={i} style={{ background: "#1f2937", color: "#d1d5db", fontSize: "0.75rem", padding: "0.25rem 0.5rem", borderRadius: "0.25rem" }}>
                    {p.username}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "280px 1fr 320px", gap: "1.5rem" }}>
        {/* LEFT COLUMN */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {/* Profile */}
          <div style={{ background: "#141414", border: "1px solid #1f2937", borderRadius: "0.75rem", padding: "1rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
              {user?.avatar && (
                <img src={`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`} style={{ width: "3rem", height: "3rem", borderRadius: "9999px", border: "2px solid #374151" }} alt="" />
              )}
              <div style={{ minWidth: 0, flex: 1 }}>
                <p style={{ color: "white", fontWeight: "bold", fontSize: "0.875rem", margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user?.global_name || user?.username}</p>
                <span style={{ fontSize: "0.75rem", color: onDuty ? "#22c55e" : onBreak ? "#eab308" : "#ef4444" }}>
                  ● {onDuty ? "On Duty" : onBreak ? "On Break" : "Offline"}
                </span>
              </div>
            </div>
          </div>

          {/* Shift Controls */}
          <div style={{ background: "#141414", border: "1px solid #1f2937", borderRadius: "0.75rem", padding: "1rem" }}>
            <p style={{ color: "#9ca3af", fontSize: "0.75rem", fontWeight: "bold", textTransform: "uppercase", marginBottom: "0.75rem", marginTop: 0 }}>Shift Controls</p>
            {!shift && (
              <button onClick={() => shiftAction("start")} disabled={loading} style={{ width: "100%", background: "#16a34a", color: "white", padding: "0.625rem", borderRadius: "0.5rem", fontWeight: "bold", border: "none", cursor: "pointer", fontSize: "0.875rem" }}>
                Start Shift
              </button>
            )}
            {onDuty && (
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button onClick={() => shiftAction("pause")} disabled={loading} style={{ flex: 1, background: "#ca8a04", color: "white", padding: "0.625rem", borderRadius: "0.5rem", fontWeight: "bold", border: "none", cursor: "pointer", fontSize: "0.875rem", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.25rem" }}>
                  <Pause style={{ width: "1rem", height: "1rem" }} /> Break
                </button>
                <button onClick={() => shiftAction("end")} disabled={loading} style={{ flex: 1, background: "#dc2626", color: "white", padding: "0.625rem", borderRadius: "0.5rem", fontWeight: "bold", border: "none", cursor: "pointer", fontSize: "0.875rem", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.25rem" }}>
                  <Square style={{ width: "1rem", height: "1rem" }} /> End
                </button>
              </div>
            )}
            {onBreak && (
              <button onClick={() => shiftAction("resume")} disabled={loading} style={{ width: "100%", background: "#16a34a", color: "white", padding: "0.625rem", borderRadius: "0.5rem", fontWeight: "bold", border: "none", cursor: "pointer", fontSize: "0.875rem", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.25rem" }}>
                <Play style={{ width: "1rem", height: "1rem" }} /> Resume
              </button>
            )}
          </div>

          {/* Toolbox */}
          <div style={{ background: "#141414", border: "1px solid #1f2937", borderRadius: "0.75rem", padding: "1rem" }}>
            <p style={{ color: "#9ca3af", fontSize: "0.75rem", fontWeight: "bold", textTransform: "uppercase", marginBottom: "0.75rem", marginTop: 0 }}>Toolbox</p>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              <Link href="/staff/loa" style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: "#15803d", color: "white", padding: "0.625rem 0.75rem", borderRadius: "0.5rem", fontSize: "0.875rem", textDecoration: "none" }}>
                <CalendarOff style={{ width: "1rem", height: "1rem" }} /> Manage LOA
              </Link>
              <button onClick={requestStaffHelp} disabled={loading} style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: "#4338ca", color: "white", padding: "0.625rem 0.75rem", borderRadius: "0.5rem", fontSize: "0.875rem", border: "none", cursor: "pointer", width: "100%" }}>
                <Send style={{ width: "1rem", height: "1rem" }} /> {loading ? "Sending..." : "Request Staff Help"}
              </button>
              <Link href="/management" style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: "#ea580c", color: "white", padding: "0.625rem 0.75rem", borderRadius: "0.5rem", fontSize: "0.875rem", textDecoration: "none" }}>
                <Zap style={{ width: "1rem", height: "1rem" }} /> Manage Session
              </Link>
            </div>
          </div>
        </div>

        {/* MIDDLE COLUMN */}
        <div style={{ background: "#141414", border: "1px solid #1f2937", borderRadius: "0.75rem", padding: "1.25rem" }}>
          <h2 style={{ fontSize: "1.125rem", fontWeight: "bold", color: "white", marginBottom: "1rem", marginTop: 0 }}>Create New Log</h2>
          <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem", flexWrap: "wrap" }}>
            <button onClick={() => setTab("punish")} style={{ padding: "0.5rem 1rem", borderRadius: "0.5rem", fontSize: "0.875rem", border: "none", cursor: "pointer", background: tab === "punish" ? "#dc2626" : "#1f2937", color: tab === "punish" ? "white" : "#9ca3af" }}>
              Punishment
            </button>
            <button onClick={() => setTab("bolo")} style={{ padding: "0.5rem 1rem", borderRadius: "0.5rem", fontSize: "0.875rem", border: "none", cursor: "pointer", background: tab === "bolo" ? "#dc2626" : "#1f2937", color: tab === "bolo" ? "white" : "#9ca3af" }}>
              BOLO
            </button>
          </div>

          {tab === "punish" && (
            <form onSubmit={submitPunish} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div>
                <label style={{ color: "#9ca3af", fontSize: "0.875rem", display: "block", marginBottom: "0.5rem" }}>User *</label>
                <input value={form.user} onChange={(e) => setForm({ ...form, user: e.target.value })} placeholder="Enter username" required style={{ width: "100%", background: "#0a0a0a", border: "1px solid #374151", borderRadius: "0.5rem", padding: "0.625rem 1rem", color: "white", fontSize: "0.875rem" }} />
              </div>
              <div>
                <label style={{ color: "#9ca3af", fontSize: "0.875rem", display: "block", marginBottom: "0.5rem" }}>Type</label>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                  {["warn", "kick", "ban"].map((t) => (
                    <button type="button" key={t} onClick={() => setForm({ ...form, action: t })} style={{ padding: "0.5rem 1rem", borderRadius: "0.5rem", fontSize: "0.875rem", border: "none", cursor: "pointer", background: form.action === t ? "#dc2626" : "#1f2937", color: form.action === t ? "white" : "#9ca3af" }}>
                      {t.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label style={{ color: "#9ca3af", fontSize: "0.875rem", display: "block", marginBottom: "0.5rem" }}>Reason *</label>
                <textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} required style={{ width: "100%", background: "#0a0a0a", border: "1px solid #374151", borderRadius: "0.5rem", padding: "0.625rem 1rem", color: "white", fontSize: "0.875rem", minHeight: "6rem", fontFamily: "inherit" }} />
              </div>
              <button type="submit" disabled={loading} style={{ width: "100%", background: "#dc2626", color: "white", padding: "0.625rem", borderRadius: "0.5rem", fontWeight: "bold", border: "none", cursor: "pointer", fontSize: "0.875rem" }}>
                {loading ? "Submitting..." : "Log Punishment"}
              </button>
            </form>
          )}

          {tab === "bolo" && (
            <form onSubmit={submitBolo} style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
              <div>
                <label style={{ color: "#9ca3af", fontSize: "0.875rem", display: "block", marginBottom: "0.5rem" }}>Target Username *</label>
                <input value={boloForm.user} onChange={(e) => setBoloForm({ ...boloForm, user: e.target.value })} placeholder="Enter username" required style={{ width: "100%", background: "#0a0a0a", border: "1px solid #374151", borderRadius: "0.5rem", padding: "0.625rem 1rem", color: "white", fontSize: "0.875rem" }} />
              </div>
              <div>
                <label style={{ color: "#9ca3af", fontSize: "0.875rem", display: "block", marginBottom: "0.5rem" }}>Reason *</label>
                <textarea value={boloForm.reason} onChange={(e) => setBoloForm({ ...boloForm, reason: e.target.value })} required placeholder="Why should this player be banned?" style={{ width: "100%", background: "#0a0a0a", border: "1px solid #374151", borderRadius: "0.5rem", padding: "0.625rem 1rem", color: "white", fontSize: "0.875rem", minHeight: "6rem", fontFamily: "inherit" }} />
              </div>
              <button type="submit" disabled={loading} style={{ width: "100%", background: "#ea580c", color: "white", padding: "0.625rem", borderRadius: "0.5rem", fontWeight: "bold", border: "none", cursor: "pointer", fontSize: "0.875rem" }}>
                {loading ? "Submitting..." : "Create BOLO"}
              </button>
            </form>
          )}
        </div>

        {/* RIGHT COLUMN */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          {/* BOLO Approval */}
          {hasAdminAccess && (
            <div style={{ background: "#141414", border: "1px solid #1f2937", borderRadius: "0.75rem", padding: "1.25rem" }}>
              <h2 style={{ fontSize: "1rem", fontWeight: "bold", color: "white", marginBottom: "0.75rem", marginTop: 0, display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <FileWarning style={{ width: "1.25rem", height: "1.25rem", color: "#f97316" }} /> Pending BOLOs ({bolos.length})
              </h2>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", maxHeight: "20rem", overflowY: "auto" }}>
                {bolos.length === 0 ? (
                  <p style={{ color: "#6b7280", fontSize: "0.875rem", margin: 0 }}>No pending BOLOs.</p>
                ) : (
                  bolos.map((b) => (
                    <div key={b._id} style={{ background: "#0a0a0a", padding: "0.75rem", borderRadius: "0.5rem", border: "1px solid #1f2937" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                        <span style={{ color: "white", fontSize: "0.875rem", fontWeight: 500 }}>{b.robloxUsername}</span>
                        <span style={{ color: "#f97316", fontSize: "0.75rem" }}>PENDING</span>
                      </div>
                      <p style={{ color: "#9ca3af", fontSize: "0.75rem", marginBottom: "0.5rem", margin: "0 0 0.5rem" }}>{b.reason}</p>
                      <div style={{ display: "flex", gap: "0.5rem" }}>
                        <button onClick={() => boloAction(b.punishmentId, "approve")} disabled={loading} style={{ flex: 1, background: "#16a34a", color: "white", padding: "0.375rem 0.5rem", borderRadius: "0.375rem", fontSize: "0.75rem", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.25rem" }}>
                          <Check style={{ width: "0.75rem", height: "0.75rem" }} /> Approve
                        </button>
                        <button onClick={() => boloAction(b.punishmentId, "deny")} disabled={loading} style={{ flex: 1, background: "#dc2626", color: "white", padding: "0.375rem 0.5rem", borderRadius: "0.375rem", fontSize: "0.75rem", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.25rem" }}>
                          <X style={{ width: "0.75rem", height: "0.75rem" }} /> Deny
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Punishment Logs */}
          <div style={{ background: "#141414", border: "1px solid #1f2937", borderRadius: "0.75rem", padding: "1.25rem" }}>
            <h2 style={{ fontSize: "1rem", fontWeight: "bold", color: "white", marginBottom: "0.75rem", marginTop: 0 }}>Punishment Logs</h2>
            <div style={{ position: "relative", marginBottom: "0.75rem" }}>
              <Search style={{ width: "1rem", height: "1rem", color: "#6b7280", position: "absolute", left: "0.75rem", top: "0.625rem" }} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by username" style={{ width: "100%", background: "#0a0a0a", border: "1px solid #1f2937", borderRadius: "0.5rem", paddingLeft: "2.25rem", paddingRight: "0.75rem", padding: "0.5rem 0.75rem", color: "white", fontSize: "0.875rem" }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem", maxHeight: "24rem", overflowY: "auto" }}>
              {filtered.length === 0 ? (
                <p style={{ color: "#6b7280", fontSize: "0.875rem", margin: 0 }}>No logs found.</p>
              ) : (
                filtered.map((l) => (
                  <div key={l._id} style={{ background: "#0a0a0a", padding: "0.75rem", borderRadius: "0.5rem", border: "1px solid #1f2937" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <span style={{ fontSize: "0.75rem", fontWeight: "bold", color: l.type === "ban" ? "#ef4444" : l.type === "kick" ? "#eab308" : l.type === "bolo" ? "#f97316" : "#3b82f6" }}>
                        {l.type.toUpperCase()}
                      </span>
                      <span style={{ color: "white", fontSize: "0.875rem", fontWeight: 500 }}>{l.robloxUsername}</span>
                    </div>
                    <p style={{ color: "#9ca3af", fontSize: "0.75rem", margin: "0.25rem 0 0" }}>{l.reason}</p>
                    <p style={{ color: "#4b5563", fontSize: "0.75rem", margin: "0.25rem 0 0" }}>{new Date(l.timestamp).toLocaleString()}</p>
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