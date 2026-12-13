"use client";

import { useEffect, useState, useCallback } from "react";
import { X, Loader2 } from "lucide-react";
import { api, type OrderDetail } from "@/lib/api";
import { StatusBadge, SideBadge, TypeBadge } from "./StatusBadge";
import { useToast } from "./Toast";

interface Props { orderId: string | null; onClose: () => void; onCancelled?: () => void; }

const fmtUSD  = (n?: string | null) => n ? "$" + parseFloat(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 }) : "—";
const fmtQty  = (n?: string | null) => n ? parseFloat(n).toLocaleString("en-US", { maximumFractionDigits: 6 }) : "—";
const fmtDate = (d: string) => new Date(d).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

const DOT_COLOR: Record<string, string> = { ACCEPTED: "#3b82f6", PROCESSING: "#f59e0b", FILLED: "#10b981", REJECTED: "#ef4444", CANCELLED: "#454d68" };

export default function OrderModal({ orderId, onClose, onCancelled }: Props) {
  const [order, setOrder]       = useState<OrderDetail | null>(null);
  const [loading, setLoading]   = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const { toast } = useToast();

  const load = useCallback(async () => {
    if (!orderId) return;
    setLoading(true); setOrder(null);
    try { setOrder(await api.getOrder(orderId)); }
    catch (e: unknown) { toast((e as Error).message, "error"); }
    finally { setLoading(false); }
  }, [orderId, toast]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  async function handleCancel() {
    if (!order) return;
    setCancelling(true);
    try { await api.cancelOrder(order.id); toast("Order cancelled", "success"); onCancelled?.(); onClose(); }
    catch (e: unknown) { toast((e as Error).message, "error"); }
    finally { setCancelling(false); }
  }

  if (!orderId) return null;

  const cell = (label: string, value: React.ReactNode) => (
    <div key={label} style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
      <span style={{ fontSize: "11px", fontWeight: 700, color: "#454d68", textTransform: "uppercase", letterSpacing: ".5px" }}>{label}</span>
      <div style={{ fontSize: "14px", color: "#e8eaf2" }}>{value}</div>
    </div>
  );

  return (
    <div onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      style={{ position: "fixed", inset: 0, zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px", background: "rgba(0,0,0,.75)", backdropFilter: "blur(6px)", fontFamily: "'Inter',sans-serif" }}>
      <div className="fade-up" style={{ width: "100%", maxWidth: "560px", maxHeight: "90vh", background: "#0d0f17", border: "1px solid #1e2235", borderRadius: "20px", boxShadow: "0 32px 80px rgba(0,0,0,.7)", display: "flex", flexDirection: "column", overflow: "hidden" }}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", padding: "20px 24px", borderBottom: "1px solid #1e2235" }}>
          <div>
            <h2 style={{ fontSize: "16px", fontWeight: 700, color: "#e8eaf2", margin: 0 }}>Order Details</h2>
            <p style={{ fontSize: "11px", color: "#454d68", fontFamily: "'JetBrains Mono',monospace", margin: "4px 0 0" }}>{orderId}</p>
          </div>
          <button onClick={onClose} style={{ background: "rgba(255,255,255,.04)", border: "1px solid #1e2235", borderRadius: "8px", cursor: "pointer", color: "#7b82a0", display: "flex", alignItems: "center", padding: "7px", transition: "all .15s" }}>
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        <div style={{ overflowY: "auto", flex: 1, padding: "24px", display: "flex", flexDirection: "column", gap: "20px" }}>
          {loading && (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "48px" }}>
              <Loader2 size={24} color="#6366f1" className="spin" />
            </div>
          )}

          {!loading && order && (<>
            {/* Overview grid */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              {cell("Symbol",       <span style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, fontSize: "16px" }}>{order.symbol}</span>)}
              {cell("Status",       <StatusBadge status={order.status} />)}
              {cell("Side",         <SideBadge side={order.side} />)}
              {cell("Type",         <TypeBadge type={order.type} />)}
              {cell("Quantity",     <span style={{ fontFamily: "'JetBrains Mono',monospace" }}>{fmtQty(order.quantity)}</span>)}
              {cell("Limit Price",  order.limitPrice ? <span style={{ fontFamily: "'JetBrains Mono',monospace" }}>{fmtUSD(order.limitPrice)}</span> : <span style={{ color: "#454d68" }}>—</span>)}
              {cell("Submitted",    fmtDate(order.createdAt))}
              {cell("Updated",      fmtDate(order.updatedAt))}
            </div>

            {/* Execution */}
            {order.execution && (
              <div style={{ background: "rgba(16,185,129,.06)", border: "1px solid rgba(16,185,129,.2)", borderRadius: "12px", padding: "16px 20px" }}>
                <p style={{ fontSize: "11px", fontWeight: 700, color: "#10b981", textTransform: "uppercase", letterSpacing: ".5px", margin: "0 0 12px" }}>✓ Execution</p>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px" }}>
                  {[["Fill Price", fmtUSD(order.execution.price)], ["Quantity", fmtQty(order.execution.quantity)], ["Fee", fmtUSD(order.execution.fee)]].map(([l, v]) => (
                    <div key={l}>
                      <p style={{ fontSize: "11px", color: "#10b981", opacity: .6, textTransform: "uppercase", letterSpacing: ".4px", margin: "0 0 3px" }}>{l}</p>
                      <p style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: "14px", color: "#34d399", margin: 0 }}>{v}</p>
                    </div>
                  ))}
                </div>
                <p style={{ fontSize: "11px", color: "#454d68", margin: "10px 0 0" }}>{fmtDate(order.execution.executedAt)}</p>
              </div>
            )}

            {/* Rejection */}
            {order.status === "REJECTED" && order.rejectionCode && (
              <div style={{ background: "rgba(239,68,68,.06)", border: "1px solid rgba(239,68,68,.2)", borderRadius: "12px", padding: "16px 20px" }}>
                <p style={{ fontSize: "11px", fontWeight: 700, color: "#ef4444", textTransform: "uppercase", letterSpacing: ".5px", margin: "0 0 6px" }}>✗ Rejection Reason</p>
                <p style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: "13px", color: "#fca5a5", margin: 0 }}>{order.rejectionCode}</p>
              </div>
            )}

            {/* Timeline */}
            {order.events.length > 0 && (
              <div>
                <p style={{ fontSize: "11px", fontWeight: 700, color: "#454d68", textTransform: "uppercase", letterSpacing: ".5px", margin: "0 0 16px" }}>Event Timeline</p>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  {order.events.map((ev, i) => (
                    <div key={i} style={{ display: "flex", gap: "14px" }}>
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                        <span style={{ width: "10px", height: "10px", borderRadius: "50%", background: DOT_COLOR[ev.type] ?? "#6366f1", flexShrink: 0, marginTop: "2px" }} />
                        {i < order.events.length - 1 && <span style={{ width: "1px", flex: 1, background: "#1e2235", margin: "4px 0" }} />}
                      </div>
                      <div style={{ paddingBottom: "16px" }}>
                        <p style={{ fontSize: "13px", fontWeight: 600, color: "#e8eaf2", margin: 0, textTransform: "capitalize" }}>{ev.type.toLowerCase()}</p>
                        <p style={{ fontSize: "11px", fontFamily: "'JetBrains Mono',monospace", color: "#454d68", margin: "2px 0 0" }}>{fmtDate(ev.createdAt)}</p>
                        {Object.keys(ev.details ?? {}).length > 0 && (
                          <p style={{ fontSize: "11px", color: "#7b82a0", margin: "4px 0 0" }}>
                            {Object.entries(ev.details).map(([k, v]) => `${k}: ${v}`).join("  ·  ")}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>)}
        </div>

        {/* Footer */}
        {order?.status === "ACCEPTED" && (
          <div style={{ padding: "16px 24px", borderTop: "1px solid #1e2235", display: "flex", justifyContent: "flex-end" }}>
            <button onClick={handleCancel} disabled={cancelling} style={{ display: "flex", alignItems: "center", gap: "7px", padding: "9px 18px", background: "rgba(239,68,68,.06)", border: "1px solid rgba(239,68,68,.2)", borderRadius: "10px", color: "#f87171", fontSize: "13px", fontWeight: 600, cursor: "pointer", fontFamily: "'Inter',sans-serif", opacity: cancelling ? .6 : 1 }}>
              {cancelling && <Loader2 size={13} className="spin" />}
              Cancel Order
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
