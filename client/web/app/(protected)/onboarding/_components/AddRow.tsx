"use client";

import { Button, Input } from "@/components/ui";
import { customRow, input } from "../onboarding.css";

type AddRowProps = {
  value: string;
  onValueChange: (value: string) => void;
  onAdd: () => void;
  placeholder: string;
  maxLength: number;
};

// A single-line input with an Add button; Enter submits like the button.
export function AddRow({
  value,
  onValueChange,
  onAdd,
  placeholder,
  maxLength,
}: AddRowProps) {
  return (
    <div className={customRow}>
      <Input
        className={input}
        placeholder={placeholder}
        value={value}
        maxLength={maxLength}
        onChange={(e) => onValueChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onAdd();
          }
        }}
      />
      <Button variant="glass" size="sm" onClick={onAdd} disabled={!value.trim()}>
        Add
      </Button>
    </div>
  );
}
