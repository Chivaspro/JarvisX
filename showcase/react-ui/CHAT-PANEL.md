# JarvisX Chat panel

The Chat page is mounted in the existing native panel sidebar and uses the existing Jarvis sidecar agent/session. It is not a separate chatbot service.

## Features

- Streamed assistant replies and tool activity from the existing agent.
- Saved-session list, new chat, and reopen previous conversations.
- User and assistant Markdown via `react-markdown` and `remark-gfm` (GFM tables, task lists, fenced code, links, headings, lists, and blockquotes).
- Image attachments with inline previews; video attachments with an HTML video player preview.
- Video analysis samples up to three still frames from the selected video; this is not continuous video understanding.
- AI Elements source compositions for all 21 patterns documented by shadcn's AI Elements guide. The live Chat view uses the Chat, Message, Prompt Input, Model Selector, Context, Suggestion, Reasoning, Tool, Trace, and Attachment patterns; the remaining patterns are available as reusable source components for future live agent events.

## Conversation persistence

Text messages and session metadata are written to the existing Jarvis session store under `~/Jarvis/Data/sessions`. The current active conversation is synced while streaming and flushed on shutdown. Saved sessions can be reopened from Chat history after a restart.

For privacy and storage size, the existing transcript store does not persist attached media bytes. Attachment filenames/type are preserved in history, but image/video preview bytes must be reattached after restarting Jarvis.

## Build

From the repository root, run the existing native build script:

```bash
./showcase/tauri/build.sh
```

The script installs the React workspace dependencies, ensures the configured shadcn source components are present, builds the Vite app, and stages it for the Tauri panel. The Chat panel uses the current native theme variables and angular panel styling.
