import { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { ChatPanel, type ChatPanelProps } from "./chat-panel";
import "../../onboarding/onboarding.css";
import "../../panel/panel.css";
import "./styles.css";
import "./chat.css";
import "./chat-preview.css";

type PreviewMessage = {
  id: string;
  role: "user" | "assistant" | "context";
  text: string;
  attachments?: Array<{ id: string; name: string; kind: "image" | "video"; url?: string }>;
  tools?: Array<{ id: string; name: string; status: "running" | "done" | "error" }>;
};

const imageUrl = "/preview-assets/jarvis-image-preview.png";
const videoUrl = "/preview-assets/jarvis-video-preview.mp4";
const sessions = [
  { id: "demo-current", preview: "Review visual test assets", lastActiveAt: Date.now() - 90_000, turns: 4, provider: "Local Preview", model: "Jarvis Demo" },
  { id: "demo-older", preview: "Plan the next JarvisX update", lastActiveAt: Date.now() - 86_400_000, turns: 8, provider: "Local Preview", model: "Jarvis Demo" },
];

const initialMessages: PreviewMessage[] = [
  {
    id: "demo-user-1",
    role: "user",
    text: "Can you review these visual test assets and summarize what they show?",
    attachments: [
      { id: "demo-image-1", name: "jarvis-visual-preview.png", kind: "image", url: imageUrl },
      { id: "demo-video-1", name: "jarvis-panel-demo.mp4", kind: "video", url: videoUrl },
    ],
  },
  {
    id: "demo-assistant-1",
    role: "assistant",
    text: "## Visual review\n\nThe attachments show a Jarvis visual-input preview and a short sample clip. The message area supports **Markdown**, including lists, tables, links, and code blocks.\n\n- Image attachments display an inline thumbnail.\n- Video attachments include a playable preview.\n- The composer supports `Enter` to send and `Shift+Enter` for a new line.\n\n| Feature | Preview status |\n|---|---|\n| Markdown | Ready |\n| Image preview | Ready |\n| Video player | Ready |\n\n```ts\nconst assistant = \"Jarvis\";\n```",
    tools: [
      { id: "demo-tool-1", name: "inspect image attachment", status: "done" },
      { id: "demo-tool-2", name: "sample video frames", status: "done" },
    ],
  },
];

function emit(detail: Record<string, unknown> & { type: string }) {
  window.dispatchEvent(new CustomEvent("jarvis-chat-event", { detail }));
}

function snapshot(messages: PreviewMessage[] = initialMessages) {
  emit({ type: "snapshot", messages, sessions, busy: false, provider: "Local Preview", model: "Jarvis Demo" });
}

function ChatPreviewApp() {
  useEffect(() => {
    // Child ChatPanel subscribes to the event before this parent effect runs.
    snapshot();
  }, []);

  const props: ChatPanelProps = {
    onSend: ({ text, attachments }) => {
      emit({ type: "assistant-start" });
      const toolId = `preview-tool-${Date.now()}`;
      emit({ type: "tool-start", id: toolId, name: attachments.length ? "inspect attached media (demo)" : "process message (demo)" });
      window.setTimeout(() => emit({ type: "tool-end", id: toolId, isError: false }), 420);
      window.setTimeout(() => {
        const reply = text.trim()
          ? `## Demo response\n\nYou said: **${text.replace(/\s+/g, " ")}**\n\nThis is a simulated preview response. In the native Jarvis app, this action is connected to the configured AI agent.\n\n- Markdown rendering is active.\n- The message composer and history controls are interactive.\n- No live model request is sent from this browser preview.`
          : "I've received your attachment in the preview. The native app connects this flow to Jarvis's configured AI agent.";
        emit({ type: "assistant-delta", text: reply });
        emit({ type: "assistant-done" });
      }, 700);
    },
    onNewChat: () => snapshot([]),
    onStop: () => emit({ type: "assistant-done" }),
    onHistory: () => emit({ type: "history", sessions }),
    onLoadHistory: (id) => {
      if (id === "demo-older") {
        snapshot([
          { id: "old-user", role: "user", text: "Help me plan the next JarvisX update." },
          { id: "old-assistant", role: "assistant", text: "## Next update\n\n1. Verify the native Chat panel.\n2. Confirm session restore after restart.\n3. Test media attachments and theme colors.\n\nThis is an example of a reopened saved conversation in the UI preview." },
        ]);
      } else snapshot();
    },
  };

  return <div className="preview-page">
    <div className="preview-topline">
      <span className="preview-led" />
      <div><strong>JARVISX / CHAT PANEL</strong><small>Browser UI preview · demo responses only</small></div>
      <span className="preview-demo-tag">PREVIEW</span>
    </div>
    <div className="frame preview-frame">
      <header className="head preview-head">
        <div className="avatar preview-avatar" aria-hidden="true"><span>J</span></div>
        <div className="head-text">
          <div className="who"><span className="led on"/><h1>Jarvis</h1><span className="ver">v0.2.14</span></div>
          <p className="by">AI assistant · Chat preview</p>
        </div>
        <span className="preview-window-tag">LOCAL DEMO</span>
      </header>
      <div className="split">
        <nav className="side" aria-label="Jarvis panel preview navigation">
          <ul className="nav">
            <li><button className="px navi" type="button">Home</button></li>
            <li><button className="px navi" type="button" aria-current="page">Chat<span className="dot"/></button></li>
            <li><button className="px navi" type="button">Memory</button></li>
            <li><button className="px navi" type="button">Abilities</button></li>
            <li><button className="px navi" type="button">Model</button></li>
            <li><button className="px navi" type="button">Appearance</button></li>
            <li><button className="px navi" type="button">Speaking</button></li>
          </ul>
          <div className="preview-sidebar-note"><span className="led on"/> Local preview</div>
        </nav>
        <main className="body preview-body">
          <section className="pane" id="pane-chat" aria-label="Chat panel">
            <div className="jc-chat-mount"><ChatPanel {...props}/></div>
          </section>
        </main>
      </div>
    </div>
    <p className="preview-footnote">This preview uses the actual ChatPanel component and Jarvis panel styles. Replies are simulated; it does not contact your AI provider or save into your real Jarvis history.</p>
  </div>;
}

createRoot(document.getElementById("chat-preview-root")!).render(<ChatPreviewApp />);
