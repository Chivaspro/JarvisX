import { Check, CircleAlert, LoaderCircle, Terminal as TerminalIcon } from "lucide-react";
import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceIcon, TraceLine, TraceTitle, TraceDescription, CodeBlock, CodeBlockContent, type TraceStatus, cx } from "../primitives";

export function Terminal({ command, output = "", status = "success", exitCode, duration, cwd, stderr, className = "" }: {
  command: string; output?: string; status?: TraceStatus; exitCode?: number; duration?: string; cwd?: string; stderr?: string; className?: string;
}) {
  const icon = status === "running" ? <LoaderCircle size={12} className="animate-spin"/> : status === "error" ? <CircleAlert size={12}/> : <Check size={12}/>;
  const line = <TraceLine status={status === "success" ? undefined : status}><TraceIcon>{icon}</TraceIcon><TraceTitle>{command}</TraceTitle><TraceDescription>{status === "running" ? "running" : exitCode != null ? `exit ${exitCode}` : duration ?? "completed"}</TraceDescription></TraceLine>;
  if (!output && !stderr && !cwd) return <Trace className={cx("ai-terminal", className)}>{line}</Trace>;
  return <Trace className={cx("ai-terminal", className)}><TraceCollapsible defaultOpen={status === "running"}>
    <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
    <TraceCollapsibleContent keepMounted>
      {cwd ? <small className="ai-terminal-cwd">{cwd}</small> : null}
      <CodeBlock title={<><TerminalIcon size={11}/> Terminal output</>} language="shell" size="sm"><CodeBlockContent wrap>{output || (status === "running" ? "Waiting for output…" : "No output.")}</CodeBlockContent></CodeBlock>
      {stderr ? <CodeBlock title="stderr" language="text" size="sm"><CodeBlockContent wrap>{stderr}</CodeBlockContent></CodeBlock> : null}
    </TraceCollapsibleContent>
  </TraceCollapsible></Trace>;
}
