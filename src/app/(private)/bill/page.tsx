"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  financialService,
  categoryService,
  projectService,
  accountService,
  GENERAL_PROJECT,
  type BankAccount,
  type Project,
  type Financial,
  type FinancialCategory,
  type FinancialSummary,
  type FinancialListFilters,
} from "@/src/services/financialService";
import CategoryManager from "@/src/components/CategoryManager";
import ProjectManager from "@/src/components/ProjectManager";
import AccountManager from "@/src/components/AccountManager";
import DateRangeFilter, { ALL_TIME, dateRangeLabel, dateRangeParams, type DateRangeValue } from "@/src/components/DateRangeFilter";
import { Field, Select, DatePicker } from "@/src/components/form";
import {
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalButton,
  ConfirmModal,
} from "@/src/components/Modal";
import { useOng } from "@/src/hooks/useOng";
import PageHeader from "@/src/components/PageHeader";
import { IconArrowDownLeft, IconArrowUpRight, IconEdit, IconFileDown, IconPlus, IconTrash } from "@/src/components/icons";
import { toast } from "sonner";

// Data no fuso local (YYYY-MM-DD) para o DatePicker; toISOString usaria UTC e pularia de dia à noite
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
  const [filterCategory, setFilterCategory] = useState<string>("");
  const [ongId, setOngId] = useState<string>("");
  const { access } = useOng();
  const [categories, setCategories] = useState<FinancialCategory[]>([]);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectsOpen, setProjectsOpen] = useState(false);
  // "" = todos, GENERAL_PROJECT = sem projeto, ou o id do projeto
  const [filterProject, setFilterProject] = useState("");
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [accountsOpen, setAccountsOpen] = useState(false);
  // "" = todas as contas
  const [filterAccount, setFilterAccount] = useState("");
  // Período pela data do lançamento: vale para o resumo, a lista e a exportação
  const [period, setPeriod] = useState<DateRangeValue>(ALL_TIME);

  // Criar, editar e excluir lançamentos depende da permissão do cargo (definida pelo gestor)
  const canManage = access.permissions.finance === "manage";

  // Nova categoria direto no lançamento
  const [newCatOpen, setNewCatOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [creatingCat, setCreatingCat] = useState(false);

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
    categoryId: "",
    projectId: "",
    accountId: "",
    date: toLocalDateInput(),
    status: "confirmado" as "pendente" | "confirmado",
    notes: "",
  });

  const currentFilter = useCallback(() => {
    const filter: FinancialListFilters = { ...dateRangeParams(period) };
    if (filterType !== "all") filter.type = filterType;
    if (filterStatus !== "all") filter.status = filterStatus;
    if (filterCategory) filter.categoryId = filterCategory;
    if (filterProject) filter.projectId = filterProject;
    if (filterAccount) filter.accountId = filterAccount;
    return filter;
  }, [filterType, filterStatus, filterCategory, filterProject, filterAccount, period]);

  // Função única para buscar dados do backend (refeita quando os filtros mudam)
  const loadData = useCallback(
    async (currentOngId: string) => {
      try {
        setLoading(true);
        const result = await financialService.list(currentOngId, 0, 100, currentFilter());
        setFinancials(result.data);

        const summaryData = await financialService.summary(currentOngId, {
          ...dateRangeParams(period),
          ...(filterProject && { projectId: filterProject }),
          ...(filterAccount && { accountId: filterAccount }),
        });
        setSummary(summaryData);
      } catch (error) {
        console.error("Erro ao carregar contas:", error);
        toast.error("Erro ao carregar contas");
      } finally {
        setLoading(false);
      }
    },
    [currentFilter, filterProject, filterAccount, period],
  );

  // Carrega a organização do localStorage e monitora filtros para atualizar a lista
  useEffect(() => {
    const storedOngId = localStorage.getItem("selectedOngId");
    if (!storedOngId) {
      router.push("/organizacoes");
      return;
    }
    setOngId(storedOngId);
    loadData(storedOngId);
  }, [router, loadData]);

  // Categorias da organização (as permissões do cargo vêm do layout, via useOng)
  useEffect(() => {
    const storedOngId = localStorage.getItem("selectedOngId");
    if (!storedOngId) return;
    categoryService
      .list(storedOngId)
      .then(setCategories)
      .catch(() => setCategories([]));
    projectService
      .list(storedOngId)
      .then(setProjects)
      .catch(() => toast.error("Erro ao carregar projetos"));
    accountService
      .list(storedOngId)
      .then(setAccounts)
      .catch(() => toast.error("Erro ao carregar contas"));
  }, []);

  // Recarrega depois de lançar ou excluir: o saldo de cada conta muda
  const loadAccounts = async () => {
    try {
      const list = await accountService.list(ongId);
      setAccounts(list);
      if (filterAccount && !list.some((a) => a.id === filterAccount)) setFilterAccount("");
    } catch {
      toast.error("Erro ao carregar contas");
    }
  };

  const loadProjects = async () => {
    try {
      const list = await projectService.list(ongId);
      setProjects(list);
      // O projeto filtrado foi excluído: volta para todos
      if (filterProject && filterProject !== GENERAL_PROJECT && !list.some((p) => p.id === filterProject)) {
        setFilterProject("");
      }
    } catch {
      toast.error("Erro ao carregar projetos");
    }
  };

  const loadCategories = async (currentOngId = ongId) => {
    if (!currentOngId) return;
    try {
      setCategories(await categoryService.list(currentOngId));
    } catch {
      setCategories([]);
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
      categoryId: "",
      // Já vem com o projeto que está filtrado na tela
      projectId: projects.find((p) => p.id === filterProject && p.active)?.id ?? "",
      // E com a conta filtrada, ou a única conta ativa
      accountId:
        accounts.find((a) => a.id === filterAccount && a.active)?.id ??
        (accounts.filter((a) => a.active).length === 1 ? accounts.find((a) => a.active)!.id : ""),
      date: toLocalDateInput(),
      status: "confirmado",
      notes: "",
    });
    setNewCatOpen(false);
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
      categoryId: financial.categoryId ?? "",
      projectId: financial.projectId ?? "",
      accountId: financial.accountId ?? "",
      date: toLocalDateInput(financial.date),
      status: financial.status,
      notes: financial.notes || "",
    });
    setNewCatOpen(false);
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

  const handleFormChange = <K extends keyof typeof formData>(field: K, value: (typeof formData)[K]) => {
    setFormData((prev) => {
      const next = { ...prev, [field]: value };
      // Categoria é por tipo: ao trocar receita/despesa, limpa a que não serve mais
      if (field === "type" && prev.categoryId) {
        const cat = categories.find((c) => c.id === prev.categoryId);
        if (cat && cat.type !== value) next.categoryId = "";
      }
      return next;
    });
  };

  const handleCreateCategory = async () => {
    const name = newCatName.trim();
    if (!name) return;
    setCreatingCat(true);
    try {
      const created = await categoryService.create(ongId, formData.type, name);
      await loadCategories();
      handleFormChange("categoryId", created.id);
      setNewCatName("");
      setNewCatOpen(false);
      toast.success(`Categoria "${created.name}" criada`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao criar categoria");
    } finally {
      setCreatingCat(false);
    }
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

    if (!formData.categoryId) {
      toast.error("Escolha uma categoria");
      return;
    }

    setSubmitting(true);
    try {
      const basePayload = {
        description: formData.description,
        type: formData.type,
        amount: parseMoneyInput(formData.amount),
        categoryId: formData.categoryId,
        projectId: formData.projectId || null,
        accountId: formData.accountId || null,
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
        await financialService.create(ongId, { ...basePayload, status: formData.status });
        toast.success("Conta adicionada com sucesso!");
      }

      closeModal();
      loadData(ongId);
      loadCategories();
      loadProjects();
      loadAccounts();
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
      loadCategories();
      loadProjects();
      loadAccounts();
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
      const blob = await financialService.exportReport(ongId, format, currentFilter());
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
  const allTime = period.preset === "all";

  return (
    <div>
      <PageHeader
        title="Financeiro"
        subtitle={dateRangeLabel(period)}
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
              <button type="button" className="btn-secondary" onClick={() => setCategoriesOpen(true)}>
                <svg className="w-[18px] h-[18px] text-[var(--muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5a1.99 1.99 0 011.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                </svg>
                Categorias
              </button>
            )}
            {canManage && (
              <button type="button" className="btn-secondary" onClick={() => setProjectsOpen(true)}>
                Projetos
              </button>
            )}
            <button type="button" className="btn-secondary" onClick={() => setAccountsOpen(true)}>
              Contas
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

      {/* Projeto, conta e período: valem para o resumo, a lista e a exportação */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="w-full sm:w-[280px]">
          <Select
            aria-label="Filtrar por projeto"
            value={filterProject}
            onChange={setFilterProject}
            options={[
              { value: "", label: "Todos os projetos e geral" },
              { value: GENERAL_PROJECT, label: "Geral (sem projeto)" },
              ...projects.map((p) => ({ value: p.id, label: p.active ? p.name : `${p.name} (arquivado)` })),
            ]}
          />
        </div>
        {accounts.length > 0 && (
          <div className="w-full sm:w-[240px]">
            <Select
              aria-label="Filtrar por conta"
              value={filterAccount}
              onChange={setFilterAccount}
              options={[
                { value: "", label: "Todas as contas" },
                ...accounts.map((a) => ({ value: a.id, label: a.active ? a.name : `${a.name} (arquivada)` })),
              ]}
            />
          </div>
        )}
        <DateRangeFilter value={period} onChange={setPeriod} label="data do lançamento" />
      </div>

      {/* Resumo */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <article className="rounded-[18px] bg-brand-900 dark:bg-brand-950 dark:border dark:border-brand-800 text-white px-6 py-6 flex flex-col gap-2">
          <span className="text-sm font-semibold text-brand-200">{allTime ? "Saldo atual" : "Resultado do período"}</span>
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
            <span className="w-px h-6 bg-[var(--card-border)] mx-1" aria-hidden="true" />
            <div className="w-[210px]">
              <Select
                aria-label="Filtrar por categoria"
                value={filterCategory}
                onChange={setFilterCategory}
                className="h-9! text-sm rounded-full! px-3.5!"
                options={[
                  { value: "", label: "Todas as categorias" },
                  ...categories
                    .filter((c) => filterType === "all" || c.type === filterType)
                    .map((c) => ({
                      value: c.id,
                      label: c.name,
                      dot: c.type === "receita" ? "bg-brand-500" : "bg-coral-500",
                    })),
                ]}
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[980px]">
            <thead>
              <tr className="bg-[var(--table-head)] text-left text-xs font-bold uppercase tracking-[0.06em] text-[var(--muted)]">
                <th className="px-6 py-3">Descrição</th>
                <th className="px-4 py-3">Categoria</th>
                <th className="px-4 py-3">Projeto</th>
                <th className="px-4 py-3">Conta</th>
                <th className="px-4 py-3">Data</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Valor</th>
                {canManage && <th className="px-6 py-3 w-[96px]"><span className="sr-only">Ações</span></th>}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-[var(--muted)]">Carregando...</td>
                </tr>
              ) : financials.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-10 text-center text-[var(--muted)]">Nenhum lançamento encontrado.</td>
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
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 text-[14px] text-[var(--muted)]">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${receita ? "bg-brand-500" : "bg-coral-500"}`} aria-hidden="true" />
                          {financial.category || "Sem categoria"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-[14px] text-[var(--muted)]">{financial.project?.name ?? "Geral"}</td>
                      <td className="px-4 py-3.5 text-[14px] text-[var(--muted)]">{financial.account?.name ?? "—"}</td>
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
                      {canManage && financial.donation ? (
                        // Veio de uma doação: só muda pela tela de Doações (a API recusa aqui)
                        <td className="px-6 py-3.5 text-right text-[12px] text-[var(--muted)] whitespace-nowrap">
                          Via Doações
                        </td>
                      ) : canManage && (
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
          title={isEditMode ? "Editar lançamento" : "Novo lançamento"}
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
        <ModalBody className="flex flex-col gap-5">
          <Field label="Tipo">
            <div role="radiogroup" className="grid grid-cols-2 gap-2 p-1 rounded-[14px] bg-[var(--table-head)] border border-[var(--card-border)]">
              {([
                { v: "receita", label: "Receita", sign: "+", on: "bg-brand-600 text-white dark:bg-brand-500 dark:text-[#04201d] shadow-sm" },
                { v: "despesa", label: "Despesa", sign: "−", on: "bg-coral-600 text-white dark:bg-coral-500 dark:text-[#3b1408] shadow-sm" },
              ] as const).map((t) => (
                <button
                  key={t.v}
                  type="button"
                  role="radio"
                  aria-checked={formData.type === t.v}
                  disabled={submitting}
                  onClick={() => handleFormChange("type", t.v)}
                  className={`h-10 rounded-[10px] text-sm font-bold transition cursor-pointer ${
                    formData.type === t.v ? t.on : "text-[var(--muted)] hover:text-[var(--text)]"
                  }`}
                >
                  {t.sign} {t.label}
                </button>
              ))}
            </div>
          </Field>

          <Field label="Descrição" required htmlFor="fin-desc">
            <input
              id="fin-desc"
              className="input"
              value={formData.description}
              onChange={(e) => handleFormChange("description", e.target.value)}
              required
              placeholder="Ex.: Aluguel do espaço, doação recebida"
              disabled={submitting}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Valor" required htmlFor="fin-amount">
              <span className="relative block">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[var(--muted)] pointer-events-none">
                  R$
                </span>
                <input
                  id="fin-amount"
                  className="input pl-10 tabular-nums"
                  inputMode="decimal"
                  value={formData.amount}
                  onChange={(e) => handleFormChange("amount", formatMoneyInput(e.target.value))}
                  required
                  placeholder="0,00"
                  disabled={submitting}
                />
              </span>
            </Field>

            <Field label="Data" required htmlFor="fin-date">
              <DatePicker
                id="fin-date"
                value={formData.date}
                onChange={(v) => handleFormChange("date", v)}
                disabled={submitting}
              />
            </Field>

            <Field label="Categoria" required htmlFor="fin-category">
              {newCatOpen ? (
                <span className="flex items-center gap-2">
                  <input
                    id="fin-category"
                    autoFocus
                    className="input flex-1 min-w-0"
                    value={newCatName}
                    maxLength={40}
                    onChange={(e) => setNewCatName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleCreateCategory();
                      } else if (e.key === "Escape") {
                        e.stopPropagation();
                        setNewCatOpen(false);
                      }
                    }}
                    placeholder={`Nova categoria de ${formData.type}`}
                    disabled={creatingCat}
                  />
                  <button
                    type="button"
                    onClick={handleCreateCategory}
                    disabled={!newCatName.trim() || creatingCat}
                    className="btn-primary h-[46px]! px-3.5! shrink-0"
                  >
                    Criar
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewCatOpen(false)}
                    className="w-[46px] h-[46px] shrink-0 rounded-[12px] flex items-center justify-center text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)] cursor-pointer"
                    aria-label="Cancelar nova categoria"
                    title="Cancelar"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.4} d="M6 18 18 6M6 6l12 12" /></svg>
                  </button>
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <span className="flex-1 min-w-0">
                    <Select
                      id="fin-category"
                      value={formData.categoryId}
                      onChange={(v) => handleFormChange("categoryId", v)}
                      disabled={submitting}
                      placeholder="Escolha a categoria"
                      options={categories
                        .filter((c) => c.type === formData.type)
                        .map((c) => ({
                          value: c.id,
                          label: c.name,
                          dot: c.type === "receita" ? "bg-brand-500" : "bg-coral-500",
                        }))}
                    />
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setNewCatName("");
                      setNewCatOpen(true);
                    }}
                    disabled={submitting}
                    className="w-[46px] h-[46px] shrink-0 rounded-[12px] border border-[var(--input-border)] bg-[var(--input)] flex items-center justify-center text-[var(--muted)] hover:border-[var(--input-ring)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                    aria-label="Nova categoria"
                    title="Nova categoria"
                  >
                    <IconPlus className="w-[18px] h-[18px]" />
                  </button>
                </span>
              )}
            </Field>

            <Field label="Status" htmlFor="fin-status">
              <Select
                id="fin-status"
                value={formData.status}
                onChange={(v) => handleFormChange("status", v as typeof formData.status)}
                disabled={submitting}
                options={[
                  {
                    value: "confirmado",
                    label: formData.type === "receita" ? "Recebido" : "Pago",
                    dot: "bg-brand-500",
                  },
                  { value: "pendente", label: "Pendente", dot: "bg-amber-500" },
                ]}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Projeto" optional htmlFor="fin-project">
            <Select
              id="fin-project"
              value={formData.projectId}
              onChange={(v) => handleFormChange("projectId", v)}
              disabled={submitting}
              options={[
                { value: "", label: "Geral (sem projeto)" },
                // Arquivado só aparece no lançamento que já é dele
                ...projects
                  .filter((p) => p.active || p.id === formData.projectId)
                  .map((p) => ({ value: p.id, label: p.active ? p.name : `${p.name} (arquivado)` })),
              ]}
            />
          </Field>

          <Field label="Conta" optional htmlFor="fin-account">
            <Select
              id="fin-account"
              value={formData.accountId}
              onChange={(v) => handleFormChange("accountId", v)}
              disabled={submitting}
              options={[
                { value: "", label: "Sem conta definida" },
                // Arquivada só aparece no lançamento que já é dela
                ...accounts
                  .filter((a) => a.active || a.id === formData.accountId)
                  .map((a) => ({ value: a.id, label: a.active ? a.name : `${a.name} (arquivada)` })),
              ]}
            />
          </Field>
          </div>

          <Field label="Observações" optional htmlFor="fin-notes">
            <textarea
              id="fin-notes"
              className="input"
              rows={3}
              value={formData.notes}
              onChange={(e) => handleFormChange("notes", e.target.value)}
              placeholder="Observações adicionais..."
              disabled={submitting}
            />
          </Field>
        </ModalBody>
        <ModalFooter>
          <ModalButton
            type="button"
            variant="secondary"
            onClick={closeModal}
            disabled={submitting}
          >
            Cancelar
          </ModalButton>
          <ModalButton
            type="button"
            variant="primary"
            onClick={handleSubmit}
            loading={submitting}
          >
            {isEditMode ? "Salvar alterações" : "Adicionar lançamento"}
          </ModalButton>
        </ModalFooter>
      </Modal>

      <CategoryManager
        open={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
        ongId={ongId}
        categories={categories}
        onChanged={async () => {
          await loadCategories();
          loadData(ongId);
        }}
      />

      <ProjectManager
        open={projectsOpen}
        onClose={() => setProjectsOpen(false)}
        ongId={ongId}
        projects={projects}
        onChanged={async () => {
          await loadProjects();
          loadData(ongId);
        }}
      />

      <AccountManager
        open={accountsOpen}
        onClose={() => setAccountsOpen(false)}
        ongId={ongId}
        accounts={accounts}
        canManage={canManage}
        onChanged={async () => {
          await loadAccounts();
          loadData(ongId);
        }}
      />

      {/* Modal de Excluir Movimento */}
      <ConfirmModal
        open={deleteDialogOpen}
        onClose={closeDeleteDialog}
        onConfirm={handleDelete}
        title="Excluir lançamento"
        description="Tem certeza que deseja excluir este lançamento? Essa ação não pode ser desfeita."
        itemName={
          financialToDelete
            ? `${financialToDelete.description} - ${formatCurrency(Number(financialToDelete.amount))}`
            : undefined
        }
        confirmText="Excluir lançamento"
        cancelText="Cancelar"
        variant="danger"
        loading={deleting}
      />
    </div>
  );
}
