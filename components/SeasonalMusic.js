"use client";
import { useEffect, useRef, useState } from "react";
import { Music, Music2 } from "lucide-react";

// Faint seasonal music generated with the Web Audio API. No audio files are
// shipped, so there are no copyright/licensing issues - every melody is
// public domain or a short original phrase. Playback only starts after the
// user enables it (browsers block autoplay); the toggle lives in Personal
// Settings (aksrp-pref-music) and as a small floating mute button.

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
  // Jingle Bells (1857, public domain)
  christmas: [
    [659.25, 1], [659.25, 1], [659.25, 2],
    [659.25, 1], [659.25, 1], [659.25, 2],
    [659.25, 1], [783.99, 1], [523.25, 1.5], [587.33, 0.5], [659.25, 4],
    [698.46, 1], [698.46, 1], [698.46, 1.5], [698.46, 0.5], [698.46, 1], [659.25, 1], [659.25, 1], [659.25, 0.5], [659.25, 0.5],
    [783.99, 1], [783.99, 1], [698.46, 1], [587.33, 1], [523.25, 4],
  ],
  // Original spooky minor phrase
  halloween: [
    [440, 2], [523.25, 1], [493.88, 1], [440, 3], [415.3, 3],
    [440, 2], [523.25, 1], [587.33, 1], [493.88, 4],
    [415.3, 2], [392, 1], [349.23, 1], [329.63, 4],
  ],
  // "Over the River and Through the Wood" (1844, public domain) - opening phrase
  thanksgiving: [
    [392, 1], [392, 1], [392, 2], [392, 1], [392, 1], [392, 2],
    [392, 1], [440, 1], [392, 1], [349.23, 1], [329.63, 4],
    [349.23, 1], [349.23, 1], [349.23, 2], [349.23, 1], [349.23, 1], [349.23, 2],
  ],
  // Auld Lang Syne (public domain, traditional)
  newyear: [
    [392, 2], [392, 1], [440, 1], [392, 1], [523.25, 1], [493.88, 4],
    [392, 2], [392, 1], [440, 1], [392, 1], [587.33, 1], [523.25, 4],
    [392, 2], [392, 1], [783.99, 1], [659.25, 1], [523.25, 1], [493.88, 1], [440, 4],
  ],
  // Yankee Doodle (public domain)
  july4: [
    [523.25, 1], [523.25, 1], [587.33, 1], [659.25, 1], [523.25, 1], [659.25, 1], [587.33, 1], [440, 3],
    [523.25, 1], [523.25, 1], [587.33, 1], [659.25, 1], [523.25, 2], [440, 2],
    [523.25, 1], [523.25, 1], [587.33, 1], [659.25, 1], [523.25, 1], [659.25, 1], [587.33, 1], [440, 3],
  ],
};

export default function SeasonalMusic() {
  const [season, setSeason] = useState(null);
  const [enabled, setEnabled] = useState(false);
  const ctxRef = useRef(null);
  const stopRef = useRef(null);

  useEffect(() => {
    const update = () => {
      setSeason(seasonFor(new Date()));
      try { setEnabled(localStorage.getItem("aksrp-pref-music") === "on"); } catch {}
    };
    update();
    window.addEventListener("aksrp-prefs-changed", update);
    const t = setInterval(update, 60 * 60 * 1000);
    return () => { window.removeEventListener("aksrp-prefs-changed", update); clearInterval(t); };
  }, []);

  useEffect(() => {
    if (!season || !enabled) {
      if (stopRef.current) { stopRef.current(); stopRef.current = null; }
      return;
    }
    if (!ctxRef.current) {
      try { ctxRef.current = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    }
    const ctx = ctxRef.current;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});

    const master = ctx.createGain();
    master.gain.value = 0.045; // faint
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
  }, [season, enabled]);

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    try { localStorage.setItem("aksrp-pref-music", next ? "on" : "off"); } catch {}
    window.dispatchEvent(new Event("aksrp-prefs-changed"));
  };

  if (!season) return null;

  return (
    <button
      onClick={toggle}
      title={enabled ? "Mute seasonal music" : "Play faint seasonal music"}
      className="fixed bottom-4 left-4 sm:left-6 z-40 w-10 h-10 rounded-full bg-rose-600/80 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/40 flex items-center justify-center transition-all hover:scale-105 active:scale-95 backdrop-blur"
    >
      {enabled ? <Music2 className="w-4 h-4" /> : <Music className="w-4 h-4" />}
    </button>
  );
}
