import React, { useContext } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { AppContext } from "../../context/AppContextDef";

const TOAST_STYLES = {
  success: {
    bg: "#ECFDF5",
    border: "#A7F3D0",
    color: "#065F46",
    Icon: CheckCircle2,
  },
  error: {
    bg: "#FDF2F2",
    border: "#F5C2C7",
    color: "#991B1B",
    Icon: AlertCircle,
  },
  info: {
    bg: "#EFF6FF",
    border: "#BFDBFE",
    color: "#1E40AF",
    Icon: Info,
  },
};

export default function ToastContainer() {
  const { toasts, dismissToast } = useContext(AppContext);

  if (!toasts?.length) return null;

  return (
    <div
      aria-live="polite"
      style={{
        position: "fixed",
        bottom: 20,
        right: 20,
        zIndex: 1200,
        display: "flex",
        flexDirection: "column",
        gap: 8,
        maxWidth: 380,
        width: "calc(100vw - 32px)",
      }}
    >
      {toasts.map((toast) => {
        const cfg = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
        const Icon = cfg.Icon;
        return (
          <div
            key={toast.id}
            role="status"
            style={{
              background: cfg.bg,
              border: `1px solid ${cfg.border}`,
              color: cfg.color,
              borderRadius: 10,
              padding: "11px 14px",
              boxShadow: "var(--shadow-md)",
              display: "flex",
              alignItems: "flex-start",
              gap: 10,
              fontSize: 13,
              fontWeight: 500,
              animation: "fadeUp 0.18s ease-out",
            }}
          >
            <Icon size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span style={{ flex: 1, lineHeight: 1.4 }}>{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              style={{
                border: "none",
                background: "transparent",
                color: "inherit",
                cursor: "pointer",
                padding: 2,
                opacity: 0.7,
              }}
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
