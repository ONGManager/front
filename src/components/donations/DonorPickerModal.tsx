"use client";

import { useEffect, useState } from "react";
import { Modal, ModalBody, ModalButton, ModalFooter, ModalHeader } from "@/src/components/Modal";
import { Spinner } from "@/src/components/form";
import { donorService, type Donor } from "@/src/services/donationService";
import { initialsOf } from "./format";

const TAKE = 20;

interface DonorPickerModalProps {
  open: boolean;
  onClose: () => void;
  onPick: (donor: Donor) => void;
  ongId: string;
}

/** Busca de doador por nome ou CPF/CNPJ: em organização grande, o dropdown fica longo demais. */
export default function DonorPickerModal({ open, onClose, onPick, ongId }: DonorPickerModalProps) {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<Donor[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) setSearch("");
  }, [open]);

  // Espera a pessoa parar de digitar antes de buscar
  useEffect(() => {
    if (!open) return;
    const term = search.trim();
    // Só números (com ou sem máscara) = busca por documento
    const isDocument = /^[\d.\-/\s]+$/.test(term) && /\d/.test(term);
    let cancelled = false;
    setLoading(true);
    const timer = setTimeout(() => {
      donorService
        .list(ongId, {
          take: TAKE,
          ...(isDocument ? { document: term.replace(/\D/g, "") } : { search: term || undefined }),
        })
        .then((page) => {
          if (cancelled) return;
          setResults(page.data);
          setTotal(page.pagination.total);
          setError("");
        })
        .catch((e: Error) => !cancelled && setError(e.message))
        .finally(() => !cancelled && setLoading(false));
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, search, ongId]);

  return (
    <Modal open={open} onClose={onClose} maxWidth="md">
      <ModalHeader title="Buscar doador" subtitle="Digite o nome ou o CPF/CNPJ." onClose={onClose} />
      <ModalBody className="flex flex-col gap-3">
        <input
          autoFocus
          className="input"
          placeholder="Ex.: Maria ou 123.456.789-00"
          aria-label="Buscar doador por nome ou CPF/CNPJ"
          maxLength={120}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <ul className="flex flex-col rounded-[14px] border border-[var(--card-border)] divide-y divide-[var(--card-border)] overflow-hidden max-h-[360px] overflow-y-auto">
          {loading && results.length === 0 ? (
            <li className="px-3.5 py-5 flex justify-center text-[var(--muted)]">
              <Spinner className="w-5 h-5" />
            </li>
          ) : error ? (
            <li className="px-3.5 py-5 text-center text-[13px] text-red-600">{error}</li>
          ) : results.length === 0 ? (
            <li className="px-3.5 py-5 text-center text-[13px] text-[var(--muted)]">Nenhum doador encontrado.</li>
          ) : (
            results.map((donor) => (
              <li key={donor.id}>
                <button
                  type="button"
                  onClick={() => onPick(donor)}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-[var(--surface-hover)] cursor-pointer"
                >
                  <span className="w-8 h-8 shrink-0 rounded-full bg-brand-50 text-brand-700 dark:bg-brand-900 dark:text-brand-200 flex items-center justify-center text-xs font-bold">
                    {initialsOf(donor.name)}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[14px] font-semibold text-[var(--text)] truncate">{donor.name}</span>
                    <span className="block text-xs text-[var(--muted)] truncate">
                      {[donor.document, donor.email].filter(Boolean).join(" · ") ||
                        (donor.type === "pj" ? "Pessoa jurídica" : "Pessoa física")}
                    </span>
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
        {total > results.length && (
          <p className="text-xs text-[var(--muted)]">
            Mostrando {results.length} de {total}. Refine a busca para achar mais rápido.
          </p>
        )}
      </ModalBody>
      <ModalFooter>
        <ModalButton variant="secondary" onClick={onClose}>
          Fechar
        </ModalButton>
      </ModalFooter>
    </Modal>
  );
}
