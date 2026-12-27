"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";

const INPUT =
  "w-full border border-line bg-low px-3.5 py-2.5 text-base text-paper placeholder:text-soft/80 focus-visible:border-hot focus-visible:outline-offset-0 aria-invalid:border-alarm";

interface Extra {
  label: string;
  hint?: ReactNode;
  action?: ReactNode;
  mono?: boolean;
}

function Frame({ id, label, hint, action, children }: Extra & { id: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex min-h-6 items-end justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {action}
      </div>
      {children}
      {hint && (
        <div id={`${id}-hint`} className="mt-1.5 text-sm text-soft">
          {hint}
        </div>
      )}
    </div>
  );
}

export function TextArea({ label, hint, action, mono, className = "", ...props }: Extra & ComponentProps<"textarea">) {
  const id = useId();
  return (
    <Frame {...{ id, label, hint, action }}>
      <textarea
        id={id}
        dir="auto"
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={`${INPUT} block min-h-28 resize-y ${mono ? "break-all font-mono text-sm" : ""} ${className}`}
        {...props}
      />
    </Frame>
  );
}

export function TextInput({ label, hint, action, mono, className = "", ...props }: Extra & ComponentProps<"input">) {
  const id = useId();
  return (
    <Frame {...{ id, label, hint, action }}>
      <input
        id={id}
        autoComplete="off"
        spellCheck={false}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={`${INPUT} ${mono ? "font-mono" : ""} ${className}`}
        {...props}
      />
    </Frame>
  );
}

export function PasswordInput(props: Extra & ComponentProps<"input">) {
  const [shown, setShown] = useState(false);
  return (
    <TextInput
      {...props}
      type={shown ? "text" : "password"}
      autoCapitalize="none"
      mono={shown}
      action={
        <span className="flex items-center gap-4">
          {props.action}
          <TextButton aria-pressed={shown} onClick={() => setShown(!shown)}>
            {shown ? "Hide" : "Show"}
            <span className="sr-only"> password</span>
          </TextButton>
        </span>
      }
    />
  );
}

export function TextButton({ className = "", ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={`cursor-pointer py-1 text-sm text-hot underline decoration-hot/40 underline-offset-4 hover:decoration-hot ${className}`}
      {...props}
    />
  );
}

export function Switch({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onClick={() => onChange(!checked)}
        className={`mt-0.5 flex h-6 w-11 shrink-0 cursor-pointer items-center border p-0.5 transition-colors ${checked ? "border-hot bg-hot/25" : "border-line bg-low"}`}
      >
        <span className={`h-full w-4 transition-transform ${checked ? "translate-x-[1.35rem] bg-hot" : "bg-soft"}`} />
      </button>
      <div>
        <span id={id} className="text-sm font-medium">
          {label}
        </span>
        {hint && (
          <p id={`${id}-hint`} className="text-sm text-soft">
            {hint}
          </p>
        )}
      </div>
    </div>
  );
}

/** A row of choices where exactly one is active. Arrow keys work because these are real radios. */
export function Segmented<T extends string | number>({
  legend,
  options,
  value,
  onChange,
  showLegend = false,
}: {
  legend: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  showLegend?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className={showLegend ? "mb-1.5 text-sm font-medium" : "sr-only"}>{legend}</legend>
      <div className="flex border border-edge bg-low">
        {options.map((o) => (
          <label
            key={o.value}
            className="flex min-h-10 flex-1 cursor-pointer items-center justify-center px-3 text-center text-sm font-medium text-soft transition-colors hover:text-paper has-checked:bg-hot has-checked:text-low has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-paper"
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={o.value === value}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
