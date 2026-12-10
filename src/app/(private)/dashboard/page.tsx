"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Highcharts from "highcharts";
import HighchartsReact from "highcharts-react-official";
import { toast } from "sonner";
import { getOngApi, getDashboardStatsApi, DashboardStats } from "@/src/services/ongService";
import { getMeApi } from "@/src/services/authService";
import { financialService, type Financial } from "@/src/services/financialService";
import { accessFrom, NO_ACCESS, type RolePermissions } from "@/src/lib/access";
import { getKanbanTasksApi, type KanbanTask } from "@/src/services/kanbanService";
import { getEventsApi, type EventItem } from "@/src/services/eventService";
import PageHeader from "@/src/components/PageHeader";
import { IconClock, IconPlus } from "@/src/components/icons";
import { useTheme } from "@/src/hooks/useTheme";

interface OngInfo {
  id: string;
  name: string;
  userRole: string;
  isSuperAdmin?: boolean;
  isManager?: boolean;
  permissions?: RolePermissions;
}

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
const MESES_LONGOS = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

const brl = (v: number, compact = false) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: compact ? 0 : 2,
    minimumFractionDigits: compact ? 0 : 2,
  }).format(v);

// Cores dos gráficos nos dois temas (protótipo: petróleo/turquesa + coral)
const palette = {
  light: { primary: "#0f766e", coral: "#f2734f", mint: "#99f6e4", neutral: "#c9d3d1", grid: "#e4e9e7", label: "#5b6b67" },
  dark: { primary: "#2dd4bf", coral: "#f2734f", mint: "#115e59", neutral: "#3a4142", grid: "#2b2f30", label: "#a3a8a8" },
};

/** Últimos 6 meses (inclui o atual), do mais antigo para o mais recente. */
function lastSixMonths() {
  const now = new Date();
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
    return { year: d.getFullYear(), month: d.getMonth() };
  });
}

function Sparkline({ values, color }: { values: number[]; color: string }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const points = values
    .map((v, i) => `${(i / (values.length - 1)) * 84},${26 - ((v - min) / range) * 22}`)
    .join(" ");
  return (
    <svg viewBox="0 0 84 28" className="w-[84px] h-7 shrink-0" aria-hidden="true">
      <polyline points={points} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Kpi({ label, value, hint, extra }: { label: string; value: React.ReactNode; hint: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <article className="card px-5 py-[18px] flex flex-col gap-2 min-w-0">
      <span className="text-sm font-semibold text-[var(--muted)]">{label}</span>
      <span className="flex items-center justify-between gap-3">
        <span className="shrink-0 whitespace-nowrap text-[clamp(21px,1.75vw,28px)] leading-none font-extrabold tracking-tight text-[var(--text)]">
          {value}
        </span>
        {extra && <span className="min-w-0 flex justify-end overflow-hidden">{extra}</span>}
      </span>
      <span className="text-[13px] text-[var(--muted)]">{hint}</span>
    </article>
  );
}

function prazoLabel(deadline: string) {
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const d = new Date(deadline);
  d.setHours(0, 0, 0, 0);
  const dias = Math.round((d.getTime() - hoje.getTime()) / 86_400_000);
  if (dias < 0) return { text: dias === -1 ? "venceu ontem" : `atrasada há ${-dias} dias`, late: true };
  if (dias === 0) return { text: "vence hoje", late: true };
  if (dias === 1) return { text: "amanhã", late: true };
  return { text: `em ${dias} dias`, late: false };
}

export default function Dashboard() {
  const router = useRouter();
  const { theme } = useTheme();
  const c = palette[theme];
  const [ong, setOng] = useState<OngInfo | null>(null);
  const [firstName, setFirstName] = useState("");
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [financials, setFinancials] = useState<Financial[]>([]);
  const [tasks, setTasks] = useState<KanbanTask[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const ongId = localStorage.getItem("selectedOngId");
    if (!ongId) {
      router.push("/organizacoes");
      return;
    }

    async function loadData() {
      try {
        const [ongData, statsData, me, fin, taskList, eventList] = await Promise.all([
          getOngApi(ongId!),
          getDashboardStatsApi(ongId!).catch(() => null),
          getMeApi().catch(() => null),
          financialService.list(ongId!, 0, 100, { orderBy: "date", orderDir: "asc" }).catch(() => null),
          getKanbanTasksApi(ongId!).catch(() => []),
          getEventsApi(ongId!).catch(() => []),
        ]);
        setOng(ongData);
        setStats(statsData);
        setFirstName((me?.name ?? "").split(" ")[0]);
        setFinancials(fin?.data ?? []);
        setTasks(taskList);
        setEvents(eventList);
      } catch {
        toast.error("Erro ao carregar dados do dashboard");
        router.push("/organizacoes");
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [router]);

  const months = useMemo(lastSixMonths, []);

  // Receitas e despesas confirmadas por mês, saldo acumulado e despesas por categoria
  const finance = useMemo(() => {
    const receitas = months.map(() => 0);
    const despesas = months.map(() => 0);
    const categorias = new Map<string, number>();
    for (const f of financials) {
      if (f.status !== "confirmado") continue;
      const amount = Number(f.amount);
      if (Number.isNaN(amount)) continue;
      const d = new Date(f.date);
      const idx = months.findIndex((m) => m.year === d.getFullYear() && m.month === d.getMonth());
      if (idx >= 0) (f.type === "receita" ? receitas : despesas)[idx] += amount;
      if (f.type === "despesa") categorias.set(f.category, (categorias.get(f.category) ?? 0) + amount);
    }
    let acc = 0;
    const saldoAcumulado = receitas.map((r, i) => (acc += r - despesas[i]));
    const totalDespesas = [...categorias.values()].reduce((a, b) => a + b, 0);
    const ordenadas = [...categorias.entries()].sort((a, b) => b[1] - a[1]);
    const top = ordenadas.slice(0, 3);
    const outros = ordenadas.slice(3).reduce((a, [, v]) => a + v, 0);
    const fatias = [...top, ...(outros > 0 ? [["outros", outros] as [string, number]] : [])].map(([nome, v]) => ({
      nome: nome.charAt(0).toUpperCase() + nome.slice(1),
      valor: v,
      pct: totalDespesas ? Math.round((v / totalDespesas) * 100) : 0,
    }));
    return { receitas, despesas, saldoAcumulado, fatias, temDados: receitas.some(Boolean) || despesas.some(Boolean) };
  }, [financials, months]);

  const taskStats = useMemo(() => {
    const count = (s: KanbanTask["status"]) => tasks.filter((t) => t.status === s).length;
    const proxima = tasks
      .filter((t) => t.status !== "concluido" && t.deadline)
      .sort((a, b) => new Date(a.deadline!).getTime() - new Date(b.deadline!).getTime())[0];
    return {
      aFazer: count("a_fazer"),
      andamento: count("em_andamento"),
      aprovacao: count("aguardando_aprovacao"),
      concluidas: count("concluido"),
      proxima,
    };
  }, [tasks]);

  // Próximos eventos ativos; se não houver nenhum futuro, mostra os ativos mais recentes
  const eventosCard = useMemo(() => {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const ativos = events
      .filter((e) => e.status === "ativo")
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const futuros = ativos.filter((e) => new Date(e.date) >= hoje);
    return futuros.length
      ? { titulo: "Próximos eventos", lista: futuros.slice(0, 3) }
      : { titulo: "Eventos ativos", lista: ativos.slice(-3).reverse() };
  }, [events]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-80 space-y-3">
        <div className="w-8 h-8 border-3 border-brand-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm text-[var(--muted)]">Carregando métricas da organização...</p>
      </div>
    );
  }

  const hoje = new Date();
  const abertas = (stats?.totalTasks ?? 0) - (stats?.completedTasks ?? 0);
  const totalInscritos = events.filter((e) => e.status === "ativo").reduce((a, e) => a + e.totalGuests, 0);
  const totalStatus = taskStats.aFazer + taskStats.andamento + taskStats.aprovacao + taskStats.concluidas;
  const statusRows = [
    { label: "A fazer", value: taskStats.aFazer, color: c.neutral },
    { label: "Em andamento", value: taskStats.andamento, color: c.coral },
    { label: "Aguardando aprovação", value: taskStats.aprovacao, color: c.mint },
    { label: "Concluídas", value: taskStats.concluidas, color: c.primary },
  ];

  const axisLabel = { style: { color: c.label, fontSize: "13px", fontFamily: "inherit" } };
  const barras: Highcharts.Options = {
    chart: { type: "column", backgroundColor: "transparent", height: 250, style: { fontFamily: "inherit" } },
    title: { text: undefined },
    credits: { enabled: false },
    legend: { enabled: false },
    xAxis: { categories: months.map((m) => MESES[m.month]), lineColor: c.grid, tickLength: 0, labels: axisLabel },
    yAxis: { title: { text: undefined }, gridLineColor: c.grid, labels: { ...axisLabel, formatter() { return `R$ ${Highcharts.numberFormat(Number(this.value), 0, ",", ".")}`; } } },
    tooltip: { shared: true, valueDecimals: 2, valuePrefix: "R$ " },
    plotOptions: { column: { borderRadius: 4, borderWidth: 0, pointPadding: 0.08, groupPadding: 0.22 } },
    series: [
      { type: "column", name: "Receitas", color: c.primary, data: finance.receitas },
      { type: "column", name: "Despesas", color: c.coral, data: finance.despesas },
    ],
  };
  const fatiaCores = [c.primary, c.coral, c.mint, c.neutral];
  const rosca: Highcharts.Options = {
    chart: { type: "pie", backgroundColor: "transparent", height: 140, width: 140, margin: 0, style: { fontFamily: "inherit" } },
    title: { text: undefined },
    credits: { enabled: false },
    tooltip: { pointFormat: "<b>R$ {point.y:,.2f}</b> ({point.percentage:.0f}%)" },
    plotOptions: { pie: { innerSize: "68%", borderWidth: 0, dataLabels: { enabled: false } } },
    series: [{ type: "pie", name: "Despesas", data: finance.fatias.map((f, i) => ({ name: f.nome, y: f.valor, color: fatiaCores[i] })) }],
  };

  // O que o cargo vê (definido pelo gestor em Membros > Permissões)
  const access = ong ? accessFrom(ong) : NO_ACCESS;
  const showFinance = access.permissions.finance !== "none" && !!stats?.financial;
  const showEvents = access.permissions.events !== "none";
  const kpiCols = ["", "xl:grid-cols-1", "xl:grid-cols-2", "xl:grid-cols-3", "xl:grid-cols-4"][
    2 + Number(showFinance) + Number(showEvents)
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={firstName ? `Olá, ${firstName}` : "Dashboard"}
        subtitle={`Resumo de ${ong?.name ?? "sua organização"} em ${MESES_LONGOS[hoje.getMonth()]} de ${hoje.getFullYear()}.`}
        actions={
          access.permissions.tasksManage ? (
            <Link href="/kanban" className="btn-primary">
              <IconPlus className="w-[18px] h-[18px]" />
              Nova tarefa
            </Link>
          ) : undefined
        }
      />

      {/* Indicadores */}
      <section aria-label="Indicadores" className={`grid grid-cols-1 sm:grid-cols-2 ${kpiCols} gap-4`}>
        {showFinance && (
          <Kpi
            label="Saldo em caixa"
            value={
              <span className={(stats?.financial?.balance ?? 0) < 0 ? "text-coral-700 dark:text-coral-400" : ""}>
                {brl(stats?.financial?.balance ?? 0, true)}
              </span>
            }
            hint={`${stats?.financial?.totalTransactions ?? 0} lançamentos`}
            extra={<Sparkline values={finance.saldoAcumulado} color={c.primary} />}
          />
        )}
        <Kpi label="Membros ativos" value={stats?.totalMembers ?? 0} hint="Voluntários e gestores" />
        <Kpi
          label="Tarefas abertas"
          value={abertas}
          hint={`${stats?.completedTasks ?? 0} concluídas de ${stats?.totalTasks ?? 0}`}
          extra={
            taskStats.proxima && prazoLabel(taskStats.proxima.deadline!).late ? (
              <span className="text-[13px] font-bold px-2.5 py-1 rounded-full bg-coral-50 text-coral-700 dark:bg-coral-950 dark:text-coral-300 whitespace-nowrap">
                prazo próximo
              </span>
            ) : undefined
          }
        />
        {showEvents && <Kpi label="Eventos ativos" value={stats?.activeEvents ?? 0} hint={`${totalInscritos} inscritos`} />}
      </section>

      {/* Gráficos financeiros */}
      {showFinance && (
      <section className="grid grid-cols-1 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-4">
        <article className="card p-6 min-w-0">
          <div className="flex items-center justify-between gap-4 mb-2">
            <h2 className="text-[17px] font-bold text-[var(--text)]">Receitas x despesas</h2>
            <span className="flex items-center gap-4 text-[13px] text-[var(--muted)]">
              <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm" style={{ background: c.primary }} />Receitas</span>
              <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm" style={{ background: c.coral }} />Despesas</span>
            </span>
          </div>
          {finance.temDados ? (
            <HighchartsReact highcharts={Highcharts} options={barras} />
          ) : (
            <p className="h-[250px] flex items-center justify-center text-sm text-[var(--muted)]">
              Sem lançamentos confirmados nos últimos 6 meses.
            </p>
          )}
        </article>

        <article className="card p-6 min-w-0">
          <h2 className="text-[17px] font-bold text-[var(--text)] mb-4">Despesas por categoria</h2>
          {finance.fatias.length ? (
            <div className="flex items-center gap-5 flex-wrap">
              <div className="w-[140px] h-[140px] shrink-0">
                <HighchartsReact highcharts={Highcharts} options={rosca} />
              </div>
              <ul className="flex-1 min-w-[120px] flex flex-col gap-2.5">
                {finance.fatias.map((f, i) => (
                  <li key={f.nome} className="flex items-center gap-2 text-sm text-[var(--text)]">
                    <i className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: fatiaCores[i] }} />
                    <span className="flex-1 truncate">{f.nome}</span>
                    <b className="tabular-nums">{f.pct}%</b>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-[var(--muted)]">Nenhuma despesa confirmada.</p>
          )}
        </article>
      </section>
      )}

      {/* Tarefas e eventos */}
      <section className={`grid grid-cols-1 ${showEvents ? "lg:grid-cols-2" : ""} gap-4`}>
        <article className="card p-6 min-w-0 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[17px] font-bold text-[var(--text)]">Tarefas por status</h2>
            <Link href="/kanban" className="text-sm font-semibold text-[var(--accent)] hover:opacity-80">Ver quadro</Link>
          </div>
          <div className="flex h-3 rounded-full overflow-hidden gap-0.5 mb-4 bg-[var(--surface-hover)]">
            {totalStatus > 0 &&
              statusRows.map((s) => s.value > 0 && <span key={s.label} style={{ flex: s.value, background: s.color }} />)}
          </div>
          <ul className="flex flex-col gap-2">
            {statusRows.map((s) => (
              <li key={s.label} className="flex items-center gap-2 text-sm text-[var(--text)]">
                <i className="w-2.5 h-2.5 rounded-sm" style={{ background: s.color }} />
                <span className="flex-1">{s.label}</span>
                <b className="tabular-nums">{s.value}</b>
              </li>
            ))}
          </ul>
          {taskStats.proxima && (() => {
            const p = prazoLabel(taskStats.proxima.deadline!);
            return (
              <div className="mt-auto pt-4 border-t border-[var(--card-border)] flex items-start gap-2 text-sm text-[var(--text)]">
                <IconClock className={`w-4 h-4 mt-0.5 shrink-0 ${p.late ? "text-coral-600" : "text-[var(--muted)]"}`} />
                <span>
                  {taskStats.proxima.title} ·{" "}
                  <b className={p.late ? "text-coral-700 dark:text-coral-400" : "text-[var(--muted)]"}>{p.text}</b>
                </span>
              </div>
            );
          })()}
        </article>

        {showEvents && (
        <article className="card p-6 min-w-0">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[17px] font-bold text-[var(--text)]">{eventosCard.titulo}</h2>
            <Link href="/events" className="text-sm font-semibold text-[var(--accent)] hover:opacity-80">Ver todos</Link>
          </div>
          {eventosCard.lista.length ? (
            <ul className="flex flex-col gap-4">
              {eventosCard.lista.map((e, i) => {
                const d = new Date(e.date);
                const coral = i % 2 === 1;
                return (
                  <li key={e.id} className="flex items-center gap-3.5">
                    <span
                      className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center shrink-0 leading-none
                        ${coral ? "bg-coral-50 text-coral-700 dark:bg-coral-950 dark:text-coral-300" : "bg-brand-50 text-brand-700 dark:bg-brand-900 dark:text-brand-300"}`}
                    >
                      <b className="text-lg">{String(d.getDate()).padStart(2, "0")}</b>
                      <span className="text-[11px] font-bold uppercase">{MESES[d.getMonth()]}</span>
                    </span>
                    <span className="min-w-0 flex flex-col">
                      <span className="text-[15px] font-semibold text-[var(--text)] truncate">{e.title}</span>
                      <span className="text-[13px] text-[var(--muted)]">{e.totalGuests} inscritos</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-[var(--muted)]">Nenhum evento ativo no momento.</p>
          )}
        </article>
        )}
      </section>
    </div>
  );
}
