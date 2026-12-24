import React from "react";
import { Bookmark, Ruler, Shirt, Users } from "lucide-react";
import type { PanelTab } from "./ControlPanel";

interface MobileTabBarProps {
  activeTab: PanelTab | null;
  onSelectTab: (tab: PanelTab) => void;
  savedCount: number;
}

const ITEMS: {
  id: PanelTab;
  label: string;
  Icon: React.FC<{ className?: string }>;
}[] = [
  { id: "model", label: "模特", Icon: Users },
  { id: "body", label: "身材", Icon: Ruler },
  { id: "wardrobe", label: "换装", Icon: Shirt },
  { id: "looks", label: "穿搭", Icon: Bookmark },
];

export const MobileTabBar: React.FC<MobileTabBarProps> = ({
  activeTab,
  onSelectTab,
  savedCount,
}) => {
  return (
    <nav
      aria-label="移动端快捷操作"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E3DFD7] pb-safe"
    >
      <div className="grid grid-cols-4 h-[58px]">
        {ITEMS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-pressed={active}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors relative cursor-pointer ${
                active ? "text-[#18181B]" : "text-[#6D6A63]"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium leading-none">
                {label}
                {id === "looks" && savedCount > 0 ? `(${savedCount})` : ""}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
