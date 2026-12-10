import type { FormEventHandler, ReactNode } from "react";
import LogoSocialElo from "./LogoSocialElo";
import { IconCalendar, IconChart, IconTasks } from "./icons";

const beneficios = [
  { icon: IconTasks, text: "Tarefas da equipe em quadro kanban" },
  { icon: IconChart, text: "Receitas, despesas e relatório em PDF" },
  { icon: IconCalendar, text: "Eventos com página pública de inscrição" },
];

interface AuthShellProps {
  children: ReactNode;
  /** Ação no canto superior direito da área do conteúdo (ex.: botão Sair). */
  topRight?: ReactNode;
}

/**
 * Moldura das telas públicas (login, cadastro, seleção de organização...):
 * painel da marca ocupando metade da tela (some abaixo de lg) e o conteúdo
 * na outra metade. Os tamanhos acompanham a tela (classes auth-* em
 * globals.css) para caber sem rolagem em notebook e crescer em monitor.
 */
export default function AuthShell({ children, topRight }: AuthShellProps) {
  return (
    <div className="auth-shell min-h-dvh lg:h-dvh flex bg-[var(--bg)]">
      <aside className="auth-aside hidden lg:flex relative overflow-hidden w-1/2 shrink-0 bg-brand-900 text-white flex-col">
        <div className="flex items-center gap-3 relative z-10">
          <LogoSocialElo size={40} tone="onDark" />
          <span className="text-2xl font-extrabold tracking-tight">
            Social<span className="text-coral-400">Elo</span>
          </span>
        </div>

        <div className="my-auto relative z-10 max-w-[40rem]">
          <span className="inline-block rounded-full bg-coral-500 text-[#3b1408] text-[13px] font-bold tracking-[0.08em] uppercase px-3 py-1.5 mb-[3vh]">
            Para todo o terceiro setor
          </span>
          <h1 className="auth-aside-title font-extrabold tracking-tight mb-[3vh]">
            Gestão que fortalece quem transforma.
          </h1>
          <p className="auth-aside-text text-brand-100 mb-[4vh]">
            ONGs, OSCIPs, OSs, institutos e entidades beneficentes organizam tarefas, finanças, eventos e equipe em
            um só lugar.
          </p>
          <ul className="flex flex-col gap-[1.8vh]">
            {beneficios.map(({ icon: Icon, text }) => (
              <li key={text} className="auth-aside-text flex items-center gap-3">
                <span className="w-9 h-9 rounded-[10px] bg-white/10 flex items-center justify-center shrink-0">
                  <Icon className="w-[18px] h-[18px] text-brand-300" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        {/* A mesma logo do site, grande e quase transparente, ao fundo */}
        <div
          className="absolute -right-[10%] -bottom-[16%] w-[62%] aspect-square opacity-[0.1] pointer-events-none [&>span]:w-full [&>span]:h-full [&_svg]:w-full [&_svg]:h-full"
          aria-hidden="true"
        >
          <LogoSocialElo tone="onDark" />
        </div>
      </aside>

      <main className="auth-main relative flex-1 min-w-0 flex items-center justify-center px-4 py-8 lg:py-0 lg:overflow-y-auto">
        {topRight && <div className="absolute top-4 right-4 md:top-6 md:right-6 z-10">{topRight}</div>}
        {children}
      </main>
    </div>
  );
}

interface AuthCardBodyProps {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  /** Texto/links abaixo do card (ex.: "Lembrou sua senha? Entrar"). */
  footer?: ReactNode;
  /** "form" para o card já ser o formulário (ex.: login). */
  as?: "div" | "form";
  onSubmit?: FormEventHandler<HTMLFormElement>;
}

/** Só o card (logo no celular, título, conteúdo e rodapé), para quem já usa o AuthShell. */
export function AuthCardBody({ title, subtitle, children, footer, as = "div", onSubmit }: AuthCardBodyProps) {
  const cardClass = "auth-card card shadow-[0_12px_40px_rgba(15,61,58,0.08)] flex flex-col";
  const header = (
    <div>
      <h2 className="auth-title font-extrabold tracking-tight text-[var(--text)]">{title}</h2>
      {subtitle && <p className="auth-subtitle text-[var(--muted)] mt-1 leading-relaxed">{subtitle}</p>}
    </div>
  );

  return (
    <div className="auth-wrap">
      <div className="lg:hidden flex justify-center mb-6">
        <LogoSocialElo size={44} withWordmark className="text-[var(--text)]" />
      </div>
      {as === "form" ? (
        <form onSubmit={onSubmit} className={cardClass}>
          {header}
          {children}
        </form>
      ) : (
        <div className={cardClass}>
          {header}
          {children}
        </div>
      )}
      {footer && <div className="auth-footer text-center text-[var(--muted)]">{footer}</div>}
    </div>
  );
}

/** Card padrão das telas públicas, já dentro do AuthShell. */
export function AuthCard({ topRight, ...props }: AuthCardBodyProps & { topRight?: ReactNode }) {
  return (
    <AuthShell topRight={topRight}>
      <AuthCardBody {...props} />
    </AuthShell>
  );
}
