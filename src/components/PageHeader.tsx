import type { ReactNode } from "react";

interface PageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Botões à direita (ação principal por último) */
  actions?: ReactNode;
}

/** Cabeçalho padrão das páginas internas: título, subtítulo e ações à direita. */
export default function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-center gap-4 mb-6">
      <div className="flex-1 basis-80 min-w-0 flex flex-col gap-1">
        <h1 className="m-0 text-[26px] md:text-[30px] font-extrabold tracking-tight text-[var(--text)]">{title}</h1>
        {subtitle && <p className="m-0 text-[15px] text-[var(--muted)]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
  );
}
