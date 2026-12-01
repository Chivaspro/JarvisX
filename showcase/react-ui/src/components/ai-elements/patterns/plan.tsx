import type { HTMLAttributes, ReactNode } from "react";
import { Check, Circle, LoaderCircle, Route } from "lucide-react";
import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceLine, TraceIcon, TraceTitle, TraceDescription, cx, type TraceStatus } from "../primitives";

export type PlanStep = { title: string; detail?: string; status?: TraceStatus | "done" };

export function Plan({ title = "Plan", steps = [], summary, isStreaming = false, defaultOpen = true, className = "" }: { title?: string; steps?: Array<string | PlanStep>; summary?: string; isStreaming?: boolean; defaultOpen?: boolean; className?: string }) {
  const normalized = steps.map((step) => typeof step === "string" ? { title: step, status: "pending" as const } : step);
  const completed = normalized.filter((step) => step.status === "done" || step.status === "success").length;
  return <Trace className={cx("ai-plan", className)}>
    <TraceCollapsible defaultOpen={defaultOpen || isStreaming}>
      <TraceCollapsibleTrigger><TraceLine status={isStreaming ? "running" : undefined}><TraceIcon><Route size={12}/></TraceIcon><TraceTitle>{title}</TraceTitle><TraceDescription>{completed} of {normalized.length} done</TraceDescription></TraceLine></TraceCollapsibleTrigger>
      <TraceCollapsibleContent keepMounted>
        {summary ? <p className="ai-plan-summary">{summary}</p> : null}
        <Trace>{normalized.map((step, index) => <PlanStepLine key={`${index}-${step.title}`} {...step}/>)}</Trace>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  </Trace>;
}

function PlanStepLine({ title, detail, status }: PlanStep) {
  const done = status === "done" || status === "success";
  const traceStatus: TraceStatus | undefined = status === "done" || status === "success" ? undefined : status;
  return <TraceLine status={traceStatus}><TraceIcon>{done ? <Check size={12}/> : status === "running" ? <LoaderCircle size={12} className="animate-spin"/> : <Circle size={10}/>}</TraceIcon><TraceTitle>{title}</TraceTitle>{detail ? <TraceDescription>{detail}</TraceDescription> : null}</TraceLine>;
}

export function PlanHeader({ children, isStreaming = false, className = "" }: { children: ReactNode; isStreaming?: boolean; className?: string }) {
  return <TraceCollapsibleTrigger className={className}><TraceLine status={isStreaming ? "running" : undefined}><TraceIcon><Route size={12}/></TraceIcon><TraceTitle>{children}</TraceTitle></TraceLine></TraceCollapsibleTrigger>;
}

export function PlanTitle({ children, className = "", ...props }: HTMLAttributes<HTMLSpanElement>) { return <TraceTitle className={cx("ai-plan-title", className)} {...props}>{children}</TraceTitle>; }
export function PlanDescription({ children, className = "", ...props }: HTMLAttributes<HTMLSpanElement>) { return <TraceDescription className={cx("ai-plan-description", className)} {...props}>{children}</TraceDescription>; }
export function PlanContent({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) { return <TraceCollapsibleContent keepMounted className={cx("ai-plan-content", className)} {...props}><Trace>{children}</Trace></TraceCollapsibleContent>; }
export function PlanStepItem({ children, status, className = "", ...props }: HTMLAttributes<HTMLDivElement> & { status?: TraceStatus }) { return <TraceLine status={status} className={cx("ai-plan-step", className)} {...props}>{children}</TraceLine>; }
