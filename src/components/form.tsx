"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

/* ------------------------------------------------------------------ */
/* Spinner                                                             */
/* ------------------------------------------------------------------ */

export function Spinner({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Field: título do campo + conteúdo + dica ou erro                    */
/* ------------------------------------------------------------------ */

interface FieldProps {
  label: ReactNode;
  children: ReactNode;
  required?: boolean;
  /** Texto pequeno depois do título, ex.: "(opcional)". */
  optional?: boolean;
  hint?: ReactNode;
  error?: ReactNode;
  className?: string;
  /** id do controle, para o <label htmlFor>. */
  htmlFor?: string;
}

export function Field({ label, children, required, optional, hint, error, className = "", htmlFor }: FieldProps) {
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <label htmlFor={htmlFor} className="text-sm font-semibold text-[var(--text)]">
        {label}
        {required && <span className="text-coral-600 dark:text-coral-400 ml-0.5">*</span>}
        {optional && <span className="ml-1.5 text-xs font-normal text-[var(--muted)]">(opcional)</span>}
      </label>
      {children}
      {error ? (
        <span className="text-xs font-medium text-red-600 dark:text-red-400">{error}</span>
      ) : hint ? (
        <span className="text-xs text-[var(--muted)]">{hint}</span>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Select: dropdown próprio (sem MUI e sem o <select> nativo)          */
/* ------------------------------------------------------------------ */

export interface SelectOption {
  value: string;
  label: string;
  /** Linha de apoio abaixo do rótulo, dentro da lista. */
  description?: string;
  /** Classe de cor de uma bolinha à esquerda (ex.: "bg-coral-500"). */
  dot?: string;
  disabled?: boolean;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  id?: string;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  "aria-label"?: string;
}

const Chevron = ({ open }: { open: boolean }) => (
  <svg
    className={`w-4 h-4 shrink-0 text-[var(--muted)] transition-transform ${open ? "rotate-180" : ""}`}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="m6 9 6 6 6-6" />
  </svg>
);

const Check = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

export function Select({
  value,
  onChange,
  options,
  placeholder = "Selecione...",
  id,
  disabled,
  invalid,
  className = "",
  "aria-label": ariaLabel,
}: SelectProps) {
  const autoId = useId();
  const triggerId = id ?? `select-${autoId}`;
  const listId = `${triggerId}-list`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; maxHeight: number; up: boolean } | null>(
    null,
  );

  const selected = options.find((o) => o.value === value);

  const place = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const wanted = Math.min(288, options.length * 46 + 12);
    const up = below < Math.min(wanted, 200) && above > below;
    setPos({
      left: r.left,
      width: r.width,
      top: up ? r.top - 6 : r.bottom + 6,
      maxHeight: Math.max(140, Math.min(288, up ? above : below)),
      up,
    });
  }, [options.length]);

  const openList = () => {
    if (disabled) return;
    place();
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };

  const close = (focusTrigger = true) => {
    setOpen(false);
    if (focusTrigger) triggerRef.current?.focus();
  };

  const choose = (opt: SelectOption | undefined) => {
    if (!opt || opt.disabled) return;
    onChange(opt.value);
    close();
  };

  // Fecha ao clicar fora; reposiciona ao rolar/redimensionar
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!triggerRef.current?.contains(t) && !listRef.current?.contains(t)) close(false);
    };
    const onMove = () => place();
    document.addEventListener("mousedown", onDown);
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open, place]);

  // Mantém o item ativo visível
  useLayoutEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const move = (dir: 1 | -1) => {
    if (!options.length) return;
    let i = active;
    for (let n = 0; n < options.length; n++) {
      i = (i + dir + options.length) % options.length;
      if (!options[i].disabled) break;
    }
    setActive(i);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        openList();
      }
      return;
    }
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        move(1);
        break;
      case "ArrowUp":
        e.preventDefault();
        move(-1);
        break;
      case "Home":
        e.preventDefault();
        setActive(0);
        break;
      case "End":
        e.preventDefault();
        setActive(options.length - 1);
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        choose(options[active]);
        break;
      case "Escape":
        e.preventDefault();
        e.stopPropagation(); // não fecha o modal junto
        close();
        break;
      case "Tab":
        close(false);
        break;
      default:
        // Busca pela primeira letra
        if (e.key.length === 1) {
          const k = e.key.toLowerCase();
          const i = options.findIndex((o, idx) => idx > active && o.label.toLowerCase().startsWith(k));
          const j = i >= 0 ? i : options.findIndex((o) => o.label.toLowerCase().startsWith(k));
          if (j >= 0) setActive(j);
        }
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        onKeyDown={onKeyDown}
        className={`input flex items-center gap-2.5 text-left cursor-pointer disabled:cursor-not-allowed ${
          open ? "border-[var(--input-ring)]! shadow-[0_0_0_3px_rgba(15,118,110,0.15)]" : ""
        } ${className}`}
      >
        {selected?.dot && <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${selected.dot}`} aria-hidden="true" />}
        <span className={`flex-1 min-w-0 truncate ${selected ? "" : "text-[#7a8a86]"}`}>
          {selected ? selected.label : placeholder}
        </span>
        <Chevron open={open} />
      </button>

      {open &&
        pos &&
        createPortal(
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-labelledby={triggerId}
            style={{
              position: "fixed",
              left: pos.left,
              width: pos.width,
              maxHeight: pos.maxHeight,
              ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top }),
            }}
            className="z-[1400] overflow-y-auto overscroll-contain p-1.5 rounded-[14px] border border-[var(--card-border)] bg-[var(--card)] shadow-[0_16px_40px_rgba(15,31,28,0.16)] animate-[pop-in_0.12s_ease-out]"
          >
            {options.map((opt, i) => {
              const isSel = opt.value === value;
              const isActive = i === active;
              return (
                <li
                  key={opt.value || `__empty-${i}`}
                  id={`${listId}-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={isSel}
                  aria-disabled={opt.disabled || undefined}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(opt)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-[14px] cursor-pointer select-none transition-colors
                    ${opt.disabled ? "opacity-45 cursor-not-allowed" : ""}
                    ${isActive && !opt.disabled ? "bg-[var(--surface-hover)]" : ""}
                    ${isSel ? "text-brand-700 dark:text-brand-300 font-semibold" : "text-[var(--text)]"}`}
                >
                  {opt.dot && <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${opt.dot}`} aria-hidden="true" />}
                  <span className="flex-1 min-w-0">
                    <span className="block truncate">{opt.label}</span>
                    {opt.description && (
                      <span className="block text-xs font-normal text-[var(--muted)] truncate">{opt.description}</span>
                    )}
                  </span>
                  {isSel && <Check />}
                </li>
              );
            })}
            {options.length === 0 && <li className="px-3 py-2.5 text-sm text-[var(--muted)]">Nenhuma opção</li>}
          </ul>,
          document.body,
        )}
    </>
  );
}
