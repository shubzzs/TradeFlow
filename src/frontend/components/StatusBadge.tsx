"use client";

type OrderStatus = "ACCEPTED" | "PROCESSING" | "FILLED" | "REJECTED" | "CANCELLED";

const STATUS_CFG: Record<OrderStatus, { label: string; bg: string; color: string; border: string; dot: string }> = {
  ACCEPTED:   { label: "Accepted",   bg: "rgba(59,130,246,.1)",  color: "#60a5fa", border: "rgba(59,130,246,.25)",  dot: "#3b82f6" },
  PROCESSING: { label: "Processing", bg: "rgba(245,158,11,.1)",  color: "#fbbf24", border: "rgba(245,158,11,.25)",  dot: "#f59e0b" },
  FILLED:     { label: "Filled",     bg: "rgba(16,185,129,.1)",  color: "#34d399", border: "rgba(16,185,129,.25)",  dot: "#10b981" },
  REJECTED:   { label: "Rejected",   bg: "rgba(239,68,68,.1)",   color: "#f87171", border: "rgba(239,68,68,.25)",   dot: "#ef4444" },
  CANCELLED:  { label: "Cancelled",  bg: "rgba(255,255,255,.04)", color: "#7b82a0", border: "rgba(255,255,255,.08)", dot: "#454d68" },
};

export function StatusBadge({ status }: { status: string }) {
  const c = STATUS_CFG[status as OrderStatus] ?? STATUS_CFG.CANCELLED;
  const isPulsing = status === "ACCEPTED" || status === "PROCESSING";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", padding: "3px 9px", borderRadius: "99px", background: c.bg, border: `1px solid ${c.border}`, color: c.color, fontSize: "11px", fontWeight: 700, letterSpacing: ".3px", textTransform: "uppercase", whiteSpace: "nowrap" }}>
      <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: c.dot, display: "inline-block", flexShrink: 0 }} className={isPulsing ? "pulse-green" : ""} />
      {c.label}
    </span>
  );
}

export function SideBadge({ side }: { side: "BUY" | "SELL" }) {
  const isBuy = side === "BUY";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", padding: "3px 9px", borderRadius: "99px", background: isBuy ? "rgba(16,185,129,.1)" : "rgba(239,68,68,.1)", border: `1px solid ${isBuy ? "rgba(16,185,129,.25)" : "rgba(239,68,68,.25)"}`, color: isBuy ? "#34d399" : "#f87171", fontSize: "11px", fontWeight: 700, letterSpacing: ".3px", textTransform: "uppercase" as const }}>
      {side}
    </span>
  );
}

export function TypeBadge({ type }: { type: "MARKET" | "LIMIT" }) {
  const isMkt = type === "MARKET";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", padding: "3px 9px", borderRadius: "99px", background: isMkt ? "rgba(99,102,241,.1)" : "rgba(6,182,212,.1)", border: `1px solid ${isMkt ? "rgba(99,102,241,.25)" : "rgba(6,182,212,.25)"}`, color: isMkt ? "#818cf8" : "#22d3ee", fontSize: "11px", fontWeight: 700, letterSpacing: ".3px", textTransform: "uppercase" as const }}>
      {type}
    </span>
  );
}
