"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { DollarSign, TrendingUp, Lock, Layers, ArrowRight, ArrowUpRight } from "lucide-react";
import { api, type Account, type Order } from "@/lib/api";
import { StatusBadge, SideBadge } from "@/components/StatusBadge";
import OrderModal from "@/components/OrderModal";
import { useToast } from "@/components/Toast";
import { useRefresh } from "../layout";

const fmtUSD = (n: string) => "$" + parseFloat(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (d: string) => new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

function Skeleton({ h = 20, w = "100%", r = 8 }: { h?: number; w?: number | string; r?: number }) {
  return <div className="shimmer" style={{ height: h, width: w, borderRadius: r }} />;
}

function StatCard({ label, value, sub, icon: Icon, grad, loading }: {
  label: string; value: string; sub: string; icon: React.ElementType; grad: string; loading: boolean;
}) {
  return (
    <div style={{
      background: "#0d0f17", border: "1px solid #1e2235", borderRadius: "16px",
      padding: "22px", position: "relative", overflow: "hidden",
      transition: "border-color .2s, transform .2s",
    }}
    onMouseEnter={e => { (e.currentTarget as HTMLElement).style.borderColor = "#2a2f45"; (e.currentTarget as HTMLElement).style.transform = "translateY(-2px)"; }}
    onMouseLeave={e => { (e.currentTarget as HTMLElement).style.borderColor = "#1e2235"; (e.currentTarget as HTMLElement).style.transform = "translateY(0)"; }}>
      {/* Top accent */}
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: "2px", background: grad }} />

      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "16px" }}>
        <span style={{ fontSize: "11px", fontWeight: 700, color: "#454d68", textTransform: "uppercase", letterSpacing: ".6px" }}>{label}</span>
        <div style={{ width: "34px", height: "34px", borderRadius: "10px", background: "rgba(255,255,255,.04)", border: "1px solid #1e2235", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Icon size={16} color="#7b82a0" />
        </div>
      </div>
      {loading
        ? <><Skeleton h={28} w="70%" /><Skeleton h={13} w="50%" r={4} /></>
        : <>
          <p style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: "24px", fontWeight: 700, color: "#e8eaf2", margin: "0 0 6px", letterSpacing: "-0.5px" }}>{value}</p>
          <p style={{ fontSize: "12px", color: "#7b82a0", margin: 0 }}>{sub}</p>
        </>}
    </div>
  );
}

export default function DashboardPage() {
  const [account, setAccount] = useState<Account | null>(null);
  const [orders, setOrders]   = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<string | null>(null);
  const { toast }   = useToast();
  const { tick }    = useRefresh();
  const router      = useRouter();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [acc, ord] = await Promise.all([api.getAccount(), api.listOrders(5)]);
      setAccount(acc); setOrders(ord.orders);
    } catch (e: unknown) { toast((e as Error).message, "error"); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load, tick]);

  const positions = account?.positions?.filter(p => parseFloat(p.quantity) > 0) ?? [];

  return (
    <div className="fade-up" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Page header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <h2 style={{ fontSize: "22px", fontWeight: 800, color: "#e8eaf2", margin: "0 0 4px", letterSpacing: "-0.4px" }}>Portfolio Overview</h2>
          <p style={{ fontSize: "13px", color: "#7b82a0", margin: 0 }}>Your simulated trading account at a glance</p>
        </div>
        <button onClick={() => router.push("/trade")} style={{
          display: "flex", alignItems: "center", gap: "7px", padding: "9px 18px",
          background: "linear-gradient(135deg,#6366f1,#4f46e5)", border: "none", borderRadius: "10px",
          color: "#fff", fontSize: "13px", fontWeight: 700, cursor: "pointer",
          fontFamily: "'Inter',sans-serif", boxShadow: "0 4px 16px rgba(99,102,241,.3)",
        }}>
          <ArrowUpRight size={15} /> New Trade
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "14px" }} className="stats-grid">
        <StatCard label="Total Balance"  value={account ? fmtUSD(account.cashBalance)  : "—"} sub="Total simulated cash"       icon={DollarSign} grad="linear-gradient(90deg,#6366f1,#4f46e5)" loading={loading} />
        <StatCard label="Available Cash" value={account ? fmtUSD(account.availableCash): "—"} sub="Ready to deploy"            icon={TrendingUp}  grad="linear-gradient(90deg,#10b981,#059669)" loading={loading} />
        <StatCard label="Reserved Cash"  value={account ? fmtUSD(account.cashReserved) : "—"} sub="Locked in open orders"      icon={Lock}        grad="linear-gradient(90deg,#f59e0b,#d97706)" loading={loading} />
        <StatCard label="Positions"      value={loading ? "—" : String(positions.length)}      sub="Instruments held"           icon={Layers}      grad="linear-gradient(90deg,#06b6d4,#0891b2)" loading={loading} />
      </div>

      {/* Bottom two columns */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }} className="dash-cols">
        {/* Holdings */}
        <div style={{ background: "#0d0f17", border: "1px solid #1e2235", borderRadius: "16px", overflow: "hidden" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 22px", borderBottom: "1px solid #1e2235" }}>
            <span style={{ fontSize: "14px", fontWeight: 700, color: "#e8eaf2" }}>Holdings</span>
            <button onClick={() => router.push("/trade")} style={{ display: "flex", alignItems: "center", gap: "5px", background: "none", border: "none", color: "#6366f1", fontSize: "12px", fontWeight: 600, cursor: "pointer", fontFamily: "'Inter',sans-serif" }}>
              Trade <ArrowRight size={13} />
            </button>
          </div>
          <div style={{ padding: "10px" }}>
            {loading ? (
              <div style={{ padding: "12px", display: "flex", flexDirection: "column", gap: "10px" }}>
                <Skeleton h={42} r={10} /> <Skeleton h={42} r={10} /> <Skeleton h={42} r={10} />
              </div>
            ) : positions.length === 0 ? (
              <div style={{ padding: "40px 20px", textAlign: "center", color: "#454d68" }}>
                <Layers size={28} style={{ opacity: .3, marginBottom: "10px" }} />
                <p style={{ fontSize: "13px", margin: "0 0 6px" }}>No holdings yet</p>
                <button onClick={() => router.push("/trade")} style={{ background: "none", border: "none", color: "#6366f1", fontSize: "12px", cursor: "pointer", fontFamily: "'Inter',sans-serif" }}>
                  Start trading →
                </button>
              </div>
            ) : (
              positions.map(pos => (
                <div key={pos.symbol} onClick={() => router.push("/trade")}
                  style={{ display: "flex", alignItems: "center", gap: "12px", padding: "10px 12px", borderRadius: "10px", cursor: "pointer", transition: "background .15s" }}
                  onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,.03)"}
                  onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = "transparent"}>
                  <div style={{ width: "36px", height: "36px", borderRadius: "10px", background: "linear-gradient(135deg,rgba(99,102,241,.15),rgba(6,182,212,.15))", border: "1px solid rgba(99,102,241,.2)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <span style={{ fontSize: "12px", fontWeight: 800, color: "#818cf8" }}>{pos.symbol[0]}</span>
                  </div>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, fontSize: "14px", color: "#e8eaf2", margin: 0 }}>{pos.symbol}</p>
                    <p style={{ fontSize: "11px", color: "#7b82a0", margin: "2px 0 0" }}>Avail: {parseFloat(pos.availableQuantity).toLocaleString()}</p>
                  </div>
                  <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: "14px", color: "#c8ccde" }}>
                    {parseFloat(pos.quantity).toLocaleString("en-US", { maximumFractionDigits: 6 })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent orders */}
        <div style={{ background: "#0d0f17", border: "1px solid #1e2235", borderRadius: "16px", overflow: "hidden" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 22px", borderBottom: "1px solid #1e2235" }}>
            <span style={{ fontSize: "14px", fontWeight: 700, color: "#e8eaf2" }}>Recent Orders</span>
            <button onClick={() => router.push("/orders")} style={{ display: "flex", alignItems: "center", gap: "5px", background: "none", border: "none", color: "#6366f1", fontSize: "12px", fontWeight: 600, cursor: "pointer", fontFamily: "'Inter',sans-serif" }}>
              View all <ArrowRight size={13} />
            </button>
          </div>
          <div>
            {loading ? (
              <div style={{ padding: "14px 22px", display: "flex", flexDirection: "column", gap: "10px" }}>
                <Skeleton h={48} r={10} /> <Skeleton h={48} r={10} /> <Skeleton h={48} r={10} />
              </div>
            ) : orders.length === 0 ? (
              <div style={{ padding: "40px 20px", textAlign: "center", color: "#454d68" }}>
                <p style={{ fontSize: "13px", margin: 0 }}>No orders yet</p>
              </div>
            ) : (
              orders.map((order, i) => (
                <div key={order.id} onClick={() => setSelectedOrder(order.id)}
                  style={{ display: "flex", alignItems: "center", gap: "12px", padding: "13px 22px", borderBottom: i < orders.length - 1 ? "1px solid #12151f" : "none", cursor: "pointer", transition: "background .15s" }}
                  onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,.025)"}
                  onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = "transparent"}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "7px", marginBottom: "4px" }}>
                      <span style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, fontSize: "14px", color: "#e8eaf2" }}>{order.symbol}</span>
                      <SideBadge side={order.side} />
                    </div>
                    <p style={{ fontSize: "11px", color: "#7b82a0", margin: 0, fontFamily: "'JetBrains Mono',monospace" }}>
                      {parseFloat(order.quantity).toLocaleString()} · {fmtDate(order.createdAt)}
                    </p>
                  </div>
                  <StatusBadge status={order.status} />
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <OrderModal orderId={selectedOrder} onClose={() => setSelectedOrder(null)} onCancelled={load} />

      <style>{`
        @media (max-width: 1024px) { .stats-grid { grid-template-columns: repeat(2,1fr) !important; } }
        @media (max-width: 768px)  { .stats-grid { grid-template-columns: 1fr !important; } .dash-cols { grid-template-columns: 1fr !important; } }
      `}</style>
    </div>
  );
}
