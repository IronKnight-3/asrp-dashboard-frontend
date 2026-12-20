"use client";
import { useEffect, useMemo, useState } from "react";

// Automatic seasonal decorations. Purely cosmetic: a fixed, click-through
// overlay plus a full-width banner, so it never blocks the dashboard.
//   Halloween    Oct 1  - Oct 31  drifting bats/pumpkins
//   Thanksgiving Nov 15 - Nov 30  falling leaves
//   Christmas    Dec 1  - Jan 6   snowfall rain + snow piling on top-row
//                cards/buttons (blows off on hover)
//   July 4th     Jun 28 - Jul 7   fireworks sparks in red/white/blue
// Users who picked "reduced motion" in Personal Settings get the banner
// but no falling particles.

function seasonFor(date) {
  const m = date.getMonth() + 1; // 1-12
  const d = date.getDate();
  if ((m === 12 && d === 31) || (m === 1 && d === 1)) return "newyear";
  if ((m === 12 && d >= 1) || (m === 1 && d <= 6)) return "christmas";
  if (m === 10) return "halloween";
  if (m === 11 && d >= 15) return "thanksgiving";
  if ((m === 6 && d >= 28) || (m === 7 && d <= 7)) return "july4";
  return null;
}

const CONFIG = {
  halloween: { banner: "🎃 Happy Halloween from Arkansas State Roleplay 👻", color: "#fdba74", count: 20, kind: "leaf", glyphs: ["🎃", "👻", "🦇", "🕸️", "💀"] },
  thanksgiving: { banner: "🍁 Happy Thanksgiving from Arkansas State Roleplay 🦃", color: "#fde68a", count: 22, kind: "leaf", glyphs: ["🍂", "🍁", "🦃"] },
  newyear: { banner: "🎆 Happy New Year from Arkansas State Roleplay 🥂", color: "#fde047", count: 60, kind: "spark", glyphs: [] },
  christmas: { banner: "🎄 Merry Christmas from Arkansas State Roleplay 🎁", color: "#fecdd3", count: 55, kind: "snow", glyphs: ["❄", "❅", "❆", "•"] },
  july4: { banner: "🎆 Happy 4th of July from Arkansas State Roleplay 🎇", color: "#dbeafe", count: 30, kind: "spark", glyphs: [] },
};

export default function SeasonalEffects() {
  const [season, setSeason] = useState(null);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const update = () => {
      const s = seasonFor(new Date());
      setSeason(s);
      try { document.documentElement.dataset.season = s || ""; } catch {}
      try { setReduced(localStorage.getItem("aksrp-pref-motion") === "reduced"); } catch {}
    };
    update();
    const t = setInterval(update, 60 * 60 * 1000);
    window.addEventListener("aksrp-prefs-changed", update);
    return () => { clearInterval(t); window.removeEventListener("aksrp-prefs-changed", update); };
  }, []);

  // Snow-rain: many small flakes falling from the top of the viewport.
  const particles = useMemo(() => {
    if (!season || reduced) return [];
    const cfg = CONFIG[season];
    let seed = 7;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    return Array.from({ length: cfg.count }, (_, i) => ({
      id: i,
      left: `${(rnd() * 100).toFixed(2)}%`,
      delay: `${(rnd() * 8).toFixed(2)}s`,
      duration: `${(6 + rnd() * 9).toFixed(2)}s`,
      drift: `${Math.round((rnd() - 0.5) * 140)}px`,
      size: `${8 + Math.round(rnd() * 10)}px`,
      glyph: cfg.glyphs.length ? cfg.glyphs[Math.floor(rnd() * cfg.glyphs.length)] : "",
      dx: `${Math.round((rnd() - 0.5) * 160)}px`,
      dy: `${Math.round(-40 - rnd() * 120)}px`,
      sparkColor: ["#ef4444", "#ffffff", "#3b82f6", "#fbbf24"][Math.floor(rnd() * 4)],
      top: `${(10 + rnd() * 80).toFixed(2)}%`,
    }));
  }, [season, reduced]);

  // Snow piles only on elements near the top of the viewport (top row).
  // Re-evaluate on scroll/resize so piles appear/disappear as you scroll.
  useEffect(() => {
    if (season !== "christmas" || reduced) return;
    const applyCaps = () => {
      try {
        const els = document.querySelectorAll(".card, button:not(.fixed)");
        els.forEach((el) => {
          const r = el.getBoundingClientRect();
          // "top row" = element's top is within ~160px of the viewport top
          if (r.top >= 0 && r.top < 160) el.classList.add("seasonal-snow-cap");
          else el.classList.remove("seasonal-snow-cap");
        });
      } catch {}
    };
    applyCaps();
    const onScroll = () => applyCaps();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    const t = setInterval(applyCaps, 1200);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      clearInterval(t);
    };
  }, [season, reduced]);

  if (!season) return null;
  const cfg = CONFIG[season];

  return (
    <>
      <div className="seasonal-banner" style={{ color: cfg.color }}>{cfg.banner}</div>
      <div className="seasonal-layer" aria-hidden="true">
        {cfg.kind === "snow" && particles.map((p) => (
          <span key={p.id} className="seasonal-snowflake" style={{ left: p.left, animationDelay: p.delay, animationDuration: p.duration, fontSize: p.size, ["--drift"]: p.drift }}>{p.glyph}</span>
        ))}
        {cfg.kind === "leaf" && particles.map((p) => (
          <span key={p.id} className="seasonal-leaf" style={{ left: p.left, animationDelay: p.delay, animationDuration: p.duration, fontSize: p.size, ["--drift"]: p.drift }}>{p.glyph}</span>
        ))}
        {cfg.kind === "spark" && particles.map((p) => (
          <span key={p.id} className="seasonal-spark" style={{ left: p.left, top: p.top, background: p.sparkColor, boxShadow: `0 0 8px ${p.sparkColor}`, animationDelay: p.delay, animationDuration: p.duration, ["--dx"]: p.dx, ["--dy"]: p.dy }} />
        ))}
      </div>
    </>
  );
}
