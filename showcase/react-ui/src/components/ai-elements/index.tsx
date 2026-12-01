import type { ButtonHTMLAttributes, FormHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { ExternalLink, Folder, X } from "lucide-react";
import { cx } from "./primitives";

export type AIElementPattern =
  | "Chain of Thought" | "Chat" | "Checkpoint" | "Confirmation" | "Context" | "Inline Citation"
  | "Message" | "Plan" | "Queue" | "Reasoning" | "Sources" | "Task" | "Terminal" | "Tool"
  | "File Tree" | "Model Selector" | "Prompt Input" | "Stack Trace" | "Subagent" | "Suggestion" | "Test Results";

/** Official AI Elements base patterns requested for JarvisX, plus existing Jarvis helpers. */
export const AI_ELEMENT_PATTERNS: ReadonlyArray<{ name: AIElementPattern; description: string }> = [
  { name: "Chain of Thought", description: "An expandable, user-facing summary of agent activity steps; private model reasoning is never rendered." },
  { name: "Chat", description: "A persistent chat thread built from message rows, message bubbles and a scroll container." },
  { name: "Checkpoint", description: "A restore point in the conversation, with an explicit restore action." },
  { name: "Confirmation", description: "An approval or denial request shown before a gated tool action proceeds." },
  { name: "Context", description: "A context-window usage meter or compact session status." },
  { name: "Inline Citation", description: "A source reference inside a sentence with an accessible source preview." },
  { name: "Message", description: "One user or assistant turn with header, content, avatar and footer slots." },
  { name: "Plan", description: "The planned steps of an agent task with pending, running and completed states." },
  { name: "Queue", description: "The agent todo list divided into items still waiting and items completed." },
  { name: "Reasoning", description: "A compact user-facing activity status; private chain-of-thought is excluded." },
  { name: "Sources", description: "A collapsible list of links used to support an answer." },
  { name: "Task", description: "A step that appears as the agent performs it, with optional expandable detail." },
  { name: "Terminal", description: "A command and its stdout/stderr, exit status and duration." },
  { name: "Tool", description: "A tool invocation with status, optional input and output, approval and error detail." },
  { name: "File Tree", description: "A compact list of files produced or referenced by a task." },
  { name: "Model Selector", description: "A compact indication of the configured provider and model." },
  { name: "Prompt Input", description: "The native-styled composer with attachment and send/stop controls." },
  { name: "Stack Trace", description: "A collapsible diagnostic error trace." },
  { name: "Subagent", description: "A specialist agent and its task status." },
  { name: "Suggestion", description: "A prompt suggestion that can be sent with one click." },
  { name: "Test Results", description: "A concise summary of passed, failed and skipped tests." },
];

/** Names of the documented composition parts exported from this local AI Elements source folder. */
export const AI_ELEMENT_COMPONENT_EXPORTS = [
  "ChainOfThought", "ChainOfThoughtHeader", "ChainOfThoughtContent", "ChainOfThoughtStep", "ChainOfThoughtSearchResults", "ChainOfThoughtSearchResult", "ChainOfThoughtImage",
  "Chat", "ChatThread", "ChatComposerFrame",
  "Checkpoint", "Confirmation",
  "Context", "ContextTrigger", "ContextContent", "ContextContentHeader", "ContextContentBody", "ContextContentFooter", "ContextInfo",
  "InlineCitation", "InlineCitationText", "InlineCitationQuote", "InlineCitationCard", "InlineCitationCardTrigger", "InlineCitationCardBody", "InlineCitationSource", "InlineCitationCarousel", "InlineCitationCarouselItem", "InlineCitationCarouselPrevious", "InlineCitationCarouselNext",
  "Message", "MessageContent", "MessageFooter", "Bubble", "BubbleContent", "MessageScroller",
  "Plan", "PlanHeader", "PlanTitle", "PlanDescription", "PlanContent", "PlanStepItem",
  "Queue", "QueueSection", "QueueSectionTrigger", "QueueSectionContent", "QueueSectionLabel", "QueueList", "QueueItem", "QueueItemIndicator", "QueueItemContent", "QueueItemDescription", "QueueItemActions", "QueueItemAction",
  "Reasoning", "ReasoningTrigger", "ReasoningContent", "Sources", "SourceLink",
  "Task", "TaskTrigger", "TaskContent", "TaskItem", "TaskItemFile", "Terminal", "Tool",
] as const;

export { Badge, Bubble, BubbleContent, Chat as ChatPrimitive, CodeBlock, CodeBlockContent, InputGroup, Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle, Marker, MarkerContent, MessageContent, MessageFooter, MessageScroller, Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceDescription, TraceIcon, TraceLine, TraceTitle } from "./primitives";
export type { ChatRole, MessageProps, TraceStatus, TraceCollapsibleProps } from "./primitives";

export { ChainOfThought, ChainOfThoughtContent, ChainOfThoughtHeader, ChainOfThoughtImage, ChainOfThoughtSearchResult, ChainOfThoughtSearchResults, ChainOfThoughtStep } from "./patterns/chain-of-thought";
export { Chat, ChatComposerFrame, ChatThread } from "./patterns/chat";
export { Checkpoint } from "./patterns/checkpoint";
export { Confirmation, type ConfirmationStatus } from "./patterns/confirmation";
export { Context, ContextContent, ContextContentBody, ContextContentFooter, ContextContentHeader, ContextInfo, ContextTrigger } from "./patterns/context";
export { InlineCitation, InlineCitationCard, InlineCitationCardBody, InlineCitationCardTrigger, InlineCitationCarousel, InlineCitationCarouselItem, InlineCitationCarouselNext, InlineCitationCarouselPrevious, InlineCitationQuote, InlineCitationSource, InlineCitationText } from "./patterns/inline-citation";
export { Message, type ChatRole as MessageChatRole } from "./patterns/message";
export { Plan, PlanContent, PlanDescription, PlanHeader, PlanStepItem, PlanTitle, type PlanStep } from "./patterns/plan";
export { Queue, QueueItem, QueueItemAction, QueueItemActions, QueueItemContent, QueueItemDescription, QueueItemIndicator, QueueList, QueueSection, QueueSectionContent, QueueSectionLabel, QueueSectionTrigger, type QueueEntry } from "./patterns/queue";
export { Reasoning, ReasoningContent, ReasoningTrigger } from "./patterns/reasoning";
export { SourceLink, Sources, type SourceItem } from "./patterns/sources";
export { Task, TaskContent, TaskItem, TaskItemFile, TaskTrigger } from "./patterns/task";
export { Terminal } from "./patterns/terminal";
export { Tool, type ToolStatus } from "./patterns/tool";

// Jarvis-specific compatibility helpers used by the native Chat panel.
export function Attachment({ name, kind = "file", previewUrl, onRemove }: { name: string; kind?: "file" | "image" | "video"; previewUrl?: string; onRemove?: () => void }) {
  return <div className={`px ai-attachment ai-attachment-${kind}`}>
    {previewUrl && kind === "image" ? <img src={previewUrl} alt={name} /> : null}
    {previewUrl && kind === "video" ? <video src={previewUrl} controls preload="metadata" aria-label={name} /> : null}
    <span className="ai-attachment-name" title={name}>{name}</span>
    {onRemove ? <button type="button" className="px chord ai-attachment-remove" onClick={onRemove} aria-label={`Remove ${name}`}><X size={12}/></button> : null}
  </div>;
}

export function PromptInput({ children, className = "", ...props }: FormHTMLAttributes<HTMLFormElement>) {
  return <form className={`ai-prompt-input ai-input-group ${className}`} {...props}>{children}</form>;
}

export function Suggestion({ children, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={cx("px chord ai-suggestion", className)} {...props}>{children}</button>;
}

export function ModelSelector({ provider, model }: { provider?: string; model: string }) {
  return <span className="px ai-model-selector" title={`${provider || "Jarvis"} · ${model}`}>{provider ? `${provider} / ` : ""}{model}</span>;
}

export function FileTree({ files }: { files: string[] }) {
  return <ul className="px ai-file-tree">{files.map((file) => <li key={file}><Folder size={11}/>{file}</li>)}</ul>;
}

export function StackTrace({ children }: { children: ReactNode }) {
  return <details className="px ai-stack-trace"><summary className="px chord ai-trace-summary">Technical details</summary><pre>{children}</pre></details>;
}

export function TestResults({ passed, failed, skipped = 0 }: { passed: number; failed: number; skipped?: number }) {
  return <div className="px ai-test-results"><span>{passed} passed</span><span>{failed} failed</span>{skipped ? <span>{skipped} skipped</span> : null}</div>;
}

export function Subagent({ name, status = "working", detail }: { name: string; status?: string; detail?: string }) {
  return <div className="px ai-subagent"><strong>{name}</strong><span>{status}</span>{detail ? <small>{detail}</small> : null}</div>;
}

export function ExternalSource({ href, children }: { href: string; children: ReactNode }) {
  let safeHref: string | undefined;
  try { const parsed = new URL(href); if (parsed.protocol === "http:" || parsed.protocol === "https:") safeHref = parsed.href; } catch { /* show as text if URL is invalid */ }
  return safeHref ? <a href={safeHref} target="_blank" rel="noreferrer" className="ai-external-source">{children}<ExternalLink size={10}/></a> : <span>{children}</span>;
}

export type LegacyAIElementProps = HTMLAttributes<HTMLDivElement>;
