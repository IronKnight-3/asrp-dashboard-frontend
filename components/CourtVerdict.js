"use client";
import { useState, useEffect } from "react";
import { Scale, User, FileText, Upload, Trash2, FileImage, File } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify, confirmAction } from "@/lib/dialog";
import { getSuggestion } from "@/lib/arkansasLaw";

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-lg px-2 py-1.5 text-white text-xs focus:outline-none focus:border-violet-500/50 placeholder:text-zinc-600";

export default function CourtVerdict({ warrant, charge, onLogged }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ judge: "", prosecutor: "", defense: "", defendant: warrant?.subjectName || "", outcome: "", evidence: "", sentence: "" });
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const sug = charge ? getSuggestion(charge) : null;

  useEffect(() => {
    if (!open || !warrant?._id) return;
    apiFetch(`/api/court/evidence?warrantId=${warrant._id}`).then((r) => r.json()).then((d) => { if (d.files) setFiles(d.files); }).catch(() => {});
    if (warrant.verdict) {
      const v = warrant.verdict;
      setData((d) => ({ ...d,
        judge: v.judge || d.judge,
        prosecutor: v.prosecutor || d.prosecutor,
        defense: v.defense || d.defense,
        defendant: v.defendant || d.defendant,
        outcome: v.outcome || d.outcome,
        sentence: v.sentenceMinutes != null ? String(v.sentenceMinutes) : d.sentence,
        evidence: v.evidence || d.evidence,
      }));
    }
  }, [open, warrant?._id]);

  function autoSentence() {
    if (sug) setData((d) => ({ ...d, sentence: String(Math.round((sug.minMonths + sug.maxMonths) / 2)) }));
  }

  async function logVerdict() {
    if (!data.outcome) { notify("Select a verdict outcome.", "error"); return; }
    const minutes = Math.max(0, Math.round(Number(data.sentence) || 0));
    try {
      const res = await apiFetch(`/api/cad/warrants/${warrant?._id}/verdict`, { method: "PATCH", body: JSON.stringify({ outcome: data.outcome, sentenceMinutes: minutes, judge: data.judge, prosecutor: data.prosecutor, defense: data.defense, defendant: data.defendant, evidence: data.evidence }) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Verdict logged: " + data.outcome + (minutes > 0 ? " - " + minutes + "m" : "") + " (sentence applied)");
      if (typeof onLogged === "function") onLogged();
      if (d.warrant?.verdict) {
        const v = d.warrant.verdict;
        setData((cur) => ({ ...cur,
          judge: v.judge || cur.judge,
          prosecutor: v.prosecutor || cur.prosecutor,
          defense: v.defense || cur.defense,
          defendant: v.defendant || cur.defendant,
          outcome: v.outcome || cur.outcome,
          sentence: v.sentenceMinutes != null ? String(v.sentenceMinutes) : cur.sentence,
          evidence: v.evidence || cur.evidence,
        }));
      }
    } catch (e) { notify(e.message || "Failed to log verdict.", "error"); }
  }

  async function uploadFile(e) {
    const file = e.target.files?.[0];
    if (!file || !warrant?._id) return;
    if (file.size > 5 * 1024 * 1024) { notify("File too large (max 5MB).", "error"); return; }
    setUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = reader.result.split(",")[1];
        const r = await apiFetch("/api/court/evidence", { method: "POST", body: JSON.stringify({ warrantId: warrant._id, fileName: file.name, fileType: file.type, data: base64 }) });
        const d = await r.json().catch(() => ({}));
        if (d.error) { notify(d.error, "error"); return; }
        setFiles((f) => [{ id: d.id, fileName: d.fileName, fileType: d.fileType, uploadedBy: "", uploadedAt: new Date().toISOString() }, ...f]);
      };
      reader.readAsDataURL(file);
    } catch (err) { notify(err.message, "error"); }
    finally { setUploading(false); e.target.value = ""; }
  }

  async function deleteFile(id) {
    if (!(await confirmAction({ title: "Delete evidence file?", message: "This cannot be undone.", confirmText: "Delete", danger: true }))) return;
    try {
      await apiFetch(`/api/court/evidence/${id}`, { method: "DELETE" });
      setFiles((f) => f.filter((x) => x.id !== id));
    } catch (err) { notify(err.message, "error"); }
  }

  function viewFile(id) {
    apiFetch(`/api/court/evidence/${id}`).then((r) => r.json()).then((d) => {
      if (d.data) {
        const blob = new Blob([Uint8Array.from(atob(d.data), (c) => c.charCodeAt(0))], { type: d.fileType });
        const url = URL.createObjectURL(blob);
        window.open(url, "_blank");
      }
    }).catch(() => {});
  }

  if (!open) return (
    <button onClick={() => setOpen(true)} className="mt-2 text-[11px] font-bold text-violet-300 hover:text-violet-200 cursor-pointer">
      ▸ Verdict & evidence
    </button>
  );

  return (
    <div className="mt-2 space-y-2 bg-black/30 rounded-xl p-3 border border-white/5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold text-violet-300 flex items-center gap-1.5"><Scale className="w-3.5 h-3.5" /> Verdict & evidence</span>
        <button onClick={() => setOpen(false)} className="text-zinc-500 hover:text-zinc-300 text-xs">✕</button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <input value={data.judge} onChange={(e) => setData({ ...data, judge: e.target.value })} placeholder="Judge" className={INPUT} />
        <input value={data.prosecutor} onChange={(e) => setData({ ...data, prosecutor: e.target.value })} placeholder="Prosecutor" className={INPUT} />
        <input value={data.defense} onChange={(e) => setData({ ...data, defense: e.target.value })} placeholder="Defense attorney" className={INPUT} />
        <input value={data.defendant} onChange={(e) => setData({ ...data, defendant: e.target.value })} placeholder="Defendant" className={INPUT} />
      </div>
      <select value={data.outcome} onChange={(e) => setData({ ...data, outcome: e.target.value })} className={INPUT}>
        <option value="">Verdict outcome...</option>
        <option value="guilty">Guilty</option>
        <option value="not_guilty">Not guilty</option>
        <option value="dismissed">Dismissed</option>
        <option value="plea_deal">Plea deal</option>
      </select>
      <div className="flex gap-2 items-center">
        <input value={data.sentence} onChange={(e) => setData({ ...data, sentence: e.target.value })} placeholder="Sentence (minutes)" className={`${INPUT} flex-1`} />
        {sug && <button onClick={autoSentence} className="px-2 py-1.5 rounded-lg bg-violet-600/80 hover:bg-violet-500 text-white text-[10px] font-bold whitespace-nowrap">Auto (Ark. law)</button>}
      </div>
      {sug && <p className="text-[10px] text-violet-300">Ark. {sug.statute} · {sug.class} · Range: {sug.minMonths}-{sug.maxMonths}m · Fine up to ${sug.fine.toLocaleString()}</p>}
      <textarea value={data.evidence} onChange={(e) => setData({ ...data, evidence: e.target.value })} placeholder="Evidence & notes (text)" rows={3} className={INPUT} />

      {/* File upload */}
      <div className="space-y-1.5">
        <label className="flex items-center gap-2 cursor-pointer px-3 py-2 rounded-lg bg-violet-600/20 hover:bg-violet-600/30 border border-violet-500/30 text-violet-300 text-[11px] font-bold">
          <Upload className="w-3.5 h-3.5" /> {uploading ? "Uploading..." : "Upload evidence file"}
          <input type="file" className="hidden" onChange={uploadFile} disabled={uploading} accept="image/*,.pdf,.doc,.docx,.txt" />
        </label>
        {files.length > 0 && (
          <div className="space-y-1">
            {files.map((f) => (
              <div key={f.id} className="flex items-center gap-2 bg-black/40 rounded-lg px-2.5 py-1.5 border border-white/5">
                {f.fileType?.startsWith("image/") ? <FileImage className="w-3.5 h-3.5 text-sky-400" /> : <File className="w-3.5 h-3.5 text-zinc-400" />}
                <button onClick={() => viewFile(f.id)} className="text-[11px] text-white font-bold hover:text-violet-300 truncate flex-1 text-left">{f.fileName}</button>
                <span className="text-[9px] text-zinc-500">{f.uploadedAt ? new Date(f.uploadedAt).toLocaleDateString() : ""}</span>
                <button onClick={() => deleteFile(f.id)} className="text-red-400 hover:text-red-300"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      <button onClick={logVerdict} className="w-full px-3 py-2 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-xs font-bold">
        Log verdict
      </button>
    </div>
  );
}
