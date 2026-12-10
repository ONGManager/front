import type { ReactNode } from "react";
import LogoSocialElo from "./LogoSocialElo";
import { IconCalendar, IconChart, IconTasks } from "./icons";

const beneficios = [
  { icon: IconTasks, text: "Tarefas da equipe em quadro kanban" },
  { icon: IconChart, text: "Receitas, despesas e relatório em PDF" },
  { icon: IconCalendar, text: "Eventos com página pública de inscrição" },
];

/**
 * Moldura das telas públicas (login, cadastro, recuperação de senha):
 * painel da marca à esquerda (some no celular) e o conteúdo à direita.
 */
export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex bg-[var(--bg)]">
      <aside className="hidden lg:flex relative overflow-hidden w-[53%] max-w-[760px] bg-brand-900 text-white flex-col px-16 py-14">
        <div className="flex items-center gap-3">
          <LogoSocialElo size={40} tone="onDark" />
          <span className="text-2xl font-extrabold tracking-tight">
            Social<span className="text-coral-400">Elo</span>
          </span>
        </div>

        <div className="my-auto relative z-10 max-w-[520px]">
          <span className="inline-block rounded-full bg-coral-500 text-[#3b1408] text-[13px] font-bold tracking-[0.08em] uppercase px-3 py-1.5 mb-6">
            Para todo o terceiro setor
          </span>
          <h1 className="text-[46px] leading-[1.05] font-extrabold tracking-tight mb-6">
            Gestão que fortalece quem transforma.
          </h1>
          <p className="text-[17px] leading-relaxed text-brand-100 mb-8">
            ONGs, OSCIPs, OSs, institutos e entidades beneficentes organizam tarefas, finanças, eventos e equipe em
            um só lugar.
          </p>
          <ul className="flex flex-col gap-3.5">
            {beneficios.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-[16px]">
                <span className="w-9 h-9 rounded-[10px] bg-white/10 flex items-center justify-center shrink-0">
                  <Icon className="w-[18px] h-[18px] text-brand-300" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        {/* Elo decorativo ao fundo */}
        <svg
          viewBox="0 0 64 64"
          className="absolute -right-16 -bottom-20 w-[420px] h-[420px] opacity-[0.12] pointer-events-none"
          aria-hidden="true"
        >
          <g transform="rotate(-30 32 32)" fill="none" stroke="#5eead4" strokeWidth="5">
            <ellipse cx="22" cy="32" rx="15" ry="10" />
            <ellipse cx="42" cy="32" rx="15" ry="10" stroke="#f2734f" />
          </g>
        </svg>
      </aside>

      <main className="flex-1 flex items-center justify-center px-4 py-10">{children}</main>
    </div>
  );
}

interface AuthCardProps {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  /** Texto/links abaixo do card (ex.: "Lembrou sua senha? Entrar"). */
  footer?: ReactNode;
  maxWidth?: number;
}

/** Card padrão das telas públicas, já dentro do AuthShell. */
export function AuthCard({ title, subtitle, children, footer, maxWidth = 420 }: AuthCardProps) {
  return (
    <AuthShell>
      <div className="w-full" style={{ maxWidth }}>
        <div className="lg:hidden flex justify-center mb-6">
          <LogoSocialElo size={44} withWordmark className="text-[var(--text)]" />
        </div>
        <div className="card p-8 md:p-10 shadow-[0_12px_40px_rgba(15,61,58,0.08)] flex flex-col gap-5">
          <div>
            <h2 className="text-[28px] font-extrabold tracking-tight text-[var(--text)]">{title}</h2>
            {subtitle && <p className="text-[15px] text-[var(--muted)] mt-1 leading-relaxed">{subtitle}</p>}
          </div>
          {children}
        </div>
        {footer && <div className="mt-5 text-center text-[14px] text-[var(--muted)]">{footer}</div>}
      </div>
    </AuthShell>
  );
}
