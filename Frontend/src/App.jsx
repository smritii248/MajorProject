import { useState } from "react";
import StatusBar from "./components/StatusBar";
import BottomNav from "./components/BottomNav";
import LoginScreen from "./screens/LoginScreen";
import SignupScreen from "./screens/SignupScreen";
import HomeScreen from "./screens/HomeScreen";
import ReportScreen from "./screens/ReportScreen";
import PlacesScreen from "./screens/PlacesScreen";
import MarketScreen from "./screens/MarketScreen";
import ProfileScreen from "./screens/ProfileScreen";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

export default function App() {
  const [user, setUser] = useState(null); // null = logged out
  const [authScreen, setAuthScreen] = useState("login"); // login | signup
  const [tab, setTab] = useState("home"); // home | scan | market | profile
  const [screen, setScreen] = useState("home"); // home | report | places

  async function handleLogin() {
    try {
      const token = localStorage.getItem("access_token");

      if (!token) {
        throw new Error("No access token found");
      }

      // Get the currently logged-in user's information
      const response = await fetch(`${API_BASE}/auth/me`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        localStorage.removeItem("access_token");
        throw new Error(data.detail || "Could not get user information");
      }

      // Store the actual user returned by the backend
      setUser(data);
    } catch (error) {
      console.error("Authentication error:", error);

      localStorage.removeItem("access_token");

      alert(
        error.message || "Unable to connect to the server."
      );
    }
  }

  if (!user) {
    return (
      <div className="w-full min-h-screen flex items-center justify-center bg-gray-200 py-8">
        <div className="w-[375px] h-[760px] rounded-[40px] overflow-hidden flex flex-col shadow-2xl bg-[#FAF9F4]">
          <StatusBar />

          {authScreen === "login" ? (
            <LoginScreen
              onLogin={handleLogin}
              goSignup={() => setAuthScreen("signup")}
            />
          ) : (
            <SignupScreen
              onSignup={(u) => setUser(u)}
              goLogin={() => setAuthScreen("login")}
            />
          )}
        </div>
      </div>
    );
  }
  function handleLogout() {
  localStorage.removeItem("access_token");
  setUser(null);
  setAuthScreen("login");
  setTab("home");
  setScreen("home");
}

  function handleTab(t) {
    setTab(t);

    if (t === "home" || t === "scan") {
      setScreen("home");
    }

    if (t === "market") {
      setScreen("market");
    }

    if (t === "profile") {
      setScreen("profile");
    }
  }

  let page;

  if (screen === "report") {
    page = (
      <ReportScreen
        goBack={() => setScreen("home")}
        goPlaces={() => setScreen("places")}
      />
    );
  } else if (screen === "places") {
    page = (
      <PlacesScreen
        goBack={() => setScreen("report")}
      />
    );
  } else if (tab === "market") {
    page = <MarketScreen />;
  } else if (tab === "profile") {
  page = (
    <ProfileScreen
      user={user}
      onLogout={handleLogout}
    />
  );

  } else {
    page = (
      <HomeScreen
        goReport={() => setScreen("report")}
      />
    );
  }

  const navActive =
    screen === "places" || screen === "report"
      ? "home"
      : tab;

  return (
    <div className="w-full min-h-screen flex items-center justify-center bg-gray-200 py-8">
      <div className="w-[375px] h-[760px] rounded-[40px] overflow-hidden flex flex-col shadow-2xl bg-[#FAF9F4]">
        <StatusBar />

        {page}

        <BottomNav
          active={navActive}
          onChange={handleTab}
        />
      </div>
    </div>
  );
}