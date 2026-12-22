"use client";

import { DatePicker, Select } from "@/src/components/form";

/** Atalhos de período. "custom" mostra os dois calendários. */
export type DatePreset = "all" | "this_month" | "last_month" | "last_30" | "this_year" | "custom";

export interface DateRangeValue {
  preset: DatePreset;
  /** "YYYY-MM-DD" no fuso local; só usados no "custom" */
  start: string;
  end: string;
}

export const ALL_TIME: DateRangeValue = { preset: "all", start: "", end: "" };
export const THIS_MONTH: DateRangeValue = { preset: "this_month", start: "", end: "" };

const PRESETS: { value: DatePreset; label: string }[] = [
  { value: "all", label: "Todo o período" },
  { value: "this_month", label: "Este mês" },
  { value: "last_month", label: "Mês passado" },
  { value: "last_30", label: "Últimos 30 dias" },
  { value: "this_year", label: "Este ano" },
  { value: "custom", label: "Personalizado" },
];

/** Início e fim do período como Date local (null = sem limite). */
function bounds(value: DateRangeValue): [Date | null, Date | null] {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  switch (value.preset) {
    case "this_month":
      return [new Date(y, m, 1), new Date(y, m + 1, 0)];
    case "last_month":
      return [new Date(y, m - 1, 1), new Date(y, m, 0)];
    case "last_30":
      return [new Date(y, m, now.getDate() - 29), now];
    case "this_year":
      return [new Date(y, 0, 1), new Date(y, 11, 31)];
    case "custom": {
      const parse = (v: string) => {
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
        return match ? new Date(+match[1], +match[2] - 1, +match[3]) : null;
      };
      return [parse(value.start), parse(value.end)];
    }
    default:
      return [null, null];
  }
}

/**
 * Parâmetros para a API: começo do primeiro dia e fim do último, no fuso de quem filtra.
 * Sem o fim do dia, um lançamento do dia 31 às 12h ficaria de fora de "até 31".
 */
export function dateRangeParams(value: DateRangeValue): { startDate?: string; endDate?: string } {
  const [start, end] = bounds(value);
  return {
    ...(start && { startDate: new Date(start.getFullYear(), start.getMonth(), start.getDate()).toISOString() }),
    ...(end && {
      endDate: new Date(end.getFullYear(), end.getMonth(), end.getDate(), 23, 59, 59, 999).toISOString(),
    }),
  };
}

/** Rótulo curto do período para títulos e cards ("Este mês", "01/12/2026 a 15/12/2026"). */
export function dateRangeLabel(value: DateRangeValue) {
  if (value.preset !== "custom") return PRESETS.find((p) => p.value === value.preset)?.label ?? "";
  const [start, end] = bounds(value);
  const fmt = (d: Date) => d.toLocaleDateString("pt-BR");
  if (start && end) return `${fmt(start)} a ${fmt(end)}`;
  if (start) return `Desde ${fmt(start)}`;
  if (end) return `Até ${fmt(end)}`;
  return "Todo o período";
}

interface DateRangeFilterProps {
  value: DateRangeValue;
  onChange: (value: DateRangeValue) => void;
  /** Qual data o filtro usa, para o rótulo acessível (ex.: "data de criação") */
  label?: string;
  className?: string;
}

/** Mesmo tamanho dos outros filtros das barras de listagem. */
const compact = "h-9! text-sm rounded-full! px-3.5!";

/** Filtro de período usado em tarefas, financeiro, eventos e doações. */
export default function DateRangeFilter({ value, onChange, label = "data", className = "" }: DateRangeFilterProps) {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <div className="w-[180px]">
        <Select
          aria-label={`Período por ${label}`}
          value={value.preset}
          onChange={(preset) => onChange({ ...value, preset: preset as DatePreset })}
          options={PRESETS}
          className={compact}
        />
      </div>
      {value.preset === "custom" && (
        <>
          <div className="w-[160px]">
            <DatePicker
              value={value.start}
              onChange={(start) => onChange({ ...value, start })}
              placeholder="Início"
              clearable
              className={compact}
            />
          </div>
          <span className="text-sm text-[var(--muted)]">até</span>
          <div className="w-[160px]">
            <DatePicker
              value={value.end}
              onChange={(end) => onChange({ ...value, end })}
              placeholder="Fim"
              clearable
              min={value.start || undefined}
              className={compact}
            />
          </div>
        </>
      )}
    </div>
  );
}
