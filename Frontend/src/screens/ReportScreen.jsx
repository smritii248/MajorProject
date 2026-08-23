import { ArrowLeft, Share2 } from "lucide-react";
import Tag from "../components/Tag";
import StatCard from "../components/StatCard";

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

export default function ReportScreen({ goBack, goPlaces, result }) {
  if (!result) {
    return <div className="p-5">No result yet.</div>;
  }

  const config = OUTCOME_CONFIG[result.prediction] || OUTCOME_CONFIG.Other;
  const displayType = TYPE_DISPLAY_NAMES[result.garment_type] || result.garment_type;
  const displayStain = STAIN_DISPLAY_NAMES[result.stain_level] || result.stain_label;
  const confLabel = confidenceLabel(result.confidence);
  const typeConfLabel = confidenceLabel(result.type_confidence);

  return (
    <div className="flex-1 overflow-y-auto bg-[#FAF9F4] px-5">
      <div className="flex items-center justify-between pt-2 pb-3">
        <button onClick={goBack}>
          <ArrowLeft size={20} />
        </button>
        <span className="font-extrabold text-sm">Garment report</span>
        <Share2 size={18} className="text-gray-400" />
      </div>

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

      <div className="text-xs font-extrabold text-gray-500 mb-2">ENVIRONMENTAL IMPACT</div>
      <div className="grid grid-cols-3 gap-2.5 mb-6">
        <StatCard value="2.1kg" label="CO2 saved" color="green" />
        <StatCard value="180L" label="Water saved" color="blue" />
        <StatCard value="0.4kg" label="Waste diverted" color="purple" />
      </div>

      <div className="flex gap-3 pb-2">
        <button onClick={goPlaces} className="flex-1 rounded-2xl py-3 font-extrabold text-sm bg-green-600 text-white">
          {config.primaryAction}
        </button>
        {config.secondaryAction && (
          <button onClick={goPlaces} className="flex-1 rounded-2xl py-3 font-extrabold text-sm border border-gray-200">
            {config.secondaryAction}
          </button>
        )}
      </div>
    </div>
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