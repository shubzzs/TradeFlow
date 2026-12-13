"use client";

import { Suspense, useEffect, useState, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Loader2, Info, TrendingUp, DollarSign } from "lucide-react";
import { api, type Instrument, type Account } from "@/lib/api";
import { useToast } from "@/components/Toast";
import { useRefresh } from "../layout";

const fmtUSD = (n: number) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const randomKey = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function TradeInner() {
  const searchParams = useSearchParams();
  const router       = useRouter();
  const { toast }    = useToast();
  const { tick }     = useRefresh();

  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [account, setAccount]         = useState<Account | null>(null);
  const [loading, setLoading]         = useState(true);
  const [submitting, setSubmitting]   = useState(false);

  const [side, setSide]           = useState<"BUY" | "SELL">("BUY");
  const [symbol, setSymbol]       = useState(searchParams.get("symbol") ?? "");
  const [orderType, setOrderType] = useState<"MARKET" | "LIMIT">("MARKET");
  const [quantity, setQuantity]   = useState("");
  const [limitPrice, setLimitPrice] = useState("");
  const [showDrop, setShowDrop]   = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const selectedInst = instruments.find(i => i.symbol === symbol.toUpperCase());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [{ instruments: insts }, acc] = await Promise.all([api.getInstruments(), api.getAccount()]);
      setInstruments(insts); setAccount(acc);
    } catch (e: unknown) { toast((e as Error).message, "error"); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load, tick]);
  useEffect(() => { const s = searchParams.get("symbol"); if (s) setSymbol(s); }, [searchParams]);

  const filteredInsts = instruments.filter(i =>
    i.symbol.startsWith(symbol.toUpperCase()) || i.name.toLowerCase().includes(symbol.toLowerCase())
  ).slice(0, 8);

  const price = selectedInst ? (orderType === "LIMIT" && limitPrice ? parseFloat(limitPrice) : parseFloat(selectedInst.price)) : 0;
  const qty   = parseFloat(quantity) || 0;
  const gross = price * qty;
  const fee   = Math.ceil(gross * 10) / 10000;
  const total = gross + (side === "BUY" ? fee : -fee);
  const showPreview = !!selectedInst && qty > 0 && price > 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedInst) { toast("Select a valid instrument", "error"); return; }
    if (orderType === "LIMIT" && !limitPrice) { toast("Enter a limit price", "error"); return; }
    setSubmitting(true);
    try {
      await api.submitOrder({
        symbol: symbol.toUpperCase(), side, type: orderType, quantity,
        ...(orderType === "LIMIT" ? { limitPrice } : {}),
      }, randomKey());
      toast(`${side} order for ${quantity} ${symbol.toUpperCase()} submitted! ✓`, "success");
      setQuantity(""); setLimitPrice(""); load();
      router.push("/orders");
    } catch (e: unknown) { toast((e as Error).message, "error"); }
    finally { setSubmitting(false); }
  }

  const isBuy = side === "BUY";
  const inputStyle = (field: string) => ({
    width: "100%", padding: "11px 14px", background: "#07080d",
    border: `1px solid ${focusedField === field ? "#6366f1" : "#1e2235"}`,
    borderRadius: "10px", color: "#e8eaf2", fontSize: "14px",
    fontFamily: "'JetBrains Mono',monospace", outline: "none",
    boxShadow: focusedField === field ? "0 0 0 3px rgba(99,102,241,.18)" : "none",
    transition: "border-color .15s, box-shadow .15s",
  });

  return (
    <div className="fade-up" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      <div>
        <h2 style={{ fontSize: "22px", fontWeight: 800, color: "#e8eaf2", margin: "0 0 4px", letterSpacing: "-0.4px" }}>Place Order</h2>
        <p style={{ fontSize: "13px", color: "#7b82a0", margin: 0 }}>Submit a simulated market or limit order</p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: "18px", alignItems: "start" }} className="trade-grid">
        {/* Form card */}
        <div style={{ background: "#0d0f17", border: "1px solid #1e2235", borderRadius: "16px", padding: "24px" }}>
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            {/* BUY / SELL */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", padding: "4px", background: "#07080d", borderRadius: "12px", border: "1px solid #1e2235" }}>
              {(["BUY", "SELL"] as const).map(s => (
                <button key={s} type="button" onClick={() => setSide(s)} style={{
                  padding: "11px", borderRadius: "9px", border: "none", cursor: "pointer",
                  fontFamily: "'Inter',sans-serif", fontSize: "14px", fontWeight: 700,
                  background: side === s ? (s === "BUY" ? "linear-gradient(135deg,#059669,#10b981)" : "linear-gradient(135deg,#dc2626,#ef4444)") : "transparent",
                  color: side === s ? "#fff" : "#7b82a0",
                  boxShadow: side === s ? (s === "BUY" ? "0 4px 16px rgba(16,185,129,.3)" : "0 4px 16px rgba(239,68,68,.3)") : "none",
                  transition: "all .2s",
                }}>
                  {s === "BUY" ? "▲ Buy" : "▼ Sell"}
                </button>
              ))}
            </div>

            {/* Symbol */}
            <div>
              <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "#454d68", textTransform: "uppercase", letterSpacing: ".6px", marginBottom: "7px" }}>Instrument</label>
              <div style={{ position: "relative" }}>
                <input value={symbol} onChange={e => { setSymbol(e.target.value.toUpperCase()); setShowDrop(true); }}
                  onFocus={() => { setFocusedField("sym"); setShowDrop(true); }}
                  onBlur={() => { setFocusedField(null); setTimeout(() => setShowDrop(false), 160); }}
                  placeholder="ACME" required autoComplete="off"
                  style={{ ...inputStyle("sym"), textTransform: "uppercase", fontWeight: 700, fontSize: "16px" }} />
                {showDrop && filteredInsts.length > 0 && (
                  <div style={{ position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0, zIndex: 100, background: "#12151f", border: "1px solid #1e2235", borderRadius: "12px", overflow: "hidden", boxShadow: "0 16px 48px rgba(0,0,0,.5)" }}>
                    {filteredInsts.map(inst => (
                      <button key={inst.symbol} type="button" onMouseDown={() => { setSymbol(inst.symbol); setShowDrop(false); }}
                        style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "11px 16px", background: "none", border: "none", cursor: "pointer", fontFamily: "'Inter',sans-serif", transition: "background .1s" }}
                        onMouseEnter={e => (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,.04)"}
                        onMouseLeave={e => (e.currentTarget as HTMLElement).style.background = "none"}>
                        <div style={{ textAlign: "left" }}>
                          <span style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, fontSize: "14px", color: "#e8eaf2" }}>{inst.symbol}</span>
                          <span style={{ fontSize: "12px", color: "#7b82a0", marginLeft: "10px" }}>{inst.name}</span>
                        </div>
                        <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: "13px", color: "#22d3ee" }}>${parseFloat(inst.price).toLocaleString("en-US", { minimumFractionDigits: 2 })}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Type + Qty */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "#454d68", textTransform: "uppercase", letterSpacing: ".6px", marginBottom: "7px" }}>Order Type</label>
                <select value={orderType} onChange={e => { setOrderType(e.target.value as "MARKET" | "LIMIT"); setLimitPrice(""); }}
                  onFocus={() => setFocusedField("type")} onBlur={() => setFocusedField(null)}
                  style={{ ...inputStyle("type"), cursor: "pointer", appearance: "none", WebkitAppearance: "none", fontFamily: "'Inter',sans-serif" }}>
                  <option value="MARKET">Market</option>
                  <option value="LIMIT">Limit</option>
                </select>
              </div>
              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "#454d68", textTransform: "uppercase", letterSpacing: ".6px", marginBottom: "7px" }}>Quantity</label>
                <input value={quantity} onChange={e => setQuantity(e.target.value)} placeholder="0.000000" required
                  pattern="^(?:0|[1-9]\d{0,13})(?:\.\d{1,6})?$"
                  onFocus={() => setFocusedField("qty")} onBlur={() => setFocusedField(null)}
                  style={inputStyle("qty")} />
              </div>
            </div>

            {/* Limit price */}
            {orderType === "LIMIT" && (
              <div>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "#454d68", textTransform: "uppercase", letterSpacing: ".6px", marginBottom: "7px" }}>Limit Price (USD)</label>
                <input value={limitPrice} onChange={e => setLimitPrice(e.target.value)} placeholder="0.00" required
                  pattern="^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$"
                  onFocus={() => setFocusedField("lp")} onBlur={() => setFocusedField(null)}
                  style={inputStyle("lp")} />
              </div>
            )}

            {/* Preview */}
            {showPreview && (
              <div style={{ background: "#07080d", border: "1px solid #1e2235", borderRadius: "12px", padding: "16px 18px" }}>
                <p style={{ fontSize: "11px", fontWeight: 700, color: "#454d68", textTransform: "uppercase", letterSpacing: ".6px", margin: "0 0 12px" }}>Order Preview</p>
                {[
                  ["Price",        fmtUSD(price)],
                  ["Quantity",     qty.toLocaleString()],
                  ["Gross Value",  fmtUSD(gross)],
                  ["Fee (10 bps)", fmtUSD(fee)],
                ].map(([l, v]) => (
                  <div key={l} style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", marginBottom: "8px" }}>
                    <span style={{ color: "#7b82a0" }}>{l}</span>
                    <span style={{ fontFamily: "'JetBrains Mono',monospace", color: "#c8ccde" }}>{v}</span>
                  </div>
                ))}
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", paddingTop: "10px", borderTop: "1px solid #1e2235" }}>
                  <span style={{ fontWeight: 600, color: "#e8eaf2" }}>{isBuy ? "Total Cost" : "You Receive"}</span>
                  <span style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, color: isBuy ? "#f87171" : "#34d399" }}>{fmtUSD(total)}</span>
                </div>
              </div>
            )}

            {/* Submit */}
            <button type="submit" disabled={submitting || loading} style={{
              width: "100%", padding: "13px", border: "none", borderRadius: "11px",
              background: isBuy ? "linear-gradient(135deg,#059669,#10b981)" : "linear-gradient(135deg,#dc2626,#ef4444)",
              color: "#fff", fontSize: "15px", fontWeight: 700, cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
              fontFamily: "'Inter',sans-serif",
              boxShadow: isBuy ? "0 4px 20px rgba(16,185,129,.3)" : "0 4px 20px rgba(239,68,68,.3)",
              opacity: submitting || loading ? .65 : 1, transition: "opacity .15s",
            }}>
              {submitting ? <Loader2 size={17} className="spin" /> : null}
              {submitting ? "Submitting…" : `${isBuy ? "▲ Buy" : "▼ Sell"} ${symbol || "—"}`}
            </button>
          </form>
        </div>

        {/* Right column */}
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          {/* Instrument card */}
          {selectedInst ? (
            <div style={{ background: "#0d0f17", border: "1px solid #1e2235", borderRadius: "14px", padding: "20px" }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
                    <div style={{ width: "34px", height: "34px", borderRadius: "9px", background: "linear-gradient(135deg,rgba(99,102,241,.2),rgba(6,182,212,.2))", border: "1px solid rgba(99,102,241,.2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <span style={{ fontSize: "12px", fontWeight: 800, color: "#818cf8" }}>{selectedInst.symbol[0]}</span>
                    </div>
                    <span style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 800, fontSize: "18px", color: "#e8eaf2" }}>{selectedInst.symbol}</span>
                  </div>
                  <p style={{ fontSize: "12px", color: "#7b82a0", margin: 0 }}>{selectedInst.name}</p>
                </div>
                <div style={{ textAlign: "right" }}>
                  <p style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: "22px", fontWeight: 700, color: "#22d3ee", margin: 0 }}>
                    ${parseFloat(selectedInst.price).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </p>
                  <p style={{ fontSize: "11px", color: "#454d68", margin: "3px 0 0" }}>Simulated price</p>
                </div>
              </div>
            </div>
          ) : (
            <div style={{ background: "#0d0f17", border: "1px solid #1e2235", borderRadius: "14px", padding: "28px", textAlign: "center", color: "#454d68" }}>
              <TrendingUp size={24} style={{ opacity: .3, marginBottom: "8px" }} />
              <p style={{ fontSize: "13px", margin: 0 }}>Select an instrument</p>
            </div>
          )}

          {/* Account summary */}
          <div style={{ background: "#0d0f17", border: "1px solid #1e2235", borderRadius: "14px", overflow: "hidden" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "7px", padding: "14px 18px", borderBottom: "1px solid #1e2235" }}>
              <DollarSign size={14} color="#6366f1" />
              <span style={{ fontSize: "13px", fontWeight: 700, color: "#e8eaf2" }}>Account</span>
            </div>
            <div style={{ padding: "14px 18px", display: "flex", flexDirection: "column", gap: "10px" }}>
              {loading ? (
                <><div className="shimmer" style={{ height: 16, borderRadius: 6 }} /><div className="shimmer" style={{ height: 16, borderRadius: 6, width: "70%" }} /></>
              ) : account ? (
                [
                  ["Available Cash",  "$" + parseFloat(account.availableCash).toLocaleString("en-US", { minimumFractionDigits: 2 }), "#34d399"],
                  ["Reserved",        "$" + parseFloat(account.cashReserved).toLocaleString("en-US", { minimumFractionDigits: 2 }), "#fbbf24"],
                  ["Total Balance",   "$" + parseFloat(account.cashBalance).toLocaleString("en-US", { minimumFractionDigits: 2 }), "#e8eaf2"],
                  ["Open Positions",  String(account.positions.length), "#22d3ee"],
                ].map(([l, v, c]) => (
                  <div key={l} style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
                    <span style={{ color: "#7b82a0" }}>{l}</span>
                    <span style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 600, color: c }}>{v}</span>
                  </div>
                ))
              ) : null}
            </div>
          </div>

          {/* Fee info */}
          <div style={{ background: "#0d0f17", border: "1px solid #1e2235", borderRadius: "14px", overflow: "hidden" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "7px", padding: "14px 18px", borderBottom: "1px solid #1e2235" }}>
              <Info size={14} color="#f59e0b" />
              <span style={{ fontSize: "13px", fontWeight: 700, color: "#e8eaf2" }}>Fee Schedule</span>
            </div>
            <div style={{ padding: "14px 18px", display: "flex", flexDirection: "column", gap: "9px" }}>
              {[["Commission","0.10% (10 bps)"],["Settlement","Instant"],["Order Types","Market, Limit"]].map(([l,v])=>(
                <div key={l} style={{ display: "flex", justifyContent: "space-between", fontSize: "12px" }}>
                  <span style={{ color: "#7b82a0" }}>{l}</span>
                  <span style={{ fontFamily: "'JetBrains Mono',monospace", color: "#c8ccde" }}>{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @media (max-width: 900px) { .trade-grid { grid-template-columns: 1fr !important; } }
      `}</style>
    </div>
  );
}

export default function TradePage() {
  return (
    <Suspense fallback={<div style={{ display: "flex", alignItems: "center", justifyContent: "center", padding: "80px" }}><Loader2 size={24} color="#6366f1" className="spin" /></div>}>
      <TradeInner />
    </Suspense>
  );
}
