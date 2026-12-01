import type { AnchorHTMLAttributes, ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { ExternalLink, ChevronLeft, ChevronRight } from "lucide-react";
import { cx } from "../primitives";

function safeHttpUrl(value: string): string | undefined {
  try {
    const parsed = new URL(value, typeof window !== "undefined" ? window.location.href : "https://localhost");
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : undefined;
  } catch { return undefined; }
}

export function InlineCitation({ href, title, excerpt, children, className = "" }: { href: string; title?: string; excerpt?: string; children: ReactNode; className?: string }) {
  const safeHref = safeHttpUrl(href);
  const safeTitle = title ?? href;
  let hostname = href;
  if (safeHref) hostname = new URL(safeHref).hostname;
  return <span className={cx("ai-inline-citation-wrap", className)}>
    {safeHref ? <a className="ai-inline-citation" href={safeHref} target="_blank" rel="noreferrer" aria-label={`${String(children)} — ${safeTitle}`}>{children}</a> : <span className="ai-inline-citation">{children}</span>}
    {(title || excerpt) ? <span className="ai-inline-citation-popover" role="tooltip"><strong>{safeTitle}</strong>{excerpt ? <small>{excerpt}</small> : null}<span>{hostname}</span></span> : null}
  </span>;
}

export function InlineCitationText({ children, className = "", ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cx("ai-inline-citation-text", className)} {...props}>{children}</span>;
}

export function InlineCitationQuote({ children, className = "", ...props }: HTMLAttributes<HTMLElement>) {
  return <blockquote className={cx("ai-inline-citation-quote", className)} {...props}>{children}</blockquote>;
}

export function InlineCitationCard({ children, className = "", ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cx("ai-inline-citation-card", className)} {...props}>{children}</span>;
}

export function InlineCitationCardTrigger({ children, className = "", ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a className={cx("px chord ai-inline-citation-card-trigger", className)} {...props}>{children}</a>;
}

export function InlineCitationCardBody({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("px ai-inline-citation-card-body", className)} role="tooltip" {...props}>{children}</div>;
}

export function InlineCitationSource({ href, title, className = "" }: { href: string; title?: string; className?: string }) {
  const safeHref = safeHttpUrl(href);
  const label = title ?? (safeHref ? new URL(safeHref).hostname : "Source unavailable");
  return safeHref ? <a className={cx("ai-inline-citation-source", className)} href={safeHref} target="_blank" rel="noreferrer">{label}<ExternalLink size={10}/><span className="sr-only"> (opens in a new tab)</span></a> : <span className={className}>{label}</span>;
}

export function InlineCitationCarousel({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("ai-inline-citation-carousel", className)} {...props}>{children}</div>;
}

export function InlineCitationCarouselItem({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx("ai-inline-citation-carousel-item", className)} {...props}>{children}</div>;
}

export function InlineCitationCarouselPrevious({ onClick, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={cx("px chord ai-inline-citation-carousel-control", className)} onClick={onClick} aria-label="Previous citation" {...props}><ChevronLeft size={12}/></button>;
}

export function InlineCitationCarouselNext({ onClick, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={cx("px chord ai-inline-citation-carousel-control", className)} onClick={onClick} aria-label="Next citation" {...props}><ChevronRight size={12}/></button>;
}
