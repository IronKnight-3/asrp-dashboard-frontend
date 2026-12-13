import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "AKSRP player profile";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const API = process.env.NEXT_PUBLIC_API_URL || "https://asrp-dashboard-api.onrender.com";

export default async function Image({ params }) {
  let name = "AKSRP Player";
  let sub = "Arkansas State Roleplay";
  try {
    const r = await fetch(`${API}/api/public/player/${encodeURIComponent(params.id)}`);
    if (r.ok) {
      const p = await r.json();
      if (p?.username) name = p.username;
      const ch = p?.characters?.[0];
      if (ch) sub = `${ch.name}${ch.callsign ? ` · ${ch.callsign}` : ""}${ch.division ? ` · ${String(ch.division).toUpperCase()}` : ""} · ${p.vehicles?.length || 0} vehicle(s)`;
    }
  } catch {}
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: "64px", background: "#09090b", color: "#fff", fontFamily: "sans-serif" }}>
        <div style={{ width: "72px", height: "6px", borderRadius: "3px", background: "#f43f5e", marginBottom: "32px" }} />
        <div style={{ fontSize: "76px", fontWeight: 800, lineHeight: 1.05 }}>{name}</div>
        <div style={{ fontSize: "32px", color: "#a1a1aa", marginTop: "16px" }}>{sub}</div>
        <div style={{ fontSize: "22px", color: "#71717a", marginTop: "56px", letterSpacing: "4px" }}>ARKANSAS STATE ROLEPLAY</div>
      </div>
    ),
    size
  );
}
