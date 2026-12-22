"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Field, Select } from "@/src/components/form";
import { Modal, ModalBody, ModalButton, ModalFooter, ModalHeader } from "@/src/components/Modal";
import { donorService, type Donor, type DonorInput, type DonorType } from "@/src/services/donationService";

const emptyForm: DonorInput = { name: "", type: "pf", document: "", email: "", phone: "", notes: "" };

interface DonorFormModalProps {
  open: boolean;
  onClose: () => void;
  /** Recebe o doador salvo (a tela de doação usa para já deixá-lo selecionado) */
  onSaved: (donor: Donor) => void;
  ongId: string;
  /** null = novo doador */
  donor: Donor | null;
}

/** Cadastro e edição de doador. Usado na aba Doadores e no registro de doação. */
export default function DonorFormModal({ open, onClose, onSaved, ongId, donor }: DonorFormModalProps) {
  const [form, setForm] = useState<DonorInput>(emptyForm);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      donor
        ? {
            name: donor.name,
            type: donor.type,
            document: donor.document ?? "",
            email: donor.email ?? "",
            phone: donor.phone ?? "",
            notes: donor.notes ?? "",
          }
        : emptyForm,
    );
  }, [open, donor]);

  const set = <K extends keyof DonorInput>(key: K, value: DonorInput[K]) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async () => {
    if (form.name.trim().length < 2) {
      toast.error("Informe o nome do doador");
      return;
    }
    setSaving(true);
    try {
      const saved = donor ? await donorService.update(ongId, donor.id, form) : await donorService.create(ongId, form);
      toast.success("Doador salvo!");
      onSaved(saved);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao salvar doador");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} preventClose={saving}>
      <ModalHeader
        title={donor ? "Editar doador" : "Novo doador"}
        subtitle="Peça só o que for necessário (LGPD)."
        onClose={onClose}
        closeDisabled={saving}
      />
      <ModalBody className="flex flex-col gap-4">
        <Field label="Nome" required htmlFor="donor-name">
          <input id="donor-name" className="input" maxLength={120} value={form.name} onChange={(e) => set("name", e.target.value)} disabled={saving} />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Tipo" htmlFor="donor-type">
            <Select
              id="donor-type"
              value={form.type}
              onChange={(v) => set("type", v as DonorType)}
              disabled={saving}
              options={[
                { value: "pf", label: "Pessoa física" },
                { value: "pj", label: "Pessoa jurídica" },
              ]}
            />
          </Field>
          <Field label={form.type === "pj" ? "CNPJ" : "CPF"} optional htmlFor="donor-document">
            <input id="donor-document" className="input" maxLength={18} value={form.document} onChange={(e) => set("document", e.target.value)} disabled={saving} />
          </Field>
          <Field label="E-mail" optional htmlFor="donor-email">
            <input id="donor-email" type="email" className="input" value={form.email} onChange={(e) => set("email", e.target.value)} disabled={saving} />
          </Field>
          <Field label="Telefone" optional htmlFor="donor-phone">
            <input id="donor-phone" type="tel" className="input" maxLength={20} value={form.phone} onChange={(e) => set("phone", e.target.value)} disabled={saving} />
          </Field>
        </div>
        <Field label="Observações" optional htmlFor="donor-notes">
          <textarea id="donor-notes" className="input" rows={3} maxLength={1000} value={form.notes} onChange={(e) => set("notes", e.target.value)} disabled={saving} />
        </Field>
      </ModalBody>
      <ModalFooter>
        <ModalButton variant="secondary" onClick={onClose} disabled={saving}>
          Cancelar
        </ModalButton>
        <ModalButton onClick={handleSubmit} loading={saving}>
          Salvar
        </ModalButton>
      </ModalFooter>
    </Modal>
  );
}
