const mongoose = require("mongoose");

// The set of task types a Solar EPC deals with day-to-day (PRD §1.A).
const TASK_TYPES = [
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
];

const RELATED_MODULES = ["Lead", "Customer", "Quotation", "Project", "Vendor", "Finance", "None"];
const ASSIGN_ROLES = [
  "Self",
  "Sales Executive",
  "Project Manager",
  "Installation Team",
  "Finance Team",
];
const PRIORITIES = ["Low", "Medium", "High", "Urgent"];
const REMINDERS = ["None", "30 minutes before", "1 hour before", "1 day before", "Custom"];
const REPEATS = ["None", "Daily", "Weekly", "Monthly", "Custom"];
const STATUSES = ["Pending", "In Progress", "Completed", "Cancelled"];

const attachmentSchema = new mongoose.Schema(
  {
    name: { type: String, default: "" },
    url: { type: String, default: "" },
    type: { type: String, default: "" }, // image | pdf | document
  },
  { _id: false }
);

const taskSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true, index: true, default: "demo-epc" },

    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },

    taskType: { type: String, enum: TASK_TYPES, default: "Other" },
    relatedModule: { type: String, enum: RELATED_MODULES, default: "None" },
    // Optional link to a specific project/lead/vendor record.
    relatedId: { type: String, default: "" },
    relatedLabel: { type: String, default: "" },

    assignTo: { type: String, enum: ASSIGN_ROLES, default: "Self" },
    assigneeName: { type: String, default: "" },

    priority: { type: String, enum: PRIORITIES, default: "Medium" },

    dueDate: { type: Date, default: null },
    dueTime: { type: String, default: "" }, // "HH:mm"
    reminder: { type: String, enum: REMINDERS, default: "None" },
    reminderAt: { type: Date, default: null },

    repeat: { type: String, enum: REPEATS, default: "None" },

    status: { type: String, enum: STATUSES, default: "Pending" },
    completedAt: { type: Date, default: null },

    // Marks tasks the system auto-suggested from a workflow event (PRD §1.B) so
    // the UI can badge them and analytics can measure follow-up discipline.
    autoSuggested: { type: Boolean, default: false },

    attachments: { type: [attachmentSchema], default: [] },
  },
  { timestamps: true }
);

taskSchema.index({ ownerId: 1, dueDate: 1 });
taskSchema.index({ ownerId: 1, status: 1 });

taskSchema.statics.TASK_TYPES = TASK_TYPES;
taskSchema.statics.RELATED_MODULES = RELATED_MODULES;
taskSchema.statics.ASSIGN_ROLES = ASSIGN_ROLES;
taskSchema.statics.PRIORITIES = PRIORITIES;
taskSchema.statics.REMINDERS = REMINDERS;
taskSchema.statics.REPEATS = REPEATS;
taskSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model("Task", taskSchema);
