import { useEffect, useState, useMemo } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ArrowLeft, Navigation, Loader2, ShoppingBag, Heart, Recycle } from "lucide-react";
import { sortByProximity, formatDistance } from "../utils/haversine";
import { fetchNearbyPlaces, fetchRoutingForGarment } from "../utils/placesApi";

// Fix default marker icons for Vite bundling
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const userIcon = new L.DivIcon({
  className: "",
  html: `<div style="width:16px;height:16px;border-radius:50%;background:#3b82f6;border:3px solid white;box-shadow:0 0 0 2px rgba(59,130,246,0.4)"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

const FILTERS = ["All", "Donate", "Sell", "Recycle"];

const ACTION_META = {
  Sell: { icon: ShoppingBag, badge: "bg-green-100 text-green-700", pill: "border-blue-200 text-blue-700" },
  Donate: { icon: Heart, badge: "bg-emerald-100 text-emerald-700", pill: "border-emerald-200 text-emerald-700" },
  Recycle: { icon: Recycle, badge: "bg-orange-100 text-orange-700", pill: "border-purple-200 text-purple-700" },
};

// Recenter the map whenever the user location resolves
function RecenterMap({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    if (lat && lng) map.setView([lat, lng], 13);
  }, [lat, lng, map]);
  return null;
}

export default function PlacesScreen({ goBack, result, chosenAction }) {
  const [userPos, setUserPos] = useState(null);
  const [places, setPlaces] = useState([]);
  const [recommendedAction, setRecommendedAction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeFilter, setActiveFilter] = useState(chosenAction || "All");

  // 1. Get the user's location
  useEffect(() => {
    if (!navigator.geolocation) {
      setError("Geolocation isn't supported on this device.");
      setUserPos({ lat: 27.7103, lng: 85.3222 }); // Kathmandu Valley fallback
      setLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => setUserPos({ lat: 27.7103, lng: 85.3222 }), // Kathmandu Valley fallback
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, []);

  // 2. Once we have a position, load places — routed by garment result if present
  useEffect(() => {
    if (!userPos) return;

    let cancelled = false;
    setLoading(true);

    const request = chosenAction
      ? fetchNearbyPlaces(userPos.lat, userPos.lng, 5)
      : result?.prediction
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
  }, [userPos, result, chosenAction]);

  // 3. Sort by Haversine distance from the user, nearest first
  const sortedPlaces = useMemo(() => {
    if (!userPos) return [];
    return sortByProximity(userPos.lat, userPos.lng, places);
  }, [userPos, places]);

  const visiblePlaces =
    activeFilter === "All" ? sortedPlaces : sortedPlaces.filter((p) => p.action === activeFilter);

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
              onClick={() => setActiveFilter(f)}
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

      {/* Map */}
      <div className="h-56 w-full shrink-0 rounded-2xl overflow-hidden mx-4 mb-3 border border-gray-100">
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
            <RecenterMap lat={userPos.lat} lng={userPos.lng} />

            <Marker position={[userPos.lat, userPos.lng]} icon={userIcon}>
              <Popup>You are here</Popup>
            </Marker>

            {visiblePlaces.map((place) => (
              <Marker key={place.id} position={[place.lat, place.lng]}>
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
          <div className="text-center py-8 text-gray-400 text-sm">
            No places found for this filter.
          </div>
        )}

        <div className="space-y-3">
          {!loading &&
            visiblePlaces.map((place) => {
              const meta = ACTION_META[place.action] || ACTION_META.Donate;
              const Icon = meta.icon;
              return (
                <div key={place.id} className="flex items-center gap-3">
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

        {!loading && visiblePlaces.length > 0 && (
          <a
            href={`https://www.openstreetmap.org/directions?to=${visiblePlaces[0].lat}%2C${visiblePlaces[0].lng}`}
            target="_blank"
            rel="noreferrer"
            className="mt-4 flex items-center justify-center gap-2 w-full py-3 rounded-xl border border-gray-200 text-gray-800 font-medium text-sm hover:bg-gray-50 transition-colors"
          >
            <Navigation size={16} /> Get directions
          </a>
        )}
      </div>
    </div>
  );
}
