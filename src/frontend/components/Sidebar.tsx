"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, TrendingUp, ArrowLeftRight, FileText, LogOut, X, Activity } from "lucide-react";
import { clearAuth, getUser } from "@/lib/auth";

const NAV = [
  { href: "/dashboard", label: "Dashboard",  icon: LayoutDashboard },
  { href: "/markets",   label: "Markets",    icon: TrendingUp },
  { href: "/trade",     label: "Trade",      icon: ArrowLeftRight },
  { href: "/orders",    label: "Orders",     icon: FileText },
];

interface Props { open: boolean; onClose: () => void; }

export default function Sidebar({ open, onClose }: Props) {
  const pathname = usePathname();
  const router   = useRouter();
  const user     = getUser();

  function logout() { clearAuth(); router.push("/login"); }

  return (
    <>
      {/* Overlay */}
      {open && (
        <div onClick={onClose} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.7)", zIndex: 40, backdropFilter: "blur(4px)" }} />
      )}

      <aside style={{
        position: "fixed", left: 0, top: 0, height: "100%", width: "240px", zIndex: 50,
        background: "#0d0f17",
        borderRight: "1px solid #1e2235",
        display: "flex", flexDirection: "column",
        transform: open ? "translateX(0)" : undefined,
        fontFamily: "'Inter',sans-serif",
        transition: "transform .25s cubic-bezier(.4,0,.2,1)",
      }}
      className={`sidebar-aside ${open ? "sidebar-open" : ""}`}
      >
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "0 20px", height: "64px", borderBottom: "1px solid #1e2235" }}>
          <div style={{ width: "32px", height: "32px", borderRadius: "10px", background: "linear-gradient(135deg,#6366f1,#06b6d4)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <Activity size={16} color="#fff" />
          </div>
          <span style={{ fontWeight: 800, fontSize: "15px", color: "#e8eaf2", letterSpacing: "-0.3px", flex: 1 }}>TradeFlow</span>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "#454d68", display: "flex", alignItems: "center", padding: "4px" }}
            className="sidebar-close-btn">
            <X size={16} />
          </button>
        </div>

        {/* Nav label */}
        <div style={{ padding: "20px 20px 8px" }}>
          <span style={{ fontSize: "10px", fontWeight: 700, color: "#454d68", textTransform: "uppercase", letterSpacing: "1px" }}>Navigation</span>
        </div>

        {/* Nav links */}
        <nav style={{ flex: 1, padding: "0 10px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "2px" }}>
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(href + "/");
            return (
              <Link key={href} href={href} onClick={onClose} style={{ textDecoration: "none" }}>
                <div style={{
                  display: "flex", alignItems: "center", gap: "10px",
                  padding: "10px 12px", borderRadius: "10px",
                  background: active ? "rgba(99,102,241,.12)" : "transparent",
                  border: `1px solid ${active ? "rgba(99,102,241,.25)" : "transparent"}`,
                  color: active ? "#818cf8" : "#7b82a0",
                  fontSize: "14px", fontWeight: active ? 600 : 500,
                  cursor: "pointer", transition: "all .15s",
                  position: "relative",
                }}>
                  {active && (
                    <div style={{ position: "absolute", left: 0, top: "50%", transform: "translateY(-50%)", width: "3px", height: "60%", background: "#6366f1", borderRadius: "0 3px 3px 0" }} />
                  )}
                  <Icon size={17} />
                  {label}
                </div>
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div style={{ padding: "12px", borderTop: "1px solid #1e2235" }}>
          {/* User pill */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "10px 12px", background: "#07080d", borderRadius: "10px", marginBottom: "8px", border: "1px solid #1e2235" }}>
            <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "linear-gradient(135deg,#6366f1,#06b6d4)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <span style={{ fontSize: "12px", fontWeight: 700, color: "#fff" }}>{user?.email?.[0]?.toUpperCase() ?? "U"}</span>
            </div>
            <div style={{ overflow: "hidden", flex: 1 }}>
              <p style={{ fontSize: "12px", fontWeight: 600, color: "#e8eaf2", margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user?.email ?? "—"}</p>
              <p style={{ fontSize: "11px", color: "#454d68", margin: 0 }}>Simulator Account</p>
            </div>
          </div>

          <button onClick={logout} style={{
            width: "100%", display: "flex", alignItems: "center", gap: "8px", padding: "9px 12px",
            background: "transparent", border: "1px solid #1e2235", borderRadius: "10px",
            color: "#7b82a0", fontSize: "13px", cursor: "pointer", fontFamily: "'Inter',sans-serif",
            fontWeight: 500, transition: "all .15s",
          }}>
            <LogOut size={15} />
            Sign Out
          </button>
        </div>
      </aside>

      <style>{`
        @media (min-width: 768px) {
          .sidebar-close-btn { display: none !important; }
          .sidebar-aside { transform: translateX(0) !important; }
        }
        @media (max-width: 767px) {
          .sidebar-aside { transform: translateX(-100%); }
          .sidebar-aside.sidebar-open { transform: translateX(0); }
        }
      `}</style>
    </>
  );
}
