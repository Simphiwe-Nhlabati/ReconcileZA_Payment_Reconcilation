// Modal Component
import { JSX, splitProps, createEffect, onCleanup } from "solid-js";

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: JSX.Element;
  footer?: JSX.Element;
  size?: "sm" | "md" | "lg" | "xl";
  closeOnBackdrop?: boolean;
  showCloseButton?: boolean;
}

export default function Modal(props: ModalProps) {
  const [local] = splitProps(props, [
    "isOpen",
    "onClose",
    "title",
    "children",
    "footer",
    "size",
    "closeOnBackdrop",
    "showCloseButton",
  ]);

  // Handle escape key
  createEffect(() => {
    if (local.isOpen) {
      const handleEscape = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          local.onClose();
        }
      };
      document.addEventListener("keydown", handleEscape);
      document.body.style.overflow = "hidden";

      onCleanup(() => {
        document.removeEventListener("keydown", handleEscape);
        document.body.style.overflow = "";
      });
    }
  });

  if (!local.isOpen) return null;

  const sizeClass = () => {
    switch (local.size) {
      case "sm":
        return "modal-sm";
      case "lg":
        return "modal-lg";
      case "xl":
        return "modal-xl";
      default:
        return "modal-md";
    }
  };

  const handleBackdropClick = (e: MouseEvent) => {
    if (local.closeOnBackdrop !== false && e.target === e.currentTarget) {
      local.onClose();
    }
  };

  return (
    <div class="modal-overlay" onMouseDown={handleBackdropClick}>
      <div class={`modal ${sizeClass()}`} role="dialog" aria-modal="true">
        {(local.title || local.showCloseButton !== false) && (
          <div class="modal-header">
            {local.title && <h3 class="modal-title">{local.title}</h3>}
            {local.showCloseButton !== false && (
              <button class="modal-close" onClick={local.onClose} aria-label="Close">
                ×
              </button>
            )}
          </div>
        )}
        <div class="modal-body">{local.children}</div>
        {local.footer && <div class="modal-footer">{local.footer}</div>}
      </div>
    </div>
  );
}
