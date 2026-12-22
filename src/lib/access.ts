/**
 * Perfis e permissões (espelho de ongManagerNodeApi/src/services/access.service.ts).
 *
 * - Administrador do sistema (superadmin): dono da plataforma, entra em qualquer organização.
 * - Gestor: quem criou/gerencia a organização, acesso total.
 * - Gestor financeiro e voluntário: o gestor define o que cada um acessa.
 */

export type OrgRole = "gestor" | "finance_manager" | "member";
export type ConfigurableRole = "finance_manager" | "member";

export interface RolePermissions {
  tasksScope: "all" | "own";
  tasksManage: boolean;
  finance: "none" | "view" | "manage";
  events: "none" | "view" | "manage";
  donations: "none" | "view" | "manage";
}

export interface OngAccess {
  role: OrgRole;
  isSuperAdmin: boolean;
  /** Gestor da organização ou administrador do sistema. */
  isManager: boolean;
  permissions: RolePermissions;
}

export const NO_ACCESS: OngAccess = {
  role: "member",
  isSuperAdmin: false,
  isManager: false,
  permissions: { tasksScope: "own", tasksManage: false, finance: "none", events: "none", donations: "none" },
};

/** Monta o acesso a partir da resposta de GET /ong/:id. */
export function accessFrom(ong: {
  userRole?: string;
  isSuperAdmin?: boolean;
  isManager?: boolean;
  permissions?: RolePermissions;
}): OngAccess {
  return {
    role: (ong.userRole as OrgRole) ?? "member",
    isSuperAdmin: !!ong.isSuperAdmin,
    isManager: !!ong.isManager,
    permissions: ong.permissions ?? NO_ACCESS.permissions,
  };
}

export const ROLE_LABELS: Record<string, string> = {
  gestor: "Gestor",
  finance_manager: "Gestor financeiro",
  member: "Voluntário",
  superadmin: "Admin do sistema",
};

export const roleLabel = (role?: string) => ROLE_LABELS[role ?? ""] ?? "Voluntário";

export const ROLE_DESCRIPTIONS: Record<OrgRole, string> = {
  gestor: "Acesso total: equipe, cargos, permissões, tarefas, financeiro, eventos e doações.",
  finance_manager: "Cuida das finanças. O que mais ele vê é definido nas permissões.",
  member: "Participa das tarefas. O que ele vê é definido nas permissões.",
};

/** Cor do cargo nas etiquetas (pílulas, bolinhas). */
export const ROLE_DOT: Record<string, string> = {
  gestor: "bg-brand-500",
  finance_manager: "bg-coral-500",
  member: "bg-slate-400",
};

/** Padrão de cada cargo (igual ao DEFAULT_PERMISSIONS da API). */
export const DEFAULT_PERMISSIONS: Record<ConfigurableRole, RolePermissions> = {
  finance_manager: { tasksScope: "own", tasksManage: false, finance: "manage", events: "view", donations: "manage" },
  member: { tasksScope: "own", tasksManage: false, finance: "view", events: "view", donations: "none" },
};
