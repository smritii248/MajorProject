"""OpenStreetMap place search, location search, and walking directions."""

import asyncio
import json
import math
import os
import socket
import threading
import time
from collections import OrderedDict
from typing import Literal
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

from fastapi import APIRouter, HTTPException, Query

router = APIRouter(prefix="/places", tags=["places"])

OVERPASS_URL = os.getenv("ECOTHREAD_OVERPASS_URL", "https://overpass.private.coffee/api/interpreter")
NOMINATIM_URL = os.getenv("ECOTHREAD_NOMINATIM_URL", "https://nominatim.openstreetmap.org/search")
WALKING_OSRM_URL = os.getenv(
    "ECOTHREAD_WALKING_OSRM_URL", "https://routing.openstreetmap.de/routed-foot"
).rstrip("/")
GRAPHHOPPER_KEY = os.getenv("ECOTHREAD_GRAPHHOPPER_API_KEY", "")
PHOTON_URL = os.getenv("ECOTHREAD_PHOTON_URL", "https://photon.komoot.io/reverse")
USER_AGENT = os.getenv("ECOTHREAD_MAP_USER_AGENT", "EcoThread/1.0")

SELECTORS = {
    "Sell": [
        '["shop"~"^(second_hand|charity)$"]',
        '["shop"="clothes"]["second_hand"~"^(yes|only)$"]',
    ],
    "Donate": [
        '["shop"="charity"]',
        '["office"="charity"]',
        '["office"="ngo"]',
        '["amenity"="clothing_donation"]',
        '["social_facility"="clothing_bank"]',
    ],
    "NGO": ['["office"~"^(ngo|charity)$"]'],
    "Donation": ['["amenity"="clothing_donation"]', '["social_facility"="clothing_bank"]'],
    "Recycle": [
        '["amenity"="recycling"]["recycling:clothes"="yes"]',
        '["amenity"="recycling"]["recycling:textiles"="yes"]',
        '["amenity"="recycling"]["recycling_type"="centre"]',
    ],
}

# Nominatim's public service allows at most one request per second per app.
# Cache searches and serialize requests in this single-process backend.
_geocode_lock = threading.Lock()
_geocode_cache = OrderedDict()
_last_geocode_request = 0.0
_nearby_cache = OrderedDict()
_photon_lock = threading.Lock()
_last_photon_request = 0.0
_walking_route_lock = threading.Lock()
_last_walking_request = 0.0


def _request_json(url, data=None, timeout=30):
    headers = {"User-Agent": USER_AGENT, "Accept": "application/json"}
    if data is not None:
        headers["Content-Type"] = "application/x-www-form-urlencoded"
    request = Request(url, data=data, headers=headers)
    with urlopen(request, timeout=timeout) as response:
        return json.load(response)


def _graphhopper_route(from_lat, from_lng, to_lat, to_lng):
    url = f"https://graphhopper.com/api/1/route?{urlencode({'key': GRAPHHOPPER_KEY})}"
    body = json.dumps({
        "points": [[from_lng, from_lat], [to_lng, to_lat]],
        "profile": "foot",
        "points_encoded": False,
        "instructions": False,
    }).encode()
    request = Request(url, data=body, headers={
        "User-Agent": USER_AGENT, "Accept": "application/json", "Content-Type": "application/json",
    })
    with urlopen(request, timeout=15) as response:
        data = json.load(response)
    path = data["paths"][0]
    return {"code": "Ok", "routes": [{
        "distance": path["distance"],
        "duration": path["time"] / 1000,
        "geometry": path["points"],
    }]}


def _walking_route(url):
    global _last_walking_request
    with _walking_route_lock:
        wait = 1.1 - (time.monotonic() - _last_walking_request)
        if wait > 0:
            time.sleep(wait)
        _last_walking_request = time.monotonic()
        return _request_json(url, timeout=20)


def _geocode(query):
    global _last_geocode_request
    key = query.casefold()
    with _geocode_lock:
        now = time.monotonic()
        cached = _geocode_cache.get(key)
        if cached and now - cached[0] < 3600:
            _geocode_cache.move_to_end(key)
            return cached[1]
        wait = 1.1 - (now - _last_geocode_request)
        if wait > 0:
            time.sleep(wait)
        _last_geocode_request = time.monotonic()
        data = _request_json(f"{NOMINATIM_URL}?{urlencode({'q': query, 'format': 'jsonv2', 'limit': 5})}", timeout=15)
        results = []
        for item in data:
            try:
                lat, lng = float(item["lat"]), float(item["lon"])
                if math.isfinite(lat) and math.isfinite(lng):
                    results.append({"name": item["display_name"], "lat": lat, "lng": lng})
            except (KeyError, TypeError, ValueError):
                continue
        _geocode_cache[key] = (time.monotonic(), results)
        while len(_geocode_cache) > 128:
            _geocode_cache.popitem(last=False)
        return results


def _service_error(error=None):
    if isinstance(error, HTTPError) and error.code == 429:
        return HTTPException(status_code=503, detail="Nearby place search is busy. Please retry shortly.")
    reason = error.reason if isinstance(error, URLError) else error
    if isinstance(reason, socket.gaierror):
        return HTTPException(
            status_code=503,
            detail="The EcoThread backend couldn't resolve the map service address. Check its internet connection and DNS, then retry.",
        )
    return HTTPException(status_code=503, detail="The OpenStreetMap service is unavailable. Please try again.")


def _distance_score(lat1, lng1, lat2, lng2):
    lat1, lng1, lat2, lng2 = map(math.radians, (lat1, lng1, lat2, lng2))
    return math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lng2 - lng1) / 2) ** 2


def _nearest_elements(elements, lat, lng, radius_km, category):
    candidates = []
    max_score = math.sin(radius_km / (2 * 6371)) ** 2
    for element in elements:
        tags = element.get("tags") or {}
        if tags.get("access") in ("private", "no"):
            continue
        sell = (
            tags.get("shop") in ("second_hand", "charity") and tags.get("clothes") != "no"
        ) or (tags.get("shop") == "clothes" and tags.get("second_hand") in ("yes", "only"))
        ngo = tags.get("office") in ("ngo", "charity")
        donation = tags.get("amenity") == "clothing_donation" or tags.get("social_facility") == "clothing_bank"
        donate = tags.get("shop") == "charity" or ngo or donation
        textile_tags = (tags.get("recycling:clothes"), tags.get("recycling:textiles"))
        recycle = tags.get("amenity") == "recycling" and (
            "yes" in textile_tags or (tags.get("recycling_type") == "centre" and "no" not in textile_tags)
        )
        matches = {"Sell": sell, "Donate": donate, "NGO": ngo, "Donation": donation, "Recycle": recycle}
        if not (any(matches.values()) if category == "All" else matches[category]):
            continue
        point = element.get("center") or element
        try:
            point_lat, point_lng = point["lat"], point["lon"]
            score = _distance_score(lat, lng, point_lat, point_lng)
        except (KeyError, TypeError, ValueError):
            continue
        if math.isfinite(score) and score <= max_score:
            candidates.append((score, element, point_lat, point_lng, (tags.get("name") or "").casefold()))
    candidates.sort(key=lambda item: item[0])
    chosen = []
    duplicate_score = math.sin(0.03 / (2 * 6371)) ** 2
    for candidate in candidates:
        _, element, point_lat, point_lng, name = candidate
        if name and any(
            other[4] == name and _distance_score(point_lat, point_lng, other[2], other[3]) <= duplicate_score
            for other in chosen
        ):
            continue
        chosen.append(candidate)
        if len(chosen) == 10:
            break
    return [item[1] for item in chosen]


def _photon_nearby(lat, lng, category):
    global _last_photon_request
    if not PHOTON_URL:
        raise ValueError("Place fallback is disabled.")
    tags = {
        "Sell": ["shop:second_hand", "shop:charity"],
        "Donate": ["shop:charity", "office:charity", "office:ngo", "amenity:clothing_donation", "social_facility:clothing_bank"],
        "NGO": ["office:ngo", "office:charity"],
        "Donation": ["amenity:clothing_donation", "social_facility:clothing_bank"],
        "Recycle": ["amenity:recycling"],
    }
    filters = list(dict.fromkeys(tag for group in tags.values() for tag in group)) if category == "All" else tags[category]
    params = [("lat", lat), ("lon", lng), ("radius", 30), ("limit", 30)]
    params.extend(("osm_tag", tag) for tag in filters)
    with _photon_lock:
        wait = 1.1 - (time.monotonic() - _last_photon_request)
        if wait > 0:
            time.sleep(wait)
        _last_photon_request = time.monotonic()
        data = _request_json(f"{PHOTON_URL}?{urlencode(params)}", timeout=15)
    elements = []
    for feature in data.get("features", []):
        props = feature.get("properties") or {}
        coords = (feature.get("geometry") or {}).get("coordinates") or []
        key, value = props.get("osm_key"), props.get("osm_value")
        if len(coords) < 2 or not key or not value or not props.get("osm_id"):
            continue
        osm_type = {"N": "node", "W": "way", "R": "relation"}.get(props.get("osm_type"))
        if not osm_type:
            continue
        osm_tags = {key: value}
        for field in ("name", "street", "city", "housenumber"):
            if props.get(field):
                osm_tags[{"street": "addr:street", "city": "addr:city", "housenumber": "addr:housenumber"}.get(field, field)] = props[field]
        for field in ("second_hand", "clothes", "recycling_type", "recycling:clothes", "recycling:textiles", "access"):
            if field in (props.get("extra") or {}):
                osm_tags[field] = props["extra"][field]
        elements.append({"type": osm_type, "id": props["osm_id"], "lat": coords[1], "lon": coords[0], "tags": osm_tags})
    return _nearest_elements(elements, lat, lng, 30, category)


@router.get("/geocode")
async def geocode(q: str = Query(..., min_length=2, max_length=160)):
    query = " ".join(q.split())
    if len(query) < 2:
        return []
    try:
        return await asyncio.to_thread(_geocode, query)
    except (HTTPError, URLError, TimeoutError, OSError, ValueError, TypeError) as error:
        raise _service_error(error)


@router.get("/nearby")
async def nearby(
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
    radius_km: float = Query(2, ge=1, le=30),
    category: Literal["All", "Sell", "Donate", "NGO", "Donation", "Recycle"] = "All",
):
    selectors = (
        list(dict.fromkeys(selector for group in SELECTORS.values() for selector in group))
        if category == "All" else SELECTORS[category]
    )
    key = (lat, lng, radius_km, category)
    cached = _nearby_cache.get(key)
    if cached and time.monotonic() - cached[0] < 60:
        _nearby_cache.move_to_end(key)
        return cached[1]
    around = f"(around:{round(radius_km * 1000)},{lat},{lng})"
    query = f"[out:json][timeout:20];({''.join(f'nwr{around}{selector};' for selector in selectors)});out center;"
    try:
        data = await asyncio.to_thread(
            _request_json, OVERPASS_URL, urlencode({"data": query}).encode(), 25
        )
        if not isinstance(data.get("elements"), list) or data.get("remark"):
            raise ValueError("Place search did not complete.")
        elements = _nearest_elements(data["elements"], lat, lng, radius_km, category)
        result = {"elements": elements, "radius_km": radius_km, "source": "overpass"}
    except (HTTPError, URLError, TimeoutError, OSError, ValueError, TypeError) as error:
        if isinstance(error, HTTPError) and error.code < 500 and error.code != 403:
            raise _service_error(error)
        try:
            elements = await asyncio.to_thread(_photon_nearby, lat, lng, category)
            result = {"elements": elements, "radius_km": 30, "source": "photon"}
        except (HTTPError, URLError, TimeoutError, OSError, ValueError, TypeError, KeyError):
            raise _service_error(error)
    _nearby_cache[key] = (time.monotonic(), result)
    _nearby_cache.move_to_end(key)
    while len(_nearby_cache) > 64:
        _nearby_cache.popitem(last=False)
    return result


@router.get("/route")
async def route(
    from_lat: float = Query(..., ge=-90, le=90),
    from_lng: float = Query(..., ge=-180, le=180),
    to_lat: float = Query(..., ge=-90, le=90),
    to_lng: float = Query(..., ge=-180, le=180),
):
    if GRAPHHOPPER_KEY:
        try:
            return await asyncio.to_thread(_graphhopper_route, from_lat, from_lng, to_lat, to_lng)
        except (HTTPError, URLError, TimeoutError, OSError, ValueError, TypeError, KeyError, IndexError):
            pass  # Fall back to the public walking router.
    coordinates = f"{from_lng},{from_lat};{to_lng},{to_lat}"
    url = f"{WALKING_OSRM_URL}/route/v1/driving/{coordinates}?overview=full&geometries=geojson&steps=false"
    try:
        data = await asyncio.to_thread(_walking_route, url)
    except HTTPError as error:
        if error.code == 400:
            raise HTTPException(status_code=404, detail="No walking route was found for this place.")
        raise _service_error(error)
    except (URLError, TimeoutError, OSError, ValueError, TypeError) as error:
        raise _service_error(error)
    if data.get("code") in ("NoRoute", "NoSegment"):
        raise HTTPException(status_code=404, detail="No walking route was found for this place.")
    return data
