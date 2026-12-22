"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Modal, ModalHeader, ModalBody, ModalFooter, ModalButton } from "@/src/components/Modal";
import { Field, Select } from "@/src/components/form";
import { IconEdit, IconPlus, IconTrash } from "@/src/components/icons";
import { formatCurrency, formatMoneyInput, parseMoneyInput } from "@/src/components/donations/format";
import {
  accountService,
  ACCOUNT_TYPE_LABELS,
  type BankAccount,
  type BankAccountInput,
  type BankAccountType,
} from "@/src/services/financialService";

/** Formulário: o saldo inicial fica como texto com máscara até salvar. */
type AccountForm = Omit<BankAccountInput, "initialBalance"> & { initialBalance: string; negative: boolean };

const emptyForm: AccountForm = {
  name: "",
  type: "corrente",
  bankName: "",
  agency: "",
  accountNumber: "",
  pixKey: "",
  initialBalance: "",
  negative: false,
  active: true,
};

const toForm = (a: BankAccount): AccountForm => ({
  name: a.name,
  type: a.type,
  bankName: a.bankName ?? "",
  agency: a.agency ?? "",
  accountNumber: a.accountNumber ?? "",
  pixKey: a.pixKey ?? "",
  initialBalance: formatMoneyInput(String(Math.round(Math.abs(a.initialBalance) * 100))),
  negative: a.initialBalance < 0,
  active: a.active,
});

/**
 * Contas bancárias e caixas da organização, com o saldo de cada uma.
 * Conta com movimentação não pode ser excluída, só arquivada.
 */
export default function AccountManager({
  open,
  onClose,
  ongId,
  accounts,
  canManage,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  ongId: string;
  accounts: BankAccount[];
  canManage: boolean;
  onChanged: () => Promise<void> | void;
}) {
  /** null = lista; "new" = cadastro; uma conta = edição */
  const [editing, setEditing] = useState<BankAccount | "new" | null>(null);
  const [form, setForm] = useState<AccountForm>(emptyForm);
  const [busy, setBusy] = useState<string | null>(null);

  const set = <K extends keyof AccountForm>(key: K, value: AccountForm[K]) => setForm((prev) => ({ ...prev, [key]: value }));

  const openForm = (account: BankAccount | "new") => {
    setForm(account === "new" ? emptyForm : toForm(account));
    setEditing(account);
  };

  /** Executa a ação, recarrega a lista e avisa o resultado. Devolve se deu certo. */
  const run = async (key: string, action: () => Promise<unknown>, success: string) => {
    setBusy(key);
    try {
      await action();
      await onChanged();
      toast.success(success);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar conta");
      return false;
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    if (form.name.trim().length < 2) {
      toast.error("Informe o nome da conta");
      return;
    }
    const { negative, initialBalance, ...rest } = form;
    const value = initialBalance ? parseMoneyInput(initialBalance) : 0;
    const payload: BankAccountInput = { ...rest, initialBalance: negative ? -value : value };
    const ok =
      editing === "new" || editing === null
        ? await run("form", () => accountService.create(ongId, payload), `Conta "${payload.name}" criada`)
        : await run("form", () => accountService.update(ongId, editing.id, payload), "Conta atualizada");
    if (ok) setEditing(null);
  };

  const close = () => {
    setEditing(null);
    onClose();
  };

  const iconBtn =
    "w-8 h-8 rounded-lg flex items-center justify-center text-[var(--muted)] transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed";
  const saving = busy === "form";
  const total = accounts.filter((a) => a.active).reduce((sum, a) => sum + a.balance, 0);

  return (
    <Modal open={open} onClose={close} maxWidth="md" preventClose={saving}>
      <ModalHeader
        title={editing === null ? "Contas" : editing === "new" ? "Nova conta" : "Editar conta"}
        subtitle={
          editing === null
            ? "Contas bancárias e caixas. O saldo soma o inicial e os lançamentos confirmados."
            : "Os dados bancários aparecem só para quem acessa o financeiro."
        }
        iconVariant="brand"
        icon={
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M5 10v8m4-8v8m6-8v8m4-8v8M3 21h18M12 3l9 5H3l9-5z" />
          </svg>
        }
        onClose={close}
        closeDisabled={saving}
      />

      {editing === null ? (
        <ModalBody className="flex flex-col gap-3">
          {canManage && (
            <button type="button" className="btn-secondary h-10! px-3.5! self-start" onClick={() => openForm("new")}>
              <IconPlus className="w-4 h-4" />
              Nova conta
            </button>
          )}

          <ul className="flex flex-col rounded-[14px] border border-[var(--card-border)] divide-y divide-[var(--card-border)] overflow-hidden">
            {accounts.map((a) => (
              <li key={a.id} className="flex items-center gap-2 pl-3.5 pr-2 min-h-[56px] py-2 hover:bg-[var(--surface-hover)] transition-colors">
                <span className="flex-1 min-w-0">
                  <span className="block text-[14px] font-semibold text-[var(--text)] truncate">{a.name}</span>
                  <span className="block text-xs text-[var(--muted)] truncate">
                    {ACCOUNT_TYPE_LABELS[a.type]}
                    {a.bankName && ` · ${a.bankName}`}
                    {!a.active && " · Arquivada"}
                  </span>
                </span>
                <span
                  className={`text-[14px] font-bold tabular-nums whitespace-nowrap ${
                    a.balance < 0 ? "text-coral-700 dark:text-coral-400" : "text-[var(--text)]"
                  }`}
                >
                  {formatCurrency(a.balance)}
                </span>
                {canManage && (
                  <>
                    <button
                      type="button"
                      disabled={busy === a.id}
                      onClick={() =>
                        run(
                          a.id,
                          () => accountService.update(ongId, a.id, { ...toPayload(a), active: !a.active }),
                          a.active ? "Conta arquivada" : "Conta reativada",
                        )
                      }
                      className="h-8 px-2.5 rounded-lg text-[13px] font-semibold text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--accent)] cursor-pointer disabled:opacity-35"
                    >
                      {a.active ? "Arquivar" : "Reativar"}
                    </button>
                    <button
                      type="button"
                      disabled={busy === a.id}
                      onClick={() => openForm(a)}
                      className={`${iconBtn} hover:bg-[var(--card)] hover:text-[var(--accent)]`}
                      aria-label={`Editar ${a.name}`}
                      title="Editar"
                    >
                      <IconEdit className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={a.usage > 0 || busy === a.id}
                      onClick={() => run(a.id, () => accountService.remove(ongId, a.id), `Conta "${a.name}" excluída`)}
                      className={`${iconBtn} hover:bg-red-500/10 hover:text-red-600`}
                      aria-label={`Excluir ${a.name}`}
                      title={a.usage > 0 ? "Tem movimentação: arquive em vez de excluir" : "Excluir"}
                    >
                      <IconTrash className="w-4 h-4" />
                    </button>
                  </>
                )}
              </li>
            ))}
            {accounts.length === 0 && (
              <li className="px-3.5 py-5 text-center text-[13px] text-[var(--muted)]">Nenhuma conta cadastrada ainda.</li>
            )}
          </ul>

          {accounts.length > 0 && (
            <p className="flex justify-between px-1 text-[14px] text-[var(--muted)]">
              <span>Saldo das contas ativas</span>
              <span className="font-bold tabular-nums text-[var(--text)]">{formatCurrency(total)}</span>
            </p>
          )}
        </ModalBody>
      ) : (
        <ModalBody className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Nome" required htmlFor="acc-name" hint="Ex.: Itaú principal, Caixa da sede">
              <input id="acc-name" className="input" maxLength={60} value={form.name} onChange={(e) => set("name", e.target.value)} disabled={saving} />
            </Field>
            <Field label="Tipo" htmlFor="acc-type">
              <Select
                id="acc-type"
                value={form.type}
                onChange={(v) => set("type", v as BankAccountType)}
                disabled={saving}
                options={Object.entries(ACCOUNT_TYPE_LABELS).map(([value, label]) => ({ value, label }))}
              />
            </Field>
            {form.type !== "caixa" && (
              <>
                <Field label="Banco" optional htmlFor="acc-bank">
                  <input id="acc-bank" className="input" maxLength={80} value={form.bankName} onChange={(e) => set("bankName", e.target.value)} disabled={saving} />
                </Field>
                <Field label="Chave PIX" optional htmlFor="acc-pix">
                  <input id="acc-pix" className="input" maxLength={120} value={form.pixKey} onChange={(e) => set("pixKey", e.target.value)} disabled={saving} />
                </Field>
                <Field label="Agência" optional htmlFor="acc-agency">
                  <input id="acc-agency" className="input" maxLength={20} value={form.agency} onChange={(e) => set("agency", e.target.value)} disabled={saving} />
                </Field>
                <Field label="Conta" optional htmlFor="acc-number">
                  <input id="acc-number" className="input" maxLength={30} value={form.accountNumber} onChange={(e) => set("accountNumber", e.target.value)} disabled={saving} />
                </Field>
              </>
            )}
            <Field label="Saldo inicial" optional htmlFor="acc-initial" hint="Quanto havia na conta antes de usar o SocialElo.">
              <span className="relative block">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[var(--muted)] pointer-events-none">
                  {form.negative ? "-R$" : "R$"}
                </span>
                <input
                  id="acc-initial"
                  className="input pl-12 tabular-nums"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={form.initialBalance}
                  onChange={(e) => set("initialBalance", formatMoneyInput(e.target.value))}
                  disabled={saving}
                />
              </span>
            </Field>
            <label className="flex items-center gap-2 self-center mt-5 text-[14px] text-[var(--muted)] cursor-pointer">
              <input type="checkbox" checked={form.negative} onChange={(e) => set("negative", e.target.checked)} disabled={saving} />
              Saldo inicial negativo
            </label>
          </div>
        </ModalBody>
      )}

      <ModalFooter>
        {editing === null ? (
          <ModalButton variant="secondary" onClick={close}>
            Fechar
          </ModalButton>
        ) : (
          <>
            <ModalButton variant="secondary" onClick={() => setEditing(null)} disabled={saving}>
              Voltar
            </ModalButton>
            <ModalButton onClick={save} loading={saving}>
              Salvar
            </ModalButton>
          </>
        )}
      </ModalFooter>
    </Modal>
  );
}

/** A edição manda o formulário inteiro: arquivar reaproveita os dados atuais da conta. */
function toPayload(a: BankAccount): BankAccountInput {
  return {
    name: a.name,
    type: a.type,
    bankName: a.bankName ?? "",
    agency: a.agency ?? "",
    accountNumber: a.accountNumber ?? "",
    pixKey: a.pixKey ?? "",
    initialBalance: a.initialBalance,
    active: a.active,
  };
}
