// Badge Component
import { JSX, splitProps } from "solid-js";

export type BadgeVariant =
  | "default"
  | "success"
  | "warning"
  | "error"
  | "info"
  | "muted";

export interface BadgeProps {
  children: JSX.Element;
  variant?: BadgeVariant;
  size?: "sm" | "md";
  class?: string;
  icon?: JSX.Element;
}

export default function Badge(props: BadgeProps) {
  const [local, others] = splitProps(props, ["children", "variant", "size", "class", "icon"]);

  const variantClass = () => {
    switch (local.variant) {
      case "success":
        return "badge-success";
      case "warning":
        return "badge-warning";
      case "error":
        return "badge-error";
      case "info":
        return "badge-info";
      case "muted":
        return "badge-muted";
      default:
        return "badge-default";
    }
  };

  const sizeClass = () => {
    return local.size === "sm" ? "badge-sm" : "badge-md";
  };

  return (
    <span class={`badge ${variantClass()} ${sizeClass()} ${local.class || ""}`} {...others}>
      {local.icon && <span class="badge-icon">{local.icon}</span>}
      {local.children}
    </span>
  );
}
