import PlayerCard from "./PlayerCard";

const API = process.env.NEXT_PUBLIC_API_URL || "https://asrp-dashboard-api.onrender.com";

async function fetchProfile(id) {
  try {
    const r = await fetch(`${API}/api/public/player/${encodeURIComponent(id)}`, { next: { revalidate: 120 } });
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

export async function generateMetadata({ params }) {
  const p = await fetchProfile(params.id);
  const name = p?.username || "Player";
  const desc = p?.found
    ? `${name} — ${p.characters?.[0]?.name || "AKSRP player"} · ${p.vehicles?.length || 0} vehicle(s) · ${(p.licenses || []).filter((l) => l.valid).length} valid license(s) in Arkansas State Roleplay.`
    : "AKSRP player profile.";
  return {
    title: `${name} · AKSRP Player Profile`,
    description: desc,
    openGraph: { title: `${name} · AKSRP Player Profile`, description: desc, type: "profile" },
  };
}

export default async function PlayerPage({ params }) {
  const p = await fetchProfile(params.id);
  return <PlayerCard profile={p} id={params.id} />;
}
