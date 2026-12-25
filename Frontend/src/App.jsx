import { useState } from "react";
import BottomNav from "./components/BottomNav";
import LoginScreen from "./screens/LoginScreen";
import SignupScreen from "./screens/SignupScreen";
import HomeScreen from "./screens/HomeScreen";
import ReportScreen from "./screens/ReportScreen";
import PlacesScreen from "./screens/PlacesScreen";
import MarketScreen from "./screens/MarketScreen";
import ProfileScreen from "./screens/ProfileScreen";
import MyListingsScreen from "./screens/MyListingsScreen";
import { useAuth } from "./auth/AuthContext";

export default function App() {
  const { user, loading, login, signUp, logout } = useAuth();
  const [authScreen, setAuthScreen] = useState("login");
  const [tab, setTab] = useState("home");
  const [screen, setScreen] = useState("home");
  const [result, setResult] = useState(null);
  const [reportImage, setReportImage] = useState(null);
  const [reportReturnScreen, setReportReturnScreen] = useState("home");
  const [chosenAction, setChosenAction] = useState(null);
  const [marketDraft, setMarketDraft] = useState(null);
  const [marketInitialView, setMarketInitialView] = useState(null);

  if (loading) {
    return <div className="min-h-dvh bg-[#FAF9F4]" />;
  }

  if (!user) {
    return (
      <div className="min-h-dvh w-full bg-[#FAF9F4] md:flex md:items-center md:justify-center md:bg-gray-100 md:p-8">
        <main className="flex min-h-dvh w-full flex-col overflow-hidden bg-[#FAF9F4] md:min-h-[min(88dvh,52rem)] md:max-w-lg md:rounded-3xl md:border md:border-gray-200 md:shadow-xl">
          {authScreen === "login" ? (
            <LoginScreen onLogin={login} goSignup={() => setAuthScreen("signup")} />
          ) : (
            <SignupScreen onSignup={signUp} goLogin={() => setAuthScreen("login")} />
          )}
        </main>
      </div>
    );
  }

  function handleTab(t) {
    setTab(t);
    setMarketDraft(null);
    setMarketInitialView(null);
    if (t === "home") setScreen("home");
    if (t === "listings") setScreen("listings");
    if (t === "market") setScreen("market");
    if (t === "profile") setScreen("profile");
  }

  function openReport(report, image, returnScreen, marketView = null) {
    setResult(report);
    setReportImage(image || null);
    setReportReturnScreen(returnScreen);
    setMarketInitialView(marketView);
    setScreen("report");
  }

  let page;
  if (screen === "report") {
    page = (
      <ReportScreen
        result={result}
        image={reportImage}
        goBack={() => setScreen(reportReturnScreen)}
        goPlaces={(action) => { setChosenAction(action); setScreen("places"); }}
      />
    );
  } else if (screen === "places") {
    page = <PlacesScreen goBack={() => setScreen("report")} result={result} chosenAction={chosenAction} />;
  } else if (tab === "market") {
    page = <MarketScreen user={user} draft={marketDraft} initialView={marketInitialView}
      onViewReport={(report, image, view) => {
        setMarketDraft(null);
        openReport(report, image, "market", view);
      }} />;
  } else if (tab === "listings") {
    page = (
      <MyListingsScreen
        user={user}
        onViewReport={(report, image) => openReport(report, image, "listings")}
        onPublish={(item) => {
          setMarketDraft(item);
          setMarketInitialView({ view: "items" });
          setTab("market");
          setScreen("market");
        }}
      />
    );
  } else if (tab === "profile") {
    page = <ProfileScreen user={user} onLogout={logout} />;
  } else {
    page = (
      <HomeScreen
        user={user}
        goReport={() => {
          setReportReturnScreen("home");
          setReportImage(null);
          setScreen("report");
        }}
        setResult={setResult}
      />
    );
  }

  const navActive = tab;

  return (
    <div className="flex h-dvh min-h-0 w-full flex-col overflow-hidden bg-[#FAF9F4] lg:flex-row">
      <BottomNav active={navActive} onChange={handleTab} />
      <main className="order-1 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden lg:order-2">
        <div className="mx-auto flex min-h-0 w-full max-w-[1600px] flex-1 flex-col bg-[#FAF9F4]">
          {page}
        </div>
      </main>
    </div>
  );
}
