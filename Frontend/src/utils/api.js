export const API = import.meta.env.VITE_API_URL;

export const authHeader = () => ({
  Authorization: `Bearer ${localStorage.getItem("token")}`,
});

export async function api(path, opts = {}) {
  const r = await fetch(`${API}${path}`, opts);
  if (r.status === 401) {
    localStorage.removeItem("token");
    window.location.reload();
  }
  if (!r.ok) {
    const body = await r.json().catch(() => ({}));
    throw new Error(body.detail || "Request failed");
  }
  return r.json();
}