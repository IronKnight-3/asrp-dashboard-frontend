"use client";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, X, Send, LifeBuoy } from "lucide-react";
import { apiFetch } from "@/lib/api";

// Floating website-help widget (bottom-right on every page). Asks the API's
// /api/chat/support endpoint, which answers with AI when GROQ_API_KEY is
// configured on the API, falls back to a built-in FAQ, and otherwise
// redirects to a human support ticket.
const QUICK_PROMPTS = ["I can't sign in", "How do appeals work?", "A page isn't loading"];

export default function SupportChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Hey! I'm the AKSRP website helper. Ask me about signing in, appeals, the Play page, settings, or page access - if I can't help, I'll point you to a human support ticket." },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, open]);

  const send = async (raw) => {
    const text = (raw ?? input).trim();
    if (!text || sending) return;
    const next = [...messages, { role: "user", content: text }];
    setMessages(next);
    setInput("");
    setSending(true);
    try {
      const history = next.filter((m) => m.role === "user" || m.role === "assistant").slice(-7).map((m) => ({ role: m.role, content: m.content }));
      const res = await apiFetch("/api/chat/support", { method: "POST", body: JSON.stringify({ message: text, history }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "The helper is unavailable right now.");
      setMessages((prev) => [...prev, { role: "assistant", content: d.reply || "I couldn't answer that one." }]);
    } catch (e) {
      setMessages((prev) => [...prev, { role: "assistant", content: `${e.message}\n\nIf this keeps happening, open a support ticket in the Discord server - or, if you're banned and can't get in, submit an "Other" appeal on the Appeals page describing the problem.` }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {open && (
        <div className="fixed bottom-20 right-4 sm:right-6 z-40 w-[calc(100vw-2rem)] max-w-sm bg-[#121214] border border-zinc-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-fade-in">
          <div className="flex items-center gap-2.5 px-4 py-3 border-b border-white/5 bg-zinc-900/60">
            <div className="w-8 h-8 rounded-lg bg-rose-500/15 border border-rose-500/25 flex items-center justify-center shrink-0">
              <LifeBuoy className="w-4 h-4 text-rose-400" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-white text-sm font-bold leading-tight">Website Help</p>
              <p className="text-zinc-500 text-[11px] leading-tight">Basic dashboard &amp; appeals help</p>
            </div>
            <button onClick={() => setOpen(false)} className="p-1.5 rounded-lg hover:bg-white/5 text-zinc-400 hover:text-white" title="Close help"><X className="w-4 h-4" /></button>
          </div>

          <div ref={scrollRef} className="px-3.5 py-3 space-y-2.5 max-h-[320px] overflow-y-auto">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] px-3 py-2 rounded-xl text-[13px] leading-relaxed whitespace-pre-wrap break-words ${m.role === "user" ? "bg-rose-600 text-white" : "bg-white/[0.04] border border-white/5 text-zinc-200"}`}>
                  {m.content}
                </div>
              </div>
            ))}
            {sending && <p className="text-zinc-500 text-xs italic px-1">Thinking...</p>}
          </div>

          <div className="px-3.5 pb-2 flex gap-1.5 flex-wrap">
            {QUICK_PROMPTS.map((q) => (
              <button key={q} onClick={() => send(q)} disabled={sending} className="text-[11px] font-semibold px-2.5 py-1.5 rounded-full bg-white/[0.04] border border-white/10 text-zinc-300 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-50">
                {q}
              </button>
            ))}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex gap-2 p-3 border-t border-white/5">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about the website..."
              maxLength={500}
              className="flex-1 min-w-0 bg-[#09090b] border border-zinc-800 rounded-xl px-3 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 placeholder:text-zinc-600"
            />
            <button type="submit" disabled={sending || !input.trim()} className="px-3.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold transition-all active:scale-95 disabled:opacity-50 flex items-center justify-center" title="Send">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      <button
        onClick={() => setOpen((v) => !v)}
        title="Website help chat"
        className="fixed bottom-4 right-4 sm:right-6 z-40 w-12 h-12 rounded-full bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/40 flex items-center justify-center transition-all hover:scale-105 active:scale-95 animate-pulse-ring"
      >
        {open ? <X className="w-5 h-5" /> : <MessageCircle className="w-5 h-5" />}
      </button>
    </>
  );
}
