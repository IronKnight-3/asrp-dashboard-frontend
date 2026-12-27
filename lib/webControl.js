// Web Control module catalog (mirrors the API's WEB_MODULES in
// aksrp-web-dash/api/index.js) + the frontend pathname → module map
// used for lock screens and sidebar hiding. The API enforces locks
// server-side; this map only drives the UI.
export const WEB_MODULES = [
  { key: "dashboard", label: "Dashboard", desc: "Home page stats & leaderboards" },
  { key: "staff", label: "Staff Tools", desc: "Staff tools, ER:LC players & punishments" },
  { key: "trainings", label: "Trainings", desc: "Training logs & sessions" },
  { key: "discord-staff", label: "Discord Staff", desc: "DS infractions, promotions & watchdog" },
  { key: "highranks", label: "High Ranks", desc: "High-rank reviews, tickets & feedback" },
  { key: "management", label: "Management", desc: "Management reviews, LOA, quotas & analytics" },
  { key: "administration", label: "Administration", desc: "Administration page & admin actions" },
  { key: "cad", label: "CAD", desc: "LEO/FD/DOT/Civilian CAD boards, MDT & civilian economy" },
  { key: "court", label: "Court", desc: "Court backlog & hearings" },
  { key: "dossier", label: "Investigations", desc: "Staff investigation files" },
  { key: "play", label: "Play", desc: "Member-facing Play pages & status data" },
  { key: "giveaways", label: "Giveaways", desc: "Giveaway listing & management" },
  { key: "appeals", label: "Appeals (public)", desc: "Public appeals & tracking" },
];

export function moduleLabel(key) {
  return WEB_MODULES.find((m) => m.key === key)?.label || key;
}

const PATH_MAP = [
  ["/cad", "cad"],
  ["/licenses", "cad"],
  ["/businesses", "cad"],
  ["/court", "court"], ["/district-attorney", "court"],
  ["/investigations", "dossier"],
  ["/discord-staff", "discord-staff"],
  ["/high-ranks", "highranks"],
  ["/management", "management"],
  ["/administration", "administration"],
  ["/staff", "staff"],
  ["/my-staff", "staff"],
  ["/trainings", "trainings"],
  ["/play", "play"],
  ["/appeals", "appeals"],
  ["/giveaways", "giveaways"],
  ["/leaderboard", "dashboard"],
];

export function moduleForPath(pathname) {
  if (!pathname) return null;
  if (pathname === "/") return "dashboard";
  for (const [prefix, key] of PATH_MAP) {
    if (pathname === prefix || pathname.startsWith(prefix + "/")) return key;
  }
  return null;
}
