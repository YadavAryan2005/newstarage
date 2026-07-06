"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  listTasks,
  getTaskStats,
  updateTask,
  deleteTask,
  priorityColor,
  taskStatusColor,
  AUTO_SUGGESTIONS,
  TASK_STATUSES,
  type Task,
  type TaskStats,
  type TaskFilters,
  type TaskInput,
} from "@/lib/tasksApi";
import TaskModal from "@/components/dashboard/TaskModal";
import Select from "@/components/dashboard/Select";
import {
  PlusIcon,
  LoaderIcon,
  ClipboardIcon,
  ClockIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  CalendarIcon,
  KanbanIcon,
  ListIcon,
  EditIcon,
  TrashIcon,
  SparklesIcon,
  ZapIcon,
} from "@/components/dashboard/icons";

type RangeTab = "all" | "today" | "week" | "upcoming" | "overdue";
type View = "list" | "board";

const RANGE_TABS: { id: RangeTab; label: string }[] = [
  { id: "all", label: "All tasks" },
  { id: "today", label: "Today" },
  { id: "week", label: "Next 7 days" },
  { id: "upcoming", label: "Upcoming" },
  { id: "overdue", label: "Overdue" },
];

const BOARD_COLUMNS: Task["status"][] = ["Pending", "In Progress", "Completed", "Cancelled"];

function fmtDue(task: Task): string {
  if (!task.dueDate) return "No due date";
  const d = new Date(task.dueDate);
  const date = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  return task.dueTime ? `${date} · ${task.dueTime}` : date;
}

function isOverdue(task: Task): boolean {
  if (!task.dueDate || task.status === "Completed" || task.status === "Cancelled") return false;
  return new Date(task.dueDate).getTime() < Date.now();
}

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [stats, setStats] = useState<TaskStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<RangeTab>("all");
  const [view, setView] = useState<View>("list");
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [prefill, setPrefill] = useState<Partial<TaskInput> | undefined>();
  const [showSuggestions, setShowSuggestions] = useState(true);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const filters: TaskFilters = {};
      if (range !== "all") filters.range = range;
      const [t, s] = await Promise.all([listTasks(filters), getTaskStats()]);
      setTasks(t);
      setStats(s);
    } catch (err) {
      setError(err instanceof Error ? `${err.message}. Is the backend running on port 5001?` : "Failed to load tasks");
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tasks;
    return tasks.filter(
      (t) => t.title.toLowerCase().includes(q) || t.taskType.toLowerCase().includes(q) || (t.assigneeName || "").toLowerCase().includes(q)
    );
  }, [tasks, query]);

  const toggleStatus = async (task: Task, status: Task["status"]) => {
    setTasks((prev) => prev.map((t) => (t._id === task._id ? { ...t, status } : t)));
    try {
      await updateTask(task._id, { status });
      void load();
    } catch {
      setError("Failed to update task");
      void load();
    }
  };

  const remove = async (task: Task) => {
    if (!confirm(`Delete "${task.title}"?`)) return;
    try {
      await deleteTask(task._id);
      setTasks((prev) => prev.filter((t) => t._id !== task._id));
      void load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete task");
    }
  };

  const openNew = (pf?: Partial<TaskInput>) => {
    setEditTask(null);
    setPrefill(pf);
    setModalOpen(true);
  };

  const acceptSuggestion = (s: (typeof AUTO_SUGGESTIONS)[number]) => {
    const due = new Date();
    due.setDate(due.getDate() + s.offsetDays);
    openNew({
      title: s.title,
      taskType: s.taskType,
      priority: s.priority,
      dueDate: due.toISOString().slice(0, 10),
      autoSuggested: true,
    });
  };

  const statCards = [
    { label: "Due today", value: stats?.dueToday ?? 0, Icon: CalendarIcon, tint: "text-brand-blue bg-brand-blue/10" },
    { label: "Overdue", value: stats?.overdue ?? 0, Icon: AlertTriangleIcon, tint: "text-rose-600 bg-rose-50" },
    { label: "High priority", value: stats?.highPriority ?? 0, Icon: ZapIcon, tint: "text-orange-600 bg-orange-50" },
    { label: "Done this week", value: stats?.completedThisWeek ?? 0, Icon: CheckCircleIcon, tint: "text-brand-green bg-brand-green/10" },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink">
            <ClipboardIcon className="h-6 w-6 text-brand-green" /> Tasks & Follow-ups
          </h1>
          <p className="text-sm text-muted">Daily operations, follow-ups, installs and collections in one place.</p>
        </div>
        <button
          onClick={() => openNew()}
          className="flex items-center gap-1.5 self-start rounded-xl bg-brand-gradient px-4 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-12px_rgba(24,100,198,0.65)] transition hover:brightness-105"
        >
          <PlusIcon className="h-4 w-4" /> New task
        </button>
      </div>

      {/* Stat widgets */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {statCards.map((s) => (
          <div key={s.label} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-3">
              <div className={`rounded-xl p-2.5 ${s.tint}`}>
                <s.Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-muted">{s.label}</p>
                <p className="text-xl font-extrabold text-ink">{s.value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Auto follow-up suggestions */}
      {showSuggestions && (
        <div className="rounded-2xl border border-brand-green/20 bg-brand-green/5 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-ink">
              <SparklesIcon className="h-4 w-4 text-brand-green" /> Smart follow-up suggestions
            </h3>
            <button onClick={() => setShowSuggestions(false)} className="text-xs font-bold text-muted hover:text-ink">
              Hide
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {AUTO_SUGGESTIONS.map((s) => (
              <button
                key={s.event}
                onClick={() => acceptSuggestion(s)}
                title={`${s.event} → +${s.offsetDays}d`}
                className="flex items-center gap-1.5 rounded-full border border-brand-green/30 bg-white px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-brand-green hover:shadow-sm"
              >
                <PlusIcon className="h-3.5 w-3.5 text-brand-green" /> {s.title}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1">
          {RANGE_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setRange(tab.id)}
              className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                range === tab.id ? "bg-brand-gradient text-white shadow-sm" : "text-muted hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tasks..."
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-green focus:ring-2 focus:ring-brand-green/15 md:w-56"
          />
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
            <button onClick={() => setView("list")} title="List" className={`rounded-lg p-2 ${view === "list" ? "bg-brand-gradient text-white" : "text-slate-400 hover:text-ink"}`}>
              <ListIcon className="h-4 w-4" />
            </button>
            <button onClick={() => setView("board")} title="Board" className={`rounded-lg p-2 ${view === "board" ? "bg-brand-gradient text-white" : "text-slate-400 hover:text-ink"}`}>
              <KanbanIcon className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 text-slate-400">
          <LoaderIcon className="mb-3 h-8 w-8 text-brand-green" />
          <p className="text-sm font-semibold">Loading tasks...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-20 text-center">
          <ClipboardIcon className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="font-bold text-ink">No tasks here yet</p>
          <p className="mb-4 text-sm text-muted">Create a task or accept a smart follow-up above.</p>
          <button onClick={() => openNew()} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-gradient px-4 py-2 text-sm font-bold text-white">
            <PlusIcon className="h-4 w-4" /> New task
          </button>
        </div>
      ) : view === "list" ? (
        <div className="space-y-2">
          {filtered.map((task) => (
            <TaskRow key={task._id} task={task} onToggle={toggleStatus} onEdit={() => { setEditTask(task); setModalOpen(true); }} onDelete={() => remove(task)} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {BOARD_COLUMNS.map((col) => {
            const items = filtered.filter((t) => t.status === col);
            return (
              <div key={col} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3">
                <div className="mb-3 flex items-center justify-between px-1">
                  <span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${taskStatusColor(col)}`}>{col}</span>
                  <span className="text-xs font-bold text-slate-400">{items.length}</span>
                </div>
                <div className="space-y-2">
                  {items.map((task) => (
                    <div key={task._id} className="rounded-xl border border-slate-100 bg-white p-3 shadow-sm">
                      <div className="mb-1.5 flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-ink">{task.title}</p>
                        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${priorityColor(task.priority)}`}>{task.priority}</span>
                      </div>
                      <p className="mb-2 text-[11px] font-medium text-muted">{task.taskType}</p>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className={isOverdue(task) ? "font-bold text-rose-600" : "text-slate-400"}>{fmtDue(task)}</span>
                        <div className="flex items-center gap-1">
                          <button onClick={() => { setEditTask(task); setModalOpen(true); }} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-ink">
                            <EditIcon className="h-3.5 w-3.5" />
                          </button>
                          <button onClick={() => remove(task)} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                            <TrashIcon className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                  {items.length === 0 && <p className="px-1 py-4 text-center text-xs text-slate-400">Empty</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TaskModal
        open={modalOpen}
        task={editTask}
        prefill={prefill}
        onClose={() => { setModalOpen(false); setEditTask(null); setPrefill(undefined); }}
        onSaved={load}
      />
    </div>
  );
}

function TaskRow({
  task,
  onToggle,
  onEdit,
  onDelete,
}: {
  task: Task;
  onToggle: (t: Task, s: Task["status"]) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const done = task.status === "Completed";
  return (
    <div className={`flex items-center gap-3 rounded-2xl border bg-white p-4 shadow-sm transition ${isOverdue(task) ? "border-rose-200" : "border-slate-100"}`}>
      <button
        onClick={() => onToggle(task, done ? "Pending" : "Completed")}
        title={done ? "Mark pending" : "Mark complete"}
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
          done ? "border-brand-green bg-brand-green text-white" : "border-slate-300 text-transparent hover:border-brand-green"
        }`}
      >
        <CheckCircleIcon className="h-4 w-4" />
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className={`font-bold ${done ? "text-slate-400 line-through" : "text-ink"}`}>{task.title}</p>
          {task.autoSuggested && (
            <span className="flex items-center gap-1 rounded-full bg-brand-green/10 px-2 py-0.5 text-[10px] font-bold text-brand-green">
              <SparklesIcon className="h-3 w-3" /> Auto
            </span>
          )}
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span>{task.taskType}</span>
          <span>·</span>
          <span className="flex items-center gap-1"><ClockIcon className="h-3.5 w-3.5" /> <span className={isOverdue(task) ? "font-bold text-rose-600" : ""}>{fmtDue(task)}</span></span>
          {task.assignTo && <><span>·</span><span>{task.assigneeName || task.assignTo}</span></>}
        </div>
      </div>

      <span className={`hidden shrink-0 rounded-full border px-2.5 py-1 text-xs font-bold sm:inline ${priorityColor(task.priority)}`}>{task.priority}</span>

      <div className="hidden w-32 shrink-0 sm:block">
        <Select
          value={task.status}
          onChange={(v) => onToggle(task, v as Task["status"])}
          options={TASK_STATUSES}
          ariaLabel="Task status"
          className={`border px-2.5 py-1.5 text-xs font-bold ${taskStatusColor(task.status)}`}
        />
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button onClick={onEdit} title="Edit" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-ink">
          <EditIcon className="h-4 w-4" />
        </button>
        <button onClick={onDelete} title="Delete" className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
          <TrashIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
