"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Spinner, Segmented } from "@/src/components/form";
import PasswordInput from "@/src/components/PasswordInput";
import PageHeader from "@/src/components/PageHeader";
import { IconPlus } from "@/src/components/icons";
import {
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalButton,
  ConfirmModal,
} from "@/src/components/Modal";
import { toast } from "sonner";
import {
  getOngMembersApi,
  createVolunteerApi,
  updateMemberRoleApi,
  inactivateMemberApi,
  generateInviteApi,
  getRolePermissionsApi,
  updateRolePermissionsApi,
  type RolePermissionsMap,
} from "@/src/services/ongService";
import {
  roleLabel,
  ROLE_DESCRIPTIONS,
  ROLE_DOT,
  DEFAULT_PERMISSIONS,
  type ConfigurableRole,
  type OrgRole,
  type RolePermissions,
} from "@/src/lib/access";
import { getMeApi } from "@/src/services/authService";
import { validarSenhaForte } from "@/schema";
import { useOng } from "@/src/hooks/useOng";

interface Member {
  id: string;
  userId: string;
  role: OrgRole;
  user: { id: string; name: string; email: string };
}

export default function MembersPage() {
  const router = useRouter();
  const { access: { isManager } } = useOng();
  const [members, setMembers] = useState<Member[]>([]);
  const [ongId, setOngId] = useState<string>("");
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"equipe" | "permissoes">("equipe");

  // Permissões por cargo (rascunho editável e o que está salvo)
  const [savedPerms, setSavedPerms] = useState<RolePermissionsMap | null>(null);
  const [draftPerms, setDraftPerms] = useState<RolePermissionsMap | null>(null);
  const [savingPerms, setSavingPerms] = useState<ConfigurableRole | null>(null);

  // Modal de cargo
  const [roleMember, setRoleMember] = useState<Member | null>(null);
  const [roleChoice, setRoleChoice] = useState<OrgRole>("member");

  // Modal Novo Voluntário
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Modal Convite por Link
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteUrl, setInviteUrl] = useState("");
  const [inviteExpiresAt, setInviteExpiresAt] = useState<string | null>(null);
  const [generatingInvite, setGeneratingInvite] = useState(false);
  const [copied, setCopied] = useState(false);

  // Modal Inativar Membro
  const [inactivateModalOpen, setInactivateModalOpen] = useState(false);
  const [memberToInactivate, setMemberToInactivate] = useState<Member | null>(null);
  const [inactivating, setInactivating] = useState(false);

  // Loading para alteração de cargo específica
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);

  // Filtro de busca
  const [searchTerm, setSearchTerm] = useState("");

  // Depende só do router: as demais coisas que usa são setters de estado
  const loadData = useCallback(
    async (targetOngId: string) => {
      try {
        // Só gestor (ou admin do sistema) gerencia a equipe
        if (!isManager) {
          toast.error("Acesso restrito aos gestores da organização");
          router.push("/dashboard");
          return;
        }

        const [membersData, meData, perms] = await Promise.all([
          getOngMembersApi(targetOngId),
          getMeApi(),
          getRolePermissionsApi(targetOngId).catch(() => null),
        ]);

        setMembers(membersData);
        if (meData?.id) {
          setCurrentUserId(meData.id);
        }
        if (perms) {
          setSavedPerms(perms);
          setDraftPerms(perms);
        }
      } catch {
        toast.error("Erro ao carregar dados dos membros");
      } finally {
        setLoading(false);
      }
    },
    [router, isManager],
  );

  useEffect(() => {
    const storedOngId = localStorage.getItem("selectedOngId");
    if (!storedOngId) {
      router.push("/organizacoes");
      return;
    }
    setOngId(storedOngId);
    loadData(storedOngId);
  }, [router, loadData]);

  const openVolunteerModal = () => {
    setName("");
    setEmail("");
    setPassword("");
    setModalOpen(true);
  };

  const handleCreateVolunteer = async () => {
    if (!name.trim() || !email.trim() || !password.trim()) {
      toast.error("Preencha todos os campos obrigatórios");
      return;
    }

    if (password.length < 8 || password.length > 40 || !validarSenhaForte(password)) {
      toast.error("A senha deve ter de 8 a 40 caracteres, com letra maiúscula, minúscula, número e caractere especial");
      return;
    }

    setSubmitting(true);
    try {
      await createVolunteerApi(ongId, { name, email, password });
      toast.success("Voluntário cadastrado com sucesso!");
      setModalOpen(false);
      await loadData(ongId);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao cadastrar voluntário",
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Gerar Link de convite
  const handleOpenInviteModal = async (renew = false) => {
    setInviteModalOpen(true);
    setCopied(false);
    setGeneratingInvite(true);
    try {
      const data = await generateInviteApi(ongId, renew);
      setInviteUrl(data.inviteUrl);
      setInviteExpiresAt(data.expiresAt);
      if (renew) toast.success("Novo link gerado. O anterior parou de funcionar.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao gerar link de convite");
    } finally {
      setGeneratingInvite(false);
    }
  };

  const handleCopyInviteLink = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      toast.success("Link de convite copiado para a área de transferência!");
      setTimeout(() => setCopied(false), 3000);
    } catch {
      toast.error("Não foi possível copiar o link automaticamente");
    }
  };

  // Alterar Cargo / Função
  const openRoleModal = (member: Member) => {
    setRoleMember(member);
    setRoleChoice(member.role);
  };

  const handleRoleChange = async (member: Member, newRole: OrgRole) => {
    if (member.role === newRole) {
      setRoleMember(null);
      return;
    }

    setUpdatingRoleId(member.id);
    try {
      await updateMemberRoleApi(ongId, member.id, newRole);
      toast.success(`${member.user.name} agora é ${roleLabel(newRole).toLowerCase()}`);
      setRoleMember(null);
      // Atualiza localmente
      setMembers((prev) =>
        prev.map((m) => (m.id === member.id ? { ...m, role: newRole } : m)),
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao atualizar cargo do membro",
      );
    } finally {
      setUpdatingRoleId(null);
    }
  };

  // Modal e Confirmação de Inativação (Soft Delete)
  const handleOpenInactivate = (member: Member) => {
    if (member.userId === currentUserId) {
      toast.error("Você não pode inativar a si mesmo");
      return;
    }
    setMemberToInactivate(member);
    setInactivateModalOpen(true);
  };

  const handleConfirmInactivate = async () => {
    if (!memberToInactivate) return;

    setInactivating(true);
    try {
      await inactivateMemberApi(ongId, memberToInactivate.id);
      toast.success(`${memberToInactivate.user.name} foi inativado(a) com sucesso.`);
      setInactivateModalOpen(false);
      setMemberToInactivate(null);
      await loadData(ongId);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao inativar membro",
      );
    } finally {
      setInactivating(false);
    }
  };

  const filteredMembers = members.filter(
    (m) =>
      m.user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.user.email.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const getRoleBadgeStyle = (role: string) => {
    switch (role) {
      case "gestor":
        return "bg-brand-50 text-brand-700 dark:bg-brand-950/50 dark:text-brand-300 border-brand-200 dark:border-brand-800";
      case "finance_manager":
        return "bg-coral-50 text-coral-700 dark:bg-coral-950/50 dark:text-coral-300 border-coral-200 dark:border-coral-900";
      default:
        return "bg-[var(--table-head)] text-[var(--text)] border-[var(--card-border)]";
    }
  };

  const gestores = members.filter((m) => m.role === "gestor").length;

  // Permissões
  const setPerm = <K extends keyof RolePermissions>(role: ConfigurableRole, key: K, value: RolePermissions[K]) =>
    setDraftPerms((prev) => (prev ? { ...prev, [role]: { ...prev[role], [key]: value } } : prev));

  const isDirty = (role: ConfigurableRole) =>
    !!draftPerms && !!savedPerms && JSON.stringify(draftPerms[role]) !== JSON.stringify(savedPerms[role]);

  const savePerms = async (role: ConfigurableRole) => {
    if (!draftPerms) return;
    setSavingPerms(role);
    try {
      const updated = await updateRolePermissionsApi(ongId, role, draftPerms[role]);
      setSavedPerms(updated);
      setDraftPerms((prev) => (prev ? { ...prev, [role]: updated[role] } : updated));
      toast.success(`Permissões de ${roleLabel(role).toLowerCase()} salvas`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar permissões");
    } finally {
      setSavingPerms(null);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-80 space-y-3">
        <Spinner className="w-9 h-9 text-[var(--accent)]" />
        <p className="text-sm text-[var(--muted)]">Carregando membros da organização...</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl">
      <PageHeader
        title="Membros"
        subtitle="Convide voluntários, defina cargos e o que cada cargo pode ver e fazer."
        actions={
          <>
            <button type="button" onClick={() => handleOpenInviteModal()} className="btn-secondary">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
              Link de convite
            </button>
            <button type="button" onClick={openVolunteerModal} className="btn-primary">
              <IconPlus className="w-4 h-4" />
              Novo voluntário
            </button>
          </>
        }
      />

      <div className="mb-4">
        <Segmented
          aria-label="Seções"
          value={tab}
          onChange={setTab}
          options={[
            { value: "equipe", label: `Equipe (${members.length})`, tone: "neutral" },
            { value: "permissoes", label: "Permissões dos cargos", tone: "neutral" },
          ]}
        />
      </div>

      {tab === "permissoes" && (
        <PermissionsPanel
          draft={draftPerms}
          isDirty={isDirty}
          saving={savingPerms}
          onChange={setPerm}
          onSave={savePerms}
          onReset={(role) => setDraftPerms((prev) => (prev ? { ...prev, [role]: DEFAULT_PERMISSIONS[role] } : prev))}
          onDiscard={(role) => setDraftPerms((prev) => (prev && savedPerms ? { ...prev, [role]: savedPerms[role] } : prev))}
        />
      )}

      {/* Tabela de Membros */}
      {tab === "equipe" && (
      <div className="card overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-[var(--card-border)]">
          <div>
            <h2 className="text-[16px] font-bold text-[var(--text)]">Equipe</h2>
            <p className="text-[13px] text-[var(--muted)]">
              {filteredMembers.length} {filteredMembers.length === 1 ? "membro ativo" : "membros ativos"}
            </p>
          </div>
          <span className="relative w-full sm:w-80">
            <svg className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-[var(--muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              placeholder="Buscar por nome ou e-mail..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="input has-icon h-[42px]! text-sm"
            />
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[var(--table-head)] border-b border-[var(--card-border)] text-xs uppercase tracking-wider text-[var(--muted)] font-semibold">
                <th className="px-6 py-4">Membro</th>
                <th className="px-6 py-4">Cargo</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--card-border)] text-sm">
              {filteredMembers.map((member) => {
                const isSelf = member.userId === currentUserId;
                const isUpdatingThisRole = updatingRoleId === member.id;

                return (
                  <tr
                    key={member.id}
                    className="hover:bg-[var(--surface-hover)] transition-colors group"
                  >
                    {/* Membro */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-brand-100 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 font-bold flex items-center justify-center text-[13px] shrink-0">
                          {member.user.name
                            .split(" ")
                            .map((n) => n[0])
                            .slice(0, 2)
                            .join("")
                            .toUpperCase()}
                        </div>
                        <div>
                          <div className="font-semibold text-[var(--text)] flex items-center gap-2">
                            {member.user.name}
                            {isSelf && (
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-coral-50 text-coral-700 dark:bg-coral-950/50 dark:text-coral-300">
                                Você
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[var(--muted)]">
                            {member.user.email}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Cargo / Função com Dropdown de Gestão */}
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {isUpdatingThisRole ? (
                          <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                            <Spinner className="w-4 h-4 text-[var(--accent)]" />
                            <span>Atualizando...</span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openRoleModal(member)}
                            title="Alterar cargo"
                            className={`inline-flex items-center gap-2 h-8 pl-2.5 pr-2 rounded-full border text-xs font-semibold cursor-pointer transition-all hover:shadow-[0_0_0_3px_rgba(15,118,110,0.12)] ${getRoleBadgeStyle(member.role)}`}
                          >
                            <span className={`w-2 h-2 rounded-full ${ROLE_DOT[member.role] ?? "bg-slate-400"}`} aria-hidden="true" />
                            {roleLabel(member.role)}
                            <svg className="w-3.5 h-3.5 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M19 9l-7 7-7-7" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </td>

                    {/* Status */}
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                        Ativo
                      </span>
                    </td>

                    {/* Ações: Inativar Membro (sem hard delete) */}
                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenInactivate(member)}
                        disabled={isSelf}
                        title={
                          isSelf
                            ? "Você não pode inativar a si mesmo"
                            : "Inativar membro (desativa acesso sem apagar dados)"
                        }
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-[13px] font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer disabled:text-[var(--muted)] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                        </svg>
                        Inativar
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filteredMembers.length === 0 && (
          <div className="text-center py-12 px-4">
            <svg className="w-12 h-12 mx-auto text-[var(--muted)] mb-3 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            <p className="text-base font-medium text-[var(--text)]">Nenhum membro encontrado</p>
            <p className="text-xs text-[var(--muted)] mt-1">
              Tente buscar com outro termo ou cadastre um novo membro.
            </p>
          </div>
        )}
      </div>
      )}

      {/* MODAL: Alterar cargo */}
      <Modal open={!!roleMember} onClose={() => !updatingRoleId && setRoleMember(null)} maxWidth="sm" preventClose={!!updatingRoleId}>
        <ModalHeader
          title="Alterar cargo"
          subtitle={roleMember ? `Escolha o cargo de ${roleMember.user.name} nesta organização.` : undefined}
          iconVariant="brand"
          icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          }
          onClose={() => setRoleMember(null)}
          closeDisabled={!!updatingRoleId}
        />
        <ModalBody className="flex flex-col gap-2.5">
          <div role="radiogroup" aria-label="Cargo" className="flex flex-col gap-2.5">
            {(["gestor", "finance_manager", "member"] as OrgRole[]).map((r) => {
              const sel = roleChoice === r;
              const current = roleMember?.role === r;
              return (
                <button
                  key={r}
                  type="button"
                  role="radio"
                  aria-checked={sel}
                  onClick={() => setRoleChoice(r)}
                  className={`flex items-start gap-3.5 text-left p-4 rounded-[14px] border-2 transition-all cursor-pointer ${
                    sel
                      ? "border-brand-500 bg-brand-50/70 dark:bg-brand-950/40 shadow-[0_0_0_4px_rgba(15,118,110,0.1)]"
                      : "border-[var(--card-border)] hover:border-[var(--input-hover)] hover:bg-[var(--surface-hover)]"
                  }`}
                >
                  <span
                    className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                      sel ? "border-brand-600 bg-brand-600" : "border-[var(--input-border)]"
                    }`}
                    aria-hidden="true"
                  >
                    {sel && <span className="w-2 h-2 rounded-full bg-white" />}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-2 text-[15px] font-bold text-[var(--text)]">
                      <span className={`w-2.5 h-2.5 rounded-full ${ROLE_DOT[r]}`} aria-hidden="true" />
                      {roleLabel(r)}
                      {current && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[var(--table-head)] text-[var(--muted)] border border-[var(--card-border)]">
                          Atual
                        </span>
                      )}
                    </span>
                    <span className="block text-[13px] text-[var(--muted)] mt-1 leading-snug">{ROLE_DESCRIPTIONS[r]}</span>
                    {r !== "gestor" && draftPerms && (
                      <span className="flex flex-wrap gap-1.5 mt-2">
                        {permissionSummary(savedPerms?.[r as ConfigurableRole] ?? draftPerms[r as ConfigurableRole]).map((t) => (
                          <span key={t} className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[var(--table-head)] text-[var(--muted)] border border-[var(--card-border)]">
                            {t}
                          </span>
                        ))}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          {roleMember?.role === "gestor" && roleChoice !== "gestor" && gestores <= 1 && (
            <p className="text-[13px] font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-xl px-3.5 py-2.5">
              A organização precisa de pelo menos um gestor. Promova outra pessoa antes de mudar este cargo.
            </p>
          )}
          {roleMember?.userId === currentUserId && roleChoice !== "gestor" && roleMember?.role === "gestor" && gestores > 1 && (
            <p className="text-[13px] font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 rounded-xl px-3.5 py-2.5">
              Você vai deixar de ser gestor e perderá o acesso a esta tela.
            </p>
          )}
        </ModalBody>
        <ModalFooter>
          <ModalButton variant="secondary" onClick={() => setRoleMember(null)} disabled={!!updatingRoleId}>
            Cancelar
          </ModalButton>
          <ModalButton
            variant="primary"
            loading={!!updatingRoleId}
            disabled={
              !roleMember ||
              roleChoice === roleMember.role ||
              (roleMember.role === "gestor" && gestores <= 1)
            }
            onClick={() => roleMember && handleRoleChange(roleMember, roleChoice)}
          >
            Salvar cargo
          </ModalButton>
        </ModalFooter>
      </Modal>

      {/* MODAL: Gerar e Compartilhar Link de Convite */}
      <Modal
        open={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        maxWidth="sm"
      >
        <ModalHeader
          title="Convidar por link"
          subtitle="Gere um link seguro para permitir a entrada de novos voluntários na organização."
          iconVariant="brand"
          icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
          }
          onClose={() => setInviteModalOpen(false)}
        />
        <ModalBody className="flex flex-col gap-5">
          {generatingInvite ? (
            <div className="flex flex-col items-center justify-center py-10 gap-3">
              <Spinner className="w-7 h-7 text-[var(--accent)]" />
              <span className="text-sm font-medium text-[var(--muted)]">Gerando link seguro...</span>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-sm font-semibold text-[var(--text)] mb-2">
                  Link de convite
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={inviteUrl}
                    onFocus={(e) => e.target.select()}
                    className="input flex-1 font-mono text-[13px] cursor-text! text-[var(--text)]!"
                  />
                  <button
                    type="button"
                    onClick={handleCopyInviteLink}
                    className={`${copied ? "btn-secondary text-brand-700! dark:text-brand-300!" : "btn-primary"} h-[46px]! shrink-0`}
                  >
                    {copied ? (
                      <>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                        <span>Copiado!</span>
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                        </svg>
                        <span>Copiar link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="bg-[var(--table-head)] p-4 rounded-xl border border-[var(--card-border)] text-[13px] text-[var(--muted)] leading-relaxed">
                <p className="font-bold text-[var(--text)] mb-1.5 flex items-center gap-1.5">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Como funciona
                </p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>O convite concede a função inicial de <strong>Voluntário</strong>.</li>
                  <li>
                    O link vale por 7 dias
                    {inviteExpiresAt && (
                      <>
                        {" "}(até <strong>{new Date(inviteExpiresAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</strong>)
                      </>
                    )}
                    . Se ele vazou, gere um novo: o anterior para de funcionar.
                  </li>
                  <li>Você pode alterar o cargo a qualquer momento nesta tela; o que cada cargo vê fica em <strong>Permissões dos cargos</strong>.</li>
                  <li>Membro inativado não volta pelo link. Para reativar, cadastre de novo em <strong>Novo voluntário</strong> com o mesmo e-mail.</li>
                </ul>
              </div>
            </>
          )}
        </ModalBody>
        <ModalFooter className="justify-between!">
          <ModalButton
            variant="ghost"
            onClick={() => handleOpenInviteModal(true)}
            disabled={generatingInvite}
          >
            Gerar novo link
          </ModalButton>
          <ModalButton
            variant="secondary"
            onClick={() => setInviteModalOpen(false)}
          >
            Fechar
          </ModalButton>
        </ModalFooter>
      </Modal>

      {/* MODAL: Confirmação de Inativação (Regra de Negócio: Não Deletar, Apenas Inativar) */}
      <ConfirmModal
        open={inactivateModalOpen}
        onClose={() => !inactivating && setInactivateModalOpen(false)}
        onConfirm={handleConfirmInactivate}
        title="Inativar membro"
        description={
          <span>
            Tem certeza que deseja inativar o acesso de{" "}
            <strong className="text-[var(--text)]">{memberToInactivate?.user.name}</strong>?
          </span>
        }
        warningNote={
          <span>
            <strong>Importante:</strong> O membro não será excluído do banco de dados, mas perderá o acesso imediato à organização. O histórico de tarefas e registros permanecerá intacto.
          </span>
        }
        confirmText="Sim, inativar"
        cancelText="Cancelar"
        variant="danger"
        loading={inactivating}
      />

      {/* MODAL: Cadastrar Voluntário Manualmente */}
      <Modal
        open={modalOpen}
        onClose={() => !submitting && setModalOpen(false)}
        maxWidth="sm"
        preventClose={submitting}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleCreateVolunteer();
          }}
          className="flex flex-col"
        >
          <ModalHeader
            title="Novo voluntário"
            subtitle="Crie um login direto para o voluntário acessar a organização com a senha temporária definida abaixo."
            iconVariant="brand"
            icon={
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
              </svg>
            }
            onClose={() => setModalOpen(false)}
            closeDisabled={submitting}
          />
          <ModalBody className="flex flex-col gap-5">
            <div>
              <label className="block text-sm font-semibold text-[var(--text)] mb-2">
                Nome completo <span className="text-coral-600 dark:text-coral-400">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Carlos Eduardo da Silva"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[var(--text)] mb-2">
                E-mail de acesso <span className="text-coral-600 dark:text-coral-400">*</span>
              </label>
              <input
                type="email"
                required
                placeholder="Ex: voluntario@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[var(--text)] mb-2">
                Senha temporária <span className="text-coral-600 dark:text-coral-400">*</span>
              </label>
              <PasswordInput
                required
                placeholder="Mínimo de 8 caracteres"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                autoComplete="new-password"
              />
              <p className="text-xs text-[var(--muted)] mt-2">
                O voluntário poderá alterar esta senha posteriormente nas configurações de perfil.
              </p>
            </div>
          </ModalBody>
          <ModalFooter>
            <ModalButton
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
              disabled={submitting}
            >
              Cancelar
            </ModalButton>
            <ModalButton
              type="submit"
              variant="primary"
              loading={submitting}
            >
              Cadastrar voluntário
            </ModalButton>
          </ModalFooter>
        </form>
      </Modal>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Permissões dos cargos                                               */
/* ------------------------------------------------------------------ */

const LEVEL: Record<"none" | "view" | "manage", string> = {
  none: "sem acesso",
  view: "ver",
  manage: "gerenciar",
};

/** Resumo curto das permissões (etiquetas no modal de cargo). */
function permissionSummary(p: RolePermissions): string[] {
  return [
    p.tasksScope === "all" ? "Vê todas as tarefas" : "Vê só as próprias tarefas",
    ...(p.tasksManage ? ["Gerencia tarefas"] : []),
    `Financeiro: ${LEVEL[p.finance]}`,
    `Eventos: ${LEVEL[p.events]}`,
    `Doações: ${LEVEL[p.donations]}`,
  ];
}

function PermRow({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 border-t border-[var(--card-border)] first:border-t-0">
      <div className="min-w-0">
        <p className="text-[14px] font-semibold text-[var(--text)]">{title}</p>
        <p className="text-[13px] text-[var(--muted)] leading-snug">{description}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function PermissionsPanel({
  draft,
  isDirty,
  saving,
  onChange,
  onSave,
  onReset,
  onDiscard,
}: {
  draft: RolePermissionsMap | null;
  isDirty: (role: ConfigurableRole) => boolean;
  saving: ConfigurableRole | null;
  onChange: <K extends keyof RolePermissions>(role: ConfigurableRole, key: K, value: RolePermissions[K]) => void;
  onSave: (role: ConfigurableRole) => void;
  onReset: (role: ConfigurableRole) => void;
  onDiscard: (role: ConfigurableRole) => void;
}) {
  if (!draft) {
    return (
      <div className="card p-10 flex flex-col items-center gap-3 text-[var(--muted)]">
        <Spinner className="w-7 h-7 text-[var(--accent)]" />
        <span className="text-sm">Carregando permissões...</span>
      </div>
    );
  }

  const access = [
    { value: "none" as const, label: "Sem acesso", tone: "neutral" as const },
    { value: "view" as const, label: "Ver" },
    { value: "manage" as const, label: "Gerenciar" },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Gestor: fixo */}
      <section className="card px-6 py-5 flex items-start gap-4">
        <span className="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300 flex items-center justify-center shrink-0">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </span>
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 text-[16px] font-bold text-[var(--text)]">
            <span className={`w-2.5 h-2.5 rounded-full ${ROLE_DOT.gestor}`} aria-hidden="true" />
            {roleLabel("gestor")}
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
              Acesso total
            </span>
          </h3>
          <p className="text-[13px] text-[var(--muted)] mt-1">
            {ROLE_DESCRIPTIONS.gestor} Não pode ser restringido. O administrador do sistema também tem acesso total.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {(["finance_manager", "member"] as ConfigurableRole[]).map((role) => {
          const p = draft[role];
          const dirty = isDirty(role);
          return (
            <section key={role} className={`card overflow-hidden flex flex-col transition-shadow ${dirty ? "ring-2 ring-brand-500/40" : ""}`}>
              <header className="px-6 pt-5 pb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="flex items-center gap-2 text-[16px] font-bold text-[var(--text)]">
                    <span className={`w-2.5 h-2.5 rounded-full ${ROLE_DOT[role]}`} aria-hidden="true" />
                    {roleLabel(role)}
                  </h3>
                  <p className="text-[13px] text-[var(--muted)] mt-0.5">{ROLE_DESCRIPTIONS[role]}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onReset(role)}
                  className="text-[12px] font-semibold text-[var(--muted)] hover:text-[var(--accent)] whitespace-nowrap cursor-pointer"
                >
                  Restaurar padrão
                </button>
              </header>

              <div className="px-6 flex-1">
                <PermRow title="Tarefas visíveis" description="No quadro e no dashboard.">
                  <Segmented
                    size="sm"
                    aria-label="Tarefas visíveis"
                    value={p.tasksScope}
                    onChange={(v) => onChange(role, "tasksScope", v)}
                    options={[
                      { value: "own", label: "Só as próprias", tone: "neutral" },
                      { value: "all", label: "Todas" },
                    ]}
                  />
                </PermRow>
                <PermRow title="Gerenciar tarefas" description="Criar, editar, excluir e concluir tarefas de qualquer pessoa.">
                  <Segmented
                    size="sm"
                    aria-label="Gerenciar tarefas"
                    value={p.tasksManage ? "yes" : "no"}
                    onChange={(v) => onChange(role, "tasksManage", v === "yes")}
                    options={[
                      { value: "no", label: "Não", tone: "neutral" },
                      { value: "yes", label: "Sim" },
                    ]}
                  />
                </PermRow>
                <PermRow title="Financeiro" description="Ver o caixa ou também lançar, editar e excluir.">
                  <Segmented size="sm" aria-label="Financeiro" value={p.finance} onChange={(v) => onChange(role, "finance", v)} options={access} />
                </PermRow>
                <PermRow title="Eventos" description="Ver os eventos ou também criar e editar.">
                  <Segmented size="sm" aria-label="Eventos" value={p.events} onChange={(v) => onChange(role, "events", v)} options={access} />
                </PermRow>
                <PermRow title="Doações" description="Ver doadores e doações ou também registrar e editar.">
                  <Segmented size="sm" aria-label="Doações" value={p.donations} onChange={(v) => onChange(role, "donations", v)} options={access} />
                </PermRow>
              </div>

              <footer className="px-6 py-3.5 bg-[var(--table-head)] border-t border-[var(--card-border)] flex items-center justify-between gap-3">
                <span className="text-[12px] text-[var(--muted)]">
                  {dirty ? "Alterações não salvas" : "Tudo salvo"}
                </span>
                <span className="flex gap-2">
                  {dirty && (
                    <button type="button" onClick={() => onDiscard(role)} className="btn-secondary h-9! px-3.5! text-[13px]!" disabled={saving === role}>
                      Descartar
                    </button>
                  )}
                  <button type="button" onClick={() => onSave(role)} className="btn-primary h-9! px-4! text-[13px]!" disabled={!dirty || saving === role}>
                    {saving === role ? <Spinner className="w-4 h-4" /> : null}
                    Salvar
                  </button>
                </span>
              </footer>
            </section>
          );
        })}
      </div>
    </div>
  );
}
