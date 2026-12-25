import { Home, Leaf, List, ShoppingBag, User } from "lucide-react";

const TABS = [
  { key: "home", label: "Home", icon: Home },
  { key: "listings", label: "My Listings", icon: List },
  { key: "market", label: "Market", icon: ShoppingBag },
  { key: "profile", label: "Profile", icon: User },
];

export default function BottomNav({ active, onChange }) {
  return (
    <nav aria-label="Main navigation" className="order-2 z-30 flex shrink-0 justify-around border-t border-gray-200 bg-white px-2 pt-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] lg:order-1 lg:h-dvh lg:w-64 lg:flex-col lg:justify-start lg:gap-2 lg:border-r lg:border-t-0 lg:px-4 lg:py-6">
      <div className="mb-6 hidden items-center gap-3 px-3 lg:flex">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-green-50">
          <Leaf size={22} className="text-green-600" />
        </div>
        <span className="text-lg font-extrabold">EcoThread</span>
      </div>
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = active === tab.key;
        return (
          <button
            key={tab.key}
            onClick={() => onChange(tab.key)}
            aria-current={isActive ? "page" : undefined}
            className={`flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 lg:w-full lg:flex-none lg:flex-row lg:justify-start lg:gap-3 lg:px-3 ${isActive ? "bg-green-50 font-bold text-green-700" : "text-gray-500 hover:bg-gray-50"}`}
          >
            <Icon size={20} className="shrink-0" />
            <span className="truncate text-[10px] sm:text-xs lg:text-sm">{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
