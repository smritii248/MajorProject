import { useEffect, useState } from "react";
import { ArrowLeft, ImagePlus } from "lucide-react";
import { publishMarketplaceListing } from "../utils/listingApi";

const CATEGORIES = ["T-shirt", "Shirt", "Jeans", "Trousers", "Dress", "Skirt", "Hoodie", "Jacket", "Shorts", "Top", "Other"];
const CONDITIONS = ["Like New", "Excellent", "Good", "Fair", "Damaged"];
const fieldClass = "w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm";

export default function MarketplaceForm({ user, item, onCancel, onPublished }) {
  const existing = item?.marketplace || {};
  const [details, setDetails] = useState({
    name: item?.name || "", category: existing.category || "", size: existing.size || "",
    condition: existing.condition || "", description: existing.description || "", price: existing.price || "",
  });
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!image) return;
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  function update(event) {
    setDetails((previous) => ({ ...previous, [event.target.name]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await publishMarketplaceListing(user, details, image, item?.image_url);
      onPublished();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex-1 min-h-0 w-full max-w-4xl overflow-y-auto bg-[#FAF9F4] px-5 pt-3 sm:px-8 xl:px-12">
      <div className="flex items-center gap-3 mb-4">
        <button type="button" onClick={onCancel} aria-label="Go back"><ArrowLeft size={20} /></button>
        <h1 className="font-extrabold text-lg">{existing.price ? "Edit listing" : "List your item"}</h1>
      </div>
      <form onSubmit={submit} className="grid grid-cols-1 gap-3 pb-6 sm:grid-cols-2">
        {item?.image_url ? (
          <img src={item.image_url} alt="Original garment" className="h-40 w-full rounded-2xl bg-green-50 object-contain sm:col-span-2" />
        ) : (
          <label className="flex min-w-0 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-green-300 bg-green-50 p-4 text-sm font-bold text-green-800 sm:col-span-2">
            {preview ? <img src={preview} alt="Selected garment" className="w-full h-32 object-contain" /> : <ImagePlus size={24} />}
            {image ? "Change image" : "Upload garment image"}
            <input type="file" accept="image/*" required={!image} className="w-full text-xs text-gray-600"
              onChange={(event) => setImage(event.target.files?.[0] || null)} />
          </label>
        )}
        <Field label="Item name" className="sm:col-span-2"><input name="name" value={details.name} onChange={update} maxLength={120} required className={fieldClass} /></Field>
        <Field label="Category">
          <select name="category" value={details.category} onChange={update} required className={fieldClass}>
            <option value="">Select category</option>
            {CATEGORIES.map((value) => <option key={value}>{value}</option>)}
          </select>
        </Field>
        <Field label="Size"><input name="size" value={details.size} onChange={update} maxLength={40} required className={fieldClass} placeholder="e.g. M" /></Field>
        <Field label="Condition">
          <select name="condition" value={details.condition} onChange={update} required className={fieldClass}>
            <option value="">Select condition</option>
            {CONDITIONS.map((value) => <option key={value}>{value}</option>)}
          </select>
        </Field>
        <Field label="Description" className="sm:col-span-2"><textarea name="description" value={details.description} onChange={update} maxLength={4000} required rows={3} className={fieldClass} /></Field>
        <Field label="Selling price (NPR)"><input name="price" type="number" min="0.01" max="9999999999.99" step="0.01" value={details.price} onChange={update} required className={fieldClass} /></Field>
        {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
        <button type="submit" disabled={busy} className="w-full rounded-2xl bg-green-600 py-3 text-sm font-extrabold text-white disabled:opacity-50 sm:col-span-2">
          {busy ? "Saving listing..." : existing.price ? "Save listing" : "Publish listing"}
        </button>
      </form>
    </div>
  );
}

function Field({ label, className = "", children }) {
  return <label className={`block min-w-0 space-y-1 ${className}`}><span className="text-xs font-bold text-gray-600">{label}</span>{children}</label>;
}
