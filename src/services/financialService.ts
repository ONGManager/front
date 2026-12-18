import { api, getApiErrorMessage } from "./api";

export interface Financial {
  id: string;
  ongId: string;
  type: "receita" | "despesa";
  amount: number;
  description: string;
  /** Nome da categoria (cópia, usada em listas e relatórios) */
  category: string;
  categoryId: string | null;
  /** null = lançamento geral da organização */
  projectId: string | null;
  project?: { id: string; name: string } | null;
  date: string;
  status: "pendente" | "confirmado";
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

/** Valor do filtro de projeto que traz só os lançamentos sem projeto. */
export const GENERAL_PROJECT = "geral";

export interface FinancialListFilters {
  /** id do projeto ou GENERAL_PROJECT */
  projectId?: string;
  type?: "receita" | "despesa";
  status?: "pendente" | "confirmado";
  categoryId?: string;
  startDate?: string;
  endDate?: string;
  orderBy?: "date" | "amount" | "createdAt";
  orderDir?: "asc" | "desc";
}

export interface FinancialListResponse {
  data: Financial[];
  pagination: {
    total: number;
    skip: number;
    take: number;
  };
}

export interface FinancialSummary {
  totalReceitas: number;
  receitaCount: number;
  totalDespesas: number;
  despesaCount: number;
  balance: number;
}

export interface CreateFinancialInput {
  type: Financial["type"];
  amount: number;
  description: string;
  categoryId: string;
  projectId?: string | null;
  date: string;
  status?: Financial["status"];
  notes?: string;
}

export interface UpdateFinancialInput {
  type?: Financial["type"];
  amount?: number;
  description?: string;
  categoryId?: string;
  projectId?: string | null;
  date?: string;
  status?: Financial["status"];
  notes?: string;
}

export interface FinancialCategory {
  id: string;
  ongId: string;
  type: Financial["type"];
  name: string;
  /** Quantidade de lançamentos que usam a categoria */
  usage?: number;
}

export interface Project {
  id: string;
  ongId: string;
  name: string;
  /** false = arquivado: não recebe lançamentos novos */
  active: boolean;
  /** Quantidade de lançamentos do projeto */
  usage?: number;
}

const wrap = async <T,>(fn: () => Promise<T>, fallback: string): Promise<T> => {
  try {
    return await fn();
  } catch (error) {
    throw new Error(getApiErrorMessage(error, fallback));
  }
};

export const categoryService = {
  list: (ongId: string) =>
    wrap(async () => (await api.get(`/ong/${ongId}/financial/categories`)).data as FinancialCategory[], "Erro ao carregar categorias"),
  create: (ongId: string, type: Financial["type"], name: string) =>
    wrap(async () => (await api.post(`/ong/${ongId}/financial/categories`, { type, name })).data as FinancialCategory, "Erro ao criar categoria"),
  rename: (ongId: string, id: string, name: string) =>
    wrap(async () => (await api.patch(`/ong/${ongId}/financial/categories/${id}`, { name })).data as FinancialCategory, "Erro ao renomear categoria"),
  remove: (ongId: string, id: string) =>
    wrap(async () => (await api.delete(`/ong/${ongId}/financial/categories/${id}`)).data as { message: string }, "Erro ao excluir categoria"),
};

export const projectService = {
  list: (ongId: string) =>
    wrap(async () => (await api.get(`/ong/${ongId}/financial/projects`)).data as Project[], "Erro ao carregar projetos"),
  create: (ongId: string, name: string) =>
    wrap(async () => (await api.post(`/ong/${ongId}/financial/projects`, { name })).data as Project, "Erro ao criar projeto"),
  update: (ongId: string, id: string, data: { name?: string; active?: boolean }) =>
    wrap(async () => (await api.patch(`/ong/${ongId}/financial/projects/${id}`, data)).data as Project, "Erro ao atualizar projeto"),
  remove: (ongId: string, id: string) =>
    wrap(async () => (await api.delete(`/ong/${ongId}/financial/projects/${id}`)).data as { message: string }, "Erro ao excluir projeto"),
};

export const financialService = {
  async list(
    ongId: string,
    skip?: number,
    take?: number,
    filter?: FinancialListFilters,
  ): Promise<FinancialListResponse> {
    const response = await api.get(`/ong/${ongId}/financial`, {
      params: {
        skip: skip || 0,
        take: take || 10,
        ...filter,
      },
    });
    return response.data as FinancialListResponse;
  },

  async summary(
    ongId: string,
    query?: Pick<FinancialListFilters, "startDate" | "endDate" | "projectId">,
  ): Promise<FinancialSummary> {
    const response = await api.get(`/ong/${ongId}/financial/summary`, {
      params: query,
    });
    return response.data as FinancialSummary;
  },

  async create(ongId: string, data: CreateFinancialInput): Promise<Financial> {
    const response = await api.post(`/ong/${ongId}/financial`, data);
    return response.data as Financial;
  },

  async update(
    ongId: string,
    id: string,
    data: UpdateFinancialInput,
  ): Promise<Financial> {
    const response = await api.put(`/ong/${ongId}/financial/${id}`, data);
    return response.data as Financial;
  },

  async delete(ongId: string, id: string): Promise<{ message: string }> {
    const response = await api.delete(`/ong/${ongId}/financial/${id}`);
    return response.data as { message: string };
  },

  async exportReport(
    ongId: string,
    format: "csv" | "pdf",
    filter?: FinancialListFilters,
  ): Promise<Blob> {
    const response = await api.get(`/ong/${ongId}/financial/export`, {
      params: {
        format,
        ...filter,
      },
      responseType: "blob",
    });
    return response.data as Blob;
  },
};

