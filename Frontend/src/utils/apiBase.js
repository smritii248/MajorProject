export const API_BASE = (
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? "/api" : "http://127.0.0.1:8000")
).replace(/\/$/, "");

export async function fetchApi(path, options) {
  try {
    return await fetch(`${API_BASE}${path}`, options);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error("Cannot reach the EcoThread backend. Start the backend and try again.");
    }
    throw error;
  }
}
