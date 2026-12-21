"use client";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, X, Send, LifeBuoy, Music, Music2, Play, Pause, SkipForward, Volume2, VolumeX, Shuffle } from "lucide-react";
import { apiFetch } from "@/lib/api";

// Global audio element that persists across component mount/unmount cycles.
let GLOBAL_AUDIO = null;
function getGlobalAudio() {
  if (typeof window === "undefined") return null;
  if (!GLOBAL_AUDIO) {
    GLOBAL_AUDIO = new Audio();
    GLOBAL_AUDIO.preload = "none";
  }
  return GLOBAL_AUDIO;
}

const QUICK_PROMPTS = ["I can't sign in", "How do appeals work?", "A page isn't loading"];

function seasonFor(date) {
  const m = date.getMonth() + 1, d = date.getDate();
  if ((m === 12 && d === 31) || (m === 1 && d === 1)) return "newyear";
  if ((m === 12 && d >= 1) || (m === 1 && d <= 6)) return "christmas";
  if (m === 10) return "halloween";

  if ((m === 6 && d >= 28) || (m === 7 && d <= 7)) return "july4";
  return null;
}

const TRACKS = {
  christmas: [
    { title: "All I Want for Christmas", src: "/music/christmas-all-i-want.mp3" },
    { title: "Deck the Halls", src: "/music/christmas-deck-the-halls.mp3" },
    { title: "Jingle Bells", src: "/music/christmas-jingle-bells.mp3" },
    { title: "Rockin' Around the Christmas Tree", src: "/music/christmas-rockin-around.mp3" },
    { title: "Last Christmas", src: "/music/christmas-last-christmas.mp3" },
    { title: "Mary, Did You Know?", src: "/music/christmas-mary-did-you-know.mp3" },
    { title: "Hallelujah", src: "/music/christmas-hallelujah.mp3" },
    { title: "God Rest Ye Merry Gentlemen", src: "/music/christmas-god-rest-ye.mp3" },
    { title: "Carol of the Bells", src: "/music/christmas-carol-of-the-bells.mp3" },
  ],
  halloween: [
    { title: "Halloween Waltz", src: "/music/halloween-waltz.mp3" },
    { title: "Halloween Music", src: "/music/halloween-music.mp3" },
  ],
  newyear: [
    { title: "Auld Lang Syne", src: "/music/newyear-auld-lang-syne.mp3" },
    { title: "Happy New Year", src: "/music/newyear-happy-new-year.mp3" },
  ],
  july4: [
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
  const [shuffleOn, setShuffleOn] = useState(false);
  const [shuffledOrder, setShuffledOrder] = useState([]);
  const [volume, setVolume] = useState(0.3);
  const [muted, setMuted] = useState(false);
  const audioRef = useRef(getGlobalAudio());
  const nextTrackRef = useRef(null);

  // Sync playing state with global audio on mount
  useEffect(() => {
    const audio = audioRef.current;
    if (audio && !audio.paused) {
      setPlaying(true);
      setMusicOn(true);
    }
  }, []);
  const musicOnRef = useRef(false);
  const playingRef = useRef(false);

  useEffect(() => { musicOnRef.current = musicOn; }, [musicOn]);
  useEffect(() => { playingRef.current = playing; }, [playing]);

  useEffect(() => {
    const update = () => {
      setSeason(seasonFor(new Date()));
      try { setMusicOn(localStorage.getItem("aksrp-pref-music") === "on"); } catch {}
      try { setShuffleOn(localStorage.getItem("aksrp-pref-shuffle") === "on"); } catch {}
    };
    update();
    window.addEventListener("aksrp-prefs-changed", update);
    const t = setInterval(update, 60 * 60 * 1000);

    // Resume playback when tab becomes visible again
    const onVisibility = () => {
      if (document.visibilityState === "visible" && musicOnRef.current && playingRef.current && audioRef.current) {
        audioRef.current.play().catch(() => {});
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => { window.removeEventListener("aksrp-prefs-changed", update); clearInterval(t); document.removeEventListener("visibilitychange", onVisibility); };
  }, []);

  const tracks = season ? (TRACKS[season] || []) : [];
  const currentTrack = tracks[trackIdx] || null;

  // Stop playback when season ends
  useEffect(() => {
    if (!season && audioRef.current) {
      audioRef.current.pause();
      setPlaying(false);
      setMusicOn(false);
      try { localStorage.setItem("aksrp-pref-music", "off"); } catch {}
    }
  }, [season]);

  // Generate shuffled order when shuffle is enabled or tracks change
  useEffect(() => {
    if (shuffleOn && tracks.length > 0 && shuffledOrder.length === 0) {
      const order = [...Array(tracks.length).keys()].sort(() => Math.random() - 0.5);
      setShuffledOrder(order);
    } else if (!shuffleOn) {
      setShuffledOrder([]);
    }
  }, [shuffleOn, season]);

  const toggleShuffle = () => {
    const next = !shuffleOn;
    setShuffleOn(next);
    try { localStorage.setItem("aksrp-pref-shuffle", next ? "on" : "off"); } catch {}
    if (next && tracks.length > 0) {
      const order = [...Array(tracks.length).keys()].sort(() => Math.random() - 0.5);
      setShuffledOrder(order);
      const idx = order[0];
      setTrackIdx(idx);
      const t = tracks[idx];
      if (t && audioRef.current) {
        audioRef.current.src = t.src;
        if (playing) audioRef.current.play().catch(() => {});
      }
    } else {
      setShuffledOrder([]);
    }
  };

  const nextTrack = () => {
    if (tracks.length === 0) return;
    let nextIdx;
    if (shuffleOn && shuffledOrder.length > 0) {
      const currentPos = shuffledOrder.indexOf(trackIdx);
      const nextPos = (currentPos + 1) % shuffledOrder.length;
      if (nextPos === 0) {
        const newOrder = [...Array(tracks.length).keys()].sort(() => Math.random() - 0.5);
        setShuffledOrder(newOrder);
        nextIdx = newOrder[0];
      } else {
        nextIdx = shuffledOrder[nextPos];
      }
    } else {
      nextIdx = (trackIdx + 1) % tracks.length;
    }
    setTrackIdx(nextIdx);
    setPlaying(true);
    const t = tracks[nextIdx];
    if (t && audioRef.current) {
      audioRef.current.src = t.src;
      audioRef.current.play().catch(() => {});
    }
  };

  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    if (!currentTrack || !audioRef.current) return;
    // Only change src if it's actually different
    if (!audioRef.current.src || !audioRef.current.src.includes(currentTrack.src)) {
      audioRef.current.src = currentTrack.src;
    }
    if (musicOn && playing && audioRef.current.paused) {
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

  // Keep nextTrackRef up to date on every render
  nextTrackRef.current = nextTrack;

  // Wire up ended listener once on the global audio element
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const handler = () => { if (nextTrackRef.current) nextTrackRef.current(); };
    audio.addEventListener('ended', handler);
    return () => audio.removeEventListener('ended', handler);
  }, []);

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
          </form>
        </div>
      )}

      <div className="fixed bottom-4 right-4 sm:right-6 z-40 flex flex-col items-end gap-2">
        {season && tracks.length > 0 && (
          <div className="flex flex-col items-end gap-1.5">
            {musicOn && currentTrack && (
              <div className="bg-[#121214] border border-zinc-800 rounded-xl px-3 py-2 text-xs text-zinc-300 shadow-lg max-w-[200px]">
                <p className="font-bold text-white truncate">{currentTrack.title}</p>
                <div className="flex items-center gap-2 mt-1.5">
                  <button onClick={togglePlay} className="text-zinc-400 hover:text-white">
                    {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>
                  <button onClick={nextTrack} className="text-zinc-400 hover:text-white">
                    <SkipForward className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={toggleShuffle} className={`text-zinc-400 hover:text-white ${shuffleOn ? "text-rose-400" : ""}`} title="Shuffle">
                    <Shuffle className="w-3.5 h-3.5" />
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
              onClick={toggleMusic}
              title={musicOn ? "Mute seasonal music" : "Play seasonal music"}
              className={`w-10 h-10 rounded-full shadow-lg flex items-center justify-center transition-all hover:scale-105 active:scale-95 ${musicOn ? "bg-rose-600 hover:bg-rose-500 text-white" : "bg-rose-600/80 hover:bg-rose-500 text-white"}`}
            >
              {musicOn ? <Music2 className="w-4 h-4" /> : <Music className="w-4 h-4" />}
            </button>
          </div>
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
