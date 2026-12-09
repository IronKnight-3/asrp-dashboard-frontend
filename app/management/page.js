"use client";
import { useState, useEffect } from "react";
import { Play, Square, Zap, Users, Clock, Shield, FileWarning, CalendarOff, Check, X } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function ManagementPage() {
  const [s, setS] = useState({});
  const [loas, setLoas] = useState([]);
  const [bolos, setBolos] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchAll = () => {
    apiFetch('/api/admin/session/status').then(r => r.json()).then(setS).catch(() => {});
    apiFetch('/api/management/loa/pending').then(r => r.json()).then(setLoas).catch(() => {});
    apiFetch('/api/management/bolo/pending').then(r => r.json()).then(setBolos).catch(() => {});
    apiFetch('/api/management/shifts/active').then(r => r.json()).then(setShifts).catch(() => {});
  };

  useEffect(() => { fetchAll(); const i = setInterval(fetchAll, 30000); return () => clearInterval(i); }, []);

  const act = async (a) => {
    setLoading(true);
    try {
      await apiFetch(`/api/admin/session/${a}`, { method: "POST" });
      fetchAll();
    } catch (err) {
      alert(`Failed: ${err.message}`); // FIXED: Shows the real error
    }
    setLoading(false);
  };

  const loaAction = async (id, action) => {
    setLoading(true);
    try {
      await apiFetch(`/api/management/loa/${id}/${action}`, { method: "POST" });
      fetchAll();
    } catch (err) {
      alert(`Failed: ${err.message}`);
    }
    setLoading(false);
  };

  const boloAction = async (id, action) => {
    setLoading(true);
    try {
      await apiFetch(`/api/management/bolo/${id}/${action}`, { method: "POST" });
      fetchAll();
    } catch (err) {
      alert(`Failed: ${err.message}`);
    }
    setLoading(false);
  };

  const forceEnd = async (id) => {
    setLoading(true);
    try {
      await apiFetch(`/api/management/shifts/${id}/force-end`, { method: "POST" });
      fetchAll();
    } catch (err) {
      alert(`Failed: ${err.message}`);
    }
    setLoading(false);
  };

  return (
    <div>
      <h1 style={{ fontSize: "1.875rem", fontWeight: "bold", color: "white", marginBottom: "1.5rem" }}>Management Control</h1>

      {/* Stats Grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem", marginBottom: "1.5rem" }}>
        <div style={{ background: "#141414", padding: "1rem", borderRadius: "0.75rem", border: "1px solid #1f2937" }}>
          <Users style={{ width: "1.5rem", height: "1.5rem", color: "#3b82f6", marginBottom: "0.5rem" }} />
          <p style={{ color: "#9ca3af", fontSize: "0.75rem", margin: 0 }}>Players</p>
          <p style={{ color: "white", fontSize: "1.5rem", fontWeight: "bold", margin: "0.25rem 0 0" }}>{s.players || 0}</p>
        </div>
        <div style={{ background: "#141414", padding: "1rem", borderRadius: "0.75rem", border: "1px solid #1f2937" }}>
          <Clock style={{ width: "1.5rem", height: "1.5rem", color: "#eab308", marginBottom: "0.5rem" }} />
          <p style={{ color: "#9ca3af", fontSize: "0.75rem", margin: 0 }}>Queue</p>
          <p style={{ color: "white", fontSize: "1.5rem", fontWeight: "bold", margin: "0.25rem 0 0" }}>{s.queue || 0}</p>
        </div>
        <div style={{ background: "#141414", padding: "1rem", borderRadius: "0.75rem", border: "1px solid #1f2937" }}>
          <Shield style={{ width: "1.5rem", height: "1.5rem", color: "#22c55e", marginBottom: "0.5rem" }} />
          <p style={{ color: "#9ca3af", fontSize: "0.75rem", margin: 0 }}>Staff</p>
          <p style={{ color: "white", fontSize: "1.5rem", fontWeight: "bold", margin: "0.25rem 0 0" }}>{s.staff || 0}</p>
        </div>
        <div style={{ background: "#141414", padding: "1rem", borderRadius: "0.75rem", border: "1px solid #1f2937" }}>
          <p style={{ color: "#9ca3af", fontSize: "0.75rem", margin: 0 }}>Status</p>
          <p style={{ color: s.isOnline ? "#22c55e" : "#ef4444", fontSize: "1.5rem", fontWeight: "bold", margin: "0.25rem 0 0" }}>
            {s.isOnline ? "Online" : "Offline"}
          </p>
        </div>
      </div>

      {/* Session Controls */}
      <div style={{ background: "#141414", padding: "1.5rem", borderRadius: "0.75rem", border: "1px solid #1f2937", marginBottom: "1.5rem", display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
        <button onClick={() => act("start")} disabled={loading} style={{ flex: 1, minWidth: "120px", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", background: "#16a34a", color: "white", padding: "0.75rem", borderRadius: "0.5rem", fontWeight: "bold", border: "none", cursor: "pointer" }}>
          <Play style={{ width: "1rem", height: "1rem" }} /> Start
        </button>
        <button onClick={() => act("boost")} disabled={loading} style={{ flex: 1, minWidth: "120px", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", background: "#ca8a04", color: "white", padding: "0.75rem", borderRadius: "0.5rem", fontWeight: "bold", border: "none", cursor: "pointer" }}>
          <Zap style={{ width: "1rem", height: "1rem" }} /> Boost
        </button>
        <button onClick={() => act("shutdown")} disabled={loading} style={{ flex: 1, minWidth: "120px", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.5rem", background: "#dc2626", color: "white", padding: "0.75rem", borderRadius: "0.5rem", fontWeight: "bold", border: "none", cursor: "pointer" }}>
          <Square style={{ width: "1rem", height: "1rem" }} /> Shutdown
        </button>
      </div>

      {/* Pending LOAs */}
      <div style={{ background: "#141414", padding: "1.5rem", borderRadius: "0.75rem", border: "1px solid #1f2937", marginBottom: "1.5rem" }}>
        <h2 style={{ fontSize: "1.125rem", fontWeight: "bold", color: "white", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <CalendarOff style={{ width: "1.25rem", height: "1.25rem", color: "#22c55e" }} /> Pending LOA Requests ({loas.length})
        </h2>
        {loas.length === 0 ? (
          <p style={{ color: "#6b7280", fontSize: "0.875rem" }}>No pending LOAs.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {loas.map(l => (
              <div key={l._id} style={{ background: "#0a0a0a", padding: "1rem", borderRadius: "0.5rem", border: "1px solid #1f2937", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem" }}>
                <div>
                  <p style={{ color: "white", fontSize: "0.875rem", fontWeight: 500, margin: 0 }}>{l.reason}</p>
                  <p style={{ color: "#6b7280", fontSize: "0.75rem", margin: "0.25rem 0 0" }}>{l.days} days • {new Date(l.startsAt).toLocaleDateString()}</p>
                </div>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button onClick={() => loaAction(l._id, "approve")} disabled={loading} style={{ background: "#16a34a", color: "white", padding: "0.5rem 0.75rem", borderRadius: "0.375rem", fontSize: "0.875rem", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                    <Check style={{ width: "1rem", height: "1rem" }} /> Approve
                  </button>
                  <button onClick={() => loaAction(l._id, "deny")} disabled={loading} style={{ background: "#dc2626", color: "white", padding: "0.5rem 0.75rem", borderRadius: "0.375rem", fontSize: "0.875rem", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                    <X style={{ width: "1rem", height: "1rem" }} /> Deny
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Pending BOLOs */}
      <div style={{ background: "#141414", padding: "1.5rem", borderRadius: "0.75rem", border: "1px solid #1f2937", marginBottom: "1.5rem" }}>
        <h2 style={{ fontSize: "1.125rem", fontWeight: "bold", color: "white", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <FileWarning style={{ width: "1.25rem", height: "1.25rem", color: "#f97316" }} /> Pending BOLOs ({bolos.length})
        </h2>
        {bolos.length === 0 ? (
          <p style={{ color: "#6b7280", fontSize: "0.875rem" }}>No pending BOLOs.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {bolos.map(b => (
              <div key={b._id} style={{ background: "#0a0a0a", padding: "1rem", borderRadius: "0.5rem", border: "1px solid #1f2937", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "0.75rem" }}>
                <div>
                  <p style={{ color: "white", fontSize: "0.875rem", fontWeight: 500, margin: 0 }}>{b.robloxUsername}</p>
                  <p style={{ color: "#6b7280", fontSize: "0.75rem", margin: "0.25rem 0 0" }}>{b.reason}</p>
                </div>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button onClick={() => boloAction(b.punishmentId, "approve")} disabled={loading} style={{ background: "#16a34a", color: "white", padding: "0.5rem 0.75rem", borderRadius: "0.375rem", fontSize: "0.875rem", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                    <Check style={{ width: "1rem", height: "1rem" }} /> Approve Ban
                  </button>
                  <button onClick={() => boloAction(b.punishmentId, "deny")} disabled={loading} style={{ background: "#dc2626", color: "white", padding: "0.5rem 0.75rem", borderRadius: "0.375rem", fontSize: "0.875rem", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: "0.25rem" }}>
                    <X style={{ width: "1rem", height: "1rem" }} /> Deny
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active Shifts */}
      <div style={{ background: "#141414", padding: "1.5rem", borderRadius: "0.75rem", border: "1px solid #1f2937" }}>
        <h2 style={{ fontSize: "1.125rem", fontWeight: "bold", color: "white", marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <Clock style={{ width: "1.25rem", height: "1.25rem", color: "#3b82f6" }} /> Active Shifts ({shifts.length})
        </h2>
        {shifts.length === 0 ? (
          <p style={{ color: "#6b7280", fontSize: "0.875rem" }}>Nobody on duty.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {shifts.map(sh => (
              <div key={sh._id} style={{ background: "#0a0a0a", padding: "1rem", borderRadius: "0.5rem", border: "1px solid #1f2937", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <p style={{ color: "white", fontSize: "0.875rem", fontWeight: 500, margin: 0 }}>{sh.discordId}</p>
                  <p style={{ color: "#6b7280", fontSize: "0.75rem", margin: "0.25rem 0 0" }}>Since {new Date(sh.startedAt).toLocaleString()} • {sh.status}</p>
                </div>
                <button onClick={() => forceEnd(sh._id)} disabled={loading} style={{ background: "#dc2626", color: "white", padding: "0.5rem 0.75rem", borderRadius: "0.375rem", fontSize: "0.875rem", border: "none", cursor: "pointer" }}>
                  Force End
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}