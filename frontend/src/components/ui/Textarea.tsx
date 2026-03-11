// Textarea Component
import { JSX, splitProps } from "solid-js";

export interface TextareaProps extends JSX.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export default function Textarea(props: TextareaProps) {
  const [local, others] = splitProps(props, ["label", "error", "hint", "class"]);

  const textareaId = () => others.id || `textarea-${Math.random().toString(36).slice(2)}`;

  return (
    <div class={`input-wrapper ${local.error ? "has-error" : ""} ${local.class || ""}`}>
      {local.label && (
        <label for={textareaId()} class="input-label">
          {local.label}
        </label>
      )}
      <textarea
        id={textareaId()}
        class={`textarea-field ${local.class || ""}`}
        {...others}
      />
      {local.error && <span class="input-error">{local.error}</span>}
      {local.hint && !local.error && <span class="input-hint">{local.hint}</span>}
    </div>
  );
}
