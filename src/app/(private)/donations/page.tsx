"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import DonationModal from "@/src/components/donations/DonationModal";
import DonorsTab from "@/src/components/donations/DonorsTab";
import Pager from "@/src/components/donations/Pager";
import { donationRef, formatCurrency, formatDate, initialsOf } from "@/src/components/donations/format";
import DateRangeFilter, { THIS_MONTH, dateRangeLabel, dateRangeParams, type DateRangeValue } from "@/src/components/DateRangeFilter";
import { Segmented } from "@/src/components/form";
import { ConfirmModal } from "@/src/components/Modal";
import PageHeader from "@/src/components/PageHeader";
import { IconEdit, IconPlus, IconTrash } from "@/src/components/icons";
import { useOng } from "@/src/hooks/useOng";
import {
  donationService,
  METHOD_LABELS,
  type Donation,
  type DonationStatus,
  type DonationSummary,
} from "@/src/services/donationService";

const TAKE = 20;

const STATUS_BADGE: Record<DonationStatus, { label: string; className: string }> = {
  pendente: { label: "Pendente", className: "bg-coral-50 text-coral-700 dark:bg-coral-950 dark:text-coral-300" },
  aprovada: { label: "Aprovada", className: "bg-brand-50 text-brand-700 dark:bg-brand-900 dark:text-brand-200" },
  recusada: { label: "Recusada", className: "bg-[var(--surface-hover)] text-[var(--muted)]" },
};

/** Ação que pede confirmação antes de executar. */
type Pending = { donation: Donation; action: "recusar" | "estornar" | "excluir" };

const CONFIRM_TEXT: Record<Pending["action"], { title: string; description: string }> = {
  recusar: { title: "Recusar doação", description: "Ela não entra no saldo." },
  estornar: { title: "Estornar doação", description: "A receita sai do financeiro e a doação fica como recusada." },
  excluir: { title: "Excluir doação", description: "Essa ação não pode ser desfeita." },
};

export default function DonationsPage() {
  const { ong, access } = useOng();
  const canManage = access.permissions.donations === "manage";
  const canApprove = access.permissions.finance === "manage";

  const [tab, setTab] = useState<"geral" | "doadores">("geral");
  const [summary, setSummary] = useState<DonationSummary | null>(null);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [total, setTotal] = useState(0);
  const [skip, setSkip] = useState(0);
  const [search, setSearch] = useState("");
  // Período pela data da doação: vale para os cards e para a lista
  const [period, setPeriod] = useState<DateRangeValue>(THIS_MONTH);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Donation | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    try {
      const range = dateRangeParams(period);
      const [page, stats] = await Promise.all([
        donationService.list(ong.id, { skip, take: TAKE, search: search || undefined, ...range }),
        donationService.summary(ong.id, range),
      ]);
      setDonations(page.data);
      setTotal(page.pagination.total);
      setSummary(stats);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao carregar doações");
    } finally {
      setLoading(false);
    }
  }, [ong.id, skip, search, period]);

  // Espera a pessoa parar de digitar antes de buscar
  useEffect(() => {
    const timer = setTimeout(load, 300);
    return () => clearTimeout(timer);
  }, [load]);

  const openModal = (donation: Donation | null) => {
    setEditing(donation);
    setModalOpen(true);
  };

  const run = async (task: () => Promise<unknown>, success: string) => {
    setWorking(true);
    try {
      await task();
      toast.success(success);
      setPending(null);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível concluir");
    } finally {
      setWorking(false);
    }
  };

  const confirmPending = () => {
    if (!pending) return;
    const { donation, action } = pending;
    if (action === "excluir") return run(() => donationService.remove(ong.id, donation.id), "Doação excluída");
    return run(
      () => donationService.setStatus(ong.id, donation.id, "recusada"),
      action === "estornar" ? "Doação estornada" : "Doação recusada",
    );
  };

  const periodLabel = dateRangeLabel(period).toLowerCase();
  const change =
    summary && summary.previousTotal ? Math.round((summary.total / summary.previousTotal - 1) * 100) : null;
  const average = summary && summary.count > 0 ? summary.total / summary.count : 0;

  const cards = [
    {
      label: "Arrecadado",
      value: formatCurrency(summary?.total ?? 0),
      hint: change === null ? `Aprovadas · ${periodLabel}` : `${change >= 0 ? "+" : ""}${change}% sobre o período anterior`,
    },
    { label: "Doadores", value: String(summary?.donors ?? 0), hint: "Sem contar doações anônimas" },
    { label: "Ticket médio", value: formatCurrency(average), hint: `${summary?.count ?? 0} doações aprovadas` },
    { label: "Aguardando aprovação", value: String(summary?.pendingCount ?? 0), hint: "Aprovadas pelo financeiro" },
  ];

  const linkButton = "text-[13px] font-semibold cursor-pointer disabled:opacity-50";
  const iconButton =
    "w-8 h-8 rounded-lg flex items-center justify-center text-[var(--muted)] hover:text-[var(--accent)] cursor-pointer";

  return (
    <div>
      <PageHeader
        title="Doações"
        subtitle="Doadores e doações em um só lugar."
        actions={
          canManage && (
            <button type="button" className="btn-primary" onClick={() => openModal(null)}>
              <IconPlus className="w-[18px] h-[18px]" />
              Registrar doação
            </button>
          )
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          aria-label="Seção de doações"
          value={tab}
          onChange={setTab}
          options={[
            { value: "geral", label: "Visão geral" },
            { value: "doadores", label: "Doadores" },
          ]}
        />
        {tab === "geral" && (
          <DateRangeFilter
            value={period}
            onChange={(value) => {
              setPeriod(value);
              setSkip(0);
            }}
            label="data da doação"
          />
        )}
      </div>

      {tab === "doadores" ? (
        <DonorsTab ongId={ong.id} canManage={canManage} />
      ) : (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {cards.map((card) => (
              <article key={card.label} className="card px-6 py-5 flex flex-col gap-2">
                <span className="text-sm font-semibold text-[var(--muted)]">{card.label}</span>
                <span className="text-[28px] leading-none font-extrabold tracking-tight tabular-nums text-[var(--text)]">
                  {card.value}
                </span>
                <span className="text-[13px] text-[var(--muted)]">{card.hint}</span>
              </article>
            ))}
          </section>

          {summary && summary.methods.length > 0 && (
            <section className="card mt-4 px-6 py-5">
              <h2 className="text-[17px] font-bold text-[var(--text)] mb-3">Formas de pagamento</h2>
              <ul className="flex flex-col gap-2">
                {summary.methods.map((m) => {
                  const share = summary.total ? Math.round((m.total / summary.total) * 100) : 0;
                  return (
                    <li key={m.method} className="flex items-center gap-3 text-[14px] text-[var(--muted)]">
                      <span className="w-28 shrink-0">{METHOD_LABELS[m.method]}</span>
                      <span className="flex-1 h-2 rounded-full bg-[var(--surface-hover)] overflow-hidden">
                        <span className="block h-full bg-brand-600" style={{ width: `${share}%` }} />
                      </span>
                      <span className="w-10 text-right font-bold text-[var(--text)] tabular-nums">{share}%</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section className="card mt-5 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-[var(--card-border)]">
              <h2 className="text-[17px] font-bold text-[var(--text)]">Doações</h2>
              <input
                className="input h-9! w-[260px]! text-sm"
                placeholder="Buscar doador ou ID (#A3F9C2)..."
                aria-label="Buscar por doador ou ID da doação"
                maxLength={120}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setSkip(0);
                }}
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[900px]">
                <thead>
                  <tr className="bg-[var(--table-head)] text-left text-xs font-bold uppercase tracking-[0.06em] text-[var(--muted)]">
                    <th className="px-6 py-3">ID</th>
                    <th className="px-4 py-3">Doador</th>
                    <th className="px-4 py-3">Data</th>
                    <th className="px-4 py-3">Forma</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Valor</th>
                    <th className="px-6 py-3"><span className="sr-only">Ações</span></th>
                  </tr>
                </thead>
                <tbody>
                  {loading || donations.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-10 text-center text-[var(--muted)]">
                        {loading ? "Carregando..." : "Nenhuma doação encontrada."}
                      </td>
                    </tr>
                  ) : (
                    donations.map((donation) => {
                      const name = donation.donor?.name ?? "Anônimo";
                      const badge = STATUS_BADGE[donation.status];
                      return (
                        <tr key={donation.id} className="border-t border-[var(--card-border)] hover:bg-[var(--surface-hover)]">
                          {/* Mesmo código que vai na descrição do lançamento no financeiro */}
                          <td className="px-6 py-3.5 text-[13px] font-semibold tabular-nums text-[var(--muted)] whitespace-nowrap">
                            {donationRef(donation.id)}
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="flex items-center gap-3">
                              <span className="w-9 h-9 shrink-0 rounded-full bg-brand-50 text-brand-700 dark:bg-brand-900 dark:text-brand-200 flex items-center justify-center text-xs font-bold">
                                {initialsOf(name)}
                              </span>
                              <span>
                                <span className="block text-[15px] font-semibold text-[var(--text)]">{name}</span>
                                {(donation.event || donation.notes) && (
                                  <span className="block text-[13px] text-[var(--muted)] truncate max-w-[280px]">
                                    {[donation.event && `Evento: ${donation.event.title}`, donation.notes].filter(Boolean).join(" · ")}
                                  </span>
                                )}
                              </span>
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-[14px] text-[var(--muted)] whitespace-nowrap">{formatDate(donation.date)}</td>
                          <td className="px-4 py-3.5 text-[14px] text-[var(--muted)]">{METHOD_LABELS[donation.method]}</td>
                          <td className="px-4 py-3.5">
                            <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${badge.className}`}>{badge.label}</span>
                          </td>
                          <td className="px-4 py-3.5 text-right text-[15px] font-bold tabular-nums whitespace-nowrap text-brand-700 dark:text-brand-400">
                            {formatCurrency(Number(donation.amount))}
                          </td>
                          <td className="px-6 py-3.5">
                            <div className="flex justify-end items-center gap-2">
                              {canApprove && donation.status === "pendente" && (
                                <>
                                  <button
                                    type="button"
                                    className={`${linkButton} text-brand-700 dark:text-brand-300`}
                                    disabled={working}
                                    onClick={() =>
                                      run(() => donationService.setStatus(ong.id, donation.id, "aprovada"), "Doação aprovada")
                                    }
                                  >
                                    Aprovar
                                  </button>
                                  <button
                                    type="button"
                                    className={`${linkButton} text-coral-700 dark:text-coral-300`}
                                    disabled={working}
                                    onClick={() => setPending({ donation, action: "recusar" })}
                                  >
                                    Recusar
                                  </button>
                                </>
                              )}
                              {canApprove && donation.status === "aprovada" && (
                                <button
                                  type="button"
                                  className={`${linkButton} text-[var(--muted)] hover:text-red-600`}
                                  disabled={working}
                                  onClick={() => setPending({ donation, action: "estornar" })}
                                >
                                  Estornar
                                </button>
                              )}
                              {canManage && donation.status === "pendente" && (
                                <button type="button" className={iconButton} onClick={() => openModal(donation)} aria-label={`Editar doação de ${name}`} title="Editar">
                                  <IconEdit className="w-4 h-4" />
                                </button>
                              )}
                              {canManage && donation.status !== "aprovada" && (
                                <button type="button" className={iconButton} onClick={() => setPending({ donation, action: "excluir" })} aria-label={`Excluir doação de ${name}`} title="Excluir">
                                  <IconTrash className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <Pager skip={skip} take={TAKE} total={total} onChange={setSkip} />
          </section>
        </>
      )}

      <DonationModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={load}
        ongId={ong.id}
        donation={editing}
        needsApproval={!canApprove}
        canSeeEvents={access.permissions.events !== "none"}
        canSeeAccounts={access.permissions.finance !== "none"}
      />

      <ConfirmModal
        open={pending !== null}
        onClose={() => setPending(null)}
        onConfirm={confirmPending}
        title={pending ? CONFIRM_TEXT[pending.action].title : ""}
        description={pending ? CONFIRM_TEXT[pending.action].description : ""}
        itemName={
          pending
            ? `${donationRef(pending.donation.id)} · ${pending.donation.donor?.name ?? "Anônimo"} - ${formatCurrency(Number(pending.donation.amount))}`
            : undefined
        }
        confirmText={pending ? CONFIRM_TEXT[pending.action].title : "Confirmar"}
        loading={working}
      />
    </div>
  );
}
