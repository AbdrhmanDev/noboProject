import "./kit.css";
import type { InputHTMLAttributes, ReactNode } from "react";

export type Field = {
  id: string;
  label: string;
  /** What is shown when reading. */
  value: ReactNode;
  /** The control shown when editing (FieldInput, a select ...). Without it the field stays read-only. */
  editor?: ReactNode;
  /** Numbers / money: shown left-to-right. */
  numeric?: boolean;
  /** Takes the full width instead of one column. */
  wide?: boolean;
};

export type FieldGridProps = {
  fields: Field[];
  mode?: "read" | "edit";
};

// Two columns of label / value. In edit mode a field shows its `editor`; give the editor id={field.id}
// so the label points at it.
export function FieldGrid({ fields, mode = "read" }: FieldGridProps) {
  return (
    <div className="kit-frame grid grid-cols-1 gap-x-10 gap-y-1.5 md:grid-cols-2">
      {fields.map((field) => {
        const editing = mode === "edit" && field.editor !== undefined;
        return (
          <div key={field.id} data-field={field.id} className={`grid grid-cols-[9.5rem_minmax(0,1fr)] items-baseline gap-3 ${field.wide ? "md:col-span-2" : ""}`}>
            {editing ? (
              <label htmlFor={field.id} className="text-sm font-bold text-ink">{field.label}</label>
            ) : (
              <span id={`${field.id}-label`} className="text-sm font-bold text-ink">{field.label}</span>
            )}
            {editing ? (
              <div className="min-w-0">{field.editor}</div>
            ) : (
              <div aria-labelledby={`${field.id}-label`} role="group" className="min-h-6 min-w-0 break-words text-sm text-ink">
                {field.value === null || field.value === undefined || field.value === "" ? (
                  <span className="text-subtle">—</span>
                ) : field.numeric ? (
                  <span className="kit-num inline-block" dir="ltr">{field.value}</span>
                ) : (
                  field.value
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// A plain text input in the form style: a line under the value, the accent when focused.
export function FieldInput({ className = "", ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...rest}
      className={`kit-frame w-full border-0 border-b border-line-strong bg-transparent px-0 py-0.5 text-sm text-ink outline-none transition placeholder:text-subtle focus:border-accent disabled:opacity-60 ${className}`}
    />
  );
}
