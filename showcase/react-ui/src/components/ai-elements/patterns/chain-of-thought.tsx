import type { HTMLAttributes, ImgHTMLAttributes, ReactNode } from "react";
import { Badge, Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceDescription, TraceIcon, TraceLine, TraceTitle, cx, type TraceStatus } from "../primitives";

export type ChainOfThoughtStepStatus = TraceStatus | "active" | "pending" | "complete" | "done";

export function ChainOfThought({ children, title, open, defaultOpen = false, onOpenChange, className = "" }: {
  children?: ReactNode; title?: string; open?: boolean; defaultOpen?: boolean; onOpenChange?: (open: boolean) => void; className?: string;
}) {
  return <Trace className={cx("ai-chain", className)}>
    <TraceCollapsible open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      {title ? <ChainOfThoughtHeader>{title}</ChainOfThoughtHeader> : null}
      <ChainOfThoughtContent>{children}</ChainOfThoughtContent>
    </TraceCollapsible>
  </Trace>;
}

export function ChainOfThoughtHeader({ children, icon, status, className = "" }: { children: ReactNode; icon?: ReactNode; status?: TraceStatus; className?: string }) {
  return <TraceCollapsibleTrigger className={className}>
    <TraceLine status={status}><TraceIcon>{icon ?? <span className="ai-trace-dot"/>}</TraceIcon><TraceTitle>{children}</TraceTitle></TraceLine>
  </TraceCollapsibleTrigger>;
}

export function ChainOfThoughtContent({ children, className = "" }: HTMLAttributes<HTMLDivElement>) {
  return <TraceCollapsibleContent keepMounted className={className}><Trace>{children}</Trace></TraceCollapsibleContent>;
}

export function ChainOfThoughtStep({ title, description, status, icon, className = "" }: {
  title: string; description?: string; status?: ChainOfThoughtStepStatus; icon?: ReactNode; className?: string;
}) {
  const mappedStatus: TraceStatus | undefined = status === "active" ? "running" : status === "complete" || status === "done" ? undefined : status;
  return <TraceLine status={mappedStatus} className={cx("ai-chain-step", className)}>
    <TraceIcon>{icon ?? <span className="ai-trace-dot"/>}</TraceIcon>
    <TraceTitle>{title}</TraceTitle>
    {description ? <TraceDescription>{description}</TraceDescription> : null}
  </TraceLine>;
}

export function ChainOfThoughtSearchResults({ children, className = "" }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("ai-chain-search-results", className)}>{children}</div>;
}

export function ChainOfThoughtSearchResult({ hostname, href, children }: { hostname?: string; href?: string; children?: ReactNode }) {
  let resolvedHostname = hostname ?? "Source";
  let safeHref: string | undefined;
  if (href) {
    try { const parsed = new URL(href); if (parsed.protocol === "https:" || parsed.protocol === "http:") { safeHref = parsed.href; resolvedHostname = hostname ?? parsed.hostname; } }
    catch { /* An invalid citation remains a plain label. */ }
  }
  const label = children ?? resolvedHostname;
  return safeHref ? <a href={safeHref} target="_blank" rel="noreferrer"><Badge variant="secondary">{label}</Badge></a> : <Badge variant="secondary">{label}</Badge>;
}

export function ChainOfThoughtImage({ src, alt = "", className = "", ...props }: ImgHTMLAttributes<HTMLImageElement>) {
  return <img src={src} alt={alt} className={cx("ai-chain-image", className)} loading="lazy" {...props}/>;
}
