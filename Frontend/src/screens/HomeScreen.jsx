import { useEffect, useRef, useState } from "react";
import { Camera, Upload, Package, Bell, Leaf } from "lucide-react";
import StatCard from "../components/StatCard";
import CameraCapture from "../components/CameraCapture";
import { fetchImpact, uploadListing } from "../utils/listingApi";

export default function HomeScreen({ user, goReport, setResult }) {
  const [showCamera, setShowCamera] = useState(false);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef(null);
  const submitting = useRef(false);
  const [name, setName] = useState("");
  const [listingType, setListingType] = useState("Sell");
  const [totals, setTotals] = useState(null);
  const [impactError, setImpactError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetchImpact(user).then((data) => {
      if (!cancelled) { setTotals(data); setImpactError(""); }
    }).catch((error) => { if (!cancelled) setImpactError(error.message); });
    return () => { cancelled = true; };
  }, [user]);

  async function sendToBackend(frontFile, backFile) {
    if (submitting.current) return;
    submitting.current = true;
    setShowCamera(false);
    setLoading(true);
    try {
      const data = await uploadListing(user, frontFile, backFile, name, listingType);
      setResult(data);
      goReport();
    } catch (err) {
      console.error(err);
      alert(err.message || "Could not classify the garment.");
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  function handleFileUpload(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files || files.length === 0) {
      return;
    }
    if (files.length > 2) {
      alert("Please select one photo or two photos (front and back).");
      return;
    }
    sendToBackend(files[0], files[1] || files[0]);
  }

  return (
    <div className="flex-1 overflow-y-auto bg-[#FAF9F4] px-5">
      {showCamera && (
        <CameraCapture onComplete={sendToBackend} onCancel={() => setShowCamera(false)} />
      )}

      <input
        type="file"
        accept="image/*"
        multiple
        ref={fileInputRef}
        onChange={handleFileUpload}
        style={{ display: "none" }}
      />

      <div className="flex items-center justify-between pt-2 pb-4">
        <div className="flex items-center gap-1.5">
          <Leaf size={18} className="text-green-600" />
          <span className="font-extrabold text-base">EcoThread</span>
        </div>
        <Bell size={18} className="text-gray-400" />
      </div>

      <h1 className="text-lg font-extrabold mb-1">Assess a garment</h1>
      <p className="text-sm text-gray-500 mb-4">
        Take or upload a photo to get a condition report and save the item to My Listings.
      </p>

      <div className="flex gap-2 mb-3">
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120}
          placeholder="Item name (optional)" className="min-w-0 flex-1 rounded-xl border border-gray-200 px-3 py-2 text-sm" />
        <select value={listingType} onChange={(e) => setListingType(e.target.value)} aria-label="Listing type"
          className="rounded-xl border border-gray-200 px-2 py-2 text-sm">
          {["Sell", "Donate", "Exchange"].map((type) => <option key={type}>{type}</option>)}
        </select>
      </div>

      <button
        onClick={() => setShowCamera(true)}
        disabled={loading}
        className="w-full h-36 rounded-2xl border-2 border-dashed border-green-300 bg-green-50 flex flex-col items-center justify-center gap-2 mb-3 disabled:opacity-50"
      >
        <Camera size={26} className="text-green-600" />
        <div className="text-center">
          <div className="text-sm font-bold">{loading ? "Analyzing..." : "Take a photo"}</div>
          <div className="text-xs text-gray-500">guided front + back capture</div>
        </div>
      </button>

      <button
        onClick={() => fileInputRef.current.click()}
        disabled={loading}
        className="w-full flex items-center justify-center gap-2 rounded-2xl border border-gray-200 py-3 mb-2.5 font-bold text-sm disabled:opacity-50"
      >
        <Upload size={16} /> Upload from gallery
      </button>

      <button className="w-full flex items-center justify-center gap-2 rounded-2xl border border-gray-200 py-3 mb-6 font-bold text-sm">
        <Package size={16} /> Batch import
      </button>

      <div className="font-extrabold text-sm mb-2.5">Your impact so far · Potential</div>
      <div className="grid grid-cols-3 gap-2.5 mb-4">
        <StatCard value={totals ? `${totals.potential_co2_kg}kg` : "—"} label="Potential CO₂e" color="green" />
        <StatCard value={totals ? `${totals.potential_water_l}L` : "—"} label="Potential water" color="blue" />
        <StatCard value={totals ? totals.potential_reuse_items : "—"} label="Potential reuse items" color="orange" />
      </div>
      <p className="text-xs text-gray-500 mb-4">Estimates assume reuse. Uploading an item does not confirm reuse.</p>
      {impactError && <p className="text-xs text-red-600">{impactError}</p>}
    </div>
  );
}
