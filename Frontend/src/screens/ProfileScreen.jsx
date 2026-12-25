import { useEffect, useState } from "react";
import { User, Mail, LogOut, Leaf, Droplets, Recycle } from "lucide-react";
import { fetchImpact, fetchSellerProfile, saveSellerProfile } from "../utils/listingApi";

export default function ProfileScreen({ user, onLogout }) {
  const [stats, setStats] = useState(null);
  const [impactError, setImpactError] = useState("");
  const [contact, setContact] = useState({ location: "", phone: "" });
  const [contactStatus, setContactStatus] = useState("");
  const [contactError, setContactError] = useState("");
  const [savingContact, setSavingContact] = useState(false);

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

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetchSellerProfile(user).then((data) => {
      if (!cancelled) setContact({ location: data.location || "", phone: data.phone || "" });
    }).catch((error) => { if (!cancelled) setContactError(error.message); });
    return () => { cancelled = true; };
  }, [user]);

  async function saveContact(event) {
    event.preventDefault();
    setSavingContact(true);
    setContactError("");
    setContactStatus("");
    try {
      await saveSellerProfile(user, contact);
      setContactStatus("Seller details saved.");
    } catch (error) {
      setContactError(error.message);
    } finally {
      setSavingContact(false);
    }
  }

  return (
    <div className="mx-auto flex-1 min-h-0 w-full max-w-6xl overflow-y-auto bg-[#FAF9F4] px-5 sm:px-8 xl:px-12">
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

      <form onSubmit={saveContact} className="rounded-2xl border border-gray-200 px-4 py-3 mb-6 space-y-3">
        <div className="font-extrabold text-sm">Seller details</div>
        <p className="text-xs text-gray-500">These details appear on your published listings.</p>
        <label className="block text-xs font-bold text-gray-600">Location
          <input value={contact.location} maxLength={160} onChange={(event) => {
            setContact({ ...contact, location: event.target.value }); setContactStatus("");
          }} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm font-normal" placeholder="City or area" />
        </label>
        <label className="block text-xs font-bold text-gray-600">Phone number
          <input type="tel" value={contact.phone} maxLength={40} onChange={(event) => {
            setContact({ ...contact, phone: event.target.value }); setContactStatus("");
          }} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm font-normal" />
        </label>
        {contactError && <p role="alert" className="text-xs text-red-600">{contactError}</p>}
        {contactStatus && <p role="status" className="text-xs text-green-700">{contactStatus}</p>}
        <button type="submit" disabled={savingContact} className="rounded-xl bg-green-600 text-white px-4 py-2 text-sm font-bold disabled:opacity-50">
          {savingContact ? "Saving..." : "Save seller details"}
        </button>
      </form>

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
