// Input Component
import { splitProps } from "solid-js";

export interface InputProps extends Omit<import("solid-js").JSX.InputHTMLAttributes<HTMLInputElement>, "prefix"> {
  label?: string;
  error?: string;
  hint?: string;
  prefix?: import("solid-js").JSX.Element;
  suffix?: import("solid-js").JSX.Element;
}

export default function Input(props: InputProps) {
  const [local, others] = splitProps(props, [
    "label",
    "error",
    "hint",
    "prefix",
    "suffix",
    "class",
  ]);

  const inputId = () => (others as any).id || `input-${Math.random().toString(36).slice(2)}`;

  return (
    <div class={`input-wrapper ${local.error ? "has-error" : ""} ${local.class || ""}`}>
      {local.label && (
        <label for={inputId()} class="input-label">
          {local.label}
        </label>
      )}
      <div class="input-container">
        {local.prefix && <span class="input-prefix">{local.prefix}</span>}
        <input
          id={inputId()}
          class={`input-field ${local.prefix ? "has-prefix" : ""} ${local.suffix ? "has-suffix" : ""}`}
          {...(others as any)}
        />
        {local.suffix && <span class="input-suffix">{local.suffix}</span>}
      </div>
      {local.error && <span class="input-error">{local.error}</span>}
      {local.hint && !local.error && <span class="input-hint">{local.hint}</span>}
    </div>
  );
}
