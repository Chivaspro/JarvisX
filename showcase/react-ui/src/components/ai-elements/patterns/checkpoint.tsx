import type { ReactNode } from "react";
import { Check, RotateCcw } from "lucide-react";
import { Marker, MarkerContent } from "../primitives";

export function Checkpoint({ label, description, onRestore, disabled = false, restored = false, children }: {
  label: string; description?: string; onRestore?: () => void; disabled?: boolean; restored?: boolean; children?: ReactNode;
}) {
  return <Marker variant="separator" className="ai-checkpoint-wrap">
    <MarkerContent className="ai-checkpoint-content">
      <span className="ai-checkpoint-label">{label}</span>
      {description || children ? <span className="ai-checkpoint-description">{description ?? children}</span> : null}
      {onRestore ? <button type="button" className="px chord ai-checkpoint-restore" onClick={onRestore} disabled={disabled || restored}>
        {restored ? <Check size={12}/> : <RotateCcw size={12}/>} {restored ? "Restored" : "Restore"}
      </button> : null}
    </MarkerContent>
  </Marker>;
}
