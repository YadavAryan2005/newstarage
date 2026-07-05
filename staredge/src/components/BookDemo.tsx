"use client";

import { useState } from "react";
import Eyebrow from "./Eyebrow";
import { ArrowRight } from "./icons";
import { openCalendly } from "@/lib/calendly";

const PERKS = [
  "Personalised walkthrough of your funnel",
  "We migrate one of your templates for free",
  "Pricing built around your team size",
];

const TEAM_SIZES = ["1-5", "6-20", "21-100", "100+"];

type FormState = {
  name: string;
  email: string;
  company: string;
  phone: string;
  notes: string;
};

const EMPTY_FORM: FormState = { name: "", email: "", company: "", phone: "", notes: "" };

function Field({
  label,
  required,
  placeholder,
  type = "text",
  value,
  onChange,
}: {
  label: string;
  required?: boolean;
  placeholder: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="eyebrow text-muted">
        {label} {required && <span className="text-brand-cyan">*</span>}
      </span>
      <input
        type={type}
        required={required}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-ink outline-none transition focus:border-brand-cyan focus:ring-2 focus:ring-brand-cyan/20"
      />
    </label>
  );
}

export default function BookDemo() {
  const [team, setTeam] = useState("21-100");
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);

  const update = (key: keyof FormState) => (value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.company.trim() || !form.phone.trim()) {
      setError("Please fill in your name, email, company and phone.");
      return;
    }
    setError(null);
    openCalendly(
      {
        name: form.name.trim(),
        email: form.email.trim(),
        // Custom answers map to the event's questions if configured (a1, a2…).
        // Calendly silently ignores keys the event doesn't have, so this is safe.
        customAnswers: {
          a1: form.company.trim(),
          a2: form.phone.trim(),
          a3: team,
          a4: form.notes.trim(),
        },
      },
      { utm_medium: "book-demo-section" },
    );
  }

  return (
    <section id="book-demo" className="bg-ink bg-dotted-dark py-24 text-white">
      <div className="section-shell grid items-center gap-14 lg:grid-cols-2">
        {/* left copy */}
        <div>
          <Eyebrow>Book a Demo</Eyebrow>
          <h2
            className="mt-4 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl"
            style={{ fontFamily: "var(--font-display)" }}
          >
            See Staredge on{" "}
            <span className="font-script text-gradient text-[1.2em] italic">your</span> roofs.
          </h2>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-white/65">
            45 minutes. Bring 2 real projects and we&apos;ll design them live — proposals, BOQs,
            CRM, the works.
          </p>

          <ul className="mt-8 space-y-3">
            {PERKS.map((p) => (
              <li key={p} className="flex items-center gap-3 text-white/85">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-cyan" />
                {p}
              </li>
            ))}
          </ul>

          <div className="mt-8 flex items-center gap-3 text-sm text-white/60">
            <span className="h-px w-8 bg-white/30" />
            Or email us at{" "}
            <a href="mailto:hello@staredge.one" className="font-semibold text-gradient">
              hello@staredge.one
            </a>
          </div>
        </div>

        {/* form card */}
        <form onSubmit={handleSubmit} className="rounded-3xl bg-white p-8 text-ink shadow-2xl">
          <h3 className="text-xl font-bold" style={{ fontFamily: "var(--font-display)" }}>
            Request your demo
          </h3>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field
              label="Name"
              required
              placeholder="Karan Bhatia"
              value={form.name}
              onChange={update("name")}
            />
            <Field
              label="Work Email"
              required
              type="email"
              placeholder="karan@sunwave.in"
              value={form.email}
              onChange={update("email")}
            />
            <Field
              label="Company"
              required
              placeholder="Sunwave Solar"
              value={form.company}
              onChange={update("company")}
            />
            <Field
              label="Phone"
              required
              type="tel"
              placeholder="+91 98xxx xxxxx"
              value={form.phone}
              onChange={update("phone")}
            />
          </div>

          <div className="mt-4">
            <span className="eyebrow text-muted">Team Size</span>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {TEAM_SIZES.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setTeam(size)}
                  className={`rounded-xl border px-2 py-2.5 text-sm font-medium transition ${
                    team === size
                      ? "border-brand-cyan bg-brand-cyan/10 text-brand-blue"
                      : "border-slate-200 text-ink/70 hover:border-slate-300"
                  }`}
                >
                  {size}
                </button>
              ))}
            </div>
          </div>

          <label className="mt-4 block">
            <span className="eyebrow text-muted">Anything Specific?</span>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => update("notes")(e.target.value)}
              placeholder="e.g. We do 60+ residential proposals a month and need WhatsApp share."
              className="mt-2 w-full resize-none rounded-xl border border-slate-200 bg-white px-4 py-3 text-ink outline-none transition focus:border-brand-cyan focus:ring-2 focus:ring-brand-cyan/20"
            />
          </label>

          {error && <p className="mt-4 text-sm font-medium text-red-500">{error}</p>}

          <button type="submit" className="btn-primary mt-5 w-full justify-center py-3.5 text-base">
            Pick a time <ArrowRight />
          </button>
          <p className="mt-3 text-center text-sm text-muted">
            Opens our live calendar — choose a slot that works for you.
          </p>
        </form>
      </div>
    </section>
  );
}
