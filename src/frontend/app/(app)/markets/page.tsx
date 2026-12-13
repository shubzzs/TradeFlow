"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Search, TrendingUp, ArrowUpRight, Zap } from "lucide-react";
import { api, type Instrument } from "@/lib/api";
import { useToast } from "@/components/Toast";
import { useRefresh } from "../layout";

function Skeleton({ h = 20, w = "100%", r = 8 }: { h?: number; w?: number | string; r?: number }) {
  return <div className="shimmer" style={{ height: h, width: w, borderRadius: r }} />;
}

export default function MarketsPage() {
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [filtered, setFiltered]       = useState<Instrument[]>([]);
  const [search, setSearch]           = useState("");
  const [loading, setLoading]         = useState(true);
  const [focused, setFocused]         = useState(false);
  const { toast }  = useToast();
  const { tick }   = useRefresh();
  const router     = useRouter();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { instruments: data } = await api.getInstruments();
      setInstruments(data); setFiltered(data);
    } catch (e: unknown) { toast((e as Error).message, "error"); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { load(); }, [load, tick]);

  useEffect(() => {
    const q = search.toLowerCase();
    setFiltered(q ? instruments.filter(i => i.symbol.toLowerCase().includes(q) || i.name.toLowerCase().includes(q)) : instruments);
  }, [search, instruments]);

  return (
    <div className="fade-up" style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      <div>
        <h2 style={{ fontSize: "22px", fontWeight: 800, color: "#e8eaf2", margin: "0 0 4px", letterSpacing: "-0.4px" }}>Markets</h2>
        <p style={{ fontSize: "13px", color: "#7b82a0", margin: 0 }}>Simulated instruments with fixed prices · click any row to trade</p>
      </div>

      {/* Quick cards */}
      {!loading && instruments.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: "12px" }} className="market-cards">
          {instruments.slice(0, 4).map(inst => (
            <div key={inst.symbol} onClick={() => router.push(`/trade?symbol=${inst.symbol}`)}
              style={{ background: "#0d0f17", border: "1px solid #1e2235", borderRadius: "14px", padding: "18px", cursor: "pointer", transition: "all .2s" }}
              onMouseEnter={e => { const el = e.currentTarget as HTMLElement; el.style.borderColor = "rgba(99,102,241,.4)"; el.style.background = "#12151f"; }}
              onMouseLeave={e => { const el = e.currentTarget as HTMLElement; el.style.borderColor = "#1e2235"; el.style.background = "#0d0f17"; }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "10px" }}>
                <div style={{ width: "30px", height: "30px", borderRadius: "8px", background: "linear-gradient(135deg,rgba(99,102,241,.2),rgba(6,182,212,.2))", border: "1px solid rgba(99,102,241,.2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <span style={{ fontSize: "11px", fontWeight: 800, color: "#818cf8" }}>{inst.symbol[0]}</span>
                </div>
                <TrendingUp size={13} color="#454d68" />
              </div>
              <p style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, fontSize: "11px", color: "#818cf8", margin: "0 0 4px", letterSpacing: ".5px" }}>{inst.symbol}</p>
              <p style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: "18px", fontWeight: 700, color: "#e8eaf2", margin: "0 0 3px" }}>
                ${parseFloat(inst.price).toLocaleString("en-US", { minimumFractionDigits: 2 })}
              </p>
              <p style={{ fontSize: "11px", color: "#7b82a0", margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{inst.name}</p>
            </div>
          ))}
        </div>
      )}

      {/* Table */}
      <div style={{ background: "#0d0f17", border: "1px solid #1e2235", borderRadius: "16px", overflow: "hidden" }}>
        {/* Table header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 24px", borderBottom: "1px solid #1e2235", gap: "12px", flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Zap size={15} color="#f59e0b" />
            <span style={{ fontSize: "14px", fontWeight: 700, color: "#e8eaf2" }}>All Instruments</span>
            {!loading && <span style={{ padding: "2px 8px", background: "rgba(99,102,241,.1)", border: "1px solid rgba(99,102,241,.2)", borderRadius: "99px", fontSize: "11px", color: "#818cf8", fontWeight: 600 }}>{filtered.length}</span>}
          </div>
          <div style={{ position: "relative" }}>
            <Search size={14} color="#454d68" style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }} />
            <input
              value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search symbol or name…"
              onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
              style={{ paddingLeft: "36px", paddingRight: "14px", paddingTop: "9px", paddingBottom: "9px", background: "#07080d", border: `1px solid ${focused ? "#6366f1" : "#1e2235"}`, borderRadius: "10px", color: "#e8eaf2", fontSize: "13px", fontFamily: "'Inter',sans-serif", outline: "none", width: "220px", boxShadow: focused ? "0 0 0 3px rgba(99,102,241,.18)" : "none", transition: "all .15s" }}
            />
          </div>
        </div>

        {/* Column headers */}
        <div style={{ display: "grid", gridTemplateColumns: "56px 1fr 2fr 1fr 100px", gap: "0", padding: "10px 24px", background: "#07080d", borderBottom: "1px solid #12151f" }}>
          {["#", "Symbol", "Name", "Price", ""].map(h => (
            <span key={h} style={{ fontSize: "11px", fontWeight: 700, color: "#454d68", textTransform: "uppercase", letterSpacing: ".6px" }}>{h}</span>
          ))}
        </div>

        {/* Rows */}
        {loading ? (
          <div style={{ padding: "16px 24px", display: "flex", flexDirection: "column", gap: "12px" }}>
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} h={44} r={10} />)}
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: "60px 24px", textAlign: "center", color: "#454d68" }}>
            <Search size={28} style={{ opacity: .3, marginBottom: "10px" }} />
            <p style={{ fontSize: "13px", margin: 0 }}>No instruments match your search</p>
          </div>
        ) : (
          filtered.map((inst, idx) => (
            <div key={inst.symbol} onClick={() => router.push(`/trade?symbol=${inst.symbol}`)}
              style={{ display: "grid", gridTemplateColumns: "56px 1fr 2fr 1fr 100px", alignItems: "center", padding: "14px 24px", borderBottom: "1px solid #12151f", cursor: "pointer", transition: "background .15s" }}
              onMouseEnter={e => { const el = e.currentTarget as HTMLElement; el.style.background = "rgba(255,255,255,.025)"; }}
              onMouseLeave={e => { const el = e.currentTarget as HTMLElement; el.style.background = "transparent"; }}
              className="market-row">

              <span style={{ fontSize: "12px", color: "#454d68", fontFamily: "'JetBrains Mono',monospace" }}>{String(idx + 1).padStart(2, "0")}</span>

              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div style={{ width: "32px", height: "32px", borderRadius: "9px", background: "linear-gradient(135deg,rgba(99,102,241,.15),rgba(6,182,212,.15))", border: "1px solid rgba(99,102,241,.2)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <span style={{ fontSize: "11px", fontWeight: 800, color: "#818cf8" }}>{inst.symbol[0]}</span>
                </div>
                <span style={{ fontFamily: "'JetBrains Mono',monospace", fontWeight: 700, fontSize: "14px", color: "#e8eaf2" }}>{inst.symbol}</span>
              </div>

              <span style={{ fontSize: "13px", color: "#7b82a0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{inst.name}</span>

              <span style={{ fontFamily: "'JetBrains Mono',monospace", fontSize: "15px", fontWeight: 700, color: "#22d3ee" }}>
                ${parseFloat(inst.price).toLocaleString("en-US", { minimumFractionDigits: 2 })}
              </span>

              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <span className="market-trade-btn" style={{ display: "inline-flex", alignItems: "center", gap: "4px", padding: "5px 12px", background: "rgba(99,102,241,.1)", border: "1px solid rgba(99,102,241,.2)", borderRadius: "8px", color: "#818cf8", fontSize: "12px", fontWeight: 600, opacity: 0, transition: "opacity .15s" }}>
                  Trade <ArrowUpRight size={12} />
                </span>
              </div>
            </div>
          ))
        )}
      </div>

      <style>{`
        .market-row:hover .market-trade-btn { opacity: 1 !important; }
        @media (max-width: 1024px) { .market-cards { grid-template-columns: repeat(2,1fr) !important; } }
        @media (max-width: 640px)  { .market-cards { grid-template-columns: 1fr !important; } }
      `}</style>
    </div>
  );
}
