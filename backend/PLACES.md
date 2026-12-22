# Places and directions

The screen searches for up to 10 unique nearby places, expanding from 2 km to
10 km and then 30 km when needed. Results are ordered by straight-line distance.
The thrift filter uses second-hand and charity shops, including clothing shops
explicitly tagged as selling second-hand goods. The organization filter uses
NGO and charity offices, and the donation-center filter uses clothing donation
points and clothing banks. Organization names come from OpenStreetMap.
Get Directions draws a walking route on the existing map. While location
updates are available, the map follows the user and refreshes the route after
two sufficiently accurate fixes off the route. Users can also set a start by
tapping the map.

The Places screen uses the existing FastAPI backend for OpenStreetMap place
search, area search, and driving directions. Restart the backend after changing
these routes. The development launcher is `Start-EcoThread.ps1`.

Automatic location requires browser and device permission and a secure
context. Open the development app at `http://localhost:5173` or use HTTPS.
If location is unavailable, enter a city, area, or address and select a match.
Directions then start at the selected search location.

The backend needs internet access to Overpass, Photon, Nominatim, and the
walking router. Their addresses can be changed with `ECOTHREAD_OVERPASS_URL`,
`ECOTHREAD_PHOTON_URL`, `ECOTHREAD_NOMINATIM_URL`, and
`ECOTHREAD_WALKING_OSRM_URL`. Set
`ECOTHREAD_MAP_USER_AGENT` to identify the application and include a
maintainer contact when deploying.

Set `ECOTHREAD_GRAPHHOPPER_API_KEY` to use GraphHopper's walking router first.
Without a key, or if GraphHopper fails, the backend uses the configured OSRM
walking endpoint. The key stays on the backend.
The public FOSSGIS router requires attribution and a maximum of one request per
second. The single-process backend serializes walking requests. See the
[routing service policy](https://routing.openstreetmap.de/about.html).

If Overpass is temporarily unavailable, the backend tries Photon for nearby
OpenStreetMap results. Photon has a different index and may return fewer places.
The public Photon demo has no availability guarantee. Use an appropriate hosted
or self-hosted service for production traffic. Set `ECOTHREAD_PHOTON_URL` to
an empty value to disable this fallback.

The default Overpass endpoint is [Private.coffee](https://overpass.private.coffee/).
Its [service terms](https://overpass.private.coffee/) describe permitted use.
OpenStreetMap coverage varies, so fewer than 10 mapped places may be available.

Public services have limited capacity. Area searches are submitted manually,
cached, and limited to one upstream request per second in this single-process
backend. Follow the [Nominatim usage policy](https://operations.osmfoundation.org/policies/nominatim/)
and [Overpass instance guidance](https://wiki.openstreetmap.org/wiki/Overpass_API).
For multiple backend workers, use a shared rate limiter and cache or an
appropriate hosted service.

In development, the browser also tries the public services directly if the
backend cannot resolve their addresses or cannot be reached. Direct fallback
uses `VITE_OVERPASS_URL`, `VITE_PHOTON_URL`, `VITE_NOMINATIM_URL`, and `VITE_WALKING_OSRM_URL`
when provided. Set `VITE_DISABLE_DIRECT_MAP_FALLBACK=true` to disable it.
The direct geocoder limits requests per browser tab. Use the backend proxy
and a suitable shared service for deployments with multiple users.
