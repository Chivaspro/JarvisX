import type { HTMLAttributes, ReactNode, Ref } from "react";
import { Chat as ChatRoot, InputGroup, MessageScroller, cx } from "../primitives";

export function Chat({ children, className = "", ...props }: HTMLAttributes<HTMLElement>) {
  return <ChatRoot className={cx("ai-chat-pattern", className)} {...props}>{children}</ChatRoot>;
}

export function ChatThread({ children, className = "", forwardedRef }: { children: ReactNode; className?: string; forwardedRef?: Ref<HTMLDivElement> }) {
  return <MessageScroller forwardedRef={forwardedRef} className={cx("ai-chat-thread", className)}>{children}</MessageScroller>;
}

export function ChatComposerFrame({ children, className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <InputGroup className={cx("ai-chat-composer-frame", className)} {...props}>{children}</InputGroup>;
}
