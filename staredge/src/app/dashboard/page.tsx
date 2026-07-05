"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  listProjects,
  updateProjectStatus,
  deleteProject,
  formatCurrency,
  statusColor,
  type InteractionStatus,
  type Project,
} from "@/lib/dashboardApi";
import {
  buildRecentActivity,
  formatRelativeTime,
  projectCode,
  sumPipelineMetrics,
  SALES_PIPELINE,
} from "@/lib/pipeline";
import CreateProjectModal from "@/components/dashboard/CreateProjectModal";
import EditProjectModal from "@/components/dashboard/EditProjectModal";
import PipelineBoard from "@/components/dashboard/PipelineBoard";
import {
  FolderIcon,
  PlusIcon,
  SearchIcon,
  ChevronRightIcon,
  SunIcon,
  ActivityIcon,
  CheckCircleIcon,
  CalculatorIcon,
  TrendingUpIcon,
  LayoutIcon,
  LoaderIcon,
  DashboardIcon,
  KanbanIcon,
  GridIcon,
  EditIcon,
  TrashIcon,
  EyeIcon,
  DownloadIcon,
  ZapIcon,
  MoreVerticalIcon,
} from "@/components/dashboard/icons";

type View = "board" | "list" | "overview";

const VIEW_TOGGLES: { id: View; label: string; Icon: typeof FolderIcon }[] = [
  { id: "board", label: "Pipeline board", Icon: KanbanIcon },
  { id: "list", label: "List view", Icon: GridIcon },
  { id: "overview", label: "Overview", Icon: DashboardIcon },
];

function ToolBadges({ project }: { project: Project }) {
  const s = project.workspaceSummary;
  const tools = [
    { key: "boq", label: "BOQ", Icon: CalculatorIcon, done: s?.boq.complete },
    { key: "finance", label: "Finance", Icon: TrendingUpIcon, done: s?.finance.complete },
    { key: "layout", label: "Layout", Icon: LayoutIcon, done: s?.layout.complete },
  ];
  return (
    <div className="flex gap-1">
      {tools.map(({ key, label, Icon, done }) => (
        <span
          key={key}
          title={label}
          className={`rounded-lg border p-1.5 ${
            done
              ? "border-brand-green/30 bg-brand-green/10 text-brand-green"
              : "border-slate-100 bg-slate-50 text-slate-300"
          }`}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
      ))}
    </div>
  );
}

export default function ManageProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>("board");
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editProject, setEditProject] = useState<Project | null>(null);

  const load = async () => {
    try {
      setLoading(true);
      setError(null);
      setProjects(await listProjects());
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message}. Is the backend running on port 5001?`
          : "Failed to load projects"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void (async () => {
      await load();
    })();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.projectName.toLowerCase().includes(q) ||
        p.contactName.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q)
    );
  }, [projects, query]);

  const metrics = useMemo(() => sumPipelineMetrics(projects), [projects]);
  const activeCount = projects.filter(
    (p) => p.interactionStatus === "Won" && p.projectStatus !== "Completed & Handover"
  ).length;
  const completedCount = projects.filter(
    (p) => p.projectStatus === "Completed & Handover"
  ).length;
  const recentActivity = useMemo(() => buildRecentActivity(projects), [projects]);

  const stats = [
    { label: "Total Projects", value: String(projects.length), Icon: FolderIcon },
    { label: "Active Pipeline", value: String(activeCount), Icon: ActivityIcon },
    {
      label: "Pipeline Value",
      value: formatCurrency(metrics.total),
      hint:
        metrics.withoutQuote > 0
          ? `${metrics.withQuote} quoted · ${metrics.withoutQuote} estimated`
          : `${metrics.withQuote} quoted`,
      Icon: TrendingUpIcon,
    },
    { label: "Completed", value: String(completedCount), Icon: CheckCircleIcon },
  ];

  const handleStatusChange = async (id: string, status: InteractionStatus) => {
    setProjects((prev) => prev.map((p) => (p._id === id ? { ...p, interactionStatus: status } : p)));
    try {
      await updateProjectStatus(id, { interactionStatus: status });
    } catch {
      setError("Failed to update status");
      load();
    }
  };

  const handleDelete = async (p: Project) => {
    if (!confirm(`Delete "${p.projectName}"? This also removes its saved BOQ, finance and layout.`)) return;
    try {
      await deleteProject(p._id);
      setProjects((prev) => prev.filter((x) => x._id !== p._id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete project");
    }
  };

  return (
    <div className="flex h-full flex-col gap-4">
      {/* Toolbar */}
      <div className="flex shrink-0 flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {/* View toggles */}
        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
          {VIEW_TOGGLES.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => setView(id)}
              title={label}
              aria-label={label}
              className={`rounded-lg p-2 transition-colors ${
                view === id
                  ? "bg-brand-gradient text-white shadow-sm"
                  : "text-slate-400 hover:text-ink"
              }`}
            >
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 md:w-56">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search..."
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-green focus:ring-2 focus:ring-brand-green/15"
            />
          </div>
          <button
            title="Export"
            className="rounded-xl border border-slate-200 p-2 text-muted transition hover:text-ink"
          >
            <DownloadIcon className="h-4 w-4" />
          </button>
          <button className="flex items-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold transition hover:border-brand-cyan/50 hover:shadow-sm">
            <ZapIcon className="h-4 w-4 text-brand-cyan" />
            <span className="hidden text-gradient sm:inline">Quick Proposal</span>
          </button>
          <button
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-brand-gradient px-3.5 py-2 text-sm font-bold text-white shadow-[0_10px_24px_-12px_rgba(24,100,198,0.65)] transition hover:brightness-105"
          >
            <PlusIcon className="h-4 w-4" /> Project
          </button>
          <button className="rounded-xl border border-slate-200 p-2 text-muted transition hover:text-ink">
            <MoreVerticalIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="shrink-0 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex flex-1 flex-col items-center justify-center py-24 text-slate-400">
          <LoaderIcon className="mb-3 h-8 w-8 text-brand-green" />
          <p className="text-sm font-semibold">Loading projects...</p>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto">
          {/* BOARD (Kanban pipeline) */}
          {view === "board" && <PipelineBoard projects={filtered} onStatusChange={handleStatusChange} />}

          {/* LIST */}
          {view === "list" && (
            <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
              {filtered.length === 0 ? (
                <div className="px-6 py-16 text-center text-muted">No projects match your search.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left text-sm">
                    <thead className="bg-slate-50 text-muted">
                      <tr>
                        <th className="px-6 py-3 font-semibold">Project</th>
                        <th className="px-6 py-3 font-semibold">Location</th>
                        <th className="px-6 py-3 font-semibold">Size</th>
                        <th className="px-6 py-3 font-semibold">Pipeline</th>
                        <th className="px-6 py-3 font-semibold">Tools</th>
                        <th className="px-6 py-3 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filtered.map((p) => (
                        <tr key={p._id} className="group hover:bg-slate-50/70">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-green/10 text-brand-green">
                                <SunIcon className="h-5 w-5" />
                              </div>
                              <div>
                                <Link href={`/dashboard/projects/${p._id}`} className="font-bold text-ink hover:text-brand-green">
                                  {p.projectName}
                                </Link>
                                <p className="text-xs text-muted">
                                  <span className="font-mono">{projectCode(p._id)}</span> · {p.contactName}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <p>{p.city || "—"}</p>
                            <p className="text-xs text-slate-400">{p.state}</p>
                          </td>
                          <td className="px-6 py-4 font-semibold">{p.capacityKw} kW</td>
                          <td className="px-6 py-4">
                            <select
                              value={p.interactionStatus}
                              onChange={(e) => handleStatusChange(p._id, e.target.value as InteractionStatus)}
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold outline-none focus:border-brand-green"
                            >
                              {SALES_PIPELINE.map((s) => (
                                <option key={s.apiStatus} value={s.apiStatus}>
                                  {s.label}
                                </option>
                              ))}
                              <option value="Lost">Lost</option>
                            </select>
                          </td>
                          <td className="px-6 py-4">
                            <ToolBadges project={p} />
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center justify-end gap-1">
                              <Link
                                href={`/dashboard/projects/${p._id}`}
                                title="Open"
                                className="rounded-lg p-2 text-slate-400 hover:bg-brand-green/10 hover:text-brand-green"
                              >
                                <EyeIcon className="h-4 w-4" />
                              </Link>
                              <button
                                onClick={() => setEditProject(p)}
                                title="Edit"
                                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-ink"
                              >
                                <EditIcon className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => handleDelete(p)}
                                title="Delete"
                                className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <TrashIcon className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* OVERVIEW (stats + recent + activity) */}
          {view === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {stats.map((s) => (
                  <div key={s.label} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                    <div className="flex items-center gap-3">
                      <div className="rounded-xl bg-brand-green/10 p-2.5 text-brand-green">
                        <s.Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wide text-muted">{s.label}</p>
                        <p className="text-lg font-extrabold text-ink">{s.value}</p>
                        {"hint" in s && s.hint ? (
                          <p className="mt-0.5 text-[10px] font-medium text-slate-400">{s.hint}</p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm lg:col-span-2">
                  <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                    <h3 className="font-bold text-ink">Recent Projects</h3>
                    <button onClick={() => setView("list")} className="text-sm font-bold text-brand-green hover:underline">
                      View all
                    </button>
                  </div>
                  {projects.length === 0 ? (
                    <div className="px-6 py-16 text-center text-muted">
                      No projects yet. Click <span className="font-bold text-ink">Project</span> to add one.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[640px] text-left text-sm">
                        <thead className="bg-slate-50 text-muted">
                          <tr>
                            <th className="px-6 py-3 font-semibold">Project</th>
                            <th className="px-6 py-3 font-semibold">Size</th>
                            <th className="px-6 py-3 font-semibold">Status</th>
                            <th className="px-6 py-3 font-semibold">Tools</th>
                            <th className="px-6 py-3" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {[...projects]
                            .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
                            .slice(0, 6)
                            .map((p) => (
                              <tr key={p._id} className="group hover:bg-slate-50/70">
                                <td className="px-6 py-4">
                                  <Link href={`/dashboard/projects/${p._id}`} className="font-bold text-ink hover:text-brand-green">
                                    {p.projectName}
                                  </Link>
                                  <p className="text-xs text-muted">{p.contactName}</p>
                                </td>
                                <td className="px-6 py-4 font-semibold">{p.capacityKw} kW</td>
                                <td className="px-6 py-4">
                                  <span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${statusColor(p.interactionStatus)}`}>
                                    {p.interactionStatus}
                                  </span>
                                </td>
                                <td className="px-6 py-4">
                                  <ToolBadges project={p} />
                                </td>
                                <td className="px-6 py-4 text-right">
                                  <Link
                                    href={`/dashboard/projects/${p._id}`}
                                    className="inline-flex rounded-lg p-2 text-brand-green hover:bg-brand-green/10"
                                  >
                                    <ChevronRightIcon className="h-5 w-5" />
                                  </Link>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                  <h3 className="mb-4 flex items-center gap-2 font-bold text-ink">
                    <ActivityIcon className="h-5 w-5 text-brand-green" />
                    Recent activity
                  </h3>
                  {recentActivity.length === 0 ? (
                    <p className="text-sm text-muted">No project updates yet.</p>
                  ) : (
                    <ul className="space-y-3">
                      {recentActivity.map((item) => (
                        <li key={item.id} className="border-b border-slate-50 pb-3 last:border-0 last:pb-0">
                          <p className="line-clamp-1 text-sm font-semibold text-ink">{item.title}</p>
                          <p className="mt-0.5 text-xs text-muted">{item.description}</p>
                          <p className="mt-1 text-[10px] text-slate-400">{formatRelativeTime(item.time)}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <CreateProjectModal open={modalOpen} onClose={() => setModalOpen(false)} onCreated={load} />
      <EditProjectModal project={editProject} onClose={() => setEditProject(null)} onSaved={load} />
    </div>
  );
}
