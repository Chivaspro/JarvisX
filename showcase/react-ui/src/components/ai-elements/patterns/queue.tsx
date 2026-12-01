import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { Check, Circle, ListTodo, LoaderCircle } from "lucide-react";
import { Trace, TraceLine, TraceIcon, TraceTitle, TraceDescription, TraceCollapsible, TraceCollapsibleTrigger, TraceCollapsibleContent, cx, type TraceStatus } from "../primitives";

export type QueueEntry = { id?: string; title: string; description?: string; status?: "pending" | "running" | "done" };

export function Queue({ items = [], completed = [], title = "Work queue", className = "" }: { items?: Array<string | QueueEntry>; completed?: Array<string | QueueEntry>; title?: string; className?: string }) {
  const todo = items.map((item) => typeof item === "string" ? { title: item, status: "pending" as const } : item);
  const done = completed.map((item) => typeof item === "string" ? { title: item, status: "done" as const } : item);
  return <Trace className={cx("ai-queue", className)}>
    <strong>{title}</strong>
    <QueueSection defaultOpen>
      <QueueSectionTrigger><QueueSectionLabel icon={<ListTodo size={12}/>} count={todo.length}>To do</QueueSectionLabel></QueueSectionTrigger>
      <QueueSectionContent>{todo.length ? <QueueList>{todo.map((item, index) => <QueueItem key={item.id ?? `${item.title}-${index}`} status={item.status}><QueueItemIndicator status={item.status}/><QueueItemContent>{item.title}</QueueItemContent>{item.description ? <QueueItemDescription>{item.description}</QueueItemDescription> : null}</QueueItem>)}</QueueList> : <p className="ai-muted">Nothing waiting.</p>}</QueueSectionContent>
    </QueueSection>
    <QueueSection defaultOpen={false}>
      <QueueSectionTrigger><QueueSectionLabel icon={<Check size={12}/>} count={done.length}>Completed</QueueSectionLabel></QueueSectionTrigger>
      <QueueSectionContent>{done.length ? <QueueList>{done.map((item, index) => <QueueItem key={item.id ?? `${item.title}-${index}`} status="done"><QueueItemIndicator status="done"/><QueueItemContent>{item.title}</QueueItemContent>{item.description ? <QueueItemDescription>{item.description}</QueueItemDescription> : null}</QueueItem>)}</QueueList> : <p className="ai-muted">No completed items yet.</p>}</QueueSectionContent>
    </QueueSection>
  </Trace>;
}

export function QueueSection({ children, open, defaultOpen = false, onOpenChange, className = "" }: { children: ReactNode; open?: boolean; defaultOpen?: boolean; onOpenChange?: (open: boolean) => void; className?: string }) {
  return <TraceCollapsible open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange} className={cx("ai-queue-section", className)}>{children}</TraceCollapsible>;
}

export function QueueSectionTrigger({ children, className = "", ...props }: HTMLAttributes<HTMLElement>) { return <TraceCollapsibleTrigger className={cx("ai-queue-section-trigger", className)} {...props}>{children}</TraceCollapsibleTrigger>; }
export function QueueSectionContent({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) { return <TraceCollapsibleContent keepMounted className={cx("ai-queue-section-content", className)} {...props}><Trace>{children}</Trace></TraceCollapsibleContent>; }
export function QueueSectionLabel({ children, count, icon, status, className = "" }: { children: ReactNode; count?: number; icon?: ReactNode; status?: TraceStatus; className?: string }) { return <TraceLine status={status} className={className}><TraceIcon>{icon ?? <ListTodo size={12}/>}</TraceIcon><TraceTitle>{children}{count === undefined ? "" : ` · ${count}`}</TraceTitle></TraceLine>; }
export function QueueList({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) { return <Trace className={cx("ai-queue-list", className)} {...props}>{children}</Trace>; }
export function QueueItem({ children, status, className = "", ...props }: HTMLAttributes<HTMLDivElement> & { status?: QueueEntry["status"] }) { return <TraceLine status={status === "done" ? undefined : status} className={cx("ai-queue-item", className)} {...props}>{children}</TraceLine>; }
export function QueueItemIndicator({ status = "pending", children }: { status?: QueueEntry["status"]; children?: ReactNode }) { return <TraceIcon>{children ?? (status === "done" ? <Check size={12}/> : status === "running" ? <LoaderCircle size={12} className="animate-spin"/> : <Circle size={10}/>)}</TraceIcon>; }
export function QueueItemContent({ children, className = "", ...props }: HTMLAttributes<HTMLSpanElement>) { return <TraceTitle className={cx("ai-queue-item-content", className)} {...props}>{children}</TraceTitle>; }
export function QueueItemDescription({ children, className = "", ...props }: HTMLAttributes<HTMLSpanElement>) { return <TraceDescription className={cx("ai-queue-item-description", className)} {...props}>{children}</TraceDescription>; }
export function QueueItemActions({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) { return <div className={cx("ai-queue-item-actions", className)} {...props}>{children}</div>; }
export function QueueItemAction({ children, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) { return <button type="button" className={cx("px chord ai-queue-item-action", className)} {...props}>{children}</button>; }
