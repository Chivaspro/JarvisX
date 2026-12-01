import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

export function RadioGroup({ className, ...props }: ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root
      data-slot="radio-group"
      data-radix-radio-group=""
      className={cn("grid gap-2", className)}
      {...props}
    />
  );
}

export interface RadioGroupItemProps extends ComponentProps<typeof RadioGroupPrimitive.Item> {
  showIndicator?: boolean;
}

export function RadioGroupItem({ className, children, showIndicator = true, ...props }: RadioGroupItemProps) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(
        "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-panel disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
      {showIndicator ? (
        <RadioGroupPrimitive.Indicator className="ml-2 inline-flex size-3 items-center justify-center rounded-full border border-current">
          <span className="size-1.5 rounded-full bg-current" />
        </RadioGroupPrimitive.Indicator>
      ) : null}
    </RadioGroupPrimitive.Item>
  );
}
