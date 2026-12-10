"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AuthShell from "@/src/components/AuthShell";
import LogoSocialElo from "@/src/components/LogoSocialElo";
import { IconBuilding, IconPlus } from "@/src/components/icons";
import { getMyOngsApi, createOngApi } from "../../../services/ongService";
import { toast } from "sonner";
import { aplicarMascaraCNPJ } from "@/schema";
import {
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalButton,
} from "../../../components/Modal";

interface Ong {
  id: string;
  name: string;
  description?: string;
  role: string;
}

export default function OngSelector() {
  const router = useRouter();
  const [ongs, setOngs] = useState<Ong[]>([]);
  const [selectedOng, setSelectedOng] = useState("");
  const [loading, setLoading] = useState(true);

  // Modal de Criação de organização
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [nomeOng, setNomeOng] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [descricao, setDescricao] = useState("");

  const fetchOngs = async () => {
    try {
      setLoading(true);
      const data = await getMyOngsApi();
      setOngs(data);
      if (data.length === 1) {
        setSelectedOng(data[0].id);
      }
    } catch {
      toast.error("Erro ao carregar organizações");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOngs();
  }, []);

  const handleEnter = () => {
    if (!selectedOng) {
      toast.error("Selecione uma organização");
      return;
    }
    localStorage.setItem("selectedOngId", selectedOng);
    router.push("/dashboard");
  };

  const handleCnpjChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "");
    if (raw.length <= 14) {
      setCnpj(aplicarMascaraCNPJ(raw));
    }
  };

  const handleCreateOng = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nomeOng.trim()) {
      toast.error("O nome da organização é obrigatório");
      return;
    }

    try {
      setCreateLoading(true);
      const cleanCnpj = cnpj.replace(/\D/g, "");
      const newOng = await createOngApi(
        nomeOng.trim(),
        descricao.trim() || undefined,
        cleanCnpj || undefined
      );

      toast.success(`Organização "${newOng.name}" criada com sucesso!`);
      localStorage.setItem("selectedOngId", newOng.id);
      setIsModalOpen(false);
      router.push("/dashboard");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Erro ao criar organização");
    } finally {
      setCreateLoading(false);
    }
  };

  const roleLabel = (role: string) =>
    role === "admin" ? "Administrador" : role === "finance_manager" ? "Gestor Financeiro" : "Voluntário";

  const initials = (name: string) =>
    name
      .split(" ")
      .filter((w) => w.length > 2)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("") || name.slice(0, 2).toUpperCase();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-[var(--muted)] font-medium animate-pulse">Carregando suas organizações...</p>
      </div>
    );
  }

  return (
    <AuthShell>
      <div className="w-full max-w-[460px]">
        <div className="lg:hidden flex justify-center mb-6">
          <LogoSocialElo size={44} withWordmark className="text-[var(--text)]" />
        </div>

        <div className="card p-8 md:p-10 shadow-[0_12px_40px_rgba(15,61,58,0.08)] flex flex-col gap-5">
          <div>
            <h2 className="text-[28px] font-extrabold tracking-tight text-[var(--text)]">Escolha a organização</h2>
            <p className="text-[15px] text-[var(--muted)] mt-1">
              {ongs.length === 0
                ? "Você ainda não faz parte de nenhuma organização."
                : "Selecione qual você quer gerenciar agora."}
            </p>
          </div>

          {ongs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--card-border)] p-6 text-center">
              <span className="w-12 h-12 rounded-xl bg-brand-50 dark:bg-brand-950/40 text-brand-600 dark:text-brand-400 mx-auto flex items-center justify-center mb-3">
                <IconBuilding className="w-6 h-6" />
              </span>
              <p className="text-[var(--text)] font-semibold mb-1">Nenhuma organização vinculada</p>
              <p className="text-[var(--muted)] text-sm">
                Crie a sua primeira organização ou peça um convite à sua equipe.
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2.5 max-h-[340px] overflow-y-auto -mx-1 px-1">
              {ongs.map((ong) => {
                const active = selectedOng === ong.id;
                return (
                  <li key={ong.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedOng(ong.id)}
                      onDoubleClick={() => {
                        setSelectedOng(ong.id);
                        localStorage.setItem("selectedOngId", ong.id);
                        router.push("/dashboard");
                      }}
                      className={`w-full flex items-center gap-3.5 p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                        active
                          ? "border-brand-500 bg-brand-50 dark:bg-brand-950/30 ring-2 ring-brand-500/20"
                          : "border-[var(--card-border)] hover:border-brand-300 hover:bg-[var(--surface-hover)]"
                      }`}
                    >
                      <span className="w-11 h-11 rounded-xl bg-coral-500 text-white font-extrabold text-sm flex items-center justify-center shrink-0">
                        {initials(ong.name)}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block font-bold text-[var(--text)] truncate">{ong.name}</span>
                        <span className="block text-[13px] text-[var(--muted)]">{roleLabel(ong.role)}</span>
                      </span>
                      <span
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          active ? "border-brand-600 dark:border-brand-400" : "border-[var(--card-border)]"
                        }`}
                      >
                        {active && <span className="w-2.5 h-2.5 rounded-full bg-brand-600 dark:bg-brand-400" />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {ongs.length > 0 && (
            <button
              type="button"
              onClick={handleEnter}
              disabled={!selectedOng}
              className="btn-primary w-full h-[50px] text-base"
            >
              Acessar painel
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className={`${ongs.length === 0 ? "btn-primary" : "btn-secondary"} w-full h-[50px] text-[15px]`}
          >
            <IconPlus className="w-[18px] h-[18px]" />
            {ongs.length === 0 ? "Criar minha organização" : "Cadastrar nova organização"}
          </button>
        </div>
      </div>

      {/* Modal de Criação de organização Padronizado */}
      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        maxWidth="sm"
        preventClose={createLoading}
      >
        <form onSubmit={handleCreateOng} className="flex flex-col">
          <ModalHeader
            title="Criar Nova Organização"
            subtitle="Cadastre uma nova organização sob sua administração."
            iconVariant="brand"
            icon={
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                />
              </svg>
            }
            onClose={() => setIsModalOpen(false)}
            closeDisabled={createLoading}
          />

          <ModalBody className="flex flex-col gap-5 *:shrink-0">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--muted)] mb-1.5">
                Nome da organização <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Associação Esperança Viva"
                value={nomeOng}
                onChange={(e) => setNomeOng(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--input)] border border-[var(--input-border)] text-[var(--text)] text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 transition-all shadow-2xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--muted)] mb-1.5">
                CNPJ <span className="text-xs font-normal lowercase text-[var(--muted)]/70">(opcional)</span>
              </label>
              <input
                type="text"
                placeholder="00.000.000/0000-00"
                value={cnpj}
                onChange={handleCnpjChange}
                maxLength={18}
                className="w-full h-11 px-3.5 rounded-xl bg-[var(--input)] border border-[var(--input-border)] text-[var(--text)] text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 transition-all font-mono shadow-2xs"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--muted)] mb-1.5">
                Descrição ou Missão <span className="text-xs font-normal lowercase text-[var(--muted)]/70">(opcional)</span>
              </label>
              <textarea
                rows={3}
                placeholder="Breve descrição dos objetivos da organização..."
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                className="w-full p-3.5 rounded-xl bg-[var(--input)] border border-[var(--input-border)] text-[var(--text)] text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 transition-all resize-none shadow-2xs"
              />
            </div>
          </ModalBody>

          <ModalFooter>
            <ModalButton
              type="button"
              variant="secondary"
              onClick={() => setIsModalOpen(false)}
              disabled={createLoading}
              className="w-full sm:w-auto"
            >
              Cancelar
            </ModalButton>
            <ModalButton
              type="submit"
              variant="primary"
              loading={createLoading}
              disabled={!nomeOng.trim()}
              className="w-full sm:w-auto"
            >
              Criar Organização
            </ModalButton>
          </ModalFooter>
        </form>
      </Modal>
    </AuthShell>
  );
}
