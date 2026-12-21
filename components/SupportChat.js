"use client";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, X, Send, LifeBuoy, Music, Music2 } from "lucide-react";
import { apiFetch } from "@/lib/api";

// Floating website-help widget (bottom-right on every page). Asks the API's
// /api/chat/support endpoint, which answers with AI when GROQ_API_KEY is
// configured on the API, falls back to a built-in FAQ, and otherwise
// redirects to a human support ticket.
const QUICK_PROMPTS = ["I can't sign in", "How do appeals work?", "A page isn't loading"];

// ---- Seasonal music (moved here from its own floating button) ----
function seasonFor(date) {
  const m = date.getMonth() + 1, d = date.getDate();
  if ((m === 12 && d === 31) || (m === 1 && d === 1)) return "newyear";
  if ((m === 12 && d >= 1) || (m === 1 && d <= 6)) return "christmas";
  if (m === 10) return "halloween";
  if (m === 11 && d >= 15) return "thanksgiving";
  if ((m === 6 && d >= 28) || (m === 7 && d <= 7)) return "july4";
  return null;
}

// Public-domain melodies / short original phrases (freq Hz, beats).
const MELODIES = {
  christmas: [
    // Jingle Bells (1857, public domain)
    [659.25, 1], [659.25, 1], [659.25, 2],
    [659.25, 1], [659.25, 1], [659.25, 2],
    [659.25, 1], [783.99, 1], [523.25, 1.5], [587.33, 0.5], [659.25, 4],
    [698.46, 1], [698.46, 1], [698.46, 1.5], [698.46, 0.5], [698.46, 1], [659.25, 1], [659.25, 1], [659.25, 0.5], [659.25, 0.5],
    [783.99, 1], [783.99, 1], [698.46, 1], [587.33, 1], [523.25, 4],
    // Deck the Halls (public domain)
    [523.25, 1], [587.33, 1], [659.25, 1], [698.46, 1], [783.99, 1], [698.46, 1], [659.25, 1], [587.33, 1],
    [523.25, 2], [523.25, 1], [659.25, 1], [587.33, 2], [523.25, 2],
    // Silent Night (public domain)
    [392, 2], [440, 1], [392, 2], [329.63, 3],
    [392, 2], [440, 1], [392, 2], [329.63, 3],
    [523.25, 2], [523.25, 2], [659.25, 1], [587.33, 4],
    [523.25, 2], [523.25, 2], [659.25, 1], [587.33, 4],
  ],
  halloween: [
    // Original spooky minor phrase
    [440, 2], [523.25, 1], [493.88, 1], [440, 3], [415.3, 3],
    [440, 2], [523.25, 1], [587.33, 1], [493.88, 4],
    [415.3, 2], [392, 1], [349.23, 1], [329.63, 4],
    // Ghostly waltz
    [493.88, 1], [523.25, 1], [587.33, 2], [493.88, 1], [440, 1], [392, 2],
    [349.23, 2], [392, 1], [440, 1], [493.88, 2], [392, 2],
  ],
  thanksgiving: [
    // "Over the River and Through the Wood" (1844, public domain) - opening phrase
    [392, 1], [392, 1], [392, 2], [392, 1], [392, 1], [392, 2],
    [392, 1], [440, 1], [392, 1], [349.23, 1], [329.63, 4],
    [349.23, 1], [349.23, 1], [349.23, 2], [349.23, 1], [349.23, 1], [349.23, 2],
    // Turkey in the Straw (public domain)
    [523.25, 0.5], [587.33, 0.5], [659.25, 1], [523.25, 1], [659.25, 1], [587.33, 1],
    [523.25, 0.5], [587.33, 0.5], [659.25, 1], [523.25, 1], [587.33, 1], [523.25, 2],
  ],
  newyear: [
    // Auld Lang Syne (public domain, traditional)
    [392, 2], [392, 1], [440, 1], [392, 1], [523.25, 1], [493.88, 4],
    [392, 2], [392, 1], [440, 1], [392, 1], [587.33, 1], [523.25, 4],
    [392, 2], [392, 1], [783.99, 1], [659.25, 1], [523.25, 1], [493.88, 1], [440, 4],
    // For He's a Jolly Good Fellow (public domain)
    [523.25, 1], [523.25, 1], [587.33, 1], [659.25, 1], [659.25, 1], [587.33, 1], [523.25, 1], [493.88, 1],
    [523.25, 2], [523.25, 1], [659.25, 1], [587.33, 2], [523.25, 2],
  ],
  july4: [
    // Yankee Doodle (public domain)
    [523.25, 1], [523.25, 1], [587.33, 1], [659.25, 1], [523.25, 1], [659.25, 1], [587.33, 1], [440, 3],
    [523.25, 1], [523.25, 1], [587.33, 1], [659.25, 1], [523.25, 2], [440, 2],
    [523.25, 1], [523.25, 1], [587.33, 1], [659.25, 1], [523.25, 1], [659.25, 1], [587.33, 1], [440, 3],
    // Star-Spangled Banner (public domain)
    [440, 1], [440, 1], [493.88, 1], [523.25, 1], [587.33, 2], [523.25, 1], [493.88, 1], [440, 2],
    [587.33, 1], [659.25, 1], [587.33, 1], [523.25, 1], [493.88, 2], [440, 2],
  ],
};

export default function SupportChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Hey! I'm the AKSRP website helper. Ask me about signing in, appeals, the Play page, settings, or page access - if I can't help, I'll point you to a human support ticket." },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef(null);

  // ---- Seasonal music state ----
  const [season, setSeason] = useState(null);
  const [musicOn, setMusicOn] = useState(false);
  const ctxRef = useRef(null);
  const stopRef = useRef(null);

  useEffect(() => {
    const update = () => {
      setSeason(seasonFor(new Date()));
      try { setMusicOn(localStorage.getItem("aksrp-pref-music") === "on"); } catch {}
    };
    update();
    window.addEventListener("aksrp-prefs-changed", update);
    const t = setInterval(update, 60 * 60 * 1000);
    return () => { window.removeEventListener("aksrp-prefs-changed", update); clearInterval(t); };
  }, []);

  useEffect(() => {
    if (!season || !musicOn) {
      if (stopRef.current) { stopRef.current(); stopRef.current = null; }
      return;
    }
    if (!ctxRef.current) {
      try { ctxRef.current = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    }
    const ctx = ctxRef.current;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});

    const master = ctx.createGain();
    master.gain.value = 0.045;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = season === "halloween" ? 900 : 1500;
    lp.connect(master);
    master.connect(ctx.destination);

    const melody = MELODIES[season] || MELODIES.christmas;
    const bpm = season === "halloween" ? 88 : 104;
    const beat = 60 / bpm;
    let cancelled = false;
    let timer = null;

    const playLoop = () => {
      if (cancelled) return;
      let t = ctx.currentTime + 0.1;
      melody.forEach(([freq, dur]) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = season === "halloween" ? "triangle" : "sine";
        osc.frequency.value = freq;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.9, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur * beat - 0.03);
        osc.connect(g).connect(lp);
        osc.start(t);
        osc.stop(t + dur * beat);
        t += dur * beat;
      });
      const total = melody.reduce((a, [, d]) => a + d, 0) * beat;
      timer = setTimeout(playLoop, (total + 1.5) * 1000);
    };
    playLoop();

    stopRef.current = () => { cancelled = true; if (timer) clearTimeout(timer); try { master.disconnect(); } catch {} };
    return () => { cancelled = true; if (timer) clearTimeout(timer); try { master.disconnect(); } catch {} };
  }, [season, musicOn]);

  const toggleMusic = () => {
    const next = !musicOn;
    setMusicOn(next);
    try { localStorage.setItem("aksrp-pref-music", next ? "on" : "off"); } catch {}
    window.dispatchEvent(new Event("aksrp-prefs-changed"));
  };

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
      setMessages((prev) => [...prev, { role: "assi
stant", content: `${e.message}\n\nIf this keeps happening, open a support ticket in the Discord server - or, if you're banned and can't get in, submit an "Other" appeal on the Appeals page describing the problem.` }]);

    } finally {
      setSending(false);
    }
  };

  if (!season) {
    // Still render the chat button; just no music toggle.
  }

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

      <div className="fixed bottom-4 right-4 sm:right-6 z-40 flex flex-col items-end gap-2">
        {season && (
          <button
            onClick={toggleMusic}
            title={musicOn ? "Mute seasonal music" : "Play faint seasonal music"}
            className="w-10 h-10 rounded-full bg-rose-600/80 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/40 flex items-center justify-center transition-all hover:scale-105 active:scale-95 backdrop-blur"
          >
            {musicOn ? <Music2 className="w-4 h-4" /> : <Music className="w-4 h-4" />}
          </button>
        )}
        <button
          onClick={() => setOpen((v) => !v)}
          title="Website help chat"
          className="w-12 h-12 rounded-full bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/40 flex items-center justify-center transition-all hover:scale-105 active:scale-95 animate-pulse-ring"
        >
          {open ? <X className="w-5 h-5" /> : <MessageCircle className="w-5 h-5" />}
        </button>
      </div>
    </>
  );
}
