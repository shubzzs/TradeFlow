"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, TrendingUp, ArrowRight } from "lucide-react";
import { api } from "@/lib/api";
import { setAuth } from "@/lib/auth";
import { ToastProvider, useToast } from "@/components/Toast";

const S = {
  page: {
    minHeight: "100vh",
    background: "#07080d",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px",
    position: "relative" as const,
    overflow: "hidden",
    fontFamily: "'Inter', sans-serif",
  },
  glow1: {
    position: "absolute" as const,
    top: "-200px",
    left: "50%",
    transform: "translateX(-50%)",
    width: "700px",
    height: "500px",
    background: "radial-gradient(ellipse, rgba(99,102,241,0.15) 0%, transparent 70%)",
    pointerEvents: "none" as const,
  },
  glow2: {
    position: "absolute" as const,
    bottom: "-100px",
    right: "-100px",
    width: "400px",
    height: "400px",
    background: "radial-gradient(ellipse, rgba(6,182,212,0.08) 0%, transparent 70%)",
    pointerEvents: "none" as const,
  },
  grid: {
    position: "absolute" as const,
    inset: 0,
    backgroundImage: "linear-gradient(rgba(255,255,255,.025) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.025) 1px,transparent 1px)",
    backgroundSize: "48px 48px",
    pointerEvents: "none" as const,
  },
  container: {
    position: "relative" as const,
    zIndex: 10,
    width: "100%",
    maxWidth: "420px",
    display: "flex",
    flexDirection: "column" as const,
    gap: "28px",
  },
  brand: {
    display: "flex",
    flexDirection: "column" as const,
    alignItems: "center",
    gap: "14px",
  },
  logoWrap: {
    width: "56px",
    height: "56px",
    borderRadius: "16px",
    background: "linear-gradient(135deg, #6366f1, #06b6d4)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: "0 0 40px rgba(99,102,241,0.4), 0 8px 32px rgba(0,0,0,0.4)",
  },
  brandTitle: {
    fontSize: "28px",
    fontWeight: "800",
    color: "#e8eaf2",
    letterSpacing: "-0.5px",
    margin: 0,
  },
  brandSub: {
    fontSize: "13px",
    color: "#7b82a0",
    margin: 0,
  },
  card: {
    background: "#0d0f17",
    border: "1px solid #1e2235",
    borderRadius: "20px",
    padding: "32px",
    boxShadow: "0 24px 80px rgba(0,0,0,.6), inset 0 1px 0 rgba(255,255,255,.04)",
  },
  cardTitle: {
    fontSize: "18px",
    fontWeight: "700",
    color: "#e8eaf2",
    margin: "0 0 4px",
    letterSpacing: "-0.3px",
  },
  cardSub: {
    fontSize: "13px",
    color: "#7b82a0",
    margin: "0 0 24px",
  },
  fieldGroup: {
    display: "flex",
    flexDirection: "column" as const,
    gap: "6px",
    marginBottom: "16px",
  },
  label: {
    fontSize: "12px",
    fontWeight: "600",
    color: "#7b82a0",
    textTransform: "uppercase" as const,
    letterSpacing: "0.5px",
  },
  input: {
    width: "100%",
    padding: "11px 14px",
    background: "#07080d",
    border: "1px solid #1e2235",
    borderRadius: "10px",
    color: "#e8eaf2",
    fontSize: "14px",
    fontFamily: "'Inter', sans-serif",
    transition: "border-color .15s, box-shadow .15s",
    outline: "none",
  },
  inputFocus: {
    borderColor: "#6366f1",
    boxShadow: "0 0 0 3px rgba(99,102,241,.18)",
  },
  inputWrap: {
    position: "relative" as const,
  },
  inputPr: {
    paddingRight: "44px",
  },
  eyeBtn: {
    position: "absolute" as const,
    right: "12px",
    top: "50%",
    transform: "translateY(-50%)",
    background: "none",
    border: "none",
    cursor: "pointer",
    color: "#454d68",
    display: "flex",
    alignItems: "center",
    padding: "2px",
    transition: "color .15s",
  },
  errorBox: {
    padding: "10px 14px",
    background: "rgba(239,68,68,.08)",
    border: "1px solid rgba(239,68,68,.2)",
    borderRadius: "10px",
    color: "#fca5a5",
    fontSize: "13px",
    marginBottom: "16px",
  },
  submitBtn: {
    width: "100%",
    padding: "12px",
    background: "linear-gradient(135deg, #6366f1, #4f46e5)",
    border: "none",
    borderRadius: "10px",
    color: "#fff",
    fontSize: "14px",
    fontWeight: "700",
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "8px",
    fontFamily: "'Inter', sans-serif",
    boxShadow: "0 4px 20px rgba(99,102,241,.35)",
    transition: "opacity .15s, transform .15s",
    marginTop: "4px",
  },
  divider: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    margin: "20px 0",
  },
  dividerLine: {
    flex: 1,
    height: "1px",
    background: "#1e2235",
  },
  dividerText: {
    fontSize: "12px",
    color: "#454d68",
  },
  registerLink: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "6px",
    padding: "11px",
    background: "transparent",
    border: "1px solid #1e2235",
    borderRadius: "10px",
    color: "#7b82a0",
    fontSize: "13px",
    textDecoration: "none",
    transition: "border-color .15s, color .15s",
  },
  disclaimer: {
    textAlign: "center" as const,
    fontSize: "12px",
    color: "#454d68",
  },
};

function LoginInner() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail]     = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw]   = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");
  const [focusedField, setFocusedField] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      const data = await api.login(email, password);
      setAuth(data.token, data.user);
      toast("Welcome back!", "success");
      router.push("/dashboard");
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally { setLoading(false); }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div style={S.fieldGroup}>
        <label style={S.label}>Email Address</label>
        <input
          type="email" value={email} onChange={e => setEmail(e.target.value)}
          placeholder="you@example.com" required autoComplete="email"
          onFocus={() => setFocusedField("email")}
          onBlur={() => setFocusedField(null)}
          style={{ ...S.input, ...(focusedField === "email" ? S.inputFocus : {}) }}
        />
      </div>

      <div style={S.fieldGroup}>
        <label style={S.label}>Password</label>
        <div style={S.inputWrap}>
          <input
            type={showPw ? "text" : "password"} value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Enter your password" required autoComplete="current-password"
            onFocus={() => setFocusedField("pw")}
            onBlur={() => setFocusedField(null)}
            style={{ ...S.input, ...S.inputPr, ...(focusedField === "pw" ? S.inputFocus : {}) }}
          />
          <button type="button" onClick={() => setShowPw(v => !v)} style={S.eyeBtn}>
            {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
      </div>

      {error && <div style={S.errorBox}>{error}</div>}

      <button type="submit" disabled={loading} style={{ ...S.submitBtn, opacity: loading ? .7 : 1 }}>
        {loading ? <Loader2 size={16} style={{ animation: "spinKf .7s linear infinite" }} /> : null}
        {loading ? "Signing in…" : "Sign In"}
      </button>

      <div style={S.divider}>
        <div style={S.dividerLine} />
        <span style={S.dividerText}>or</span>
        <div style={S.dividerLine} />
      </div>

      <Link href="/register" style={S.registerLink}>
        Don&apos;t have an account?
        <span style={{ color: "#818cf8", fontWeight: 600, display: "flex", alignItems: "center", gap: "4px" }}>
          Register free <ArrowRight size={13} />
        </span>
      </Link>
    </form>
  );
}

export default function LoginPage() {
  return (
    <ToastProvider>
      <div style={S.page}>
        <div style={S.glow1} />
        <div style={S.glow2} />
        <div style={S.grid} />

        <div style={S.container} className="fade-up">
          {/* Brand */}
          <div style={S.brand}>
            <div style={S.logoWrap}>
              <TrendingUp size={26} color="#fff" />
            </div>
            <div style={{ textAlign: "center" }}>
              <h1 style={S.brandTitle}>TradeFlow</h1>
              <p style={S.brandSub}>Educational Trading Simulator</p>
            </div>
          </div>

          {/* Badge */}
          <div style={{ display: "flex", justifyContent: "center" }}>
            <div style={{
              display: "inline-flex", alignItems: "center", gap: "8px",
              padding: "6px 14px", borderRadius: "99px",
              background: "rgba(16,185,129,.08)", border: "1px solid rgba(16,185,129,.2)",
              fontSize: "12px", color: "#10b981",
            }}>
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#10b981", display: "inline-block" }} className="pulse-green" />
              Simulator Active · $100,000 Starting Balance
            </div>
          </div>

          {/* Card */}
          <div style={S.card}>
            <h2 style={S.cardTitle}>Welcome back</h2>
            <p style={S.cardSub}>Sign in to your simulator account</p>
            <LoginInner />
          </div>

          <p style={S.disclaimer}>Educational simulator only · No real money or market data</p>
        </div>
      </div>
    </ToastProvider>
  );
}
