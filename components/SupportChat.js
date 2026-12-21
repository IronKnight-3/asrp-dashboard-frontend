"use client";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, X, Send, LifeBuoy, Music, Music2, Play, Pause, SkipForward, Volume2, VolumeX } from "lucide-react";
import { apiFetch } from "@/lib/api";

const QUICK_PROMPTS = ["I can't sign in", "How do appeals work?", "A page isn't loading"];

function seasonFor(date) {
  const m = date.getMonth() + 1, d = date.getDate();
  if ((m === 12 && d === 31) || (m === 1 && d === 1)) return "newyear";
  if ((m === 12 && d >= 1) || (m === 1 && d <= 6)) return "christmas";
  if (m === 10) return "halloween";
  if (m === 11 && d >= 15) return "thanksgiving";
  if ((m === 6 && d >= 28) || (m === 7 && d <= 7)) return "july4";
  return null;
}

const TRACKS = {
  christmas: [
    { title: "All I Want for Christmas", src: "/music/christmas-all-i-want.mp3" },
    { title: "Deck the Halls", src: "/music/christmas-deck-the-halls.mp3" },
    { title: "Jingle Bells", src: "/music/christmas-jingle-bells.mp3" },
  ],
  halloween: [
    { title: "Halloween Waltz", src: "/music/halloween-waltz.mp3" },
    { title: "Halloween Music", src: "/music/halloween-music.mp3" },
  ],
  thanksgiving: [
    { title: "Turkey in the Straw", src: "/music/thanksgiving-turkey.mp3" },
    { title: "Over the River", src: "/music/thanksgiving-river.mp3" },
  ],
  newyear: [
    { title: "Auld Lang Syne", src: "/music/newyear-auld-lang-syne.mp3" },
    { title: "Jolly Good Fellow", src: "/music/newyear-jolly.mp3" },
  ],
  july4: [
    { title: "Yankee Doodle", src: "/music/july4-yankee-doodle.mp3" },
    { title: "Star-Spangled Banner", src: "/music/july4-star-spangled.mp3" },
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

  const [season, setSeason] = useState(null);
  const [musicOn, setMusicOn] = useState(false);
  const [trackIdx, setTrackIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(0.3);
  const [muted, setMuted] = useState(false);
  const audioRef = useRef(null);

  // Draggable music player position
  const [pos, setPos] = useState({ x: null, y: null });
  const dragging = useRef(false);
  const didDrag = useRef(false);
  const dragOffset = useRef({ x: 0, y: 0 });
  const containerRef = useRef(null);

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

  // Load saved position
  useEffect(() => {
    try {
      const saved = localStorage.getItem("aksrp-music-pos");
      if (saved) {
        const p = JSON.parse(saved);
        if (typeof p.x === "number" && typeof p.y === "number") setPos(p);
      }
    } catch {}
  }, []);

  // Save position
  useEffect(() => {
    if (pos.x !== null && pos.y !== null) {
      try { localStorage.setItem("aksrp-music-pos", JSON.stringify(pos)); } catch {}
    }
  }, [pos]);

  // Drag handlers
  const onDragStart = (e) => {
    if (!containerRef.current) return;
    dragging.current = true;
    didDrag.current = false;
    const rect = containerRef.current.getBoundingClientRect();
    dragOffset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    e.preventDefault();
  };

  useEffect(() => {
    const onMove = (e) => {
      if (!dragging.current) return;
      const x = e.clientX - dragOffset.current.x;
      const y = e.clientY - dragOffset.current.y;
      if (!didDrag.current) {
        const dx = Math.abs(x - (pos.x ?? 0));
        const dy = Math.abs(y - (pos.y ?? 0));
        if (dx > 3 || dy > 3) didDrag.current = true;
      }
      setPos({ x, y });
    };
    const onUp = () => { dragging.current = false; };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => { window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp); };
  }, []);

  const tracks = season ? (TRACKS[season] || []) : [];
  const currentTrack = tracks[trackIdx] || null;

  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    if (!currentTrack || !audioRef.current) return;
    audioRef.current.src = currentTrack.src;
    if (musicOn && playing) {
      audioRef.current.play().catch(() => {});
    }
  }, [currentTrack, musicOn, playing]);

  const togglePlay = () => {
    if (!audioRef.current || !currentTrack) return;
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      audioRef.current.play().then(() => setPlaying(true)).catch(() => {});
    }
  };

  const nextTrack = () => {
    setTrackIdx((i) => (i + 1) % tracks.length);
    setPlaying(true);
  };

  const toggleMusic = () => {
    const next = !musicOn;
    setMusicOn(next);
    try { localStorage.setItem("aksrp-pref-music", next ? "on" : "off"); } catch {}
    window.dispatchEvent(new Event("aksrp-prefs-changed"));
    if (next && currentTrack) {
      setPlaying(true);
    } else {
      if (audioRef.current) audioRef.current.pause();
      setPlaying(false);
    }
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
      setMessages((prev) => [...prev, { role: "assistant", content: "Something went wrong. Please try again or open a support ticket." }]);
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
            </button>
      {season && tracks.length > 0 && (
        <div
          ref={containerRef}
          style={pos.x !== null ? { left: pos.x, top: pos.y, position: "fixed", right: "auto", bottom: "auto" } : {}}
          className="fixed bottom-4 right-20 sm:right-24 z-40 flex flex-col items-end gap-1.5"
        >
            {musicOn && currentTrack && (
              <div
                onMouseDown={onDragStart}
                className="bg-[#121214] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-300 shadow-lg max-w-[200px] cursor-move select-none"
              >
                <p className="font-bold text-white truncate">{currentTrack.title}</p>
                <div className="flex items-center gap-2 mt-1.5">
                  <button onClick={togglePlay} className="text-zinc-400 hover:text-white">
                    {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>
                  <button onClick={nextTrack} className="text-zinc-400 hover:text-white">
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => setMuted((m) => !m)} className="text-zinc-400 hover:text-white">
                    {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={muted ? 0 : volume}
                    onChange={(e) => { setVolume(parseFloat(e.target.value)); setMuted(false); }}
                    className="w-16 h-1 accent-rose-500"
                  />
                </div>
              </div>
            )}
            <button
              onMouseDown={onDragStart}
              onClick={(e) => { if (!didDrag.current) toggleMusic(); didDrag.current = false; }}
              title="Drag to move, click to toggle music"
              className={`w-10 h-10 rounded-full shadow-lg flex items-center justify-center transition-all hover:scale-105 active:scale-95 cursor-move select-none ${musicOn ? "bg-rose-600 hover:bg-rose-500 text-white" : "bg-rose-600/80 hover:bg-rose-500 text-white"}`}
            >
              {musicOn ? <Music2 className="w-4 h-4" /> : <Music className="w-4 h-4" />}
            </button>
        </div>
      )}

      <button
        onClick={() => setOpen((v) => !v)}
        title="Website help chat"
        className="fixed bottom-4 right-4 sm:right-6 z-40 w-12 h-12 rounded-full bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/40 flex items-center justify-center transition-all hover:scale-105 active:scale-95 animate-pulse-ring"
      >
        {open ? <X className="w-5 h-5" /> : <MessageCircle className="w-5 h-5" />}
      </button>

      <audio ref={audioRef} onEnded={nextTrack} preload="none" />
    </>
  );
}
