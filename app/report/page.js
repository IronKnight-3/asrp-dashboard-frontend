"use client";
import { useEffect, useState } from "react";
import { Flag, Lock, Send, Paperclip, Upload, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify } from "@/lib/dialog";
import { isMemberRole } from "@/lib/roles";

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";

export default function ReportPage() {
  const [role, setRole] = useState(null);
  const [isMember, setIsMember] = useState(false);
  const [roleChecked, setRoleChecked] = useState(false);
  const [form, setForm] = useState({ player: "", rule: "", description: "", evidence: "" });
  const [submitting, setSubmitting] = useState(false);
  const [evidenceFiles, setEvidenceFiles] = useState([]);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => { setRole(d.role || null); setIsMember(!!d.isMember); }).catch(() => {}).finally(() => setRoleChecked(true));
  }, []);

  if (roleChecked && !isMemberRole(role) && !isMember) {
    return (
      <div className="card p-10 text-center max-w-lg mx-auto mt-10">
        <Lock className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
        <h3 className="text-white font-extrabold">Members only</h3>
        <p className="text-zinc-500 text-sm mt-1.5">Sign in with Discord (you need the server Member role) to report an in-game player.</p>
      </div>
    );
  }

  const uploadEvidence = async (fileList) => {
    const files = [...(fileList || [])].filter(Boolean).slice(0, 5 - evidenceFiles.length);
    if (!files.length) return;
    setUploadingEvidence(true);
    try {
      const uploaded = [];
      for (const file of files) {
        if (!/^(image|video)\//.test(file.type || "")) { notify(`"${file.name}" is not an image or video.`, "error"); continue; }
        if (file.size > 25 * 1024 * 1024) { notify(`"${file.name}" is over the 25MB limit.`, "error"); continue; }
        const dataBase64 = await new Promise((resolve, reject) => { const rd = new FileReader(); rd.onload = () => resolve(String(rd.result || "").split(",")[1] || ""); rd.onerror = reject; rd.readAsDataURL(file); });
        const r = await apiFetch("/api/evidence/upload", { method: "POST", body: JSON.stringify({ name: file.name, mime: file.type, dataBase64, purpose: "report" }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.url) { notify(d.error || `Upload failed for ${file.name}`, "error"); continue; }
        uploaded.push({ name: d.filename || file.name, url: d.url });
      }
      if (uploaded.length) setEvidenceFiles((prev) => [...prev, ...uploaded].slice(0, 5));
    } catch (err) { notify(err.message, "error"); }
    setUploadingEvidence(false);
  };

  const submit = async () => {
    if (!form.player.trim() || !form.rule.trim() || !form.description.trim()) {
      notify("Player username, rule broken and a description are required.", "error");
      return;
    }
    if (evidenceFiles.length === 0 && !/^https?:\/\//i.test(form.evidence.trim())) {
      notify("Evidence is required - paste a clip/screenshot link or upload at least one file.", "error");
      return;
    }
    setSubmitting(true);
    try {
      const r = await apiFetch("/api/member/report", { method: "POST", body: JSON.stringify({ player: form.player.trim(), rule: form.rule.trim(), description: form.description.trim(), evidence: form.evidence.trim() || undefined, evidenceUrls: evidenceFiles.map((f) => f.url) }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.success !== false) {
        notify("Report submitted - staff will review it in Discord.");
        setForm({ player: "", rule: "", description: "", evidence: "" });
        setEvidenceFiles([]);
      } else notify(d.error || "Could not submit the report.", "error");
    } catch (e) { notify(e.message, "error"); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold text-white flex items-center gap-2.5"><Flag className="w-6 h-6 text-rose-400" /> Report a Player</h2>
        <p className="text-zinc-500 text-sm mt-1.5">Saw someone breaking rules in-game? Send a report straight to the staff review channel - the same flow as the bot&apos;s report command. Staff decisions are handled in Discord.</p>
      </div>

      <div className="card p-6 space-y-3">
        <div>
          <label className="text-zinc-400 text-xs font-bold uppercase tracking-widest">Player&apos;s Roblox username *</label>
          <input className={`${INPUT} mt-1.5`} placeholder="Exactly as shown in-game" value={form.player} onChange={(e) => setForm({ ...form, player: e.target.value })} />
        </div>
        <div>
          <label className="text-zinc-400 text-xs font-bold uppercase tracking-widest">Rule broken *</label>
          <input className={`${INPUT} mt-1.5`} placeholder="e.g. RDM, FRP, Fail RP traffic stop..." value={form.rule} onChange={(e) => setForm({ ...form, rule: e.target.value })} />
        </div>
        <div>
          <label className="text-zinc-400 text-xs font-bold uppercase tracking-widest">What happened *</label>
          <textarea className={`${INPUT} mt-1.5`} rows={5} placeholder="Describe the incident: where, when, and what they did..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div>
          <label className="text-zinc-400 text-xs font-bold uppercase tracking-widest">Evidence *</label>
          <input className={`${INPUT} mt-1.5`} placeholder="Clip / screenshot / video link" value={form.evidence} onChange={(e) => setForm({ ...form, evidence: e.target.value })} />
          <label className="flex items-center justify-center gap-2 border border-dashed border-zinc-700 hover:border-rose-500/60 rounded-xl px-3 py-3 text-xs font-bold text-zinc-300 cursor-pointer transition-colors mt-2">
            <Upload className="w-4 h-4 text-rose-400" /> {uploadingEvidence ? "Uploading..." : "...or upload screenshots / clips"}
            <input type="file" accept="image/*,video/*" multiple className="hidden" disabled={uploadingEvidence} onChange={(e) => { uploadEvidence(e.target.files); e.target.value = ""; }} />
          </label>
          {evidenceFiles.length > 0 && (
            <div className="mt-2 space-y-1">
              {evidenceFiles.map((f) => (
                <div key={f.url} className="flex items-center gap-2 bg-white/[0.04] border border-white/10 rounded-lg px-2.5 py-1.5 text-xs">
                  <Paperclip className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  <a href={f.url} target="_blank" rel="noopener noreferrer" className="text-zinc-200 truncate flex-1 hover:underline">{f.name}</a>
                  <button onClick={() => setEvidenceFiles(evidenceFiles.filter((x) => x.url !== f.url))} className="text-zinc-500 hover:text-rose-300 shrink-0" title="Remove"><X className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>
          )}
          <p className="text-zinc-600 text-[11px] mt-1.5">Evidence is required - paste a clip/screenshot/video link or upload at least one file. Uploaded proof is posted spoilered on the staff report card (up to 5 files, 25MB each).</p>
        </div>
        <button disabled={submitting || uploadingEvidence} onClick={submit} className="w-full bg-rose-600 hover:bg-rose-500 text-white py-2.5 rounded-xl text-sm font-bold transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"><Send className="w-4 h-4" /> {submitting ? "Sending..." : "Submit report"}</button>
        <p className="text-zinc-600 text-[11px]">False reports may be acted on. Staff review every report in the staff channel together with the evidence you provided.</p>
      </div>
    </div>
  );
}
