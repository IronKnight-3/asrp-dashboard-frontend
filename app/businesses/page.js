"use client";
import { useEffect, useState } from "react";
import { Store, Search, Plus, Check, X, Pencil, Package, TrendingUp, Clock } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/lib/realtime";
import { notify, confirmAction, promptAction } from "@/lib/dialog";

import Select from "@/components/Select";
const INPUT = "w-full bg-[#09090b] border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-rose-500/50 focus:ring-1 focus:ring-rose-500/50 transition-all placeholder:text-zinc-600";
const BTN = "inline-flex items-center justify-center gap-1.5 font-bold transition-all duration-200 ease-out active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer rounded-xl px-3 py-2 text-xs";
const BTN_RED = `${BTN} bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-900/30`;
const BTN_GHOST = `${BTN} bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-800`;
const BTN_GREEN = `${BTN} bg-emerald-600/15 hover:bg-emerald-500 text-emerald-300 hover:text-white border border-emerald-600/30`;
const TYPES = ["shop", "dealership", "garage", "restaurant", "bar", "pharmacy", "clothing", "other"];
const STAFF = ["moderation", "administration", "internal_affairs", "management", "ownership"];

export default function BusinessesPage() {
  const [list, setList] = useState([]);
  const [mine, setMine] = useState([]);
  const [pending, setPending] = useState([]);
  const [isStaff, setIsStaff] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ businessName: "", type: "shop", description: "", location: "", robloxName: "", characterName: "" });

  async function load() {
    setLoadError("");
    try {
      const [active, mineData] = await Promise.all([
        apiFetch("/api/businesses?status=active").then((r) => r.json()),
        apiFetch("/api/businesses/mine").then((r) => r.json()),
      ]);
      if (active.error || mineData.error) throw new Error(active.error || mineData.error);
      setList(Array.isArray(active.businesses) ? active.businesses : []);
      setMine(Array.isArray(mineData.businesses) ? mineData.businesses : []);
    } catch (error) {
      setLoadError(error.message || "Could not load businesses. Try again.");
    } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);
  useAutoRefresh(["economy"], () => {
    load();
    if (isStaff) apiFetch("/api/businesses?status=pending").then((r) => r.json()).then((pd) => setPending(pd.businesses || [])).catch(() => {});
  }, 30000);
  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => {
      if (STAFF.includes(d.role || "")) {
        setIsStaff(true);
        apiFetch("/api/businesses?status=pending").then((r) => r.json()).then((pd) => setPending(pd.businesses || [])).catch(() => {});
      }
    }).catch(() => {});
  }, []);

  async function apply(e) {
    e.preventDefault();
    if (form.businessName.trim().length < 2) return notify("Business name is required.", "error");
    setBusy(true);
    try {
      const res = await apiFetch("/api/businesses/apply", { method: "POST", body: JSON.stringify(form) });
      const d = await res.json().catch(() => ({}));
      if (d.error) return notify(d.error, "error");
      notify("Business application sent - staff will review it. Approval grants your characters the Business Owner job.");
      setForm({ businessName: "", type: "shop", description: "", location: "", robloxName: "", characterName: "" });
      load();
    } catch (error) { notify(error.message || "Could not submit the business application.", "error"); }
    finally { setBusy(false); }
  }

  async function review(b, status) {
    let reason = null;
    if (status === "denied") {
      reason = await promptAction({ title: `Deny ${b.businessName}?`, message: "The owner gets this reason by DM.", placeholder: "Reason for denial...", confirmText: "Deny", danger: true });
      if (reason === null) return;
    } else {
      const ok = await confirmAction({ title: `Approve ${b.businessName}?`, message: "It goes live on the directory and the owner's civilian characters get the Business Owner job.", confirmText: "Approve" });
      if (!ok) return;
    }
    const d = await apiFetch(`/api/businesses/${b._id}/review`, { method: "PATCH", body: JSON.stringify({ status, reason: reason || "" }) }).then((r) => r.json()).catch(() => ({}));
    if (d.error) return notify(d.error, "error");
    notify(status === "approved" ? "Business approved." : "Business denied.");
    setPending((rows) => rows.filter((x) => x._id !== b._id));
    load();
  }

  async function patchBusiness(id, body, okMsg) {
    const d = await apiFetch(`/api/businesses/${id}`, { method: "PATCH", body: JSON.stringify(body) }).then((r) => r.json()).catch((e) => ({ error: e.message }));
    if (d.error) return notify(d.error, "error");
    if (okMsg) notify(okMsg);
    load();
    return d.business;
  }

  async function manage(b) {
    const desc = await promptAction({ title: `Edit ${b.businessName}`, message: "Shop description shown on the directory:", placeholder: "Description...", confirmText: "Save", initialValue: b.description || "" });
    if (desc === null) return;
    const loc = await promptAction({ title: "Shop location", message: "In-game location text (e.g. Little Rock • Main Street):", placeholder: "Location...", confirmText: "Save", initialValue: b.location || "" });
    if (loc === null) return;
    await patchBusiness(b._id, { description: desc, location: loc }, "Business updated.");
  }

  async function addItem(b) {
    const name = await promptAction({ title: "Add stock item", message: "Item name:", placeholder: "e.g. Repair Kit", confirmText: "Next", required: true });
    if (!name) return;
    const price = await promptAction({ title: "Item price", message: `Price ($) for ${name}:`, placeholder: "500", confirmText: "Next", required: true });
    if (!price) return;
    const stock = await promptAction({ title: "Initial stock", message: `How many ${name} in stock?`, placeholder: "10", confirmText: "Add item", required: true });
    if (!stock) return;
    await patchBusiness(b._id, { invAction: "add", itemName: name, price: Number(price) || 0, stock: Number(stock) || 0 }, "Item added.");
  }

  async function editItem(b, item, field) {
    const cur = field === "stock" ? String(item.stock || 0) : String(item.price || 0);
    const v = await promptAction({ title: `${field === "stock" ? "Restock" : "Reprice"} ${item.name}`, message: field === "stock" ? "New stock count:" : "New price ($):", placeholder: cur, confirmText: "Save", initialValue: cur, required: true });
    if (!v) return;
    await patchBusiness(b._id, { invAction: field === "stock" ? "restock" : "setPrice", itemName: item.name, [field]: Number(v) || 0 }, "Item updated.");
  }

  async function sellItem(b, item) {
    const qty = await promptAction({ title: `Record sale - ${item.name}`, message: `Quantity sold (in stock: ${item.stock || 0} @ $${Number(item.price || 0).toLocaleString()}):`, placeholder: "1", confirmText: "Record sale", required: true });
    if (!qty) return;
    await patchBusiness(b._id, { invAction: "sell", itemName: item.name, qty: Number(qty) || 1 }, "Sale recorded in your ledger.");
  }

  async function removeItem(b, item) {
    const ok = await confirmAction({ title: `Remove ${item.name}?`, message: "It disappears from your shop inventory.", confirmText: "Remove", danger: true });
    if (!ok) return;
    await patchBusiness(b._id, { invAction: "remove", itemName: item.name }, "Item removed.");
  }

  const filtered = list.filter((b) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return [b.businessName, b.type, b.location, b.ownerCharacterName, b.ownerRobloxName].some((v) => String(v || "").toLowerCase().includes(s));
  });
  const myIds = new Set(mine.map((b) => b._id));

  const BusinessCard = ({ b, manageable }) => (
    <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-5 space-y-2">
      <div className="flex items-start justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <h3 className="text-white font-extrabold truncate">{b.businessName}</h3>
          <p className="text-zinc-500 text-xs">{String(b.type || "").toUpperCase()} · {b.ownerCharacterName || b.ownerRobloxName || "Unknown owner"}{b.location ? ` · ${b.location}` : ""}</p>
        </div>
        <span className={`text-[10px] font-bold uppercase rounded-full border px-2 py-0.5 ${b.open ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" : "bg-red-500/15 text-red-300 border-red-500/30"}`}>{b.open ? "Open" : "Closed"}</span>
      </div>
      {b.description && <p className="text-zinc-400 text-sm">{b.description}</p>}
      {Array.isArray(b.inventory) && b.inventory.length > 0 && (
        <div className="space-y-1 pt-1">
          {b.inventory.map((it) => (
            <div key={it.name} className="flex flex-wrap items-center gap-2 text-sm bg-black/30 border border-white/5 rounded-lg px-3 py-1.5">
              <span className="text-zinc-200 font-semibold">{it.name}</span>
              <span className="text-zinc-500 text-xs">${Number(it.price || 0).toLocaleString()} · {it.stock || 0} in stock</span>
              {manageable && (
                <span className="ml-auto flex gap-1">
                  <button onClick={() => sellItem(b, it)} className={`${BTN_GREEN} !px-2 !py-1`}><TrendingUp className="w-3 h-3" /> Sell</button>
                  <button onClick={() => editItem(b, it, "stock")} className={`${BTN_GHOST} !px-2 !py-1`}>Stock</button>
                  <button onClick={() => editItem(b, it, "price")} className={`${BTN_GHOST} !px-2 !py-1`}>Price</button>
                  <button onClick={() => removeItem(b, it)} className={`${BTN_GHOST} !px-2 !py-1 !border-red-500/30 hover:!bg-red-600/20`}><X className="w-3 h-3" /></button>
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      {manageable && (
        <div className="flex flex-wrap gap-1.5 pt-2">
          <button onClick={() => manage(b)} className={BTN_GHOST}><Pencil className="w-3.5 h-3.5" /> Edit shop</button>
          <button onClick={() => patchBusiness(b._id, { open: !b.open }, b.open ? "Shop closed." : "Shop opened.")} className={BTN_GHOST}><Clock className="w-3.5 h-3.5" /> {b.open ? "Close shop" : "Open shop"}</button>
          <button onClick={() => addItem(b)} className={BTN_GHOST}><Plus className="w-3.5 h-3.5" /> Add item</button>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight flex items-center gap-3">
          <Store className="w-8 h-8 text-rose-400" /> Businesses
        </h1>
        <p className="text-zinc-400 mt-1">Civilian-run shops across the county. Apply to run your own - approval grants the Business Owner job.</p>
      </div>

      {isStaff && pending.length > 0 && (
        <div className="bg-[#18181b] border border-amber-500/30 rounded-2xl p-5 space-y-3">
          <h2 className="text-amber-300 font-extrabold flex items-center gap-2"><Clock className="w-4 h-4" /> Business applications awaiting review ({pending.length})</h2>
          {pending.map((b) => (
            <div key={b._id} className="flex flex-wrap items-center gap-2 bg-black/40 border border-white/5 rounded-xl px-3.5 py-2.5">
              <span className="text-zinc-100 font-bold text-sm">{b.businessName}</span>
              <span className="text-zinc-500 text-xs uppercase">{b.type}</span>
              <span className="text-zinc-500 text-xs">{b.ownerCharacterName || b.ownerRobloxName}{b.location ? ` · ${b.location}` : ""}</span>
              {b.description && <span className="text-zinc-400 text-xs w-full">{b.description}</span>}
              <span className="ml-auto flex gap-1.5">
                <button onClick={() => review(b, "approved")} className={BTN_GREEN}><Check className="w-3.5 h-3.5" /> Approve</button>
                <button onClick={() => review(b, "denied")} className={`${BTN} bg-red-600/15 hover:bg-red-600 text-red-200 hover:text-white border border-red-600/30`}><X className="w-3.5 h-3.5" /> Deny</button>
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-5 items-start">
        <div className="space-y-5 lg:col-span-2">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-3.5" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search businesses, owners, locations..." className={`${INPUT} pl-9`} />
          </div>
          {loadError ? (
            <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-200"><p>{loadError}</p><button type="button" onClick={load} className="mt-2 text-xs font-bold underline">Try again</button></div>
          ) : loading ? (
            <p className="text-zinc-500 text-sm">Loading businesses...</p>
          ) : filtered.length === 0 ? (
            <p className="text-zinc-500 text-sm italic">{q.trim() ? "No businesses match your search." : "No businesses listed yet - be the first to apply."}</p>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {filtered.map((b) => <BusinessCard key={b._id} b={b} manageable={myIds.has(b._id)} />)}
            </div>
          )}
        </div>

        <div className="space-y-5">
          <form onSubmit={apply} className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-5 space-y-3 shadow-xl shadow-black/20">
            <h2 className="text-white font-extrabold flex items-center gap-2"><Plus className="w-4 h-4 text-rose-400" /> Open a business</h2>
            <input value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} placeholder="Business name" maxLength={60} className={INPUT} />
            <Select value={form.type} onChange={(v) => setForm({ ...form, type: v })} className={INPUT}>
              {TYPES.map((t) => <option key={t} value={t} className="capitalize">{t}</option>)}
            </Select>
            <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="Location (town / area)" maxLength={120} className={INPUT} />
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What do you sell / offer?" rows={3} maxLength={600} className={INPUT} />
            <input value={form.robloxName} onChange={(e) => setForm({ ...form, robloxName: e.target.value })} placeholder="Your Roblox username" maxLength={60} className={INPUT} />
            <input value={form.characterName} onChange={(e) => setForm({ ...form, characterName: e.target.value })} placeholder="CAD character name" maxLength={80} className={INPUT} />
            <button disabled={busy} className={`${BTN_RED} w-full py-2.5`}>Submit application</button>
          </form>

          {mine.length > 0 && (
            <div className="bg-[#18181b] border border-zinc-800/80 rounded-2xl p-5 space-y-2 shadow-xl shadow-black/20">
              <h2 className="text-white font-extrabold flex items-center gap-2"><Package className="w-4 h-4 text-rose-400" /> My applications</h2>
              {mine.map((b) => (
                <p key={b._id} className="text-sm text-zinc-300"><span className="font-bold text-white">{b.businessName}</span> <span className="text-[10px] font-bold uppercase rounded-full border px-1.5 py-0.5 bg-white/5 border-white/10 text-zinc-300">{b.status}</span></p>
              ))}
              <p className="text-zinc-500 text-xs">Manage stock, prices, shop info and sales (sales land in your Licenses-page ledger) from your business card in the directory.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
