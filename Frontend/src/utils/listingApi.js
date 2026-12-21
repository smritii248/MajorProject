import { fetchApi } from "./apiBase";

const DEMO_ENABLED = import.meta.env.DEV && import.meta.env.VITE_DEMO_AUTH === "true";
const pendingSessions = new Map();

async function sessionContext(user) {
  if (DEMO_ENABLED && user?.id === 0) {
    const key = `ecothread_demo_listing_session:${user.email}`;
    let sessionId = localStorage.getItem(key);
    if (!sessionId) {
      if (!pendingSessions.has(key)) {
        const creation = fetchApi("/demo/session", { method: "POST" })
          .then(async (response) => {
            if (!response.ok) throw new Error("Could not start the demo listing session.");
            const data = await response.json();
            localStorage.setItem(key, data.session_id);
            return data.session_id;
          }).finally(() => pendingSessions.delete(key));
        pendingSessions.set(key, creation);
      }
      sessionId = await pendingSessions.get(key);
    }
    return { prefix: "/demo", sessionId, headers: {} };
  }
  const token = sessionStorage.getItem("ecothread_access_token");
  if (!token) throw new Error("Please sign in to access your listings.");
  return { prefix: "", headers: { Authorization: `Bearer ${token}` } };
}

async function request(path, context, options = {}) {
  const separator = path.includes("?") ? "&" : "?";
  const query = context.sessionId ? `${separator}session_id=${encodeURIComponent(context.sessionId)}` : "";
  const response = await fetchApi(`${context.prefix}${path}${query}`, {
    ...options,
    headers: { ...context.headers, ...options.headers },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Could not load or save listings.");
  return data;
}

export async function fetchListings(user) {
  return request("/my-listings", await sessionContext(user));
}

export async function fetchListingReport(user, id) {
  return request(`/listings/${id}/report`, await sessionContext(user));
}

export async function fetchImpact(user) {
  return request("/my-impact", await sessionContext(user));
}

export async function uploadListing(user, front, back, name, listingType) {
  const context = await sessionContext(user);
  const form = new FormData();
  form.append("front", front);
  form.append("back", back);
  form.append("name", name);
  form.append("listing_type", listingType);
  if (context.sessionId) form.append("session_id", context.sessionId);
  // The upload accepts the demo session in its form body.
  return request("/listings/upload", { ...context, sessionId: undefined }, { method: "POST", body: form });
}

export async function markListingSold(user, id) {
  return request(`/listings/${id}/mark-sold`, await sessionContext(user), { method: "PATCH" });
}
