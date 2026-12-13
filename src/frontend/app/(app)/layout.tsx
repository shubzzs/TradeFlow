"use client";

import { useEffect, useState, createContext, useContext, useCallback } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";
import { ToastProvider } from "@/components/Toast";
import { isAuthenticated } from "@/lib/auth";

const RefreshContext = createContext<{ refresh: () => void; tick: number }>({ refresh: () => {}, tick: 0 });
export const useRefresh = () => useContext(RefreshContext);

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [refreshing, setRefreshing]   = useState(false);
  const [tick, setTick]               = useState(0);

  useEffect(() => { if (!isAuthenticated()) router.replace("/login"); }, [router]);

  const refresh = useCallback(() => {
    setRefreshing(true); setTick(t => t + 1);
    setTimeout(() => setRefreshing(false), 800);
  }, []);

  return (
    <ToastProvider>
      <RefreshContext.Provider value={{ refresh, tick }}>
        <div style={{ display: "flex", minHeight: "100vh", background: "#07080d", fontFamily: "'Inter',sans-serif" }}>
          <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

          {/* Main — offset by sidebar on desktop */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: "100vh" }} className="app-main">
            <Topbar onMenuClick={() => setSidebarOpen(true)} onRefresh={refresh} refreshing={refreshing} />
            <main style={{ flex: 1, padding: "28px 28px", maxWidth: "1200px", width: "100%" }}>
              {children}
            </main>
          </div>
        </div>
        <style>{`
          @media (min-width: 768px) { .app-main { margin-left: 240px; } }
        `}</style>
      </RefreshContext.Provider>
    </ToastProvider>
  );
}
