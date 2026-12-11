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

/* ------------------------------------------------------------------ */
/* Segmented (escolha única em pílulas)                                */
/* ------------------------------------------------------------------ */

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  tone?: "brand" | "coral" | "neutral";
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  disabled,
  size = "md",
  "aria-label": ariaLabel,
}: {
  value: T;
  onChange: (v: T) => void;
  options: SegmentedOption<T>[];
  disabled?: boolean;
  size?: "sm" | "md";
  "aria-label"?: string;
}) {
  const tones = {
    brand: "bg-brand-600 text-white shadow-[0_2px_8px_rgba(15,118,110,0.3)]",
    coral: "bg-coral-500 text-white shadow-[0_2px_8px_rgba(240,110,80,0.3)]",
    neutral: "bg-[var(--card)] text-[var(--text)] shadow-[0_1px_4px_rgba(15,31,28,0.14)]",
  };
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={`inline-flex p-1 gap-1 rounded-[12px] bg-[var(--table-head)] border border-[var(--card-border)] ${
        disabled ? "opacity-60 pointer-events-none" : ""
      }`}
    >
      {options.map((o) => {
        const sel = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={sel}
            onClick={() => onChange(o.value)}
            className={`rounded-[9px] font-semibold whitespace-nowrap transition-all cursor-pointer ${
              size === "sm" ? "px-2.5 h-7 text-[12px]" : "px-3.5 h-8 text-[13px]"
            } ${sel ? tones[o.tone ?? "brand"] : "text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)]"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* DatePicker (data ou data + horário, no fuso local)                  */
/* ------------------------------------------------------------------ */

const MONTHS = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];
const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"];
const pad2 = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

function parseLocal(v: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(v || "");
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0));
}

const CalendarIcon = () => (
  <svg className="w-[18px] h-[18px] shrink-0 text-[var(--muted)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4.5" width="18" height="17" rx="3" />
    <path d="M16 2.5v4M8 2.5v4M3 10h18" />
  </svg>
);

const Arrow = ({ dir }: { dir: "l" | "r" }) => (
  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={dir === "l" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
  </svg>
);

export interface DatePickerProps {
  /** "YYYY-MM-DD" ou, com withTime, "YYYY-MM-DDTHH:mm" (horário local). */
  value: string;
  onChange: (value: string) => void;
  withTime?: boolean;
  placeholder?: string;
  id?: string;
  disabled?: boolean;
  invalid?: boolean;
  /** Mostra "Limpar" (campo opcional). */
  clearable?: boolean;
  /** Datas anteriores ficam desabilitadas ("YYYY-MM-DD"). */
  min?: string;
  className?: string;
}

export function DatePicker({
  value,
  onChange,
  withTime,
  placeholder,
  id,
  disabled,
  invalid,
  clearable,
  min,
  className = "",
}: DatePickerProps) {
  const autoId = useId();
  const triggerId = id ?? `date-${autoId}`;
  const popId = `${triggerId}-pop`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const hoursRef = useRef<HTMLDivElement>(null);
  const minsRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean } | null>(null);

  const selected = parseLocal(value);
  const today = new Date();
  const [view, setView] = useState(() => {
    const b = selected ?? today;
    return { y: b.getFullYear(), m: b.getMonth() };
  });
  const [focusDay, setFocusDay] = useState<string>(ymd(selected ?? today));

  const width = withTime ? 404 : 308;
  const height = 392;

  const place = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - 12;
    const up = below < height && r.top > below;
    const left = Math.max(12, Math.min(r.left, window.innerWidth - width - 12));
    setPos({ left, top: up ? r.top - 6 : r.bottom + 6, up });
  }, [height, width]);

  const openPop = () => {
    if (disabled) return;
    const b = selected ?? today;
    setView({ y: b.getFullYear(), m: b.getMonth() });
    setFocusDay(ymd(b));
    place();
    setOpen(true);
  };

  const close = (focusTrigger = true) => {
    setOpen(false);
    if (focusTrigger) triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!triggerRef.current?.contains(t) && !popRef.current?.contains(t)) close(false);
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

  // Foco no dia ao abrir; horário selecionado visível
  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => {
      popRef.current?.querySelector<HTMLElement>(`[data-day="${focusDay}"]`)?.focus();
      hoursRef.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.scrollIntoView({ block: "center" });
      minsRef.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.scrollIntoView({ block: "center" });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const hh = selected ? selected.getHours() : 9;
  const mm = selected ? selected.getMinutes() : 0;

  const emit = (day: string, h = hh, m = mm) => {
    onChange(withTime ? `${day}T${pad2(h)}:${pad2(m)}` : day);
  };

  const pickDay = (day: string) => {
    emit(day);
    setFocusDay(day);
    if (!withTime) close();
  };

  const isDisabledDay = (day: string) => !!min && day < min;

  // Grade de 6 semanas começando no domingo
  const first = new Date(view.y, view.m, 1);
  const start = new Date(view.y, view.m, 1 - first.getDay());
  const days = Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
  const selDay = selected ? ymd(selected) : "";
  const todayStr = ymd(today);

  const shiftMonth = (delta: number) =>
    setView((v) => {
      const d = new Date(v.y, v.m + delta, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  const onGridKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in steps) {
      e.preventDefault();
      const cur = parseLocal(focusDay) ?? today;
      const next = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + steps[e.key]);
      const s = ymd(next);
      setFocusDay(s);
      setView({ y: next.getFullYear(), m: next.getMonth() });
      requestAnimationFrame(() => popRef.current?.querySelector<HTMLElement>(`[data-day="${s}"]`)?.focus());
    } else if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      shiftMonth(e.key === "PageUp" ? -1 : 1);
    }
  };

  const onPopKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation(); // não fecha o modal junto
      close();
    }
  };

  const label = selected
    ? withTime
      ? `${pad2(selected.getDate())}/${pad2(selected.getMonth() + 1)}/${selected.getFullYear()} às ${pad2(hh)}:${pad2(mm)}`
      : `${pad2(selected.getDate())}/${pad2(selected.getMonth() + 1)}/${selected.getFullYear()}`
    : placeholder ?? (withTime ? "Escolha data e horário" : "Escolha uma data");

  const minutes = Array.from({ length: 12 }, (_, i) => i * 5);
  if (!minutes.includes(mm)) {
    minutes.push(mm);
    minutes.sort((a, b) => a - b);
  }

  const timeCell = (active: boolean) =>
    `w-full h-8 shrink-0 rounded-[8px] text-[13px] tabular-nums transition-colors cursor-pointer ${
      active
        ? "bg-brand-600 text-white font-semibold"
        : "text-[var(--text)] hover:bg-[var(--surface-hover)]"
    }`;

  return (
    <>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={popId}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={() => (open ? close() : openPop())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            openPop();
          }
        }}
        className={`input flex items-center gap-2.5 text-left cursor-pointer disabled:cursor-not-allowed ${
          open ? "border-[var(--input-ring)]! shadow-[0_0_0_3px_rgba(15,118,110,0.15)]" : ""
        } ${className}`}
      >
        <CalendarIcon />
        <span className={`flex-1 min-w-0 truncate ${selected ? "" : "text-[#7a8a86]"}`}>{label}</span>
        <Chevron open={open} />
      </button>

      {open &&
        pos &&
        createPortal(
          <div
            ref={popRef}
            id={popId}
            role="dialog"
            aria-label={withTime ? "Escolher data e horário" : "Escolher data"}
            onKeyDown={onPopKey}
            style={{
              position: "fixed",
              left: pos.left,
              width,
              ...(pos.up ? { bottom: window.innerHeight - pos.top } : { top: pos.top }),
            }}
            className="z-[1400] flex rounded-[16px] border border-[var(--card-border)] bg-[var(--card)] shadow-[0_18px_44px_rgba(15,31,28,0.18)] animate-[pop-in_0.12s_ease-out] select-none"
          >
            <div className="w-[308px] shrink-0 p-3.5">
              {/* Mês */}
              <div className="flex items-center justify-between mb-2.5">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Mês anterior"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)] transition-colors cursor-pointer"
                >
                  <Arrow dir="l" />
                </button>
                <span className="text-[14px] font-bold text-[var(--text)]" aria-live="polite">
                  {MONTHS[view.m]} <span className="text-[var(--muted)] font-semibold">{view.y}</span>
                </span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  aria-label="Próximo mês"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)] transition-colors cursor-pointer"
                >
                  <Arrow dir="r" />
                </button>
              </div>

              {/* Dias */}
              <div className="grid grid-cols-7 mb-1">
                {WEEKDAYS.map((w, i) => (
                  <span key={i} className="h-7 flex items-center justify-center text-[11px] font-bold uppercase text-[var(--muted)]">
                    {w}
                  </span>
                ))}
              </div>
              <div role="grid" className="grid grid-cols-7 gap-y-0.5" onKeyDown={onGridKey}>
                {days.map((d) => {
                  const s = ymd(d);
                  const inMonth = d.getMonth() === view.m;
                  const isSel = s === selDay;
                  const isToday = s === todayStr;
                  const off = isDisabledDay(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      data-day={s}
                      tabIndex={s === focusDay ? 0 : -1}
                      disabled={off}
                      aria-pressed={isSel}
                      aria-label={`${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`}
                      onClick={() => pickDay(s)}
                      className={`mx-auto w-9 h-9 rounded-full text-[13px] tabular-nums transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60 disabled:opacity-30 disabled:cursor-not-allowed
                        ${
                          isSel
                            ? "bg-brand-600 text-white font-bold shadow-[0_3px_10px_rgba(15,118,110,0.35)]"
                            : isToday
                              ? "text-brand-700 dark:text-brand-300 font-bold ring-1 ring-inset ring-brand-500/50 hover:bg-brand-50 dark:hover:bg-brand-950/50"
                              : inMonth
                                ? "text-[var(--text)] font-medium hover:bg-[var(--surface-hover)]"
                                : "text-[var(--muted)] opacity-50 hover:bg-[var(--surface-hover)]"
                        }`}
                    >
                      {d.getDate()}
                    </button>
                  );
                })}
              </div>

              {/* Rodapé */}
              <div className="flex items-center justify-between mt-2.5 pt-2.5 border-t border-[var(--card-border)]">
                {clearable ? (
                  <button
                    type="button"
                    onClick={() => {
                      onChange("");
                      close();
                    }}
                    className="text-[13px] font-semibold text-[var(--muted)] hover:text-red-600 dark:hover:text-red-400 px-2 h-8 rounded-lg transition-colors cursor-pointer"
                  >
                    Limpar
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={isDisabledDay(todayStr)}
                    onClick={() => {
                      setView({ y: today.getFullYear(), m: today.getMonth() });
                      pickDay(todayStr);
                    }}
                    className="text-[13px] font-semibold text-brand-700 dark:text-brand-300 hover:bg-brand-50 dark:hover:bg-brand-950/50 px-3 h-8 rounded-lg transition-colors cursor-pointer disabled:opacity-40"
                  >
                    Hoje
                  </button>
                  {withTime && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!selected) emit(focusDay);
                        close();
                      }}
                      className="text-[13px] font-semibold bg-brand-600 hover:bg-brand-700 text-white px-3.5 h-8 rounded-lg transition-colors cursor-pointer"
                    >
                      Pronto
                    </button>
                  )}
                </div>
              </div>
            </div>

            {withTime && (
              <div className="w-[96px] shrink-0 border-l border-[var(--card-border)] relative">
                <span className="absolute top-3.5 inset-x-0 text-[11px] font-bold uppercase tracking-wide text-[var(--muted)] text-center">
                  Horário
                </span>
                {/* Colunas presas à altura do calendário (rolam por dentro) */}
                <div className="absolute top-10 bottom-3.5 inset-x-1.5 flex gap-1">
                  <div ref={hoursRef} className="flex-1 overflow-y-auto overscroll-contain flex flex-col gap-0.5 no-scrollbar">
                    {Array.from({ length: 24 }, (_, h) => (
                      <button key={h} type="button" aria-pressed={h === hh} onClick={() => emit(selDay || focusDay, h, mm)} className={timeCell(h === hh && !!selected)}>
                        {pad2(h)}
                      </button>
                    ))}
                  </div>
                  <div ref={minsRef} className="flex-1 overflow-y-auto overscroll-contain flex flex-col gap-0.5 no-scrollbar">
                    {minutes.map((m) => (
                      <button key={m} type="button" aria-pressed={m === mm} onClick={() => emit(selDay || focusDay, hh, m)} className={timeCell(m === mm && !!selected)}>
                        {pad2(m)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
