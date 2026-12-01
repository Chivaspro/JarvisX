import type { HTMLAttributes, ReactNode } from "react";
import { Check, Circle, FileText, LoaderCircle } from "lucide-react";
import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceIcon, TraceLine, TraceTitle, TraceDescription, cx, type TraceStatus } from "../primitives";

export function Task({ title, done = false, status, detail, children, defaultOpen = false, className = "" }: {
  title: string; done?: boolean; status?: TraceStatus; detail?: string; children?: ReactNode; defaultOpen?: boolean; className?: string;
}) {
  const current = status ?? (done ? "success" : "pending");
  const line = <TraceLine status={current === "success" ? undefined : current}><TraceIcon>{current === "success" ? <Check size={12}/> : current === "running" ? <LoaderCircle size={12} className="animate-spin"/> : <Circle size={10}/>}</TraceIcon><TraceTitle>{title}</TraceTitle>{detail ? <TraceDescription>{detail}</TraceDescription> : null}</TraceLine>;
  if (!children) return line;
  return <Trace className={cx("ai-task", className)}><TraceCollapsible defaultOpen={defaultOpen || current === "running"}><TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger><TaskContent>{children}</TaskContent></TraceCollapsible></Trace>;
}

export function TaskTrigger({ children, status, className = "" }: { children: ReactNode; status?: TraceStatus; className?: string }) {
  return <TraceCollapsibleTrigger className={className}><TraceLine status={status}><TraceTitle>{children}</TraceTitle></TraceLine></TraceCollapsibleTrigger>;
}

export function TaskContent({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <TraceCollapsibleContent keepMounted className={cx("ai-task-content", className)} {...props}><Trace>{children}</Trace></TraceCollapsibleContent>;
}

export function TaskItem({ children, status, className = "", ...props }: HTMLAttributes<HTMLDivElement> & { status?: TraceStatus }) {
  return <TraceLine status={status} className={cx("ai-task-item", className)} {...props}><TraceIcon>{status === "success" ? <Check size={12}/> : status === "running" ? <LoaderCircle size={12} className="animate-spin"/> : <Circle size={10}/>}</TraceIcon><TraceTitle>{children}</TraceTitle></TraceLine>;
}

export function TaskItemFile({ href, children, className = "", ...props }: HTMLAttributes<HTMLAnchorElement> & { href?: string }) {
  return <a href={href} className={cx("ai-task-item-file", className)} {...props}><TraceLine><TraceIcon><FileText size={11}/></TraceIcon><TraceTitle>{children}</TraceTitle></TraceLine></a>;
}
