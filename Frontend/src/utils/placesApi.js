import { haversineDistanceKm, sortByProximity } from "./haversine";
import { fetchApi } from "./apiBase";

const DIRECT_FALLBACK = import.meta.env.DEV && import.meta.env.VITE_DISABLE_DIRECT_MAP_FALLBACK !== "true";
const OVERPASS_URL = import.meta.env.VITE_OVERPASS_URL || "https://overpass.private.coffee/api/interpreter";
const NOMINATIM_URL = import.meta.env.VITE_NOMINATIM_URL || "https://nominatim.openstreetmap.org/search";
const OSRM_URL = (import.meta.env.VITE_WALKING_OSRM_URL || "https://routing.openstreetmap.de/routed-foot").replace(/\/$/, "");
const PHOTON_URL = import.meta.env.VITE_PHOTON_URL || "https://photon.komoot.io/reverse";
const SELECTORS = {
  Sell: ['["shop"~"^(second_hand|charity)$"]', '["shop"="clothes"]["second_hand"~"^(yes|only)$"]'],
  Donate: ['["shop"="charity"]', '["office"~"^(charity|ngo)$"]', '["amenity"="clothing_donation"]', '["social_facility"="clothing_bank"]'],
  NGO: ['["office"~"^(charity|ngo)$"]'],
  Donation: ['["amenity"="clothing_donation"]', '["social_facility"="clothing_bank"]'],
  Recycle: ['["amenity"="recycling"]["recycling:clothes"="yes"]', '["amenity"="recycling"]["recycling:textiles"="yes"]', '["amenity"="recycling"]["recycling_type"="centre"]'],
};
const geocodeCache = new Map();
let geocodeQueue = Promise.resolve();
let lastGeocodeRequest = 0;
let photonQueue = Promise.resolve();
let lastPhotonRequest = 0;

async function photonNearby(params, signal) {
  const tags = {
    Sell: ["shop:second_hand", "shop:charity"],
    Donate: ["shop:charity", "office:charity", "office:ngo", "amenity:clothing_donation", "social_facility:clothing_bank"],
    NGO: ["office:ngo", "office:charity"],
    Donation: ["amenity:clothing_donation", "social_facility:clothing_bank"],
    Recycle: ["amenity:recycling"],
  };
  const filters = params.category === "All" ? [...new Set(Object.values(tags).flat())] : tags[params.category];
  const query = new URLSearchParams({ lat: params.lat, lon: params.lng, radius: 30, limit: 30 });
  filters.forEach((tag) => query.append("osm_tag", tag));
  const task = photonQueue.then(async () => {
    const wait = Math.max(0, 1100 - (Date.now() - lastPhotonRequest));
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
    lastPhotonRequest = Date.now();
    const response = await fetch(`${PHOTON_URL}?${query}`, { signal });
    if (!response.ok) throw new Error("Nearby place search is unavailable. Please retry.");
    const data = await response.json();
    if (!Array.isArray(data.features)) throw new Error("Nearby place search returned an unreadable response.");
    const elements = data.features.flatMap((feature) => {
      const props = feature.properties || {};
      const coords = feature.geometry?.coordinates || [];
      const type = { N: "node", W: "way", R: "relation" }[props.osm_type];
      if (!type || !props.osm_id || !props.osm_key || !props.osm_value || coords.length < 2) return [];
      const osmTags = { [props.osm_key]: props.osm_value, ...(props.extra || {}) };
      for (const [key, value] of Object.entries({
        name: props.name, "addr:street": props.street, "addr:city": props.city, "addr:housenumber": props.housenumber,
      })) if (value) osmTags[key] = value;
      return [{ type, id: props.osm_id, lat: coords[1], lon: coords[0], tags: osmTags }];
    });
    return { elements, radius_km: 30, source: "photon" };
  });
  photonQueue = task.catch(() => {});
  return task;
}

function getPlaceCategories(tags) {
  const categories = [];
  const thrift = ((tags.shop === "second_hand" || tags.shop === "charity") && tags.clothes !== "no") ||
    (tags.shop === "clothes" && ["yes", "only"].includes(tags.second_hand));
  if (thrift) {
    categories.push({
      action: "Sell",
      kind: "Thrift",
      type: tags.shop === "charity" ? "Charity shop" : "Second-hand shop",
    });
  }
  if (tags.shop === "charity") {
    categories.push({ action: "Donate", kind: "Thrift", type: "Charity shop" });
  }
  if (tags.office === "ngo" || tags.office === "charity") {
    categories.push({
      action: "Donate", kind: "NGO",
      type: tags.office === "ngo" ? "NGO office" : "Charity office",
    });
  }
  if (tags.amenity === "clothing_donation" || tags.social_facility === "clothing_bank") {
    categories.push({
      action: "Donate", kind: "Donation",
      type: tags.amenity === "clothing_donation" ? "Clothing donation center" : "Clothing bank",
    });
  }
  if (tags.amenity === "recycling") {
    const acceptsTextiles =
      tags["recycling:clothes"] === "yes" || tags["recycling:textiles"] === "yes";
    const generalCentre =
      tags.recycling_type === "centre" &&
      tags["recycling:clothes"] !== "no" &&
      tags["recycling:textiles"] !== "no";
    if (acceptsTextiles || generalCentre) {
      categories.push({
        action: "Recycle", kind: "Recycle",
        type: acceptsTextiles ? "Textile collection point" : "Recycling centre",
      });
    }
  }
  return categories;
}

export function parseNearbyPlaces(elements, lat, lng, radiusKm) {
  const places = (Array.isArray(elements) ? elements : []).flatMap((element) => {
    const point = element.center || element;
    if (!Number.isFinite(point.lat) || !Number.isFinite(point.lon)) return [];
    const tags = element.tags || {};
    if (tags.access === "private" || tags.access === "no") return [];
    const address = [
      [tags["addr:housenumber"], tags["addr:street"]].filter(Boolean).join(" "),
      tags["addr:city"],
    ].filter(Boolean).join(", ");
    return getPlaceCategories(tags).map(({ action, kind, type }) => ({
      id: `${element.type}/${element.id}/${action}`,
      name: tags.name || tags.brand || type,
      action,
      kind,
      type,
      address,
      lat: point.lat,
      lng: point.lon,
    }));
  });
  return sortByProximity(lat, lng, places, radiusKm);
}

export function matchesPlaceFilter(place, category) {
  if (category === "All") return true;
  if (category === "NGO" || category === "Donation") return place.kind === category;
  return place.action === category;
}

async function directRequest(path, params, signal) {
  if (path === "geocode") {
    const key = params.q.trim().toLowerCase();
    const task = geocodeQueue.then(async () => {
      const cached = geocodeCache.get(key);
      if (cached && Date.now() - cached.time < 3600000) return cached.results;
      const wait = Math.max(0, 1100 - (Date.now() - lastGeocodeRequest));
      if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      lastGeocodeRequest = Date.now();
      const response = await fetch(
        `${NOMINATIM_URL}?${new URLSearchParams({ q: params.q, format: "jsonv2", limit: 5 })}`,
        { signal }
      );
      if (!response.ok) throw new Error("Area search is unavailable. Please try again.");
      const items = await response.json();
      const results = items.map((item) => ({
        name: item.display_name, lat: Number(item.lat), lng: Number(item.lon),
      })).filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng));
      geocodeCache.set(key, { time: Date.now(), results });
      if (geocodeCache.size > 64) geocodeCache.delete(geocodeCache.keys().next().value);
      return results;
    });
    geocodeQueue = task.catch(() => {});
    return task;
  }
  if (path === "nearby") {
    const selectors = params.category === "All" ? Object.values(SELECTORS).flat() : SELECTORS[params.category];
    const around = `(around:${Math.round(params.radius_km * 1000)},${params.lat},${params.lng})`;
    const query = `[out:json][timeout:20];(${selectors.map((selector) => `nwr${around}${selector};`).join("")});out center;`;
    let response;
    try {
      response = await fetch(OVERPASS_URL, {
        method: "POST", body: new URLSearchParams({ data: query }), signal,
      });
    } catch (error) {
      if (signal?.aborted || error.name === "AbortError") throw error;
      return photonNearby(params, signal);
    }
    if (response.status === 429) throw new Error("Nearby place search is busy. Please retry shortly.");
    const data = await response.json().catch(() => null);
    if (response.status >= 500 || response.status === 403 || data?.remark) return photonNearby(params, signal);
    if (!response.ok || !Array.isArray(data?.elements)) throw new Error("Nearby place search is unavailable. Please retry.");
    return data;
  }
  const coordinates = `${params.from_lng},${params.from_lat};${params.to_lng},${params.to_lat}`;
  const response = await fetch(
    `${OSRM_URL}/route/v1/driving/${coordinates}?overview=full&geometries=geojson&steps=false`,
    { signal }
  );
  const data = await response.json().catch(() => null);
  if (data?.code === "NoRoute" || data?.code === "NoSegment") {
    throw new Error("No walking route was found for this place.");
  }
  if (!response.ok || !data) throw new Error("Directions are unavailable. Please try again.");
  return data;
}

async function fallbackRequest(path, params, signal) {
  try {
    return await directRequest(path, params, signal);
  } catch (error) {
    if (error.name === "AbortError") throw error;
    if (error instanceof TypeError) {
      throw new Error("Map services couldn't be reached from the backend or browser. Check internet access and try again.");
    }
    throw error;
  }
}

async function requestPlaces(path, params, signal) {
  let response;
  try {
    response = await fetchApi(`/places/${path}?${new URLSearchParams(params)}`, { signal });
  } catch (error) {
    if (!DIRECT_FALLBACK || signal?.aborted || error.name === "AbortError") throw error;
    return fallbackRequest(path, params, signal);
  }
  const data = await response.json().catch(() => null);
  if (
    DIRECT_FALLBACK &&
    (response.status === 502 || response.status === 504 ||
      (response.status === 500 && !data) ||
      (response.status === 404 && data?.detail === "Not Found") ||
      (response.status === 503 && data?.detail?.includes("couldn't resolve the map service address")))
  ) {
    return fallbackRequest(path, params, signal);
  }
  if (!response.ok) {
    throw new Error(typeof data?.detail === "string" ? data.detail : "Place search is unavailable.");
  }
  if (!data) throw new Error("The EcoThread backend returned an invalid place response.");
  return data;
}

export async function searchLocations(query, signal) {
  return requestPlaces("geocode", { q: query }, signal);
}

export async function fetchNearbyPlaces(lat, lng, category, signal) {
  let places = [];
  let radiusKm = 2;
  for (const radius of [2, 10, 30]) {
    try {
      const data = await requestPlaces("nearby", {
        lat, lng, radius_km: radius, category,
      }, signal);
      if (!Array.isArray(data.elements)) throw new Error("Place search is unavailable.");
      const seen = new Set();
      const namedPlaces = [];
      const resultRadius = Number.isFinite(data.radius_km) ? data.radius_km : radius;
      places = parseNearbyPlaces(data.elements, lat, lng, resultRadius)
        .filter((place) => {
          if (namedPlaces.length === 10) return false;
          const objectId = place.id.slice(0, place.id.lastIndexOf("/"));
          if (!matchesPlaceFilter(place, category) || seen.has(objectId)) return false;
          const name = place.name.trim().toLowerCase();
          if (namedPlaces.some((other) =>
            other.name === name && haversineDistanceKm(place.lat, place.lng, other.lat, other.lng) <= 0.03
          )) return false;
          seen.add(objectId);
          namedPlaces.push({ name, lat: place.lat, lng: place.lng });
          return true;
        })
        .slice(0, 10);
      radiusKm = resultRadius;
      if (data.source === "photon") return { places, radiusKm, partial: places.length < 10 };
      if (places.length === 10) return { places, radiusKm, partial: false };
    } catch (error) {
      if (signal?.aborted || error.name === "AbortError" || !places.length) throw error;
      return { places, radiusKm, partial: true };
    }
  }
  return { places, radiusKm, partial: false };
}

export async function fetchPlaceRoute(origin, destination, signal) {
  const data = await requestPlaces("route", {
    from_lat: origin.lat, from_lng: origin.lng, to_lat: destination.lat, to_lng: destination.lng,
  }, signal);
  const route = data.routes?.[0];
  if (
    data.code !== "Ok" ||
    !Number.isFinite(route?.distance) ||
    !Number.isFinite(route?.duration) ||
    route?.geometry?.type !== "LineString" ||
    !Array.isArray(route.geometry.coordinates) ||
    route.geometry.coordinates.length < 2
  ) {
    throw new Error("No walking route was found for this place.");
  }
  return {
    positions: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
    distanceKm: route.distance / 1000,
    durationMinutes: Math.max(1, Math.ceil(route.duration / 60)),
  };
}
