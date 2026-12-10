"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Spinner } from "./form";

/* Pilha de modais abertos: ESC e Tab só valem para o de cima. */
const stack: number[] = [];
let seq = 0;

const widths = {
  xs: "max-w-[460px]",
  sm: "max-w-[600px]",
  md: "max-w-[760px]",
  lg: "max-w-[1040px]",
  xl: "max-w-[1320px]",
} as const;

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: keyof typeof widths | false;
  fullWidth?: boolean;
  className?: string;
  preventClose?: boolean;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({
  open,
  onClose,
  children,
  maxWidth = "md",
  fullWidth = true,
  className = "",
  preventClose = false,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const closeRef = useRef(onClose);
  const preventRef = useRef(preventClose);
  closeRef.current = onClose;
  preventRef.current = preventClose;

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const id = ++seq;
    stack.push(id);
    const previous = document.activeElement as HTMLElement | null;
    const body = document.body;
    const prevOverflow = body.style.overflow;
    body.style.overflow = "hidden";

    // Foco inicial: primeiro campo do corpo; senão o próprio painel
    requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel || panel.contains(document.activeElement)) return;
      const field = panel.querySelector<HTMLElement>(
        "[data-modal-body] input:not([disabled]):not([readonly]), [data-modal-body] textarea:not([disabled])",
      );
      (field ?? panel).focus();
    });

    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== id) return;
      if (e.key === "Escape" && !preventRef.current) {
        e.preventDefault();
        closeRef.current();
      }
      if (e.key === "Tab" && panelRef.current) {
        const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
          (el) => el.offsetParent !== null,
        );
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("keydown", onKey);
      stack.splice(stack.indexOf(id), 1);
      if (!stack.length) body.style.overflow = prevOverflow;
      previous?.focus?.();
    };
  }, [open]);

  if (!open || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-[1300] flex items-center justify-center p-3 sm:p-6">
      <div
        className="absolute inset-0 bg-[rgba(8,20,18,0.55)] backdrop-blur-[3px] animate-[fade-in_0.15s_ease-out]"
        onMouseDown={() => !preventClose && onClose()}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        className={`modal-panel relative flex flex-col max-h-[calc(100dvh-24px)] sm:max-h-[calc(100dvh-48px)] ${
          fullWidth ? "w-full" : ""
        } ${maxWidth ? widths[maxWidth] : ""} bg-[var(--card)] text-[var(--text)] border border-[var(--card-border)] rounded-[20px] shadow-[0_24px_60px_-12px_rgba(8,20,18,0.35)] overflow-hidden outline-none animate-[modal-in_0.18s_ease-out] ${className}`}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

export interface ModalHeaderProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  iconVariant?: "brand" | "danger" | "warning" | "emerald" | "blue" | "neutral" | "coral";
  onClose?: () => void;
  closeDisabled?: boolean;
  actions?: React.ReactNode;
  border?: boolean;
  className?: string;
}

const iconBg = {
  brand: "bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300",
  emerald: "bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300",
  blue: "bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300",
  coral: "bg-coral-50 text-coral-700 dark:bg-coral-950/60 dark:text-coral-300",
  danger: "bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-400",
  warning: "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400",
  neutral: "bg-[var(--table-head)] text-[var(--text)]",
};

export function ModalHeader({
  title,
  subtitle,
  icon,
  iconVariant = "brand",
  onClose,
  closeDisabled = false,
  actions,
  border = true,
  className = "",
}: ModalHeaderProps) {
  return (
    <div
      className={`shrink-0 px-6 pt-5 pb-4 flex items-start justify-between gap-4 ${
        border ? "border-b border-[var(--card-border)]" : ""
      } ${className}`}
    >
      <div className="flex items-start gap-3.5 min-w-0 flex-1">
        {icon && (
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 [&_svg]:text-current ${iconBg[iconVariant]}`}
          >
            {icon}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <h3 className="text-[19px] font-extrabold text-[var(--text)] tracking-tight leading-snug">{title}</h3>
          {subtitle && <p className="text-[13.5px] text-[var(--muted)] mt-0.5 leading-relaxed">{subtitle}</p>}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {actions}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            disabled={closeDisabled}
            aria-label="Fechar"
            className="w-9 h-9 -mr-1.5 rounded-[10px] flex items-center justify-center text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] active:scale-95 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}

export interface ModalBodyProps {
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean;
}

export function ModalBody({ children, className = "", noPadding = false }: ModalBodyProps) {
  return (
    <div
      data-modal-body
      className={`flex-1 min-h-0 overflow-y-auto overscroll-contain ${noPadding ? "" : "px-6 py-5"} ${className}`}
    >
      {children}
    </div>
  );
}

export interface ModalFooterProps {
  children: React.ReactNode;
  className?: string;
  border?: boolean;
}

export function ModalFooter({ children, className = "", border = true }: ModalFooterProps) {
  return (
    <div
      className={`shrink-0 px-6 py-4 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 ${
        border ? "border-t border-[var(--card-border)] bg-[var(--table-head)]" : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}

export interface ModalButtonProps {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  loading?: boolean;
  disabled?: boolean;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  type?: "button" | "submit" | "reset";
  children: React.ReactNode;
  className?: string;
  icon?: React.ReactNode;
}

const buttonClass = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  danger: "btn-danger",
  ghost:
    "inline-flex items-center justify-center gap-2 h-[42px] px-3.5 rounded-xl text-sm font-semibold text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
};

export function ModalButton({
  variant = "primary",
  loading = false,
  disabled = false,
  onClick,
  type = "button",
  children,
  className = "",
  icon,
}: ModalButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={`${buttonClass[variant]} shrink-0 ${className}`}
    >
      {loading ? <Spinner /> : icon}
      <span>{children}</span>
    </button>
  );
}

export interface ConfirmModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description?: React.ReactNode;
  itemName?: string;
  warningNote?: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  variant?: "danger" | "warning" | "primary";
  loading?: boolean;
}

const confirmIcons = {
  danger: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
      />
    </svg>
  ),
  warning: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
      />
    </svg>
  ),
  primary: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  ),
};

export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  description,
  itemName,
  warningNote,
  confirmText = "Confirmar",
  cancelText = "Cancelar",
  variant = "danger",
  loading = false,
}: ConfirmModalProps) {
  return (
    <Modal open={open} onClose={onClose} maxWidth="xs" preventClose={loading}>
      <ModalHeader
        title={title}
        icon={confirmIcons[variant]}
        iconVariant={variant === "primary" ? "brand" : variant}
        onClose={onClose}
        closeDisabled={loading}
        border={false}
      />

      <ModalBody noPadding className="px-6 pb-2 flex flex-col gap-3">
        {description && <div className="text-sm text-[var(--muted)] leading-relaxed">{description}</div>}

        {itemName && (
          <div className="px-3.5 py-3 rounded-xl bg-[var(--table-head)] border border-[var(--card-border)] flex items-center gap-2.5">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${variant === "primary" ? "bg-brand-500" : "bg-red-500"}`}
            />
            <span className="font-semibold text-sm text-[var(--text)] truncate">{itemName}</span>
          </div>
        )}

        {warningNote && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/40 text-xs text-amber-800 dark:text-amber-300 leading-relaxed space-y-1">
            {warningNote}
          </div>
        )}
      </ModalBody>

      <ModalFooter border={false} className="pt-3 pb-5">
        <ModalButton variant="secondary" onClick={onClose} disabled={loading}>
          {cancelText}
        </ModalButton>
        <ModalButton variant={variant === "primary" ? "primary" : "danger"} onClick={onConfirm} loading={loading}>
          {confirmText}
        </ModalButton>
      </ModalFooter>
    </Modal>
  );
}
