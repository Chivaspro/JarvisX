import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { TintPicker, type TintPickerProps } from "./tint-picker";
import { ChatPanel, type ChatPanelProps } from "./chat-panel";
import "./styles.css";
import "./chat.css";

/** Public bridge exposed to the legacy Jarvis desktop shell. Keep this declaration
 * in the implementation module so the strict TypeScript build always sees it. */
type JarvisReactBridge = {
  mountTintPicker: (container: HTMLElement, props: TintPickerProps) => void;
  mountChatPanel: (container: HTMLElement, props: ChatPanelProps) => void;
  chatEvent: (event: Record<string, unknown> & { type: string }) => void;
  unmountWithin: (container: Element) => void;
};

declare global {
  interface Window {
    JarvisReact?: JarvisReactBridge;
  }
}

const roots = new Map<HTMLElement, Root>();

function mountTintPicker(container: HTMLElement, props: TintPickerProps) {
  let root = roots.get(container);
  if (!root) {
    root = createRoot(container);
    roots.set(container, root);
  }
  flushSync(() => root.render(<TintPicker {...props} />));
}

function mountChatPanel(container: HTMLElement, props: ChatPanelProps) {
  let root = roots.get(container);
  if (!root) { root = createRoot(container); roots.set(container, root); }
  flushSync(() => root.render(<ChatPanel {...props} />));
}

function chatEvent(event: Record<string, unknown> & { type: string }) {
  window.dispatchEvent(new CustomEvent("jarvis-chat-event", { detail: event }));
}

function unmountWithin(container: Element) {
  for (const [node, root] of roots) {
    if (node === container || container.contains(node)) {
      root.unmount();
      roots.delete(node);
    }
  }
}

window.JarvisReact = { mountTintPicker, mountChatPanel, chatEvent, unmountWithin };
window.dispatchEvent(new Event("jarvis-react-ready"));
