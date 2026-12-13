"use client";

import { useEffect, useState, useCallback } from "react";
import { FileText, ChevronLeft, ChevronRight } from "lucide-react";
import { api, type Order } from "@/lib/api";
import { StatusBadge, SideBadge, TypeBadge } from "@/components/StatusBadge";
import OrderModal from "@/components/OrderModal";
import { useToast } from "@/components/Toast";
import { useRefresh } from "../layout";

type StatusFilter = "" | "ACCEPTED" | "PROCESSING" | "FILLED" | "REJECTED" | "CANCELLED";
const fmtDate = (d: string) => new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

function Skeleton() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "14px", padding: "14px 24px", borderBottom: "1px solid #12151f" }}>
      <div className="shimmer" style={{ width: 36, height: 36, borderRadius: 10, flexShrink: 0 }} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "7px" }}>
        <div className="shimmer" style={{ height: 13, width: "35%", borderRadius: 5 }} />
        <div className="shimmer" style={{ height: 11, width: "55%", borderRadius: 4 }} />
      </div>
      <div className="shimmer" style={{ height: 22, width: 72, borderRadius: 99 }} />
    </div>
  );
}

const STATUS_COUNTS_CFG = [
  { key: "ACCEPTED",   color: "#60a5fa", bg: "rgba(59,130,246,.08)",  border: "rgba(59,130,246,.2)"  },
  { key: "PROCESSING", color: "#fbbf24", bg: "rgba(245,158,11,.08)",  border: "rgba(245,158,11,.2)"  },
  { key: "FILLED",     color: "#34d399", bg: "rgba(16,185,129,.08)",  border: "rgba(16,185,129,.2)"  },
  { key: "REJECTED",   color: "#f87171", bg: "rgba(239,68,68,.08)",   border: "rgba(239,68,68,.2)"   },
  { key: "CANCELLED",  color: "#7b82a0", bg: "rgba(255,255,255,.04)", border: "rgba(255,255,255,.08)" },
] as const;

export default function OrdersPage() {
  const [orders, setOrders]           = useState<Order[]>([]);
  const [loading, setLoading]         = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("");
  const [cursors, setCursors]         = useState<(string | null)[]>([null]);
  const [page, setPage]               = useState(0);
  const [nextCursor, setNextCursor]   = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<string | null>(null);
  const { toast } = useToast();
  const { tick }  = useRefresh();

  const load = useCallback(async (cursor: string | null = null) => {
    setLoading(true);
    try {
      const { orders: data, nextCursor: nc } = await api.listOrders(20, cursor ?? undefined);
      setOrders(data); setNextCursor(nc);
    } catch (e: unknown) { toast((e as Error).message, "error"); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { setPage(0); setCursors([null]); load(null); }, [load, tick]);

  function goNext() {
    if (!nextCursor) return;
    const nc = [...cursors, nextCursor];
    setCursors(nc); setPage(page + 1); load(nextCursor);
  }
  function goPrev() {
    if (!page) return;
    const np = page - 1;
    setPage(np); load(cursors[np] ?? null);
  }

  const filtered = statusFilter ? orders.filter(o => o.status === statusFilter) : orders;

  return (
    <div className="fade-up" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      <div>
        <h2 style={{ fontSize: "22px", fontWeight: 800, color: "#e8eaf2", margin: "0 0 4px", letterSpacing: "-0.4px" }}>Order History</h2>
        <p style={{ fontSize: "13px", color: "#7b82a0", margin: 0 }}>All submitted orders · click any row for details</p>
      </div>

      {/* Stats strip */}
      {!loading && orders.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: "10px" }} className="order-stats">
          {STATUS_COUNTS_CFG.map(({ key, color, bg, border }) => {
            const count = orders.filter(o => o.status === key).length;
            const active = statusFilter === key;
            return (
              <button key={key} onClick={() => setStatusFilter(active ? "" : key as StatusFilter)}
                style={{ background: active ? bg : "#0d0f17", border: `1px solid ${active ? border : "#1e2235"}`, borderRadius: "12px", padding: "14px 16px", textAlign: "left", cursor: "pointer", fontFamily: "'Inter',sans-serif", transition: "all .2s" }}>
                <p style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: "22px", fontWeight: 700, color, margin: "0 0 4px" }}>{count}</p>
                <p style={{ fontSize: "11px", color: "#7b82a0", margin: 0, textTransform: "capitalize" }}>{key.toLowerCase()}</p>
              </button>
            );
          })}
        </div>
      )}

      {/* Table */}
      <div style={{ background: "#0d0f17", border: "1px solid #1e2235", borderRadius: "16px", overflow: "hidden" }}>
        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 24px", borderBottom: "1px solid #1e2235", flexWrap: "wrap", gap: "12px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <FileText size={15} color="#6366f1" />
            <span style={{ fontSize: "14px", fontWeight: 700, color: "#e8eaf2" }}>Orders</span>
            {!loading && <span style={{ padding: "2px 8px", background: "rgba(99,102,241,.1)", border: "1px solid rgba(99,102,241,.2)", borderRadius: "99px", fontSize: "11px", color: "#818cf8", fontWeight: 600 }}>{filtered.length}</span>}
          </div>
          <select value={statusFilter} onChange={e => setStatusFilter(e.target.value as StatusFilter)}
            style={{ padding: "7px 12px", background: "#07080d", border: "1px solid #1e2235", borderRadius: "9px", color: "#e8eaf2", fontSize: "13px", fontFamily: "'Inter',sans-serif", outline: "none", cursor: "pointer", appearance: "none", WebkitAppearance: "none" }}>
            <option value="">All Status</option>
            {["ACCEPTED","PROCESSING","FILLED","REJECTED","CANCELLED"].map(s => <option key={s} value={s}>{s[0]+s.slice(1).toLowerCase()}</option>)}
          </select>
        </div>

        {/* Column headers */}
        <div style={{ display: "grid", gridTemplateColumns: "56px 1fr 1fr 1fr 1fr 1fr", padding: "10px 24px", background: "#07080d", borderBottom: "1px solid #12151f" }} className="order-cols">
          {["#","Symbol","Side","Type","Quantity","Status"].map(h => (
            <span key={h} style={{ fontSize: "11px", fontWeight: 700, color: "#454d68", textTransform: "uppercase", letterSpacing: ".6px" }}>{h}</span>
          ))}
        </div>

        {/* Rows */}
        {loading ? (
          Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} />)
        ) : filtered.length === 0 ? (
          <div style={{ padding: "60px 24px", textAlign: "center", color: "#454d68" }}>
            <FileText size={28} style={{ opacity: .3, marginBottom: "10px" }} />
            <p style={{ fontSize: "13px", margin: 0 }}>No orders found</p>
          </div>
        ) : (
          filtered.map((order, idx) => (
            <div key={order.id} onClick={() => setSelectedOrder(order.id)}
              style={{ display: "grid", gridTemplateColumns: "56px 1fr 1fr 1fr 1fr 1fr", alignItems: "center", padding: "14px 24px", borderBottom: "1px solid #12151f", cursor: "pointer", transition: "background .15s" }}
              onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,.025)"}
              onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = "transparent"}
              className="order-row">

              <span style={{ fontSize: "12px", color: "#454d68", fontFamily: "'JetBrains Mono',monospace" }}>{String(idx + 1 + page * 20).padStart(2, "0")}</span>

              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div style={{ width: "30px", height: "30px", borderRadius: "8px", background: "linear-gradient(135deg,rgba(99,102,241,.15),rgba(6,182,212,.15))", border: "1px solid rgba(99,102,241,.2)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <span style={{ fontSize: "10px", fontWeight: 800, color: "#818cf8" }}>{order.symbol[0]}</span>
                </div>
                <div>
                  <p style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, fontSize: "14px", color: "#e8eaf2", margin: 0 }}>{order.symbol}</p>
                  <p style={{ fontSize: "11px", color: "#454d68", margin: "2px 0 0", fontFamily: "'JetBrains Mono',monospace" }}>{fmtDate(order.createdAt)}</p>
                </div>
              </div>

              <SideBadge side={order.side} />
              <TypeBadge type={order.type} />

              <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: "13px", color: "#c8ccde" }}>
                {parseFloat(order.quantity).toLocaleString("en-US", { maximumFractionDigits: 6 })}
              </span>

              <StatusBadge status={order.status} />
            </div>
          ))
        )}

        {/* Pagination */}
        {!loading && (page > 0 || nextCursor) && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 24px", borderTop: "1px solid #1e2235" }}>
            <button onClick={goPrev} disabled={page === 0}
              style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 16px", background: "none", border: "1px solid #1e2235", borderRadius: "9px", color: "#7b82a0", fontSize: "13px", cursor: "pointer", fontFamily: "'Inter',sans-serif", opacity: page === 0 ? .4 : 1 }}>
              <ChevronLeft size={15} /> Previous
            </button>
            <span style={{ fontSize: "12px", color: "#454d68" }}>Page {page + 1}</span>
            <button onClick={goNext} disabled={!nextCursor}
              style={{ display: "flex", alignItems: "center", gap: "6px", padding: "8px 16px", background: "none", border: "1px solid #1e2235", borderRadius: "9px", color: "#7b82a0", fontSize: "13px", cursor: "pointer", fontFamily: "'Inter',sans-serif", opacity: !nextCursor ? .4 : 1 }}>
              Next <ChevronRight size={15} />
            </button>
          </div>
        )}
      </div>

      <OrderModal orderId={selectedOrder} onClose={() => setSelectedOrder(null)} onCancelled={() => load(cursors[page] ?? null)} />

      <style>{`
        @media (max-width: 1024px) { .order-stats { grid-template-columns: repeat(3,1fr) !important; } }
        @media (max-width: 768px)  { .order-stats { grid-template-columns: repeat(2,1fr) !important; } .order-cols { display: none !important; } .order-row { grid-template-columns: 1fr 1fr !important; } }
      `}</style>
    </div>
  );
}
