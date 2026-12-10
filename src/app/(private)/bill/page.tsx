"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  financialService,
  type Financial,
  type FinancialSummary,
} from "@/src/services/financialService";
import {
  TextField,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
} from "@mui/material";
import {
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalButton,
  ConfirmModal,
} from "@/src/components/Modal";
import { getOngApi } from "@/src/services/ongService";
import PageHeader from "@/src/components/PageHeader";
import { IconArrowDownLeft, IconArrowUpRight, IconEdit, IconFileDown, IconPlus, IconTrash } from "@/src/components/icons";
import { toast } from "sonner";

// Data no fuso local (YYYY-MM-DD) para inputs type="date"; toISOString usaria UTC e pularia de dia à noite
function toLocalDateInput(value: Date | string = new Date()) {
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function Bill() {
  const router = useRouter();

  // Estados principais
  const [financials, setFinancials] = useState<Financial[]>([]);
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState<FinancialSummary | null>(null);
  const [filterType, setFilterType] = useState<"all" | "receita" | "despesa">(
    "all",
  );
  const [filterStatus, setFilterStatus] = useState<
    "all" | "pendente" | "confirmado"
  >("all");
  const [ongId, setOngId] = useState<string>("");
  const [userRole, setUserRole] = useState<string>("");

  // Apenas administradores e gestores financeiros podem criar, editar e excluir lançamentos
  const canManage = userRole === "admin" || userRole === "finance_manager";

  // Estados do Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [editingFinancialId, setEditingFinancialId] = useState<string | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [financialToDelete, setFinancialToDelete] = useState<Financial | null>(
    null,
  );
  const [exportingFormat, setExportingFormat] = useState<"csv" | "pdf" | null>(
    null,
  );
  const [formData, setFormData] = useState({
    description: "",
    type: "despesa" as "receita" | "despesa",
    amount: "",
    category: "outro",
    date: toLocalDateInput(),
    status: "confirmado" as "pendente" | "confirmado",
    notes: "",
  });

  // Carrega a organização do localStorage e monitora filtros para atualizar a lista
  useEffect(() => {
    const storedOngId = localStorage.getItem("selectedOngId");
    if (!storedOngId) {
      router.push("/OngSelector");
      return;
    }
    setOngId(storedOngId);
    loadData(storedOngId);
  }, [router, filterType, filterStatus]);

  // Carrega o cargo do usuário na organização selecionada
  useEffect(() => {
    const storedOngId = localStorage.getItem("selectedOngId");
    if (!storedOngId) return;
    getOngApi(storedOngId)
      .then((ongData) => setUserRole(ongData.userRole))
      .catch(() => setUserRole(""));
  }, []);

  // Função única para buscar dados do backend
  const loadData = async (currentOngId: string) => {
    try {
      setLoading(true);
      const filter: any = {};
      if (filterType !== "all") filter.type = filterType;
      if (filterStatus !== "all") filter.status = filterStatus;

      const result = await financialService.list(currentOngId, 0, 100, filter);
      setFinancials(result.data);

      const summaryData = await financialService.summary(currentOngId);
      setSummary(summaryData);
    } catch (error) {
      console.error("Erro ao carregar contas:", error);
      toast.error("Erro ao carregar contas");
    } finally {
      setLoading(false);
    }
  };

  // Funções de controle do Modal
  const openCreateModal = () => {
    setModalMode("create");
    setEditingFinancialId(null);
    setFormData({
      description: "",
      type: "despesa",
      amount: "",
      category: "outro",
      date: toLocalDateInput(),
      status: "confirmado",
      notes: "",
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setModalMode("create");
    setEditingFinancialId(null);
  };

  const openEditModal = (financial: Financial) => {
    setModalMode("edit");
    setEditingFinancialId(financial.id);
    setFormData({
      description: financial.description,
      type: financial.type,
      amount: formatMoneyInput(
        String(Math.round(Number(financial.amount) * 100)),
      ),
      category: financial.category,
      date: toLocalDateInput(financial.date),
      status: financial.status,
      notes: financial.notes || "",
    });
    setModalOpen(true);
  };

  const openDeleteDialog = (financial: Financial) => {
    setFinancialToDelete(financial);
    setDeleteDialogOpen(true);
  };

  const closeDeleteDialog = () => {
    if (deleting) {
      return;
    }

    setDeleteDialogOpen(false);
    setFinancialToDelete(null);
  };

  const formatMoneyInput = (value: string) => {
    const digits = value.replace(/\D/g, "");

    if (!digits) {
      return "";
    }

    const amount = Number(digits) / 100;

    return new Intl.NumberFormat("pt-BR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  const parseMoneyInput = (value: string) => {
    const normalized = value.replace(/\./g, "").replace(",", ".");
    return Number(normalized.replace(/[^\d.-]/g, ""));
  };

  const handleFormChange = (field: string, value: any) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSubmit = async () => {
    if (!formData.description.trim()) {
      toast.error("Descrição é obrigatória");
      return;
    }

    if (!formData.amount || parseMoneyInput(formData.amount) <= 0) {
      toast.error("Valor deve ser maior que zero");
      return;
    }

    if (!formData.category.trim()) {
      toast.error("Categoria é obrigatória");
      return;
    }

    setSubmitting(true);
    try {
      const basePayload = {
        description: formData.description,
        type: formData.type,
        amount: parseMoneyInput(formData.amount),
        category: formData.category,
        // Meio-dia local evita que a data volte um dia ao converter para UTC
        date: new Date(`${formData.date}T12:00:00`).toISOString(),
        notes: formData.notes || undefined,
      };

      if (modalMode === "edit" && editingFinancialId) {
        await financialService.update(ongId, editingFinancialId, {
          ...basePayload,
          status: formData.status,
        });
        toast.success("Conta atualizada com sucesso!");
      } else {
        await financialService.create(ongId, basePayload);
        toast.success("Conta adicionada com sucesso!");
      }

      closeModal();
      loadData(ongId);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Erro ao salvar conta",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!financialToDelete) {
      return;
    }

    setDeleting(true);
    try {
      await financialService.delete(ongId, financialToDelete.id);
      toast.success("Movimento excluído com sucesso!");
      setDeleteDialogOpen(false);
      setFinancialToDelete(null);
      loadData(ongId);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Erro ao excluir movimento",
      );
    } finally {
      setDeleting(false);
    }
  };

  // Funções de formatação visual
  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  };

  const isEditMode = modalMode === "edit";

  const handleModalClose = (_event?: unknown, reason?: string) => {
    if (submitting) {
      return;
    }

    if (reason === "backdropClick" || reason === "escapeKeyDown") {
      setModalOpen(false);
      return;
    }

    setModalOpen(false);
  };

  const handleExport = async (format: "csv" | "pdf") => {
    if (!ongId) return;
    try {
      setExportingFormat(format);
      const filter: any = {};
      if (filterType !== "all") filter.type = filterType;
      if (filterStatus !== "all") filter.status = filterStatus;

      const blob = await financialService.exportReport(ongId, format, filter);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.style.display = "none";
      a.href = url;
      a.download = `relatorio_financeiro_${new Date().toISOString().split("T")[0]}.${format}`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
      }, 100);
      toast.success(`Relatório ${format.toUpperCase()} baixado com sucesso!`);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : `Erro ao exportar relatório em ${format.toUpperCase()}`,
      );
    } finally {
      setExportingFormat(null);
    }
  };

  const typeChips: { value: typeof filterType; label: string }[] = [
    { value: "all", label: "Todos" },
    { value: "receita", label: "Receitas" },
    { value: "despesa", label: "Despesas" },
  ];
  const statusChips: { value: typeof filterStatus; label: string }[] = [
    { value: "all", label: "Todos" },
    { value: "confirmado", label: "Confirmados" },
    { value: "pendente", label: "Pendentes" },
  ];
  const chip = (active: boolean) =>
    `h-9 px-3.5 rounded-full text-sm font-semibold border transition-colors cursor-pointer ${
      active
        ? "bg-brand-900 text-white border-brand-900 dark:bg-brand-400 dark:text-brand-950 dark:border-brand-400"
        : "bg-[var(--card)] text-[var(--text)] border-[var(--card-border)] hover:bg-[var(--surface-hover)]"
    }`;
  const hoje = new Date();
  const mesAtual = hoje.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

  return (
    <div>
      <PageHeader
        title="Financeiro"
        subtitle={mesAtual.charAt(0).toUpperCase() + mesAtual.slice(1)}
        actions={
          <>
            <button type="button" className="btn-secondary" onClick={() => handleExport("csv")} disabled={exportingFormat !== null}>
              <IconFileDown className="w-[18px] h-[18px] text-brand-600 dark:text-brand-400" />
              {exportingFormat === "csv" ? "Exportando..." : "Planilha CSV"}
            </button>
            <button type="button" className="btn-secondary" onClick={() => handleExport("pdf")} disabled={exportingFormat !== null}>
              <IconFileDown className="w-[18px] h-[18px] text-coral-600" />
              {exportingFormat === "pdf" ? "Exportando..." : "Relatório PDF"}
            </button>
            {canManage && (
              <button type="button" className="btn-primary" onClick={openCreateModal}>
                <IconPlus className="w-[18px] h-[18px]" />
                Novo lançamento
              </button>
            )}
          </>
        }
      />

      {/* Resumo */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <article className="rounded-[18px] bg-brand-900 dark:bg-brand-950 dark:border dark:border-brand-800 text-white px-6 py-6 flex flex-col gap-2">
          <span className="text-sm font-semibold text-brand-200">Saldo atual</span>
          <span className={`text-[32px] leading-none font-extrabold tracking-tight tabular-nums ${summary && summary.balance < 0 ? "text-coral-300" : ""}`}>
            {summary ? formatCurrency(summary.balance) : "R$ 0,00"}
          </span>
          <span className="text-[13px] text-brand-200">Receitas menos despesas confirmadas</span>
        </article>
        <article className="card px-6 py-6 flex flex-col gap-3">
          <span className="flex items-center gap-2.5 text-sm font-semibold text-[var(--muted)]">
            <span className="w-8 h-8 rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-900 dark:text-brand-300 flex items-center justify-center">
              <IconArrowUpRight className="w-4 h-4" />
            </span>
            Receitas
          </span>
          <span className="text-[28px] leading-none font-extrabold tracking-tight tabular-nums text-brand-700 dark:text-brand-400">
            {summary ? formatCurrency(summary.totalReceitas) : "R$ 0,00"}
          </span>
          <span className="text-[13px] text-[var(--muted)]">{summary?.receitaCount || 0} lançamentos confirmados</span>
        </article>
        <article className="card px-6 py-6 flex flex-col gap-3">
          <span className="flex items-center gap-2.5 text-sm font-semibold text-[var(--muted)]">
            <span className="w-8 h-8 rounded-lg bg-coral-50 text-coral-700 dark:bg-coral-950 dark:text-coral-300 flex items-center justify-center">
              <IconArrowDownLeft className="w-4 h-4" />
            </span>
            Despesas
          </span>
          <span className="text-[28px] leading-none font-extrabold tracking-tight tabular-nums text-coral-700 dark:text-coral-400">
            {summary ? formatCurrency(summary.totalDespesas) : "R$ 0,00"}
          </span>
          <span className="text-[13px] text-[var(--muted)]">{summary?.despesaCount || 0} lançamentos confirmados</span>
        </article>
      </section>

      {/* Lançamentos */}
      <section className="card mt-5 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-[var(--card-border)]">
          <h2 className="text-[17px] font-bold text-[var(--text)]">Lançamentos</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1.5" role="group" aria-label="Filtrar por tipo">
              {typeChips.map((c) => (
                <button key={c.value} type="button" className={chip(filterType === c.value)} onClick={() => setFilterType(c.value)}>
                  {c.label}
                </button>
              ))}
            </div>
            <span className="w-px h-6 bg-[var(--card-border)] mx-1" aria-hidden="true" />
            <div className="flex gap-1.5" role="group" aria-label="Filtrar por status">
              {statusChips.map((c) => (
                <button key={c.value} type="button" className={chip(filterStatus === c.value)} onClick={() => setFilterStatus(c.value)}>
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-[var(--table-head)] text-left text-xs font-bold uppercase tracking-[0.06em] text-[var(--muted)]">
                <th className="px-6 py-3">Descrição</th>
                <th className="px-4 py-3">Categoria</th>
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Valor</th>
                {canManage && <th className="px-6 py-3 w-[96px]"><span className="sr-only">Ações</span></th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-[var(--muted)]">Carregando...</td>
                </tr>
              ) : financials.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-[var(--muted)]">Nenhum lançamento encontrado.</td>
                </tr>
              ) : (
                financials.map((financial) => {
                  const receita = financial.type === "receita";
                  return (
                    <tr key={financial.id} className="group border-t border-[var(--card-border)] hover:bg-[var(--surface-hover)] transition-colors">
                      <td className="px-6 py-3.5">
                        <span className="block text-[15px] font-semibold text-[var(--text)]">{financial.description}</span>
                        {financial.notes && (
                          <span className="block text-[13px] text-[var(--muted)] truncate max-w-[360px]">{financial.notes}</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-[15px] text-[var(--muted)] capitalize">{financial.category}</td>
                      <td className="px-4 py-3.5 text-[15px] text-[var(--muted)] whitespace-nowrap">
                        {new Date(financial.date).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                            financial.status === "confirmado"
                              ? "bg-brand-50 text-brand-700 dark:bg-brand-900 dark:text-brand-200"
                              : "bg-[var(--surface-hover)] text-[var(--muted)]"
                          }`}
                        >
                          {financial.status === "confirmado" ? (receita ? "Recebido" : "Pago") : "Pendente"}
                        </span>
                      </td>
                      <td
                        className={`px-4 py-3.5 text-right text-[15px] font-bold tabular-nums whitespace-nowrap ${
                          receita ? "text-brand-700 dark:text-brand-400" : "text-coral-700 dark:text-coral-400"
                        }`}
                      >
                        {receita ? "+ " : "− "}
                        {formatCurrency(Number(financial.amount))}
                      </td>
                      {canManage && (
                        <td className="px-6 py-3.5">
                          <div className="flex justify-end gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => openEditModal(financial)}
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--muted)] hover:bg-[var(--card)] hover:text-[var(--accent)] cursor-pointer"
                              aria-label={`Editar ${financial.description}`}
                              title="Editar"
                            >
                              <IconEdit className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openDeleteDialog(financial)}
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--muted)] hover:bg-red-500/10 hover:text-red-600 cursor-pointer"
                              aria-label={`Excluir ${financial.description}`}
                              title="Excluir"
                            >
                              <IconTrash className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal de adicionar conta */}
      <Modal
        open={modalOpen}
        onClose={handleModalClose}
        maxWidth="md"
        preventClose={submitting}
      >
        <ModalHeader
          title={isEditMode ? "Editar Conta" : "Adicionar Nova Conta"}
          subtitle={
            isEditMode
              ? "Modifique os valores, categoria e status do lançamento financeiro."
              : "Registre um novo lançamento de receita ou despesa para a organização."
          }
          iconVariant="brand"
          icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
          onClose={handleModalClose}
          closeDisabled={submitting}
        />
        <ModalBody>
          <div className="mt-4">
            <div className="flex flex-col gap-5">
              <TextField
                label="Descrição"
                value={formData.description}
                onChange={(e) =>
                  handleFormChange("description", e.target.value)
                }
                fullWidth
                required
                placeholder="Ex: Aluguel do espaço, Doação recebida"
                disabled={submitting}
                sx={{
                  "& .MuiInputLabel-root": { color: "var(--muted)" },
                  "& .MuiInputLabel-root.Mui-focused": {
                    color: "var(--text)",
                  },
                  "& .MuiOutlinedInput-root": {
                    color: "var(--text)",
                    bgcolor: "var(--input)",
                    borderRadius: 1,
                    minHeight: 48,
                    "& fieldset": { borderColor: "var(--input-border)" },
                    "&:hover fieldset": { borderColor: "var(--input-hover)" },
                    "&.Mui-focused fieldset": {
                      borderColor: "var(--input-ring)",
                    },
                  },
                }}
              />

              <FormControl fullWidth sx={{ minHeight: 48 }}>
                <InputLabel sx={{ color: "var(--muted)" }}>Tipo</InputLabel>
                <Select
                  value={formData.type}
                  onChange={(e) => handleFormChange("type", e.target.value)}
                  label="Tipo"
                  disabled={submitting}
                  sx={{
                    color: "var(--text)",
                    bgcolor: "var(--input)",
                    borderRadius: 1,
                    minHeight: 48,
                    "& .MuiOutlinedInput-notchedOutline": {
                      borderColor: "var(--input-border)",
                    },
                    "&:hover .MuiOutlinedInput-notchedOutline": {
                      borderColor: "var(--input-hover)",
                    },
                    "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
                      borderColor: "var(--input-ring)",
                    },
                  }}
                >
                  <MenuItem value="receita">+ Receita</MenuItem>
                  <MenuItem value="despesa">- Despesa</MenuItem>
                </Select>
              </FormControl>

              <TextField
                label="Valor (R$)"
                type="text"
                inputMode="decimal"
                value={formData.amount}
                onChange={(e) =>
                  handleFormChange("amount", formatMoneyInput(e.target.value))
                }
                fullWidth
                required
                placeholder="0,00"
                disabled={submitting}
                sx={{
                  "& .MuiInputLabel-root": { color: "var(--muted)" },
                  "& .MuiInputLabel-root.Mui-focused": {
                    color: "var(--text)",
                  },
                  "& .MuiOutlinedInput-root": {
                    color: "var(--text)",
                    bgcolor: "var(--input)",
                    borderRadius: 1,
                    minHeight: 48,
                    "& fieldset": { borderColor: "var(--input-border)" },
                    "&:hover fieldset": { borderColor: "var(--input-hover)" },
                    "&.Mui-focused fieldset": {
                      borderColor: "var(--input-ring)",
                    },
                  },
                }}
              />

              <FormControl fullWidth sx={{ minHeight: 48 }}>
                <InputLabel sx={{ color: "var(--muted)" }}>Status</InputLabel>
                <Select
                  value={formData.status}
                  onChange={(e) => handleFormChange("status", e.target.value)}
                  label="Status"
                  disabled={submitting}
                  sx={{
                    color: "var(--text)",
                    bgcolor: "var(--input)",
                    borderRadius: 1,
                    minHeight: 48,
                    "& .MuiOutlinedInput-notchedOutline": {
                      borderColor: "var(--input-border)",
                    },
                    "&:hover .MuiOutlinedInput-notchedOutline": {
                      borderColor: "var(--input-hover)",
                    },
                    "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
                      borderColor: "var(--input-ring)",
                    },
                  }}
                >
                  <MenuItem value="confirmado">Confirmado</MenuItem>
                  <MenuItem value="pendente">Pendente</MenuItem>
                </Select>
              </FormControl>

              <TextField
                label="Categoria"
                value={formData.category}
                onChange={(e) => handleFormChange("category", e.target.value)}
                fullWidth
                required
                placeholder="Ex: Aluguel, Salário, Doação"
                disabled={submitting}
                sx={{
                  "& .MuiInputLabel-root": { color: "var(--muted)" },
                  "& .MuiInputLabel-root.Mui-focused": {
                    color: "var(--text)",
                  },
                  "& .MuiOutlinedInput-root": {
                    color: "var(--text)",
                    bgcolor: "var(--input)",
                    borderRadius: 1,
                    minHeight: 48,
                    "& fieldset": { borderColor: "var(--input-border)" },
                    "&:hover fieldset": { borderColor: "var(--input-hover)" },
                    "&.Mui-focused fieldset": {
                      borderColor: "var(--input-ring)",
                    },
                  },
                }}
              />

              <TextField
                label="Data"
                type="date"
                value={formData.date}
                onChange={(e) => handleFormChange("date", e.target.value)}
                fullWidth
                required
                InputLabelProps={{ shrink: true }}
                disabled={submitting}
                sx={{
                  "& .MuiInputLabel-root": { color: "var(--muted)" },
                  "& .MuiInputLabel-root.Mui-focused": {
                    color: "var(--text)",
                  },
                  "& .MuiOutlinedInput-root": {
                    color: "var(--text)",
                    bgcolor: "var(--input)",
                    borderRadius: 1,
                    minHeight: 48,
                    "& fieldset": { borderColor: "var(--input-border)" },
                    "&:hover fieldset": { borderColor: "var(--input-hover)" },
                    "&.Mui-focused fieldset": {
                      borderColor: "var(--input-ring)",
                    },
                  },
                }}
              />

              <TextField
                label="Notas (opcional)"
                value={formData.notes}
                onChange={(e) => handleFormChange("notes", e.target.value)}
                fullWidth
                multiline
                rows={3}
                placeholder="Observações adicionais..."
                disabled={submitting}
                sx={{
                  "& .MuiInputLabel-root": { color: "var(--muted)" },
                  "& .MuiInputLabel-root.Mui-focused": {
                    color: "var(--text)",
                  },
                  "& .MuiOutlinedInput-root": {
                    color: "var(--text)",
                    bgcolor: "var(--input)",
                    borderRadius: 1,
                    minHeight: 78,
                    "& fieldset": { borderColor: "var(--input-border)" },
                    "&:hover fieldset": { borderColor: "var(--input-hover)" },
                    "&.Mui-focused fieldset": {
                      borderColor: "var(--input-ring)",
                    },
                  },
                }}
              />
            </div>
          </div>
        </ModalBody>
        <ModalFooter>
          <ModalButton
            type="button"
            variant="secondary"
            onClick={closeModal}
            disabled={submitting}
            className="w-full sm:w-auto"
          >
            Cancelar
          </ModalButton>
          <ModalButton
            type="button"
            variant="primary"
            onClick={handleSubmit}
            loading={submitting}
            className="w-full sm:w-auto"
          >
            {isEditMode ? "Salvar Alterações" : "Adicionar Movimento"}
          </ModalButton>
        </ModalFooter>
      </Modal>

      {/* Modal de Excluir Movimento */}
      <ConfirmModal
        open={deleteDialogOpen}
        onClose={closeDeleteDialog}
        onConfirm={handleDelete}
        title="Excluir Movimento"
        description="Tem certeza que deseja excluir esse movimento financeiro? Essa ação não pode ser desfeita."
        itemName={
          financialToDelete
            ? `${financialToDelete.description} - ${formatCurrency(Number(financialToDelete.amount))}`
            : undefined
        }
        confirmText="Excluir Movimento"
        cancelText="Cancelar"
        variant="danger"
        loading={deleting}
      />
    </div>
  );
}
