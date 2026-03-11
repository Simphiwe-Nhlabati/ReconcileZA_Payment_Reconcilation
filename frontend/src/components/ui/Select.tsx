// Select Component
import { JSX, splitProps } from "solid-js";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends JSX.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
  options: SelectOption[];
}

export default function Select(props: SelectProps) {
  const [local, others] = splitProps(props, ["label", "error", "hint", "options", "class"]);

  const selectId = () => others.id || `select-${Math.random().toString(36).slice(2)}`;

  return (
    <div class={`input-wrapper ${local.error ? "has-error" : ""} ${local.class || ""}`}>
      {local.label && (
        <label for={selectId()} class="input-label">
          {local.label}
        </label>
      )}
      <select id={selectId()} class={`select-field ${local.class || ""}`} {...others}>
        {local.options.map((option) => (
          <option value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
      {local.error && <span class="input-error">{local.error}</span>}
      {local.hint && !local.error && <span class="input-hint">{local.hint}</span>}
    </div>
  );
}
