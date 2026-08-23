// ============================================
// Places API — serves curated demo data (src/data/places.js).
// No network/backend call; all filtering & status computed locally.
// ============================================

import { CURATED_PLACES } from "../data/places";

const PREDICTION_TO_ACTIONS = {
  Reusable: ["Sell"],
  Repairable: ["Donate"],
  Recycle: ["Recycle"],
};

const RECOMMENDED_ACTION_LABEL = {
  Reusable: "Sell",
  Repairable: "Donate",
  Recycle: "Recycle",
};

function normalizePrediction(rawPrediction) {
  if (!rawPrediction) return null;
  const cleaned = String(rawPrediction).trim().toLowerCase();
  const known = Object.keys(PREDICTION_TO_ACTIONS);
  const match = known.find((key) => key.toLowerCase() === cleaned);
  return match || null;
}

export async function fetchNearbyPlaces(_lat, _lng, _maxKm = 5) {
  return CURATED_PLACES.map(withOpenStatus);
}

export async function fetchRoutingForGarment(prediction, _lat, _lng, _maxKm = 5) {
  const normalized = normalizePrediction(prediction);

  if (!normalized) {
    console.warn(`Unknown prediction '${prediction}' — falling back to all places.`);
    return {
      recommendedAction: null,
      places: CURATED_PLACES.map(withOpenStatus),
    };
  }

  const relevantActions = PREDICTION_TO_ACTIONS[normalized];
  const places = CURATED_PLACES
    .filter((p) => relevantActions.includes(p.action))
    .map(withOpenStatus);

  return {
    recommendedAction: RECOMMENDED_ACTION_LABEL[normalized],
    places,
  };
}

function withOpenStatus(place) {
  return { ...place, statusText: getOpenStatusText(place.hours) };
}

function getOpenStatusText({ open, close }) {
  const hour = new Date().getHours();
  const isOpen = hour >= open && hour < close;
  if (isOpen) {
    return close === 24 ? "Open now" : `Open now · Closes ${formatHour(close)}`;
  }
  return `Closed · Opens ${formatHour(open)}`;
}

function formatHour(h) {
  if (h === 0 || h === 24) return "12am";
  if (h === 12) return "12pm";
  return h > 12 ? `${h - 12}pm` : `${h}am`;
}