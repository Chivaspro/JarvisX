# JarvisX AI Elements

JarvisX includes local React/TypeScript implementations of the 14 shadcn/ui AI Elements base patterns requested by the project owner. AI Elements are source compositions rather than a single package; these files are kept in the repository and use Jarvis's existing pixel buttons, stepped borders, and theme tokens instead of stock rounded shadcn styling. The component structure follows the current official pattern documentation, with Jarvis-specific props retained for compatibility.

## Included base patterns

| Official pattern | JarvisX source | Purpose |
|---|---|---|
| Chain of Thought | `src/components/ai-elements/patterns/chain-of-thought.tsx` | Expandable summary of visible agent steps, step status, search results, and images. Never renders private model chain-of-thought. |
| Chat | `src/components/ai-elements/patterns/chat.tsx` | Chat shell, message thread, scroll area, and composer frame. |
| Checkpoint | `src/components/ai-elements/patterns/checkpoint.tsx` | Conversation restore marker with an explicit restore callback. |
| Confirmation | `src/components/ai-elements/patterns/confirmation.tsx` | Approve/deny UI for actions that require confirmation. |
| Context | `src/components/ai-elements/patterns/context.tsx` | Context-window usage meter and composition parts for trigger, content, header, body and footer. |
| Inline Citation | `src/components/ai-elements/patterns/inline-citation.tsx` | Inline source link, quote, source card, hover/focus preview and citation carousel parts. Only HTTP(S) links are opened. |
| Message | `src/components/ai-elements/patterns/message.tsx` | User/assistant message row, message content/footer and bubble parts. |
| Plan | `src/components/ai-elements/patterns/plan.tsx` | Planned steps, status, summary, and compositional header/content parts. |
| Queue | `src/components/ai-elements/patterns/queue.tsx` | To-do and completed sections with items, status indicators, descriptions and actions. |
| Reasoning | `src/components/ai-elements/patterns/reasoning.tsx` | Streaming status and optional safe user-facing summary. Private chain-of-thought is excluded. |
| Sources | `src/components/ai-elements/patterns/sources.tsx` | Collapsible, de-duplicated list of HTTP(S) source links. |
| Task | `src/components/ai-elements/patterns/task.tsx` | Streaming task steps with trigger, content, item and file parts. |
| Terminal | `src/components/ai-elements/patterns/terminal.tsx` | Command, streaming output, stderr, exit code, working directory and duration. |
| Tool | `src/components/ai-elements/patterns/tool.tsx` | Tool invocation status, input/output/error detail and approval-required UI. |

## Shared primitives and exported parts

`src/components/ai-elements/primitives.tsx` provides the reusable `Trace`, `TraceCollapsible`, `TraceLine`, `CodeBlock`, `CodeBlockContent`, `Badge`, `Marker`, `MarkerContent`, `Item` family, `MessageScroller`, `Message`, `MessageContent`, `MessageFooter`, `Bubble`, `BubbleContent`, and `InputGroup` primitives.

The public `src/components/ai-elements/index.tsx` re-exports the 14 patterns, their composition parts, and existing Jarvis-specific compatibility helpers. `AI_ELEMENT_PATTERNS` lists the 14 requested docs plus existing local helper patterns. `AI_ELEMENT_COMPONENT_EXPORTS` lists the public composition API for verification.

## Use in Chat

The live Chat panel continues using Jarvis's existing sidecar/backend and persistent session store. Tool start/end events are displayed with the Chain of Thought and Tool patterns. The components are reusable and exported; their presence does not invent backend events. Plans, tasks, queues, confirmations, checkpoints, source citations, context usage and terminal output must be supplied by real structured backend events or explicit caller props.

Reasoning is intentionally limited to a visible status and an optional user-facing summary. Do not pass private model chain-of-thought into `Reasoning`, `ChainOfThought`, logs, or the UI.

## Styling and guardrails

- Reuse `.px`, `.chord`, `--accent`, `--accent-hi`, `--accent-rgb`, `--selected`, `--line`, `--panel`, `--theme-surface`, `--ink` and `--ink-3`.
- Do not introduce stock rounded shadcn UI styles into the Chat panel.
- Do not add a button/toggle that exposes the AI Elements library.
- Do not replace the existing Chat composer or rewrite the native panel.
- Do not run the shadcn CLI over customized components such as `button.tsx` to install AI Elements. Copying/updating these source compositions must not overwrite native pixel controls.
- Do not pass private model reasoning to any visible component.
- Component events are presentation callbacks; actual tool execution and approval remain controlled by the existing sidecar and safety layer.

## Verification

Run from `showcase/react-ui`:

```powershell
npm run test:contract
npm run typecheck
npm run build
```

The contract suite includes `test/ai-elements-patterns.test.mjs`, which checks the 14 pattern modules and their public composition exports.
