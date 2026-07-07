"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  listProjects,
  getProjectStats,
  updateProjectStage,
  deleteProject,
  formatCurrency,
  type Project,
  type ProjectStage,
  type ProjectStats,
} from "@/lib/dashboardApi";
import {
  PROJECT_STAGES,
  PROJECT_PRIORITIES,
  PROPERTY_TYPES,
  propertyBadge,
  priorityBadge,
  dueDateInfo,
  stageProgress,
  stageMeta,
  projectCode,
} from "@/lib/pipeline";
import CreateProjectModal from "@/components/dashboard/CreateProjectModal";
import EditProjectModal from "@/components/dashboard/EditProjectModal";
import ProjectKanbanBoard from "@/components/dashboard/ProjectKanbanBoard";
import Select from "@/components/dashboard/Select";
import {
  FolderIcon,
  PlusIcon,
  SearchIcon,
  KanbanIcon,
  ListIcon,
  CalendarIcon,
  LoaderIcon,
  ActivityIcon,
  CheckCircleIcon,
  TrendingUpIcon,
  TruckIcon,
  ZapIcon,
  FileTextIcon,
  ClipboardIcon,
  EyeIcon,
  EditIcon,
  TrashIcon,
  FilterIcon,
  ChevronRightIcon,
  RupeeIcon,
} from "@/components/dashboard/icons";

type View = "board" | "list" | "calendar";

const VIEW_TOGGLES: { id: View; label: string; Icon: typeof KanbanIcon }[] = [
  { id: "board", label: "Kanban board", Icon: KanbanIcon },
  { id: "list", label: "Table view", Icon: ListIcon },
  { id: "calendar", label: "Calendar view", Icon: CalendarIcon },
];

const ALL = "All";

export default function ProjectsPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [stats, setStats] = useState<ProjectStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>("board");
  const [query, setQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [fStage, setFStage] = useState<string>(ALL);
  const [fPriority, setFPriority] = useState<string>(ALL);
  const [fType, setFType] = useState<string>(ALL);
  const [fManager, setFManager] = useState<string>(ALL);
  const [modalOpen, setModalOpen] = useState(false);
  const [editProject, setEditProject] = useState<Project | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [p, s] = await Promise.all([listProjects(), getProjectStats()]);
      setProjects(p);
      setStats(s);
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message}. Is the backend running on port 5001?`
          : "Failed to load projects"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, [load]);

  const managers = useMemo(() => {
    const set = new Set<string>();
    projects.forEach((p) => {
      const m = p.projectManager || p.assignedTo;
      if (m) set.add(m);
    });
    return [ALL, ...Array.from(set).sort()];
  }, [projects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      if (fStage !== ALL && (p.stage || "New Project") !== fStage) return false;
      if (fPriority !== ALL && p.priority !== fPriority) return false;
      if (fType !== ALL && p.propertyType !== fType) return false;
      if (fManager !== ALL && (p.projectManager || p.assignedTo) !== fManager) return false;
      if (!q) return true;
      return (
        p.projectName.toLowerCase().includes(q) ||
        p.contactName.toLowerCase().includes(q) ||
        (p.companyName || "").toLowerCase().includes(q) ||
        (p.contactPhone || "").toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        projectCode(p._id).toLowerCase().includes(q)
      );
    });
  }, [projects, query, fStage, fPriority, fType, fManager]);

  const activeFilters = [fStage, fPriority, fType, fManager].filter((v) => v !== ALL).length;

  const summary = [
    { label: "Total Projects", value: String(stats?.total ?? 0), Icon: FolderIcon, tint: "text-brand-blue bg-brand-blue/10" },
    { label: "In Progress", value: String(stats?.inProgress ?? 0), Icon: ActivityIcon, tint: "text-amber-600 bg-amber-50" },
    { label: "Completed", value: String(stats?.completed ?? 0), Icon: CheckCircleIcon, tint: "text-brand-green bg-brand-green/10" },
    { label: "Total Value", value: formatCurrency(stats?.totalValue ?? 0), Icon: TrendingUpIcon, tint: "text-emerald-600 bg-emerald-50" },
    { label: "Installing", value: String(stats?.installing ?? 0), Icon: TruckIcon, tint: "text-cyan-600 bg-cyan-50" },
    { label: "Net Metering", value: String(stats?.netMeteringPending ?? 0), Icon: ZapIcon, tint: "text-lime-600 bg-lime-50" },
    { label: "Due This Week", value: String(stats?.dueThisWeek ?? 0), Icon: CalendarIcon, tint: "text-rose-600 bg-rose-50" },
    { label: "Pending Tasks", value: String(projects.reduce((s, p) => s + (p.pendingTasks ?? 0), 0)), Icon: ClipboardIcon, tint: "text-violet-600 bg-violet-50" },
  ];

  const quickActions = [
    { label: "New Project", Icon: PlusIcon, run: () => setModalOpen(true), primary: true },
    { label: "Create Proposal", Icon: FileTextIcon, href: "/dashboard/proposals" },
    { label: "Add Task", Icon: ClipboardIcon, href: "/dashboard/tasks" },
    { label: "Generate Invoice", Icon: RupeeIcon, href: "/dashboard/finance" },
    { label: "Analytics", Icon: TrendingUpIcon, href: "/dashboard/analytics" },
  ];

  const handleStageChange = async (id: string, stage: ProjectStage) => {
    setProjects((prev) => prev.map((p) => (p._id === id ? { ...p, stage } : p)));
    try {
      await updateProjectStage(id, stage);
      void load();
    } catch {
      setError("Failed to move project");
      void load();
    }
  };

  const handleDelete = async (p: Project) => {
    if (!confirm(`Delete "${p.projectName}"? This also removes its saved BOQ, finance and layout.`)) return;
    setProjects((prev) => prev.filter((x) => x._id !== p._id));
    try {
      await deleteProject(p._id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete project");
    } finally {
      void load();
    }
  };

  const clearFilters = () => {
    setFStage(ALL);
    setFPriority(ALL);
    setFType(ALL);
    setFManager(ALL);
  };

  return (
    <div className="flex h-full flex-col gap-4">
      {/* Header */}
      <div className="flex shrink-0 flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-ink">
            <FolderIcon className="h-6 w-6 text-brand-green" /> Projects
          </h1>
          <p className="text-sm text-muted">
            Your Solar EPC operating system — track every project from survey to net metering.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {quickActions.map((a) =>
            a.href ? (
              <Link
                key={a.label}
                href={a.href}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-muted transition hover:border-brand-green/40 hover:text-ink"
              >
                <a.Icon className="h-4 w-4" /> <span className="hidden lg:inline">{a.label}</span>
              </Link>
            ) : (
              <button
                key={a.label}
                onClick={a.run}
                className="flex items-center gap-1.5 rounded-xl bg-brand-gradient px-4 py-2 text-sm font-bold text-white shadow-[0_10px_24px_-12px_rgba(24,100,198,0.65)] transition hover:brightness-105"
              >
                <a.Icon className="h-4 w-4" /> {a.label}
              </button>
            )
          )}
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid shrink-0 grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
        {summary.map((s) => (
          <div key={s.label} className="rounded-2xl border border-slate-100 bg-white p-3.5 shadow-sm">
            <div className={`mb-2 inline-flex rounded-lg p-1.5 ${s.tint}`}>
              <s.Icon className="h-4 w-4" />
            </div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-muted">{s.label}</p>
            <p className="text-lg font-extrabold text-ink">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex shrink-0 flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <button
          onClick={() => setShowFilters((v) => !v)}
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
            showFilters || activeFilters > 0
              ? "border-brand-green bg-brand-green/10 text-brand-green"
              : "border-slate-200 bg-white text-muted hover:text-ink"
          }`}
        >
          <FilterIcon className="h-4 w-4" /> Filters
          {activeFilters > 0 && (
            <span className="rounded-full bg-brand-green px-1.5 text-[10px] font-bold text-white">{activeFilters}</span>
          )}
        </button>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 md:w-64">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search project, customer, phone, code..."
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-green focus:ring-2 focus:ring-brand-green/15"
            />
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
            {VIEW_TOGGLES.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => setView(id)}
                title={label}
                aria-label={label}
                className={`rounded-lg p-2 transition ${
                  view === id ? "bg-brand-gradient text-white shadow-sm" : "text-slate-400 hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filter row */}
      {showFilters && (
        <div className="grid shrink-0 grid-cols-2 gap-3 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm md:grid-cols-4 lg:grid-cols-5">
          <FilterSelect label="Stage" value={fStage} onChange={setFStage} options={[ALL, ...PROJECT_STAGES.map((s) => s.stage)]} />
          <FilterSelect label="Priority" value={fPriority} onChange={setFPriority} options={[ALL, ...PROJECT_PRIORITIES]} />
          <FilterSelect label="Type" value={fType} onChange={setFType} options={[ALL, ...PROPERTY_TYPES]} />
          <FilterSelect label="Project Manager" value={fManager} onChange={setFManager} options={managers} />
          <div className="flex items-end">
            <button
              onClick={clearFilters}
              disabled={activeFilters === 0}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-muted transition hover:text-ink disabled:opacity-50"
            >
              Clear all
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
      )}

      {loading ? (
        <div className="flex flex-1 flex-col items-center justify-center py-24 text-slate-400">
          <LoaderIcon className="mb-3 h-8 w-8 text-brand-green" />
          <p className="text-sm font-semibold">Loading projects...</p>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto">
          {view === "board" &&
            (filtered.length === 0 ? (
              <EmptyState onNew={() => setModalOpen(true)} hasProjects={projects.length > 0} />
            ) : (
              <ProjectKanbanBoard projects={filtered} onStageChange={handleStageChange} onDelete={handleDelete} />
            ))}

          {view === "list" && (
            <ProjectTable
              projects={filtered}
              onOpen={(id) => router.push(`/dashboard/projects/${id}`)}
              onEdit={setEditProject}
              onDelete={handleDelete}
              onStageChange={handleStageChange}
            />
          )}

          {view === "calendar" && <ProjectCalendar projects={filtered} onOpen={(id) => router.push(`/dashboard/projects/${id}`)} />}
        </div>
      )}

      <CreateProjectModal open={modalOpen} onClose={() => setModalOpen(false)} onCreated={load} />
      <EditProjectModal project={editProject} onClose={() => setEditProject(null)} onSaved={load} />
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  return (
    <div>
      <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-muted">{label}</label>
      <Select value={value} onChange={onChange} options={options} ariaLabel={label} className="border border-slate-200 px-3 py-2 text-sm" />
    </div>
  );
}

function EmptyState({ onNew, hasProjects }: { onNew: () => void; hasProjects: boolean }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white py-16 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-green/10">
        <FolderIcon className="h-7 w-7 text-brand-green" />
      </div>
      <h3 className="text-lg font-extrabold text-ink">{hasProjects ? "No projects match your filters" : "No projects yet"}</h3>
      <p className="mb-4 max-w-sm text-sm text-muted">
        {hasProjects ? "Try clearing a filter or search term." : "Create your first project and track it through the EPC pipeline."}
      </p>
      {!hasProjects && (
        <button onClick={onNew} className="flex items-center gap-1.5 rounded-xl bg-brand-gradient px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-105">
          <PlusIcon className="h-4 w-4" /> New Project
        </button>
      )}
    </div>
  );
}

function ProjectTable({
  projects,
  onOpen,
  onEdit,
  onDelete,
  onStageChange,
}: {
  projects: Project[];
  onOpen: (id: string) => void;
  onEdit: (p: Project) => void;
  onDelete: (p: Project) => void;
  onStageChange: (id: string, stage: ProjectStage) => void;
}) {
  if (projects.length === 0) {
    return (
      <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white px-6 py-16 text-center text-muted shadow-sm">
        No projects match your filters.
      </div>
    );
  }
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] text-left text-sm">
          <thead className="bg-slate-50 text-muted">
            <tr>
              <th className="px-5 py-3 font-semibold">Project</th>
              <th className="px-5 py-3 font-semibold">Type / Size</th>
              <th className="px-5 py-3 font-semibold">Value</th>
              <th className="px-5 py-3 font-semibold">Team</th>
              <th className="px-5 py-3 font-semibold">Priority</th>
              <th className="px-5 py-3 font-semibold">Stage</th>
              <th className="px-5 py-3 font-semibold">Progress</th>
              <th className="px-5 py-3 font-semibold">Due</th>
              <th className="px-5 py-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {projects.map((p) => {
              const progress = stageProgress(p);
              const due = dueDateInfo(p.dueDate);
              return (
                <tr key={p._id} className="group hover:bg-slate-50/70">
                  <td className="px-5 py-4">
                    <button onClick={() => onOpen(p._id)} className="text-left">
                      <p className="font-bold text-ink hover:text-brand-green">{p.projectName}</p>
                      <p className="text-xs text-muted">
                        <span className="font-mono">{projectCode(p._id)}</span> · {p.contactName}
                        {p.companyName ? ` · ${p.companyName}` : ""}
                      </p>
                    </button>
                  </td>
                  <td className="px-5 py-4">
                    <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${propertyBadge(p.propertyType)}`}>{p.propertyType}</span>
                    <p className="mt-1 text-xs font-semibold text-ink">{p.capacityKw} kW</p>
                  </td>
                  <td className="px-5 py-4 font-bold text-brand-green">
                    {p.quotedAmount ? formatCurrency(p.quotedAmount) : "—"}
                  </td>
                  <td className="px-5 py-4 text-xs">
                    <p className="font-semibold text-ink">{p.projectManager || "—"}</p>
                    <p className="text-slate-400">{p.salesExecutive || p.assignedTo || ""}</p>
                  </td>
                  <td className="px-5 py-4">
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${priorityBadge(p.priority)}`}>{p.priority}</span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="w-44">
                      <Select
                        value={p.stage || "New Project"}
                        onChange={(v) => onStageChange(p._id, v as ProjectStage)}
                        options={PROJECT_STAGES.map((s) => s.stage)}
                        ariaLabel="Stage"
                        className="border border-slate-200 px-2 py-1 text-xs font-semibold"
                      />
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${progress}%` }} />
                      </div>
                      <span className="text-xs font-semibold text-slate-400">{progress}%</span>
                    </div>
                  </td>
                  <td className={`px-5 py-4 text-xs ${due?.tone || "text-slate-400"}`}>{due?.label || "—"}</td>
                  <td className="px-5 py-4">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => onOpen(p._id)} title="Open" className="rounded-lg p-2 text-slate-400 hover:bg-brand-green/10 hover:text-brand-green">
                        <EyeIcon className="h-4 w-4" />
                      </button>
                      <button onClick={() => onEdit(p)} title="Edit" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-ink">
                        <EditIcon className="h-4 w-4" />
                      </button>
                      <button onClick={() => onDelete(p)} title="Delete" className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// Simple month calendar placing projects on their due date. Projects with no
// due date are listed in a "No date set" tray beneath the grid.
function ProjectCalendar({ projects, onOpen }: { projects: Project[]; onOpen: (id: string) => void }) {
  const [monthOffset, setMonthOffset] = useState(0);
  const base = new Date();
  const cursor = new Date(base.getFullYear(), base.getMonth() + monthOffset, 1);
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstWeekday = cursor.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = `${base.getFullYear()}-${base.getMonth()}-${base.getDate()}`;

  const byDay = new Map<number, Project[]>();
  const undated: Project[] = [];
  projects.forEach((p) => {
    if (!p.dueDate) return void undated.push(p);
    const d = new Date(p.dueDate);
    if (d.getFullYear() === year && d.getMonth() === month) {
      const arr = byDay.get(d.getDate()) || [];
      arr.push(p);
      byDay.set(d.getDate(), arr);
    }
  });

  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-bold text-ink">
          {cursor.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
        </h3>
        <div className="flex items-center gap-1">
          <button onClick={() => setMonthOffset((m) => m - 1)} className="rotate-180 rounded-lg border border-slate-200 p-1.5 text-muted hover:text-ink">
            <ChevronRightIcon className="h-4 w-4" />
          </button>
          <button onClick={() => setMonthOffset(0)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-muted hover:text-ink">
            Today
          </button>
          <button onClick={() => setMonthOffset((m) => m + 1)} className="rounded-lg border border-slate-200 p-1.5 text-muted hover:text-ink">
            <ChevronRightIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase text-slate-400">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="py-1">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, i) => {
          const items = day ? byDay.get(day) || [] : [];
          const isToday = day ? `${year}-${month}-${day}` === todayKey : false;
          return (
            <div
              key={i}
              className={`min-h-[84px] rounded-lg border p-1 ${
                day ? "border-slate-100 bg-slate-50/40" : "border-transparent"
              } ${isToday ? "ring-2 ring-brand-green/40" : ""}`}
            >
              {day && <p className={`mb-1 text-[11px] font-bold ${isToday ? "text-brand-green" : "text-slate-400"}`}>{day}</p>}
              <div className="space-y-1">
                {items.slice(0, 3).map((p) => (
                  <button
                    key={p._id}
                    onClick={() => onOpen(p._id)}
                    title={`${p.projectName} — ${p.stage}`}
                    className="flex w-full items-center gap-1 truncate rounded px-1 py-0.5 text-left text-[10px] font-semibold text-ink hover:bg-white"
                  >
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${stageMeta(p.stage).dot}`} />
                    <span className="truncate">{p.projectName}</span>
                  </button>
                ))}
                {items.length > 3 && <p className="px-1 text-[9px] text-slate-400">+{items.length - 3} more</p>}
              </div>
            </div>
          );
        })}
      </div>

      {undated.length > 0 && (
        <div className="mt-4 border-t border-slate-100 pt-3">
          <p className="mb-2 text-[11px] font-bold uppercase text-slate-400">No due date ({undated.length})</p>
          <div className="flex flex-wrap gap-2">
            {undated.map((p) => (
              <button
                key={p._id}
                onClick={() => onOpen(p._id)}
                className="flex items-center gap-1.5 rounded-full border border-slate-200 px-2.5 py-1 text-xs font-semibold text-muted hover:border-brand-green/40 hover:text-ink"
              >
                <span className={`h-1.5 w-1.5 rounded-full ${stageMeta(p.stage).dot}`} /> {p.projectName}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
