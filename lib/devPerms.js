// Developer rank permissions (mirrors the API's PERMISSIONS catalog in
// middleware/auth.js). Full-access developers (no rank) get '*'.
export const DEV_PERMISSION_LABELS = {
  "section:dashboard": "Dashboard",
  "section:staff": "Staff Tools",
  "section:trainings": "Trainings",
  "section:highranks": "High Ranks",
  "section:management": "Management",
  "section:discord-staff": "Discord Staff",
  "section:administration": "Administration",
  "section:cad": "CAD",
  "section:court": "Court",
  "section:dossier": "Investigations",
  "section:play": "Play",
  "section:giveaways": "Giveaways",
  "section:appeals": "Appeals",
  "action:botcontrol": "Bot Control",
  "action:webcontrol": "Manage Web Control",
  "action:settings": "Core Settings",
  "action:infractions": "Infractions",
  "action:promotions": "Promotions",
  "action:loa": "LOA",
  "action:applications": "Applications",
  "action:marketplace": "Marketplace",
  "action:giveaways": "Giveaways",
  "action:discord": "Discord Actions",
  "action:blacklist": "Blacklists",
  "*": "Everything",
};

// Page path → the section permission it needs.
const PATH_SECTION = [
  ["/cad", "section:cad"], ["/licenses", "section:cad"], ["/businesses", "section:cad"],
  ["/court", "section:court"], ["/district-attorney", "section:court"], ["/investigations", "section:dossier"],
  ["/discord-staff", "section:discord-staff"], ["/high-ranks", "section:highranks"],
  ["/management", "section:management"], ["/administration", "section:administration"],
  ["/staff", "section:staff"], ["/my-staff", "section:staff"], ["/trainings", "section:trainings"],
  ["/play", "section:play"], ["/appeals", "section:appeals"], ["/giveaways", "section:giveaways"],
  ["/leaderboard", "section:dashboard"], ["/bank", "section:cad"], ["/map-history", "section:cad"],
];

export function devHas(perms, key) {
  if (!Array.isArray(perms)) return true; // not a developer - normal role rules apply
  return perms.includes("*") || perms.includes(key);
}

export function devCanVisitPath(perms, pathname) {
  if (!Array.isArray(perms)) return true;
  if (perms.includes("*")) return true;
  if (!pathname || pathname === "/") return devHas(perms, "section:dashboard");
  const hit = PATH_SECTION.find(([p]) => pathname === p || pathname.startsWith(p + "/"));
  return hit ? devHas(perms, hit[1]) : true;
}
