"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle, XCircle, Info, X } from "lucide-react";

type ToastType = "success" | "error" | "info";
interface Toast { id: string; message: string; type: ToastType; }
interface ToastCtx { toast: (msg: string, type?: ToastType) => void; }

const ToastContext = createContext<ToastCtx>({ toast: () => {} });

const ICON = {
  success: <CheckCircle size={15} color="#34d399" />,
  error:   <XCircle    size={15} color="#f87171" />,
  info:    <Info       size={15} color="#818cf8" />,
};
const LEFT_BORDER = { success: "#10b981", error: "#ef4444", info: "#6366f1" };

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((message: string, type: ToastType = "info") => {
    const id = Math.random().toString(36).slice(2);
    setToasts(p => [...p, { id, message, type }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 4500);
  }, []);

  const remove = (id: string) => setToasts(p => p.filter(t => t.id !== id));

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div style={{ position: "fixed", bottom: "24px", right: "24px", zIndex: 9999, display: "flex", flexDirection: "column", gap: "8px", pointerEvents: "none" }}>
        {toasts.map(t => (
          <div key={t.id} className="slide-in" style={{
            pointerEvents: "all",
            display: "flex", alignItems: "center", gap: "10px",
            padding: "12px 16px", minWidth: "280px", maxWidth: "380px",
            background: "#0d0f17", border: "1px solid #1e2235",
            borderLeft: `3px solid ${LEFT_BORDER[t.type]}`,
            borderRadius: "12px",
            boxShadow: "0 8px 32px rgba(0,0,0,.5)",
            fontFamily: "'Inter',sans-serif",
          }}>
            {ICON[t.type]}
            <span style={{ flex: 1, fontSize: "13px", color: "#c8ccde" }}>{t.message}</span>
            <button onClick={() => remove(t.id)} style={{ background: "none", border: "none", cursor: "pointer", color: "#454d68", display: "flex", alignItems: "center", padding: "2px", flexShrink: 0 }}>
              <X size={13} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() { return useContext(ToastContext); }
