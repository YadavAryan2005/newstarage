"use client";

import { LifeBuoy, MessageSquare, Ticket, Bug, Lightbulb, Mail } from "lucide-react";

const CHANNELS = [
  { icon: MessageSquare, title: "Live Chat", desc: "Real-time chat with logged-in companies." },
  { icon: Ticket, title: "Support Tickets", desc: "Assign, escalate, and close tenant tickets." },
  { icon: Mail, title: "Contact Forms", desc: "Website enquiries routed to the support queue." },
  { icon: Lightbulb, title: "Feature Requests", desc: "Collect and prioritise product feedback." },
  { icon: Bug, title: "Bug Reports", desc: "Track and triage reported issues." },
];

export default function AdminSupportPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-white">Customer Support Center</h1>
        <p className="text-sm text-slate-400">Unified inbox for chat, tickets, and product feedback</p>
      </div>

      <div className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3 text-sm text-amber-300">
        Support tooling needs a ticketing/chat data model, which isn&apos;t part of the platform yet. The channels
        below are scaffolded for when those models land — no mock data is shown.
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {CHANNELS.map((c) => (
          <div key={c.title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <div className="mb-3 inline-flex rounded-xl bg-white/5 p-2.5 text-brand-green">
              <c.icon className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-white">{c.title}</h3>
            <p className="mt-1 text-sm text-slate-400">{c.desc}</p>
            <span className="mt-3 inline-block rounded-full border border-white/10 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-500">
              Planned
            </span>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-slate-400">
        <LifeBuoy className="h-6 w-6 text-brand-green" />
        <p className="text-sm">
          In the meantime, reach companies directly via the contact details on their profile in{" "}
          <span className="font-semibold text-white">Companies</span>.
        </p>
      </div>
    </div>
  );
}
