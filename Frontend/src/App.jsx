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
    return <div className="min-h-screen bg-gray-200" />;
  }

  if (!user) {
    return (
      <div className="w-full min-h-screen flex items-center justify-center bg-gray-200 py-8">
        <div className="w-[375px] h-[760px] rounded-[40px] overflow-hidden flex flex-col shadow-2xl bg-[#FAF9F4]">
          <StatusBar />
          {authScreen === "login" ? (
            <LoginScreen onLogin={login} goSignup={() => setAuthScreen("signup")} />
          ) : (
            <SignupScreen onSignup={signUp} goLogin={() => setAuthScreen("login")} />
          )}
        </div>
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
    <div className="w-full min-h-screen flex items-center justify-center bg-gray-200 py-8">
      <div className="w-[375px] h-[760px] rounded-[40px] overflow-hidden flex flex-col shadow-2xl bg-[#FAF9F4]">
        <StatusBar />
        {page}
        <BottomNav active={navActive} onChange={handleTab} />
      </div>
    </div>
  );
}
