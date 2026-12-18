"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Modal, ModalHeader, ModalBody, ModalFooter, ModalButton } from "@/src/components/Modal";
import { Spinner } from "@/src/components/form";
import { IconEdit, IconPlus, IconTrash } from "@/src/components/icons";
import { projectService, type Project } from "@/src/services/financialService";

/**
 * Cadastro dos projetos que separam os lançamentos do financeiro.
 * Projeto com lançamentos não pode ser excluído, só arquivado.
 */
export default function ProjectManager({
  open,
  onClose,
  ongId,
  projects,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  ongId: string;
  projects: Project[];
  onChanged: () => Promise<void> | void;
}) {
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  /** Executa a ação, recarrega a lista e avisa o resultado. Devolve se deu certo. */
  const run = async (key: string, action: () => Promise<unknown>, success: string) => {
    setBusy(key);
    try {
      await action();
      await onChanged();
      toast.success(success);
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro ao salvar projeto");
      return false;
    } finally {
      setBusy(null);
    }
  };

  const add = async () => {
    const name = newName.trim();
    if (!name) return;
    if (await run("new", () => projectService.create(ongId, name), `Projeto "${name}" criado`)) setNewName("");
  };

  const saveEdit = async (p: Project) => {
    const name = editName.trim();
    if (!name || name === p.name) {
      setEditingId(null);
      return;
    }
    if (await run(p.id, () => projectService.update(ongId, p.id, { name }), "Projeto renomeado")) setEditingId(null);
  };

  const iconBtn =
    "w-8 h-8 rounded-lg flex items-center justify-center text-[var(--muted)] transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed";

  return (
    <Modal open={open} onClose={onClose} maxWidth="md">
      <ModalHeader
        title="Projetos"
        subtitle="Separe receitas e despesas por projeto. Lançamentos sem projeto ficam em Geral."
        iconVariant="brand"
        icon={
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
          </svg>
        }
        onClose={onClose}
      />
      <ModalBody className="flex flex-col gap-3">
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Ex.: Reforço escolar 2027"
            maxLength={80}
            className="input h-10! text-sm flex-1 min-w-0"
            aria-label="Novo projeto"
          />
          <button type="submit" disabled={!newName.trim() || busy === "new"} className="btn-secondary h-10! px-3.5! shrink-0">
            {busy === "new" ? <Spinner className="w-4 h-4" /> : <IconPlus className="w-4 h-4" />}
            Adicionar
          </button>
        </form>

        <ul className="flex flex-col rounded-[14px] border border-[var(--card-border)] divide-y divide-[var(--card-border)] overflow-hidden">
          {projects.map((p) => {
            const usage = p.usage ?? 0;
            return (
              <li key={p.id} className="flex items-center gap-2 pl-3.5 pr-2 h-[52px] hover:bg-[var(--surface-hover)] transition-colors">
                {editingId === p.id ? (
                  <form
                    className="flex-1 flex items-center gap-1.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveEdit(p);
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
                      maxLength={80}
                      className="input h-9! text-sm flex-1 min-w-0"
                      aria-label="Novo nome do projeto"
                    />
                    <button type="submit" disabled={busy === p.id} className="h-9 px-3 rounded-lg text-[13px] font-semibold bg-brand-600 hover:bg-brand-700 text-white cursor-pointer">
                      {busy === p.id ? <Spinner className="w-4 h-4" /> : "Salvar"}
                    </button>
                  </form>
                ) : (
                  <>
                    <span className="flex-1 min-w-0">
                      <span className="block text-[14px] font-semibold text-[var(--text)] truncate">{p.name}</span>
                      <span className="block text-xs text-[var(--muted)]">
                        {usage > 0 ? `${usage} ${usage === 1 ? "lançamento" : "lançamentos"}` : "Sem lançamentos"}
                        {!p.active && " · Arquivado"}
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={busy === p.id}
                      onClick={() =>
                        run(p.id, () => projectService.update(ongId, p.id, { active: !p.active }), p.active ? "Projeto arquivado" : "Projeto reativado")
                      }
                      className="h-8 px-2.5 rounded-lg text-[13px] font-semibold text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--accent)] cursor-pointer disabled:opacity-35"
                    >
                      {p.active ? "Arquivar" : "Reativar"}
                    </button>
                    <button
                      type="button"
                      disabled={busy === p.id}
                      onClick={() => {
                        setEditingId(p.id);
                        setEditName(p.name);
                      }}
                      className={`${iconBtn} hover:bg-[var(--card)] hover:text-[var(--accent)]`}
                      aria-label={`Renomear ${p.name}`}
                      title="Renomear"
                    >
                      <IconEdit className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={usage > 0 || busy === p.id}
                      onClick={() => run(p.id, () => projectService.remove(ongId, p.id), `Projeto "${p.name}" excluído`)}
                      className={`${iconBtn} hover:bg-red-500/10 hover:text-red-600`}
                      aria-label={`Excluir ${p.name}`}
                      title={usage > 0 ? "Tem lançamentos: arquive em vez de excluir" : "Excluir"}
                    >
                      <IconTrash className="w-4 h-4" />
                    </button>
                  </>
                )}
              </li>
            );
          })}
          {projects.length === 0 && (
            <li className="px-3.5 py-5 text-center text-[13px] text-[var(--muted)]">Nenhum projeto ainda.</li>
          )}
        </ul>
      </ModalBody>
      <ModalFooter>
        <ModalButton variant="secondary" onClick={onClose}>
          Fechar
        </ModalButton>
      </ModalFooter>
    </Modal>
  );
}
