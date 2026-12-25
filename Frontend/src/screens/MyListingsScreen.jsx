import { useEffect, useState } from "react";
import { fetchListingReport, fetchListings, markListingSold } from "../utils/listingApi";

const FILTERS = ["Sell", "Donate", "Recycle"];

export default function MyListingsScreen({ user, onViewReport, sellOnly = false, onPublish, onListingChanged }) {
  const [listings, setListings] = useState([]);
  const [loadingListings, setLoadingListings] = useState(true);
  const [listingError, setListingError] = useState("");
  const [loadingReportId, setLoadingReportId] = useState(null);
  const [reportError, setReportError] = useState("");
  const [filter, setFilter] = useState(sellOnly ? "Sell" : null);
  const visibleListings = filter
    ? listings.filter((item) => item.listing_type?.toLowerCase() === filter.toLowerCase())
    : listings;

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoadingListings(true);
    fetchListings(user)
      .then((data) => {
        if (!cancelled) {
          setListings(data.listings);
          setListingError("");
        }
      })
      .catch((error) => { if (!cancelled) setListingError(error.message); })
      .finally(() => { if (!cancelled) setLoadingListings(false); });
    return () => { cancelled = true; };
  }, [user]);

  async function handleMarkSold(listingId) {
    try {
      await markListingSold(user, listingId);
      setListings((prev) =>
        prev.map((l) => (l.id === listingId ? { ...l, status: "sold" } : l))
      );
      onListingChanged?.();
    } catch (err) {
      setListingError(err.message);
    }
  }

  async function handleViewReport(listingId) {
    setLoadingReportId(listingId);
    setReportError("");
    try {
      const data = await fetchListingReport(user, listingId);
      if (!data.report) throw new Error("No garment report is available for this listing.");
      onViewReport(data.report, data.image_url);
    } catch (error) {
      setReportError(error.message);
    } finally {
      setLoadingReportId(null);
    }
  }

  return (
    <div className="mx-auto flex-1 min-h-0 w-full max-w-6xl overflow-y-auto bg-[#FAF9F4] px-5 pt-6 sm:px-8 xl:px-12">
      <div className="text-xs font-extrabold text-gray-500 mb-2">{sellOnly ? "MY ITEMS" : "MY LISTINGS"}</div>
      {!sellOnly && <div className="flex gap-2 mb-4" aria-label="Filter listings">
        {FILTERS.map((type) => (
          <button
            key={type}
            type="button"
            aria-pressed={filter === type}
            onClick={() => setFilter((current) => current === type ? null : type)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
              filter === type ? "bg-green-600 text-white" : "bg-gray-100 text-gray-600"
            }`}
          >
            {type}
          </button>
        ))}
      </div>}
      {listingError && <p className="text-xs text-red-600 mb-2">{listingError}</p>}
      {reportError && <p className="text-xs text-red-600 mb-2">{reportError}</p>}
      {loadingListings ? (
        <div className="text-xs text-gray-400 mb-6">Loading your listings...</div>
      ) : listingError && listings.length === 0 ? null : listings.length === 0 ? (
        <div className="text-xs text-gray-400 mb-6">You haven't listed any items yet.</div>
      ) : visibleListings.length === 0 ? (
        <div className="text-xs text-gray-400 mb-6">No {filter?.toLowerCase()} listings yet.</div>
      ) : (
        <div className="mb-6 grid grid-cols-1 gap-2 md:grid-cols-2">
          {visibleListings.map((item) => (
            <ListingRow
              key={item.id}
              item={item}
              loadingReport={loadingReportId === item.id}
              onViewReport={() => handleViewReport(item.id)}
              onMarkSold={() => handleMarkSold(item.id)}
              onPublish={onPublish ? () => onPublish(item) : null}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ListingRow({ item, loadingReport, onViewReport, onMarkSold, onPublish }) {
  const impact = item.environmental_impact;
  const metric = (value, unit) => typeof value === "number" ? `${value}${unit}` : "—";
  return (
    <div className="min-w-0 rounded-2xl border border-gray-200 px-3 py-2.5">
      <button
        type="button"
        onClick={onViewReport}
        disabled={loadingReport}
        aria-label={`View garment report for ${item.name}`}
        className="w-full text-left disabled:opacity-60"
      >
        <div className="flex items-center gap-2.5">
          <img src={item.image_url} alt="" className="w-14 h-14 rounded-xl object-cover shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold">{item.name}</div>
            <div className="break-words text-[10px] text-gray-500">
              {item.garment_type.replaceAll("_", " ")} · {item.listing_type} · {item.status}
            </div>
          </div>
        </div>
        <div className="text-[10px] text-gray-500 mt-2">
          Potential {metric(impact?.co2_saved_kg, "kg CO₂e")} · {metric(impact?.water_saved_l, "L water")} · {metric(impact?.waste_diverted_kg, "kg waste")}
        </div>
        <div className="text-[10px] font-semibold text-green-700 mt-1">
          {loadingReport ? "Loading garment report..." : "View garment report"}
        </div>
      </button>
      {item.status === "active" && item.listing_type === "Sell" && (
        <div className="flex flex-wrap gap-2">
          <button onClick={onMarkSold}
            className="mt-2 text-[10px] font-bold text-green-600 border border-green-200 rounded-full px-2.5 py-1">
            Mark as sold
          </button>
          {onPublish && <button onClick={onPublish}
            className="mt-2 text-[10px] font-bold text-green-600 border border-green-200 rounded-full px-2.5 py-1">
            {item.marketplace ? "Edit marketplace listing" : "Publish to marketplace"}
          </button>}
        </div>
      )}
    </div>
  );
}
