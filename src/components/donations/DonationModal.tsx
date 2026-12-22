"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { DatePicker, Field, Select } from "@/src/components/form";
import { Modal, ModalBody, ModalButton, ModalFooter, ModalHeader } from "@/src/components/Modal";
import { IconPlus, IconSearch } from "@/src/components/icons";
import { getEventsApi, type EventItem } from "@/src/services/eventService";
import { accountService, type BankAccount } from "@/src/services/financialService";
import {
  donationService,
  donorService,
  METHOD_LABELS,
  type Donation,
  type DonationMethod,
  type Donor,
} from "@/src/services/donationService";
import DonorFormModal from "./DonorFormModal";
import DonorPickerModal from "./DonorPickerModal";
import { formatMoneyInput, parseMoneyInput, toLocalDateInput } from "./format";

interface DonationModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  ongId: string;
  /** null = nova doação */
  donation: Donation | null;
  /** Quem não gerencia o financeiro registra como pendente */
  needsApproval: boolean;
  /** O cargo vê eventos (para vincular a doação a um evento) */
  canSeeEvents: boolean;
  /** O cargo vê o financeiro (as contas ficam lá) */
  canSeeAccounts: boolean;
}

/** Sub-tela aberta por cima do registro: o formulário da doação fica guardado enquanto isso. */
type SubModal = "new-donor" | "search-donor" | null;

const emptyForm = () => ({
  donorId: "",
  eventId: "",
  accountId: "",
  amount: "",
  date: toLocalDateInput(),
  method: "pix" as DonationMethod,
  notes: "",
});

export default function DonationModal({
  open,
  onClose,
  onSaved,
  ongId,
  donation,
  needsApproval,
  canSeeEvents,
  canSeeAccounts,
}: DonationModalProps) {
  const [form, setForm] = useState(emptyForm);
  const [donors, setDonors] = useState<Donor[]>([]);
  /** Doadores escolhidos pela busca ou recém-cadastrados que não estão entre os 100 primeiros */
  const [extraDonors, setExtraDonors] = useState<{ id: string; name: string }[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [sub, setSub] = useState<SubModal>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      donation
        ? {
            donorId: donation.donorId ?? "",
            eventId: donation.eventId ?? "",
            accountId: donation.accountId ?? "",
            amount: formatMoneyInput(String(Math.round(Number(donation.amount) * 100))),
            date: toLocalDateInput(donation.date),
            method: donation.method,
            notes: donation.notes ?? "",
          }
        : emptyForm(),
    );
    setSub(null);
    setExtraDonors(donation?.donor ? [donation.donor] : []);
    donorService
      .list(ongId, { take: 100 })
      .then((page) => setDonors(page.data))
      .catch((error: Error) => toast.error(error.message));
    if (canSeeEvents) {
      getEventsApi(ongId)
        .then(setEvents)
        .catch((error: Error) => toast.error(error.message));
    }
    if (canSeeAccounts) {
      accountService
        .list(ongId)
        .then((list) => {
          setAccounts(list);
          // Doação nova com uma única conta ativa: já vem escolhida
          const active = list.filter((a) => a.active);
          if (!donation && active.length === 1) setForm((prev) => ({ ...prev, accountId: active[0].id }));
        })
        .catch((error: Error) => toast.error(error.message));
    }
  }, [open, donation, ongId, canSeeEvents, canSeeAccounts]);

  /** Volta da busca ou do cadastro com o doador já selecionado. */
  const pickDonor = (donor: { id: string; name: string }) => {
    setExtraDonors((prev) => (prev.some((d) => d.id === donor.id) ? prev : [...prev, donor]));
    setForm((prev) => ({ ...prev, donorId: donor.id }));
    setSub(null);
  };

  const set = <K extends keyof ReturnType<typeof emptyForm>>(key: K, value: ReturnType<typeof emptyForm>[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async () => {
    const amount = parseMoneyInput(form.amount);
    if (!(amount > 0)) {
      toast.error("Valor deve ser maior que zero");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        donorId: form.donorId || null,
        eventId: form.eventId || null,
        accountId: form.accountId || null,
        amount,
        method: form.method,
        notes: form.notes,
        // Meio-dia local evita que a data volte um dia ao converter para UTC
        date: new Date(`${form.date}T12:00:00`).toISOString(),
      };
      if (donation) {
        await donationService.update(ongId, donation.id, payload);
        toast.success("Doação atualizada!");
      } else {
        await donationService.create(ongId, payload);
        toast.success(needsApproval ? "Doação enviada para aprovação do financeiro" : "Doação registrada!");
      }
      onSaved();
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao salvar doação");
    } finally {
      setSaving(false);
    }
  };

  // Doador já escolhido que ficou fora dos 100 primeiros continua aparecendo
  const missing = extraDonors.filter((extra) => !donors.some((d) => d.id === extra.id));
  // Evento: os ativos, mais o que já está na doação (pode ter sido encerrado)
  const eventOptions = events
    .filter((e) => e.status === "ativo" || e.id === form.eventId)
    .map((e) => ({ value: e.id, label: e.title }));
  if (donation?.event && !eventOptions.some((e) => e.value === donation.event?.id)) {
    eventOptions.push({ value: donation.event.id, label: donation.event.title });
  }
  const iconButton =
    "w-[46px] h-[46px] shrink-0 rounded-[12px] border border-[var(--input-border)] bg-[var(--input)] flex items-center justify-center text-[var(--muted)] hover:border-[var(--input-ring)] hover:text-[var(--accent)] transition-colors cursor-pointer disabled:opacity-50";

  return (
    <>
    <Modal open={open && sub === null} onClose={onClose} preventClose={saving}>
      <ModalHeader
        title={donation ? "Editar doação" : "Registrar doação"}
        subtitle={
          needsApproval
            ? "Ela entra no saldo depois que o financeiro aprovar."
            : "Ela entra no financeiro como receita confirmada."
        }
        onClose={onClose}
        closeDisabled={saving}
      />
      <ModalBody className="flex flex-col gap-5">
        <Field label="Doador" htmlFor="don-donor">
          <span className="flex items-center gap-2">
            <span className="flex-1 min-w-0">
              <Select
                id="don-donor"
                value={form.donorId}
                onChange={(v) => set("donorId", v)}
                disabled={saving}
                options={[
                  { value: "", label: "Anônimo" },
                  ...[...missing, ...donors].map((d) => ({ value: d.id, label: d.name })),
                ]}
              />
            </span>
            <button
              type="button"
              className={iconButton}
              onClick={() => setSub("search-donor")}
              disabled={saving}
              aria-label="Buscar doador por nome ou CPF/CNPJ"
              title="Buscar doador"
            >
              <IconSearch className="w-[18px] h-[18px]" />
            </button>
            <button
              type="button"
              className={iconButton}
              onClick={() => setSub("new-donor")}
              disabled={saving}
              aria-label="Cadastrar novo doador"
              title="Novo doador"
            >
              <IconPlus className="w-[18px] h-[18px]" />
            </button>
          </span>
        </Field>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Valor" required htmlFor="don-amount">
            <span className="relative block">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[var(--muted)] pointer-events-none">
                R$
              </span>
              <input
                id="don-amount"
                className="input pl-10 tabular-nums"
                inputMode="decimal"
                placeholder="0,00"
                value={form.amount}
                onChange={(e) => set("amount", formatMoneyInput(e.target.value))}
                disabled={saving}
              />
            </span>
          </Field>
          <Field label="Data" required htmlFor="don-date">
            <DatePicker id="don-date" value={form.date} onChange={(v) => set("date", v)} disabled={saving} />
          </Field>
          <Field label="Forma de pagamento" required htmlFor="don-method">
            <Select
              id="don-method"
              value={form.method}
              onChange={(v) => set("method", v as DonationMethod)}
              disabled={saving}
              options={Object.entries(METHOD_LABELS).map(([value, label]) => ({ value, label }))}
            />
          </Field>
          {canSeeAccounts && (
            <Field label="Conta que recebeu" optional htmlFor="don-account">
              <Select
                id="don-account"
                value={form.accountId}
                onChange={(v) => set("accountId", v)}
                disabled={saving}
                options={[
                  { value: "", label: "Sem conta definida" },
                  ...accounts
                    .filter((a) => a.active || a.id === form.accountId)
                    .map((a) => ({ value: a.id, label: a.active ? a.name : `${a.name} (arquivada)` })),
                ]}
              />
            </Field>
          )}
        </div>

        {canSeeEvents && (
          <Field label="Evento" optional htmlFor="don-event" hint="Doação arrecadada em um evento da organização.">
            <Select
              id="don-event"
              value={form.eventId}
              onChange={(v) => set("eventId", v)}
              disabled={saving}
              options={[
                { value: "", label: "Nenhum evento" },
                ...eventOptions,
              ]}
            />
          </Field>
        )}

        <Field label="Observações" optional htmlFor="don-notes">
          <textarea
            id="don-notes"
            className="input"
            rows={3}
            maxLength={1000}
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            disabled={saving}
          />
        </Field>
      </ModalBody>
      <ModalFooter>
        <ModalButton variant="secondary" onClick={onClose} disabled={saving}>
          Cancelar
        </ModalButton>
        <ModalButton onClick={handleSubmit} loading={saving}>
          {donation ? "Salvar alterações" : "Registrar doação"}
        </ModalButton>
      </ModalFooter>
    </Modal>

    <DonorFormModal
      open={open && sub === "new-donor"}
      onClose={() => setSub(null)}
      onSaved={pickDonor}
      ongId={ongId}
      donor={null}
    />
    <DonorPickerModal
      open={open && sub === "search-donor"}
      onClose={() => setSub(null)}
      onPick={pickDonor}
      ongId={ongId}
    />
    </>
  );
}
