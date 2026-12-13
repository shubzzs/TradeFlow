"use client";

import { usePathname } from "next/navigation";
import { Menu, RefreshCw } from "lucide-react";

const TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/markets":   "Markets",
  "/trade":     "Trade",
  "/orders":    "Orders",
};

interface Props {
  onMenuClick: () => void;
  onRefresh: () => void;
  refreshing?: boolean;
}

export default function Topbar({ onMenuClick, onRefresh, refreshing }: Props) {
  const pathname = usePathname();
  const title    = TITLES[pathname] ?? "TradeFlow";

  return (
    <header style={{
      position: "sticky", top: 0, zIndex: 30,
      height: "64px",
      background: "rgba(7,8,13,.9)",
      backdropFilter: "blur(16px)",
      WebkitBackdropFilter: "blur(16px)",
      borderBottom: "1px solid #1e2235",
      display: "flex", alignItems: "center", gap: "16px", padding: "0 24px",
      fontFamily: "'Inter',sans-serif",
    }}>
      {/* Hamburger - mobile only */}
      <button onClick={onMenuClick} style={{ background: "none", border: "none", cursor: "pointer", color: "#7b82a0", display: "flex", alignItems: "center", padding: "4px" }} className="topbar-menu-btn">
        <Menu size={20} />
      </button>

      <h1 style={{ flex: 1, fontSize: "16px", fontWeight: 700, color: "#e8eaf2", letterSpacing: "-0.3px", margin: 0 }}>{title}</h1>

      {/* Status pill */}
      <div style={{ display: "flex", alignItems: "center", gap: "8px", padding: "5px 12px", background: "rgba(16,185,129,.06)", border: "1px solid rgba(16,185,129,.15)", borderRadius: "99px", fontSize: "12px", color: "#10b981" }} className="topbar-status">
        <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#10b981", display: "inline-block" }} className="pulse-green" />
        Simulator Active
      </div>

      {/* Refresh */}
      <button onClick={onRefresh} style={{ background: "rgba(255,255,255,.04)", border: "1px solid #1e2235", borderRadius: "8px", cursor: "pointer", color: "#7b82a0", display: "flex", alignItems: "center", padding: "7px", transition: "all .15s" }}>
        <RefreshCw size={15} className={refreshing ? "spin" : ""} />
      </button>

      <style>{`
        @media (max-width: 767px) { .topbar-status { display: none !important; } }
        @media (min-width: 768px) { .topbar-menu-btn { display: none !important; } }
      `}</style>
    </header>
  );
}
