"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, Plus, Pencil, Trash2, ChevronUp, ChevronDown, X, Save, Eye, RefreshCw, Smile } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction, promptAction } from "@/lib/dialog";

// Shared handbook section used by Management, High Ranks, Staff and
// Discord Staff. Administration members create/edit/delete docs
// (ordered sections with heading + body, Discord-style markdown and
// server emojis); everyone with access to the host page can read.
// Reading view: handbook tabs on top, section sub-tabs below.
// The API enforces both gates and returns canEdit.
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const BTN = "inline-flex items-center justify-center gap-2 font-bold transition-all duration-200 ease-out active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer";
const fmtD = (d) => (d ? new Date(d).toLocaleString() : "—");

// ── Discord-style markdown (subset) + server emojis ──
function emojiImg(animated, name, id, key) {
  return <img key={key} src={`https://cdn.discordapp.com/emojis/${id}.${animated ? "gif" : "png"}?size=64`} alt={`:${name}:`} title={`:${name}:`} className="inline-block w-5 h-5 align-[-0.3em] mx-0.5" loading="lazy" />;
}
function withEmojis(text, kp) {
  const parts = String(text).split(/(<a?:[A-Za-z0-9_~]+:\d+>)/g);
  return parts.map((seg, i) => {
    const m = seg.match(/^<(a?):([A-Za-z0-9_~]+):(\d+)>$/);
    return m ? emojiImg(!!m[1], m[2], m[3], kp + "-" + i) : <span key={kp + "-" + i}>{seg}</span>;
  });
}
const INLINE_RE = /(<a?:[A-Za-z0-9_~]+:\d+>)|(\*\*\*.+?\*\*\*)|(\*\*.+?\*\*)|(\*[^*\n]+?\*)|(_[^_\n]+?_)|(~~.+?~~)|(\|\|.+?\|\|)|(`[^`\n]+?`)|(\[([^\]]+?)\]\((https?:\/\/[^\s)]+)\))/g;
function renderInline(text, kp = "t") {
  const out = [];
  let last = 0; let m; let k = 0;
  INLINE_RE.lastIndex = 0;
  const pushPlain = (s) => { if (s) out.push(...withEmojis(s, kp + "-p" + (k++))); };
  while ((m = INLINE_RE.exec(String(text))) !== null) {
    if (m.index > last) pushPlain(String(text).slice(last, m.index));
    const key = kp + "-i" + (k++);
    if (m[1]) { const em = m[1].match(/^<(a?):([A-Za-z0-9_~]+):(\d+)>$/); out.push(emojiImg(!!em[1], em[2], em[3], key)); }
    else if (m[2]) out.push(<strong key={key} className="text-zinc-100 font-bold">{withEmojis(m[2].slice(3, -3), key)}</strong>);
    else if (m[3]) out.push(<strong key={key} className="text-zinc-100 font-bold">{withEmojis(m[3].slice(2, -2), key)}</strong>);
    else if (m[4]) out.push(<em key={key} className="italic">{withEmojis(m[4].slice(1, -1), key)}</em>);
    else if (m[5]) out.push(<em key={key} className="italic">{withEmojis(m[5].slice(1, -1), key)}</em>);
    else if (m[6]) out.push(<span key={key} className="line-through opacity-70">{withEmojis(m[6].slice(2, -2), key)}</span>);
    else if (m[7]) out.push(<span key={key} title="Spoiler — hover to reveal" className="bg-zinc-700/80 text-transparent hover:text-zinc-100 rounded px-1 transition-colors cursor-help select-none">{withEmojis(m[7].slice(2, -2), key)}</span>);
    else if (m[8]) out.push(<code key={key} className="bg-white/[0.07] border border-white/10 rounded px-1.5 py-0.5 text-[0.85em] font-mono text-rose-200">{m[8].slice(1, -1)}</code>);
    else if (m[9]) out.push(<a key={key} href={m[11]} target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:underline font-bold">{withEmojis(m[10], key)}</a>);
    last = m.index + m[0].length;
  }
  if (last < String(text).length) pushPlain(String(text).slice(last));
  return out;
}
function RichBody({ text }) {
  const lines = String(text || "").split("\n");
  const blocks = [];
  let i = 0; let bk = 0;
  const isBlank = (l) => l.trim() === "";
  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) { i++; continue; }
    const fence = line.match(/^\s*```/);
    if (fence) {
      const buf = []; i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) { buf.push(lines[i]); i++; }
      i++;
      blocks.push(<pre key={bk++} className="bg-black/50 border border-white/10 rounded-xl p-3.5 text-[13px] font-mono text-zinc-200 overflow-x-auto whitespace-pre">{buf.join("\n")}</pre>);
      continue;
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      const lvl = h[1].length;
      const cls = lvl <= 1 ? "text-lg text-white font-extrabold mt-2" : lvl === 2 ? "text-base text-white font-extrabold mt-2" : "text-sm text-zinc-100 font-extrabold mt-1";
      blocks.push(<p key={bk++} className={cls}>{renderInline(h[2], "h" + bk)}</p>);
      i++; continue;
    }
    if (/^\s*>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^\s*>\s?/, "")); i++; }
      blocks.push(<blockquote key={bk++} className="border-l-2 border-rose-500/60 bg-white/[0.03] rounded-r-xl px-3.5 py-2.5 text-zinc-300 text-sm leading-relaxed whitespace-pre-wrap break-words">{renderInline(buf.join("\n"), "q" + bk)}</blockquote>);
      continue;
    }
    if (/^\s*([-*]|(\d+[.)]))\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*([-*]|(\d+[.)]))\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*([-*]|(\d+[.)]))\s+/, "")); i++; }
      blocks.push(
        <ul key={bk++} className="space-y-1.5">
          {items.map((it, ii) => <li key={ii} className="flex gap-2 text-zinc-300 text-sm leading-relaxed"><span className="text-rose-400 font-black shrink-0">•</span><span className="break-words">{renderInline(it, "li" + bk + "-" + ii)}</span></li>)}
        </ul>
      );
      continue;
    }
    const buf = [];
    while (i < lines.length && !isBlank(lines[i]) && !/^\s*```/.test(lines[i]) && !/^#{1,4}\s+/.test(lines[i]) && !/^\s*>\s?/.test(lines[i]) && !/^\s*([-*]|(\d+[.)]))\s+/.test(lines[i])) { buf.push(lines[i]); i++; }
    blocks.push(<p key={bk++} className="text-zinc-400 text-sm leading-relaxed whitespace-pre-wrap break-words">{renderInline(buf.join("\n"), "p" + bk)}</p>);
  }
  if (!blocks.length) return <p className="text-zinc-600 text-sm italic">No content in this section yet.</p>;
  return <div className="space-y-3">{blocks}</div>;
}

export default function HandbookSection({ area, heading = "Handbook", description = "" }) {
  const [docs, setDocs] = useState([]);
  const [canEdit, setCanEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [activeSection, setActiveSection] = useState(0);
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftSections, setDraftSections] = useState([]);
  const [saving, setSaving] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [emojis, setEmojis] = useState(null);
  const [emojiSearch, setEmojiSearch] = useState("");
  const focusRef = useRef(null);

  const load = useCallback(() => {
    setLoading(true);
    apiFetch(`/api/handbooks?area=${encodeURIComponent(area)}`)
      .then(async (r) => { const d = await r.json().catch(() => null); if (!r.ok) throw new Error(d?.error || `Request failed (${r.status})`); return d; })
      .then((d) => { setDocs(Array.isArray(d.handbooks) ? d.handbooks : []); setCanEdit(!!d.canEdit); setError(null); })
      .catch((e) => setError(e.message || "Could not load handbooks."))
      .finally(() => setLoading(false));
  }, [area]);

  useEffect(() => { load(); }, [load]);

  const openDoc = useCallback(async (id) => {
    try {
      const r = await apiFetch(`/api/handbooks/${encodeURIComponent(id)}`);
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.handbook) { notify(d.error || "Could not open this handbook", "error"); return; }
      setSelected(d.handbook);
      setCanEdit(!!d.canEdit);
      setActiveSection(0);
      setEditing(false);
    } catch (e) { notify(e.message, "error"); }
  }, []);

  // Auto-open the first handbook so the doc tabs have a selection.
  useEffect(() => {
    if (!selected && !loading && !error && docs.length > 0) openDoc(docs[0]._id);
  }, [docs, selected, loading, error, openDoc]);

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

  const togglePicker = async () => {
    const next = !pickerOpen;
    setPickerOpen(next);
    if (next && emojis === null) {
      try {
        const r = await apiFetch("/api/emojis");
        const d = await r.json().catch(() => ({}));
        if (!r.ok) { notify(d.error || "Could not load server emojis", "error"); setPickerOpen(false); return; }
        setEmojis(Array.isArray(d.emojis) ? d.emojis : []);
      } catch (e) { notify(e.message, "error"); setPickerOpen(false); }
    }
  };

  const insertEmoji = (em) => {
    const code = em.animated ? `<a:${em.name}:${em.id}>` : `<:${em.name}:${em.id}>`;
    const t = focusRef.current;
    if (!t || !t.el) { notify("Click into a heading or text box first, then pick an emoji.", "error"); return; }
    const el = t.el;
    const start = typeof el.selectionStart === "number" ? el.selectionStart : el.value.length;
    const end = typeof el.selectionEnd === "number" ? el.selectionEnd : el.value.length;
    const val = el.value.slice(0, start) + code + el.value.slice(end);
    if (t.field === "heading") updSection(t.i, "heading", val); else updSection(t.i, "body", val);
    requestAnimationFrame(() => { el.focus(); try { el.setSelectionRange(start + code.length, start + code.length); } catch {} });
  };
  const visibleEmojis = (emojis || []).filter((e) => !emojiSearch.trim() || e.name.toLowerCase().includes(emojiSearch.trim().toLowerCase()));

  const sections = selected?.sections || [];
  const activeIdx = Math.min(activeSection, Math.max(0, sections.length - 1));
  const activeSec = sections[activeIdx];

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
      {canEdit && !selected && !editing && <p className="text-zinc-600 text-[11px] mb-4">Administration can create and edit handbooks. Everyone with access to this page can read them.</p>}

      {!editing && docs.length > 0 && (
        <div className="flex gap-1.5 flex-wrap mb-4 border-b border-white/5 pb-3">
          {docs.map((d) => (
            <button key={d._id} onClick={() => openDoc(d._id)} className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer inline-flex items-center gap-1.5 max-w-full ${selected && selected._id === d._id ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10"}`}><BookOpen className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{renderInline(d.title, "tab-" + d._id)}</span></button>
          ))}
        </div>
      )}

      {selected && !editing && (
        <div>
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <h3 className="text-white font-extrabold text-xl break-words">{renderInline(selected.title, "doc-title")}</h3>
              <p className="text-zinc-500 text-[11px] mt-1">Last updated {fmtD(selected.updatedAt)}{selected.updatedBy ? <> by <span className="font-mono">&lt;@{selected.updatedBy}&gt;</span></> : null} · {sections.length} section{sections.length === 1 ? "" : "s"}</p>
            </div>
            {canEdit && <button onClick={startEdit} className={`${BTN} bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 px-3.5 py-2 rounded-xl text-xs`}><Pencil className="w-3.5 h-3.5" /> Edit</button>}
          </div>

          {sections.length === 0 ? (
            <p className="text-zinc-500 text-sm italic py-8 text-center">This handbook has no sections yet.{canEdit ? " Click Edit to add content." : ""}</p>
          ) : (
            <>
              <div className="flex gap-1.5 flex-wrap mt-4 mb-5">
                {sections.map((s, i) => (
                  <button key={s.id} onClick={() => setActiveSection(i)} className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer inline-flex items-center gap-1.5 max-w-full ${i === activeIdx ? "bg-rose-600 text-white border-rose-500" : "bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10"}`}><span className={i === activeIdx ? "text-rose-200 font-black" : "text-rose-400/70 font-black"}>{i + 1}.</span> <span className="truncate">{renderInline(s.heading, "sec-" + s.id)}</span></button>
                ))}
              </div>
              {activeSec && (
                <div key={activeSec.id}>
                  <h4 className="text-white font-extrabold text-lg mb-3 flex items-baseline gap-2"><span className="text-rose-400/80 text-sm font-black">{activeIdx + 1}.</span> <span>{renderInline(activeSec.heading, "sec-h")}</span></h4>
                  <RichBody text={activeSec.body} />
                  <div className="flex items-center gap-2 mt-6">
                    <button disabled={activeIdx === 0} onClick={() => setActiveSection(activeIdx - 1)} className={`${BTN} bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 px-3 py-2 rounded-xl text-xs disabled:opacity-30`}>← Previous</button>
                    <button disabled={activeIdx >= sections.length - 1} onClick={() => setActiveSection(activeIdx + 1)} className={`${BTN} bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-300 px-3 py-2 rounded-xl text-xs disabled:opacity-30`}>Next →</button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {selected && editing && (
        <div className="mt-2">
          <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
            <p className="text-zinc-400 text-xs font-bold inline-flex items-center gap-1.5 flex-wrap"><Pencil className="w-3.5 h-3.5 text-rose-400" /> Editing — Discord-style markdown: <span className="text-zinc-500 font-normal">**bold** *italic* ~~strike~~ `code` &gt; quote - list ||spoiler|| [link](url)</span></p>
            <div className="flex gap-2 flex-wrap">
              <button onClick={togglePicker} className={`${BTN} ${pickerOpen ? "bg-rose-600 text-white" : "bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200"} px-3.5 py-2 rounded-xl text-xs`}><Smile className="w-3.5 h-3.5" /> Server emojis</button>
              <button onClick={() => setEditing(false)} className={`${BTN} bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 px-3.5 py-2 rounded-xl text-xs`}><Eye className="w-3.5 h-3.5" /> Preview</button>
              <button onClick={saveEdit} disabled={saving} className={`${BTN} bg-rose-600 hover:bg-rose-500 text-white px-3.5 py-2 rounded-xl text-xs`}><Save className="w-3.5 h-3.5" /> {saving ? "Saving…" : "Save handbook"}</button>
              <button onClick={deleteDoc} className={`${BTN} bg-rose-600/10 hover:bg-rose-600 border border-rose-600/30 text-rose-300 hover:text-white px-3.5 py-2 rounded-xl text-xs`}><Trash2 className="w-3.5 h-3.5" /> Delete</button>
            </div>
          </div>

          {pickerOpen && (
            <div className="border border-white/10 rounded-2xl p-3 mb-4 bg-black/40">
              <div className="flex items-center gap-2 mb-2.5 flex-wrap">
                <p className="text-xs font-bold text-zinc-300">Server emojis — click into a heading/text box first, then click an emoji to insert it there.</p>
                <input value={emojiSearch} onChange={(e) => setEmojiSearch(e.target.value)} placeholder="Search emojis…" className={`${INPUT} !w-52 ml-auto`} />
              </div>
              {emojis === null ? (
                <p className="text-zinc-500 text-sm italic py-4 text-center">Loading server emojis…</p>
              ) : visibleEmojis.length === 0 ? (
                <p className="text-zinc-500 text-sm italic py-4 text-center">{emojis.length ? "No emojis match your search." : "This server has no custom emojis."}</p>
              ) : (
                <div className="grid grid-cols-8 sm:grid-cols-12 gap-1 max-h-52 overflow-y-auto pr-1">
                  {visibleEmojis.map((em) => (
                    <button key={em.id} onClick={() => insertEmoji(em)} title={`:${em.name}:`} className="p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer flex items-center justify-center">
                      <img src={em.url} alt={`:${em.name}:`} className="w-8 h-8" loading="lazy" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <label className="text-zinc-400 text-xs font-bold block mb-2">Handbook title</label>
          <input value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} placeholder="Handbook title…" className={`${INPUT} mb-5`} />
          <div className="space-y-4">
            {draftSections.map((s, i) => (
              <div key={s.id + "-" + i} className="border border-white/10 rounded-2xl p-4 bg-black/30">
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-rose-400/80 text-xs font-black shrink-0">{i + 1}.</span>
                  <input value={s.heading} onChange={(e) => updSection(i, "heading", e.target.value)} onFocus={(e) => { focusRef.current = { i, field: "heading", el: e.target }; }} placeholder="Section heading… (emojis welcome)" className={`${INPUT} flex-1`} />
                  <button onClick={() => moveSection(i, -1)} disabled={i === 0} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 disabled:opacity-30 shrink-0" title="Move up"><ChevronUp className="w-4 h-4" /></button>
                  <button onClick={() => moveSection(i, 1)} disabled={i === draftSections.length - 1} className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 disabled:opacity-30 shrink-0" title="Move down"><ChevronDown className="w-4 h-4" /></button>
                  <button onClick={() => removeSection(i)} className="p-2 rounded-lg bg-white/5 hover:bg-rose-600/20 text-rose-300 shrink-0" title="Remove section"><X className="w-4 h-4" /></button>
                </div>
                <textarea value={s.body} onChange={(e) => updSection(i, "body", e.target.value)} onFocus={(e) => { focusRef.current = { i, field: "body", el: e.target }; }} rows={7} placeholder={"Write this section…\n\n**bold**, *italic*, ~~strike~~, `code`, > quote, - list items, ||spoiler||, [link text](https://…)\nBlank line = new paragraph."} className={`${INPUT} resize-y leading-relaxed`} />
              </div>
            ))}
          </div>
          <button onClick={addSection} className={`${BTN} mt-4 w-full border border-dashed border-zinc-700 hover:border-rose-500/60 text-zinc-300 hover:text-white py-3 rounded-xl text-xs`}><Plus className="w-4 h-4" /> Add section</button>
        </div>
      )}

      {!selected && !editing && (
        loading ? (
          <p className="text-zinc-500 text-sm italic py-8 text-center">Loading handbooks…</p>
        ) : error ? (
          <p className="text-rose-400 text-sm py-8 text-center">Couldn’t load handbooks: {error}</p>
        ) : docs.length === 0 ? (
          <p className="text-zinc-500 text-sm italic py-8 text-center">No handbooks yet.{canEdit ? " Create the first one above." : ""}</p>
        ) : (
          <p className="text-zinc-600 text-xs italic py-2">Pick a handbook tab above to read it.</p>
        )
      )}
    </div>
  );
}
