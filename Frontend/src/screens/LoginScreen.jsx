import { useState } from "react";
import { Leaf, Mail, Lock, Eye, EyeOff } from "lucide-react";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

export default function LoginScreen({ onLogin, goSignup }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();

    if (!email || !password) {
      setError("Please enter both email and password");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.detail || "Invalid email or password");
        return;
      }

      // Save JWT token
      localStorage.setItem(
        "access_token",
        data.access_token
      );

      // Tell App.jsx that login succeeded
      await onLogin();

    } catch (err) {
      console.error("Login error:", err);

      setError(
        "Unable to connect to the server. Make sure the backend is running."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex-1 overflow-y-auto bg-[#FAF9F4] px-6 flex flex-col justify-center">

      {/* Brand */}
      <div className="flex flex-col items-center mb-8">
        <div className="w-14 h-14 rounded-2xl bg-green-50 flex items-center justify-center mb-3">
          <Leaf size={26} className="text-green-600" />
        </div>

        <div className="font-extrabold text-lg">
          EcoThread
        </div>

        <div className="text-xs text-gray-500 mt-1">
          Welcome back
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3"
      >

        {/* Email */}
        <div className="flex items-center gap-2 rounded-2xl border border-gray-200 px-4 py-3">
          <Mail
            size={16}
            className="text-gray-400 shrink-0"
          />

          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full text-sm outline-none bg-transparent"
          />
        </div>

        {/* Password */}
        <div className="flex items-center gap-2 rounded-2xl border border-gray-200 px-4 py-3">
          <Lock
            size={16}
            className="text-gray-400 shrink-0"
          />

          <input
            type={
              showPassword ? "text" : "password"
            }
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full text-sm outline-none bg-transparent"
          />

          <button
            type="button"
            onClick={() =>
              setShowPassword((v) => !v)
            }
            className="shrink-0 text-gray-400"
          >
            {showPassword ? (
              <EyeOff size={16} />
            ) : (
              <Eye size={16} />
            )}
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="text-xs text-red-500 font-medium px-1">
            {error}
          </div>
        )}

        {/* Forgot password */}
        <button
          type="button"
          className="text-xs text-gray-500 font-medium text-right -mt-1"
        >
          Forgot password?
        </button>

        {/* Login */}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-2xl bg-green-600 text-white py-3 font-bold text-sm mt-2 disabled:opacity-60"
        >
          {loading ? "Logging in..." : "Log in"}
        </button>
      </form>

      {/* Divider */}
      <div className="flex items-center gap-3 my-5">
        <div className="h-px flex-1 bg-gray-200" />

        <span className="text-xs text-gray-400">
          or
        </span>

        <div className="h-px flex-1 bg-gray-200" />
      </div>

      {/* Signup */}
      <div className="text-center text-sm">
        <span className="text-gray-500">
          Don't have an account?{" "}
        </span>

        <button
          onClick={goSignup}
          className="font-bold text-green-600"
        >
          Sign up
        </button>
      </div>
    </div>
  );
}