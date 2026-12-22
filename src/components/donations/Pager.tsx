interface PagerProps {
  skip: number;
  take: number;
  total: number;
  onChange: (skip: number) => void;
}

/** Anterior/próxima das listas de doações; some quando tudo cabe em uma página. */
export default function Pager({ skip, take, total, onChange }: PagerProps) {
  if (total <= take) return null;
  return (
    <div className="flex items-center justify-between gap-3 px-6 py-3 border-t border-[var(--card-border)]">
      <span className="text-[13px] text-[var(--muted)]">
        {skip + 1} a {Math.min(skip + take, total)} de {total}
      </span>
      <span className="flex gap-2">
        <button type="button" className="btn-secondary h-9! px-3.5! text-[13px]!" disabled={skip === 0} onClick={() => onChange(Math.max(0, skip - take))}>
          Anterior
        </button>
        <button type="button" className="btn-secondary h-9! px-3.5! text-[13px]!" disabled={skip + take >= total} onClick={() => onChange(skip + take)}>
          Próxima
        </button>
      </span>
    </div>
  );
}
