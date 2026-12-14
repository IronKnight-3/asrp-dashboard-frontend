"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Play, Square, Pause, CalendarOff, Search, Send, Shield, Check, X, FileWarning, Server, Users, Clock, Pencil, Trash2, Info, Save, Gamepad2, RefreshCw, ExternalLink, Navigation, Skull, Lock, Gavel, MoreVertical, Target, Flag, ShieldAlert, Paperclip, BookOpen, Wrench, Scale, MapPin, Mic } from "lucide-react";
import { apiFetch } from "@/lib/api";
import HandbookSection from "@/components/HandbookSection";
import ZoomMap from "@/components/ZoomMap";
import AppealInfractionSelect from "@/components/AppealInfractionSelect";
import { notify, confirmAction, promptAction } from "@/lib/dialog";
import { useRealtime } from "@/lib/realtime";
import { isHighRank } from "@/lib/roles";

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";

// Searchable voice transcripts: spoken CAD-dispatch traffic the bot
// transcribed while joined to a VC (kind=speech) + voice-channel text
// chat (kind=voicechat), written by the bot, kept 30 days.
function VcTranscriptsSection() {
  const [q, setQ] = useState("");
  const [userId, setUserId] = useState("");
  const [entries, setEntries] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const load = () => {
    setLoading(true);
    const p = new URLSearchParams({ limit: "100" });
    if (q.trim()) p.set("q", q.trim());
    if (userId.trim()) p.set("userId", userId.trim());
    apiFetch(`/api/vc-transcripts?${p}`).then((r) => r.json()).then((d) => { if (!d.error) { setEntries(d.entries || []); setTotal(d.total || 0); } }).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(() => { const t = setTimeout(load, 350); return () => clearTimeout(t); }, [q, userId]);
  useEffect(() => { const iv = setInterval(load, 60000); return () => clearInterval(iv); }, [q, userId]);
  useRealtime(["vc-transcripts"], load);
  return (
    <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-1 flex-wrap gap-2">
        <h2 className="text-sm font-bold text-white flex items-center gap-2"><Mic className="w-4 h-4 text-rose-400" /> VC Transcripts <span className="text-zinc-500 font-normal">({total} matching)</span></h2>
        <button onClick={load} title="Refresh transcripts" className="p-1.5 rounded-lg bg-zinc-800/70 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors"><RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /></button>
      </div>
      <p className="text-zinc-500 text-xs mb-3">Spoken CAD-dispatch traffic the bot heard while joined to a voice channel, plus voice-channel text chat. Kept 30 days. Search by word or phrase, or filter by Discord user ID.</p>
      <div className="flex gap-2 flex-wrap mb-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search transcripts…" className={`${INPUT} pl-9`} />
        </div>
        <input value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="Discord user ID" className={`${INPUT} w-44`} />
      </div>
      {entries.length === 0 ? (
        <p className="text-zinc-500 text-xs py-6 text-center">{loading ? "Loading transcripts…" : "No transcripts match. Spoken lines are captured only while the bot is joined to a voice channel for dispatch."}</p>
      ) : (
        <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
          {entries.map((e) => (
            <div key={e._id} className="bg-black/40 border border-white/5 rounded-xl px-3 py-2.5">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className={`text-[10px] font-bold uppercase rounded-full border px-1.5 py-0.5 ${e.kind === "speech" ? "bg-rose-500/15 text-rose-300 border-rose-500/30" : "bg-zinc-700/40 text-zinc-300 border-zinc-600/60"}`}>{e.kind === "speech" ? "Spoken" : "VC chat"}</span>
                <span className="text-zinc-500 text-[11px]">{new Date(e.createdAt).toLocaleString()}</span>
                {(e.channelName || e.channelId) && <span className="text-zinc-400 text-[11px]"># {e.channelName || e.channelId}</span>}
                {e.userId && <span className="text-zinc-500 text-[11px] font-mono">user {e.userId}</span>}
              </div>
              <p className="text-zinc-200 text-sm break-words">{e.text}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Official ER:LC postals map (api.erlc.gg, 5355x5355 - same backdrop as the
// CAD live map) + coord transform for the Players In-Game live-location
// popup. LocationX/LocationZ are absolute pixels on that image (origin
// top-left), not centred ±2677.5 - see cad/page.js.
const ERLC_MAP_SRC = process.env.NEXT_PUBLIC_CAD_MAP_URL || "https://api.erlc.gg/maps/fall_postals.png";
const ERLC_MAP_SIZE = 5355;
const playerXY = (p) => ({
  x: Math.min(800, Math.max(0, (Number(p.x) / ERLC_MAP_SIZE) * 800)),
  y: Math.min(500, Math.max(0, (Number(p.z) / ERLC_MAP_SIZE) * 500)),
});
const hasCoords = (p) => !!(p && p.x != null && p.z != null && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.z)));
// Path-trail points (server map samples + live positions appended
// while the popup is open), oldest first, pruned to the last 10 min.
const mergeTrail = (a, b) => {
  const all = [...(a || []), ...(b || [])]
    .filter((p) => p && Number.isFinite(Number(p.x)) && Number.isFinite(Number(p.z)) && !(Number(p.x) === 0 && Number(p.z) === 0))
    .sort((p, q) => new Date(p.at) - new Date(q.at));
  const cutoff = Date.now() - 10 * 60000;
  const out = [];
  for (const p of all) {
    if (new Date(p.at).getTime() < cutoff) continue;
    const last = out[out.length - 1];
    if (last && Math.abs(Number(p.x) - Number(last.x)) < 1 && Math.abs(Number(p.z) - Number(last.z)) < 1) continue;
    out.push({ x: Number(p.x), z: Number(p.z), at: p.at });
  }
  return out.slice(-80);
};
// Shrink an evidence screenshot to a shareable data URL (max 1280px).
const fileToDataUrl = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    try {
      const scale = Math.min(1, 1280 / Math.max(img.width || 1, img.height || 1));
      const cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.round(img.width * scale)); cv.height = Math.max(1, Math.round(img.height * scale));
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      resolve(cv.toDataURL("image/jpeg", 0.82));
    } catch (e) { URL.revokeObjectURL(url); reject(e); }
  };
  img.onerror = (e) => { URL.revokeObjectURL(url); reject(e); };
  img.src = url;
});
// Road-following trail routing: the ER:LC postals image is CORS-open,
// so we trace its gray road network into a coarse grid once (cached
// for the page session) and A*-route between trail samples along
// roads. Segments with no sane road route (off-road/teleport jumps)
// stay straight so they stand out as evidence.
const ROAD_G = 200, ROAD_DS = 1071;
let _roadGrid = null, _roadGridPromise = null;
function loadRoadGrid(mapSrc) {
  if (_roadGrid) return Promise.resolve(_roadGrid);
  if (_roadGridPromise) return _roadGridPromise;
  _roadGridPromise = new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const cv = document.createElement("canvas");
          cv.width = ROAD_DS; cv.height = ROAD_DS;
          const ctx = cv.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, ROAD_DS, ROAD_DS);
          const data = ctx.getImageData(0, 0, ROAD_DS, ROAD_DS).data;
          const CELL = ROAD_DS / ROAD_G;
          // Pavement on the fall postal map is neutral gray around lum
          // 95-150; terrain greens/browns are darker or warmer, water
          // saturated. (A wider lum band matched most of the terrain.)
          const isRoadPx = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), lum = (r + g + b) / 3; return (mx - mn) < 20 && lum >= 95 && lum <= 150; };
          const grid = new Uint8Array(ROAD_G * ROAD_G);
          const frac = new Float32Array(ROAD_G * ROAD_G);
          for (let cy = 0; cy < ROAD_G; cy++) for (let cx = 0; cx < ROAD_G; cx++) {
            let hit = 0, tot = 0;
            for (let y = Math.floor(cy * CELL); y < (cy + 1) * CELL && y < ROAD_DS; y++) for (let x = Math.floor(cx * CELL); x < (cx + 1) * CELL && x < ROAD_DS; x++) {
              tot++; const i = (y * ROAD_DS + x) * 4;
              if (isRoadPx(data[i], data[i + 1], data[i + 2])) hit++;
            }
            grid[cy * ROAD_G + cx] = tot && hit / tot >= 0.30 ? 1 : 0;
            frac[cy * ROAD_G + cx] = tot ? hit / tot : 0;
          }
          // Drop tiny specks (dirt patches/noise) so routes don't cut
          // across isolated field blobs; real roads form one network.
          {
            const seen = new Uint8Array(ROAD_G * ROAD_G);
            const pruned = new Uint8Array(ROAD_G * ROAD_G);
            for (let s = 0; s < grid.length; s++) {
              if (!grid[s] || seen[s]) continue;
              const stack = [s]; seen[s] = 1; const cells = [];
              while (stack.length) {
                const k = stack.pop(); cells.push(k);
                const px = k % ROAD_G, py = Math.floor(k / ROAD_G);
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
                  const nx = px + dx, ny = py + dy;
                  if (nx < 0 || ny < 0 || nx >= ROAD_G || ny >= ROAD_G) continue;
                  const nk = ny * ROAD_G + nx;
                  if (grid[nk] && !seen[nk]) { seen[nk] = 1; stack.push(nk); }
                }
              }
              if (cells.length >= 12) for (const k of cells) pruned[k] = 1;
            }
            grid.set(pruned);
          }
          const dil = Uint8Array.from(grid);
          for (let y = 0; y < ROAD_G; y++) for (let x = 0; x < ROAD_G; x++) {
            if (dil[y * ROAD_G + x]) continue;
            let near = false;
            for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < ROAD_G && ny < ROAD_G && grid[ny * ROAD_G + nx]) { near = true; break; } }
            if (near) dil[y * ROAD_G + x] = 1;
          }
          _roadGrid = { g: dil, f: frac };
          resolve(_roadGrid);
        } catch { resolve(null); }
      };
      img.onerror = () => resolve(null);
      img.src = mapSrc;
    } catch { resolve(null); }
  });
  return _roadGridPromise;
}
function nearestRoadCell(grid, wx, wz, maxR) {
  const cellW = ERLC_MAP_SIZE / ROAD_G;
  // True nearest road cell (by euclidean distance), searching outward
  // in rings - first-hit in scan order could snap many cells away.
  const fx = wx / cellW - 0.5, fy = wz / cellW - 0.5;
  const cx = Math.round(fx), cy = Math.round(fy);
  for (let r = 0; r <= maxR; r++) {
    let best = null, bd = Infinity;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= ROAD_G || ny >= ROAD_G || !grid[ny * ROAD_G + nx]) continue;
      const d = (nx - fx) ** 2 + (ny - fy) ** 2;
      if (d < bd) { bd = d; best = [nx, ny]; }
    }
    if (best) return best;
  }
  return null;
}
function astarRoad(grid, fracA, a, b) {
  const G = ROAD_G, hk = (x, y) => y * G + x;
  const gScore = new Map([[hk(a[0], a[1]), 0]]), came = new Map(), open = new Map([[hk(a[0], a[1]), Math.hypot(a[0] - b[0], a[1] - b[1])]]);
  let iter = 0;
  while (open.size && iter++ < 60000) {
    let ck = null, cv = Infinity;
    for (const [k, v] of open) if (v < cv) { cv = v; ck = k; }
    const cx = ck % G, cy = Math.floor(ck / G);
    if (cx === b[0] && cy === b[1]) { const path = [[cx, cy]]; let k = ck; while (came.has(k)) { k = came.get(k); path.push([k % G, Math.floor(k / G)]); } return path.reverse(); }
    open.delete(ck);
    const cg = gScore.get(ck);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= G || ny >= G || !grid[ny * G + nx]) continue;
      // Prefer strongly-paved cells (real pavement fraction near 1);
      // marginal cells (dry grass, lots) cost up to 3x per step.
      const w = (dx && dy ? 1.4142 : 1) * (1 + 2 * (1 - Math.min(1, fracA[ny * G + nx])));
      const nk = hk(nx, ny), ng = cg + w;
      if (ng < (gScore.get(nk) ?? Infinity)) { gScore.set(nk, ng); came.set(nk, ck); open.set(nk, ng + Math.hypot(nx - b[0], ny - b[1])); }
    }
  }
  return null;
}
function roadPathForSegment(road, p, q) {
  const grid = road.g, fracA = road.f;
  const cellW = ERLC_MAP_SIZE / ROAD_G;
  const a = nearestRoadCell(grid, Number(p.x), Number(p.z), 14), b = nearestRoadCell(grid, Number(q.x), Number(q.z), 14);
  if (!a || !b) return null;
  const path = astarRoad(grid, fracA, a, b);
  if (!path || path.length < 2) return null;
  let len = 0;
  for (let i = 1; i < path.length; i++) len += Math.hypot((path[i][0] - path[i - 1][0]) * cellW, (path[i][1] - path[i - 1][1]) * cellW);
  const straight = Math.hypot(Number(q.x) - Number(p.x), Number(q.z) - Number(p.z));
  // Reject only implausible detours (teleport/off-road jumps); genuine
  // winding road routes legitimately reach ~1.5x the straight line.
  if (!straight || len / straight > 1.75) return null;
  // Greedy line-of-sight smoothing, but a shortcut may only cross
  // strongly-paved cells - never marginal grass/lot cells.
  const passable = (cx, cy) => cx >= 0 && cy >= 0 && cx < ROAD_G && cy < ROAD_G && grid[cy * ROAD_G + cx] && fracA[cy * ROAD_G + cx] >= 0.45;
  const los = (i, j) => {
    const [x1, y1] = path[i], [x2, y2] = path[j];
    const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 2));
    for (let s = 0; s <= steps; s++) { const t = s / steps; if (!passable(Math.round(x1 + (x2 - x1) * t), Math.round(y1 + (y2 - y1) * t))) return false; }
    return true;
  };
  const keep = [0];
  for (let i = 0; i < path.length - 1;) { let j = path.length - 1; while (j > i + 1 && !los(i, j)) j--; keep.push(j); i = j; }
  const toXY = ([cx, cy]) => [(((cx + 0.5) * cellW) / ERLC_MAP_SIZE) * 800, (((cy + 0.5) * cellW) / ERLC_MAP_SIZE) * 500];
  return [[(Number(p.x) / ERLC_MAP_SIZE) * 800, (Number(p.z) / ERLC_MAP_SIZE) * 500], ...keep.map((idx) => toXY(path[idx])), [(Number(q.x) / ERLC_MAP_SIZE) * 800, (Number(q.z) / ERLC_MAP_SIZE) * 500]];
}

// AppealInfractionSelect is shared with the Discord Staff page - see
// components/AppealInfractionSelect.js.

export default function StaffPage() {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [shift, setShift] = useState(null);
  const [dutyList, setDutyList] = useState([]);
  const [logs, setLogs] = useState([]);
  const [bolos, setBolos] = useState([]);
  const [erlcStats, setErlcStats] = useState(null);
  const [players, setPlayers] = useState([]);
  const [playersOnline, setPlayersOnline] = useState(null);
  const [playersError, setPlayersError] = useState(null);

  const [playerSearch, setPlayerSearch] = useState("");
  const [playerResults, setPlayerResults] = useState([]);
  const [playerSearching, setPlayerSearching] = useState(false);
  const [punishView, setPunishView] = useState(null);
  const [quota, setQuota] = useState(null);
  const [playerMenu, setPlayerMenu] = useState(null);
  const [locPlayer, setLocPlayer] = useState(null); // { name, rid } - live-location popup target
  const [locData, setLocData] = useState(null); // { player, lastPlayer, others, at, online }
  const [locTrail, setLocTrail] = useState([]); // recent path points [{x,z,at}] for the map trail
  const [locRoadGrid, setLocRoadGrid] = useState(null);
  const [locSegments, setLocSegments] = useState([]); // road-routed trail segments [{pts, road}]
  const [locImgOk, setLocImgOk] = useState(true);
  const [appealOpen, setAppealOpen] = useState(false);
  const [appealData, setAppealData] = useState(null);
  const [appealForm, setAppealForm] = useState({ infractionId: "", reason: "" });
  const [appealBusy, setAppealBusy] = useState(false);
  const [discordAppealData, setDiscordAppealData] = useState(null);
  const [discordAppealForm, setDiscordAppealForm] = useState({ infractionId: "", reason: "" });
  const [discordAppealBusy, setDiscordAppealBusy] = useState(false);
  const loadAppeals = async () => {
    try {
      const r = await apiFetch("/api/staff/infraction-appeals");
      const d = await r.json();
      if (r.ok) setAppealData(d);
    } catch {}
    try {
      const r2 = await apiFetch("/api/staff/discord-infraction-appeals");
      const d2 = await r2.json();
      if (r2.ok) setDiscordAppealData(d2);
    } catch {}
  };
  // Keep the appeal pickers + own-appeal statuses fresh without a
  // manual refresh (realtime ping + slow polling backstop).
  useRealtime(["infractions"], () => { loadAppeals(); });
  useEffect(() => { const t = setInterval(() => loadAppeals(), 60000); return () => clearInterval(t); }, []);
  const submitDiscordAppeal = async () => {
    setDiscordAppealBusy(true);
    try {
      const r = await apiFetch("/api/staff/discord-infraction-appeals", { method: "POST", body: JSON.stringify({ infractionId: discordAppealForm.infractionId, reason: discordAppealForm.reason }) });
      const d = await r.json();
      if (d.success) { notify("Appeal submitted - Discord Staff high ranks or Management will review it on the dashboard.", "success"); setDiscordAppealForm({ infractionId: "", reason: "" }); loadAppeals(); }
      else notify(d.error || "Could not submit appeal", "error");
    } catch (e) { notify(e.message || "Could not submit appeal", "error"); }
    finally { setDiscordAppealBusy(false); }
  };
  const submitAppeal = async () => {
    setAppealBusy(true);
    try {
      const r = await apiFetch("/api/staff/infraction-appeals", { method: "POST", body: JSON.stringify({ infractionId: appealForm.infractionId, reason: appealForm.reason }) });
      const d = await r.json();
      if (d.success) { notify("Appeal submitted - Management will review it.", "success"); setAppealForm({ infractionId: "", reason: "" }); loadAppeals(); }
      else notify(d.error || "Could not submit appeal", "error");
    } catch (e) { notify(e.message, "error"); }
    finally { setAppealBusy(false); }
  };
  const [punishTarget, setPunishTarget] = useState(null);
  const [quickPunish, setQuickPunish] = useState({ action: "warn", reason: "" });
  const [punishEvidence, setPunishEvidence] = useState([]); // optional evidence data URLs for quick punish
  const [punishTab, setPunishTab] = useState("punishments");
  const [timelineView, setTimelineView] = useState(null); // {loading,error,events,counts}
  const [notesView, setNotesView] = useState(null); // {loading,error,items}
  const [noteDraft, setNoteDraft] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);
  const [reports, setReports] = useState([]);
  const [watchdogAlerts, setWatchdogAlerts] = useState([]);
  const [watchdogBusy, setWatchdogBusy] = useState(null);
  const [reportDialog, setReportDialog] = useState(null);
  const [reportForm, setReportForm] = useState({ punishmentType: "warning", reason: "" });
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("punish");

  // Deep-links (/staff#handbook etc.): Next.js swaps #hash via
  // pushState (no hashchange event), so also poll.
  const [showHandbook, setShowHandbook] = useState(false);
  useEffect(() => {
    let last = null;
    const applyHash = (raw, force) => {
      const h = String(raw ?? (window.location.hash || "").replace("#", ""));
      if (!force && h === last) return;
      last = h;
      // Handbook lives in its own page-level sub-tab (Staff Tools |
      // Handbook), NOT in the Create Log tabs. #punish/#bolo pick the
      // Create Log tab; any other/no hash returns to the tools view.
      setShowHandbook(h === "handbook");
      if (h === "punish" || h === "bolo") setTab(h);
    };
    const fromEvent = (e) => applyHash(e?.detail, true);
    const poll = () => applyHash();
    applyHash();
    const iv = setInterval(poll, 300);
    window.addEventListener("hashchange", poll);
    window.addEventListener("pageshow", poll);
    window.addEventListener("aksrp:nav-hash", fromEvent);
    return () => { clearInterval(iv); window.removeEventListener("hashchange", poll); window.removeEventListener("pageshow", poll); window.removeEventListener("aksrp:nav-hash", fromEvent); };
  }, []);
  const [form, setForm] = useState({ user: "", reason: "", action: "warn" });
  const [boloForm, setBoloForm] = useState({ user: "", reason: "" });
  const [loading, setLoading] = useState(false);

  // Modals for High Rank actions
  const [editingLog, setEditingLog] = useState(null);
  const [editReason, setEditReason] = useState("");
  const [viewingLog, setViewingLog] = useState(null);

  // High Rank+ (above Moderation): can edit/void punishments + approve BOLOs.
  // This never fired before because /api/auth/me returned no role at all.
  const hasAdminAccess = isHighRank(role);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((data) => {
      setUser(data.user); setRole(data.role);
      if (isHighRank(data.role)) fetchBolos();
    }).catch(() => {});
    fetchShift(); fetchDuty(); fetchLogs(); fetchErlcStats(); fetchPlayers(); fetchQuota(); fetchReports(); fetchWatchdog();
    const i = setInterval(() => { fetchShift(); fetchQuota(); fetchErlcStats(); }, 15000);
    const pi = setInterval(() => { fetchPlayers(); fetchReports(); fetchWatchdog(); fetchLogs(); fetchBolos(); }, 30000);
    const wi = setInterval(fetchWatchdog, 15000);
    const di = setInterval(fetchDuty, 30000);
    const onFocus = () => { fetchWatchdog(); fetchReports(); fetchBolos(); };
    window.addEventListener("focus", onFocus);
    return () => { clearInterval(i); clearInterval(pi); clearInterval(di); clearInterval(wi); window.removeEventListener("focus", onFocus); };
  }, []);

  const fetchShift = () => apiFetch('/api/staff/shift/me').then((r) => r.json()).then((d) => setShift(d.shift)).catch(() => {});
  const fetchDuty = () => apiFetch('/api/shifts/on-duty').then((r) => r.json()).then((d) => setDutyList(Array.isArray(d) ? d : [])).catch(() => {});
  const fetchQuota = () => apiFetch('/api/staff/quota/me').then((r) => r.json()).then((d) => { if (d && !d.error) setQuota(d); }).catch(() => {});
  const fmtDur = (m) => { const v = Math.max(0, Math.round(m || 0)); return v >= 60 ? `${Math.floor(v / 60)}h ${v % 60 ? `${v % 60}m` : ""}`.trim() : `${v}m`; };
  const openPlayerMenu = (x, y, name, robloxId) => {
    const width = 228, height = 260;
    setPlayerMenu({ x: Math.max(8, Math.min(x, window.innerWidth - width - 8)), y: Math.max(8, Math.min(y, window.innerHeight - height - 8)), name, robloxId: robloxId || null });
  };
  // Anyone-search (in-game or offline) behind the Players search bar:
  // matches live players, linked accounts and punishment-log names.
  useEffect(() => {
    const q = playerSearch.trim();
    if (q.length < 2) { setPlayerResults([]); setPlayerSearching(false); return; }
    setPlayerSearching(true);
    let cancelled = false;
    const t = setTimeout(() => {
      apiFetch(`/api/erlc/player-search?q=${encodeURIComponent(q)}`).then((r) => r.json()).then((d) => { if (!cancelled) setPlayerResults(Array.isArray(d.results) ? d.results : []); }).catch(() => { if (!cancelled) setPlayerResults([]); }).finally(() => { if (!cancelled) setPlayerSearching(false); });
    }, 400);
    return () => { cancelled = true; clearTimeout(t); };
  }, [playerSearch]);
  const openPunishView = (username, robloxId) => {
    setPlayerMenu(null);
    setPunishTab("punishments");
    setTimelineView(null);
    setNotesView(null);
    setNoteDraft("");
    setPunishView({ username, robloxId: robloxId || null, loading: true, error: null, items: [], total: 0, counts: {} });
    const qs = new URLSearchParams();
    if (username) qs.set("username", username);
    if (robloxId) qs.set("robloxId", String(robloxId));
    apiFetch(`/api/erlc/player-punishments?${qs}`).then((r) => r.json()).then((d) => {
      if (d?.error) { setPunishView((v) => (v ? { ...v, loading: false, error: d.error } : v)); return; }
      setPunishView((v) => (v ? { ...v, loading: false, items: d.punishments || [], total: d.total || 0, counts: d.counts || {}, username: d.username || v.username, robloxId: d.robloxId || v.robloxId } : v));
    }).catch(() => setPunishView((v) => (v ? { ...v, loading: false, error: "Could not load punishments." } : v)));
  };
  const loadTimeline = () => {
    if (!punishView || timelineView?.loading) return;
    setTimelineView({ loading: true, error: null, events: [], counts: {} });
    const qs = new URLSearchParams();
    if (punishView.username) qs.set("username", punishView.username);
    if (punishView.robloxId) qs.set("robloxId", String(punishView.robloxId));
    apiFetch(`/api/erlc/player-timeline?${qs}`).then((r) => r.json()).then((d) => {
      if (d?.error) { setTimelineView({ loading: false, error: d.error, events: [], counts: {} }); return; }
      setTimelineView({ loading: false, error: null, events: d.events || [], counts: d.counts || {} });
    }).catch(() => setTimelineView({ loading: false, error: "Could not load timeline.", events: [], counts: {} }));
  };
  const loadNotes = () => {
    if (!punishView || notesView?.loading) return;
    setNotesView({ loading: true, error: null, items: [] });
    const qs = new URLSearchParams();
    if (punishView.username) qs.set("username", punishView.username);
    if (punishView.robloxId) qs.set("robloxId", String(punishView.robloxId));
    apiFetch(`/api/erlc/player-notes?${qs}`).then((r) => r.json()).then((d) => {
      if (d?.error) { setNotesView({ loading: false, error: d.error, items: [] }); return; }
      setNotesView({ loading: false, error: null, items: d.notes || [] });
    }).catch(() => setNotesView({ loading: false, error: "Could not load notes.", items: [] }));
  };
  const addNote = async () => {
    const text = noteDraft.trim();
    if (!text || !punishView) return;
    setNoteSaving(true);
    try {
      const r = await apiFetch("/api/erlc/player-notes", { method: "POST", body: JSON.stringify({ username: punishView.username, robloxId: punishView.robloxId, note: text }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) notify(d.error || "Could not save note.", "error");
      else { setNoteDraft(""); setNotesView((v) => ({ loading: false, error: null, items: [d.note, ...(v?.items || [])] })); }
    } catch { notify("Could not save note.", "error"); }
    setNoteSaving(false);
  };
  const deleteNote = async (id) => {
    try {
      const r = await apiFetch(`/api/erlc/player-notes/${id}`, { method: "DELETE" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { notify(d.error || "Could not delete note.", "error"); return; }
      setNotesView((v) => (v ? { ...v, items: v.items.filter((n) => n._id !== id) } : v));
    } catch { notify("Could not delete note.", "error"); }
  };
  const switchPunishTab = (tab) => {
    setPunishTab(tab);
    if (tab === "timeline" && !timelineView) loadTimeline();
    if (tab === "notes" && !notesView) loadNotes();
  };
  useEffect(() => {
    if (!playerMenu && !punishTarget) return;
    const onKey = (e) => { if (e.key === "Escape") { setPlayerMenu(null); setPunishTarget(null); setPunishView(null); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playerMenu, punishTarget, punishView]);
  const runPlayerAction = async (action, username) => {
    setPlayerMenu(null);
    if (action === "kill" || action === "jail") {
      if (!(await confirmAction({ title: `${action === "kill" ? "Kill" : "Jail"} ${username}?`, message: `Send the ER:LC :${action} command to ${username} in-game? This is logged in the punishment logs.`, confirmText: action === "kill" ? "Kill player" : "Jail player", danger: true }))) return;
    }
    try {
      const res = await apiFetch('/api/erlc/player-action', { method: "POST", body: JSON.stringify({ action, username }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success) { notify(`${action === "teleport" ? "Teleport" : action === "kill" ? "Kill" : "Jail"} command sent to ${d.robloxUsername || username}.`); fetchLogs(); fetchPlayers(); }
      else notify(d.error || "Action failed", "error");
    } catch (err) { notify(err.message, "error"); }
  };
  const submitQuickPunish = async (e) => {
    e.preventDefault();
    if (!punishTarget || !quickPunish.reason.trim()) { notify("A reason is required.", "error"); return; }
    setLoading(true);
    try {
      const res = await apiFetch('/api/erlc/punish', { method: "POST", body: JSON.stringify({ targetUsername: punishTarget, action: quickPunish.action, reason: quickPunish.reason.trim(), evidenceUrls: punishEvidence.map((ev) => ev.url) }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success) { notify(`Player ${{ warn: "warned", kick: "kicked", ban: "banned" }[quickPunish.action] || quickPunish.action}.`); setPunishTarget(null); setQuickPunish({ action: "warn", reason: "" }); setPunishEvidence([]); fetchLogs(); fetchPlayers(); }
      else notify(d.error || "Failed to punish player", "error");
    } catch (err) { notify(err.message, "error"); }
    setLoading(false);
  };
  const fetchLogs = () => apiFetch('/api/erlc/punishments').then((r) => r.json()).then((d) => setLogs(Array.isArray(d) ? d : [])).catch(() => {});
  const fetchReports = () => apiFetch('/api/staff/player-reports').then((r) => r.json()).then((d) => { if (Array.isArray(d?.reports)) setReports(d.reports); }).catch(() => {});
  const fetchWatchdog = () => apiFetch('/api/watchdog').then((r) => r.json()).then((d) => { if (Array.isArray(d)) setWatchdogAlerts(d); }).catch(() => {});
  const actWatchdog = async (alert, action) => {
    const verb = { warn: "Warn", kick: "Kick", ban: "Ban", dismiss: "Dismiss" }[action];
    const past = { warn: "warned", kick: "kicked", ban: "banned" }[action];
    if (action !== "dismiss" && !(await confirmAction({ title: `${verb} ${alert.targetUsername}?`, message: `Watchdog alert (${alert.alertType || "Alert"}): ${alert.aiReason || "No reason given."}`, confirmText: verb, danger: action === "ban" }))) return;
    setWatchdogBusy(`${alert._id}-${action}`);
    try {
      const r = await apiFetch(`/api/watchdog/${alert._id}/action`, { method: "POST", body: JSON.stringify({ action }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { notify(d.error || "Couldn’t do that - alert left pending.", "error"); setWatchdogBusy(null); return; }
      setWatchdogAlerts((list) => list.filter((a) => a._id !== alert._id));
      notify(action === "dismiss" ? "Watchdog alert dismissed." : `${alert.targetUsername} ${past} via watchdog alert.`);
    } catch { notify("Watchdog action failed.", "error"); }
    setWatchdogBusy(null);
  };
  const submitReportDecision = async (e) => {
    e.preventDefault();
    if (!reportDialog || !reportForm.reason.trim()) { notify("A reason is required.", "error"); return; }
    setLoading(true);
    try {
      const mode = reportDialog.mode;
      const body = mode === "approve" ? { punishmentType: reportForm.punishmentType, reason: reportForm.reason.trim() } : { reason: reportForm.reason.trim() };
      const res = await apiFetch(`/api/staff/player-reports/${reportDialog.report._id}/${mode}`, { method: "POST", body: JSON.stringify(body) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.success) {
        notify(mode === "approve" ? "Report approved - punishment applied and submitter notified." : "Report denied - submitter notified.");
        setReportDialog(null); fetchReports(); fetchLogs();
      } else notify(d.error || "Action failed", "error");
    } catch (err) { notify(err.message, "error"); }
    setLoading(false);
  };
  const fetchBolos = () => apiFetch('/api/management/bolo/pending').then((r) => r.json()).then((d) => { if (Array.isArray(d)) setBolos(d); }).catch(() => {});
  const fetchErlcStats = () => apiFetch('/api/admin/session/status').then((r) => r.json()).then(setErlcStats).catch(() => {});
  const fetchPlayers = () => apiFetch('/api/erlc/players').then((r) => r.json()).then((d) => {
    const list = Array.isArray(d.players) ? d.players : [];
    setPlayers(list);
    setPlayersOnline(d.isOnline !== false);
    setPlayersError(d.error || null);
    // Avatars (p.avatarUrl) are resolved by the API server-side -
    // thumbnails.roblox.com sends no CORS headers, so the old browser-
    // side fetch always failed silently and rows showed letter tiles.
  }).catch(() => {});

  // Live updates for the ops sections (Players In-Game, Watchdog
  // Alerts, Player Reports, Pending BOLOs, Recent Logs): the API
  // pushes a ping within seconds of any change; the 30s poll above
  // remains as a backstop if the socket drops.
  useRealtime(["staff-ops"], () => { fetchPlayers(); fetchReports(); fetchWatchdog(); fetchLogs(); fetchBolos(); });

  const openLocPopup = (name, rid) => {
    setPlayerMenu(null);
    const seed = players.find((p) => (rid && String(p.robloxId || p.roblox_id || p.id || "") === String(rid)) || String(p.username || p.player || p.name || "").toLowerCase() === String(name || "").toLowerCase());
    setLocData({ player: seed || null, lastPlayer: seed || null, others: players, at: Date.now(), online: true });
    setLocTrail([]);
    setLocPlayer({ name, rid: rid || null });
  };

  // Road network for trail routing, traced from the map image once.
  useEffect(() => {
    if (!locPlayer) return;
    let alive = true;
    loadRoadGrid(ERLC_MAP_SRC).then((g) => { if (alive && g) setLocRoadGrid(g); });
    return () => { alive = false; };
  }, [locPlayer]);
  // Route each trail segment along roads when the grid is ready;
  // segments without a sane road route stay straight (jump evidence).
  useEffect(() => {
    if (!locTrail || locTrail.length < 2 || !locRoadGrid) { setLocSegments([]); return; }
    const segs = [];
    for (let i = 1; i < locTrail.length; i++) {
      const p = locTrail[i - 1], q = locTrail[i];
      const rp = roadPathForSegment(locRoadGrid, p, q);
      if (rp) segs.push({ pts: rp, road: true });
      else segs.push({ pts: [[(Number(p.x) / ERLC_MAP_SIZE) * 800, (Number(p.z) / ERLC_MAP_SIZE) * 500], [(Number(q.x) / ERLC_MAP_SIZE) * 800, (Number(q.z) / ERLC_MAP_SIZE) * 500]], road: false });
    }
    setLocSegments(segs);
  }, [locTrail, locRoadGrid]);

  // Live-location popup sync: re-pull the in-game player list every 15s
  // while open and re-pin the marker to the player's fresh ER:LC coords.
  useEffect(() => {
    if (!locPlayer) return;
    let alive = true;
    const unameOf = (p) => String(p.username || p.player || p.name || "").toLowerCase();
    const load = () => apiFetch("/api/erlc/players").then((r) => r.json()).then((d) => {
      if (!alive) return;
      const list = Array.isArray(d.players) ? d.players : [];
      const me = list.find((p) => locPlayer.rid && String(p.robloxId || p.roblox_id || p.id || "") === String(locPlayer.rid)) || list.find((p) => unameOf(p) === String(locPlayer.name).toLowerCase());
      setLocData((prev) => ({ player: me || null, lastPlayer: me || prev?.lastPlayer || null, others: list, at: Date.now(), online: d.isOnline !== false }));
      if (me && hasCoords(me)) setLocTrail((prev) => mergeTrail(prev, [{ x: me.x, z: me.z, at: new Date().toISOString() }]));
    }).catch(() => {});
    apiFetch(`/api/erlc/player-trail?username=${encodeURIComponent(locPlayer.name)}&minutes=10`).then((r) => r.json()).then((d) => { if (alive && Array.isArray(d.points)) setLocTrail((prev) => mergeTrail(prev, d.points)); }).catch(() => {});
    load();
    const iv = setInterval(load, 15000);
    return () => { alive = false; clearInterval(iv); };
  }, [locPlayer]);

  const shiftAction = async (a) => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/staff/shift/${a}`, { method: "POST" });
      const d = await res.json().catch(() => ({}));
      if (a === "end" && d.remainingOpen > 0) notify("Shift still shows open after ending - give it a moment and refresh; if it persists, use Administration → force-end.", "error");
    }
    catch (err) { notify(err.message, "error"); }
    finally { await fetchShift(); fetchDuty(); fetchQuota(); setLoading(false); }
  };

  const submitPunish = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      const res = await apiFetch('/api/erlc/punish', { method: "POST", body: JSON.stringify({ targetUsername: form.user, action: form.action, reason: form.reason }) });
      const data = await res.json();
      if (data.success) { setForm({ user: "", reason: "", action: "warn" }); fetchLogs(); notify("Punishment logged!"); } 
      else notify(`Error: ${data.error}`);
    } catch (err) { notify(err.message, "error"); }
    setLoading(false);
  };

  const submitBolo = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      const res = await apiFetch('/api/erlc/bolo', { method: "POST", body: JSON.stringify({ targetUsername: boloForm.user, reason: boloForm.reason }) });
      const data = await res.json();
      if (data.success) { setBoloForm({ user: "", reason: "" }); fetchLogs(); if (hasAdminAccess) fetchBolos(); notify("BOLO created!"); } 
      else notify(`Error: ${data.error}`);
    } catch (err) { notify(err.message, "error"); }
    setLoading(false);
  };

  const boloAction = async (punishmentId, action) => {
    setLoading(true);
    try {
      const res = await apiFetch(`/api/management/bolo/${punishmentId}/${action}`, { method: "POST" });
      const data = await res.json();
      if (data.success) { fetchBolos(); fetchLogs(); notify(`BOLO ${action}d!`); } 
      else notify(`Error: ${data.error}`);
    } catch (err) { notify(err.message, "error"); }
    setLoading(false);
  };

  const requestStaffHelp = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/staff/request', { method: 'POST' });
      const data = await res.json();
      if (data.success) notify("Staff request sent!");
      else notify(`Error: ${data.error}`);
    } catch (err) { notify(err.message, "error"); }
    setLoading(false);
  };

  // ─── HIGH RANK ACTIONS ───
  const handleEditSave = async () => {
    if (!editingLog) return;
    setLoading(true);
    try {
      const res = await apiFetch(`/api/erlc/punishments/${editingLog._id}`, {
        // Reason only - never force status:'active' (that would silently
        // activate a pending BOLO when its reason is edited).
        method: 'PATCH', body: JSON.stringify({ reason: editReason })
      });
      const data = await res.json();
      if (data.success) { fetchLogs(); setEditingLog(null); } else notify(data.error, "error");
    } catch (err) { notify(err.message, "error"); }
    setLoading(false);
  };

  const handleVoid = async (log) => {
    const isActiveBan = log?.type === 'ban' && log?.status === 'active';
    const who = log?.robloxUsername || log?.targetUsername || 'this player';
    if (!(await confirmAction({
      title: "Void this punishment?",
      message: isActiveBan
        ? `This cannot be undone. The record will be permanently voided AND ${who} will be unbanned in ER:LC.`
        : "This cannot be undone - the record will be permanently voided.",
      confirmText: isActiveBan ? "Void & unban" : "Void",
      danger: true,
    }))) return;
    setLoading(true);
    try {
      const res = await apiFetch(`/api/erlc/punishments/${log._id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        fetchLogs();
        if (data.unbanned) notify(`Punishment voided - ${who} unbanned in ER:LC.`, "success");
        else if (data.otherActiveBan) notify(`Punishment voided - ${who} stays banned: another active ban remains.`);
        else if (data.unbanError) notify(`Punishment voided, but the ER:LC unban failed: ${data.unbanError}`, "error");
        else notify("Punishment voided.");
      } else notify(data.error, "error");
    } catch (err) { notify(err.message, "error"); }
    setLoading(false);
  };

  const filtered = (Array.isArray(logs) ? logs : []).filter((l) => (l.robloxUsername || l.targetUsername || "").toLowerCase().includes(search.toLowerCase()));
  const onDuty = shift && shift.status === "active";
  const onBreak = shift && shift.status === "break";

  return (
    <div className="space-y-6">
      {/* ER:LC Bar */}
      {erlcStats && (
        <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-5 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Server className="w-5 h-5 text-rose-500" />
            <h3 className="text-white font-bold text-lg">ER:LC Status</h3>
            <span className={`px-2.5 py-1 rounded-md text-xs font-bold uppercase border ${erlcStats.isOnline || erlcStats.players > 0 ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border-rose-500/20"}`}>
              {erlcStats.isOnline || erlcStats.players > 0 ? "Online" : "Offline"}
            </span>
          </div>
          <div className="flex gap-6">
            <div className="text-center"><p className="text-zinc-500 text-xs uppercase font-bold">Players</p><p className="text-white font-bold">{erlcStats.players}/{erlcStats.maxPlayers}</p></div>
            <div className="text-center"><p className="text-zinc-500 text-xs uppercase font-bold">Queue</p><p className="text-white font-bold">{erlcStats.queue}</p></div>
            <div className="text-center"><p className="text-zinc-500 text-xs uppercase font-bold">Staff</p><p className="text-white font-bold">{erlcStats.staffInGame ?? erlcStats.staff}</p></div>
            <div className="text-center"><p className="text-zinc-500 text-xs uppercase font-bold">Join Code</p><p className="text-rose-400 font-bold font-mono tracking-wider">{erlcStats.joinCode}</p></div>
          </div>
        </div>
      )}

      {/* Page sub-tabs */}
      <div className="flex gap-1.5 flex-wrap">
        <Link href="/staff" onClick={() => setShowHandbook(false)} className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all active:scale-[0.97] inline-flex items-center gap-1.5 cursor-pointer ${!showHandbook ? "bg-rose-600 text-white border-rose-600 shadow-lg shadow-rose-900/30" : "bg-white/5 hover:bg-white/10 text-zinc-300 border-white/10"}`}><Wrench className="w-3.5 h-3.5" /> Staff Tools</Link>
        <Link href="/staff#handbook" onClick={() => setShowHandbook(true)} className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all active:scale-[0.97] inline-flex items-center gap-1.5 cursor-pointer ${showHandbook ? "bg-rose-600 text-white border-rose-600 shadow-lg shadow-rose-900/30" : "bg-white/5 hover:bg-white/10 text-zinc-300 border-white/10"}`}><BookOpen className="w-3.5 h-3.5" /> Handbook</Link>
      </div>

      {showHandbook ? (
        <HandbookSection area="staff" heading="Staff Handbook" description="Staff handbooks - created and edited by Administration, readable by all staff." flush />
      ) : (
      <>
      <div className="grid grid-cols-1 xl:grid-cols-[300px_1fr_340px] gap-6 items-start">
        {/* LEFT COLUMN */}
        <div className="space-y-6">
          {/* Profile */}
          <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-5 flex items-center gap-4">
            {user?.avatar ? (
              <img src={`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`} className="w-14 h-14 rounded-xl border-2 border-zinc-800 shadow-lg" alt="" />
            ) : (
              <div className="w-14 h-14 rounded-xl bg-zinc-800 flex items-center justify-center font-bold text-xl text-zinc-400 border border-zinc-700">{user?.username?.[0].toUpperCase()}</div>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-white font-bold text-lg truncate">{user?.global_name || user?.username}</p>
              <span className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider mt-1 ${onDuty ? "text-emerald-400" : onBreak ? "text-amber-400" : "text-zinc-500"}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${onDuty ? "bg-emerald-400 animate-pulse" : onBreak ? "bg-amber-400" : "bg-zinc-600"}`} /> 
                {onDuty ? "On Duty" : onBreak ? "On Break" : "Offline"}
              </span>
            </div>
          </div>

          {/* Shift Controls */}
          <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-5">
            <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest mb-4">Shift Controls</p>
            {!shift && (
              <button onClick={() => shiftAction("start")} disabled={loading} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-3 rounded-xl font-bold text-sm transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-emerald-900/20 disabled:opacity-50">
                Start Shift
              </button>
            )}
            {onDuty && (
              <div className="flex gap-3">
                <button onClick={() => shiftAction("pause")} disabled={loading} className="flex-1 bg-amber-600/20 hover:bg-amber-600 text-amber-400 hover:text-white border border-amber-600/30 py-2.5 rounded-xl font-bold text-sm transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2">
                  <Pause className="w-4 h-4" /> Break
                </button>
                <button onClick={() => shiftAction("end")} disabled={loading} className="flex-1 bg-rose-600/20 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-600/30 py-2.5 rounded-xl font-bold text-sm transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2 shadow-lg shadow-rose-900/20">
                  <Square className="w-4 h-4" /> End
                </button>
              </div>
            )}
            {onBreak && (
              <button onClick={() => shiftAction("resume")} disabled={loading} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-3 rounded-xl font-bold text-sm transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/20">
                <Play className="w-4 h-4" /> Resume
              </button>
            )}
          </div>

          {/* Weekly Quota */}
          {quota && (
            <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-5">
              <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest mb-3 flex items-center gap-2"><Target className="w-3.5 h-3.5 text-rose-400" /> Weekly Quota</p>
              {quota.exempt || quota.onLoa ? (
                <>
                  <div className="h-3 rounded-full bg-zinc-800 overflow-hidden"><div className="h-full bg-emerald-500" style={{ width: "100%" }} /></div>
                  <p className="text-emerald-300 text-sm font-bold mt-2.5">{quota.onLoa ? "On LOA - quota paused" : "Quota exempt"}</p>
                  <p className="text-zinc-500 text-[11px] mt-0.5">{fmtDur(quota.workedMinutes)} worked this week</p>
                </>
              ) : (
                <>
                  <div className="h-3 rounded-full bg-zinc-800 overflow-hidden">
                    <div className={`h-full transition-all duration-500 ${quota.percent >= 100 ? "bg-emerald-500" : quota.percent >= 50 ? "bg-amber-400" : "bg-rose-500"}`} style={{ width: `${Math.min(100, quota.percent)}%` }} />
                  </div>
                  <div className="flex items-baseline justify-between mt-2.5">
                    <p className="text-white text-sm font-bold">{fmtDur(quota.workedMinutes)} <span className="text-zinc-500 font-normal">/ {fmtDur(quota.targetMinutes)}</span></p>
                    <p className={`text-sm font-extrabold ${quota.percent >= 100 ? "text-emerald-400" : "text-zinc-300"}`}>{quota.rawPercent}%</p>
                  </div>
                  <p className="text-zinc-500 text-[11px] mt-0.5">{quota.percent >= 100 ? "Quota met for this week" : `${fmtDur(Math.max(0, quota.targetMinutes - quota.workedMinutes))} to go · week resets Sunday`}</p>
                </>
              )}
            </div>
          )}

          {/* On Duty Now */}
          <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-5">
            <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest mb-4">On Duty Now ({dutyList.length})</p>
            {dutyList.length === 0 ? (
              <p className="text-zinc-500 text-sm italic">Nobody is on duty right now.</p>
            ) : (
              <div className="space-y-2">
                {dutyList.map((s) => {
                  const mine = user && s.userId === user.id;
                  const mins = s.startedAt ? Math.max(0, Math.floor((Date.now() - new Date(s.startedAt).getTime()) / 60000)) : 0;
                  return (
                    <div key={s._id} className={`flex items-center gap-3 bg-zinc-900 border rounded-xl px-3 py-2 ${mine ? "border-emerald-500/40" : "border-zinc-800"}`}>
                      {s.avatarUrl ? <img src={s.avatarUrl} alt="" className="w-8 h-8 rounded-full shrink-0" /> : <div className="w-8 h-8 rounded-full bg-zinc-800 shrink-0" />}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-white truncate">{s.username || s.userId}{mine && <span className="text-emerald-400 text-xs font-bold"> (You)</span>}</p>
                        <p className="text-[11px] text-zinc-500">{mins}m on duty{s.type ? ` · ${s.type}` : ""}</p>
                      </div>
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${s.status === "active" ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
                      <span className={`text-[10px] font-extrabold uppercase tracking-wider shrink-0 ${s.status === "active" ? "text-emerald-300" : "text-amber-300"}`}>{s.status === "active" ? "On Duty" : "On Break"}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Toolbox */}
          <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-5">
            <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest mb-4">Toolbox</p>
            <div className="space-y-2">
              <Link href="/staff/loa" className="flex items-center gap-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white px-4 py-3 rounded-xl text-sm font-bold transition-all border border-zinc-800">
                <CalendarOff className="w-4 h-4 text-emerald-400" /> Manage LOA
              </Link>
              <button onClick={() => { setAppealOpen(true); loadAppeals(); }} className="flex items-center gap-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white px-4 py-3 rounded-xl text-sm font-bold transition-all border border-zinc-800 w-full">
                <Scale className="w-4 h-4 text-amber-400" /> Appeal an Infraction
              </button>
              {appealOpen && (
                <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setAppealOpen(false)}>
                  <div className="bg-[#18181b] border border-zinc-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-start justify-between mb-1">
                      <h3 className="text-white text-lg font-bold">Appeal an infraction</h3>
                      <button onClick={() => setAppealOpen(false)} className="text-zinc-500 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
                    </div>
                    <p className="text-zinc-500 text-xs leading-relaxed mb-4">Pick one of your infractions and explain why it should be lifted. Appeals open <b className="text-zinc-300">{appealData?.appealMinDays === 0 ? "immediately" : `${appealData?.appealMinDays ?? 14} day${(appealData?.appealMinDays ?? 14) === 1 ? "" : "s"} after`}</b> the infraction was issued and go to Management - approving lifts it, denying leaves it as-is.</p>
                    {!appealData ? <p className="text-zinc-500 text-sm italic">Loading your infractions...</p> : (<>
                      <label className="text-zinc-400 text-xs font-bold block mb-2">Infraction</label>
                      {appealData.infractions.length === 0 ? <p className="text-zinc-500 text-sm italic mb-4">You have no active infractions to appeal.</p> : (
                        <AppealInfractionSelect options={appealData.infractions} value={appealForm.infractionId} pendingIds={new Set(appealData.appeals.filter((a) => a.status === "pending").map((a) => String(a.infractionId)))} onChange={(id) => setAppealForm({ ...appealForm, infractionId: id })} />
                      )}
                      <label className="text-zinc-400 text-xs font-bold block mb-2">Why should this be appealed?</label>
                      <textarea value={appealForm.reason} onChange={(e) => setAppealForm({ ...appealForm, reason: e.target.value })} rows={4} placeholder="Explain the circumstances - what happened, what's changed since, why it should be lifted..." className={`${INPUT} mb-4`} />
                      <button disabled={appealBusy || !appealForm.infractionId || appealForm.reason.trim().length < 10} onClick={submitAppeal} className="w-full bg-amber-600 hover:bg-amber-500 text-white py-3 rounded-xl font-bold transition-all disabled:opacity-40">{appealBusy ? "Submitting..." : "Submit appeal to Management"}</button>
                      {appealData.appeals.length > 0 && (
                        <div className="mt-6">
                          <p className="text-zinc-400 text-xs font-bold uppercase tracking-widest mb-3">Your appeals</p>
                          <div className="space-y-2">
                            {appealData.appeals.map((a) => (
                              <div key={a._id} className="bg-[#09090b] border border-zinc-800 rounded-xl p-3">
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <span className="text-white text-sm font-bold">Case #{a.caseNumber}</span>
                                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${a.status === "pending" ? "bg-amber-500/10 text-amber-400 border-amber-500/25" : a.status === "approved" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25" : "bg-rose-500/10 text-rose-400 border-rose-500/25"}`}>{a.status}</span>
                                </div>
                                <p className="text-zinc-400 text-xs line-clamp-2">{a.reason}</p>
                                <p className="text-zinc-600 text-[10px] mt-1">{new Date(a.createdAt).toLocaleString()}{a.reviewReason ? ` · Reviewer note: ${a.reviewReason}` : ""}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="mt-6 pt-5 border-t border-zinc-800">
                        <p className="text-white text-sm font-bold mb-1">Discord staff infractions</p>
                        <p className="text-zinc-500 text-xs leading-relaxed mb-4">Appeals for Discord Staff cases stay on the dashboard only - nothing is posted to Discord. Same {discordAppealData?.appealMinDays === 0 ? "immediate" : `${discordAppealData?.appealMinDays ?? 14}-day`} wait and review by Discord Staff high ranks or Management.</p>
                        {!discordAppealData ? <p className="text-zinc-500 text-sm italic">Loading your Discord infractions...</p> : (<>
                          <label className="text-zinc-400 text-xs font-bold block mb-2">Discord infraction</label>
                          {discordAppealData.infractions.length === 0 ? <p className="text-zinc-500 text-sm italic mb-4">You have no active Discord staff infractions.</p> : (
                            <AppealInfractionSelect options={discordAppealData.infractions} value={discordAppealForm.infractionId} pendingIds={new Set(discordAppealData.appeals.filter((a) => a.status === "pending").map((a) => String(a.infractionId)))} onChange={(id) => setDiscordAppealForm({ ...discordAppealForm, infractionId: id })} />
                          )}
                          <label className="text-zinc-400 text-xs font-bold block mb-2">Why should this be appealed?</label>
                          <textarea value={discordAppealForm.reason} onChange={(e) => setDiscordAppealForm({ ...discordAppealForm, reason: e.target.value })} rows={4} placeholder="Explain the circumstances - what happened, what's changed since, why it should be lifted..." className={`${INPUT} mb-4`} />
                          <button disabled={discordAppealBusy || !discordAppealForm.infractionId || discordAppealForm.reason.trim().length < 10} onClick={submitDiscordAppeal} className="w-full bg-amber-600 hover:bg-amber-500 text-white py-3 rounded-xl font-bold transition-all disabled:opacity-40">{discordAppealBusy ? "Submitting..." : "Submit Discord appeal"}</button>
                          {discordAppealData.appeals.length > 0 && (
                            <div className="mt-6">
                              <p className="text-zinc-400 text-xs font-bold uppercase tracking-widest mb-3">Your Discord appeals</p>
                              <div className="space-y-2">
                                {discordAppealData.appeals.map((a) => (
                                  <div key={a._id} className="bg-[#09090b] border border-zinc-800 rounded-xl p-3">
                                    <div className="flex items-center justify-between gap-2 mb-1">
                                      <span className="text-white text-sm font-bold">DC-{a.caseNumber}</span>
                                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${a.status === "pending" ? "bg-amber-500/10 text-amber-400 border-amber-500/25" : a.status === "approved" ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/25" : "bg-rose-500/10 text-rose-400 border-rose-500/25"}`}>{a.status}</span>
                                    </div>
                                    <p className="text-zinc-400 text-xs line-clamp-2">{a.reason}</p>
                                    <p className="text-zinc-600 text-[10px] mt-1">{new Date(a.createdAt).toLocaleString()}{a.reviewReason ? ` · Reviewer note: ${a.reviewReason}` : ""}</p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </>)}
                      </div>
                    </>)}
                  </div>
                </div>
              )}
              {hasAdminAccess && (
                <button onClick={requestStaffHelp} disabled={loading} className="flex items-center gap-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white px-4 py-3 rounded-xl text-sm font-bold transition-all w-full border border-zinc-800">
                  <Send className="w-4 h-4 text-blue-400" /> {loading ? "Sending..." : "Request Staff Help"}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* MIDDLE COLUMN */}
        <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-6">
          <h2 className="text-xl font-bold text-white mb-5">Create Log</h2>
          <div className="flex gap-2 mb-6 bg-[#09090b] p-1.5 rounded-xl w-fit border border-zinc-800/50">
            <button onClick={() => setTab("punish")} className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${tab === "punish" ? "bg-rose-600 text-white shadow-lg shadow-rose-900/30" : "text-zinc-400 hover:text-white"}`}>Punishment</button>
            <button onClick={() => setTab("bolo")} className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${tab === "bolo" ? "bg-amber-600 text-white shadow-lg shadow-amber-900/30" : "text-zinc-400 hover:text-white"}`}>BOLO</button>
          </div>

          {tab === "punish" && (
            <form onSubmit={submitPunish} className="space-y-5">
              <div>
                <label className="text-zinc-400 text-sm font-bold mb-2 block">Roblox Username</label>
                <input value={form.user} onChange={(e) => setForm({ ...form, user: e.target.value })} placeholder="Enter username" required className={INPUT} />
              </div>
              <div>
                <label className="text-zinc-400 text-sm font-bold mb-2 block">Action Type</label>
                <div className="flex gap-2">
                  {["warn", "kick", "ban"].map((t) => (
                    <button type="button" key={t} onClick={() => setForm({ ...form, action: t })} className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition-all ${form.action === t ? "bg-rose-600 text-white shadow-lg shadow-rose-900/30 scale-[1.02]" : "bg-[#09090b] text-zinc-400 border border-zinc-800 hover:bg-zinc-800"}`}>
                      {t.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-zinc-400 text-sm font-bold mb-2 block">Reason</label>
                <textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} required placeholder="Reason for punishment..." className={`${INPUT} h-32`} />
              </div>
              <button type="submit" disabled={loading} className="w-full bg-rose-600 hover:bg-rose-500 text-white py-3.5 rounded-xl font-bold transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-rose-900/20 disabled:opacity-50">
                {loading ? "Logging..." : "Submit Punishment"}
              </button>
            </form>
          )}

          {tab === "bolo" && (
            <form onSubmit={submitBolo} className="space-y-5">
              <div>
                <label className="text-zinc-400 text-sm font-bold mb-2 block">Target Username</label>
                <input value={boloForm.user} onChange={(e) => setBoloForm({ ...boloForm, user: e.target.value })} placeholder="Enter username" required className={INPUT} />
              </div>
              <div>
                <label className="text-zinc-400 text-sm font-bold mb-2 block">Reason</label>
                <textarea value={boloForm.reason} onChange={(e) => setBoloForm({ ...boloForm, reason: e.target.value })} required placeholder="Why should this player be banned?" className={`${INPUT} h-32`} />
              </div>
              <button type="submit" disabled={loading} className="w-full bg-amber-600 hover:bg-amber-500 text-white py-3.5 rounded-xl font-bold transition-all hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-amber-900/20 disabled:opacity-50">
                {loading ? "Submitting..." : "Create BOLO"}
              </button>
            </form>
          )}

        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-6">
          {hasAdminAccess && (
            <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-5">
              <h2 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
                <FileWarning className="w-4 h-4 text-amber-500" /> Pending BOLOs ({bolos.length})
              </h2>
              <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                {bolos.length === 0 ? (
                  <p className="text-zinc-500 text-sm italic py-4 text-center">No pending BOLOs.</p>
                ) : bolos.map((b) => (
                  <div key={b._id} className="bg-[#09090b] p-4 rounded-xl border border-zinc-800">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-white text-sm font-bold">{b.robloxUsername}</span>
                      <span className="text-amber-500 text-[10px] font-bold uppercase tracking-widest bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded">Pending</span>
                    </div>
                    <p className="text-zinc-400 text-xs mb-3 line-clamp-2">{b.reason}</p>
                    <div className="flex gap-2">
                      <button onClick={() => boloAction(b.punishmentId, "approve")} disabled={loading} className="flex-1 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white py-2 rounded-lg text-xs font-bold transition-all border border-emerald-600/30 flex items-center justify-center gap-1">
                        <Check className="w-3 h-3" /> Approve
                      </button>
                      <button onClick={() => boloAction(b.punishmentId, "deny")} disabled={loading} className="flex-1 bg-rose-600/20 hover:bg-rose-600 text-rose-400 hover:text-white py-2 rounded-lg text-xs font-bold transition-all border border-rose-600/30 flex items-center justify-center gap-1">
                        <X className="w-3 h-3" /> Deny
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* VC Transcripts (searchable spoken dispatch + voice chat, 30-day retention) */}
          <VcTranscriptsSection />

          {/* Watchdog Alerts (bot watchdog queue - RDM + inappropriate-avatar flags) */}
          <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-white flex items-center gap-2"><ShieldAlert className="w-4 h-4 text-rose-400" /> Watchdog Alerts <span className="text-zinc-500 font-normal">({watchdogAlerts.length} pending)</span></h2>
              <button onClick={fetchWatchdog} title="Refresh watchdog alerts" className="p-1.5 rounded-lg bg-zinc-800/70 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors"><RefreshCw className="w-3.5 h-3.5" /></button>
            </div>
            {watchdogAlerts.length === 0 ? (
              <p className="text-zinc-500 text-sm italic">No pending watchdog alerts.</p>
            ) : (
              <div className="space-y-2">
                {watchdogAlerts.map((a) => (
                  <div key={a._id} className="bg-[#09090b] border border-zinc-800 rounded-xl p-3">
                    <div className="flex items-start justify-between gap-2">
                      <a href={`https://www.roblox.com/users/${a.targetRobloxId}/profile`} target="_blank" rel="noopener noreferrer" className="text-sm font-bold text-white hover:text-rose-300 truncate">{a.targetUsername}</a>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider shrink-0 px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20">{a.alertType || "Watchdog"}</span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">{a.aiReason}</p>
                    {a.suggestedPunishment && <p className="text-[11px] font-bold text-amber-300 mt-1">Suggested: {a.suggestedPunishment}{typeof a.repeatWindowCount === "number" && a.repeatWindowCount > 0 ? ` · alert #${a.repeatWindowCount + 1} in 7 days` : ""}</p>}
                    <p className="text-[11px] font-bold mt-1">{a.messageId ? <span className="text-emerald-400">Posted to Discord</span> : <span className="text-amber-300">Not posted to Discord (database only) - check the bot console for the [Watchdog] delivery error</span>}</p>
                    {a.alertType === "Suspected Teleport" && (
                      <button onClick={() => openLocPopup(a.targetUsername, a.targetRobloxId)} className="mt-2 w-full flex items-center justify-center gap-1.5 text-xs font-bold px-2 py-1.5 rounded-lg bg-sky-500/15 text-sky-300 border border-sky-500/25 hover:bg-sky-500/25 transition-colors cursor-pointer">
                        <MapPin className="w-3.5 h-3.5" /> View movement trail
                      </button>
                    )}
                    <p className="text-zinc-600 text-[11px] mt-1">{a.createdAt ? new Date(a.createdAt).toLocaleString() : ""}</p>
                    <div className="flex gap-1.5 mt-2.5">
                      <button disabled={watchdogBusy === `${a._id}-warn`} onClick={() => actWatchdog(a, "warn")} className="flex-1 text-xs font-bold px-2 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30 hover:bg-amber-500/30 transition-all disabled:opacity-50">Warn</button>
                      <button disabled={watchdogBusy === `${a._id}-kick`} onClick={() => actWatchdog(a, "kick")} className="flex-1 text-xs font-bold px-2 py-1.5 rounded-lg bg-orange-500/20 text-orange-400 border border-orange-500/30 hover:bg-orange-500/30 transition-all disabled:opacity-50">Kick</button>
                      <button disabled={watchdogBusy === `${a._id}-ban`} onClick={() => actWatchdog(a, "ban")} className="flex-1 text-xs font-bold px-2 py-1.5 rounded-lg bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30 transition-all disabled:opacity-50">Ban</button>
                      <button disabled={watchdogBusy === `${a._id}-dismiss`} onClick={() => actWatchdog(a, "dismiss")} className="flex-1 text-xs font-bold px-2 py-1.5 rounded-lg bg-white/5 text-zinc-300 border border-white/10 hover:bg-white/10 transition-all disabled:opacity-50">Dismiss</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Player Reports (same queue as the Discord report cards) */}
          <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-white flex items-center gap-2"><Flag className="w-4 h-4 text-rose-400" /> Player Reports <span className="text-zinc-500 font-normal">({reports.length} pending)</span></h2>
              <button onClick={fetchReports} title="Refresh reports" className="p-1.5 rounded-lg bg-zinc-800/70 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors"><RefreshCw className="w-3.5 h-3.5" /></button>
            </div>
            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {reports.length === 0 ? (
                <p className="text-zinc-500 text-sm italic py-4 text-center">No pending player reports.</p>
              ) : reports.map((r) => (
                <div key={r._id} className="bg-[#09090b] p-4 rounded-xl border border-zinc-800">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    {r.reportedRobloxId && r.reportedRobloxId !== "Unknown" ? (
                      <a href={`https://www.roblox.com/users/${r.reportedRobloxId}/profile`} target="_blank" rel="noopener noreferrer" className="text-white text-sm font-bold truncate hover:text-rose-300 transition-colors">{r.reportedRobloxName}</a>
                    ) : (
                      <span className="text-white text-sm font-bold truncate">{r.reportedRobloxName}</span>
                    )}
                    <span className="text-rose-400 text-[10px] font-bold uppercase tracking-widest bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded shrink-0">Pending</span>
                  </div>
                  <p className="text-zinc-300 text-xs line-clamp-3 mb-2">{r.reason}</p>
                  <p className="text-zinc-500 text-[11px] mb-1">
                    Proof: {(() => { const urls = [...new Set([...(Array.isArray(r.evidenceUrls) ? r.evidenceUrls : []), ...(/^https?:\/\//i.test(r.evidence || "") ? [r.evidence] : [])])]; return urls.length ? (<span className="inline-flex flex-wrap gap-1 align-middle ml-1">{urls.map((u, i) => (<a key={i} href={u} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-white/5 border border-white/10 text-sky-300 hover:bg-white/10 transition-colors"><Paperclip className="w-3 h-3" /> {i + 1}</a>))}</span>) : (<span className="text-zinc-400">{r.evidence || "None provided"}</span>); })()}
                  </p>
                  <p className="text-zinc-600 text-[11px] mb-3">By {r.submitterName || r.submitterId}{r.createdAt ? ` · ${new Date(r.createdAt).toLocaleString()}` : ""}</p>
                  <div className="flex gap-2">
                    <button onClick={() => { setReportDialog({ report: r, mode: "approve" }); setReportForm({ punishmentType: "warning", reason: "" }); }} disabled={loading} className="flex-1 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white py-2 rounded-lg text-xs font-bold transition-all border border-emerald-600/30 flex items-center justify-center gap-1 cursor-pointer">
                      <Check className="w-3 h-3" /> Approve
                    </button>
                    <button onClick={() => { setReportDialog({ report: r, mode: "deny" }); setReportForm({ punishmentType: "warning", reason: "" }); }} disabled={loading} className="flex-1 bg-rose-600/20 hover:bg-rose-600 text-rose-400 hover:text-white py-2 rounded-lg text-xs font-bold transition-all border border-rose-600/30 flex items-center justify-center gap-1 cursor-pointer">
                      <X className="w-3 h-3" /> Deny
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-white flex items-center gap-2"><Gamepad2 className="w-4 h-4 text-emerald-400" /> Players In-Game <span className="text-zinc-500 font-normal">({players.length})</span></h2>
              <button onClick={fetchPlayers} title="Refresh players" className="p-1.5 rounded-lg bg-zinc-800/70 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors"><RefreshCw className="w-3.5 h-3.5" /></button>
            </div>
            <div className="relative mb-3">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
              <input value={playerSearch} onChange={(e) => setPlayerSearch(e.target.value)} placeholder="Search players - in-game or offline..." className="w-full bg-[#09090b] border border-zinc-800 rounded-xl pl-9 pr-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 transition-colors placeholder:text-zinc-600" />
            </div>
            {playerSearch.trim().length >= 2 && (
              <div className="mb-3 rounded-xl border border-zinc-800/70 bg-[#09090b] p-2 space-y-1">
                {playerSearching ? (
                  <p className="text-zinc-500 text-xs italic px-2 py-1.5">Searching...</p>
                ) : playerResults.length === 0 ? (
                  <p className="text-zinc-500 text-xs italic px-2 py-1.5">No matches found.</p>
                ) : playerResults.map((r, i) => (
                  <div key={`${r.robloxId || r.username}-${i}`} className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-white/5">
                    {r.avatarUrl ? (
                      <img src={r.avatarUrl} alt="" className="w-8 h-8 rounded-lg object-cover border border-white/10 shrink-0 bg-zinc-800" />
                    ) : (
                      <div className="w-8 h-8 rounded-lg bg-zinc-800 border border-white/10 shrink-0 flex items-center justify-center text-zinc-300 font-bold text-sm">{String(r.username || "?")[0]?.toUpperCase()}</div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-white text-sm font-bold truncate">{r.username} {r.inGame ? <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 align-middle">IN-GAME</span> : <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-zinc-500/10 text-zinc-400 border border-zinc-500/20 align-middle">OFFLINE</span>}</p>
                      <p className="text-zinc-500 text-[11px] truncate">{r.robloxId ? `Roblox ID: ${r.robloxId}` : "No linked Roblox ID"}{r.team ? ` · ${r.team}` : ""}{r.punishmentCount ? ` · ${r.punishmentCount} punishment${r.punishmentCount === 1 ? "" : "s"} on record` : ""}</p>
                    </div>
                    <button onClick={() => openPunishView(r.username, r.robloxId)} className="shrink-0 px-2.5 py-1.5 rounded-lg bg-zinc-800/70 hover:bg-zinc-700 border border-zinc-700/60 text-amber-300 text-xs font-bold transition-colors cursor-pointer">Punishments</button>
                  </div>
                ))}
                <button onClick={() => openPunishView(playerSearch.trim(), null)} className="w-full text-left px-2 py-1.5 text-xs font-bold text-amber-300 hover:bg-white/5 rounded-lg cursor-pointer">View punishments for &ldquo;{playerSearch.trim()}&rdquo;</button>
              </div>
            )}
            {playersError ? (
              <p className="text-rose-300 text-xs py-4 text-center">Couldn&rsquo;t load the player list: {playersError} Check the ER:LC API key (API env <span className="font-mono">ERLC_API_KEY</span> or the bot&rsquo;s <span className="font-mono">/config</span> setting).</p>
            ) : playersOnline === false && players.length === 0 ? (
              <p className="text-zinc-500 text-sm italic py-4 text-center">The in-game server appears to be offline.</p>
            ) : players.length === 0 ? (
              <p className="text-zinc-500 text-sm italic py-4 text-center">No players in-game right now.</p>
            ) : (
              <>
                <div className="space-y-1.5 max-h-[320px] overflow-y-auto pr-1">
                  {players.filter((p) => !(playerSearch.trim()) || String(p.username || p.player || p.name || "").toLowerCase().includes(playerSearch.trim().toLowerCase())).map((p, idx) => {
                    const name = p.username || p.player || p.name || "Unknown";
                    const rid = p.robloxId || p.roblox_id || p.id;
                    return (
                      <div key={`${rid || name}-${idx}`} onClick={() => openLocPopup(name, rid)} onContextMenu={(e) => { e.preventDefault(); openPlayerMenu(e.clientX, e.clientY, name, rid); }} title="View live location" className="flex items-center gap-3 bg-[#09090b] border border-zinc-800/70 rounded-xl px-3 py-2 hover:border-zinc-700 transition-colors cursor-pointer">
                        {p.avatarUrl ? (
                          <img src={p.avatarUrl} alt="" className="w-9 h-9 rounded-lg object-cover border border-white/10 shrink-0 bg-zinc-800" />
                        ) : (
                          <div className="w-9 h-9 rounded-lg bg-zinc-800 border border-white/10 shrink-0 flex items-center justify-center text-zinc-300 font-bold text-sm">{name[0]?.toUpperCase() || "?"}</div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-white text-sm font-bold truncate">{name}</p>
                          {rid && <p className="text-zinc-500 text-[11px] font-mono truncate">Roblox ID: {rid}</p>}
                        </div>
                        <button onClick={(e) => { e.stopPropagation(); openLocPopup(name, rid); }} title="View live location" className="shrink-0 p-2 rounded-lg bg-zinc-800/70 hover:bg-zinc-800 text-sky-400 hover:text-sky-300 transition-colors cursor-pointer">
                          <MapPin className="w-3.5 h-3.5" />
                        </button>
                        {rid && (
                          <a onClick={(e) => e.stopPropagation()} href={`https://www.roblox.com/users/${rid}/profile`} target="_blank" rel="noopener noreferrer" title="View Roblox profile" className="shrink-0 p-2 rounded-lg bg-zinc-800/70 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors">
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button onClick={(e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); openPlayerMenu(r.left - 180, r.bottom + 4, name, rid); }} title="Player actions" className="shrink-0 p-2 rounded-lg bg-zinc-800/70 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors cursor-pointer">
                          <MoreVertical className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-5">
            <h2 className="text-sm font-bold text-white mb-4">Recent Logs</h2>
            <div className="relative mb-4">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search username..." className="w-full bg-[#09090b] border border-zinc-800 rounded-xl pl-9 pr-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 transition-colors placeholder:text-zinc-600" />
            </div>
            <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
              {filtered.length === 0 ? (
                <p className="text-zinc-500 text-sm italic py-4 text-center">No logs found.</p>
              ) : filtered.map((l) => (
                <div key={l._id} className="bg-[#09090b] p-4 rounded-xl border border-zinc-800 group hover:border-zinc-700 transition-colors">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${(l.type || l.action) === "ban" ? "bg-rose-500/10 text-rose-400 border-rose-500/20" : (l.type || l.action) === "kick" ? "bg-amber-500/10 text-amber-400 border-amber-500/20" : (l.type || l.action) === "bolo" ? "bg-orange-500/10 text-orange-400 border-orange-500/20" : "bg-blue-500/10 text-blue-400 border-blue-500/20"}`}>
                      {(l.type || l.action || "warning").toUpperCase()}
                    </span>
                    <span className={`text-sm font-bold truncate ${l.status === 'voided' ? 'text-zinc-500 line-through' : 'text-white'}`}>{l.robloxUsername}</span>
                    {l.status === 'voided' && <span className="text-[10px] bg-zinc-800 text-zinc-400 px-1.5 py-0.5 rounded">VOIDED</span>}
                  </div>
                  <p className={`text-xs line-clamp-2 ${l.status === 'voided' ? 'text-zinc-600 line-through' : 'text-zinc-400'}`}>{l.reason}</p>
                  {Array.isArray(l.evidenceUrls) && l.evidenceUrls.length > 0 && (
                    <div className="flex gap-1.5 mt-2 flex-wrap">
                      {l.evidenceUrls.slice(0, 3).map((u, i) => (<a key={i} href={u} target="_blank" rel="noopener noreferrer"><img src={u} alt="evidence" className="w-16 h-11 object-cover rounded-md border border-white/10 hover:border-sky-400/50" /></a>))}
                    </div>
                  )}
                  <p className="text-zinc-600 text-[10px] mt-1.5 font-medium">{new Date(l.timestamp).toLocaleString()}</p>
                  
                  {/* High Rank Action Buttons */}
                  <div className="flex items-center gap-2 mt-3 pt-3 border-t border-zinc-800/60">
                      <button onClick={() => { setEditingLog(l); setEditReason(l.reason); }} disabled={l.status === 'voided'} className={`flex-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed ${hasAdminAccess ? "" : "hidden"}`}>
                        <Pencil className="w-3 h-3" /> Edit
                      </button>
                      <button onClick={() => handleVoid(l)} disabled={l.status === 'voided'} className={`flex-1 bg-rose-600/10 hover:bg-rose-600 text-rose-400 hover:text-white py-1.5 rounded-lg text-xs font-bold transition-colors border border-rose-600/20 flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed ${hasAdminAccess ? "" : "hidden"}`}>
                        <Trash2 className="w-3 h-3" /> Void
                      </button>
                      <button onClick={() => setViewingLog(l)} title="Case details" className="bg-zinc-800 hover:bg-zinc-700 text-zinc-300 p-1.5 rounded-lg transition-colors ml-auto">
                        <Info className="w-3.5 h-3.5" />
                      </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      </>
      )}

      {/* ─── PLAYER QUICK MENU (right-click / ⋯ on Players In-Game) ─── */}
      {playerMenu && (
        <div className="fixed inset-0 z-[70]" onClick={() => setPlayerMenu(null)} onContextMenu={(e) => { e.preventDefault(); setPlayerMenu(null); }}>
          <div className="absolute w-56 bg-[#18181b] border border-zinc-700 rounded-2xl shadow-2xl shadow-black/60 p-1.5 animate-fade-in" style={{ left: playerMenu.x, top: playerMenu.y }} onClick={(e) => e.stopPropagation()}>
            <p className="px-3 pt-2 pb-1.5 text-[11px] font-bold text-zinc-400 truncate">{playerMenu.name}</p>
            <button onClick={() => openLocPopup(playerMenu.name, null)} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-bold text-zinc-200 hover:bg-white/5 transition-colors cursor-pointer">
              <MapPin className="w-4 h-4 text-sky-400" /> Live location
            </button>
            <button onClick={() => runPlayerAction("teleport", playerMenu.name)} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-bold text-zinc-200 hover:bg-white/5 transition-colors cursor-pointer">
              <Navigation className="w-4 h-4 text-sky-400" /> Teleport to them
            </button>
            <button onClick={() => { const n = playerMenu.name; setPlayerMenu(null); setPunishTarget(n); setQuickPunish({ action: "warn", reason: "" }); setPunishEvidence([]); }} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-bold text-zinc-200 hover:bg-white/5 transition-colors cursor-pointer">
              <Gavel className="w-4 h-4 text-amber-400" /> Punish them
            </button>
            <button onClick={() => openPunishView(playerMenu.name, playerMenu.robloxId)} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-bold text-zinc-200 hover:bg-white/5 transition-colors cursor-pointer">
              <ShieldAlert className="w-4 h-4 text-amber-400" /> View punishments
            </button>
            <button onClick={() => runPlayerAction("kill", playerMenu.name)} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-bold text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer">
              <Skull className="w-4 h-4" /> Kill them
            </button>
            <button onClick={() => runPlayerAction("jail", playerMenu.name)} className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-bold text-zinc-200 hover:bg-white/5 transition-colors cursor-pointer">
              <Lock className="w-4 h-4 text-orange-400" /> Jail them
            </button>
            <p className="px-3 pt-1.5 pb-1 text-[10px] text-zinc-600">Kill/Jail are logged; punishments go through the normal log.</p>
          </div>
        </div>
      )}

      {/* ─── LIVE LOCATION POPUP (Players In-Game → click a player) ─── */}
      {locPlayer && (() => {
        const cur = locData?.player || null;
        const shown = cur || locData?.lastPlayer || null;
        const xy = hasCoords(shown) ? playerXY(shown) : null;
        const place = [shown?.building, shown?.street, shown?.postal ? `Postal ${shown.postal}` : null].filter(Boolean).join(" · ");
        return (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-[85] animate-fade-in" onClick={() => setLocPlayer(null)}>
            <div className="bg-[#18181b] border border-zinc-800 rounded-2xl p-4 w-full max-w-3xl shadow-2xl max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="min-w-0">
                  <h3 className="text-white font-bold text-lg flex items-center gap-2 truncate"><MapPin className="w-5 h-5 text-sky-400 shrink-0" /> {locPlayer.name}</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {cur ? <>Live · synced every 15s{locData?.at ? ` · last synced ${new Date(locData.at).toLocaleTimeString()}` : ""}</> : locData?.online === false ? "ER:LC server offline - no live position." : "No longer in-game - showing last known position."}
                    {place ? <> · {place}</> : null}
                    {shown?.team ? <> · {shown.team}</> : null}
                    {Number(shown?.wantedStars || 0) > 0 ? <> · <span className="text-red-300 font-bold">{shown.wantedStars} wanted star{Number(shown.wantedStars) === 1 ? "" : "s"}</span></> : null}
                    {(locTrail || []).length >= 2 ? <> · Path tracked ~{Math.max(1, Math.round((new Date(locTrail[locTrail.length - 1].at) - new Date(locTrail[0].at)) / 60000))} min</> : null}
                  </p>
                </div>
                <button onClick={() => setLocPlayer(null)} className="p-2 rounded-lg bg-zinc-800/70 hover:bg-zinc-800 text-zinc-400 hover:text-white shrink-0 cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              <div className="relative rounded-xl overflow-hidden border border-white/10 bg-[#0a0f14]">
                <ZoomMap follow={xy ? { x: xy.x, y: xy.y } : null} followZoom={3.2}>
                  {({ scale }) => (
                    <>
                      {locImgOk ? (
                        <>
                          <image href={ERLC_MAP_SRC} x="0" y="0" width="800" height="500" preserveAspectRatio="none" onError={(e) => { const t = e.currentTarget; if (t.getAttribute('href') !== '/erlc-map.jpg') t.setAttribute('href', '/erlc-map.jpg'); else setLocImgOk(false); }} />
                          <rect x="0" y="0" width="800" height="500" fill="#000000" opacity="0.18" pointerEvents="none" />
                        </>
                      ) : (
                        <rect x="0" y="0" width="800" height="500" fill="#0a0f14" />
                      )}
                      {(locTrail || []).length >= 2 && (
                        <g>
                          {(locSegments || []).length > 0 ? (locSegments.map((s, i) => (
                            <polyline key={i} points={s.pts.map((pt) => `${pt[0]},${pt[1]}`).join(" ")} fill="none" stroke={s.road ? "#38bdf8" : "#fb923c"} strokeWidth={2.5 / scale} strokeOpacity={s.road ? 0.9 : 0.95} strokeDasharray={s.road ? undefined : `${6 / scale},${4 / scale}`} strokeLinejoin="round" strokeLinecap="round" />
                          ))) : (
                            <polyline points={locTrail.map((p) => { const o = playerXY(p); return `${o.x},${o.y}`; }).join(" ")} fill="none" stroke="#38bdf8" strokeWidth={2.5 / scale} strokeOpacity={0.85} strokeLinejoin="round" strokeLinecap="round" />
                          )}
                          {locTrail.map((p, i) => { const o = playerXY(p); const frac = i / Math.max(1, locTrail.length - 1); return <circle key={i} cx={o.x} cy={o.y} r={(i === locTrail.length - 1 ? 3.5 : 2.2) / scale} fill="#38bdf8" fillOpacity={0.25 + 0.75 * frac} stroke="#000" strokeWidth={0.8 / scale} />; })}
                        </g>
                      )}
                      {(locData?.others || []).filter((p) => hasCoords(p) && p !== shown).map((p, i) => {
                        const o = playerXY(p);
                        return <circle key={i} cx={o.x} cy={o.y} r={3 / scale} fill="#e2e8f0" fillOpacity="0.35" stroke="#000" strokeOpacity="0.4" strokeWidth={0.5 / scale} />;
                      })}
                      {xy && (
                        <g>
                          <circle cx={xy.x} cy={xy.y} r={14 / scale} fill="#38bdf8" fillOpacity={cur ? 0.25 : 0.12} />
                          <circle cx={xy.x} cy={xy.y} r={6 / scale} fill={cur ? "#38bdf8" : "#71717a"} fillOpacity="0.95" stroke="#000" strokeOpacity="0.6" strokeWidth={1.25 / scale} />
                          <text x={xy.x} y={xy.y - 20 / scale} fontSize={13 / scale} fontWeight="bold" fill="#fff" stroke="#000" strokeWidth={3 / scale} paintOrder="stroke" textAnchor="middle">{locPlayer.name}</text>
                        </g>
                      )}
                    </>
                  )}
                </ZoomMap>
                {!xy && <p className="absolute inset-0 flex items-center justify-center text-zinc-400 text-sm italic">No live position available for this player right now.</p>}
              </div>
              <p className="text-[11px] text-zinc-500 mt-2">Scroll or pinch to zoom into the postals/streets map, drag to pan. The crosshair button follows the player as they move; the marker re-pins every 15 seconds. Other in-game players shown faint. The blue trail is the player&rsquo;s path over the last 10 minutes - per-minute server samples, plus live tracking while this popup stays open - routed along the roads where possible. Dashed orange segments have no road route (off-road or a jump). Road tracing loads once per page session.</p>
            </div>
          </div>
        );
      })()}

      {/* ─── PLAYER INFO: PUNISHMENTS / DOSSIER TIMELINE / STAFF NOTES ─── */}
      {punishView && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-[85] animate-fade-in" onClick={() => setPunishView(null)}>
          <div className="bg-[#18181b] border border-zinc-800 rounded-2xl p-5 w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="min-w-0">
                <h3 className="text-white font-bold text-lg flex items-center gap-2 truncate"><ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" /> {punishView.username}</h3>
                <p className="text-zinc-400 text-xs mt-0.5">
                  {punishView.robloxId ? <>Roblox ID: <span className="font-mono">{punishView.robloxId}</span> · </> : null}
                  {punishView.loading ? "Loading punishments..." : `${punishView.total} punishment${punishView.total === 1 ? "" : "s"}`}
                  {!punishView.loading && Object.keys(punishView.counts || {}).length > 0 ? ` (${Object.entries(punishView.counts).map(([t, c]) => `${c} ${t}`).join(", ")})` : ""}
                </p>
              </div>
              <button onClick={() => setPunishView(null)} className="p-2 rounded-lg bg-zinc-800/70 hover:bg-zinc-800 text-zinc-400 hover:text-white shrink-0 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex gap-1.5 mb-4">
              {["punishments", "timeline", "notes"].map((t) => (
                <button key={t} onClick={() => switchPunishTab(t)} className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition-colors cursor-pointer ${punishTab === t ? "bg-amber-500/20 text-amber-300 border border-amber-500/30" : "bg-zinc-800/70 text-zinc-400 hover:text-white border border-zinc-700/60"}`}>
                  {t}{t === "notes" && notesView?.items ? ` (${notesView.items.length})` : ""}{t === "timeline" && timelineView?.events ? ` (${timelineView.events.length})` : ""}
                </button>
              ))}
            </div>
            {punishTab === "punishments" && (punishView.loading ? (
              <p className="text-zinc-500 text-sm italic py-6 text-center">Loading...</p>
            ) : punishView.error ? (
              <p className="text-rose-300 text-sm py-6 text-center">{punishView.error}</p>
            ) : punishView.items.length === 0 ? (
              <p className="text-zinc-500 text-sm italic py-6 text-center">No punishments on record for this player.</p>
            ) : (
              <div className="space-y-2">
                {punishView.items.map((l) => (
                  <div key={l._id} className="bg-[#09090b] p-3.5 rounded-xl border border-zinc-800/70">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${(l.type || "warning") === "ban" ? "bg-rose-500/10 text-rose-400 border-rose-500/20" : (l.type || "warning") === "kick" ? "bg-amber-500/10 text-amber-400 border-amber-500/20" : (l.type || "warning") === "bolo" ? "bg-orange-500/10 text-orange-400 border-orange-500/20" : "bg-blue-500/10 text-blue-400 border-blue-500/20"}`}>{(l.type || "warning").toUpperCase()}</span>
                      {l.status === "voided" && <span className="text-[10px] bg-zinc-800 text-zinc-400 px-1.5 py-0.5 rounded">VOIDED</span>}
                      <span className="text-zinc-500 text-[11px] ml-auto shrink-0">{new Date(l.timestamp).toLocaleString()}</span>
                    </div>
                    <p className={`text-sm ${l.status === "voided" ? "text-zinc-500 line-through" : "text-zinc-200"}`}>{l.reason || "No reason recorded."}</p>
                    {Array.isArray(l.evidenceUrls) && l.evidenceUrls.length > 0 && (
                      <div className="flex gap-1.5 mt-2 flex-wrap">
                        {l.evidenceUrls.slice(0, 3).map((u, i) => (<a key={i} href={u} target="_blank" rel="noopener noreferrer"><img src={u} alt="evidence" className="w-16 h-11 object-cover rounded-md border border-white/10 hover:border-sky-400/50" /></a>))}
                      </div>
                    )}
                    {l.loggedByUsername ? <p className="text-zinc-500 text-[11px] mt-1">Logged by {l.loggedByUsername}</p> : null}
                  </div>
                ))}
              </div>
            ))}
            {punishTab === "timeline" && (timelineView?.loading ? (
              <p className="text-zinc-500 text-sm italic py-6 text-center">Loading timeline...</p>
            ) : timelineView?.error ? (
              <p className="text-rose-300 text-sm py-6 text-center">{timelineView.error}</p>
            ) : !timelineView || timelineView.events.length === 0 ? (
              <p className="text-zinc-500 text-sm italic py-6 text-center">Nothing on this player&rsquo;s record yet - punishments, watchdog alerts, arrests and court cases will appear here.</p>
            ) : (
              <div className="space-y-2">
                {timelineView.events.map((ev, i) => (
                  <div key={i} className="bg-[#09090b] p-3.5 rounded-xl border border-zinc-800/70">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${ev.kind === "punishment" ? "bg-rose-500/10 text-rose-400 border-rose-500/20" : ev.kind === "watchdog" ? "bg-amber-500/10 text-amber-400 border-amber-500/20" : ev.kind === "arrest" ? "bg-sky-500/10 text-sky-400 border-sky-500/20" : "bg-purple-500/10 text-purple-400 border-purple-500/20"}`}>{ev.kind}</span>
                      <span className="text-white text-sm font-bold truncate">{ev.title}</span>
                      <span className="text-zinc-500 text-[11px] ml-auto shrink-0">{ev.at ? new Date(ev.at).toLocaleString() : ""}</span>
                    </div>
                    {ev.detail ? <p className="text-sm text-zinc-300">{ev.detail}</p> : null}
                    {ev.meta ? <p className="text-zinc-500 text-[11px] mt-1">{ev.meta}</p> : null}
                  </div>
                ))}
              </div>
            ))}
            {punishTab === "notes" && (
              <div>
                <div className="flex gap-2 mb-3">
                  <input value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") addNote(); }} placeholder="Add a staff note (alts, watch items...)" className="flex-1 min-w-0 bg-[#09090b] border border-zinc-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-amber-500/50 placeholder:text-zinc-600" />
                  <button onClick={addNote} disabled={noteSaving || !noteDraft.trim()} className="shrink-0 px-3 py-2 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30 text-sm font-bold hover:bg-amber-500/30 transition-colors disabled:opacity-50 cursor-pointer">Add note</button>
                </div>
                {notesView?.loading ? (
                  <p className="text-zinc-500 text-sm italic py-6 text-center">Loading notes...</p>
                ) : notesView?.error ? (
                  <p className="text-rose-300 text-sm py-6 text-center">{notesView.error}</p>
                ) : !notesView || notesView.items.length === 0 ? (
                  <p className="text-zinc-500 text-sm italic py-6 text-center">No staff notes on this player yet.</p>
                ) : (
                  <div className="space-y-2">
                    {notesView.items.map((n) => (
                      <div key={n._id} className="bg-[#09090b] p-3.5 rounded-xl border border-zinc-800/70">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-white text-xs font-bold">{n.authorName || n.authorId || "Staff"}</span>
                          <span className="text-zinc-500 text-[11px]">{n.createdAt ? new Date(n.createdAt).toLocaleString() : ""}</span>
                          <button onClick={() => deleteNote(n._id)} title="Delete note" className="ml-auto p-1.5 rounded-lg bg-zinc-800/70 hover:bg-rose-500/15 text-zinc-400 hover:text-rose-300 transition-colors cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                        <p className="text-sm text-zinc-200 whitespace-pre-wrap">{n.note}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── QUICK PUNISH DIALOG ─── */}
      {punishTarget && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-[80] animate-fade-in" onClick={() => setPunishTarget(null)}>
          <form onSubmit={submitQuickPunish} className="bg-[#18181b] border border-zinc-800 rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-white font-bold text-lg mb-4 flex items-center gap-2"><Gavel className="w-4 h-4 text-amber-400" /> Punish {punishTarget}</h3>
            <div className="space-y-4">
              <div>
                <label className="text-zinc-400 text-xs font-bold block mb-2">Action</label>
                <div className="grid grid-cols-3 gap-2">
                  {["warn", "kick", "ban"].map((a) => (
                    <button type="button" key={a} onClick={() => setQuickPunish({ ...quickPunish, action: a })} className={`px-4 py-2 rounded-lg font-bold text-sm transition-all capitalize cursor-pointer ${quickPunish.action === a ? "bg-rose-600 text-white shadow-lg shadow-rose-900/30" : "bg-white/5 text-zinc-400 hover:text-white border border-white/5"}`}>{a}</button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-zinc-400 text-xs font-bold block mb-2">Reason</label>
                <textarea value={quickPunish.reason} onChange={e => setQuickPunish({ ...quickPunish, reason: e.target.value })} className={`${INPUT} h-24`} placeholder="Why is this player being punished?" />
              </div>
              <div>
                <label className="text-zinc-400 text-xs font-bold block mb-2">Evidence screenshots (optional)</label>
                <input type="file" accept="image/*" multiple onChange={async (e) => {
                  const files = [...(e.target.files || [])].slice(0, Math.max(0, 3 - punishEvidence.length));
                  for (const f of files) { try { const url = await fileToDataUrl(f); setPunishEvidence((prev) => [...prev, { url, name: f.name }].slice(0, 3)); } catch { /* skip unreadable file */ } }
                  e.target.value = "";
                }} className="block w-full text-xs text-zinc-400 file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-zinc-800 file:text-zinc-200 file:font-bold file:text-xs hover:file:bg-zinc-700 cursor-pointer" />
                {punishEvidence.length > 0 && (
                  <div className="flex gap-2 mt-2 flex-wrap">
                    {punishEvidence.map((ev, i) => (
                      <div key={i} className="relative">
                        <img src={ev.url} alt={ev.name || "evidence"} className="w-20 h-14 object-cover rounded-lg border border-white/10" />
                        <button type="button" title="Remove" onClick={() => setPunishEvidence((prev) => prev.filter((_, j) => j !== i))} className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center cursor-pointer">×</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button type="button" onClick={() => setPunishTarget(null)} className="flex-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white py-2.5 rounded-xl text-sm font-bold cursor-pointer">Cancel</button>
              <button type="submit" disabled={loading} className="flex-1 bg-rose-600 hover:bg-rose-500 text-white py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer">
                <Gavel className="w-4 h-4" /> {loading ? "Punishing..." : "Punish"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─── PLAYER REPORT DECISION DIALOG ─── */}
      {reportDialog && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-[80] animate-fade-in" onClick={() => setReportDialog(null)}>
          <form onSubmit={submitReportDecision} className="bg-[#18181b] border border-zinc-800 rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-white font-bold text-lg mb-1 flex items-center gap-2">
              {reportDialog.mode === "approve" ? <><Check className="w-4 h-4 text-emerald-400" /> Approve report</> : <><X className="w-4 h-4 text-rose-400" /> Deny report</>}
            </h3>
            <p className="text-zinc-500 text-xs mb-4">Against <span className="text-zinc-300 font-bold">{reportDialog.report.reportedRobloxName}</span> · submitted by {reportDialog.report.submitterName || reportDialog.report.submitterId}. The submitter gets DM&rsquo;d and the Discord card updates, same as the bot buttons.</p>
            <div className="space-y-4">
              {reportDialog.mode === "approve" && (
                <div>
                  <label className="text-zinc-400 text-xs font-bold block mb-2">Punishment</label>
                  <div className="grid grid-cols-4 gap-2">
                    {["warning", "kick", "ban", "bolo"].map((t) => (
                      <button type="button" key={t} onClick={() => setReportForm({ ...reportForm, punishmentType: t })} className={`px-2 py-2 rounded-lg font-bold text-xs transition-all capitalize cursor-pointer ${reportForm.punishmentType === t ? "bg-rose-600 text-white shadow-lg shadow-rose-900/30" : "bg-white/5 text-zinc-400 hover:text-white border border-white/5"}`}>{t}</button>
                    ))}
                  </div>
                  {reportForm.punishmentType === "ban" && <p className="text-amber-400 text-[11px] mt-2">Ban approvals need Administration+ - the server will reject it otherwise.</p>}
                  {reportForm.punishmentType === "bolo" && <p className="text-zinc-500 text-[11px] mt-2">Creates a pending BOLO for management approval, like the bot.</p>}
                </div>
              )}
              <div>
                <label className="text-zinc-400 text-xs font-bold block mb-2">{reportDialog.mode === "approve" ? "Reason for Punishment" : "Reason for Denial"}</label>
                <textarea value={reportForm.reason} onChange={e => setReportForm({ ...reportForm, reason: e.target.value })} className={`${INPUT} h-24`} placeholder={reportDialog.mode === "approve" ? "Why is this punishment being applied?" : "Why is this report being denied?"} />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button type="button" onClick={() => setReportDialog(null)} className="flex-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white py-2.5 rounded-xl text-sm font-bold cursor-pointer">Cancel</button>
              <button type="submit" disabled={loading} className={`flex-1 text-white py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer ${reportDialog.mode === "approve" ? "bg-emerald-600 hover:bg-emerald-500" : "bg-rose-600 hover:bg-rose-500"}`}>
                {loading ? "Working..." : reportDialog.mode === "approve" ? "Approve report" : "Deny report"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ─── EDIT MODAL ─── */}
      {editingLog && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in" onClick={() => setEditingLog(null)}>
          <div className="bg-[#18181b] border border-zinc-800 rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-white font-bold text-lg mb-4 flex items-center gap-2"><Pencil className="w-4 h-4 text-blue-400"/> Edit Punishment</h3>
            <div className="space-y-4">
              <div>
                <label className="text-zinc-400 text-xs font-bold block mb-2">Reason</label>
                <textarea value={editReason} onChange={e => setEditReason(e.target.value)} className={`${INPUT} h-24`} />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button onClick={() => setEditingLog(null)} className="flex-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white py-2.5 rounded-xl text-sm font-bold">Cancel</button>
              <button onClick={handleEditSave} disabled={loading} className="flex-1 bg-rose-600 hover:bg-rose-500 text-white py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2">
                <Save className="w-4 h-4" /> Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── VIEW INFO MODAL ─── */}
      {viewingLog && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in" onClick={() => setViewingLog(null)}>
          <div className="bg-[#18181b] border border-zinc-800 rounded-2xl p-6 w-full max-w-md shadow-2xl" onClick={e => e.stopPropagation()}>
            <h3 className="text-white font-bold text-lg mb-4 flex items-center gap-2"><Info className="w-4 h-4 text-purple-400"/> Case Details</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between border-b border-zinc-800/50 pb-2"><span className="text-zinc-500">Case ID</span><span className="text-white font-mono">{viewingLog.punishmentId || viewingLog._id}</span></div>
              <div className="flex justify-between border-b border-zinc-800/50 pb-2"><span className="text-zinc-500">User</span><span className="text-white">{viewingLog.robloxUsername}</span></div>
              <div className="flex justify-between border-b border-zinc-800/50 pb-2"><span className="text-zinc-500">Type</span><span className="text-white uppercase">{viewingLog.type}</span></div>
              <div className="flex justify-between border-b border-zinc-800/50 pb-2"><span className="text-zinc-500">Status</span><span className={`font-bold uppercase ${viewingLog.status === 'voided' ? 'text-rose-400' : 'text-emerald-400'}`}>{viewingLog.status || 'Active'}</span></div>
              <div className="flex justify-between border-b border-zinc-800/50 pb-2"><span className="text-zinc-500">Date</span><span className="text-white">{new Date(viewingLog.timestamp).toLocaleString()}</span></div>
              <div className="flex justify-between border-b border-zinc-800/50 pb-2"><span className="text-zinc-500">Logged By</span><span className="text-white">{viewingLog.loggedByUsername || 'Dashboard'}</span></div>
              {Array.isArray(viewingLog.evidenceUrls) && viewingLog.evidenceUrls.length > 0 && (
                <div className="border-b border-zinc-800/50 pb-2"><span className="text-zinc-500 block mb-1.5">Evidence</span><span className="flex gap-1.5 flex-wrap">{viewingLog.evidenceUrls.slice(0, 3).map((u, i) => (<a key={i} href={u} target="_blank" rel="noopener noreferrer"><img src={u} alt="evidence" className="w-24 h-16 object-cover rounded-lg border border-white/10 hover:border-sky-400/50" /></a>))}</span></div>
              )}
            </div>
            <button onClick={() => setViewingLog(null)} className="w-full mt-6 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-white py-2.5 rounded-xl text-sm font-bold">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
