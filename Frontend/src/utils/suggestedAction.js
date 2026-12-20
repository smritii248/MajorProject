// EcoThread project heuristics. These are not universal LCA standards.
export const ACTION_THRESHOLDS = {
  Sell: { co2_saved_kg: 0.40, water_saved_l: 60, waste_diverted_kg: 0.12 },
  Donate: { co2_saved_kg: 0.20, water_saved_l: 30, waste_diverted_kg: 0.06 },
};

const METRICS = [
  { key: "co2_saved_kg", name: "CO₂e savings", unit: "kg" },
  { key: "water_saved_l", name: "Water savings", unit: "L" },
  { key: "waste_diverted_kg", name: "Textile waste diversion", unit: "kg" },
];

function firstTriggeredMetric(impact, action) {
  return METRICS.find(({ key }) =>
    typeof impact?.[key] === "number" && Number.isFinite(impact[key]) &&
    impact[key] >= ACTION_THRESHOLDS[action][key]
  );
}

export function suggestAction(impact) {
  let action;
  let trigger = firstTriggeredMetric(impact, "Sell");
  if (trigger) {
    action = "Sell";
  } else {
    trigger = firstTriggeredMetric(impact, "Donate");
    if (trigger) action = "Donate";
    else action = "Recycle";
  }

  if (!trigger) {
    return { action, explanation: "No impact metric reaches the Sell or Donate thresholds." };
  }
  const value = impact[trigger.key].toLocaleString("en-US", { maximumFractionDigits: 3 });
  const threshold = ACTION_THRESHOLDS[action][trigger.key].toLocaleString("en-US", { maximumFractionDigits: 3 });
  return {
    action,
    explanation: `${trigger.name} of ${value} ${trigger.unit} meets the ${action} threshold of ${threshold} ${trigger.unit}.`,
  };
}
