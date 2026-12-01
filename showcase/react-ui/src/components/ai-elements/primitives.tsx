import { useState, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode, type Ref } from "react";

export type TraceStatus = "running" | "pending" | "error" | "success";
export type ChatRole = "user" | "assistant" | "context" | "system";

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/** Native pixel-themed Trace primitive shared by agent activity components. */
export function Trace({ children, className = "", title, ...props }: HTMLAttributes<HTMLDivElement> & { title?: string }) {
  if (title) return <details className={cx("ai-trace ai-trace-legacy", className)}>
    <summary className="px chord ai-trace-summary">{title}</summary>
    <div className="ai-trace-body">{children}</div>
  </details>;
  return <div className={cx("ai-trace", className)} {...props}>{children}</div>;
}

export type TraceCollapsibleProps = {
  children: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  label?: string;
};

export function TraceCollapsible({ children, open, defaultOpen = false, onOpenChange, className = "", label }: TraceCollapsibleProps) {
  const [localOpen, setLocalOpen] = useState(defaultOpen);
  const isOpen = open ?? localOpen;
  return <details
    className={cx("ai-trace-collapsible", className)}
    open={isOpen}
    aria-label={label}
    onToggle={(event) => {
      const next = event.currentTarget.open;
      if (open === undefined) setLocalOpen(next);
      if (next !== isOpen) onOpenChange?.(next);
    }}
  >{children}</details>;
}

export function TraceCollapsibleTrigger({ children, className = "", ...props }: HTMLAttributes<HTMLElement>) {
  return <summary className={cx("px chord ai-trace-summary", className)} {...props}>{children}</summary>;
}

export function TraceCollapsibleContent({ children, className = "", keepMounted = false, ...props }: HTMLAttributes<HTMLDivElement> & { keepMounted?: boolean }) {
  return <div className={cx("ai-trace-body", className)} data-keep-mounted={keepMounted ? "true" : undefined} {...props}>{children}</div>;
}

export function TraceLine({ children, status, className = "", ...props }: HTMLAttributes<HTMLDivElement> & { status?: TraceStatus }) {
  return <div className={cx("ai-trace-line", status && `is-${status}`, className)} data-status={status ?? "idle"} {...props}>{children}</div>;
}

export function TraceIcon({ children, className = "", ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cx("ai-trace-icon", className)} aria-hidden="true" {...props}>{children}</span>;
}

export function TraceTitle({ children, className = "", ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cx("ai-trace-title", className)} {...props}>{children}</span>;
}

export function TraceDescription({ children, className = "", ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cx("ai-trace-description", className)} {...props}>{children}</span>;
}

export function Badge({ children, variant = "secondary", className = "", ...props }: HTMLAttributes<HTMLSpanElement> & { variant?: "default" | "secondary" | "outline" | "destructive" }) {
  return <span className={cx("ai-badge", `ai-badge-${variant}`, className)} {...props}>{children}</span>;
}

export function CodeBlock({
  code,
  language,
  title,
  children,
  className = "",
  size = "md",
  wrap = false,
  ...props
}: Omit<HTMLAttributes<HTMLDivElement>, "title"> & { code?: string; language?: string; title?: ReactNode; size?: "sm" | "md"; wrap?: boolean; children?: ReactNode }) {
  const text = code ?? (typeof children === "string" ? children : "");
  return <section className={cx("px ai-code-block", `ai-code-block-${size}`, wrap && "is-wrapped", className)} {...props}>
    {(title || language) ? <header className="ai-code-block-head"><strong>{title || language}</strong>{language ? <Badge>{language}</Badge> : null}</header> : null}
    <pre><code>{text || children}</code></pre>
  </section>;
}

export function CodeBlockContent({ children, className = "", wrap = false, ...props }: HTMLAttributes<HTMLPreElement> & { wrap?: boolean }) {
  return <pre className={cx("ai-code-block-content", wrap && "is-wrapped", className)} {...props}><code>{children}</code></pre>;
}

export function Marker({ children, label, variant = "separator", className = "", ...props }: HTMLAttributes<HTMLDivElement> & { label?: string; variant?: "separator" | "default" }) {
  return <div className={cx("ai-marker", `ai-marker-${variant}`, className)} role="separator" {...props}>{label ? <span>{label}</span> : children}</div>;
}

export function MarkerContent({ children, className = "", ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cx("ai-marker-content", className)} {...props}>{children}</span>;
}

export function Item({ children, title, description, className = "", ...props }: HTMLAttributes<HTMLDivElement> & { title?: string; description?: string }) {
  return <div className={cx("px ai-item", className)} {...props}>
    {title ? <ItemTitle>{title}</ItemTitle> : null}
    {description ? <ItemDescription>{description}</ItemDescription> : null}
    {children}
  </div>;
}

export function ItemMedia({ children, className = "", variant = "icon", ...props }: HTMLAttributes<HTMLSpanElement> & { variant?: "icon" | "image" | "default" }) {
  return <span className={cx("ai-item-media", `ai-item-media-${variant}`, className)} {...props}>{children}</span>;
}

export function ItemContent({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("ai-item-content", className)} {...props}>{children}</div>;
}

export function ItemTitle({ children, className = "", ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cx("ai-item-title", className)} {...props}>{children}</span>;
}

export function ItemDescription({ children, className = "", ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cx("ai-item-description", className)} {...props}>{children}</p>;
}

export function ItemActions({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("ai-item-actions", className)} {...props}>{children}</div>;
}

export function MessageScroller({ children, className = "", forwardedRef, ...props }: HTMLAttributes<HTMLDivElement> & { forwardedRef?: Ref<HTMLDivElement> }) {
  return <div ref={forwardedRef} className={cx("ai-message-scroller", className)} role="log" aria-live="polite" {...props}>{children}</div>;
}

export type MessageProps = Omit<HTMLAttributes<HTMLElement>, "role"> & {
  role?: ChatRole;
  align?: "start" | "end";
  avatar?: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
};

export function Message({ role = "assistant", align, avatar, header, footer, children, className = "", ...props }: MessageProps) {
  const side = align ?? (role === "user" ? "end" : "start");
  return <article className={cx("ai-message", `ai-message-${role}`, `ai-message-align-${side}`, className)} data-role={role} {...props}>
    {(avatar || header) ? <div className="ai-message-head">{avatar ? <span className="ai-message-avatar">{avatar}</span> : null}{header ? <div className="ai-message-header">{header}</div> : null}</div> : null}
    {children}
    {footer ? <MessageFooter>{footer}</MessageFooter> : null}
  </article>;
}

export function MessageContent({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("ai-message-content", className)} {...props}>{children}</div>;
}

export function MessageFooter({ children, className = "", ...props }: HTMLAttributes<HTMLElement>) {
  return <footer className={cx("ai-message-footer", className)} {...props}>{children}</footer>;
}

export function Bubble({ children, role, align, variant, className = "", ...props }: HTMLAttributes<HTMLDivElement> & { role?: ChatRole; align?: "start" | "end"; variant?: "default" | "muted" }) {
  const side = align ?? (role === "user" ? "end" : "start");
  return <div className={cx(role === "user" || side === "end" ? "px" : "", "ai-bubble", role && `ai-bubble-${role}`, `ai-bubble-align-${side}`, variant && `ai-bubble-${variant}`, className)} {...props}>{children}</div>;
}

export function BubbleContent({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("ai-bubble-content", className)} {...props}>{children}</div>;
}

export function InputGroup({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("ai-input-group", className)} {...props}>{children}</div>;
}

export function Chat({ children, className = "", ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={cx("ai-chat", className)} {...props}>{children}</section>;
}

export type NativePixelButtonProps = ButtonHTMLAttributes<HTMLButtonElement>;
