"use client";
import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, Plus, Pencil, Trash2, Check, Save } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction } from "@/lib/dialog";
import { promptAction } from "@/lib/dialog";

// Administration → Web Control → Developer ranks. Named permission sets:
// create a rank ("Moderator viewer", "Bot maintainer", ...), tick exactly
// what it may open or change, then assign it to developers below.
const CARD = "border border-white/10 bg-white/[0.02] rounded-xl p-4";
const GROUP_ORDER = ["Sections", "Actions", "Bot", "Special"];

export default function DeveloperRanksSection({ onChanged }) {
  const [data, setData] = useState(null);
  const [editing, setEditing] = useState(null); // { id?, name, color, permissions:Set }
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const load = useCallback(async () => {
    try {
      const r = await apiFetch("/api/webcontrol/developer-ranks");
      const d = await r.json().catch(() => ({}));
      if (d.error) throw new Error(d.error);
      setData(d);
      setErr(null);
    } catch (e) { setErr(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const startNew = () => setEditing({ name: "", color: "", permissions: new Set() });
  const startEdit = (r) => setEditing({ id: r.id, name: r.name, color: r.color || "", permissions: new Set(r.permissions) });
  const togglePerm = (key) => setEditing((e) => {
    const s = new Set(e.permissions);
    if (s.has(key)) s.delete(key); else s.add(key);
    return { ...e, permissions: s };
  });
  const applyPreset = (preset) => setEditing((e) => ({ ...e, permissions: new Set(data?.presets?.[preset] || []) }));

  const save = async () => {
    if (!editing) return;
    if (editing.name.trim().length < 2) return notify("Give the rank a name (at least 2 characters).", "error");
    if (!password) return notify("Enter the owner password to save.", "error");
    setBusy(true);
    try {
      const body = { name: editing.name, color: editing.color, permissions: [...editing.permissions], password };
      const r = editing.id
        ? await apiFetch(`/api/webcontrol/developer-ranks/${editing.id}`, { method: "PATCH", body })
        : await apiFetch("/api/webcontrol/developer-ranks", { method: "POST", body });
      const d = await r.json().catch(() => ({}));
      if (d.error) throw new Error(d.error);
      notify(editing.id ? "Rank updated." : "Rank created.", "success");
      setEditing(null); setPassword(""); load(); onChanged?.();
    } catch (e) { notify(e.message, "error"); }
    finally { setBusy(false); }
  };

  const remove = async (r) => {
    if (!password) return notify("Enter the owner password first.", "error");
    if (!(await confirmAction({ title: `Delete the "${r.name}" rank?`, message: "Developers using it must be moved to another rank first. This cannot be undone.", confirmText: "Delete rank", danger: true }))) return;
    setBusy(true);
    try {
      const res = await apiFetch(`/api/webcontrol/developer-ranks/${r.id}`, { method: "DELETE", body: { password } });
      const d = await res.json().catch(() => ({}));
      if (d.error) throw new Error(d.error);
      notify("Rank deleted.", "success"); load(); onChanged?.();
    } catch (e) { notify(e.message, "error"); }
    finally { setBusy(false); }
  };

  const perms = data?.permissions || [];
  const groups = GROUP_ORDER.map((g) => [g, perms.filter((p) => p.group === g)]).filter(([, list]) => list.length);

  return (
    <div className={CARD}>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-white font-bold text-sm flex items-center gap-2"><ShieldCheck className="w-4 h-4 text-rose-400" /> Developer ranks</h3>
          <p className="text-zinc-500 text-xs mt-1">Create named ranks with exactly the permissions you want - which dashboard sections they can open, which actions they can take, and which parts of the Discord bot they can use (the Bot group). Assign them to developers below.</p>
        </div>
        <button onClick={startNew} className="text-xs font-bold px-3 py-2 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30 cursor-pointer inline-flex items-center gap-1.5"><Plus className="w-3.5 h-3.5" /> New rank</button>
      </div>

      {err && <p className="text-rose-300 text-sm mt-3">{err}</p>}
      {!data ? <p className="text-zinc-500 text-sm mt-3 italic">Loading ranks…</p> : (
        <div className="mt-3 space-y-1.5">
          {(data.ranks || []).length === 0 && !editing && <p className="text-zinc-500 text-sm italic">No ranks yet - developers without a rank keep full access. Create one to limit access.</p>}
          {(data.ranks || []).map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.015] px-3.5 py-2.5">
              <span className="text-sm text-zinc-100 font-bold" style={r.color ? { color: r.color } : undefined}>{r.name}</span>
              <span className="text-zinc-500 text-xs">{r.permissions.includes("*") ? "Everything" : r.permissions.length ? `${r.permissions.length} permission(s)` : "No permissions"}</span>
              <div className="ml-auto flex gap-1.5">
                <button onClick={() => startEdit(r)} className="text-xs font-bold text-zinc-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg px-2.5 py-1.5 cursor-pointer inline-flex items-center gap-1"><Pencil className="w-3 h-3" /> Edit</button>
                <button onClick={() => remove(r)} disabled={busy} className="text-xs font-bold text-rose-300 hover:text-white bg-rose-500/10 hover:bg-rose-600/30 border border-rose-500/30 rounded-lg px-2.5 py-1.5 cursor-pointer disabled:opacity-50 inline-flex items-center gap-1"><Trash2 className="w-3 h-3" /> Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/[0.04] p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <input value={editing.name} onChange={(ev) => setEditing({ ...editing, name: ev.target.value })} placeholder="Rank name (e.g. Bot maintainer)" className="flex-1 min-w-56 rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500/60" />
            <input value={editing.color} onChange={(ev) => setEditing({ ...editing, color: ev.target.value })} placeholder="#f43f5e (optional)" className="w-40 rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500/60" />
          </div>
          {data?.presets && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-zinc-500 font-bold">Preset:</span>
              <button onClick={() => applyPreset("view")} className="px-2 py-1 rounded-md bg-white/5 border border-white/10 text-zinc-300 hover:bg-white/10 cursor-pointer">View-only</button>
              <button onClick={() => applyPreset("manage")} className="px-2 py-1 rounded-md bg-white/5 border border-white/10 text-zinc-300 hover:bg-white/10 cursor-pointer">Manager</button>
              <button onClick={() => setEditing({ ...editing, permissions: new Set(["*"]) })} className="px-2 py-1 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-300 hover:bg-rose-500/25 cursor-pointer">Everything</button>
              <button onClick={() => setEditing({ ...editing, permissions: new Set() })} className="px-2 py-1 rounded-md bg-white/5 border border-white/10 text-zinc-400 hover:bg-white/10 cursor-pointer">Clear</button>
            </div>
          )}
          {groups.map(([g, list]) => (
            <div key={g}>
              <p className="text-[10px] font-extrabold tracking-widest uppercase text-zinc-500 mb-1.5">{g}</p>
              <div className="grid sm:grid-cols-2 gap-1.5">
                {list.map((p) => {
                  const on = editing.permissions.has(p.key);
                  return (
                    <button key={p.key} onClick={() => togglePerm(p.key)} title={p.desc} className={`flex items-start gap-2.5 text-left rounded-lg border px-3 py-2 cursor-pointer transition-all ${on ? "border-rose-500/40 bg-rose-500/10" : "border-white/10 bg-black/20 hover:bg-white/5"}`}>
                      <span className={`mt-0.5 w-4 h-4 rounded shrink-0 border flex items-center justify-center ${on ? "bg-rose-500 border-rose-500 text-white" : "border-white/20"}`}>{on && <Check className="w-3 h-3" />}</span>
                      <span className="min-w-0">
                        <span className="block text-sm text-zinc-100 font-semibold">{p.label}</span>
                        <span className="block text-[11px] text-zinc-500 truncate">{p.desc}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <input type="password" value={password} onChange={(ev) => setPassword(ev.target.value)} placeholder="Owner password" className="w-56 rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500/60" />
            <button onClick={save} disabled={busy} className="text-xs font-bold px-3 py-2 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 hover:bg-rose-500/30 disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5"><Save className="w-3.5 h-3.5" /> {editing.id ? "Save changes" : "Create rank"}</button>
            <button onClick={() => { setEditing(null); setPassword(""); }} className="text-xs font-bold px-3 py-2 rounded-lg bg-white/5 text-zinc-300 border border-white/10 hover:bg-white/10 cursor-pointer">Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
