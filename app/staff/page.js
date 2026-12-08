"use client";
import { useState, useEffect } from "react";
import { CalendarOff } from "lucide-react";
import { apiFetch } from "@/lib/api";

export default function LoaPage() {
  const [loas, setLoas] = useState([]);
  const [f, setF] = useState({ days: 7, reason: "" });
  const [msg, setMsg] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchLoas = () => apiFetch('/api/staff/loa/me').then(r => r.json()).then(setLoas).catch(() => {});

  useEffect(() => { fetchLoas(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch('/api/staff/loa', {
        method: "POST",
        body: JSON.stringify({ days: parseInt(f.days), reason: f.reason }),
      });
      const data = await res.json();
      if (data.success) { 
        setMsg({ ok: true, text: "LOA request submitted!" }); 
        setF({ days: 7, reason: "" }); 
        fetchLoas(); 
      } else {
        setMsg({ ok: false, text: data.error });
      }
    } catch (err) {
      setMsg({ ok: false, text: "Failed to submit" });
    }
    setLoading(false);
  };

  return (
    <div style={{ maxWidth: "48rem" }}>
      <h1 style={{ fontSize: "1.875rem", fontWeight: "bold", color: "white", marginBottom: "1.5rem" }}>Leave of Absence</h1>
      
      {msg && (
        <div style={{ 
          padding: "0.75rem", 
          borderRadius: "0.5rem", 
          fontSize: "0.875rem", 
          marginBottom: "1rem",
          background: msg.ok ? "#064e3b" : "#7f1d1d",
          color: msg.ok ? "#6ee7b7" : "#fca5a5"
        }}>
          {msg.text}
        </div>
      )}

      <form onSubmit={submit} style={{ background: "#141414", padding: "1.5rem", borderRadius: "0.75rem", border: "1px solid #1f2937" }}>
        <div style={{ marginBottom: "1rem" }}>
          <label style={{ color: "#9ca3af", fontSize: "0.875rem", display: "block", marginBottom: "0.5rem" }}>Duration (days, min 7)</label>
          <input 
            type="number" 
            value={f.days} 
            onChange={e => setF({ ...f, days: e.target.value })} 
            min="7" 
            required 
            style={{ width: "100%", background: "#0a0a0a", border: "1px solid #374151", borderRadius: "0.5rem", padding: "0.75rem", color: "white", fontSize: "0.875rem" }}
          />
        </div>

        <div style={{ marginBottom: "1rem" }}>
          <label style={{ color: "#9ca3af", fontSize: "0.875rem", display: "block", marginBottom: "0.5rem" }}>Reason (be specific)</label>
          <textarea 
            value={f.reason} 
            onChange={e => setF({ ...f, reason: e.target.value })} 
            required 
            placeholder="e.g. University exams from Dec 15-22" 
            style={{ width: "100%", background: "#0a0a0a", border: "1px solid #374151", borderRadius: "0.5rem", padding: "0.75rem", color: "white", fontSize: "0.875rem", minHeight: "6rem" }}
          />
        </div>

        <button 
          type="submit" 
          disabled={loading}
          style={{ 
            display: "flex", 
            alignItems: "center", 
            gap: "0.5rem", 
            background: "#16a34a", 
            color: "white", 
            padding: "0.75rem 1.5rem", 
            borderRadius: "0.5rem", 
            fontWeight: "bold", 
            border: "none", 
            cursor: "pointer",
            fontSize: "0.875rem"
          }}
        >
          <CalendarOff style={{ width: "1rem", height: "1rem" }} />
          {loading ? "Submitting..." : "Request LOA"}
        </button>
      </form>

      <div style={{ marginTop: "2rem" }}>
        <h2 style={{ fontSize: "1.25rem", fontWeight: "bold", color: "white", marginBottom: "1rem" }}>My LOAs</h2>
        {loas.length === 0 ? (
          <p style={{ color: "#6b7280" }}>No LOA requests yet.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
            {loas.map(l => (
              <div key={l._id} style={{ background: "#141414", padding: "1rem", borderRadius: "0.5rem", border: "1px solid #1f2937", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <p style={{ color: "white", fontSize: "0.875rem", margin: 0 }}>{l.days} days — {l.reason}</p>
                  <p style={{ color: "#6b7280", fontSize: "0.75rem", margin: "0.25rem 0 0" }}>
                    {new Date(l.startsAt).toLocaleDateString()} → {new Date(l.endsAt).toLocaleDateString()}
                  </p>
                </div>
                <span style={{ 
                  fontSize: "0.75rem", 
                  padding: "0.25rem 0.5rem", 
                  borderRadius: "0.25rem",
                  background: l.status === "approved" ? "#064e3b" : l.status === "denied" ? "#7f1d1d" : "#713f12",
                  color: l.status === "approved" ? "#6ee7b7" : l.status === "denied" ? "#fca5a5" : "#fcd34d",
                  textTransform: "capitalize"
                }}>
                  {l.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}