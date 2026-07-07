"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatCurrency, type Project, type ProjectStage } from "@/lib/dashboardApi";
import {
  PROJECT_STAGES,
  propertyBadge,
  priorityBadge,
  dueDateInfo,
  stageProgress,
  projectCode,
} from "@/lib/pipeline";
import {
  UserIcon,
  ClockIcon,
  ZapIcon,
  ClipboardIcon,
  MoreVerticalIcon,
  EyeIcon,
  LayoutIcon,
  FileTextIcon,
  CalculatorIcon,
  TrendingUpIcon,
  TrashIcon,
} from "@/components/dashboard/icons";

// The Solar EPC execution Kanban — one column per project stage. Cards are
// dragged between columns to move a project through the lifecycle (native
// HTML5 drag-and-drop, no deps), mirroring the Leads pipeline board. Each card
// surfaces the full project snapshot the spec calls for and a 3-dot menu of
// quick actions that deep-link into the project workspace tools.

function CardMenu({
  project,
  onDelete,
}: {
  project: Project;
  onDelete: (p: Project) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const base = `/dashboard/projects/${project._id}`;

  const actions: { label: string; Icon: typeof EyeIcon; run: () => void; danger?: boolean }[] = [
    { label: "Open Project", Icon: EyeIcon, run: () => router.push(base) },
    { label: "Open Design Tool", Icon: LayoutIcon, run: () => router.push(`${base}/layout`) },
    { label: "Generate BOQ", Icon: CalculatorIcon, run: () => router.push(`${base}/boq`) },
    { label: "Financial Analysis", Icon: TrendingUpIcon, run: () => router.push(`${base}/finance`) },
    { label: "Generate Quotation", Icon: FileTextIcon, run: () => router.push(`${base}/quotation`) },
    { label: "Delete Project", Icon: TrashIcon, run: () => onDelete(project), danger: true },
  ];

  return (
    <div className="relative">
      <button
        aria-label="Quick actions"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-ink"
      >
        <MoreVerticalIcon className="h-4 w-4" />
      </button>
      {open && (
        <>
          {/* click-away backdrop */}
          <div className="fixed inset-0 z-20" onClick={(e) => { e.stopPropagation(); setOpen(false); }} />
          <div className="absolute right-0 top-7 z-30 w-48 overflow-hidden rounded-xl border border-slate-100 bg-white py-1 shadow-xl">
            {actions.map((a) => (
              <button
                key={a.label}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                  a.run();
                }}
                className={`flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold transition ${
                  a.danger
                    ? "text-rose-600 hover:bg-rose-50"
                    : "text-ink hover:bg-slate-50"
                }`}
              >
                <a.Icon className="h-3.5 w-3.5" /> {a.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ProjectCard({
  project,
  dragging,
  onDragStart,
  onDragEnd,
  onDelete,
}: {
  project: Project;
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDelete: (p: Project) => void;
}) {
  const router = useRouter();
  const progress = stageProgress(project);
  const due = dueDateInfo(project.dueDate);
  const value = project.quotedAmount && project.quotedAmount > 0 ? project.quotedAmount : 0;

  return (
    <article
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      role="button"
      tabIndex={0}
      onClick={() => router.push(`/dashboard/projects/${project._id}`)}
      onKeyDown={(e) => e.key === "Enter" && router.push(`/dashboard/projects/${project._id}`)}
      className={`cursor-pointer rounded-xl border border-slate-100 bg-white p-3.5 shadow-sm transition-all hover:border-brand-green/40 hover:shadow-md ${
        dragging ? "opacity-40" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="line-clamp-1 text-sm font-bold text-ink">{project.projectName}</p>
          <p className="line-clamp-1 text-[11px] text-muted">
            {project.contactName}
            {project.companyName ? ` · ${project.companyName}` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className={`rounded-md border px-1.5 py-0.5 text-[9px] font-bold ${priorityBadge(project.priority)}`}>
            {project.priority === "Urgent" && <ZapIcon className="mr-0.5 inline h-2.5 w-2.5" />}
            {project.priority}
          </span>
          <CardMenu project={project} onDelete={onDelete} />
        </div>
      </div>

      {/* Type + size + value */}
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold ${propertyBadge(project.propertyType)}`}>
          {project.propertyType}
        </span>
        <span className="font-semibold text-ink">{project.capacityKw} kW</span>
        {value > 0 && (
          <>
            <span className="text-slate-300">·</span>
            <span className="font-bold text-brand-green">{formatCurrency(value)}</span>
          </>
        )}
      </div>

      {/* Progress */}
      <div className="mt-2.5">
        <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-slate-400">
          <span className="font-mono">{projectCode(project._id)}</span>
          <span>{progress}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-brand-gradient" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {/* Footer: team, tasks, due */}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-50 pt-2.5 text-[11px]">
        <span className="flex min-w-0 items-center gap-1 text-slate-400">
          <UserIcon className="h-3 w-3 shrink-0" />
          <span className="truncate">
            {project.projectManager || project.salesExecutive || project.assignedTo || "Unassigned"}
          </span>
        </span>
        <div className="flex shrink-0 items-center gap-2">
          {(project.pendingTasks ?? 0) > 0 && (
            <span className="flex items-center gap-0.5 text-slate-400" title="Pending tasks">
              <ClipboardIcon className="h-3 w-3" /> {project.pendingTasks}
            </span>
          )}
          {due && (
            <span className={`flex items-center gap-0.5 ${due.tone}`} title="Due date">
              <ClockIcon className="h-3 w-3" /> {due.label}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

export default function ProjectKanbanBoard({
  projects,
  onStageChange,
  onDelete,
}: {
  projects: Project[];
  onStageChange: (id: string, stage: ProjectStage) => void;
  onDelete: (project: Project) => void;
}) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<ProjectStage | null>(null);

  const drop = (stage: ProjectStage) => {
    if (dragId) {
      const current = projects.find((p) => p._id === dragId);
      if (current && current.stage !== stage) onStageChange(dragId, stage);
    }
    setDragId(null);
    setOverCol(null);
  };

  return (
    <div className="flex h-full gap-4 overflow-x-auto pb-1">
      {PROJECT_STAGES.map((col) => {
        const items = projects.filter((p) => (p.stage || "New Project") === col.stage);
        const totalValue = items.reduce((sum, p) => sum + (p.quotedAmount || 0), 0);
        const isOver = overCol === col.stage;
        return (
          <section
            key={col.stage}
            onDragOver={(e) => {
              e.preventDefault();
              if (overCol !== col.stage) setOverCol(col.stage);
            }}
            onDrop={() => drop(col.stage)}
            className={`flex h-full w-[290px] min-w-[290px] flex-col rounded-2xl border bg-slate-50/70 transition-colors ${
              isOver ? "border-brand-green bg-brand-green/5" : "border-slate-200"
            }`}
          >
            <header className="flex items-center justify-between gap-2 rounded-t-2xl border-b border-slate-200 bg-white px-4 py-3">
              <h3 className="flex min-w-0 items-center gap-2 text-sm font-extrabold text-ink">
                <span className={`h-2 w-2 shrink-0 rounded-full ${col.dot}`} />
                <span className="truncate">{col.label}</span>
              </h3>
              <span className="whitespace-nowrap text-xs font-semibold text-slate-400">
                {totalValue > 0 ? `${formatCurrency(totalValue)} · ` : ""}
                {items.length}
              </span>
            </header>

            <div className="flex-1 space-y-3 overflow-y-auto p-3">
              {items.length === 0 ? (
                <p className="px-1 py-6 text-center text-xs text-slate-400">
                  {isOver ? "Drop here" : "No projects"}
                </p>
              ) : (
                items.map((p) => (
                  <ProjectCard
                    key={p._id}
                    project={p}
                    dragging={dragId === p._id}
                    onDragStart={() => setDragId(p._id)}
                    onDragEnd={() => {
                      setDragId(null);
                      setOverCol(null);
                    }}
                    onDelete={onDelete}
                  />
                ))
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
