import { ArrowLeft, Share2 } from "lucide-react";
import StatCard from "../components/StatCard";
import { suggestAction } from "../utils/suggestedAction";

const TYPE_DISPLAY_NAMES = {
  long_sleeve_dress: "Long-sleeve Dress",
  long_sleeve_outwear: "Hoodie / Jacket",
  long_sleeve_top: "Long-sleeve Top",
  short_sleeve_dress: "Short-sleeve Dress",
  short_sleeve_outwear: "Light Jacket",
  short_sleeve_top: "T-shirt",
  shorts: "Shorts",
  skirt: "Skirt",
  sling: "Camisole",
  sling_dress: "Slip Dress",
  trousers: "Pants",
  vest: "Tank Top",
  vest_dress: "Sundress",
};

const STAIN_DISPLAY_NAMES = {
  level_0: "No visible stains",
  level_1: "Minor staining",
  level_2: "Light staining",
  level_3: "Moderate staining",
  level_4: "Heavy staining",
  level_5: "Severe staining",
};

function confidenceLabel(conf) {
  if (conf === undefined || conf === null) return null;
  if (conf >= 0.7) return "High";
  if (conf >= 0.5) return "Moderate";
  return null;
}

const OUTCOME_CONFIG = {
  Reuse: {
    banner: "Good condition",
    sub: "Suitable for resale",
    badgeColor: "bg-green-600",
    bannerColor: "bg-green-100",
    textColor: "text-green-800",
    subColor: "text-green-700",
    primaryAction: "Sell it",
    secondaryAction: "Donate",
  },
  Export: {
    banner: "Wearable — good for resale",
    sub: "This garment is in good enough condition to be worn again, and is recommended for secondhand export markets",
    badgeColor: "bg-blue-600",
    bannerColor: "bg-blue-100",
    textColor: "text-blue-800",
    subColor: "text-blue-700",
    primaryAction: "Sell it",
    secondaryAction: "Donate",
  },
  Recycle: {
    banner: "Not wearable",
    sub: "Best suited for material recycling",
    badgeColor: "bg-orange-500",
    bannerColor: "bg-orange-100",
    textColor: "text-orange-800",
    subColor: "text-orange-700",
    primaryAction: "Find recycling point",
    secondaryAction: null,
  },
  Other: {
    banner: "Uncertain condition",
    sub: "Recommend manual review",
    badgeColor: "bg-gray-500",
    bannerColor: "bg-gray-100",
    textColor: "text-gray-800",
    subColor: "text-gray-700",
    primaryAction: "Review options",
    secondaryAction: null,
  },
};

export default function ReportScreen({ goBack, goPlaces, result, image }) {
  if (!result) {
    return <div className="p-5">No result yet.</div>;
  }

  const config = OUTCOME_CONFIG[result.prediction] || OUTCOME_CONFIG.Other;
  const displayType = TYPE_DISPLAY_NAMES[result.garment_type] || result.garment_type;
  const displayStain = STAIN_DISPLAY_NAMES[result.stain_level] || result.stain_label;
  const confLabel = confidenceLabel(result.confidence);
  const typeConfLabel = confidenceLabel(result.type_confidence);
  const impact = result.environmental_impact;
  const impactValue = (value, unit) =>
    typeof value === "number" && Number.isFinite(value) ? `${value}${unit}` : "—";

  return (
    <div className="mx-auto flex-1 min-h-0 w-full max-w-5xl overflow-y-auto bg-[#FAF9F4] px-5 sm:px-8 xl:px-12">
      <div className="flex items-center justify-between pt-2 pb-3">
        <button onClick={goBack}>
          <ArrowLeft size={20} />
        </button>
        <span className="font-extrabold text-sm">Garment report</span>
        <Share2 size={18} className="text-gray-400" />
      </div>

      {image && <img src={image} alt="Original uploaded garment" className="w-full h-40 object-contain rounded-2xl bg-green-50 mb-4" />}

      <div className={`rounded-2xl ${config.bannerColor} px-4 py-3 flex items-center justify-between mb-4`}>
        <div>
          <div className={`font-extrabold text-sm ${config.textColor}`}>
            {config.banner}
          </div>
          <div className={`text-xs ${config.subColor}`}>
            {config.sub}
          </div>
        </div>
        <span className={`px-3 py-1.5 rounded-full text-xs font-extrabold ${config.badgeColor} text-white`}>
          {result.prediction}
        </span>
      </div>

      <div className="text-xs font-extrabold text-gray-500 mb-2">GARMENT DETAILS</div>
      <div className="rounded-2xl border border-gray-200 mb-5 divide-y divide-gray-200">
        <Row label="Type" value={displayType} />
        <Row label="Colour" value={result.color} />
        {confLabel && <Row label="Confidence" value={confLabel} />}
        {typeConfLabel && <Row label="Type Confidence" value={typeConfLabel} />}
        {displayStain && <Row label="Stain Condition" value={displayStain} />}
      </div>

      <div className="text-xs font-extrabold text-gray-500 mb-2">POTENTIAL ENVIRONMENTAL IMPACT</div>
      <div className="grid grid-cols-3 gap-2.5 mb-6">
        <StatCard value={impactValue(impact?.co2_saved_kg, "kg")} label="CO₂e saved" color="green" />
        <StatCard value={impactValue(impact?.water_saved_l, "L")} label="Water saved" color="blue" />
        <StatCard value={impactValue(impact?.waste_diverted_kg, "kg")} label="Waste diverted" color="purple" />
      </div>
      {impact?.scenario === "cotton_reference_if_reused" && (
        <p className="text-xs text-gray-500 -mt-4 mb-6">
          Cotton reference estimate if reused. Water is blue water consumption. CO₂e and water assume {Math.round(impact.displacement_rate * 100)}% new-production displacement. Waste is the estimated garment mass kept in use. Actual benefits may differ.
        </p>
      )}

      <SuggestedAction impact={impact} goPlaces={goPlaces} />
    </div>
  );
}

function SuggestedAction({ impact, goPlaces }) {
  const suggestion = suggestAction(impact);
  const benefits = [
    [impact?.co2_saved_kg, "kg CO₂e"],
    [impact?.water_saved_l, "L water"],
    [impact?.waste_diverted_kg, "kg textile kept in use"],
  ].filter(([value]) => typeof value === "number" && Number.isFinite(value));
  return (
    <section className="rounded-2xl border border-gray-200 px-4 py-3 mb-6">
      <div className="rounded-xl bg-green-50 px-3 py-2 mb-3">
        <div className="text-sm font-bold text-green-800">Suggested Action: {suggestion.action}</div>
        <p className="text-xs text-green-700">{suggestion.explanation}</p>
        {benefits.length > 0 && (
          <p className="text-xs text-green-700 mt-1">Potential if reused · {benefits.map(([value, unit]) => `${value} ${unit}`).join(" · ")}</p>
        )}
      </div>
      <div className="flex gap-2">
        {["Sell", "Donate", "Recycle"].map((action) => (
          <button key={action} type="button" onClick={() => goPlaces(action)}
            className={`flex-1 rounded-xl py-2 text-xs font-bold border ${suggestion.action === action ? "bg-green-600 text-white border-green-600" : "border-gray-200"}`}>
            {action}
          </button>
        ))}
      </div>
    </section>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between px-4 py-3">
      <span className="text-sm text-gray-500">{label}</span>
      <span className="text-sm font-bold">{value}</span>
    </div>
  );
}
