import { api, getApiErrorMessage } from "./api";
import type { ConfigurableRole, OrgRole, RolePermissions } from "../lib/access";

export async function getMyOngsApi() {
  try {
    const { data } = await api.get("/ong");
    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Erro ao buscar organizações"));
  }
}

export async function createOngApi(name: string, description?: string, cnpj?: string) {
  try {
    const { data } = await api.post("/ong", { name, description, cnpj });
    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Erro ao criar organização"));
  }
}

/** Resposta de GET /ong/:id (campos que o front usa). */
export interface OngDetails {
  id: string;
  name: string;
  cnpj: string | null;
  description: string | null;
  userRole: OrgRole;
  isSuperAdmin: boolean;
  isManager: boolean;
  permissions: RolePermissions;
}

export async function getOngApi(ongId: string): Promise<OngDetails> {
  try {
    const { data } = await api.get<OngDetails>(`/ong/${ongId}`);
    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Erro ao buscar organização"));
  }
}

export async function getOngMembersApi(ongId: string) {
  try {
    const { data } = await api.get(`/ong/${ongId}/members`);
    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Erro ao buscar membros"));
  }
}

export async function createVolunteerApi(
  ongId: string,
  data: { name: string; email: string; password: string },
) {
  try {
    const response = await api.post(`/ong/${ongId}/volunteers`, data);
    return response.data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Erro ao criar voluntário"));
  }
}

/** Link de convite (vale 7 dias). `renew` invalida os links anteriores e gera um novo. */
export async function generateInviteApi(
  ongId: string,
  renew = false,
): Promise<{ inviteUrl: string; token: string; createdAt: string; expiresAt: string }> {
  try {
    const { data } = await api.post(`/ong/${ongId}/invites`, { renew });
    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Erro ao gerar link de convite"));
  }
}

export async function getInviteDetailsApi(token: string): Promise<{
  ong: { id: string; name: string; description?: string };
  token: string;
}> {
  try {
    const { data } = await api.get(`/ong/invites/${token}`);
    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Erro ao buscar detalhes do convite"));
  }
}

export async function acceptInviteApi(token: string): Promise<{ message: string; ongId: string }> {
  try {
    const { data } = await api.post(`/ong/invites/${token}/join`);
    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Erro ao aceitar convite"));
  }
}

export async function updateMemberRoleApi(
  ongId: string,
  memberId: string,
  role: OrgRole
) {
  try {
    const { data } = await api.patch(`/ong/${ongId}/members/${memberId}/role`, { role });
    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Erro ao atualizar cargo do membro"));
  }
}

export async function inactivateMemberApi(ongId: string, memberId: string): Promise<{ message: string }> {
  try {
    const { data } = await api.delete(`/ong/${ongId}/members/${memberId}`);
    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Erro ao inativar membro"));
  }
}

export interface DashboardStats {
  totalMembers: number;
  completedTasks: number;
  pendingTasks: number;
  totalTasks: number;
  activeEvents: number;
  /** null quando o cargo não tem acesso ao financeiro */
  financial: {
    totalReceitas: number;
    totalDespesas: number;
    balance: number;
    totalTransactions: number;
  } | null;
}

export async function getDashboardStatsApi(ongId: string): Promise<DashboardStats> {
  try {
    const { data } = await api.get(`/ong/${ongId}/dashboard-stats`);
    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Erro ao carregar estatísticas do dashboard"));
  }
}

export type RolePermissionsMap = Record<ConfigurableRole, RolePermissions>;

export async function getRolePermissionsApi(ongId: string): Promise<RolePermissionsMap> {
  try {
    const { data } = await api.get(`/ong/${ongId}/permissions`);
    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Erro ao carregar permissões"));
  }
}

export async function updateRolePermissionsApi(
  ongId: string,
  role: ConfigurableRole,
  permissions: RolePermissions,
): Promise<RolePermissionsMap> {
  try {
    const { data } = await api.put(`/ong/${ongId}/permissions`, { role, permissions });
    return data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error, "Erro ao salvar permissões"));
  }
}
