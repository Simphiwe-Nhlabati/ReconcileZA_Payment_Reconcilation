// Toast Component and Service
import { createSignal, For } from "solid-js";
import { render } from "solid-js/web";

export type ToastType = "success" | "error" | "warning" | "info";

export interface ToastOptions {
  id?: string;
  type?: ToastType;
  message: string;
  title?: string;
  duration?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
}

interface ToastItem extends ToastOptions {
  id: string;
}

const [toasts, setToasts] = createSignal<ToastItem[]>([]);

let toastContainer: HTMLElement | null = null;

// Get or create toast container
function getContainer(): HTMLElement {
  if (!toastContainer) {
    toastContainer = document.createElement("div");
    toastContainer.className = "toast-container-fixed";
    document.body.appendChild(toastContainer);

    // Render the toast list
    render(
      () => (
        <For each={toasts()}>
          {(toast) => <ToastComponent toast={toast} />}
        </For>
      ),
      toastContainer
    );
  }
  return toastContainer;
}

function ToastComponent(props: { toast: ToastItem }) {
  const icon = () => {
    switch (props.toast.type) {
      case "success":
        return "✓";
      case "error":
        return "✕";
      case "warning":
        return "⚠";
      case "info":
        return "ℹ";
      default:
        return "•";
    }
  };

  return (
    <div class={`toast toast-${props.toast.type || "info"}`}>
      <span class="toast-icon">{icon()}</span>
      <div class="toast-content">
        {props.toast.title && <div class="toast-title">{props.toast.title}</div>}
        <div class="toast-message">{props.toast.message}</div>
      </div>
      {props.toast.action && (
        <button class="toast-action" onClick={props.toast.action.onClick}>
          {props.toast.action.label}
        </button>
      )}
      <button class="toast-close" onClick={() => dismiss(props.toast.id)}>
        ×
      </button>
    </div>
  );
}

function generateId(): string {
  return `toast-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function toast(options: Omit<ToastOptions, "id">): string {
  const id = (options as ToastOptions).id || generateId();
  const toastItem: ToastItem = { ...options, id };

  setToasts((prev) => [...prev, toastItem]);

  // Auto-dismiss
  const duration = options.duration ?? 5000;
  if (duration > 0) {
    setTimeout(() => dismiss(id), duration);
  }

  return id;
}

export function dismiss(id: string): void {
  setToasts((prev) => prev.filter((t) => t.id !== id));
}

export function dismissAll(): void {
  setToasts([]);
}

// Convenience functions
export const toastSuccess = (message: string, options?: Omit<ToastOptions, "type" | "message">) =>
  toast({ ...options, type: "success", message });

export const toastError = (message: string, options?: Omit<ToastOptions, "type" | "message">) =>
  toast({ ...options, type: "error", message });

export const toastWarning = (message: string, options?: Omit<ToastOptions, "type" | "message">) =>
  toast({ ...options, type: "warning", message });

export const toastInfo = (message: string, options?: Omit<ToastOptions, "type" | "message">) =>
  toast({ ...options, type: "info", message });
