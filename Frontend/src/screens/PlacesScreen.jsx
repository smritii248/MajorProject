import { useEffect, useState, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  ArrowLeft, Navigation, Loader2, ShoppingBag, Heart, Recycle, Scissors, MapPin,
} from "lucide-react";
import { sortByProximity, formatDistance } from "../utils/haversine";
import { fetchNearbyPlaces, fetchRoutingForGarment } from "../utils/placesApi";
import { useGeolocation } from "../utils/useGeolocation";

// Fix default marker icons for Vite bundling
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const PIN_COLORS = {
  Donate: "#059669",
  Sell: "#2563eb",
  Recycle: "#c2410c",
  Repair: "#7c3aed",
};

const pinIcon = (action, active) => {
  const size = active ? 28 : 20;
  return new L.DivIcon({
    className: "",
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${
      PIN_COLORS[action] || "#444"
    };border:3px solid white;box-shadow:0 1px 6px rgba(0,0,0,.4)"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
};

const userIcon = new L.DivIcon({
  className: "",
  html: `<div style="width:16px;height:16px;border-radius:50%;background:#3b82f6;border:3px solid white;box-shadow:0 0 0 2px rgba(59,130,246,0.4)"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

const FILTERS = ["All", "Donate", "Sell", "Recycle", "Repair"];

const ACTION_META = {
  Sell:    { icon: ShoppingBag, badge: "bg-blue-100 text-blue-700",       pill: "border-blue-200 text-blue-700" },
  Donate:  { icon: Heart,       badge: "bg-emerald-100 text-emerald-700", pill: "border-emerald-200 text-emerald-700" },
  Recycle: { icon: Recycle,     badge: "bg-orange-100 text-orange-700",   pill: "border-orange-200 text-orange-700" },
  Repair:  { icon: Scissors,    badge: "bg-purple-100 text-purple-700",   pill: "border-purple-200 text-purple-700" },
};

// Fits the user and all visible pins in view, and fixes gray tiles
function FitMap({ user, places }) {
  const map = useMap();

  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 200);
    return () => clearTimeout(t);
  }, [map]);

  useEffect(() => {
    if (!user) return;
    const pts = [[user.lat, user.lng], ...places.map((p) => [p.lat, p.lng])];
    if (pts.length > 1) map.fitBounds(pts, { padding: [30, 30], maxZoom: 15 });
    else map.setView([user.lat, user.lng], 14);
  }, [user, places, map]);

  return null;
}

export default function PlacesScreen({ goBack, result }) {
  // 1. Real GPS via the hook (handles permission, timeout, fallback, retry)
  const { pos: userPos, accuracy, status, isFallback, message, retry } = useGeolocation();

  const [places, setPlaces] = useState([]);
  const [recommendedAction, setRecommendedAction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeFilter, setActiveFilter] = useState("All");
  const [activeId, setActiveId] = useState(null);

  // 2. Once we have a position, load places (routed by garment result if present)
  useEffect(() => {
    if (!userPos) return;

    let cancelled = false;
    setLoading(true);
    setError(null);

    const request = result?.prediction
      ? fetchRoutingForGarment(result.prediction, userPos.lat, userPos.lng, 5).then((res) => {
          if (!cancelled) setRecommendedAction(res.recommendedAction);
          return res.places;
        })
      : fetchNearbyPlaces(userPos.lat, userPos.lng, 5);

    request
      .then((results) => {
        if (!cancelled) setPlaces(results);
      })
      .catch(() => {
        if (!cancelled) setError("Couldn't load nearby places.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userPos, result]);

  // 3. Sort by Haversine distance, nearest first
  const sortedPlaces = useMemo(() => {
    if (!userPos) return [];
    return sortByProximity(userPos.lat, userPos.lng, places);
  }, [userPos, places]);

  const visiblePlaces =
    activeFilter === "All" ? sortedPlaces : sortedPlaces.filter((p) => p.action === activeFilter);

  const target = visiblePlaces.find((p) => p.id === activeId) || visiblePlaces[0];

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 flex items-center gap-2">
        {goBack && (
          <button onClick={goBack} className="p-1 -ml-1 rounded-full hover:bg-gray-100 text-gray-700">
            <ArrowLeft size={20} />
          </button>
        )}
        <h1 className="text-lg font-bold text-gray-900 flex-1 text-center -ml-6">Nearby places</h1>
      </div>

      {/* Filter pills */}
      <div className="flex gap-2 px-4 pb-3 overflow-x-auto">
        {FILTERS.map((f) => {
          const isActive = activeFilter === f;
          const meta = ACTION_META[f];
          return (
            <button
              key={f}
              onClick={() => {
                setActiveFilter(f);
                setActiveId(null);
              }}
              className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                isActive
                  ? "bg-green-700 text-white border-green-700"
                  : `bg-white ${meta ? meta.pill : "text-gray-600 border-gray-200"}`
              }`}
            >
              {f}
            </button>
          );
        })}
      </div>

      {recommendedAction && (
        <p className="mx-4 mb-2 text-sm text-green-700 bg-green-50 rounded-lg px-3 py-2">
          Recommended: <strong>{recommendedAction}</strong> — closest matching spots below
        </p>
      )}

      {/* Location status */}
      {status === "loading" && (
        <p className="mx-4 mb-2 text-xs text-gray-500 flex items-center gap-1">
          <Loader2 className="animate-spin" size={12} /> Getting your location…
        </p>
      )}

      {isFallback && (
        <div className="mx-4 mb-2 flex items-center justify-between gap-2 text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
          <span>{message} Showing central Kathmandu instead.</span>
          <button onClick={retry} className="shrink-0 font-semibold underline">
            Retry
          </button>
        </div>
      )}

      {status === "ok" && accuracy && (
        <p className="mx-4 mb-2 text-xs text-gray-500 flex items-center gap-1">
          <MapPin size={12} /> Using your location (±{accuracy} m)
          <button onClick={retry} className="ml-auto text-green-700 font-semibold">
            Refresh
          </button>
        </p>
      )}

      {/* Map */}
      <div className="map-wrap h-56 w-full shrink-0 rounded-2xl overflow-hidden mx-4 mb-3 border border-gray-100 relative z-0">
        {userPos ? (
          <MapContainer
            center={[userPos.lat, userPos.lng]}
            zoom={13}
            scrollWheelZoom={false}
            style={{ height: "100%", width: "100%" }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <FitMap user={userPos} places={visiblePlaces} />

            {status === "ok" && accuracy && (
              <Circle
                center={[userPos.lat, userPos.lng]}
                radius={accuracy}
                pathOptions={{ color: "#3b82f6", fillColor: "#3b82f6", fillOpacity: 0.12, weight: 1 }}
              />
            )}

            <Marker position={[userPos.lat, userPos.lng]} icon={userIcon}>
              <Popup>You are here</Popup>
            </Marker>

            {visiblePlaces.map((place) => (
              <Marker
                key={place.id}
                position={[place.lat, place.lng]}
                icon={pinIcon(place.action, place.id === activeId)}
                eventHandlers={{ click: () => setActiveId(place.id) }}
              >
                <Popup>
                  <strong>{place.name}</strong>
                  <br />
                  {place.action} · {formatDistance(place.distanceKm)}
                  <br />
                  {place.statusText}
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        ) : (
          <div className="h-full w-full flex items-center justify-center bg-gray-50 text-gray-400">
            <Loader2 className="animate-spin mr-2" size={18} /> Locating you…
          </div>
        )}
      </div>

      {error && (
        <p className="mx-4 mb-2 text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2">{error}</p>
      )}

      {/* List */}
      <div className="flex-1 overflow-y-auto px-4 pb-4">
        {loading && (
          <div className="flex items-center justify-center py-8 text-gray-400 text-sm">
            <Loader2 className="animate-spin mr-2" size={16} /> Finding nearby places…
          </div>
        )}

        {!loading && (
          <p className="text-sm font-semibold text-gray-900 mb-2">
            {visiblePlaces.length} {visiblePlaces.length === 1 ? "place" : "places"} near you
          </p>
        )}

        {!loading && visiblePlaces.length === 0 && (
          <div className="text-center py-8 text-gray-400 text-sm">No places found for this filter.</div>
        )}

        <div className="space-y-1">
          {!loading &&
            visiblePlaces.map((place) => {
              const meta = ACTION_META[place.action] || ACTION_META.Donate;
              const Icon = meta.icon;
              return (
                <div
                  key={place.id}
                  onClick={() => setActiveId(place.id)}
                  className={`flex items-center gap-3 cursor-pointer rounded-xl p-1.5 transition-colors ${
                    place.id === activeId ? "bg-green-50" : ""
                  }`}
                >
                  <div className={`shrink-0 p-2.5 rounded-xl ${meta.badge}`}>
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-gray-900 truncate">{place.name}</p>
                    <p className="text-xs text-gray-500 truncate">
                      {formatDistance(place.distanceKm)} · {place.statusText}
                    </p>
                  </div>
                  <span className={`shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full ${meta.badge}`}>
                    {place.action}
                  </span>
                </div>
              );
            })}
        </div>

        {!loading && target && (
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${target.lat},${target.lng}`}
            target="_blank"
            rel="noreferrer"
            className="mt-4 flex items-center justify-center gap-2 w-full py-3 rounded-xl border border-gray-200 text-gray-800 font-medium text-sm hover:bg-gray-50 transition-colors"
          >
            <Navigation size={16} /> Directions to {target.name}
          </a>
        )}
      </div>
    </div>
  );
}