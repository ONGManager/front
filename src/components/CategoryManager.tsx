"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Modal, ModalHeader, ModalBody, ModalFooter, ModalButton } from "@/src/components/Modal";
import { Spinner } from "@/src/components/form";
import { IconEdit, IconPlus, IconTrash } from "@/src/components/icons";
import { categoryService, type Financial, type FinancialCategory } from "@/src/services/financialService";

type Kind = Financial["type"];

const KINDS: { type: Kind; title: string; dot: string; hint: string }[] = [
  { type: "receita", title: "Receitas", dot: "bg-brand-500", hint: "Ex.: Doação, Edital" },
  { type: "despesa", title: "Despesas", dot: "bg-coral-500", hint: "Ex.: Aluguel, Transporte" },
];

/**
 * Cadastro das categorias do financeiro (por tipo).
 * Categoria em uso não pode ser excluída; renomear atualiza os lançamentos.
 */
export default function CategoryManager({
  open,
  onClose,
  ongId,
  categories,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  ongId: string;
  categories: FinancialCategory[];
  onChanged: () => Promise<void> | void;
}) {
  const [newName, setNewName] = useState<Record<Kind, string>>({ receita: "", despesa: "" });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const add = async (type: Kind) => {
    const name = newName[type].trim();
    if (!name) return;
    setBusy(`new-${type}`);
    try {
      await categoryService.create(ongId, type, name);
      setNewName((p) => ({ ...p, [type]: "" }));
      await onChanged();
      toast.success(`Categoria "${name}" criada`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao criar categoria");
    } finally {
      setBusy(null);
    }
  };

  const startEdit = (c: FinancialCategory) => {
    setEditingId(c.id);
    setEditName(c.name);
  };

  const saveEdit = async (c: FinancialCategory) => {
    const name = editName.trim();
    if (!name || name === c.name) {
      setEditingId(null);
      return;
    }
    setBusy(c.id);
    try {
      await categoryService.rename(ongId, c.id, name);
      setEditingId(null);
      await onChanged();
      toast.success("Categoria renomeada");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao renomear categoria");
    } finally {
      setBusy(null);
    }
  };

  const remove = async (c: FinancialCategory) => {
    setBusy(c.id);
    try {
      await categoryService.remove(ongId, c.id);
      await onChanged();
      toast.success(`Categoria "${c.name}" excluída`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao excluir categoria");
    } finally {
      setBusy(null);
    }
  };

  const iconBtn =
    "w-8 h-8 rounded-lg flex items-center justify-center text-[var(--muted)] transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed";

  return (
    <Modal open={open} onClose={onClose} maxWidth="md">
      <ModalHeader
        title="Categorias"
        subtitle="Organize receitas e despesas. Renomear atualiza os lançamentos que já usam a categoria."
        iconVariant="brand"
        icon={
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5a1.99 1.99 0 011.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
          </svg>
        }
        onClose={onClose}
      />
      <ModalBody className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {KINDS.map((k) => {
          const list = categories.filter((c) => c.type === k.type);
          return (
            <section key={k.type} className="flex flex-col min-w-0">
              <h3 className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-wide text-[var(--muted)] mb-2.5">
                <span className={`w-2.5 h-2.5 rounded-full ${k.dot}`} aria-hidden="true" />
                {k.title}
                <span className="ml-auto font-semibold normal-case tracking-normal">{list.length}</span>
              </h3>

              <ul className="flex flex-col rounded-[14px] border border-[var(--card-border)] divide-y divide-[var(--card-border)] overflow-hidden">
                {list.map((c) => {
                  const inUse = (c.usage ?? 0) > 0;
                  const editing = editingId === c.id;
                  return (
                    <li key={c.id} className="group flex items-center gap-2 pl-3.5 pr-2 h-[52px] hover:bg-[var(--surface-hover)] transition-colors">
                      {editing ? (
                        <form
                          className="flex-1 flex items-center gap-1.5"
                          onSubmit={(e) => {
                            e.preventDefault();
                            saveEdit(c);
                          }}
                        >
                          <input
                            autoFocus
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Escape") {
                                e.stopPropagation();
                                setEditingId(null);
                              }
                            }}
                            maxLength={60}
                            className="input h-9! text-sm flex-1 min-w-0"
                            aria-label="Novo nome da categoria"
                          />
                          <button type="submit" disabled={busy === c.id} className="h-9 px-3 rounded-lg text-[13px] font-semibold bg-brand-600 hover:bg-brand-700 text-white cursor-pointer">
                            {busy === c.id ? <Spinner className="w-4 h-4" /> : "Salvar"}
                          </button>
                        </form>
                      ) : (
                        <>
                          <span className="flex-1 min-w-0">
                            <span className="block text-[14px] font-semibold text-[var(--text)] truncate">{c.name}</span>
                            <span className="block text-xs text-[var(--muted)]">
                              {inUse ? `${c.usage} ${c.usage === 1 ? "lançamento" : "lançamentos"}` : "Sem lançamentos"}
                            </span>
                          </span>
                          {busy === c.id ? (
                            <Spinner className="w-4 h-4 text-[var(--accent)] mr-2" />
                          ) : (
                            <span className="flex gap-0.5 opacity-70 group-hover:opacity-100 transition-opacity">
                              <button
                                type="button"
                                onClick={() => startEdit(c)}
                                className={`${iconBtn} hover:bg-[var(--card)] hover:text-[var(--accent)]`}
                                aria-label={`Renomear ${c.name}`}
                                title="Renomear"
                              >
                                <IconEdit className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => remove(c)}
                                disabled={inUse}
                                className={`${iconBtn} hover:bg-red-500/10 hover:text-red-600`}
                                aria-label={`Excluir ${c.name}`}
                                title={inUse ? "Em uso: mova os lançamentos para outra categoria antes de excluir" : "Excluir"}
                              >
                                <IconTrash className="w-4 h-4" />
                              </button>
                            </span>
                          )}
                        </>
                      )}
                    </li>
                  );
                })}
                {list.length === 0 && (
                  <li className="px-3.5 py-5 text-center text-[13px] text-[var(--muted)]">Nenhuma categoria ainda.</li>
                )}
              </ul>

              <form
                className="flex items-center gap-2 mt-2.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  add(k.type);
                }}
              >
                <input
                  value={newName[k.type]}
                  onChange={(e) => setNewName((p) => ({ ...p, [k.type]: e.target.value }))}
                  placeholder={k.hint}
                  maxLength={60}
                  className="input h-10! text-sm flex-1 min-w-0"
                  aria-label={`Nova categoria de ${k.title.toLowerCase()}`}
                />
                <button
                  type="submit"
                  disabled={!newName[k.type].trim() || busy === `new-${k.type}`}
                  className="btn-secondary h-10! px-3.5! shrink-0"
                >
                  {busy === `new-${k.type}` ? <Spinner className="w-4 h-4" /> : <IconPlus className="w-4 h-4" />}
                  Adicionar
                </button>
              </form>
            </section>
          );
        })}
      </ModalBody>
      <ModalFooter>
        <ModalButton variant="secondary" onClick={onClose}>
          Fechar
        </ModalButton>
      </ModalFooter>
    </Modal>
  );
}
