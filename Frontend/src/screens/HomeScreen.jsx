import { useRef, useState } from "react";
import { Camera, Upload, Package, Bell, Leaf } from "lucide-react";
import StatCard from "../components/StatCard";
import CameraCapture from "../components/CameraCapture";

export default function HomeScreen({ goReport, setResult }) {
  const [showCamera, setShowCamera] = useState(false);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef(null);

  async function sendToBackend(frontFile, backFile) {
    setShowCamera(false);
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("front", frontFile);
      formData.append("back", backFile);

      const response = await fetch("http://127.0.0.1:8000/classify", {
        method: "POST",
        body: formData,
      });
      if (!response.ok) throw new Error("Backend error");
      const data = await response.json();

      setResult(data);
      goReport();
    } catch (err) {
      console.error(err);
      alert("Something went wrong reaching the backend. Is it running?");
    } finally {
      setLoading(false);
    }
  }

  function handleFileUpload(e) {
    const files = e.target.files;
    if (!files || files.length < 2) {
      alert("Please select two photos: front and back of the garment.");
      return;
    }
    sendToBackend(files[0], files[1]);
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
        Take or upload a photo to get a condition report
      </p>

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

      <div className="font-extrabold text-sm mb-2.5">Your impact so far</div>
      <div className="grid grid-cols-3 gap-2.5 mb-4">
        <StatCard value="4.2kg" label="CO2 saved" color="green" />
        <StatCard value="310L" label="Water saved" color="blue" />
        <StatCard value="3" label="Items reused" color="orange" />
      </div>
    </div>
  );
}