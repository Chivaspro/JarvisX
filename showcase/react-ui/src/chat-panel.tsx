import { useEffect, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent, type KeyboardEvent } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy, History, MessageSquarePlus, Paperclip, Send, Square, X } from "lucide-react";
import {
  Attachment, Bubble, BubbleContent, Chat, ChainOfThought, Message, MessageContent, MessageFooter, MessageScroller,
  PromptInput, Reasoning, Suggestion, Tool,
} from "./components/ai-elements";

type MediaBlock = { type: "image"; mediaType: string; data: string };
type AttachmentView = { id: string; name: string; kind: "image" | "video"; url?: string };
type ChatMessage = { id: string; role: "user" | "assistant" | "context"; text: string; via?: "voice" | "typed"; attachments?: AttachmentView[]; tools?: Array<{ id: string; name: string; status: "running" | "done" | "error" }>; error?: boolean; streaming?: boolean };
type SessionItem = { id: string; preview: string; lastActiveAt: number; turns: number; provider?: string; model?: string };
type ChatEvent = Record<string, unknown> & { type: string };
export type ChatPanelProps = {
  onSend: (payload: { text: string; media: MediaBlock[]; attachments: string[] }) => void;
  onNewChat: () => void;
  onStop: () => void;
  onHistory: () => void;
  onLoadHistory: (id: string) => void;
};

type PendingAttachment = AttachmentView & { file: File };
const MAX_ATTACHMENTS = 8;
const MAX_FILE_SIZE = 32 * 1024 * 1024;

function fileToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The attachment couldn't be read."));
    reader.onload = () => {
      const value = String(reader.result ?? "");
      const comma = value.indexOf(",");
      if (comma < 0) reject(new Error("The attachment had an invalid data URL."));
      else resolve(value.slice(comma + 1));
    };
    reader.readAsDataURL(blob);
  });
}

async function canvasImage(canvas: HTMLCanvasElement): Promise<MediaBlock> {
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Couldn't prepare an image preview.")), "image/jpeg", 0.78));
  return { type: "image", mediaType: "image/jpeg", data: await fileToBase64(blob) };
}

async function imageToMedia(file: File): Promise<MediaBlock> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image processing isn't available in this window.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await canvasImage(canvas);
  } finally { bitmap.close(); }
}

async function videoFrames(file: File, previewUrl: string): Promise<MediaBlock[]> {
  const video = document.createElement("video");
  video.preload = "metadata"; video.muted = true; video.playsInline = true; video.src = previewUrl;
  await new Promise<void>((resolve, reject) => {
    video.onloadeddata = () => resolve();
    video.onerror = () => reject(new Error(`Couldn't read video metadata for ${file.name}.`));
  });
  const duration = Number.isFinite(video.duration) ? video.duration : 0;
  const points = duration > 1 ? [0.12, 0.5, 0.88].map((part) => Math.min(Math.max(0, duration - 0.08), duration * part)) : [0];
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight));
  canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
  canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Video frame preview isn't available in this window.");
  const frames: MediaBlock[] = [];
  for (const time of points) {
    if (Math.abs(video.currentTime - time) > 0.04) {
      await new Promise<void>((resolve, reject) => {
        video.onseeked = () => resolve();
        video.onerror = () => reject(new Error(`Couldn't read a video frame from ${file.name}.`));
        video.currentTime = time;
      });
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    frames.push(await canvasImage(canvas));
  }
  video.removeAttribute("src"); video.load();
  return frames;
}

function formatDate(ms: number): string {
  if (!Number.isFinite(ms)) return "Saved conversation";
  return new Date(ms).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function Markdown({ text }: { text: string }) {
  return <div className="jc-markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown></div>;
}

export function ChatPanel({ onSend, onNewChat, onStop, onHistory, onLoadHistory }: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pending, setPending] = useState<PendingAttachment[]>([]);
  const [history, setHistory] = useState<SessionItem[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [notice, setNotice] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const objectUrls = useRef(new Set<string>());
  const scrollFrame = useRef<number | null>(null);
  const deltaBuffer = useRef("");
  const deltaFrame = useRef<number | null>(null);

  // Coalesce provider token events into one React update per animation frame. This keeps
  // markdown rendering and scrolling smooth even when a provider streams tiny chunks.
  const flushAssistantDeltas = () => {
    if (deltaFrame.current !== null) { cancelAnimationFrame(deltaFrame.current); deltaFrame.current = null; }
    const text = deltaBuffer.current;
    if (!text) return;
    deltaBuffer.current = "";
    setMessages((current) => {
      const next = [...current];
      let last = next.at(-1);
      if (!last || last.role !== "assistant") { last = { id: `assistant-${Date.now()}`, role: "assistant", text: "", tools: [], streaming: true }; next.push(last); }
      next[next.length - 1] = { ...last, text: last.text + text, streaming: true };
      return next;
    });
  };

  useEffect(() => {
    const receive = (event: Event) => {
      const detail = (event as CustomEvent<ChatEvent>).detail;
      if (!detail || typeof detail.type !== "string") return;
      if (detail.type === "snapshot") {
        deltaBuffer.current = "";
        if (deltaFrame.current !== null) { cancelAnimationFrame(deltaFrame.current); deltaFrame.current = null; }
        setMessages(Array.isArray(detail.messages) ? detail.messages as ChatMessage[] : []);
        setBusy(detail.busy === true);
        setHistory(Array.isArray(detail.sessions) ? detail.sessions as SessionItem[] : []);
        setNotice("");
      } else if (detail.type === "history") {
        setHistory(Array.isArray(detail.sessions) ? detail.sessions as SessionItem[] : []);
        setHistoryOpen(true);
      } else if (detail.type === "user-message" && typeof detail.text === "string") {
        // Their words as they're sent (typed, spoken or from the panel), so the panel shows the turn live.
        const via = detail.via === "voice" ? "voice" as const : detail.via === "typed" ? "typed" as const : undefined;
        setMessages((current) => [...current, { id: String(detail.id ?? `user-${Date.now()}`), role: "user", text: detail.text as string, via }]);
      } else if (detail.type === "assistant-start") {
        flushAssistantDeltas();
        setBusy(true);
        setMessages((current) => [...current, { id: `assistant-${Date.now()}`, role: "assistant", text: "", tools: [], streaming: true }]);
      } else if (detail.type === "assistant-delta" && typeof detail.text === "string") {
        deltaBuffer.current += detail.text;
        if (deltaFrame.current === null) deltaFrame.current = requestAnimationFrame(() => { deltaFrame.current = null; flushAssistantDeltas(); });
      } else if (detail.type === "tool-start") {
        flushAssistantDeltas();
        setMessages((current) => {
          const next = [...current];
          let last = next.at(-1);
          if (!last || last.role !== "assistant") { last = { id: `assistant-${Date.now()}`, role: "assistant", text: "", tools: [] }; next.push(last); }
          next[next.length - 1] = { ...last, tools: [...(last.tools ?? []), { id: String(detail.id ?? Date.now()), name: String(detail.name ?? "tool").replace(/[_-]+/g, " "), status: "running" }] };
          return next;
        });
      } else if (detail.type === "tool-end") {
        setMessages((current) => current.map((message) => ({ ...message, tools: message.tools?.map((tool) => tool.id === String(detail.id) ? { ...tool, status: detail.isError ? "error" as const : "done" as const } : tool) })));
      } else if (detail.type === "assistant-done") {
        flushAssistantDeltas();
        setBusy(false);
        setMessages((current) => current.map((message, index) => index === current.length - 1 && message.role === "assistant" ? { ...message, streaming: false } : message));
      } else if (detail.type === "error" && typeof detail.message === "string") {
        flushAssistantDeltas();
        setBusy(false);
        setMessages((current) => {
          const next = [...current];
          const last = next.at(-1);
          if (last?.role === "assistant" && !last.text) next[next.length - 1] = { ...last, text: detail.message as string, error: true };
          else next.push({ id: `error-${Date.now()}`, role: "assistant", text: detail.message as string, error: true });
          return next;
        });
      }
    };
    window.addEventListener("jarvis-chat-event", receive);
    return () => window.removeEventListener("jarvis-chat-event", receive);
  }, []);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    const nearBottom = node.scrollHeight - node.scrollTop - node.clientHeight < 140;
    if (!nearBottom || scrollFrame.current !== null) return;
    scrollFrame.current = requestAnimationFrame(() => {
      scrollFrame.current = null;
      if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    });
  }, [messages, busy, preparing]);

  useEffect(() => () => {
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
    if (scrollFrame.current !== null) cancelAnimationFrame(scrollFrame.current);
    if (deltaFrame.current !== null) cancelAnimationFrame(deltaFrame.current);
    for (const url of objectUrls.current) URL.revokeObjectURL(url);
    objectUrls.current.clear();
  }, []);

  const canSend = useMemo(() => pending.length > 0 && !busy && !preparing, [pending, busy, preparing]);
  const hasText = () => Boolean(textRef.current?.value.trim());

  function addFiles(files: FileList | File[]) {
    const incoming = Array.from(files);
    const accepted: PendingAttachment[] = [];
    const rejected: string[] = [];
    for (const file of incoming) {
      const kind = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : null;
      if (!kind) { rejected.push(`${file.name}: only image and video files are supported.`); continue; }
      if (file.size > MAX_FILE_SIZE) { rejected.push(`${file.name}: file exceeds 32 MB.`); continue; }
      if (pending.length + accepted.length >= MAX_ATTACHMENTS) { rejected.push("You can attach up to 8 files per message."); break; }
      const url = URL.createObjectURL(file); objectUrls.current.add(url);
      accepted.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, name: file.name, kind, url, file });
    }
    if (accepted.length) setPending((current) => [...current, ...accepted]);
    setNotice(rejected.join(" "));
  }

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    if (!(hasText() || pending.length > 0) || busy || preparing) return;
    const value = textRef.current?.value.trim() ?? "";
    const files = [...pending];
    setPreparing(true); setNotice("");
    try {
      const media: MediaBlock[] = [];
      for (const attachment of files) {
        if (attachment.kind === "image") media.push(await imageToMedia(attachment.file));
        else media.push(...await videoFrames(attachment.file, attachment.url ?? ""));
      }
      const labels = files.map((file) => `${file.name}${file.kind === "video" ? " (video preview frames)" : ""}`);
      // The sidecar emits the authoritative user-message event; do not optimistically add a second copy.
      if (textRef.current) textRef.current.value = "";
      const sendButton = textRef.current?.parentElement?.querySelector<HTMLButtonElement>("button[type=submit]");
      if (sendButton) sendButton.disabled = true;
      setPending([]);
      setBusy(true);
      onSend({ text: value, media, attachments: labels });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Couldn't prepare the attachment.");
    } finally { setPreparing(false); }
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) addFiles(event.target.files);
    event.target.value = "";
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault(); dragDepth.current = 0;
    if (event.dataTransfer.files.length) addFiles(event.dataTransfer.files);
  }

  function keyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault(); void submit();
    }
  }

  function sendSuggestion(value: string) {
    if (textRef.current) textRef.current.value = value;
    const sendButton = textRef.current?.parentElement?.querySelector<HTMLButtonElement>("button[type=submit]");
    if (sendButton) sendButton.disabled = !value.trim() || busy || preparing;
    textRef.current?.focus();
  }

  async function copyMessage(message: ChatMessage) {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopiedMessageId(message.id);
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopiedMessageId((current) => current === message.id ? null : current), 1200);
    } catch { setNotice("Clipboard access is unavailable."); }
  }

  return <Chat className="jc-chat">
    <div className="jc-chat-head">
      <div className="jc-chat-title"><span className="jc-chat-led"/><div><strong>Chat</strong><small>Persistent conversation</small></div></div>
      <div className="jc-chat-actions">
        <button type="button" className="px chord jc-icon-btn" onClick={() => { onHistory(); }} title="Conversation history" aria-label="Conversation history"><History size={15}/></button>
        <button type="button" className="px chord jc-icon-btn" onClick={() => { setHistoryOpen(false); onNewChat(); }} title="New conversation" aria-label="New conversation"><MessageSquarePlus size={15}/></button>
      </div>
    </div>
    {historyOpen ? <div className="px jc-history-list">
      <div className="jc-history-title"><strong>Saved conversations</strong><button type="button" className="px chord jc-icon-btn" onClick={() => setHistoryOpen(false)} aria-label="Close history"><X size={14}/></button></div>
      {history.length ? history.map((item) => <button className="px jc-history-item" key={item.id} type="button" onClick={() => { onLoadHistory(item.id); setHistoryOpen(false); }}>
        <span>{item.preview || "Conversation"}</span><small>{formatDate(item.lastActiveAt)} · {item.turns} turns</small>
      </button>) : <p className="jc-muted">No saved conversations yet.</p>}
    </div> : null}
    <MessageScroller className="jc-messages" forwardedRef={scrollRef}>
      {messages.length === 0 ? <div className="jc-empty">
        <div className="px jc-empty-mark">J</div>
        <strong>Hello, I'm Jarvis.</strong>
        <p>Ask me anything, attach an image, or preview a video.</p>
        <div className="jc-suggestions">
          <Suggestion onClick={() => sendSuggestion("Summarize this for me:")}>Summarize something</Suggestion>
          <Suggestion onClick={() => sendSuggestion("Help me plan my next task.")}>Plan a task</Suggestion>
          <Suggestion onClick={() => sendSuggestion("Explain this code in simple terms:")}>Explain code</Suggestion>
        </div>
      </div> : messages.filter((message) => !(message.role === "assistant" && !message.text && busy)).map((message) => <Message key={message.id} role={message.role} className={message.error ? "has-error" : ""}>
        <MessageContent>
          {message.role === "context" ? <div className="px jc-context-message">{message.text}</div> : <>
            <div className="jc-message-label">{message.role === "user" ? (message.via === "voice" ? "YOU · SPOKEN" : "YOU") : "JARVIS"}</div>
            <Bubble role={message.role}>
              <BubbleContent>
                {message.text ? <Markdown text={message.text}/> : null}
                {message.role === "assistant" && message.streaming && busy ? <span className="jc-stream-cursor" aria-hidden="true"/> : null}
                {message.attachments?.length ? <div className="jc-message-attachments">{message.attachments.map((attachment) => <Attachment key={attachment.id} name={attachment.name} kind={attachment.kind} previewUrl={attachment.url}/>)}</div> : null}
              </BubbleContent>
            </Bubble>
            {message.tools?.length ? <ChainOfThought title={`${message.tools.length} tool ${message.tools.length === 1 ? "step" : "steps"}`} defaultOpen={message.tools.some((tool) => tool.status === "running")}>
              {message.tools.map((tool) => <Tool key={tool.id} name={tool.name} status={tool.status}/>)}
            </ChainOfThought> : null}
          </>}
        </MessageContent>
        {message.role === "assistant" && message.text ? <MessageFooter><button type="button" className="jc-copy-btn" onClick={() => void copyMessage(message)} aria-label={copiedMessageId === message.id ? "Copied" : "Copy response"} title={copiedMessageId === message.id ? "Copied" : "Copy response"}>{copiedMessageId === message.id ? <Check size={14}/> : <Copy size={14}/>}</button></MessageFooter> : null}
      </Message>) }
      {busy && !messages.some((message) => message.role === "assistant" && message.tools?.some((tool) => tool.status === "running")) ? <Reasoning active/> : null}
    </MessageScroller>
    <div className="jc-chat-bottom" onDragEnter={(event) => { event.preventDefault(); dragDepth.current++; event.currentTarget.classList.add("drag-over"); }} onDragLeave={(event) => { event.preventDefault(); dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) event.currentTarget.classList.remove("drag-over"); }} onDragOver={(event) => event.preventDefault()} onDrop={onDrop}>
      {pending.length ? <div className="jc-pending-attachments">{pending.map((attachment) => <Attachment key={attachment.id} name={attachment.name} kind={attachment.kind} previewUrl={attachment.url} onRemove={() => { if (attachment.url) { URL.revokeObjectURL(attachment.url); objectUrls.current.delete(attachment.url); } setPending((current) => current.filter((item) => item.id !== attachment.id)); }}/>)}</div> : null}
      <PromptInput onSubmit={(event) => void submit(event)} className="px jc-composer">
        <textarea ref={textRef} defaultValue="" onInput={(event) => { const button = event.currentTarget.parentElement?.querySelector<HTMLButtonElement>("button[type=submit]"); if (button) button.disabled = !event.currentTarget.value.trim() && pending.length === 0 || busy || preparing; }} onKeyDown={keyDown} placeholder="Message Jarvis…" rows={2} aria-label="Message Jarvis" disabled={preparing}/>
        <div className="jc-composer-actions">
          <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={onFileChange}/>
          <button type="button" className="jc-icon-btn jc-attach-btn" onClick={() => fileRef.current?.click()} title="Attach image or video" aria-label="Attach image or video"><Paperclip size={15}/></button>
          <span className="jc-input-hint">Enter to send · Shift+Enter for new line</span>
          {busy ? <button type="button" className="px chord jc-send-btn stop" onClick={onStop} aria-label="Stop response"><Square size={14}/></button> : <button type="submit" className="px chord jc-send-btn" disabled={!hasText() && !canSend} aria-label="Send message"><Send size={14}/></button>}
        </div>
      </PromptInput>
      {preparing ? <p className="jc-notice">Preparing attachments…</p> : null}
      {notice ? <p className="jc-notice is-error">{notice}</p> : null}
    </div>
  </Chat>;
}
