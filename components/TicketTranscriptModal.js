"use client";
import { useEffect, useMemo, useState } from "react";
import { X, Download, Copy, Search, FileText, Star } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify } from "@/lib/dialog";

// Parse the bot's plain-text transcript format:
//   Ticket #N - type
//   Opened by: ...
//   Opened at: ...
//   Closed at: ...
//   ----
//   [ISO timestamp] authorTag: message text
//     [attachment: url]
function parseTranscript(text) {
  const lines = String(text || "").split("\n");
  const header = [];
  const entries = [];
  let inBody = false;
  for (const line of lines) {
    if (!inBody && /^-{10,}$/.test(line.trim())) { inBody = true; continue; }
    if (!inBody) { if (line.trim()) header.push(line); continue; }
    const att = line.match(/^\s*\[attachment:\s*(.+?)\s*\]$/);
    if (att && entries.length) { entries[entries.length - 1].attachments.push(att[1]); continue; }
    const m = line.match(/^\[(.+?)\]\s+([^:]+):\s?(.*)$/);
    if (m) { entries.push({ ts: m[1], author: m[2].trim(), text: m[3] || "", attachments: [] }); continue; }
    if (line.trim() && entries.length) entries[entries.length - 1].text += `\n${line}`;
    else if (line.trim()) entries.push({ ts: "", author: "", text: line, attachments: [] });
  }
  return { header, entries };
}

const AUTHOR_COLORS = ["#f87171", "#60a5fa", "#34d399", "#fbbf24", "#a78bfa", "#f472b6", "#22d3ee", "#fb923c"];
function authorColor(name) {
  let h = 0;
  for (let i = 0; i < (name || "").length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return AUTHOR_COLORS[h % AUTHOR_COLORS.length];
}

export default function TicketTranscriptModal({ ticket, onClose }) {
  const ticketId = ticket?._id || ticket?.id || null;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    if (!ticketId) return;
    let alive = true;
    setLoading(true); setError("");
    apiFetch(`/api/tickets/${ticketId}/transcript`)
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (!alive) return;
        if (!ok) { setError(d?.error || "Could not load transcript."); return; }
        setData(d);
      })
      .catch((e) => { if (alive) setError(e.message || "Could not load transcript."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [ticketId]);

  const parsed = useMemo(() => parseTranscript(data?.transcript || ""), [data?.transcript]);
  const entries = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return parsed.entries;
    return parsed.entries.filter((e) => e.author.toLowerCase().includes(needle) || e.text.toLowerCase().includes(needle));
  }, [parsed.entries, q]);

  if (!ticket) return null;

  const download = () => {
    if (!data?.transcript) return;
    const blob = new Blob([data.transcript], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ticket-${data.ticketNumber ?? "unknown"}-transcript.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const copyAll = async () => {
    if (!data?.transcript) return;
    try { await navigator.clipboard.writeText(data.transcript); notify("Transcript copied.", "success"); }
    catch { notify("Copy failed - download instead.", "error"); }
  };

  const fmt = (d) => (d ? new Date(d).toLocaleString() : "-");

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="card w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden animate-fade-in" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 px-5 py-4 border-b border-white/10">
          <FileText className="w-5 h-5 text-rose-400 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-white font-extrabold truncate">
              Ticket #{data?.ticketNumber ?? ticket.ticketNumber ?? "-"} transcript
              {data?.typeKey && <span className="text-zinc-500 font-bold text-xs ml-2 uppercase">{data.typeKey}</span>}
            </p>
            <p className="text-zinc-500 text-[11px]">
              {data ? `Opened by ${data.openerUsername || data.openerId || "unknown"} · ${fmt(data.createdAt)}${data.closedAt ? ` · closed ${fmt(data.closedAt)}` : ""}${data.closedBy ? ` by <@${data.closedBy}>` : ""}` : error ? "Couldn't load transcript" : "Loading..."}
            </p>
          </div>
          {data?.rating != null && (
            <span className="inline-flex items-center gap-1 text-amber-300 text-xs font-bold shrink-0"><Star className="w-3.5 h-3.5 fill-amber-300" /> {data.rating}/5</span>
          )}
          <button onClick={onClose} className="text-zinc-400 hover:text-white shrink-0 cursor-pointer" title="Close"><X className="w-5 h-5" /></button>
        </div>

        {data?.transcript && (
          <div className="flex flex-wrap items-center gap-2 px-5 py-3 border-b border-white/10">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search transcript..." className="w-full bg-black/40 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-rose-500/50" />
            </div>
            <span className="text-zinc-600 text-[11px] font-mono">{entries.length} message{entries.length === 1 ? "" : "s"}</span>
            <button onClick={copyAll} className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200 cursor-pointer"><Copy className="w-3.5 h-3.5" /> Copy</button>
            <button onClick={download} className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"><Download className="w-3.5 h-3.5" /> Download .txt</button>
          </div>
        )}

        <div className="overflow-y-auto px-5 py-4 space-y-1 bg-[#313338]">
          {loading ? (
            <p className="text-zinc-400 text-sm italic py-10 text-center">Loading transcript...</p>
          ) : error ? (
            <p className="text-rose-300 text-sm py-10 text-center">{error}</p>
          ) : !data?.transcript ? (
            <div className="py-10 text-center">
              <p className="text-zinc-300 font-bold text-sm">No transcript saved for this ticket yet</p>
              <p className="text-zinc-500 text-xs mt-1.5 max-w-md mx-auto">
                {data?.status && data.status !== "closed"
                  ? "Transcripts are generated when a ticket closes. This ticket is still open."
                  : "This ticket was closed before transcripts were saved, or closed without a saved transcript."}
              </p>
            </div>
          ) : (
            <>
              {parsed.header.length > 0 && (
                <div className="bg-black/30 border border-white/10 rounded-lg px-3.5 py-2.5 mb-3 font-mono text-[11px] leading-relaxed text-zinc-400 whitespace-pre-wrap">
                  {parsed.header.join("\n")}
                  {data.closeReason ? `\nClose reason: ${data.closeReason}` : ""}
                </div>
              )}
              {entries.length === 0 ? (
                <p className="text-zinc-400 text-sm italic py-10 text-center">No messages match "{q}".</p>
              ) : entries.map((e, i) => (
                <div key={i} className="flex gap-3 px-2 py-1.5 rounded-lg hover:bg-black/20">
                  <div className="w-9 h-9 rounded-full shrink-0 flex items-center justify-center text-white text-xs font-extrabold" style={{ backgroundColor: e.author ? authorColor(e.author) : "#52525b" }}>
                    {(e.author || "?").slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      <span className="font-bold" style={{ color: e.author ? authorColor(e.author) : "#d4d4d8" }}>{e.author || "System"}</span>
                      {e.ts && <span className="text-zinc-500 text-[10px] ml-2">{new Date(e.ts).toLocaleString()}</span>}
                    </p>
                    {e.text && <p className="text-[#dbdee1] text-sm whitespace-pre-wrap break-words">{e.text}</p>}
                    {e.attachments.map((u, j) => (
                      <a key={j} href={u} target="_blank" rel="noopener noreferrer" className="inline-block mt-1 text-sky-300 text-xs hover:underline break-all">attachment</a>
                    ))}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
