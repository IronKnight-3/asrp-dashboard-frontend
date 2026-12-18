"use client";
import { useEffect, useState } from "react";
import { Search, FolderSearch, ShieldAlert, FileWarning, Ticket, Scale, CalendarOff, Clock, Gavel, UserX, Eye, Gamepad2, History, Users, ShieldCheck, Info, Flag, Trash, Box, LayoutTemplate } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction, promptAction } from "@/lib/dialog";

// ---------------------------------------------------------------------------
// Investigation roles: highrank + ownership + management can view/edit.
// Ownership can archive/unarchive.
const INV_ROLES = ["management", "ownership", "administration", "moderation"];
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const CARD = "bg-[#09090b] border border-zinc-800 rounded-xl p-4";

const fmtDate = (d) => (d ? new Date(d).toLocaleString() : "-");
const fmtDay = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "-");
const fmtMins = (ms) => (ms ? `${Math.round(ms / 60000)}m` : "-");
const fmtProgressBar = (progress) => {
  const labels = {
    investigating: "🔍 Investigating",
    "choosing-result": "📋 Choosing result",
    "on-break": "⏸️ On break",
    resolved: "✅ Resolved"
  };
  const colors = {
    investigating: "rose-500",
    "choosing-result": "amber-500",
    "on-break": "amber-400",
    resolved: "green-500"
  };
  const label = labels[progress] || progress;
  const color = colors[progress] || "zinc-500";
  return (
    <span className={`inline-flex items-center gap-2 text-xs font-medium bg-${color}-500/10 text-${color}-300 rounded px-2 py-0.5`}>
      {label}
    </span>
  );
};

// ---------------------------------------------------------------------------
// Helper: Row component (reused from dossier)
function Row({ title, sub, right }) {
  return (
    <div className="flex items-start justify-between gap-3 py-2 border-b border-zinc-800/60 last:border-0">
      <div className="min-w-0">
        <p className="text-zinc-200 text-sm font-semibold truncate">{title}</p>
        {sub && <p className="text-zinc-500 text-xs truncate">{sub}</p>}
      </div>
      {right && <span className="shrink-0 text-xs text-zinc-400">{right}</span>}
    </div>
  );
}
function Section({ icon: Icon, title, count, children, empty }) {
  return (
    <div className={CARD}>
      <h3 className="text-white font-bold text-sm flex items-center gap-2 mb-2">
        <Icon className="w-4 h-4 text-rose-400" /> {title}
        {typeof count === "number" && <span className="text-xs bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded-full font-bold">{count}</span>}
      </h3>
      {(!children || count === 0) ? <p className="text-zinc-500 text-sm italic">{empty || "None on record."}</p> : children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Modal: Choose investigation results
function InvestigationResultModal({ open, setOnClose, onSelect }) {
  const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
  const BTN = "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all active:scale-[0.95] disabled:opacity-50";
  const BTN_GHOST = `${BTN} bg-white/5 hover:bg-white/10 text-zinc-200 border border-white/10`;

  const results = [
    { value: 'none', label: 'Do nothing (keep investigation open)' },
    { value: 'warning', label: 'Issue a warning' },
    { value: 'kick', label: 'Kick from server' },
    { value: 'ban', label: 'Ban from server' },
    { value: 'unban', label: 'Unban (if already banned)' },
  ];

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-zxl z-50 flex items-center justify-center p-4">
      <div className="bg-[#09090b] border border-zinc-800 rounded-xl w-full max-w-lg p-6">
        <h3 className="text-white font-bold text-lg mb-4">Choose Investigation Results</h3>
        <p className="text-zinc-400 text-sm mb-6">Select the outcome for this investigation:</p>
        <form onSubmit={(e) => {
          e.preventDefault();
          const select = e.target.elements.result as HTMLSelectElement;
          onSelect(select.value);
          setOnClose(false);
        }}>
          <div className="space-y-4">
            {results.map((r) => (
              <div key={r.value} className="flex items-center gap-3">
                <input
                  type="radio"
                  name="result"
                  value={r.value}
                  id={`result-${r.value}`}
                  className="w-4 h-4 rounded bg-zinc-800 border border-zinc-500 focus:ring-2 focus:ring-rose-500"
                  required
                />
                <label htmlFor={`result-${r.value}`} className="text-white cursor-pointer select-none flex-1">
                  {r.label}
                </label>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="submit" className="bg-rose-600 hover:bg-rose-500 text-white px-4 rounded-xl text-sm transition-all">
              Apply Result
            </button>
            <button type="button" onClick={() => setOnClose(false)} className="bg-zinc-800 hover:bg-zinc-600 text-white px-4 rounded-xl text-sm transition-all">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
export default function InvestigationsPage() {
  const [role, setRole] = useState(null);
  const [roleChecked, setRoleChecked] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState(null);
  const [investigation, setInvestigation] = useState(null);
  const [investigationId, setInvestigationId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedResult, setSelectedResult] = useState(null);

  useEffect(() => {
    fetch("/api/auth/me").then(r => r.json()).then(d => setRole(d.role || null)).catch(() => {}).finally(() => setRoleChecked(true));
  }, []);

  // Search for users to investigate
  const search = async () => {
    if (!q.trim()) return;
    setLoading(true); setInvestigation(null);
    try {
      const r = await apiFetch(`/api/investigations/search?q=${encodeURIComponent(q.trim())}`);
      const d = await r.json();
      setResults(Array.isArray(d.results) ? d.results : []);
      if (d.results?.length === 1) loadInvestigation(d.results[0].id);
    } catch (e) { notify(e.message, "error"); setResults([]); }
    finally { setLoading(false); }
  };

  // Load a specific investigation
  const loadInvestigation = async (id) => {
    setInvestigationId(id);
    setLoading(true);
    try {
      const r = await apiFetch(`/api/investigations/${id}`);
      const d = await r.json();
      if (d.error) throw new Error(d.error);
      setInvestigation(d);
    } catch (e) { notify(e.message, "error"); }
    finally { setLoading(false); }
  };

  // Create a new investigation
  const createInvestigation = async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target as HTMLFormElement);
    setLoading(true);
    try {
      const r = await apiFetch('/api/investigations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: formData.get('userId'),
          title: formData.get('title') || '',
          type: formData.get('type') || 'general',
          reason: formData.get('reason') || '',
          startedBy: formData.get('startedBy') || 'staff'
