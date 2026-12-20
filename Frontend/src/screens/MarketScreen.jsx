import { useEffect, useState } from "react";
import { Search, Plus, X, Phone, MessageCircle, Loader2, ArrowLeft, Shirt } from "lucide-react";
import { api, authHeader, API } from "../utils/api";

const price = (l) => (l.listing_type === "donate" || !l.price_npr ? "Free" : `Rs. ${l.price_npr}`);

function Thumb({ item, size = "w-14 h-14" }) {
  return item.image_url ? (
    <img src={item.image_url} alt={item.title} className={`${size} rounded-xl object-cover`} />
  ) : (
    <div className={`${size} rounded-xl bg-gray-100 flex items-center justify-center text-gray-400`}>
      <Shirt size={22} />
    </div>
  );
}

function Badges({ item }) {
  const grade = item.condition === "Repairable" ? "bg-orange-100 text-orange-700" : "bg-green-100 text-green-700";
  return (
    <div className="flex flex-wrap gap-1 mt-1">
      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${grade}`}>{item.condition}</span>
      {item.ai_verified && (
        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700">
          ✔ AI verified
        </span>
      )}
    </div>
  );
}

export default function MarketScreen({ goBack, result }) {
  const [meta, setMeta] = useState({ categories: [], types: [], conditions: [] });
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("All");
  const [type, setType] = useState("");
  const [selected, setSelected] = useState(null);
  const [showForm, setShowForm] = useState(!!result);

  useEffect(() => {
    api("/listings/meta").then(setMeta).catch(() => setError("Couldn't load filters."));
  }, []);

  const load = () => {
    setLoading(true);
    setError(null);
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (category !== "All") p.set("category", category);
    if (type) p.set("listing_type", type);
    return api(`/listings?${p}`)
      .then(setItems)
      .catch(() => setError("Couldn't load listings. Is the backend running?"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [q, category, type]);

  return (
    <div className="relative flex flex-col h-full bg-[#faf8f3]">
      <div className="px-4 pt-4 flex items-center gap-2">
        {goBack && <button onClick={goBack}><ArrowLeft size={20} /></button>}
        <h1 className="text-xl font-bold flex-1">Marketplace</h1>
      </div>

      <div className="px-4 mt-3">
        <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-2xl px-3 py-3">
          <Search size={18} className="text-gray-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search items..."
                 className="flex-1 outline-none text-sm bg-transparent" />
          {q && <button onClick={() => setQ("")}><X size={16} className="text-gray-400" /></button>}
        </div>
      </div>

      <div className="flex gap-2 px-4 mt-3 overflow-x-auto pb-1">
        {["All", ...meta.categories].map((c) => (
          <button key={c} onClick={() => setCategory(c)}
            className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium ${
              category === c ? "bg-green-600 text-white" : "bg-gray-100 text-gray-600"}`}>
            {c}
          </button>
        ))}
      </div>

      <div className="flex gap-4 px-4 mt-2 text-sm">
        {[{ value: "", label: "All" }, ...meta.types].map((t) => (
          <button key={t.label} onClick={() => setType(t.value)}
            className={type === t.value ? "font-bold text-green-700 border-b-2 border-green-600" : "text-gray-500"}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-4 mt-3 pb-4 space-y-3">
        {loading && <div className="flex justify-center py-8 text-gray-400"><Loader2 className="animate-spin" /></div>}
        {error && <p className="text-sm text-amber-700 bg-amber-50 rounded-lg p-3">{error}</p>}
        {!loading && !error && items.length === 0 && (
          <p className="text-center text-gray-400 text-sm py-8">No items yet. Be the first to list one!</p>
        )}

        {!loading && items.map((l) => (
          <button key={l.id} onClick={() => setSelected(l)}
            className="w-full text-left flex items-center gap-3 bg-white border border-gray-100 rounded-2xl p-3">
            <Thumb item={l} />
            <div className="flex-1 min-w-0">
              <p className="font-semibold truncate">{l.title}</p>
              <Badges item={l} />
              <p className="text-xs text-gray-500 mt-1 truncate">{l.size && `Size ${l.size} · `}{l.area}</p>
            </div>
            <p className={`font-bold ${price(l) === "Free" ? "text-emerald-700" : ""}`}>{price(l)}</p>
          </button>
        ))}

        <button onClick={() => setShowForm(true)}
          className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl border-2 border-dashed border-green-300 bg-green-50 text-green-800 font-semibold">
          <Plus size={18} /> List your item
        </button>
      </div>

      {selected && <DetailSheet item={selected} onClose={() => setSelected(null)} />}
      {showForm && (
        <ListingForm meta={meta} result={result} onClose={() => setShowForm(false)}
                     onDone={() => { setShowForm(false); load(); }} />
      )}
    </div>
  );
}

function DetailSheet({ item, onClose }) {
  const phone = (item.phone || "").replace(/\D/g, "");
  return (
    <div className="absolute inset-0 bg-black/40 flex items-end z-50" onClick={onClose}>
      <div className="bg-white w-full rounded-t-3xl p-5 max-h-[85%] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-start">
          <h2 className="text-lg font-bold">{item.title}</h2>
          <button onClick={onClose}><X size={20} /></button>
        </div>
        <div className="mt-3"><Thumb item={item} size="w-full h-52" /></div>
        <p className="text-2xl font-bold mt-3">{price(item)}</p>
        <Badges item={item} />
        <p className="text-sm text-gray-600 mt-3">{item.description || "No description."}</p>
        <p className="text-sm text-gray-500 mt-2">{item.size && `Size ${item.size} · `}{item.area}</p>
        {item.ai_verified && (
          <p className="text-xs text-emerald-700 bg-emerald-50 rounded-lg p-2 mt-3">
            Condition assessed by EcoThread AI from a photo. It is an estimate, so inspect the item before paying.
          </p>
        )}
        {phone && (
          <div className="flex gap-2 mt-4">
            <a href={`tel:${item.phone}`} className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border font-medium">
              <Phone size={16} /> Call
            </a>
            <a href={`https://wa.me/977${phone}`} target="_blank" rel="noreferrer"
               className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-green-600 text-white font-medium">
              <MessageCircle size={16} /> WhatsApp
            </a>
          </div>
        )}
        <p className="text-[11px] text-gray-400 mt-3">Meet in a public place. EcoThread doesn't handle payments.</p>
      </div>
    </div>
  );
}

function ListingForm({ meta, result, onClose, onDone }) {
  const [f, setF] = useState({
    title: result?.garment_type || "", category: "", size: "", condition: "",
    listing_type: "sell", price_npr: "", description: "", phone: "", area: "",
  });
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  // Prefill the saved contact details and the server's lists
  useEffect(() => {
    api("/me", { headers: authHeader() }).then((u) =>
      setF((p) => ({
        ...p,
        phone: p.phone || u.phone || "",
        area: p.area || u.area || "",
        category: p.category || meta.categories[0] || "",
        condition: p.condition ||
          (meta.conditions.includes(result?.grade) ? result.grade : meta.conditions[0] || ""),
      }))
    ).catch(() => {});
  }, [meta, result]);

  const submit = async () => {
    if (!f.title || !f.phone || !f.area) return setErr("Title, phone and area are required.");
    if (f.listing_type === "sell" && !f.price_npr) return setErr("Enter a price, or choose Free.");
    setBusy(true); setErr(null);
    try {
      let image_url = null;
      if (file) {
        const fd = new FormData();
        fd.append("file", file);
        image_url = (await api("/upload-image", { method: "POST", headers: authHeader(), body: fd })).url;
      }
      await api("/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeader() },
        body: JSON.stringify({
          ...f,
          price_npr: f.listing_type === "donate" ? 0 : Number(f.price_npr),
          scan_id: result?.scan_id || null,
          image_url,
        }),
      });
      onDone();
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const input = "w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none";
  return (
    <div className="absolute inset-0 bg-black/40 flex items-end z-50">
      <div className="bg-white w-full rounded-t-3xl p-5 max-h-[92%] overflow-y-auto space-y-3">
        <div className="flex justify-between">
          <h2 className="text-lg font-bold">List your item</h2>
          <button onClick={onClose}><X size={20} /></button>
        </div>
        {result?.scan_id && (
          <p className="text-xs text-emerald-700 bg-emerald-50 rounded-lg p-2">
            Prefilled from your scan. This listing will get the AI verified badge.
          </p>
        )}
        <input className={input} placeholder="Title" value={f.title} onChange={set("title")} />
        <div className="flex gap-2">
          <select className={input} value={f.category} onChange={set("category")}>
            {meta.categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <input className={input} placeholder="Size" value={f.size} onChange={set("size")} />
        </div>
        <select className={input} value={f.condition} onChange={set("condition")}>
          {meta.conditions.map((c) => <option key={c}>{c}</option>)}
        </select>
        <div className="flex gap-2">
          {meta.types.map((t) => (
            <button key={t.value} onClick={() => setF((p) => ({ ...p, listing_type: t.value }))}
              className={`flex-1 py-2 rounded-xl text-sm font-medium border ${
                f.listing_type === t.value ? "bg-green-600 text-white border-green-600" : "border-gray-200"}`}>
              {t.label}
            </button>
          ))}
        </div>
        {f.listing_type === "sell" && (
          <input className={input} type="number" min="0" placeholder="Price (NPR)"
                 value={f.price_npr} onChange={set("price_npr")} />
        )}
        <textarea className={input} rows={3} placeholder="Description (fabric, flaws, how long used)"
                  value={f.description} onChange={set("description")} />
        <input className={input} placeholder="Phone" value={f.phone} onChange={set("phone")} />
        <input className={input} placeholder="Area" value={f.area} onChange={set("area")} />
        <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files[0])} className="text-sm" />
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button onClick={submit} disabled={busy}
          className="w-full py-3 rounded-xl bg-green-600 text-white font-semibold disabled:opacity-60">
          {busy ? "Posting…" : "Post listing"}
        </button>
      </div>
    </div>
  );
}