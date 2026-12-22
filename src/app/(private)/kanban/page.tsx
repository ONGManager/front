"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Field, Select, Spinner, DatePicker, Segmented } from "@/src/components/form";
import DateRangeFilter, { ALL_TIME, dateRangeParams, type DateRangeValue } from "@/src/components/DateRangeFilter";
import {
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalButton,
  ConfirmModal,
} from "@/src/components/Modal";
import { roleLabel, ROLE_DOT } from "@/src/lib/access";
import { toast } from "sonner";
import {
  getKanbanTasksApi,
  getKanbanTaskDetailsApi,
  createKanbanTaskApi,
  updateTaskStatusApi,
  deleteKanbanTaskApi,
  updateKanbanTaskApi,
  KanbanTask,
  KanbanTaskDetails,
} from "@/src/services/kanbanService";
import { getOngMembersApi } from "@/src/services/ongService";
import { getEventsApi, type EventItem } from "@/src/services/eventService";
import { useOng } from "@/src/hooks/useOng";
import PageHeader from "@/src/components/PageHeader";
import { IconCheckCircle, IconClock, IconEdit, IconPlus, IconTrash } from "@/src/components/icons";

interface Member {
  id: string;
  userId: string;
  role: string;
  user: { id: string; name: string; email: string };
}

const statusLabels: Record<string, string> = {
  a_fazer: "A fazer",
  em_andamento: "Em andamento",
  aguardando_aprovacao: "Aguardando aprovação",
  concluido: "Concluídas",
};

const priorityLabels: Record<string, string> = {
  baixa: "Baixa",
  media: "Média",
  alta: "Alta",
  urgente: "Urgente",
};

const priorityColors: Record<string, string> = {
  baixa: "bg-[var(--surface-hover)] text-[var(--muted)]",
  media: "bg-brand-50 text-brand-700 dark:bg-brand-900 dark:text-brand-200",
  alta: "bg-coral-50 text-coral-700 dark:bg-coral-950 dark:text-coral-300",
  urgente: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300",
};

const historyActionLabels: Record<string, string> = {
  created: "criada",
  updated: "atualizada",
  status_changed: "status alterado",
};

export default function KanbanPage() {
  const router = useRouter();
  const [tasks, setTasks] = useState<KanbanTask[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [ongId, setOngId] = useState<string>("");
  const { access } = useOng();
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [selectedTaskDetails, setSelectedTaskDetails] =
    useState<KanbanTaskDetails | null>(null);
  const [editingTask, setEditingTask] = useState<KanbanTask | null>(null);
  const [draggedTask, setDraggedTask] = useState<KanbanTask | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState<KanbanTask | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<string>("media");
  const [deadline, setDeadline] = useState("");
  const [assignedToId, setAssignedToId] = useState("");
  const [eventId, setEventId] = useState("");
  const [openEvents, setOpenEvents] = useState<EventItem[]>([]);
  const canSeeEvents = access.permissions.events !== "none";

  // Visão em quadro (arrastar entre etapas) ou em lista (filtrar por etapa)
  const [view, setView] = useState<"quadro" | "lista">("quadro");
  // "" = todas as etapas (só na lista)
  const [stageFilter, setStageFilter] = useState("");
  // Período pela data de criação da tarefa (filtrado na API)
  const [period, setPeriod] = useState<DateRangeValue>(ALL_TIME);

  useEffect(() => {
    const storedOngId = localStorage.getItem("selectedOngId");
    if (!storedOngId) {
      router.push("/organizacoes");
      return;
    }
    setOngId(storedOngId);
    loadData(storedOngId);
  }, [router]);

  // Tarefas do período (pela data de criação); refeito quando o período muda
  useEffect(() => {
    if (!ongId) return;
    getKanbanTasksApi(ongId, dateRangeParams(period))
      .then(setTasks)
      .catch(() => toast.error("Erro ao carregar tarefas"))
      .finally(() => setLoading(false));
  }, [ongId, period]);

  // Eventos em aberto, para vincular às tarefas
  const canManageTasks = access.permissions.tasksManage;
  useEffect(() => {
    if (!ongId || !canSeeEvents || !canManageTasks) return;
    getEventsApi(ongId)
      .then((events) => setOpenEvents(events.filter((e) => e.status === "ativo")))
      .catch(() => toast.error("Erro ao carregar os eventos"));
  }, [ongId, canSeeEvents, canManageTasks]);

  const loadData = async (ongId: string) => {
    try {
      setMembers(await getOngMembersApi(ongId));
    } catch {
      toast.error("Erro ao carregar membros");
    }
  };

  // Criar, editar, excluir e concluir tarefas: gestor ou cargo com permissão
  const isAdmin = canManageTasks;

  const isTaskOverdue = (task: KanbanTask) => {
    if (!task.deadline || task.status === "concluido") {
      return false;
    }

    const nowInSaoPaulo = new Date(
      new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }),
    );
    const deadlineDate = new Date(task.deadline);

    return deadlineDate.getTime() < nowInSaoPaulo.getTime();
  };

  const openCreateModal = () => {
    setEditingTask(null);
    setTitle("");
    setDescription("");
    setPriority("media");
    setDeadline("");
    setAssignedToId("");
    setEventId("");
    setModalOpen(true);
  };

  const openEditModal = (task: KanbanTask) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description || "");
    setPriority(task.priority);
    setDeadline(
      task.deadline
        ? new Date(
            new Date(task.deadline).getTime() -
              new Date(task.deadline).getTimezoneOffset() * 60000,
          )
            .toISOString()
            .split("T")[0]
        : "",
    );
    setAssignedToId(task.assignedTo?.id || "");
    setEventId(task.eventId || "");
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    if (!title.trim()) {
      toast.error("Título é obrigatório");
      return;
    }

    try {
      if (editingTask) {
        const payload = {
          title,
          description,
          priority,
          // Prazo às 18h locais evita que a data volte um dia ao converter para UTC
          deadline: deadline ? new Date(`${deadline}T18:00:00`).toISOString() : null,
          assignedToId: assignedToId ? assignedToId : null,
          ...(canSeeEvents && { eventId: eventId || null }),
        };
        console.log("[KANBAN_FORM][UPDATE] payload:", payload);
        console.log("[KANBAN_FORM][UPDATE] payload typeof:", typeof payload);

        const updated = await updateKanbanTaskApi(ongId, editingTask.id, {
          ...payload,
        });
        setTasks(tasks.map((t) => (t.id === updated.id ? updated : t)));
        toast.success("Tarefa atualizada!");
      } else {
        const payload = {
          title,
          description,
          priority,
          // Prazo às 18h locais evita que a data volte um dia ao converter para UTC
          deadline: deadline ? new Date(`${deadline}T18:00:00`).toISOString() : null,
          assignedToId: assignedToId ? assignedToId : null,
          ...(canSeeEvents && { eventId: eventId || null }),
        };
        console.log("[KANBAN_FORM][CREATE] payload:", payload);
        console.log("[KANBAN_FORM][CREATE] payload typeof:", typeof payload);

        const newTask = await createKanbanTaskApi(ongId, payload);
        setTasks([...tasks, newTask]);
        toast.success("Tarefa criada!");
      }
      setModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar tarefa");
    }
  };

  const openDeleteDialog = (task: KanbanTask) => {
    setTaskToDelete(task);
    setDeleteDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!taskToDelete) return;

    setDeleting(true);
    try {
      await deleteKanbanTaskApi(ongId, taskToDelete.id);
      setTasks(tasks.filter((t) => t.id !== taskToDelete.id));
      toast.success("Tarefa excluída!");
      setDeleteDialogOpen(false);
      setTaskToDelete(null);
    } catch {
      toast.error("Erro ao excluir tarefa");
    } finally {
      setDeleting(false);
    }
  };

  const handleDragStart = (task: KanbanTask) => {
    setDraggedTask(task);
  };

  const handleOpenDetails = async (taskId: string) => {
    try {
      setDetailsLoading(true);
      setDetailsModalOpen(true);

      const details = await getKanbanTaskDetailsApi(ongId, taskId);
      setSelectedTaskDetails(details);
    } catch (err) {
      setDetailsModalOpen(false);
      toast.error(
        err instanceof Error
          ? err.message
          : "Erro ao carregar detalhes da tarefa",
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (
    status: "a_fazer" | "em_andamento" | "aguardando_aprovacao" | "concluido",
  ) => {
    if (!draggedTask || draggedTask.status === status) {
      setDraggedTask(null);
      return;
    }

    // Voluntário não pode mover para concluído ou a_fazer
    if (!isAdmin) {
      if (status === "concluido") {
        toast.error("Seu cargo não pode marcar tarefas como concluídas");
        setDraggedTask(null);
        return;
      }
      if (status === "a_fazer") {
        toast.error("Seu cargo não pode mover tarefas para A fazer");
        setDraggedTask(null);
        return;
      }
    }

    try {
      const updated = await updateTaskStatusApi(ongId, draggedTask.id, status);
      setTasks(tasks.map((t) => (t.id === updated.id ? updated : t)));
      toast.success("Status atualizado!");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Erro ao atualizar status",
      );
    } finally {
      setDraggedTask(null);
    }
  };

  const columns: {
    key: "a_fazer" | "em_andamento" | "aguardando_aprovacao" | "concluido";
    dot: string;
  }[] = [
    { key: "a_fazer", dot: "bg-slate-400" },
    { key: "em_andamento", dot: "bg-coral-500" },
    { key: "aguardando_aprovacao", dot: "bg-brand-300" },
    { key: "concluido", dot: "bg-brand-600 dark:bg-brand-400" },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p>Carregando...</p>
      </div>
    );
  }

  const formatEventDate = (date: string) =>
    new Date(date).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });

  const eventOptions = openEvents.map((e) => ({ value: e.id, label: e.title, description: formatEventDate(e.date) }));
  // Evento já encerrado continua aparecendo na tarefa que está vinculada a ele
  const linkedEvent = editingTask?.event;
  if (linkedEvent && !openEvents.some((e) => e.id === linkedEvent.id)) {
    eventOptions.unshift({
      value: linkedEvent.id,
      label: linkedEvent.title,
      description: `${formatEventDate(linkedEvent.date)} · ${linkedEvent.status}`,
    });
  }

  // Lista: etapa escolhida, na mesma ordem das colunas do quadro
  const listTasks = tasks
    .filter((t) => !stageFilter || t.status === stageFilter)
    .sort((a, b) => columns.findIndex((c) => c.key === a.status) - columns.findIndex((c) => c.key === b.status));

  const openCount = tasks.filter((t) => t.status !== "concluido").length;
  const dueThisWeek = tasks.filter((t) => {
    if (!t.deadline || t.status === "concluido") return false;
    const dias = (new Date(t.deadline).getTime() - Date.now()) / 86_400_000;
    return dias >= -1 && dias <= 7;
  }).length;

  return (
    <div>
      <PageHeader
        title="Tarefas"
        subtitle={`${openCount} ${openCount === 1 ? "aberta" : "abertas"} · ${dueThisWeek} ${dueThisWeek === 1 ? "vence" : "vencem"} esta semana`}
        actions={
          isAdmin && (
            <button type="button" onClick={openCreateModal} className="btn-primary">
              <IconPlus className="w-[18px] h-[18px]" />
              Nova tarefa
            </button>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <Segmented
          aria-label="Visão das tarefas"
          value={view}
          onChange={setView}
          options={[
            { value: "quadro", label: "Quadro" },
            { value: "lista", label: "Lista" },
          ]}
        />
        <DateRangeFilter
          value={period}
          onChange={setPeriod}
          label="data de criação"
        />
        {view === "lista" && (
          <div className="w-[220px]">
            <Select
              aria-label="Filtrar por etapa"
              value={stageFilter}
              onChange={setStageFilter}
              className="h-9! text-sm rounded-full! px-3.5!"
              options={[
                { value: "", label: "Todas as etapas" },
                ...columns.map((c) => ({ value: c.key, label: statusLabels[c.key], dot: c.dot })),
              ]}
            />
          </div>
        )}
      </div>

      {view === "lista" ? (
        <section className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse min-w-[900px]">
              <thead>
                <tr className="bg-[var(--table-head)] text-left text-xs font-bold uppercase tracking-[0.06em] text-[var(--muted)]">
                  <th className="px-6 py-3">Tarefa</th>
                  <th className="px-4 py-3">Etapa</th>
                  <th className="px-4 py-3">Prioridade</th>
                  <th className="px-4 py-3">Prazo</th>
                  <th className="px-4 py-3">Responsável</th>
                  <th className="px-4 py-3">Criada em</th>
                  {isAdmin && <th className="px-6 py-3 w-[96px]"><span className="sr-only">Ações</span></th>}
                </tr>
              </thead>
              <tbody>
                {listTasks.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-10 text-center text-[var(--muted)]">Nenhuma tarefa encontrada.</td>
                  </tr>
                ) : (
                  listTasks.map((task) => {
                    const overdue = isTaskOverdue(task);
                    const column = columns.find((c) => c.key === task.status);
                    return (
                      <tr
                        key={task.id}
                        onClick={() => handleOpenDetails(task.id)}
                        className="group border-t border-[var(--card-border)] hover:bg-[var(--surface-hover)] cursor-pointer"
                      >
                        <td className="px-6 py-3.5">
                          <span className="block text-[15px] font-semibold text-[var(--text)]">{task.title}</span>
                          {task.event && <span className="block text-[13px] text-[var(--accent)] truncate max-w-[320px]">{task.event.title}</span>}
                        </td>
                        <td className="px-4 py-3.5 text-[14px] text-[var(--muted)] whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            <i className={`w-2 h-2 rounded-full ${column?.dot ?? ""}`} aria-hidden="true" />
                            {statusLabels[task.status]}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${priorityColors[task.priority]}`}>
                            {priorityLabels[task.priority]}
                          </span>
                        </td>
                        <td className={`px-4 py-3.5 text-[14px] whitespace-nowrap ${overdue ? "font-semibold text-coral-700 dark:text-coral-400" : "text-[var(--muted)]"}`}>
                          {task.deadline
                            ? `${overdue ? "Atrasada · " : ""}${new Date(task.deadline).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}`
                            : "—"}
                        </td>
                        <td className="px-4 py-3.5 text-[14px] text-[var(--muted)]">{task.assignedTo?.name ?? "—"}</td>
                        <td className="px-4 py-3.5 text-[14px] text-[var(--muted)] whitespace-nowrap">
                          {new Date(task.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })}
                        </td>
                        {isAdmin && (
                          <td className="px-6 py-3.5">
                            <div className="flex justify-end gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditModal(task);
                                }}
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--muted)] hover:text-[var(--accent)] cursor-pointer"
                                aria-label={`Editar ${task.title}`}
                                title="Editar"
                              >
                                <IconEdit className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openDeleteDialog(task);
                                }}
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--muted)] hover:bg-red-500/10 hover:text-red-600 cursor-pointer"
                                aria-label={`Excluir ${task.title}`}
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
      ) : (
      <div className="flex flex-row overflow-x-auto gap-4 pb-4 xl:grid xl:grid-cols-4 xl:overflow-x-visible xl:pb-0 items-stretch">
        {columns.map(({ key, dot }) => {
          const columnTasks = tasks.filter((t) => t.status === key);
          return (
            <section
              key={key}
              aria-label={statusLabels[key]}
              className="bg-[var(--column)] rounded-[18px] p-3.5 w-[300px] shrink-0 xl:w-auto xl:shrink flex flex-col min-h-[clamp(360px,calc(100dvh-230px),900px)]"
              onDragOver={handleDragOver}
              onDrop={() => handleDrop(key)}
            >
              <h2 className="flex items-center gap-2 px-1.5 pt-1 pb-3 text-[15px] font-bold text-[var(--text)]">
                <i className={`w-2.5 h-2.5 rounded-full ${dot}`} aria-hidden="true" />
                <span className="flex-1">{statusLabels[key]}</span>
                <span className="text-[13px] font-semibold text-[var(--muted)] tabular-nums">{columnTasks.length}</span>
              </h2>
              <div className="flex-1 flex flex-col gap-2.5">
                {columnTasks.map((task) => {
                  const overdue = isTaskOverdue(task);
                  const done = task.status === "concluido";
                  return (
                    <article
                      key={task.id}
                      draggable
                      onDragStart={() => handleDragStart(task)}
                      onClick={() => handleOpenDetails(task.id)}
                      className={`group relative card rounded-[14px] p-4 cursor-grab active:cursor-grabbing hover:shadow-[0_6px_18px_rgba(15,61,58,0.08)] transition-shadow
                        ${overdue ? "border-coral-300 dark:border-coral-800" : ""}`}
                    >
                      {task.event && (
                        <p className="text-xs font-semibold text-[var(--accent)] truncate mb-2 pr-16" title={`Evento: ${task.event.title}`}>
                          {task.event.title}
                        </p>
                      )}
                      {done ? (
                        <>
                          <h3 className="flex items-start gap-2 text-[15px] font-semibold text-[var(--text)]">
                            <IconCheckCircle className="w-[18px] h-[18px] mt-0.5 shrink-0 text-brand-600 dark:text-brand-400" />
                            <span className="line-clamp-2">{task.title}</span>
                          </h3>
                          <p className="text-[13px] text-[var(--muted)] mt-2">
                            Concluída em {new Date(task.updatedAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
                          </p>
                        </>
                      ) : (
                        <>
                          <span className={`inline-block text-xs font-bold px-2 py-0.5 rounded-full ${priorityColors[task.priority]}`}>
                            {priorityLabels[task.priority]}
                          </span>
                          <h3 className="text-[15px] font-semibold text-[var(--text)] mt-2.5 line-clamp-2">{task.title}</h3>
                          {task.description && (
                            <p className="text-[13px] text-[var(--muted)] mt-1 line-clamp-2">{task.description}</p>
                          )}
                          <div className="flex items-center justify-between gap-2 mt-3">
                            {task.deadline ? (
                              <span
                                className={`flex items-center gap-1.5 text-[13px] ${overdue ? "font-semibold text-coral-700 dark:text-coral-400" : "text-[var(--muted)]"}`}
                              >
                                {overdue && <IconClock className="w-[15px] h-[15px]" />}
                                {overdue ? "Atrasada · " : ""}
                                {new Date(task.deadline).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
                              </span>
                            ) : (
                              <span />
                            )}
                            {task.assignedTo && (
                              <span
                                title={task.assignedTo.name}
                                className="w-7 h-7 rounded-full bg-brand-100 text-brand-800 dark:bg-brand-900 dark:text-brand-200 text-[11px] font-bold flex items-center justify-center shrink-0"
                              >
                                {task.assignedTo.name.split(" ").filter(Boolean).map((n) => n[0]).join("").slice(0, 2).toUpperCase()}
                              </span>
                            )}
                          </div>
                        </>
                      )}

                      {isAdmin && (
                        <div className="absolute top-2 right-2 flex gap-0.5 p-0.5 rounded-[10px] bg-[var(--card)] shadow-sm opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditModal(task);
                            }}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--accent)] cursor-pointer"
                            aria-label="Editar tarefa"
                            title="Editar"
                          >
                            <IconEdit className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openDeleteDialog(task);
                            }}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--muted)] hover:bg-red-500/10 hover:text-red-600 cursor-pointer"
                            aria-label="Excluir tarefa"
                            title="Excluir"
                          >
                            <IconTrash className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}

                {columnTasks.length === 0 && !(isAdmin && key === "a_fazer") && (
                  <div className="flex-1 min-h-[120px] rounded-[14px] border border-dashed border-[var(--card-border)] flex items-center justify-center text-[13px] text-[var(--muted)] text-center px-4">
                    Arraste uma tarefa para cá
                  </div>
                )}

                {isAdmin && key === "a_fazer" && (
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="h-10 rounded-[12px] border border-dashed border-[var(--input-border)] text-sm font-medium text-[var(--muted)] hover:text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer"
                  >
                    + Adicionar tarefa
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>
      )}

      {/* Modal de criar/editar tarefa */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        maxWidth="md"
      >
        <ModalHeader
          title={editingTask ? "Editar tarefa" : "Nova tarefa"}
          subtitle={
            editingTask
              ? "Atualize as informações, prazos e responsáveis da tarefa."
              : "Defina o escopo, prioridade e responsável para organizar o fluxo de trabalho."
          }
          iconVariant="brand"
          icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
          }
          onClose={() => setModalOpen(false)}
        />
        <ModalBody className="flex flex-col gap-5">
          <Field label="Título" required htmlFor="task-title">
            <input
              id="task-title"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="Ex.: Elaborar relatório mensal de doações"
            />
          </Field>

          <Field label="Descrição" optional htmlFor="task-desc">
            <textarea
              id="task-desc"
              className="input"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Instruções, links ou critérios de entrega..."
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Prioridade" htmlFor="task-priority">
              <Select
                id="task-priority"
                value={priority}
                onChange={setPriority}
                options={[
                  { value: "baixa", label: "Baixa", dot: "bg-slate-400" },
                  { value: "media", label: "Média", dot: "bg-brand-500" },
                  { value: "alta", label: "Alta", dot: "bg-coral-500" },
                  { value: "urgente", label: "Urgente", dot: "bg-red-500" },
                ]}
              />
            </Field>

            <Field label="Prazo" optional htmlFor="task-deadline">
              <DatePicker id="task-deadline" value={deadline} onChange={setDeadline} clearable placeholder="Sem prazo" />
            </Field>
          </div>

          <Field label="Responsável" htmlFor="task-assignee">
            <Select
              id="task-assignee"
              value={assignedToId}
              onChange={setAssignedToId}
              placeholder="Ninguém atribuído"
              options={[
                { value: "", label: "Ninguém atribuído" },
                ...members.map((m) => ({
                  value: m.user.id,
                  label: m.user.name,
                  description: roleLabel(m.role),
                  dot: ROLE_DOT[m.role],
                })),
              ]}
            />
          </Field>

          {canSeeEvents && (
            <Field label="Evento" optional htmlFor="task-event">
              <Select
                id="task-event"
                value={eventId}
                onChange={setEventId}
                placeholder="Nenhum evento"
                options={[{ value: "", label: "Nenhum evento" }, ...eventOptions]}
              />
            </Field>
          )}
        </ModalBody>
        <ModalFooter>
          <ModalButton
            type="button"
            variant="secondary"
            onClick={() => setModalOpen(false)}
          >
            Cancelar
          </ModalButton>
          <ModalButton type="button" variant="primary" onClick={handleSubmit}>
            {editingTask ? "Salvar alterações" : "Criar tarefa"}
          </ModalButton>
        </ModalFooter>
      </Modal>

      {/* Modal de Detalhes da Tarefa */}
      <Modal
        open={detailsModalOpen}
        onClose={() => setDetailsModalOpen(false)}
        maxWidth="md"
      >
        <ModalHeader
          title="Detalhes da tarefa"
          subtitle={selectedTaskDetails ? selectedTaskDetails.title : "Informações completas e histórico"}
          iconVariant="blue"
          icon={
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
          onClose={() => setDetailsModalOpen(false)}
        />
        <ModalBody className="space-y-5">
          {detailsLoading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <Spinner className="w-7 h-7 text-[var(--accent)]" />
              <span className="text-sm font-medium text-[var(--muted)]">Carregando detalhes da tarefa...</span>
            </div>
          ) : selectedTaskDetails ? (
            <div className="space-y-5">
              {/* Título e Descrição */}
              <div className="p-4 rounded-xl bg-[var(--table-head)] border border-[var(--card-border)]">
                <h4 className="font-bold text-lg text-[var(--text)]">
                  {selectedTaskDetails.title}
                </h4>
                {selectedTaskDetails.description ? (
                  <p className="text-sm text-[var(--muted)] mt-2 leading-relaxed whitespace-pre-line">
                    {selectedTaskDetails.description}
                  </p>
                ) : (
                  <p className="text-xs italic text-[var(--muted)]/70 mt-1">
                    Sem descrição detalhada.
                  </p>
                )}
              </div>

              {/* Cards de Métricas / Status */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div className="p-3 rounded-xl bg-[var(--table-head)] border border-[var(--card-border)]">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--muted)] mb-1">
                    Status
                  </span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold ${
                      selectedTaskDetails.status === "concluido"
                        ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                        : selectedTaskDetails.status === "em_andamento"
                        ? "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
                        : selectedTaskDetails.status === "aguardando_aprovacao"
                        ? "bg-brand-100 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {statusLabels[selectedTaskDetails.status] || selectedTaskDetails.status}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-[var(--table-head)] border border-[var(--card-border)]">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--muted)] mb-1">
                    Prioridade
                  </span>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold ${
                      selectedTaskDetails.priority === "urgente"
                        ? "bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300"
                        : selectedTaskDetails.priority === "alta"
                        ? "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
                        : selectedTaskDetails.priority === "media"
                        ? "bg-brand-100 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {priorityLabels[selectedTaskDetails.priority] || selectedTaskDetails.priority}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-[var(--table-head)] border border-[var(--card-border)]">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--muted)] mb-1">
                    Prazo
                  </span>
                  <span className="font-semibold text-xs text-[var(--text)]">
                    {selectedTaskDetails.deadline
                      ? new Date(selectedTaskDetails.deadline).toLocaleDateString("pt-BR")
                      : "Sem prazo"}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-[var(--table-head)] border border-[var(--card-border)]">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--muted)] mb-1">
                    Responsável
                  </span>
                  <span className="font-semibold text-xs text-[var(--text)] truncate block">
                    {selectedTaskDetails.assignedTo?.name || "Não atribuído"}
                  </span>
                </div>
              </div>

              {selectedTaskDetails.event && (
                <div className="p-3 rounded-xl bg-[var(--table-head)] border border-[var(--card-border)]">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-[var(--muted)] mb-1">
                    Evento
                  </span>
                  <span className="font-semibold text-xs text-[var(--text)]">
                    {selectedTaskDetails.event.title} · {formatEventDate(selectedTaskDetails.event.date)}
                    {selectedTaskDetails.event.status !== "ativo" && ` · ${selectedTaskDetails.event.status}`}
                  </span>
                </div>
              )}

              {/* Histórico */}
              <div>
                <h5 className="font-bold text-sm text-[var(--text)] mb-2.5 flex items-center gap-2">
                  <svg className="w-4 h-4 text-brand-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Histórico de alterações
                </h5>
                {selectedTaskDetails.history.length === 0 ? (
                  <p className="text-xs text-[var(--muted)] italic p-3 rounded-xl bg-[var(--table-head)] border border-[var(--card-border)] text-center">
                    Nenhuma alteração registrada até o momento.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {selectedTaskDetails.history.map((item) => (
                      <div
                        key={item.id}
                        className="border border-[var(--surface-border)] rounded-xl p-3 text-xs bg-[var(--surface-hover)] space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[var(--text)]">
                            {historyActionLabels[item.action] || item.action}
                          </span>
                          <span className="text-[10px] text-[var(--muted)]">
                            {new Date(item.createdAt).toLocaleString("pt-BR")}
                          </span>
                        </div>
                        <p className="text-[var(--muted)]">
                          Por: <strong className="text-[var(--text)]">{item.actor?.name || "Sistema"}</strong>
                          {item.previousStatus && item.newStatus ? (
                            <>
                              {" "}• De{" "}
                              <span className="font-medium text-[var(--text)]">{statusLabels[item.previousStatus] || item.previousStatus}</span>
                              {" "}para{" "}
                              <span className="font-medium text-[var(--text)]">{statusLabels[item.newStatus] || item.newStatus}</span>
                            </>
                          ) : null}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <p className="text-sm text-[var(--muted)] text-center py-6">Nenhum detalhe encontrado.</p>
          )}
        </ModalBody>
        <ModalFooter>
          <ModalButton
            variant="secondary"
            onClick={() => setDetailsModalOpen(false)}
          >
            Fechar
          </ModalButton>
        </ModalFooter>
      </Modal>

      {/* Modal de Excluir Tarefa */}
      <ConfirmModal
        open={deleteDialogOpen}
        onClose={() => !deleting && setDeleteDialogOpen(false)}
        onConfirm={handleDelete}
        title="Excluir tarefa"
        description="Tem certeza que deseja excluir essa tarefa? Essa ação não pode ser desfeita e removerá o histórico registrado."
        itemName={taskToDelete?.title}
        confirmText="Excluir tarefa"
        cancelText="Cancelar"
        variant="danger"
        loading={deleting}
      />
    </div>
  );
}
