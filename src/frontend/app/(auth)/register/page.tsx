"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, TrendingUp, ArrowLeft } from "lucide-react";
import { api } from "@/lib/api";
import { setAuth } from "@/lib/auth";
import { ToastProvider, useToast } from "@/components/Toast";

function getStrength(pw: string): { pct: number; label: string; color: string } {
  if (!pw) return { pct: 0, label: "", color: "#1e2235" };
  if (pw.length < 12) return { pct: 15, label: "Too short", color: "#ef4444" };
  let s = 1;
  if (/[A-Z]/.test(pw)) s++;
  if (/[0-9]/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  if (pw.length >= 20) s++;
  if (s <= 2) return { pct: 30, label: "Weak",        color: "#f59e0b" };
  if (s === 3) return { pct: 60, label: "Fair",        color: "#3b82f6" };
  if (s === 4) return { pct: 80, label: "Strong",      color: "#10b981" };
  return              { pct: 100, label: "Very strong", color: "#06b6d4" };
}

function RegisterInner() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw]     = useState(false);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const strength = getStrength(password);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 12) { setError("Password must be at least 12 characters."); return; }
    setLoading(true);
    try {
      const data = await api.register(email, password);
      setAuth(data.token, data.user);
      toast("Account created! Welcome to TradeFlow 🎉", "success");
      router.push("/dashboard");
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally { setLoading(false); }
  }

  const inputStyle = (field: string) => ({
    width: "100%", padding: "11px 14px",
    background: "#07080d", border: `1px solid ${focusedField === field ? "#6366f1" : "#1e2235"}`,
    borderRadius: "10px", color: "#e8eaf2", fontSize: "14px",
    fontFamily: "'Inter', sans-serif", outline: "none",
    boxShadow: focusedField === field ? "0 0 0 3px rgba(99,102,241,.18)" : "none",
    transition: "border-color .15s, box-shadow .15s",
  });

  return (
    <form onSubmit={handleSubmit}>
      {/* Email */}
      <div style={{ marginBottom: "16px" }}>
        <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#7b82a0", textTransform: "uppercase" as const, letterSpacing: ".5px", marginBottom: "6px" }}>
          Email Address
        </label>
        <input type="email" value={email} onChange={e => setEmail(e.target.value)}
          placeholder="you@example.com" required autoComplete="email"
          onFocus={() => setFocusedField("email")} onBlur={() => setFocusedField(null)}
          style={inputStyle("email")} />
      </div>

      {/* Password */}
      <div style={{ marginBottom: "8px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
          <label style={{ fontSize: "12px", fontWeight: 600, color: "#7b82a0", textTransform: "uppercase" as const, letterSpacing: ".5px" }}>
            Password
          </label>
          <span style={{ fontSize: "11px", color: "#454d68" }}>min 12 characters</span>
        </div>
        <div style={{ position: "relative" }}>
          <input type={showPw ? "text" : "password"} value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Create a strong password" required minLength={12} autoComplete="new-password"
            onFocus={() => setFocusedField("pw")} onBlur={() => setFocusedField(null)}
            style={{ ...inputStyle("pw"), paddingRight: "44px" }} />
          <button type="button" onClick={() => setShowPw(v => !v)}
            style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "#454d68", display: "flex", alignItems: "center" }}>
            {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
      </div>

      {/* Strength */}
      {password.length > 0 && (
        <div style={{ marginBottom: "16px" }}>
          <div style={{ height: "3px", background: "#1e2235", borderRadius: "99px", overflow: "hidden", marginBottom: "5px" }}>
            <div style={{ height: "100%", width: `${strength.pct}%`, background: strength.color, borderRadius: "99px", transition: "all .3s" }} />
          </div>
          <span style={{ fontSize: "11px", color: strength.color, fontWeight: 500 }}>{strength.label}</span>
        </div>
      )}

      {error && (
        <div style={{ padding: "10px 14px", background: "rgba(239,68,68,.08)", border: "1px solid rgba(239,68,68,.2)", borderRadius: "10px", color: "#fca5a5", fontSize: "13px", marginBottom: "16px" }}>
          {error}
        </div>
      )}

      {/* Starting balance banner */}
      <div style={{ padding: "12px 14px", background: "rgba(99,102,241,.08)", border: "1px solid rgba(99,102,241,.2)", borderRadius: "10px", marginBottom: "16px", display: "flex", alignItems: "center", gap: "10px" }}>
        <span style={{ fontSize: "20px" }}>🎁</span>
        <div>
          <p style={{ fontSize: "13px", fontWeight: 600, color: "#818cf8", margin: 0 }}>$100,000 Starting Balance</p>
          <p style={{ fontSize: "12px", color: "#7b82a0", margin: 0 }}>Simulated cash · no real funds</p>
        </div>
      </div>

      <button type="submit" disabled={loading} style={{
        width: "100%", padding: "12px", background: "linear-gradient(135deg,#6366f1,#4f46e5)",
        border: "none", borderRadius: "10px", color: "#fff", fontSize: "14px", fontWeight: 700,
        cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
        fontFamily: "'Inter',sans-serif", boxShadow: "0 4px 20px rgba(99,102,241,.35)",
        opacity: loading ? .7 : 1,
      }}>
        {loading ? <Loader2 size={16} className="spin" /> : null}
        {loading ? "Creating account…" : "Create Free Account"}
      </button>

      <div style={{ display: "flex", alignItems: "center", gap: "12px", margin: "20px 0" }}>
        <div style={{ flex: 1, height: "1px", background: "#1e2235" }} />
        <span style={{ fontSize: "12px", color: "#454d68" }}>or</span>
        <div style={{ flex: 1, height: "1px", background: "#1e2235" }} />
      </div>

      <Link href="/login" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", padding: "11px", border: "1px solid #1e2235", borderRadius: "10px", color: "#7b82a0", fontSize: "13px", textDecoration: "none" }}>
        <ArrowLeft size={13} />
        Already have an account? <span style={{ color: "#818cf8", fontWeight: 600 }}>Sign in</span>
      </Link>
    </form>
  );
}

export default function RegisterPage() {
  return (
    <ToastProvider>
      <div style={{ minHeight: "100vh", background: "#07080d", display: "flex", alignItems: "center", justifyContent: "center", padding: "24px", position: "relative", overflow: "hidden", fontFamily: "'Inter',sans-serif" }}>
        <div style={{ position: "absolute", top: "-200px", left: "50%", transform: "translateX(-50%)", width: "700px", height: "500px", background: "radial-gradient(ellipse,rgba(99,102,241,.12) 0%,transparent 70%)", pointerEvents: "none" }} />
        <div style={{ position: "absolute", bottom: "-100px", left: "-100px", width: "400px", height: "400px", background: "radial-gradient(ellipse,rgba(6,182,212,.07) 0%,transparent 70%)", pointerEvents: "none" }} />
        <div style={{ position: "absolute", inset: 0, backgroundImage: "linear-gradient(rgba(255,255,255,.025) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.025) 1px,transparent 1px)", backgroundSize: "48px 48px", pointerEvents: "none" }} />

        <div className="fade-up" style={{ position: "relative", zIndex: 10, width: "100%", maxWidth: "420px", display: "flex", flexDirection: "column", gap: "24px" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "14px" }}>
            <div style={{ width: "56px", height: "56px", borderRadius: "16px", background: "linear-gradient(135deg,#6366f1,#06b6d4)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 0 40px rgba(99,102,241,.4),0 8px 32px rgba(0,0,0,.4)" }}>
              <TrendingUp size={26} color="#fff" />
            </div>
            <div style={{ textAlign: "center" }}>
              <h1 style={{ fontSize: "28px", fontWeight: 800, color: "#e8eaf2", letterSpacing: "-0.5px", margin: 0 }}>Join TradeFlow</h1>
              <p style={{ fontSize: "13px", color: "#7b82a0", margin: "4px 0 0" }}>Create your free simulator account</p>
            </div>
          </div>

          <div style={{ background: "#0d0f17", border: "1px solid #1e2235", borderRadius: "20px", padding: "32px", boxShadow: "0 24px 80px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.04)" }}>
            <h2 style={{ fontSize: "18px", fontWeight: 700, color: "#e8eaf2", margin: "0 0 4px", letterSpacing: "-0.3px" }}>Create account</h2>
            <p style={{ fontSize: "13px", color: "#7b82a0", margin: "0 0 24px" }}>Free · No credit card · Educational only</p>
            <RegisterInner />
          </div>

          <p style={{ textAlign: "center", fontSize: "12px", color: "#454d68" }}>Educational simulator only · No real money or market data</p>
        </div>
      </div>
    </ToastProvider>
  );
}
