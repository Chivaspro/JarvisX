import { Check, CircleAlert, LoaderCircle, Wrench } from "lucide-react";
import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceIcon, TraceLine, TraceTitle, TraceDescription, CodeBlock, CodeBlockContent, Item, ItemMedia, ItemContent, ItemTitle, ItemDescription, ItemActions, type TraceStatus, cx } from "../primitives";

export type ToolStatus = "running" | "done" | "error" | "approval-required" | "denied";
export function Tool({ name, status = "running", input, output, error, duration, defaultOpen, onApprove, onDeny, className = "" }: {
  name: string; status?: ToolStatus; input?: unknown; output?: string; error?: string; duration?: string; defaultOpen?: boolean;
  onApprove?: () => void; onDeny?: () => void; className?: string;
}) {
  const title = name.replace(/[_-]+/g, " ");
  if (status === "approval-required") return <Item className={cx("ai-tool-approval", className)}>
    <ItemMedia variant="icon"><Wrench size={12}/></ItemMedia><ItemContent><ItemTitle>Allow {title}?</ItemTitle><ItemDescription>This tool is requesting permission to run.</ItemDescription>
      <ItemActions><button type="button" className="px chord" onClick={onDeny} disabled={!onDeny}>Deny</button><button type="button" className="px chord" onClick={onApprove} disabled={!onApprove}>Approve</button></ItemActions>
    </ItemContent>
  </Item>;
  const denied = status === "denied";
  const current: TraceStatus = status === "done" || status === "denied" ? "success" : status === "error" ? "error" : "running";
  const icon = status === "running" ? <LoaderCircle size={12} className="animate-spin"/> : status === "error" ? <CircleAlert size={12}/> : denied ? <CircleAlert size={12}/> : <Check size={12}/>;
  const line = <TraceLine status={current === "success" ? undefined : current}><TraceIcon>{icon}</TraceIcon><TraceTitle>{denied ? `Denied ${title}` : status === "running" ? `Running ${title}` : status === "error" ? `Failed ${title}` : `Ran ${title}`}</TraceTitle>{duration ? <TraceDescription>{duration}</TraceDescription> : null}</TraceLine>;
  const hasDetails = input !== undefined || Boolean(output) || Boolean(error);
  if (!hasDetails) return line;
  return <Trace className={cx("ai-tool-pattern", className)}><TraceCollapsible defaultOpen={defaultOpen ?? status === "running"}>
    <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
    <TraceCollapsibleContent keepMounted>
      {input !== undefined ? <CodeBlock title="Input" language="json" size="sm"><CodeBlockContent wrap>{typeof input === "string" ? input : JSON.stringify(input, null, 2) ?? ""}</CodeBlockContent></CodeBlock> : null}
      {output ? <CodeBlock title="Output" language="text" size="sm"><CodeBlockContent wrap>{output}</CodeBlockContent></CodeBlock> : null}
      {error ? <CodeBlock title="Error" language="text" size="sm"><CodeBlockContent wrap>{error}</CodeBlockContent></CodeBlock> : null}
    </TraceCollapsibleContent>
  </TraceCollapsible></Trace>;
}
