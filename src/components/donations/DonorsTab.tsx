"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfirmModal } from "@/src/components/Modal";
import { IconEdit, IconPlus, IconTrash } from "@/src/components/icons";
import { donorService, type Donor } from "@/src/services/donationService";
import DonorFormModal from "./DonorFormModal";
import { formatCurrency, formatDate, initialsOf } from "./format";
import Pager from "./Pager";

const TAKE = 20;

export default function DonorsTab({ ongId, canManage }: { ongId: string; canManage: boolean }) {
  const [donors, setDonors] = useState<Donor[]>([]);
  const [total, setTotal] = useState(0);
  const [skip, setSkip] = useState(0);
  const [search, setSearch] = useState("");
  const [documentFilter, setDocumentFilter] = useState("");
  const [loading, setLoading] = useState(true);
  /** "new" = cadastro; um doador = edição; null = fechado */
  const [editing, setEditing] = useState<Donor | "new" | null>(null);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<Donor | null>(null);

  const load = useCallback(async () => {
    try {
      const page = await donorService.list(ongId, {
        skip,
        take: TAKE,
        search: search || undefined,
        // Só dígitos: "123.456" busca "123456"
        document: documentFilter.replace(/\D/g, "") || undefined,
      });
      setDonors(page.data);
      setTotal(page.pagination.total);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao carregar doadores");
    } finally {
      setLoading(false);
    }
  }, [ongId, skip, search, documentFilter]);

  // Espera a pessoa parar de digitar antes de buscar
  useEffect(() => {
    const timer = setTimeout(load, 300);
    return () => clearTimeout(timer);
  }, [load]);

  const handleRemove = async () => {
    if (!removing) return;
    setSaving(true);
    try {
      toast.success((await donorService.remove(ongId, removing.id)).message);
      setRemoving(null);
      load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao excluir doador");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-[var(--card-border)]">
        <h2 className="text-[17px] font-bold text-[var(--text)]">Doadores</h2>
        <div className="flex flex-wrap items-center gap-2">
          <input
            className="input h-9! w-[240px]! text-sm"
            placeholder="Buscar por nome ou e-mail..."
            aria-label="Buscar doador"
            maxLength={120}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setSkip(0);
            }}
          />
          <input
            className="input h-9! w-[170px]! text-sm tabular-nums"
            placeholder="CPF ou CNPJ"
            aria-label="Filtrar por CPF ou CNPJ"
            inputMode="numeric"
            maxLength={18}
            value={documentFilter}
            onChange={(e) => {
              setDocumentFilter(e.target.value);
              setSkip(0);
            }}
          />
          {canManage && (
            <button type="button" className="btn-primary h-9! px-3.5! text-sm" onClick={() => setEditing("new")}>
              <IconPlus className="w-4 h-4" />
              Novo doador
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse min-w-[760px]">
          <thead>
            <tr className="bg-[var(--table-head)] text-left text-xs font-bold uppercase tracking-[0.06em] text-[var(--muted)]">
              <th className="px-6 py-3">Doador</th>
              <th className="px-4 py-3">Contato</th>
              <th className="px-4 py-3">Última doação</th>
              <th className="px-4 py-3 text-right">Total doado</th>
              {canManage && <th className="px-6 py-3 w-[96px]"><span className="sr-only">Ações</span></th>}
            </tr>
          </thead>
          <tbody>
            {loading || donors.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-10 text-center text-[var(--muted)]">
                  {loading ? "Carregando..." : "Nenhum doador encontrado."}
                </td>
              </tr>
            ) : (
              donors.map((donor) => (
                <tr key={donor.id} className="border-t border-[var(--card-border)] hover:bg-[var(--surface-hover)]">
                  <td className="px-6 py-3.5">
                    <span className="flex items-center gap-3">
                      <span className="w-9 h-9 shrink-0 rounded-full bg-brand-50 text-brand-700 dark:bg-brand-900 dark:text-brand-200 flex items-center justify-center text-xs font-bold">
                        {initialsOf(donor.name)}
                      </span>
                      <span>
                        <span className="block text-[15px] font-semibold text-[var(--text)]">{donor.name}</span>
                        <span className="block text-[13px] text-[var(--muted)]">
                          {donor.type === "pj" ? "Pessoa jurídica" : "Pessoa física"}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-[14px] text-[var(--muted)]">{donor.email ?? donor.phone ?? "Sem contato"}</td>
                  <td className="px-4 py-3.5 text-[14px] text-[var(--muted)] whitespace-nowrap">
                    {donor.lastDonationAt ? formatDate(donor.lastDonationAt) : "Ainda não doou"}
                  </td>
                  <td className="px-4 py-3.5 text-right text-[15px] font-bold tabular-nums whitespace-nowrap text-[var(--text)]">
                    {formatCurrency(donor.totalDonated)}
                  </td>
                  {canManage && (
                    <td className="px-6 py-3.5">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setEditing(donor)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--muted)] hover:text-[var(--accent)] cursor-pointer"
                          aria-label={`Editar ${donor.name}`}
                          title="Editar"
                        >
                          <IconEdit className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setRemoving(donor)}
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--muted)] hover:bg-red-500/10 hover:text-red-600 cursor-pointer"
                          aria-label={`Excluir ${donor.name}`}
                          title="Excluir"
                        >
                          <IconTrash className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pager skip={skip} take={TAKE} total={total} onChange={setSkip} />

      <DonorFormModal
        open={editing !== null}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          load();
        }}
        ongId={ongId}
        donor={editing === "new" ? null : editing}
      />

      <ConfirmModal
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={handleRemove}
        title="Excluir doador"
        description="Se houver doações registradas, os dados pessoais são apagados e os valores continuam no histórico. Essa ação não pode ser desfeita."
        itemName={removing?.name}
        confirmText="Excluir"
        loading={saving}
      />
    </section>
  );
}
