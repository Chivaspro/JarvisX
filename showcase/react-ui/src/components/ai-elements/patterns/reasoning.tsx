import type { HTMLAttributes, ReactNode } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceIcon, TraceLine, TraceTitle, TraceDescription, cx } from "../primitives";

/** Render only user-facing summaries and status. Never pass hidden model chain-of-thought here. */
export function Reasoning({ active = false, isStreaming, summary, duration, defaultOpen = false, open, onOpenChange, className = "" }: {
  active?: boolean; isStreaming?: boolean; summary?: string; duration?: string; defaultOpen?: boolean; open?: boolean; onOpenChange?: (open: boolean) => void; className?: string;
}) {
  const running = isStreaming ?? active;
  const title = running ? "Thinking" : duration ? `Thought for ${duration}` : "Reasoning complete";
  const line = <TraceLine status={running ? "running" : undefined}><TraceIcon>{running ? <LoaderCircle size={12} className="animate-spin"/> : <Check size={12}/>}</TraceIcon><TraceTitle>{title}</TraceTitle>{!running && duration ? <TraceDescription>{duration}</TraceDescription> : null}</TraceLine>;
  if (!summary) return <Trace className={cx("ai-reasoning", className)}>{line}</Trace>;
  const collapsibleProps = open === undefined
    ? { defaultOpen: running || defaultOpen, onOpenChange }
    : { open, onOpenChange };
  return <Trace className={cx("ai-reasoning", className)}><TraceCollapsible {...collapsibleProps}><TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger><ReasoningContent>{summary}</ReasoningContent></TraceCollapsible></Trace>;
}

export function ReasoningTrigger({ children, active = false, className = "" }: { children: ReactNode; active?: boolean; className?: string }) {
  return <TraceCollapsibleTrigger className={className}><TraceLine status={active ? "running" : undefined}><TraceIcon>{active ? <LoaderCircle size={12} className="animate-spin"/> : <Check size={12}/>}</TraceIcon><TraceTitle>{children}</TraceTitle></TraceLine></TraceCollapsibleTrigger>;
}

export function ReasoningContent({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <TraceCollapsibleContent keepMounted className={cx("ai-reasoning-summary", className)} {...props}><div className="ai-reasoning-summary-text">{children}</div></TraceCollapsibleContent>;
}
