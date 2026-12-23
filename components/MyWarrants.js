"use client";
import { useEffect, useState } from "react";
import { FileText, Clock, Check, X, AlertTriangle, Calendar } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";

const STATUS_STYLES = {
  requested: "bg-amber-500/15 text-amber-300 border-amber-500/30",
  active: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  denied: "bg-red-500/15 text-red-300 border-red-500/30",
  expired: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
  served: "bg-sky-500/15 text-sky-300 border-sky-500/30",
};

const STATUS_LABELS = {
  requested: "Pending signature",
  active: "Active",
  denied: "Denied",
  expired: "Expired",
  served: "Served",
};

export default function MyWarrants({ division }) {
  const [warrants, setWarrants] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
      const res = await apiFetch(`/api/cad/warrants?division=${division}`);
      const res = await apiFetch(`/api/cad/warrants?division=`);
      if (res.status === 404) { setWarrants([]); return; }
      const d = await res.json().catch(() => ({}));
      setWarrants(Array.isArray(d.warrants) ? d.warrants : (Array.isArray(d) ? d : []));
    } catch {
      setWarrants([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [division, load]);
  useAutoRefresh(["court"], load, 30000);

  return (
    <div className="space-y-3">
      <h3 className="text-white text-sm font-extrabold flex items-center gap-2">
        <FileText size={16} className="text-rose-400" /> My warrant requests ({warrants.length})
      </h3>
      {loading ? (
        <p className="text-zinc-500 text-sm italic">Loading your warrants...</p>
      ) : warrants.length === 0 ? (
        <p className="text-zinc-500 text-sm italic">You haven't requested any warrants yet. Request them from the Record check panel on the MDT.</p>
      ) : (
        <div className="space-y-2">
          {warrants.map((w) => (
            <div key={w._id} className="bg-black/40 border border-white/10 rounded-xl px-3.5 py-3 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`text-[10px] font-bold uppercase rounded-full border px-1.5 py-0.5 ${STATUS_STYLES[w.status] || STATUS_STYLES.requested}`}>
                  {STATUS_LABELS[w.status] || w.status}
                </span>
                <span className="text-white text-sm font-bold">{w.subjectName}</span>
                {w.warrantType && <span className="text-[10px] text-zinc-500">({w.warrantType})</span>}
              </div>
              <p className="text-zinc-500 text-[11px]">
                {w.reason || "No reason given"}
                {w.issuedByName ? ` · by ${w.issuedByName}` : ""}
                {w.createdAt ? ` · ${new Date(w.createdAt).toLocaleString()}` : ""}
              </p>
              {w.status === "denied" && w.denyReason && (
                <p className="text-red-300 text-[11px] font-bold">Denial reason: {w.denyReason}</p>
              )}
              {w.status === "active" && w.signedByName && (
                <p className="text-emerald-300 text-[11px]">Signed by {w.signedByName} {w.signedAt ? `on ${new Date(w.signedAt).toLocaleString()}` : ""}</p>
              )}
              {w.hearingAt && (
                <p className="text-violet-300 text-[11px] flex items-center gap-1">
                  <Calendar size={11} /> Hearing: {new Date(w.hearingAt).toLocaleString()}
                </p>
              )}
              {w.charge && (
                <p className="text-zinc-400 text-[11px]">Charge: {w.charge} {w.sentenceMinutes ? `· ${w.sentenceMinutes}m jail` : ""}</p>
              )}
              {w.expiresAt && (
                <p className="text-zinc-500 text-[10px] flex items-center gap-1">
                  <Clock size={10} /> Expires: {new Date(w.expiresAt).toLocaleDateString()}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
EOF
echo "Created"