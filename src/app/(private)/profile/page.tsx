"use client";

import { useEffect, useState } from "react";
import { getMeApi, updateProfileApi } from "@/src/services/authService";
import { getOngApi, getMyOngsApi } from "@/src/services/ongService";
import { aplicarMascaraCNPJ } from "@/schema";
import LoadingScreen from "@/src/components/LoadingScreen";
import PageHeader from "@/src/components/PageHeader";
import PasswordInput from "@/src/components/PasswordInput";
import { IconBuilding } from "@/src/components/icons";
import { toast } from "sonner";

interface UserInfo {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: string;
}

export default function Profile() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    role: "",
    ongName: "",
    cnpj: "",
    oldPassword: "",
    newPassword: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    async function loadProfile() {
      setLoading(true);

      try {
        const loadedUser = await getMeApi();
        if (loadedUser) {
          setUser(loadedUser);
          setFormData((prev) => ({
            ...prev,
            name: loadedUser.name || "",
            email: loadedUser.email || "",
            phone: loadedUser.phone || "",
            role: loadedUser.role || "",
          }));
        }

        let selectedOngId = typeof window !== "undefined" ? localStorage.getItem("selectedOngId") : null;
        if (!selectedOngId) {
          const myOngs = await getMyOngsApi();
          if (myOngs && myOngs.length > 0) {
            const firstOngId = myOngs[0].id;
            selectedOngId = firstOngId;
            localStorage.setItem("selectedOngId", firstOngId);
          }
        }

        if (selectedOngId) {
          const ongData = await getOngApi(selectedOngId);
          const rawCnpj = (ongData.cnpj || "").replace(/\D/g, "");
          const formattedCnpj = rawCnpj ? aplicarMascaraCNPJ(rawCnpj) : (ongData.cnpj || "Não cadastrado");
          setFormData((prev) => ({
            ...prev,
            ongName: ongData.name || "",
            cnpj: formattedCnpj,
            role: ongData.userRole || loadedUser?.role || "",
          }));
        }
      } catch (err) {
        console.error("Erro ao carregar perfil", err);
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, []);

  const formatPhone = (val: string) => {
    const numbers = val.replace(/\D/g, "").slice(0, 11);
    if (numbers.length <= 2) return numbers;
    if (numbers.length <= 6) return `(${numbers.slice(0, 2)}) ${numbers.slice(2)}`;
    if (numbers.length <= 10) return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 6)}-${numbers.slice(6)}`;
    return `(${numbers.slice(0, 2)}) ${numbers.slice(2, 7)}-${numbers.slice(7, 11)}`;
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({ ...prev, phone: formatPhone(e.target.value) }));
  };

  const handleFormChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleCancel = () => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        name: user.name,
        email: user.email,
        phone: user.phone || "",
        role: user.role,
        oldPassword: "",
        newPassword: "",
      }));
      setStatusMessage(null);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setStatusMessage(null);

    try {
      const payload: {
        name?: string;
        email?: string;
        phone?: string;
        oldPassword?: string;
        newPassword?: string;
      } = {
        name: formData.name,
        email: formData.email,
        phone: formData.phone || undefined,
      };

      if (formData.oldPassword && formData.newPassword) {
        payload.oldPassword = formData.oldPassword;
        payload.newPassword = formData.newPassword;
      }

      const updatedUser = await updateProfileApi(payload);
      setUser(updatedUser);
      toast.success("Perfil atualizado com sucesso!");
      setStatusMessage("Perfil atualizado com sucesso.");
      setFormData((prev) => ({
        ...prev,
        name: updatedUser.name,
        email: updatedUser.email,
        phone: updatedUser.phone || "",
        // Mantém o cargo na organização; updatedUser.role é o papel global ("user")
        oldPassword: "",
        newPassword: "",
      }));
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Erro ao salvar o perfil.";
      toast.error(msg);
      setStatusMessage(msg);
    } finally {
      setSaving(false);
    }
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case "admin":
        return "Administrador";
      case "finance_manager":
        return "Gestor Financeiro";
      case "member":
      case "colaborador":
        return "Voluntário";
      default:
        return role || "Membro";
    }
  };

  if (loading) {
    return <LoadingScreen text="Carregando perfil..." />;
  }

  const initials = formData.name
    ? formData.name
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "U";

  const label = "text-sm font-semibold text-[var(--text)] block mb-2";
  const readOnlyInput = "input bg-[var(--table-head)]! text-[var(--muted)]! cursor-not-allowed";

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Meu perfil"
        subtitle="Atualize seus dados pessoais, contato e senha em um só lugar."
        actions={
          <>
            <button type="button" onClick={handleCancel} className="btn-secondary">
              Cancelar
            </button>
            <button type="button" onClick={handleSave} disabled={saving} className="btn-primary">
              {saving ? "Salvando..." : "Salvar alterações"}
            </button>
          </>
        }
      />

      {statusMessage ? (
        <div className="mb-5 rounded-xl border border-[var(--card-border)] bg-[var(--card)] px-4 py-3 text-sm text-[var(--text)]">
          {statusMessage}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-5 items-start">
        <div className="flex flex-col gap-5">
          <section className="card overflow-hidden">
            <div className="flex items-center gap-4 px-6 py-5 border-b border-[var(--card-border)]">
              <span className="w-16 h-16 rounded-2xl bg-brand-600 dark:bg-brand-500 text-white dark:text-[#04201d] font-extrabold text-xl flex items-center justify-center shrink-0">
                {initials}
              </span>
              <div className="min-w-0">
                <p className="text-lg font-extrabold text-[var(--text)] truncate">{formData.name || "Seu nome"}</p>
                <p className="text-[13px] text-[var(--muted)] truncate">{formData.email}</p>
                <span className="inline-flex mt-1.5 text-[12px] font-semibold text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-brand-950/40 px-2.5 py-0.5 rounded-full">
                  {getRoleLabel(formData.role)}
                </span>
              </div>
            </div>

            <div className="p-6">
              <h2 className="text-[15px] font-bold text-[var(--text)] mb-4">Dados pessoais</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="md:col-span-2">
                  <span className={label}>Nome completo</span>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => handleFormChange("name", e.target.value)}
                    className="input"
                  />
                </label>
                <label>
                  <span className={label}>E-mail</span>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleFormChange("email", e.target.value)}
                    className="input"
                  />
                </label>
                <label>
                  <span className={label}>Telefone / WhatsApp</span>
                  <input
                    type="tel"
                    placeholder="(00) 00000-0000"
                    value={formData.phone}
                    onChange={handlePhoneChange}
                    className="input"
                  />
                </label>
              </div>
            </div>
          </section>

          <section className="card p-6">
            <h2 className="text-[15px] font-bold text-[var(--text)]">Alterar senha</h2>
            <p className="text-[13px] text-[var(--muted)] mt-0.5 mb-4">
              Deixe em branco para manter a senha atual.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label>
                <span className={label}>Senha atual</span>
                <PasswordInput
                  value={formData.oldPassword}
                  onChange={(e) => handleFormChange("oldPassword", e.target.value)}
                  placeholder="Digite sua senha atual"
                  autoComplete="current-password"
                />
              </label>
              <label>
                <span className={label}>Nova senha</span>
                <PasswordInput
                  value={formData.newPassword}
                  onChange={(e) => handleFormChange("newPassword", e.target.value)}
                  placeholder="Digite a nova senha"
                  autoComplete="new-password"
                />
              </label>
            </div>
          </section>
        </div>

        <section className="card p-6">
          <div className="flex items-center gap-3 mb-5">
            <span className="w-10 h-10 rounded-xl bg-coral-50 dark:bg-coral-950/40 text-coral-600 dark:text-coral-400 flex items-center justify-center">
              <IconBuilding className="w-5 h-5" />
            </span>
            <h2 className="text-[15px] font-bold text-[var(--text)]">Organização</h2>
          </div>
          <div className="flex flex-col gap-4">
            <label>
              <span className={label}>Nome</span>
              <input type="text" value={formData.ongName} readOnly disabled className={readOnlyInput} />
            </label>
            <label>
              <span className={label}>CNPJ</span>
              <input
                type="text"
                value={formData.cnpj || "Não cadastrado"}
                readOnly
                disabled
                className={readOnlyInput}
              />
            </label>
            <label>
              <span className={label}>Seu cargo</span>
              <input type="text" value={getRoleLabel(formData.role)} readOnly disabled className={readOnlyInput} />
            </label>
          </div>
        </section>
      </div>
    </div>
  );
}
