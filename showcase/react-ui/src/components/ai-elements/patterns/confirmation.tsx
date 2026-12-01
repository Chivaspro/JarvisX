import { Check, Terminal, X } from "lucide-react";
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "../primitives";

export type ConfirmationStatus = "pending" | "approved" | "denied";
export function Confirmation({ title, description, onApprove, onDeny, onCancel, status = "pending", approveLabel = "Approve", denyLabel = "Deny", className = "" }: {
  title: string; description?: string; onApprove: () => void; onDeny?: () => void; onCancel?: () => void;
  status?: ConfirmationStatus; approveLabel?: string; denyLabel?: string; className?: string;
}) {
  const decided = status !== "pending";
  return <Item className={`ai-confirmation ${className}`}>
    <ItemMedia variant="icon"><Terminal size={13}/></ItemMedia>
    <ItemContent>
      <ItemTitle>{title}</ItemTitle>
      {description ? <ItemDescription>{description}</ItemDescription> : null}
      {decided ? <p className={`ai-confirmation-result is-${status}`}>{status === "approved" ? "Approved" : "Denied"}</p> : null}
      {!decided ? <ItemActions className="ai-confirmation-actions">
        <button type="button" className="px chord" onClick={onDeny ?? onCancel}><X size={12}/> {denyLabel}</button>
        <button type="button" className="px chord" onClick={onApprove}><Check size={12}/> {approveLabel}</button>
      </ItemActions> : null}
    </ItemContent>
  </Item>;
}
