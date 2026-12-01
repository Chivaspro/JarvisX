import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { Info } from "lucide-react";
import { cx } from "../primitives";

/** Context meter or composition root. Keep the real token budget supplied by the model/provider. */
export function Context({ label = "Context", value, used, limit, unit = "tokens", modelId, children, className = "", ...props }: HTMLAttributes<HTMLDivElement> & {
  label?: string; value?: string; used?: number; limit?: number; unit?: string; modelId?: string;
}) {
  const hasUsage = Number.isFinite(used) && Number.isFinite(limit) && (limit ?? 0) > 0;
  const percentage = hasUsage ? Math.min(100, Math.max(0, ((used ?? 0) / (limit ?? 1)) * 100)) : 0;
  return <section className={cx("px ai-context-meter", className)} data-model-id={modelId} {...props}>
    {children ?? <>
      <div className="ai-context-meter-head"><strong>{label}</strong>{hasUsage ? <span>{Math.round(percentage)}% context</span> : <span>{value ?? "Available"}</span>}</div>
      {hasUsage ? <><progress max={100} value={percentage} aria-label={`${label} usage`}/><small>{(used ?? 0).toLocaleString()} / {(limit ?? 0).toLocaleString()} {unit}</small></> : null}
    </>}
  </section>;
}

export function ContextTrigger({ children, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={cx("px chord ai-context-trigger", className)} {...props}>{children}</button>;
}

export function ContextContent({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("px ai-context-content", className)} {...props}>{children}</div>;
}

export function ContextContentHeader({ used, limit, unit = "tokens", className = "", children }: { used?: number; limit?: number; unit?: string; className?: string; children?: ReactNode }) {
  const percent = Number.isFinite(used) && Number.isFinite(limit) && (limit ?? 0) > 0 ? Math.min(100, Math.max(0, ((used ?? 0) / (limit ?? 1)) * 100)) : 0;
  return <div className={cx("ai-context-content-header", className)}>
    {children ?? <div className="ai-context-meter-head"><strong>Context</strong><span>{(used ?? 0).toLocaleString()} / {(limit ?? 0).toLocaleString()} {unit}</span></div>}
    {Number.isFinite(limit) && (limit ?? 0) > 0 ? <progress max={100} value={percent} aria-label="Context used"/> : null}
  </div>;
}

export function ContextContentBody({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("ai-context-content-body", className)} {...props}>{children}</div>;
}

export function ContextContentFooter({ children, className = "", ...props }: HTMLAttributes<HTMLElement>) {
  return <footer className={cx("ai-context-content-footer", className)} {...props}>{children}</footer>;
}

export function ContextInfo({ children }: { children?: ReactNode }) {
  return <span className="ai-context-info"><Info size={11}/>{children}</span>;
}
