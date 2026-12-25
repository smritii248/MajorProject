import { useCallback, useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ArrowLeft, Navigation, Loader2, ShoppingBag, Heart, Recycle, Search, MapPin } from "lucide-react";
import { formatDistance, haversineDistanceKm } from "../utils/haversine";
import { distanceToRouteMeters } from "../utils/routeProgress";
import { fetchNearbyPlaces, fetchPlaceRoute, matchesPlaceFilter, searchLocations } from "../utils/placesApi";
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

const FILTERS = ["All", "Sell", "NGO", "Donation", "Donate", "Recycle"];
const FILTER_LABELS = {
  All: "All", Sell: "Thrift stores", NGO: "NGOs & INGOs",
  Donation: "Donation centers", Donate: "Donate", Recycle: "Recycle",
};
const ACTION_META = {
  Sell: { icon: ShoppingBag, badge: "bg-green-100 text-green-700", pill: "border-blue-200 text-blue-700" },
  Donate: { icon: Heart, badge: "bg-emerald-100 text-emerald-700", pill: "border-emerald-200 text-emerald-700" },
  Recycle: { icon: Recycle, badge: "bg-orange-100 text-orange-700", pill: "border-purple-200 text-purple-700" },
};

function MapViewport({ userPos, searchOrigin, selectedPlace, route, selectingStart }) {
  const map = useMap();
  useEffect(() => {
    if (route && !selectingStart) {
      map.fitBounds(L.latLngBounds(route.positions), { padding: [20, 20], maxZoom: 16 });
    } else if (!selectingStart && selectedPlace) {
      map.panTo([selectedPlace.lat, selectedPlace.lng]);
    } else if (!selectingStart && searchOrigin) {
      map.setView([searchOrigin.lat, searchOrigin.lng], 13);
    }
  }, [map, searchOrigin, selectedPlace, route, selectingStart]);
  useEffect(() => {
    if (route && userPos?.source === "device" && !selectingStart) {
      const position = [userPos.lat, userPos.lng];
      if (!map.getBounds().pad(-0.15).contains(position)) map.panTo(position);
    }
  }, [map, userPos, route, selectingStart]);
  return null;
}

function StartPointPicker({ enabled, onPick }) {
  useMapEvents({
    click(event) {
      if (enabled) onPick(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

function locationErrorMessage(error) {
  if (error.code === 1) {
    return "Location access was denied. Allow it in your browser and device settings, or search for an area below.";
  }
  if (error.code === 3) {
    return "Finding your location timed out. Try again or search for an area below.";
  }
  return "Your device couldn't determine its location. Check location services or search for an area below.";
}

export default function PlacesScreen({ goBack, chosenAction }) {
  const [userPos, setUserPos] = useState(null);
  const [searchOrigin, setSearchOrigin] = useState(null);
  const [selectingStart, setSelectingStart] = useState(false);
  const [locationState, setLocationState] = useState("locating");
  const [locationError, setLocationError] = useState("");
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [radiusKm, setRadiusKm] = useState(2);
  const [placesPartial, setPlacesPartial] = useState(false);
  const [places, setPlaces] = useState([]);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placesError, setPlacesError] = useState("");
  const [placesAttempt, setPlacesAttempt] = useState(0);
  const [activeFilter, setActiveFilter] = useState(
    FILTERS.includes(chosenAction) ? chosenAction : "Sell"
  );
  const [selectedId, setSelectedId] = useState(null);
  const [route, setRoute] = useState(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState("");
  const routeRequest = useRef(null);
  const locationRequest = useRef(0);
  const watchId = useRef(null);
  const hasFix = useRef(false);
  const navigationActive = useRef(false);
  const routeProgress = useRef({ lastFix: "", offRouteCount: 0, lastReroute: 0 });
  const searchRequest = useRef(null);

  const clearRoute = useCallback(() => {
    routeRequest.current?.abort();
    routeRequest.current = null;
    setRoute(null);
    setRouteLoading(false);
    setRouteError("");
    navigationActive.current = false;
    routeProgress.current = { lastFix: "", offRouteCount: 0, lastReroute: 0 };
  }, []);

  const stopWatching = useCallback(() => {
    locationRequest.current += 1;
    if (watchId.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchId.current);
    }
    watchId.current = null;
  }, []);

  const locateUser = useCallback(() => {
    stopWatching();
    const request = locationRequest.current;
    hasFix.current = false;
    searchRequest.current?.abort();
    searchRequest.current = null;
    setSearchLoading(false);
    setSearchResults(null);
    setSearchError("");
    setUserPos(null);
    setSearchOrigin(null);
    setSelectingStart(false);
    setPlaces([]);
    setPlacesLoading(false);
    setPlacesError("");
    setSelectedId(null);
    setRadiusKm(2);
    setPlacesPartial(false);
    clearRoute();
    setLocationState("locating");
    setLocationError("");
    if (!window.isSecureContext || !navigator.geolocation) {
      setLocationState("error");
      setLocationError("Automatic location requires HTTPS or localhost. Search for an area below.");
      return;
    }
    const startWatch = (highAccuracy) => {
      watchId.current = navigator.geolocation.watchPosition(({ coords }) => {
        if (request !== locationRequest.current) return;
        const next = {
          lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy, source: "device",
        };
        hasFix.current = true;
        setUserPos((previous) => previous &&
          haversineDistanceKm(previous.lat, previous.lng, next.lat, next.lng) < 0.01
          ? previous : next);
        setSearchOrigin((previous) => !previous || (!navigationActive.current &&
          haversineDistanceKm(previous.lat, previous.lng, next.lat, next.lng) > 1)
          ? next : previous);
        setLocationState("ready");
        setLocationError("");
      }, (error) => {
        if (request !== locationRequest.current) return;
        if (highAccuracy && error.code !== 1 && !hasFix.current) {
          if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
          startWatch(false);
          return;
        }
        setLocationError(locationErrorMessage(error));
        if (!hasFix.current) setLocationState("error");
        if (error.code === 1) stopWatching();
      }, { enableHighAccuracy: highAccuracy, timeout: 15000, maximumAge: 10000 });
    };
    startWatch(true);
  }, [clearRoute, stopWatching]);

  useEffect(() => {
    locateUser();
    return () => {
      stopWatching();
      searchRequest.current?.abort();
      searchRequest.current = null;
    };
  }, [locateUser, stopWatching]);

  useEffect(() => {
    if (!searchOrigin) return;
    const controller = new AbortController();
    let cancelled = false;
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 80000);
    setPlacesLoading(true);
    setPlacesError("");
    setPlaces([]);
    fetchNearbyPlaces(searchOrigin.lat, searchOrigin.lng, activeFilter, controller.signal)
      .then((results) => {
        if (!cancelled) {
          setPlaces(results.places);
          setRadiusKm(results.radiusKm);
          setPlacesPartial(results.partial);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setPlacesError(timedOut
            ? "The nearby place search timed out. Please try again."
            : error.message || "Couldn't load nearby places. Please try again.");
        }
      })
      .finally(() => {
        clearTimeout(timeout);
        if (!cancelled) setPlacesLoading(false);
      });
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [searchOrigin, placesAttempt, activeFilter]);

  useEffect(() => () => {
    routeRequest.current?.abort();
    routeRequest.current = null;
  }, []);

  const visiblePlaces = places.filter((place) => matchesPlaceFilter(place, activeFilter));
  const selectedPlace = visiblePlaces.find((place) => place.id === selectedId) || null;

  useEffect(() => {
    if (!route || !selectedPlace || userPos?.source !== "device") return;
    const progress = routeProgress.current;
    const fix = `${userPos.lat},${userPos.lng}`;
    if (progress.lastFix === fix) return;
    progress.lastFix = fix;
    if (userPos.accuracy > 100) return;
    const tolerance = Math.max(50, (userPos.accuracy || 0) * 1.5);
    const offRoute = distanceToRouteMeters(userPos, route.positions) > tolerance;
    progress.offRouteCount = offRoute ? progress.offRouteCount + 1 : 0;
    if (progress.offRouteCount < 2 || Date.now() - progress.lastReroute < 20000 || routeRequest.current) return;

    progress.offRouteCount = 0;
    progress.lastReroute = Date.now();
    const controller = new AbortController();
    routeRequest.current = controller;
    const timeout = setTimeout(() => controller.abort(), 45000);
    setRouteLoading(true);
    fetchPlaceRoute(userPos, selectedPlace, controller.signal)
      .then((nextRoute) => {
        if (routeRequest.current === controller) {
          setRoute(nextRoute);
          setRouteError("");
        }
      })
      .catch(() => {
        if (routeRequest.current === controller) setRouteError("Couldn't refresh the route. Try Get Directions again.");
      })
      .finally(() => {
        clearTimeout(timeout);
        if (routeRequest.current === controller) {
          routeRequest.current = null;
          setRouteLoading(false);
        }
      });
  }, [userPos, route, selectedPlace]);

  async function searchArea(event) {
    event.preventDefault();
    const query = searchText.trim();
    if (query.length < 2) {
      setSearchError("Enter at least two characters for a city, area, or address.");
      return;
    }
    searchRequest.current?.abort();
    const controller = new AbortController();
    searchRequest.current = controller;
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 20000);
    setSearchLoading(true);
    setSearchError("");
    setSearchResults(null);
    try {
      const results = await searchLocations(query, controller.signal);
      if (searchRequest.current === controller) setSearchResults(results);
    } catch (error) {
      if (searchRequest.current === controller) {
        setSearchError(timedOut ? "Area search timed out. Please try again." : error.message);
      }
    } finally {
      clearTimeout(timeout);
      if (searchRequest.current === controller) {
        searchRequest.current = null;
        setSearchLoading(false);
      }
    }
  }

  function selectLocation(location, source = "search") {
    stopWatching();
    searchRequest.current?.abort();
    searchRequest.current = null;
    setSearchLoading(false);
    setSearchResults(null);
    setSearchError("");
    setLocationError("");
    setLocationState("ready");
    setSelectingStart(false);
    setSelectedId(null);
    setRadiusKm(2);
    clearRoute();
    const start = { lat: location.lat, lng: location.lng, source, name: location.name };
    setUserPos(start);
    setSearchOrigin(start);
  }

  function selectPlace(id) {
    if (id === selectedId) return;
    clearRoute();
    setSelectedId(id);
  }

  function changeFilter(filter) {
    if (filter === activeFilter) return;
    clearRoute();
    setSelectedId(null);
    setRadiusKm(2);
    setActiveFilter(filter);
  }

  async function getDirections() {
    if (!userPos || !selectedPlace) return;
    clearRoute();
    const controller = new AbortController();
    routeRequest.current = controller;
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 45000);
    setRouteLoading(true);
    try {
      const nextRoute = await fetchPlaceRoute(userPos, selectedPlace, controller.signal);
      if (routeRequest.current === controller) {
        navigationActive.current = true;
        routeProgress.current = {
          lastFix: `${userPos.lat},${userPos.lng}`, offRouteCount: 0, lastReroute: Date.now(),
        };
        setRoute(nextRoute);
      }
    } catch (error) {
      if (routeRequest.current === controller) {
        setRouteError(timedOut
          ? "The route request timed out. Please try again."
          : error.message || "Couldn't load directions. Please try again.");
      }
    } finally {
      clearTimeout(timeout);
      if (routeRequest.current === controller) {
        routeRequest.current = null;
        setRouteLoading(false);
      }
    }
  }

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-white">
      <div className="px-4 pt-4 pb-3 flex items-center gap-2">
        {goBack && (
          <button onClick={goBack} aria-label="Back to garment report" className="p-1 -ml-1 rounded-full hover:bg-gray-100 text-gray-700">
            <ArrowLeft size={20} />
          </button>
        )}
        <h1 className="min-w-0 flex-1 text-lg font-bold text-gray-900">Nearby places</h1>
      </div>

      <div className="flex gap-2 px-4 pb-3 overflow-x-auto">
        {FILTERS.map((filter) => {
          const meta = ACTION_META[filter] || (["NGO", "Donation"].includes(filter) ? ACTION_META.Donate : null);
          return (
            <button
              key={filter}
              onClick={() => changeFilter(filter)}
              aria-pressed={activeFilter === filter}
              className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                activeFilter === filter
                  ? "bg-green-700 text-white border-green-700"
                  : `bg-white ${meta ? meta.pill : "text-gray-600 border-gray-200"}`
              }`}
            >
              {FILTER_LABELS[filter]}
            </button>
          );
        })}
      </div>

      <div className="px-4 pb-3">
        <form onSubmit={searchArea} className="flex gap-2">
          <label className="sr-only" htmlFor="place-area">City, area, or address</label>
          <input
            id="place-area"
            value={searchText}
            onChange={(event) => {
              searchRequest.current?.abort();
              searchRequest.current = null;
              setSearchLoading(false);
              setSearchText(event.target.value);
              setSearchResults(null);
              setSearchError("");
            }}
            placeholder="City, area, or address"
            maxLength={160}
            className="min-w-0 flex-1 rounded-xl border border-gray-200 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={searchLoading}
            className="flex items-center gap-1 rounded-xl bg-green-700 px-3 text-sm font-medium text-white disabled:opacity-60"
          >
            {searchLoading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
            Search
          </button>
        </form>
        {locationState === "locating" && (
          <p className="mt-2 flex items-center gap-2 text-xs text-gray-500">
            <Loader2 size={14} className="animate-spin" /> Locating you…
          </p>
        )}
        {locationState === "error" && (
          <p className="mt-2 text-xs text-amber-800">{locationError}</p>
        )}
        {locationState === "ready" && locationError && (
          <p className="mt-2 text-xs text-amber-800">Location updates paused. {locationError}</p>
        )}
        {userPos?.source === "search" && (
          <p className="mt-2 text-xs text-gray-600">Searching near {userPos.name}</p>
        )}
        {userPos?.source === "map" && (
          <p className="mt-2 text-xs text-gray-600">Using the start selected on the map.</p>
        )}
        {(locationState === "error" || locationError || (userPos && userPos.source !== "device")) && (
          <button type="button" onClick={locateUser} className="mt-1 text-xs font-semibold text-green-700 underline">
            Use my current location
          </button>
        )}
        <button
          type="button"
          onClick={() => setSelectingStart((value) => !value)}
          className="mt-2 flex items-center gap-1 text-xs font-semibold text-green-700"
        >
          <MapPin size={14} /> {selectingStart ? "Cancel map selection" : "Set start on map"}
        </button>
        {selectingStart && <p className="mt-1 text-xs text-gray-600">Pan or zoom, then tap the map to set your start.</p>}
        {searchError && <p className="mt-2 text-xs text-amber-800">{searchError}</p>}
        {searchResults && (
          searchResults.length ? (
            <div className="mt-2 max-h-28 overflow-y-auto rounded-xl border border-gray-200 divide-y divide-gray-100">
              {searchResults.map((location) => (
                <button
                  key={`${location.lat},${location.lng}`}
                  type="button"
                  onClick={() => selectLocation(location)}
                  className="block w-full px-3 py-2 text-left text-xs text-gray-700 hover:bg-green-50"
                >
                  {location.name}
                </button>
              ))}
            </div>
          ) : <p className="mt-2 text-xs text-gray-600">No matching areas found. Try a more specific address.</p>
        )}
        <p className="mt-1 text-[10px] text-gray-500">Location search © OpenStreetMap contributors</p>
      </div>

      <div className="relative z-0 h-[min(35dvh,18rem)] min-h-48 shrink-0 rounded-2xl overflow-hidden mx-4 mb-3 border border-gray-100 lg:h-[34vh] lg:max-h-[440px]">
          <MapContainer
            center={[0, 0]}
            zoom={2}
            scrollWheelZoom={false}
            style={{ height: "100%", width: "100%" }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapViewport userPos={userPos} searchOrigin={searchOrigin} selectedPlace={selectedPlace} route={route} selectingStart={selectingStart} />
            <StartPointPicker enabled={selectingStart} onPick={(lat, lng) => selectLocation({ lat, lng }, "map")} />
            {userPos && (
              <Marker position={[userPos.lat, userPos.lng]} icon={userIcon}>
                <Popup>{userPos.source === "device" ? "Your location" : "Selected start"}</Popup>
              </Marker>
            )}
            {!selectingStart && visiblePlaces.map((place) => (
              <Marker
                key={place.id}
                position={[place.lat, place.lng]}
                eventHandlers={{ click: () => selectPlace(place.id) }}
                opacity={selectedId && selectedId !== place.id ? 0.65 : 1}
              >
                <Popup>
                  <strong>{place.name}</strong>
                  <br />
                  {place.type} · {formatDistance(place.distanceKm)} away
                </Popup>
              </Marker>
            ))}
            {route && <Polyline positions={route.positions} pathOptions={{ color: "#15803d", weight: 5 }} />}
          </MapContainer>
        </div>

      {route && (
        <div className="mx-4 mb-2 rounded-xl bg-green-50 px-3 py-2 text-sm text-green-800">
          Walking route{userPos?.source !== "device" ? " from selected start" : ""} · {formatDistance(route.distanceKm)} · {route.durationMinutes} min estimated
          <a
            href="https://www.openstreetmap.org/fixthemap"
            target="_blank"
            rel="noreferrer"
            className="block text-xs underline"
          >
            Report a map issue
          </a>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-3">
        {placesLoading && (
          <div className="flex items-center justify-center py-6 text-gray-400 text-sm">
            <Loader2 className="animate-spin mr-2" size={16} /> Finding nearby places…
          </div>
        )}
        {placesError && (
          <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
            <p>{placesError}</p>
            <button className="mt-2 font-semibold underline" onClick={() => setPlacesAttempt((n) => n + 1)}>
              Retry search
            </button>
          </div>
        )}
        {locationState === "ready" && !placesLoading && !placesError && (
          <>
            <p className="text-sm font-semibold text-gray-900 mb-2">
              {visiblePlaces.length === 10 ? "Nearest 10 places" : `${visiblePlaces.length} ${visiblePlaces.length === 1 ? "place" : "places"} found`} · within {radiusKm} km
            </p>
            {placesPartial && (
              <p className="mb-2 text-xs text-amber-800">
                Search coverage may be limited. Retry to check for more places.{" "}
                <button className="font-semibold underline" onClick={() => setPlacesAttempt((n) => n + 1)}>Retry</button>
              </p>
            )}
            {visiblePlaces.length === 0 && (
              <div className="text-center py-6 text-gray-500 text-sm">
                <p>No mapped places found for this filter.</p>
              </div>
            )}
            <div className="space-y-2">
              {visiblePlaces.map((place) => {
                const meta = ACTION_META[place.action];
                const Icon = meta.icon;
                return (
                  <button
                    key={place.id}
                    onClick={() => selectPlace(place.id)}
                    aria-pressed={selectedId === place.id}
                    className={`w-full text-left flex items-center gap-3 rounded-xl border p-2.5 ${
                      selectedId === place.id ? "border-green-600 bg-green-50" : "border-gray-100 bg-white"
                    }`}
                  >
                    <div className={`shrink-0 p-2.5 rounded-xl ${meta.badge}`}><Icon size={18} /></div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-gray-900 truncate">{place.name}</p>
                      <p className="text-xs text-gray-500 truncate">{place.type} · {formatDistance(place.distanceKm)} away</p>
                      {place.address && <p className="text-xs text-gray-500 truncate">{place.address}</p>}
                    </div>
                    <span className={`shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full ${meta.badge}`}>
                      {place.kind === "NGO" ? "NGO / INGO" : place.kind === "Donation" ? "Donation" : place.action}
                    </span>
                  </button>
                );
              })}
            </div>
            {visiblePlaces.length > 0 && (
              <p className="mt-3 text-xs text-gray-500">
                Place data © OpenStreetMap contributors.
              </p>
            )}
          </>
        )}
      </div>

      {selectedPlace && (
        <div className="shrink-0 border-t border-gray-100 px-4 py-3">
          {routeError && <p className="mb-2 text-xs text-amber-700">{routeError}</p>}
          <button
            onClick={getDirections}
            disabled={routeLoading}
            className="flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-green-700 text-white font-medium text-sm disabled:opacity-60"
          >
            {routeLoading ? <Loader2 size={16} className="animate-spin" /> : <Navigation size={16} />}
            {routeLoading ? "Getting directions…" : "Get Directions"}
          </button>
        </div>
      )}
    </div>
  );
}
