// Single source of truth for staff tiers on the frontend.
// Mirrors TEAM_ROLES in asrp-dashboard-api/middleware/auth.js, which in turn
// mirrors the bot's rank.js tier order (ownership > management >
// internal_affairs > administration > moderation). Keep all three in sync —
// if you add a tier to the bot's rank.js, add it here AND in the API.

export const ROLE_ORDER = ["ownership", "management", "internal_affairs", "administration", "moderation"];

export const STAFF_ROLES = ROLE_ORDER;

export const MGMT_ROLES = ["management", "ownership"];

// "High Rank+" — everyone above plain Moderation. These tiers can edit/void
// punishments and approve BOLOs (API enforces this via BAN_ROLES; this list
// only controls whether the buttons are shown).
export const HIGH_RANK_ROLES = ["administration", "internal_affairs", "management", "ownership"];

export const ROLE_LABELS = {
  ownership: "Ownership",
  management: "Management",
  internal_affairs: "Internal Affairs",
  administration: "Administration",
  moderation: "Moderation",
};

export const isHighRank = (role) => HIGH_RANK_ROLES.includes(role);
export const isMgmt = (role) => MGMT_ROLES.includes(role);
export const isStaff = (role) => STAFF_ROLES.includes(role);
