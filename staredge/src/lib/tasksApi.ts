// API client for the Task & Follow-Up module, talking to staredgebackend.
import { authHeaders, tryRefreshToken } from "./auth";

const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:5001/api";

export const TASK_TYPES = [
  "Customer Follow-up",
  "Quotation Follow-up",
  "Site Visit",
  "Survey",
  "Proposal Submission",
  "Payment Collection",
  "Installation",
  "Net Metering",
  "Service & Maintenance",
  "Vendor Payment",
  "Internal Meeting",
  "Other",
] as const;

export const RELATED_MODULES = ["None", "Lead", "Customer", "Quotation", "Project", "Vendor", "Finance"] as const;
export const ASSIGN_ROLES = ["Self", "Sales Executive", "Project Manager", "Installation Team", "Finance Team"] as const;
export const PRIORITIES = ["Low", "Medium", "High", "Urgent"] as const;
export const REMINDERS = ["None", "30 minutes before", "1 hour before", "1 day before", "Custom"] as const;
export const REPEATS = ["None", "Daily", "Weekly", "Monthly", "Custom"] as const;
export const TASK_STATUSES = ["Pending", "In Progress", "Completed", "Cancelled"] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskPriority = (typeof PRIORITIES)[number];

export interface TaskAttachment {
  name: string;
  url: string;
  type: string;
}

export interface Task {
  _id: string;
  title: string;
  description: string;
  taskType: (typeof TASK_TYPES)[number];
  relatedModule: (typeof RELATED_MODULES)[number];
  relatedId?: string;
  relatedLabel?: string;
  assignTo: (typeof ASSIGN_ROLES)[number];
  assigneeName?: string;
  priority: TaskPriority;
  dueDate?: string | null;
  dueTime?: string;
  reminder: (typeof REMINDERS)[number];
  reminderAt?: string | null;
  repeat: (typeof REPEATS)[number];
  status: TaskStatus;
  completedAt?: string | null;
  autoSuggested?: boolean;
  attachments?: TaskAttachment[];
  createdAt: string;
  updatedAt: string;
}

export interface TaskInput {
  title: string;
  description?: string;
  taskType?: string;
  relatedModule?: string;
  relatedId?: string;
  relatedLabel?: string;
  assignTo?: string;
  assigneeName?: string;
  priority?: string;
  dueDate?: string | null;
  dueTime?: string;
  reminder?: string;
  reminderAt?: string | null;
  repeat?: string;
  status?: string;
  autoSuggested?: boolean;
}

export interface TaskStats {
  dueToday: number;
  overdue: number;
  completedThisWeek: number;
  pending: number;
  highPriority: number;
  byAssignee: { _id: string; total: number; completed: number; pending: number }[];
}

async function request<T>(path: string, options: RequestInit = {}, _retried = false): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...authHeaders(), ...(options.headers || {}) },
    credentials: "include",
    cache: "no-store",
  });
  if (res.status === 401 && !_retried) {
    const refreshed = await tryRefreshToken();
    if (refreshed) return request<T>(path, options, true);
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.success === false) {
    throw new Error(json.message || `Request failed (${res.status})`);
  }
  return json as T;
}

export type TaskFilters = {
  status?: string;
  taskType?: string;
  assignTo?: string;
  range?: "today" | "week" | "upcoming" | "overdue";
  from?: string;
  to?: string;
};

export function listTasks(filters: TaskFilters = {}) {
  const qs = new URLSearchParams(
    Object.entries(filters).filter(([, v]) => v) as [string, string][]
  ).toString();
  return request<{ success: boolean; data: Task[] }>(`/tasks${qs ? `?${qs}` : ""}`).then((r) => r.data);
}

export function getTaskStats() {
  return request<{ success: boolean; data: TaskStats }>("/tasks/stats").then((r) => r.data);
}

export function createTask(payload: TaskInput) {
  return request<{ success: boolean; data: Task }>("/tasks", {
    method: "POST",
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function updateTask(id: string, payload: Partial<TaskInput>) {
  return request<{ success: boolean; data: Task }>(`/tasks/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  }).then((r) => r.data);
}

export function deleteTask(id: string) {
  return request<{ success: boolean }>(`/tasks/${id}`, { method: "DELETE" });
}

export function priorityColor(priority: TaskPriority): string {
  switch (priority) {
    case "Urgent":
      return "bg-rose-50 text-rose-600 border-rose-200";
    case "High":
      return "bg-orange-50 text-orange-600 border-orange-200";
    case "Medium":
      return "bg-blue-50 text-blue-600 border-blue-200";
    default:
      return "bg-slate-100 text-slate-500 border-slate-200";
  }
}

export function taskStatusColor(status: TaskStatus): string {
  switch (status) {
    case "Completed":
      return "bg-brand-green/10 text-brand-green border-brand-green/25";
    case "In Progress":
      return "bg-blue-50 text-blue-600 border-blue-200";
    case "Cancelled":
      return "bg-slate-100 text-slate-400 border-slate-200";
    default:
      return "bg-amber-50 text-amber-600 border-amber-200";
  }
}

// Suggested follow-up task templates, keyed to a workflow event (PRD §1.B).
// The UI offers these as one-click "accept" actions.
export const AUTO_SUGGESTIONS: {
  event: string;
  taskType: (typeof TASK_TYPES)[number];
  title: string;
  offsetDays: number;
  priority: TaskPriority;
}[] = [
  { event: "New Lead Added", taskType: "Customer Follow-up", title: "Follow up with new lead", offsetDays: 1, priority: "High" },
  { event: "Proposal Sent", taskType: "Quotation Follow-up", title: "Call customer about proposal", offsetDays: 3, priority: "High" },
  { event: "Advance Payment Received", taskType: "Installation", title: "Schedule installation", offsetDays: 2, priority: "Medium" },
  { event: "Installation Completed", taskType: "Net Metering", title: "Apply for net metering", offsetDays: 1, priority: "Medium" },
  { event: "Final Invoice Generated", taskType: "Payment Collection", title: "Payment collection reminder", offsetDays: 2, priority: "Urgent" },
  { event: "Warranty Period Ending", taskType: "Service & Maintenance", title: "Annual maintenance reminder", offsetDays: 0, priority: "Low" },
];
