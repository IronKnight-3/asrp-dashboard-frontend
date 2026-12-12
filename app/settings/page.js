"use client";
import { useEffect, useState, useMemo } from "react";
import { Settings, Clock, User, Zap, Save, Globe, Shield, Home, Sparkles, Bell, PanelLeft, Palette, Gauge, MessageCircle, FileText } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { notify } from "@/lib/dialog";
import { ROLE_LABELS } from "@/lib/roles";

const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";

const FALLBACK_TIMEZONES = [
  "UTC", "Europe/London", "Europe/Dublin", "Europe/Paris", "Europe/Berlin", "Europe/Madrid",
  "Europe/Rome", "Europe/Stockholm", "Europe/Amsterdam", "Europe/Warsaw", "Europe/Athens",
  "Europe/Istanbul", "Europe/Moscow", "Africa/Cairo", "Africa/Lagos", "Africa/Johannesburg",
  "Asia/Dubai", "Asia/Karachi", "Asia/Kolkata", "Asia/Dhaka", "Asia/Bangkok", "Asia/Singapore",
  "Asia/Shanghai", "Asia/Tokyo", "Asia/Seoul", "Australia/Sydney", "Pacific/Auckland",
  "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles", "America/Anchorage",
  "America/Toronto", "America/Mexico_City", "America/Sao_Paulo", "Pacific/Honolulu",
];

function detectTimezone() {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; }
}

export default function SettingsPage() {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [timezone, setTimezone] = useState("");
  const [preferredName, setPreferredName] = useState("");
  const [afkDefault, setAfkDefault] = useState("");
  const [activeStart, setActiveStart] = useState(10);
  const [activeEnd, setActiveEnd] = useState(22);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [nowTick, setNowTick] = useState(Date.now());
  // Site preferences — saved in this browser only (localStorage), applied live.
  const [landing, setLanding] = useState("");
  const [motion, setMotion] = useState("full");
  const [notifOn, setNotifOn] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [notifPerm, setNotifPerm] = useState("unsupported");
  const [accent, setAccent] = useState("rose");
  const [clockPref, setClockPref] = useState("auto");
  const [density, setDensity] = useState("comfortable");
  const [dmOnOutcome, setDmOnOutcome] = useState(true);
  const [dmShiftReminders, setDmShiftReminders] = useState(true);
  const [loaTemplate, setLoaTemplate] = useState("");
  const [sessionNoteTemplate, setSessionNoteTemplate] = useState("");
  const [savingExtras, setSavingExtras] = useState(false);

  useEffect(() => {
    try {
      setLanding(localStorage.getItem("aksrp-pref-landing") || "");
      setMotion(localStorage.getItem("aksrp-pref-motion") === "reduced" ? "reduced" : "full");
      setNotifOn(localStorage.getItem("aksrp-notif-muted") !== "1");
      setSidebarCollapsed(localStorage.getItem("aksrp-sidebar-collapsed") === "1");
      setNotifPerm(typeof Notification !== "undefined" ? Notification.permission : "unsupported");
      setAccent(localStorage.getItem("aksrp-pref-accent") || "rose");
      setClockPref(localStorage.getItem("aksrp-pref-clock") || "auto");
      setDensity(localStorage.getItem("aksrp-pref-density") === "compact" ? "compact" : "comfortable");
    } catch {}
  }, []);

  const writePref = (key, val, msg) => {
    try { localStorage.setItem(key, val); } catch {}
    try { window.dispatchEvent(new Event("aksrp-prefs-changed")); } catch {}
    if (msg) notify(msg);
  };

  const saveExtras = async (e) => {
    e.preventDefault();
    setSavingExtras(true);
    try {
      const res = await apiFetch("/api/me/preferences", { method: "PUT", body: JSON.stringify({ dmOnOutcome, dmShiftReminders, loaTemplate, sessionNoteTemplate }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok && !d.error) notify("DM preferences and templates saved!");
      else notify(d.error || "Failed to save", "error");
    } catch (err) { notify(err.message || "Failed to save", "error"); }
    setSavingExtras(false);
  };

  const timezones = useMemo(() => {
    try {
      const list = Intl.supportedValuesOf("timeZone");
      return Array.isArray(list) && list.length ? list : FALLBACK_TIMEZONES;
    } catch {
      return FALLBACK_TIMEZONES;
    }
  }, []);

  useEffect(() => {
    const clock = setInterval(() => setNowTick(Date.now()), 20000);
    return () => clearInterval(clock);
  }, []);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => { setUser(d.user || null); setRole(d.role || null); }).catch(() => {});
    apiFetch("/api/me/preferences")
      .then((r) => r.json())
      .then((p) => {
        if (p && !p.error) {
          setTimezone(p.timezone || detectTimezone());
          setPreferredName(p.preferredName || "");
          setAfkDefault(p.afkDefault || "");
          if (Number.isFinite(p.activeStart)) setActiveStart(p.activeStart);
          if (Number.isFinite(p.activeEnd)) setActiveEnd(p.activeEnd);
          if (p.dmOnOutcome !== undefined) setDmOnOutcome(p.dmOnOutcome !== false);
          if (p.dmShiftReminders !== undefined) setDmShiftReminders(p.dmShiftReminders !== false);
          setLoaTemplate(p.loaTemplate || "");
          setSessionNoteTemplate(p.sessionNoteTemplate || "");
        } else {
          setTimezone(detectTimezone());
        }
      })
      .catch(() => setTimezone(detectTimezone()))
      .finally(() => setLoading(false));
  }, []);

  const localTimePreview = useMemo(() => {
    if (!timezone) return "—";
    try {
      return new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23" }).format(new Date(nowTick));
    } catch { return "Invalid timezone"; }
  }, [timezone, nowTick]);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch("/api/me/preferences", {
        method: "PUT",
        body: JSON.stringify({ timezone: timezone || null, preferredName, afkDefault, activeStart: Number(activeStart), activeEnd: Number(activeEnd) }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && !d.error) notify("Personal settings saved!");
      else notify(d.error || "Failed to save settings", "error");
    } catch (err) {
      notify(err.message || "Failed to save settings", "error");
    }
    setSaving(false);
  };

  const hourOptions = Array.from({ length: 24 }, (_, h) => h);

  return (
    <div className="space-y-6 animate-fade-in max-w-3xl">
      <div>
        <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight flex items-center gap-3">
          <Settings className="w-8 h-8 text-rose-400" /> Personal Settings
        </h1>
        <p className="text-zinc-400 mt-1">Your timezone, AFK default and preferred name — used across the dashboard and the bot.</p>
      </div>

      {/* Profile header */}
      <div className="card p-5 flex items-center gap-4">
        {user?.avatar ? (
          <img src={`https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`} className="w-14 h-14 rounded-2xl object-cover border border-white/10" alt="" />
        ) : (
          <div className="w-14 h-14 rounded-2xl bg-zinc-800 flex items-center justify-center text-zinc-300 font-bold text-xl border border-white/10">
            <Shield className="w-6 h-6" />
          </div>
        )}
        <div className="min-w-0">
          <p className="text-white font-extrabold text-lg truncate">{user?.global_name || user?.username || "…"}</p>
          <p className="text-zinc-500 text-sm truncate">@{user?.username || ""}</p>
          {role && (
            <span className="inline-block mt-1.5 text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-300 border border-rose-500/20">
              {ROLE_LABELS[role] || role}
            </span>
          )}
        </div>
        <div className="ml-auto text-right shrink-0 hidden sm:block">
          <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 flex items-center gap-1.5 justify-end"><Globe className="w-3.5 h-3.5" /> Your local time</p>
          <p className="text-white font-bold mt-1">{localTimePreview}</p>
        </div>
      </div>

      <form onSubmit={save} className="card p-6 space-y-6">
        {/* Timezone */}
        <div>
          <label className="text-zinc-300 text-sm font-bold mb-2 flex items-center gap-2"><Clock className="w-4 h-4 text-rose-400" /> Timezone</label>
          <input
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            list="aksrp-timezones"
            placeholder="e.g. Europe/Berlin"
            className={INPUT}
            autoComplete="off"
          />
          <datalist id="aksrp-timezones">
            {timezones.map((tz) => <option key={tz} value={tz} />)}
          </datalist>
          <p className="text-zinc-500 text-xs mt-2 leading-relaxed">
            Management uses everyone's timezone to work out the best times to run sessions. Start typing to search — we detected <span className="text-zinc-300 font-semibold">{detectTimezone()}</span> from your browser.
          </p>
        </div>

        {/* Active hours */}
        <div>
          <label className="text-zinc-300 text-sm font-bold mb-2 flex items-center gap-2"><Clock className="w-4 h-4 text-rose-400" /> Usually active (your local time)</label>
          <div className="flex items-center gap-2">
            <select value={activeStart} onChange={(e) => setActiveStart(Number(e.target.value))} className={`${INPUT} !w-auto flex-1`}>
              {hourOptions.map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
            </select>
            <span className="text-zinc-500 font-bold">→</span>
            <select value={activeEnd} onChange={(e) => setActiveEnd(Number(e.target.value))} className={`${INPUT} !w-auto flex-1`}>
              {hourOptions.map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
            </select>
          </div>
          <p className="text-zinc-500 text-xs mt-2">Sessions are timed to land inside as many staff members' active windows as possible.</p>
        </div>

        {/* Preferred name */}
        <div>
          <label className="text-zinc-300 text-sm font-bold mb-2 flex items-center gap-2"><User className="w-4 h-4 text-rose-400" /> What should the bot call you?</label>
          <input
            value={preferredName}
            onChange={(e) => setPreferredName(e.target.value)}
            placeholder="e.g. Tired"
            maxLength={32}
            className={INPUT}
          />
          <p className="text-zinc-500 text-xs mt-2">Shown instead of your Discord username in staff lists and used by the bot where a name is needed (max 32 characters).</p>
        </div>

        {/* Default AFK */}
        <div>
          <label className="text-zinc-300 text-sm font-bold mb-2 flex items-center gap-2"><Zap className="w-4 h-4 text-rose-400" /> Default AFK reason</label>
          <textarea
            value={afkDefault}
            onChange={(e) => setAfkDefault(e.target.value)}
            placeholder="e.g. AFK — patrol in 10"
            maxLength={200}
            rows={3}
            className={`${INPUT} resize-y`}
          />
          <p className="text-zinc-500 text-xs mt-2 leading-relaxed">
            Used automatically when you run <span className="text-zinc-300 font-semibold">/afk</span> in Discord with no reason. If you type a reason in Discord, that always wins. No @everyone/@here/role mentions allowed.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving || loading}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-500 text-white px-8 py-3 rounded-xl font-bold text-sm transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 shadow-lg shadow-rose-900/30"
        >
          <Save className="w-4 h-4" /> {saving ? "Saving…" : "Save settings"}
        </button>
      </form>

      {/* Site preferences (this browser only) */}
      <div className="card p-6 space-y-6">
        <div>
          <h2 className="text-white font-extrabold flex items-center gap-2"><Sparkles className="w-4 h-4 text-rose-400" /> Site preferences</h2>
          <p className="text-zinc-500 text-xs mt-1">Saved in this browser only — they don&apos;t change your account or anything for the bot, and they apply immediately.</p>
        </div>
        <div>
          <label className="text-zinc-300 text-sm font-bold mb-2 flex items-center gap-2"><Home className="w-4 h-4 text-rose-400" /> Landing page</label>
          <select value={landing} onChange={(e) => { setLanding(e.target.value); writePref("aksrp-pref-landing", e.target.value, "Landing page saved — applies next time you open the dashboard home."); }} className={INPUT}>
            <option value="">Dashboard home (default)</option>
            <option value="/play">Play</option>
            <option value="/my-staff">My Staff</option>
            <option value="/staff">Staff Panel</option>
          </select>
          <p className="text-zinc-500 text-xs mt-2">Where you land when you open the dashboard home.</p>
        </div>
        <div>
          <label className="text-zinc-300 text-sm font-bold mb-2 flex items-center gap-2"><Sparkles className="w-4 h-4 text-rose-400" /> Animations</label>
          <select value={motion} onChange={(e) => { setMotion(e.target.value); writePref("aksrp-pref-motion", e.target.value, e.target.value === "reduced" ? "Animations reduced." : "Animations back on."); }} className={INPUT}>
            <option value="full">Full (drifting background)</option>
            <option value="reduced">Reduced (still background)</option>
          </select>
          <p className="text-zinc-500 text-xs mt-2">Turns the animated background and pulsing button effects off for a calmer, still site.</p>
        </div>
        <div>
          <label className="text-zinc-300 text-sm font-bold mb-2 flex items-center gap-2"><Bell className="w-4 h-4 text-rose-400" /> Review notifications</label>
          <select value={notifOn ? "on" : "off"} onChange={(e) => { const on = e.target.value === "on"; setNotifOn(on); writePref("aksrp-notif-muted", on ? "0" : "1", on ? "Review notifications on." : "Review notifications muted."); }} className={INPUT}>
            <option value="on">On</option>
            <option value="off">Off (muted)</option>
          </select>
          <p className="text-zinc-500 text-xs mt-2">
            {notifPerm === "granted" ? "Browser ping when the Management queue or user reports grow. Same switch as the sidebar bell." : notifPerm === "denied" ? "Your browser has notifications blocked for this site — allow them in browser settings, then use the sidebar bell to enable." : "Use the sidebar bell to grant notification permission first, then this switch controls muting."}
          </p>
        </div>
        <div>
          <label className="text-zinc-300 text-sm font-bold mb-2 flex items-center gap-2"><PanelLeft className="w-4 h-4 text-rose-400" /> Sidebar</label>
          <select value={sidebarCollapsed ? "collapsed" : "expanded"} onChange={(e) => { const c = e.target.value === "collapsed"; setSidebarCollapsed(c); writePref("aksrp-sidebar-collapsed", c ? "1" : "0", c ? "Sidebar collapsed." : "Sidebar expanded."); }} className={INPUT}>
            <option value="expanded">Expanded</option>
            <option value="collapsed">Collapsed (icon rail)</option>
          </select>
          <p className="text-zinc-500 text-xs mt-2">Default sidebar state on this browser. Same as the collapse button in the sidebar.</p>
        </div>
        <div>
          <label className="text-zinc-300 text-sm font-bold mb-2 flex items-center gap-2"><Palette className="w-4 h-4 text-rose-400" /> Accent colour</label>
          <select value={accent} onChange={(e) => { setAccent(e.target.value); writePref("aksrp-pref-accent", e.target.value, "Accent colour saved."); }} className={INPUT}>
            <option value="rose">Rose (default)</option>
            <option value="amber">Amber</option>
            <option value="sky">Sky</option>
            <option value="emerald">Emerald</option>
            <option value="violet">Violet</option>
          </select>
          <p className="text-zinc-500 text-xs mt-2">Recolours buttons, highlights, badges and glows across the whole site (this browser only).</p>
        </div>
        <div>
          <label className="text-zinc-300 text-sm font-bold mb-2 flex items-center gap-2"><Clock className="w-4 h-4 text-rose-400" /> Clock format</label>
          <select value={clockPref} onChange={(e) => { setClockPref(e.target.value); writePref("aksrp-pref-clock", e.target.value, "Clock format saved — applies site-wide on next navigation."); }} className={INPUT}>
            <option value="auto">Auto (browser default)</option>
            <option value="h12">12-hour (AM/PM)</option>
            <option value="h23">24-hour</option>
          </select>
          <p className="text-zinc-500 text-xs mt-2">Every timestamp on the dashboard — lists, logs, infractions, chat — in your preferred format.</p>
        </div>
        <div>
          <label className="text-zinc-300 text-sm font-bold mb-2 flex items-center gap-2"><Gauge className="w-4 h-4 text-rose-400" /> Density</label>
          <select value={density} onChange={(e) => { setDensity(e.target.value); writePref("aksrp-pref-density", e.target.value, "Density saved."); }} className={INPUT}>
            <option value="comfortable">Comfortable (default)</option>
            <option value="compact">Compact</option>
          </select>
          <p className="text-zinc-500 text-xs mt-2">Compact tightens spacing and card padding so more fits on screen.</p>
        </div>
      </div>

      {/* Account: bot DM preferences + quick-insert templates */}
      <form onSubmit={saveExtras} className="card p-6 space-y-6">
        <div>
          <h2 className="text-white font-extrabold flex items-center gap-2"><MessageCircle className="w-4 h-4 text-rose-400" /> Bot DMs &amp; templates</h2>
          <p className="text-zinc-500 text-xs mt-1">Saved to your account — used by the dashboard and the bot.</p>
        </div>
        <div>
          <label className="text-zinc-300 text-sm font-bold mb-2 flex items-center gap-2"><MessageCircle className="w-4 h-4 text-rose-400" /> DM me appeal/report outcomes</label>
          <select value={dmOnOutcome ? "on" : "off"} onChange={(e) => setDmOnOutcome(e.target.value === "on")} className={INPUT}>
            <option value="on">On — DM me when my appeals/reports are decided</option>
            <option value="off">Off — no outcome DMs</option>
          </select>
        </div>
        <div>
          <label className="text-zinc-300 text-sm font-bold mb-2 flex items-center gap-2"><MessageCircle className="w-4 h-4 text-rose-400" /> DM me weekly shift quota reminders</label>
          <select value={dmShiftReminders ? "on" : "off"} onChange={(e) => setDmShiftReminders(e.target.value === "on")} className={INPUT}>
            <option value="on">On — Friday quota reminder DM from the bot</option>
            <option value="off">Off — never DM me quota reminders</option>
          </select>
          <p className="text-zinc-500 text-xs mt-2">The bot checks this before sending your weekly quota reminder.</p>
        </div>
        <div>
          <label className="text-zinc-300 text-sm font-bold mb-2 flex items-center gap-2"><FileText className="w-4 h-4 text-rose-400" /> LOA reason template</label>
          <textarea value={loaTemplate} onChange={(e) => setLoaTemplate(e.target.value)} placeholder="e.g. Family emergency — will be mostly inactive, checking in when I can." maxLength={500} rows={3} className={`${INPUT} resize-y`} />
          <p className="text-zinc-500 text-xs mt-2">One-click insert on the Request LOA form (Staff Panel → LOA). Max 500 characters.</p>
        </div>
        <div>
          <label className="text-zinc-300 text-sm font-bold mb-2 flex items-center gap-2"><FileText className="w-4 h-4 text-rose-400" /> Trainer notes template</label>
          <textarea value={sessionNoteTemplate} onChange={(e) => setSessionNoteTemplate(e.target.value)} placeholder="e.g. Good comms, needs work on call priority. Passed with minor notes." maxLength={500} rows={3} className={`${INPUT} resize-y`} />
          <p className="text-zinc-500 text-xs mt-2">One-click insert on training attendee notes (Trainings page). Max 500 characters.</p>
        </div>
        <button type="submit" disabled={savingExtras} className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-500 text-white px-8 py-3 rounded-xl font-bold text-sm transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 shadow-lg shadow-rose-900/30">
          <Save className="w-4 h-4" /> {savingExtras ? "Saving…" : "Save DM prefs & templates"}
        </button>
      </form>
    </div>
  );
}
