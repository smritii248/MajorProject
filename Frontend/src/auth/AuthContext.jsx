import { createContext, useContext, useEffect, useState } from "react";
import { fetchApi } from "../utils/apiBase";

const DEMO_AUTH_ENABLED =
  import.meta.env.DEV && import.meta.env.VITE_DEMO_AUTH === "true";
const TOKEN_KEY = "ecothread_access_token";
const DEMO_EMAIL_KEY = "ecothread_demo_email";
const AuthContext = createContext(null);

function createDemoUser(email, name) {
  const normalizedEmail = email.trim();
  return {
    id: 0,
    name: name?.trim() || normalizedEmail.split("@")[0] || "Demo user",
    email: normalizedEmail,
  };
}

async function request(path, options = {}) {
  const response = await fetchApi(path, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = Array.isArray(data.detail)
      ? data.detail.map((item) => item.msg).join(", ")
      : data.detail;
    throw new Error(detail || "Something went wrong");
  }
  return data;
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() =>
    DEMO_AUTH_ENABLED ? null : sessionStorage.getItem(TOKEN_KEY)
  );
  const [user, setUser] = useState(() => {
    if (!DEMO_AUTH_ENABLED) return null;
    const email = sessionStorage.getItem(DEMO_EMAIL_KEY);
    return email ? createDemoUser(email) : null;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (DEMO_AUTH_ENABLED || !token) {
      setLoading(false);
      return;
    }

    request("/auth/me", { headers: { Authorization: `Bearer ${token}` } })
      .then(setUser)
      .catch(() => {
        sessionStorage.removeItem(TOKEN_KEY);
        setToken(null);
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, [token]);

  async function login(email, password) {
    if (DEMO_AUTH_ENABLED) {
      const demoUser = createDemoUser(email);
      sessionStorage.setItem(DEMO_EMAIL_KEY, demoUser.email);
      sessionStorage.removeItem(TOKEN_KEY);
      setToken(null);
      setUser(demoUser);
      return;
    }

    const data = await request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    sessionStorage.setItem(TOKEN_KEY, data.access_token);
    setToken(data.access_token);
    setUser(data.user);
  }

  async function signUp(name, email, password) {
    if (DEMO_AUTH_ENABLED) {
      const demoUser = createDemoUser(email, name);
      sessionStorage.setItem(DEMO_EMAIL_KEY, demoUser.email);
      sessionStorage.removeItem(TOKEN_KEY);
      setToken(null);
      setUser(demoUser);
      return;
    }

    await request("/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
    await login(email, password);
  }

  function logout() {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(DEMO_EMAIL_KEY);
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, signUp, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
