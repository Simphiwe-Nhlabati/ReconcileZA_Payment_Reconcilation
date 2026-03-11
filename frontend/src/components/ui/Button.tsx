// Button Component
import { JSX, splitProps } from "solid-js";

export interface ButtonProps extends JSX.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  children: JSX.Element;
}

export default function Button(props: ButtonProps) {
  const [local, others] = splitProps(props, [
    "variant",
    "size",
    "loading",
    "children",
    "class",
    "disabled",
  ]);

  const variantClass = () => {
    switch (local.variant) {
      case "primary":
        return "btn-primary";
      case "secondary":
        return "btn-secondary";
      case "danger":
        return "btn-danger";
      case "ghost":
        return "btn-ghost";
      default:
        return "btn-primary";
    }
  };

  const sizeClass = () => {
    switch (local.size) {
      case "sm":
        return "btn-sm";
      case "lg":
        return "btn-lg";
      default:
        return "btn-md";
    }
  };

  return (
    <button
      class={`btn ${variantClass()} ${sizeClass()} ${local.class || ""}`}
      disabled={local.disabled || local.loading}
      {...others}
    >
      {local.loading && <span class="btn-spinner"></span>}
      {local.children}
    </button>
  );
}
