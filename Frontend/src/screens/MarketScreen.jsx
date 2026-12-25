import { useEffect, useState } from "react";
import { ArrowLeft, Plus, Search } from "lucide-react";
import Pill from "../components/Pill";
import MarketplaceForm from "../components/MarketplaceForm";
import MyListingsScreen from "./MyListingsScreen";
import { fetchListings, fetchMarketplace } from "../utils/listingApi";

export default function MarketScreen({ user, draft, initialView, onViewReport }) {
  const [view, setView] = useState(draft ? "form" : initialView?.view || "explore");
  const [selectedId, setSelectedId] = useState(initialView?.id || null);
  const [editing, setEditing] = useState(draft || null);
  const [formReturn, setFormReturn] = useState(draft ? "items" : "explore");
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([fetchMarketplace(user), fetchListings(user)]).then(([market, mine]) => {
      const ownIds = new Set(mine.listings.map((item) => item.id));
      if (!cancelled) { setListings(market.listings.filter((item) => !ownIds.has(item.id))); setError(""); }
    }).catch((err) => { if (!cancelled) setError(err.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [user, revision]);

  useEffect(() => {
    function refreshOnFocus() {
      setRevision((value) => value + 1);
    }
    window.addEventListener("focus", refreshOnFocus);
    return () => window.removeEventListener("focus", refreshOnFocus);
  }, []);

  function openForm(item = null, returnView = view) {
    setEditing(item);
    setFormReturn(returnView);
    setNotice("");
    setView("form");
  }

  if (view === "form") {
    return <MarketplaceForm key={editing?.id || "new"} user={user} item={editing}
      onCancel={() => setView(formReturn)} onPublished={() => {
        setNotice("Listing published. Other users can now see it in Explore.");
        setRevision((value) => value + 1);
        setView("explore");
      }} />;
  }

  if (view === "items") {
    return (
      <div className="flex-1 min-h-0 flex flex-col bg-[#FAF9F4]">
        <div className="flex gap-2 px-5 pt-3">
          <Pill label="Explore Marketplace" onClick={() => setView("explore")} />
          <Pill label="My Items" active onClick={() => {}} />
        </div>
        <MyListingsScreen user={user} sellOnly onPublish={(item) => openForm(item, "items")}
          onListingChanged={() => setRevision((value) => value + 1)}
          onViewReport={(report, image) => onViewReport(report, image, { view: "items" })} />
      </div>
    );
  }

  const selected = listings.find((item) => item.id === selectedId);
  if (view === "detail") {
    return (
      <div className="mx-auto flex-1 min-h-0 w-full max-w-6xl overflow-y-auto bg-[#FAF9F4] px-5 pt-3 sm:px-8 xl:px-12">
        <div className="flex items-center gap-3 mb-4">
          <button onClick={() => setView("explore")} aria-label="Back to marketplace"><ArrowLeft size={20} /></button>
          <h1 className="font-extrabold text-lg">Listing details</h1>
        </div>
        {loading ? <p className="text-sm text-gray-500">Loading listing...</p> : !selected ? (
          <p className="text-sm text-gray-500">{error || "This listing is no longer available."}</p>
        ) : <ListingDetails item={selected} />}
      </div>
    );
  }

  const query = search.trim().toLowerCase();
  const visible = listings.filter((item) => [item.name, item.category, item.seller?.display_name, item.seller?.location]
    .some((value) => value?.toLowerCase().includes(query)));

  return (
    <div className="mx-auto flex-1 min-h-0 w-full max-w-[1600px] overflow-y-auto bg-[#FAF9F4] px-5 sm:px-8 xl:px-12">
      <div className="flex items-center justify-between pt-2 pb-3">
        <h1 className="font-extrabold text-lg">Marketplace</h1>
        <button onClick={() => setRevision((value) => value + 1)} className="text-xs font-bold text-green-700">Refresh</button>
      </div>
      <div className="flex items-center gap-2 rounded-xl border border-gray-200 px-3.5 py-2.5 mb-3.5">
        <Search size={15} className="text-gray-400" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search items..."
          aria-label="Search marketplace" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
      </div>
      <div className="flex gap-2 mb-4">
        <Pill label="Explore Marketplace" active onClick={() => {}} />
        <Pill label="My Items" onClick={() => setView("items")} />
      </div>
      <button onClick={() => openForm(null, "explore")}
        className="w-full flex items-center justify-center gap-2 rounded-2xl py-3 font-extrabold text-sm border-2 border-dashed border-green-300 bg-green-50 text-green-800 mb-4">
        <Plus size={16} /> List your item
      </button>
      {notice && <p role="status" className="text-xs text-green-700 mb-3">{notice}</p>}
      {loading && <p className="text-sm text-gray-500">Loading marketplace...</p>}
      {error && <p role="alert" className="text-xs text-red-600 mb-3">{error} <button onClick={() => setRevision((n) => n + 1)} className="underline">Retry</button></p>}
      {!loading && !error && visible.length === 0 && (query ? (
        <p className="text-sm text-gray-500">No matching listings.</p>
      ) : (
        <div className="rounded-2xl border border-gray-200 px-4 py-4 mb-4">
          <p className="text-sm font-extrabold">No listings from other sellers yet</p>
          <p className="text-xs text-gray-500 mt-1">Other users’ published Sell listings will appear here. Your own listings are in My Items.</p>
          <button onClick={() => setView("items")} className="text-xs font-bold text-green-700 mt-3">Open My Items</button>
        </div>
      ))}
      <div className="grid grid-cols-1 gap-3 pb-5 sm:grid-cols-2 2xl:grid-cols-3">
        {visible.map((item) => (
          <article key={item.id} className="rounded-2xl border border-gray-200 overflow-hidden bg-white">
            <button onClick={() => { setSelectedId(item.id); setView("detail"); }} className="block w-full text-left">
              <img src={item.image_url} alt={item.name} className="w-full h-36 object-cover" />
              <div className="px-3.5 py-3">
                <div className="flex min-w-0 justify-between gap-2 text-sm font-extrabold"><span className="min-w-0 truncate">{item.name}</span><span className="shrink-0 text-green-700">NPR {item.price}</span></div>
                <p className="text-xs text-gray-500 mt-1">{item.category} · {item.size} · {item.condition}</p>
                <p className="text-xs text-gray-500 mt-1">Seller · {item.seller.display_name || "EcoThread seller"}</p>
              </div>
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}

function ListingDetails({ item }) {
  return (
    <div className="pb-6">
      <img src={item.image_url} alt={item.name} className="w-full h-48 object-contain rounded-2xl bg-green-50 mb-3" />
      <div className="flex justify-between gap-2 items-start mb-2">
        <h2 className="min-w-0 flex-1 break-words text-lg font-extrabold">{item.name}</h2>
        <span className="shrink-0 font-extrabold text-green-700">NPR {item.price}</span>
      </div>
      <p className="text-sm text-gray-600 mb-3">{item.category} · {item.size} · {item.condition}</p>
      <p className="text-sm whitespace-pre-wrap mb-4">{item.description}</p>
      <div className="rounded-2xl border border-gray-200 px-4 py-3 mb-4 text-sm">
        <div className="font-extrabold mb-1">Seller</div>
        <p>{item.seller.display_name || "EcoThread seller"}</p>
        <p className="text-gray-600">Location · {item.seller.location || "Not provided"}</p>
        <p className="text-gray-600">Phone · {item.seller.phone || "Not provided"}</p>
      </div>
      {item.seller.phone ? (
        <a href={`tel:${item.seller.phone.replace(/[^\d+]/g, "")}`}
          className="block text-center w-full rounded-2xl bg-green-600 text-white py-3 text-sm font-bold mb-3">
          Contact seller to buy
        </a>
      ) : <p className="text-xs text-gray-500 mb-3">The seller has not provided a phone number for purchases.</p>}
    </div>
  );
}
