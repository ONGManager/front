import { api, getApiErrorMessage } from "./api";

export type DonationMethod = "pix" | "dinheiro" | "transferencia" | "cartao" | "boleto" | "outro";
export type DonationStatus = "pendente" | "aprovada" | "recusada";
export type DonorType = "pf" | "pj";

export const METHOD_LABELS: Record<DonationMethod, string> = {
  pix: "PIX",
  dinheiro: "Dinheiro",
  transferencia: "Transferência",
  cartao: "Cartão",
  boleto: "Boleto",
  outro: "Outro",
};

export interface Donor {
  id: string;
  name: string;
  type: DonorType;
  document: string | null;
  email: string | null;
  phone: string | null;
  notes: string | null;
  totalDonated: number;
  donationsCount: number;
  lastDonationAt: string | null;
}

export interface Donation {
  id: string;
  donorId: string | null;
  donor: { id: string; name: string; type: DonorType } | null;
  /** A API envia o Decimal como texto */
  amount: string;
  date: string;
  method: DonationMethod;
  status: DonationStatus;
  notes: string | null;
  eventId: string | null;
  event: { id: string; title: string } | null;
  accountId: string | null;
  account: { id: string; name: string } | null;
}

/** Resumo do período filtrado (sem filtro: mês atual). */
export interface DonationSummary {
  total: number;
  count: number;
  /** Período anterior de mesmo tamanho; null quando o período não tem início ou fim */
  previousTotal: number | null;
  donors: number;
  pendingCount: number;
  methods: { method: DonationMethod; total: number }[];
}

export interface DonorInput {
  name: string;
  type: DonorType;
  document: string;
  email: string;
  phone: string;
  notes: string;
}

export interface DonationInput {
  donorId: string | null;
  eventId: string | null;
  accountId: string | null;
  amount: number;
  date: string;
  method: DonationMethod;
  notes: string;
}

export interface Page<T> {
  data: T[];
  pagination: { total: number; skip: number; take: number };
}

export interface ListParams {
  skip?: number;
  take?: number;
  search?: string;
}

export interface DateRange {
  startDate?: string;
  endDate?: string;
}

const request = async <T,>(call: () => Promise<{ data: T }>, fallback: string): Promise<T> => {
  try {
    return (await call()).data;
  } catch (error) {
    throw new Error(getApiErrorMessage(error, fallback));
  }
};

export const donorService = {
  list: (ongId: string, params: ListParams & { document?: string } = {}) =>
    request(() => api.get<Page<Donor>>(`/ong/${ongId}/donors`, { params }), "Erro ao carregar doadores"),
  create: (ongId: string, data: DonorInput) =>
    request(() => api.post<Donor>(`/ong/${ongId}/donors`, data), "Erro ao cadastrar doador"),
  update: (ongId: string, id: string, data: DonorInput) =>
    request(() => api.put<Donor>(`/ong/${ongId}/donors/${id}`, data), "Erro ao atualizar doador"),
  remove: (ongId: string, id: string) =>
    request(() => api.delete<{ message: string }>(`/ong/${ongId}/donors/${id}`), "Erro ao excluir doador"),
};

export const donationService = {
  list: (ongId: string, params: ListParams & DateRange & { status?: DonationStatus; eventId?: string } = {}) =>
    request(() => api.get<Page<Donation>>(`/ong/${ongId}/donations`, { params }), "Erro ao carregar doações"),
  summary: (ongId: string, params: DateRange = {}) =>
    request(
      () => api.get<DonationSummary>(`/ong/${ongId}/donations/summary`, { params }),
      "Erro ao carregar o resumo",
    ),
  create: (ongId: string, data: DonationInput) =>
    request(() => api.post<Donation>(`/ong/${ongId}/donations`, data), "Erro ao registrar doação"),
  update: (ongId: string, id: string, data: DonationInput) =>
    request(() => api.put<Donation>(`/ong/${ongId}/donations/${id}`, data), "Erro ao atualizar doação"),
  setStatus: (ongId: string, id: string, status: "aprovada" | "recusada") =>
    request(() => api.patch<Donation>(`/ong/${ongId}/donations/${id}/status`, { status }), "Erro ao alterar o status"),
  remove: (ongId: string, id: string) =>
    request(() => api.delete<{ message: string }>(`/ong/${ongId}/donations/${id}`), "Erro ao excluir doação"),
};
