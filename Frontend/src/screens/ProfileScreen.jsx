import { useEffect, useState } from "react";
import { User, Mail, LogOut, Leaf, Droplets, Recycle } from "lucide-react";
import { fetchImpact } from "../utils/listingApi";

export default function ProfileScreen({ user, onLogout }) {
  const [stats, setStats] = useState(null);
  const [impactError, setImpactError] = useState("");

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetchImpact(user)
      .then((data) => {
        if (!cancelled) {
          setStats(data);
          setImpactError("");
        }
      })
      .catch((error) => { if (!cancelled) setImpactError(error.message); });
    return () => { cancelled = true; };
  }, [user]);

  return (
    <div className="flex-1 overflow-y-auto bg-[#FAF9F4] px-5">
      <div className="flex flex-col items-center pt-6 pb-5">
        <div className="w-16 h-16 rounded-full bg-green-50 flex items-center justify-center mb-3">
          <User size={26} className="text-green-600" />
        </div>
        <div className="font-extrabold text-base">{user?.name || "EcoThread user"}</div>
        <div className="flex items-center gap-1 text-xs text-gray-500 mt-1">
          <Mail size={12} />
          <span>{user?.email}</span>
        </div>
      </div>

      <div className="text-xs font-extrabold text-gray-500 mb-2">YOUR IMPACT SO FAR · POTENTIAL</div>
      <div className="grid grid-cols-3 gap-2.5 mb-6">
        <StatBlock icon={<Leaf size={16} className="text-green-600" />} value={stats ? `${stats.potential_co2_kg}kg` : "—"} label="Potential CO₂e" />
        <StatBlock icon={<Droplets size={16} className="text-blue-600" />} value={stats ? `${stats.potential_water_l}L` : "—"} label="Potential water" />
        <StatBlock icon={<Recycle size={16} className="text-purple-600" />} value={stats ? stats.potential_reuse_items : "—"} label="Potential reuse items" />
      </div>
      <p className="text-xs text-gray-500 -mt-4 mb-6">Estimates assume reuse. Uploading an item does not confirm reuse.</p>
      {impactError && <p className="text-xs text-red-600 mb-2">{impactError}</p>}

      <div className="text-xs font-extrabold text-gray-500 mb-2">ACCOUNT</div>
      <div className="rounded-2xl border border-gray-200 mb-6 divide-y divide-gray-200">
        <Row label="Name" value={user?.name} />
        <Row label="Email" value={user?.email} />
      </div>

      <button
        onClick={onLogout}
        className="w-full flex items-center justify-center gap-2 rounded-2xl border border-red-200 text-red-500 py-3 font-bold text-sm mb-6"
      >
        <LogOut size={16} />
        Log out
      </button>
    </div>
  );
}

function StatBlock({ icon, value, label }) {
  return (
    <div className="rounded-2xl border border-gray-200 py-3 flex flex-col items-center gap-1">
      {icon}
      <span className="font-extrabold text-sm">{value}</span>
      <span className="text-[10px] text-gray-500">{label}</span>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between px-4 py-3">
      <span className="text-sm text-gray-500">{label}</span>
      <span className="text-sm font-bold">{value}</span>
    </div>
  );
}
