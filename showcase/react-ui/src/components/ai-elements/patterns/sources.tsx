import type { HTMLAttributes } from "react";
import { ExternalLink, Link2 } from "lucide-react";
import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceIcon, TraceLine, TraceTitle, cx } from "../primitives";

export type SourceItem = { title?: string; url: string; description?: string };

function safeSourceUrl(value: string): URL | null {
  try { const url = new URL(value); return url.protocol === "https:" || url.protocol === "http:" ? url : null; }
  catch { return null; }
}

export function Sources({ items = [], title = "Sources", defaultOpen = false, className = "" }: { items?: SourceItem[]; title?: string; defaultOpen?: boolean; className?: string }) {
  const unique = items.filter((item, index, all) => all.findIndex((other) => other.url === item.url) === index);
  return <Trace className={cx("ai-sources", className)}><TraceCollapsible defaultOpen={defaultOpen}>
    <TraceCollapsibleTrigger><TraceLine><TraceIcon><Link2 size={12}/></TraceIcon><TraceTitle>{title} · {unique.length}</TraceTitle></TraceLine></TraceCollapsibleTrigger>
    <TraceCollapsibleContent keepMounted><Trace>{unique.map((item) => <SourceLink key={item.url} item={item}/>)}</Trace></TraceCollapsibleContent>
  </TraceCollapsible></Trace>;
}

export function SourceLink({ item, className = "", ...props }: { item: SourceItem; className?: string } & HTMLAttributes<HTMLAnchorElement>) {
  const parsed = safeSourceUrl(item.url);
  const label = item.title ?? parsed?.hostname ?? "Source unavailable";
  if (!parsed) return <TraceLine className={className}><TraceIcon><Link2 size={11}/></TraceIcon><TraceTitle>{label}</TraceTitle>{item.description ? <small>{item.description}</small> : null}</TraceLine>;
  return <a className={cx("ai-source-link", className)} href={parsed.href} target="_blank" rel="noreferrer" {...props}>
    <TraceLine><TraceIcon><ExternalLink size={11}/></TraceIcon><span><TraceTitle>{label}<span className="sr-only"> (opens in a new tab)</span></TraceTitle>{item.description ? <small>{item.description}</small> : null}</span><TraceIcon><ExternalLink size={10}/></TraceIcon></TraceLine>
  </a>;
}
