"use client";
import { useEffect, useRef, useState } from "react";
import { Music, Music2 } from "lucide-react";

// Faint, royalty-free Christmas music generated with the Web Audio API.
// No audio files are shipped, so there are no copyright/licensing issues.
// The melody is "Jingle Bells" (public domain, 1857). Playback only starts
// after the user clicks the toggle - browsers block autoplay anyway.
// Only active during the Christmas season.

function isChristmas() {
  const now = new Date();
  const m = now.getMonth() + 1, d = now.getDate();
  return (m === 12 && d >= 1) || (m === 1 && d <= 6);
}

// Jingle Bells melody (public domain) - note frequencies in Hz, durations
// in beats. A tiny, gentle arrangement: sine waves + soft low-pass.
const MELODY = [
  // "Jingle bells, jingle bells, jingle all the way"
  [659.25, 0.25], [659.25, 0.25], [659.25, 0.5], [659.25, 0.25], [659.25, 0.25], [659.25, 0.5],
  [659.25, 0.25], [783.99, 0.25], [523.25, 0.375], [587.33, 0.125], [659.25, 1],
  // "Oh what fun it is to ride in a one-horse open sleigh, hey!"
  [698.46, 0.25], [698.46, 0.25], [698.46, 0.375], [698.46, 0.125], [698.46, 0.25], [659.25, 0.25], [659.25, 0.25], [659.25, 0.125], [659.25, 0.125],
  [783.99, 0.25], [783.99, 0.25], [698.46, 0.25], [587.33, 0.25], [523.25, 1],
];

export default function SeasonalMusic() {
  const [enabled, setEnabled] = useState(false);
  const [playing, setPlaying] = useState(false);
  const ctxRef = useRef(null);
  const gainRef = useRef(null);
  const stopRef = useRef(null);

  useEffect(() => {
    if (!isChristmas()) return;
    try {
      const saved = localStorage.getItem("aksrp-pref-music");
      if (saved === "on") setEnabled(true);
    } catch {}
  }, []);

  useEffect(() => {
    if (!isChristmas()) return;
    if (!enabled) {
      if (stopRef.current) { stopRef.current(); stopRef.current = null; }
      setPlaying(false);
      return;
    }
    // Build audio context lazily (must be after user gesture in most browsers).
    if (!ctxRef.current) {
      try { ctxRef.current = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    }
    const ctx = ctxRef.current;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});

    const master = ctx.createGain();
    master.gain.value = 0.06; // faint
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1400;
    lp.connect(master);
    master.connect(ctx.destination);
    gainRef.current = master;

    let cancelled = false;
    let timer = null;
    const playLoop = () => {
      if (cancelled) return;
      const beat = 0.42; // seconds per beat
      let t = ctx.currentTime + 0.1;
      MELODY.forEach(([freq, dur]) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.9, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur * beat - 0.03);
        osc.connect(g).connect(lp);
        osc.start(t);
        osc.stop(t + dur * beat);
        t += dur * beat;
      });
      const total = MELODY.reduce((a, [, d]) => a + d, 0) * beat;
      timer = setTimeout(playLoop, (total + 1.2) * 1000);
    };
    playLoop();
    setPlaying(true);

    stopRef.current = () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      try { master.disconnect(); } catch {}
    };
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      try { master.disconnect(); } catch {}
    };
  }, [enabled]);

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    try { localStorage.setItem("aksrp-pref-music", next ? "on" : "off"); } catch {}
  };

  if (!isChristmas()) return null;

  return (
    <button
      onClick={toggle}
      title={enabled ? "Mute Christmas music" : "Play faint Christmas music"}
      className="fixed bottom-4 left-4 sm:left-6 z-40 w-10 h-10 rounded-full bg-rose-600/80 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/40 flex items-center justify-center transition-all hover:scale-105 active:scale-95 backdrop-blur"
    >
      {enabled ? <Music2 className="w-4 h-4" /> : <Music className="w-4 h-4" />}
    </button>
  );
}
