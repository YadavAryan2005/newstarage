"use client";

import { useEffect, useState } from "react";
import {
  createTask,
  updateTask,
  TASK_TYPES,
  RELATED_MODULES,
  ASSIGN_ROLES,
  PRIORITIES,
  REMINDERS,
  REPEATS,
  TASK_STATUSES,
  type Task,
  type TaskInput,
} from "@/lib/tasksApi";
import { XIcon, LoaderIcon } from "@/components/dashboard/icons";
import Select from "@/components/dashboard/Select";

type Props = {
  open: boolean;
  task?: Task | null;
  prefill?: Partial<TaskInput>;
  onClose: () => void;
  onSaved: () => void;
};

const emptyForm: TaskInput = {
  title: "",
  description: "",
  taskType: "Customer Follow-up",
  relatedModule: "None",
  assignTo: "Self",
  priority: "Medium",
  dueDate: "",
  dueTime: "",
  reminder: "None",
  repeat: "None",
  status: "Pending",
};

function toDateInput(value?: string | null): string {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

export default function TaskModal({ open, task, prefill, onClose, onSaved }: Props) {
  const [form, setForm] = useState<TaskInput>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    void (async () => {
      setError(null);
      if (task) {
        setForm({
          title: task.title,
          description: task.description,
          taskType: task.taskType,
          relatedModule: task.relatedModule,
          relatedLabel: task.relatedLabel,
          assignTo: task.assignTo,
          assigneeName: task.assigneeName,
          priority: task.priority,
          dueDate: toDateInput(task.dueDate),
          dueTime: task.dueTime,
          reminder: task.reminder,
          repeat: task.repeat,
          status: task.status,
        });
      } else {
        setForm({ ...emptyForm, ...prefill });
      }
    })();
  }, [open, task, prefill]);

  if (!open) return null;

  const set = <K extends keyof TaskInput>(key: K, value: TaskInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError("Task title is required");
      return;
    }
    try {
      setSaving(true);
      setError(null);
      if (task) await updateTask(task._id, form);
      else await createTask(form);
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save task");
    } finally {
      setSaving(false);
    }
  };

  const field = "w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-green focus:ring-2 focus:ring-brand-green/15";
  const label = "mb-1 block text-xs font-bold uppercase tracking-wide text-muted";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onClick={onClose}>
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-extrabold text-ink">{task ? "Edit task" : "New task"}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-ink">
            <XIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4 p-6">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</div>
          )}

          <div>
            <label className={label}>Title</label>
            <input value={form.title} onChange={(e) => set("title", e.target.value)} className={field} placeholder="e.g. Follow up with Mehta about proposal" autoFocus />
          </div>

          <div>
            <label className={label}>Description / Notes</label>
            <textarea value={form.description} onChange={(e) => set("description", e.target.value)} className={`${field} min-h-[72px]`} placeholder="Optional details" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={label}>Task type</label>
              <Select value={form.taskType || ""} onChange={(v) => set("taskType", v)} options={TASK_TYPES} ariaLabel="Task type" />
            </div>
            <div>
              <label className={label}>Priority</label>
              <Select value={form.priority || ""} onChange={(v) => set("priority", v)} options={PRIORITIES} ariaLabel="Priority" />
            </div>
            <div>
              <label className={label}>Related module</label>
              <Select value={form.relatedModule || ""} onChange={(v) => set("relatedModule", v)} options={RELATED_MODULES} ariaLabel="Related module" />
            </div>
            <div>
              <label className={label}>Assign to</label>
              <Select value={form.assignTo || ""} onChange={(v) => set("assignTo", v)} options={ASSIGN_ROLES} ariaLabel="Assign to" />
            </div>
            <div>
              <label className={label}>Due date</label>
              <input type="date" value={form.dueDate || ""} onChange={(e) => set("dueDate", e.target.value)} className={field} />
            </div>
            <div>
              <label className={label}>Due time</label>
              <input type="time" value={form.dueTime || ""} onChange={(e) => set("dueTime", e.target.value)} className={field} />
            </div>
            <div>
              <label className={label}>Reminder</label>
              <Select value={form.reminder || ""} onChange={(v) => set("reminder", v)} options={REMINDERS} ariaLabel="Reminder" />
            </div>
            <div>
              <label className={label}>Repeat</label>
              <Select value={form.repeat || ""} onChange={(v) => set("repeat", v)} options={REPEATS} ariaLabel="Repeat" />
            </div>
            {task && (
              <div>
                <label className={label}>Status</label>
                <Select value={form.status || ""} onChange={(v) => set("status", v)} options={TASK_STATUSES} ariaLabel="Status" />
              </div>
            )}
            <div>
              <label className={label}>Assignee name</label>
              <input value={form.assigneeName || ""} onChange={(e) => set("assigneeName", e.target.value)} className={field} placeholder="Optional" />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-muted hover:bg-slate-50">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="flex items-center gap-2 rounded-xl bg-brand-gradient px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:brightness-105 disabled:opacity-60">
              {saving && <LoaderIcon className="h-4 w-4" />}
              {task ? "Save changes" : "Create task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
