import { useState, useEffect, useCallback, useRef } from "react";

export const FALLBACK = { lat: 27.7103, lng: 85.3222 }; // central Kathmandu

const MESSAGES = {
  unsupported: "This device doesn't support location.",
  denied: "Location permission was blocked. Allow it in your browser settings, then tap Retry.",
  unavailable: "Couldn't determine your position. Check that GPS or Wi-Fi is on.",
  timeout: "Location took too long. Tap Retry.",
};

export function useGeolocation() {
  const [pos, setPos] = useState(null);
  const [accuracy, setAccuracy] = useState(null); // metres
  const [status, setStatus] = useState("loading"); // loading | ok | unsupported | denied | unavailable | timeout
  const lastRef = useRef(null);

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setStatus("unsupported");
      setPos(FALLBACK);
      return;
    }
    setStatus("loading");

    navigator.geolocation.getCurrentPosition(
      (p) => {
        setPos({ lat: p.coords.latitude, lng: p.coords.longitude });
        setAccuracy(Math.round(p.coords.accuracy));
        setStatus("ok");
      },
      (err) => {
        const map = { 1: "denied", 2: "unavailable", 3: "timeout" };
        setStatus(map[err.code] || "unavailable");
        setPos((prev) => prev || FALLBACK); // keep last known position if we have one
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  }, []);

  useEffect(() => {
    locate();
  }, [locate]);

  return {
    pos,
    accuracy,
    status,
    isFallback: status !== "ok" && status !== "loading",
    message: MESSAGES[status] || null,
    retry: locate,
  };
}