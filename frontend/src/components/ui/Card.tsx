// Card Component
import { JSX, splitProps } from "solid-js";

export interface CardProps {
  children: JSX.Element;
  class?: string;
  padding?: "none" | "sm" | "md" | "lg";
  style?: string;
}

export default function Card(props: CardProps) {
  const [local, others] = splitProps(props, ["children", "class", "padding", "style"]);

  const paddingClass = () => {
    switch (local.padding) {
      case "none":
        return "card-padding-none";
      case "sm":
        return "card-padding-sm";
      case "lg":
        return "card-padding-lg";
      default:
        return "card-padding-md";
    }
  };

  return (
    <div class={`card ${paddingClass()} ${local.class || ""}`} style={local.style} {...others}>
      {local.children}
    </div>
  );
}

export function CardHeader(props: { children: JSX.Element; class?: string }) {
  return <div class={`card-header ${props.class || ""}`}>{props.children}</div>;
}

export function CardBody(props: { children: JSX.Element; class?: string }) {
  return <div class={`card-body ${props.class || ""}`}>{props.children}</div>;
}

export function CardFooter(props: { children: JSX.Element; class?: string }) {
  return <div class={`card-footer ${props.class || ""}`}>{props.children}</div>;
}
