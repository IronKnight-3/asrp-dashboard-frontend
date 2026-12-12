"use client";
import { useCallback, useEffect, useState } from "react";
import { BookOpen, Plus, Pencil, Trash2, ChevronUp, ChevronDown, X, Save, Eye, ArrowLeft, RefreshCw } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction, promptAction } from "@/lib/dialog";

// Shared handbook section used by Management, High Ranks, Staff and
// Discord Staff. Administration members create/edit/delete docs
// (ordered sections with heading + body, Google-Docs-lite); everyone
// with access to the host page can read. The API enforces both gates
// and returns canEdit.
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const BTN = "inline-flex items-center justify-center gap-2 font-bold transition-all duration-200 ease-out active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";
const fmtD = (d) => (d ? new Date(d).toLocaleString() : "—");

function RichBody({ text }) {
  const paras = String(text || "").split(/\n{2,}/).filter((p) => p.trim() !== "");
  if (!paras.length) return <p className="text-zinc-600 text-sm italic">No content in this section yet.</p>;
  return (
    <div className="space-y-3">
      {paras.map((para, pi) => (
        <p key={pi} className="text-zinc-400 text-sm leading-relaxed whitespace-pre-wrap break-words">
          {para.split(/\*\*(.+?)\*\*/g).map((seg, i) => (i % 2 === 1 ? <strong key={i} className="text-zinc-100 font-bold">{seg}</strong> : <span key={i}>{seg}</span>))}
        </p>
      ))}
    </div>
  );
}

export default function HandbookSection({ area, heading = "Handbook", description = "" }) {
  const [docs, setDocs] = useState([]);
  const [canEdit, setCanEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftSections, setDraftSections] = useState([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    apiFetch(`/api/handbooks?area=${encodeURIComponent(area)}`)
      .then(async (r) => { const d = await r.json().catch(() => null); if (!r.ok) throw new Error(d?.error || `Request failed (${r.status})`); return d; })
      .then((d) => { setDocs(Array.isArray(d.handbooks) ? d.handbooks : []); setCanEdit(!!d.canEdit); setError(null); })
      .catch((e) => setError(e.message || "Could not load handbooks."))
      .finally(() => setLoading(false));
  }, [area]);

  useEffect(() => { load(); }, [load]);

  const openDoc = async (id) => {
    try {
      const r = await apiFetch(`/api/handbooks/${encodeURIComponent(id)}`);
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.handbook) { notify(d.error || "Could not open this handbook", "error"); return; }
      setSelected(d.handbook);
      setCanEdit(!!d.canEdit);
      setEditing(false);
    } catch (e) { notify(e.message, "error"); }
  };

  const startEdit = () => {
    if (!selected) return;
    setDraftTitle(selected.title || "");
    setDraftSections((selected.sections || []).map((s) => ({ ...s })));
    setEditing(true);
  };

  const createNew = async () => {
    const title = await promptAction({ title: "New handbook", message: `Create a handbook in ${heading}? You can add sections and content right after.`, placeholder: "Handbook title…", confirmText: "Create", required: true });
    if (!title) return;
    try {
      const r = await apiFetch("/api/handbooks", { method: "POST", body: JSON.stringify({ area, title }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.handbook) { notify(d.error || "Could not create the handbook", "error"); return; }
      notify("Handbook created — add your sections.", "success");
      setSelected(d.handbook);
      setDraftTitle(d.handbook.title || "");
      setDraftSections((d.handbook.sections || []).map((s) => ({ ...s })));
      setEditing(true);
      load();
    } catch (e) { notify(e.message, "error"); }
  };

  const saveEdit = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const r = await apiFetch(`/api/handbooks/${encodeURIComponent(selected._id)}`, { method: "PATCH", body: JSON.stringify({ title: draftTitle, sections: draftSections }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.handbook) { notify(d.error || "Could not save", "error"); return; }
      setSelected(d.handbook);
      setEditing(false);
      notify("Handbook saved.", "success");
      load();
    } catch (e) { notify(e.message, "error"); }
    finally { setSaving(false); }
  };

  const deleteDoc = async () => {
    if (!selected) return;
    if (!(await confirmAction({ title: "Delete this handbook?", message: `"${selected.title}" and all its sections will be permanently removed.`, confirmText: "Delete", danger: true }))) return;
    try {
      const r = await apiFetch(`/api/handbooks/${encodeURIComponent(selected._id)}`, { method: "DELETE" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { notify(d.error || "Could not delete", "error"); return; }
      notify("Handbook deleted.", "success");
      setSelected(null);
      setEditing(false);
      load();
    } catch (e) { notify(e.message, "error"); }
  };

  const updSection = (i, field, val) => setDraftSections((prev) => prev.map((s, j) => (j === i ? { ...s, [field]: val } : s)));
  const addSection = () => setDraftSections((prev) => [...prev, { id: `s-${Date.now().toString(36)}-${prev.length}`, heading: "", body: "" }]);
  const removeSection = (i) => setDraftSections((prev) => prev.filter((_, j) => j !== i));
  const moveSection = (i, dir) => setDraftSections((prev) => {
    const j = i + dir;
    if (j < 0 || j >= prev.length) return prev;
    const next = [...prev];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3 flex-wrap mb-1">
        <h2 className="text-white font-extrabold flex items-center gap-2"><BookOpen className="w-5 h-5 text-rose-400" /> {heading}</h2>
        <div className="flex gap-2">
          <button onClick={load} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300" title="Refresh"><RefreshCw className="w-4 h-4" /></button>
          {canEdit && !editing && <button onClick={createNew} className={`${BTN} bg-rose-600 hover:bg-rose-500 text-white px-3.5 py-2 rounded-xl text-xs`}><Plus className="w-4 h-4" /> New handbook</button>}
        </div>
      </div>
      {description && <p className="text-zinc-500 text-xs mb-4">{description}</p>}
      {canEdit && !selected && <p className="text-zinc-600 text-[11px] mb-4">Administration can create and edit handbooks. Everyone with access to this page can read them.</p>}

      {selected && !editing && (
        <div>
          <button onClick={() => setSelected(null)} className="inline-flex items-center gap-1.5 text-zinc-400 hover:text-white text-xs font-bold mb-3"><ArrowLeft className="w-3.5 h-3.5" /> All handbooks</button>
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <h3 className="text-white font-extrabold text-xl break-words">{selected.title}</h3>
              <p className="text-zinc-500 text-[11px] mt-1">Last updated {fmtD(selected.updatedAt)}{selected.updatedBy ? <> by <span className="font-mono">&lt;@{selected.updatedBy}&gt;</span></> : null} · {(selected.sections || []).length} section{(selected.sections || []).length === 1 ? "" : "s"}</p>
            </div>
            {canEdit && <button onClick={startEdit} className={`${BTN} bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 px-3.5 py-2 rounded-xl text-xs`}><Pencil className="w-3.5 h-3.5" /> Edit</button>}
          </div>

          {(selected.sections || []).length === 0 ? (
            <p className="text-zinc-500 text-sm italic py-8 text-center">This handbook has no sections yet.{canEdit ? " Click Edit to add content." : ""}</p>
          ) : (
            <div className="grid lg:grid-cols-[220px_1fr] gap-5 mt-5 items-start">
              <div className="bg-black/40 border border-white/5 rounded-xl p-3 lg:sticky lg:top-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2 px-1">Contents</p>
                <div className="space-y-0.5">
                  {(selected.sections || []).map((s) => (
                    <a key={s.id} href={`#hb-${s.id}`} className="block text-xs font-bold text-zinc-300 hover:text-rose-300 hover:bg-white/5 rounded-lg px-2.5 py-1.5 transition-colors truncate">{s.heading}</a>
                  ))}
                </div>
              </div>
              <div className="space-y-8 min-w-0">
                {(selected.sections || []).map((s, i) => (
                  <section key={s.id} id={`hb-${s.id}`} className="scroll-mt-24">
                    <h4 className="text-white font-extrabold text-base mb-2 flex items-baseline gap-2"><span className="text-rose-400/80 text-xs font-black">{i + 1}.</span> {s.heading}</h4>
                    <RichBody text={s.body} />
                  </section>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {selected && editing && (
        <div className="mt-2">
          <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
            <p className="text-zinc-400 text-xs font-bold inline-flex items-center gap-1.5"><Pencil className="w-3.5 h-3.5 text-rose-400" /> Editing — <span className="text-zinc-600 font-normal">use **bold** in the text for emphasis</span></p>
            <div className="flex gap-2 flex-wrap">
              <button onClick={() => setEditing(false)} className={`${BTN} bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 px-3.5 py-2 rounded-xl text-xs`}><Eye className="w-3.5 h-3.5" /> Preview</button>
              <button onClick={saveEdit} disabled={saving} className={`${BTN} bg-rose-600 hover:bg-rose-500 text-white px-3.5 py-2 rounded-xl text-xs`}><Save className="w-3.5 h-3.5" /> {saving ? "Saving…" : "Save handbook"}</button>
              <button onClick={deleteDoc} className={`${BTN} bg-rose-600/10 hover:bg-rose-600 border border-rose-600/30 text-rose-300 hover:text-white px-3.5 py-2 rounded-xl text-xs`}><Trash2 className="w-3.5 h-3.5" /> Delete</button>
            </div>
          </div>
          <label className="text-zinc-400 text-xs font-bold block mb-2">Handbook title</label>
          <input value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} placeholder="Handbook title…" className={`${INPUT} mb-5`} />
          <div className="space-y-4">
            {draftSections.map((s, i) => (
              <div key={s.id + "-" + i} className="border border-white/10 rounded-2xl p-4 bg-black/30">
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-rose-400/80 text-xs font-black shrink-0">{i + 1}.</span>
                  <input value={s.heading} onChange={(e) => updSection(i, "heading", e.target.value)} placeholder="Section heading…" className={`${INPUT} flex-1`} />
                  <button onClick={() => moveSection(i, -1)} disabled={i === 0} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 disabled:opacity-30 shrink-0" title="Move up"><ChevronUp className="w-4 h-4" /></button>
                  <button onClick={() => moveSection(i, 1)} disabled={i === draftSections.length - 1} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 disabled:opacity-30 shrink-0" title="Move down"><ChevronDown className="w-4 h-4" /></button>
                  <button onClick={() => removeSection(i)} className="p-2 rounded-lg bg-white/5 hover:bg-rose-600/20 text-rose-300 shrink-0" title="Remove section"><X className="w-4 h-4" /></button>
                </div>
                <textarea value={s.body} onChange={(e) => updSection(i, "body", e.target.value)} rows={7} placeholder="Write this section… blank line starts a new paragraph." className={`${INPUT} resize-y leading-relaxed`} />
              </div>
            ))}
          </div>
          <button onClick={addSection} className={`${BTN} mt-4 w-full border border-dashed border-zinc-700 hover:border-rose-500/60 text-zinc-300 hover:text-white py-3 rounded-xl text-xs`}><Plus className="w-4 h-4" /> Add section</button>
        </div>
      )}

      {!selected && (
        loading ? (
          <p className="text-zinc-500 text-sm italic py-8 text-center">Loading handbooks…</p>
        ) : error ? (
          <p className="text-rose-400 text-sm py-8 text-center">Couldn’t load handbooks: {error}</p>
        ) : docs.length === 0 ? (
          <p className="text-zinc-500 text-sm italic py-8 text-center">No handbooks yet.{canEdit ? " Create the first one above." : ""}</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3 mt-2">
            {docs.map((d) => (
              <button key={d._id} onClick={() => openDoc(d._id)} className="text-left bg-black/40 border border-white/5 hover:border-rose-500/40 rounded-2xl p-4 transition-colors cursor-pointer">
                <p className="text-white font-extrabold text-sm flex items-center gap-2"><BookOpen className="w-4 h-4 text-rose-400 shrink-0" /> <span className="truncate">{d.title}</span></p>
                <p className="text-zinc-500 text-[11px] mt-1.5">{d.sectionCount} section{d.sectionCount === 1 ? "" : "s"} · updated {fmtD(d.updatedAt)}</p>
              </button>
            ))}
          </div>
        )
      )}
    </div>
  );
}
