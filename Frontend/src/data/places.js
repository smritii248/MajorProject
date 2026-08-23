// ============================================
// Curated demo places — sample thrift stores, NGOs, and recycling
// points for Kathmandu Valley. This is placeholder/demo data, not a
// live business directory — edit names, coordinates, and hours to
// match real partners as you confirm them.
//
// action: "Sell" | "Donate" | "Recycle" — which garment condition
//         this place is meant for (matches ACTION_TYPE_MAP logic
//         previously used for live OSM filtering).
// hours: 24h local time the place opens/closes, used to compute a
//        live "Open now" / "Closes 5pm" status instead of a static string.
// ============================================

export const CURATED_PLACES = [
  {
    id: "demo-1",
    name: "Ason Thrift Store",
    type: "Thrift store",
    action: "Sell",
    lat: 27.7047,
    lng: 85.3103,
    address: "Ason, Kathmandu",
    hours: { open: 10, close: 20 },
  },
  {
    id: "demo-2",
    name: "Nepal Red Cross — Donation Center",
    type: "Charity shop",
    action: "Donate",
    lat: 27.7024,
    lng: 85.3145,
    address: "Kalimati, Kathmandu",
    hours: { open: 9, close: 17 },
  },
  {
    id: "demo-3",
    name: "Kathmandu Textiles Recycling",
    type: "Recycling point",
    action: "Recycle",
    lat: 27.6996,
    lng: 85.3187,
    address: "Teku, Kathmandu",
    hours: { open: 8, close: 17 },
  },
  {
    id: "demo-4",
    name: "Second Chance Closet",
    type: "Thrift store",
    action: "Sell",
    lat: 27.7215,
    lng: 85.3157,
    address: "Thamel, Kathmandu",
    hours: { open: 11, close: 21 },
  },
  {
    id: "demo-5",
    name: "Community Clothes Bin",
    type: "Donation bin",
    action: "Donate",
    lat: 27.6997,
    lng: 85.3345,
    address: "Kupondole, Lalitpur",
    hours: { open: 0, close: 24 },
  },
];
