import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

export type TintOption = readonly [id: string, label: string];

export interface TintPickerProps {
  options: readonly TintOption[];
  value: string;
  onChange: (value: string) => void;
}

export function TintPicker({ options, value, onChange }: TintPickerProps) {
  return (
    <RadioGroup className="picks flex flex-wrap" aria-label="Color" value={value} onValueChange={onChange}>
      {options.map(([id, label]) => (
        <RadioGroupItem
          key={id}
          className="px chord"
          showIndicator={false}
          value={id}
          data-k={`tint:${id}`}
        >
          <span className="px cap">{label}</span>
        </RadioGroupItem>
      ))}
    </RadioGroup>
  );
}
