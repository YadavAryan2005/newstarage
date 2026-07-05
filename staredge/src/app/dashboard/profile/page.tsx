"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import type { ProfilePayload } from "@/lib/auth";
import {
  BuildingIcon,
  UserIcon,
  PhoneIcon,
  MailIcon,
  MapPinIcon,
  CheckCircleIcon,
  LoaderIcon,
  SaveIcon,
} from "@/components/dashboard/icons";

const FIELD =
  "w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm outline-none transition focus:border-brand-green focus:ring-2 focus:ring-brand-green/15 disabled:bg-slate-50 disabled:text-slate-400";
const LABEL = "mb-1.5 block text-xs font-bold text-muted";

const EPC_TYPES = [
  "",
  "Residential Installer",
  "Commercial EPC",
  "Industrial EPC",
  "Utility-scale EPC",
  "Freelancer / Installer",
];
const SERVICES = ["", "Solar EPC", "Design & Engineering", "Installation", "O&M (Maintenance)"];

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const [form, setForm] = useState<ProfilePayload>({});
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  useEffect(() => {
    if (!user) return;
    void (async () => {
      setForm({
        companyName: user.companyName ?? "",
        name: user.name ?? "",
        phone: user.phone ?? "",
        city: user.city ?? "",
        state: user.state ?? "",
        epcType: user.epcType ?? "",
        servicesOffered: user.servicesOffered ?? "",
      });
    })();
  }, [user]);

  if (!user) return null;

  const set = (k: keyof ProfilePayload, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setStatus(null);
      await updateProfile(form);
      setStatus({ type: "ok", msg: "Profile updated successfully." });
    } catch (err) {
      setStatus({ type: "err", msg: err instanceof Error ? err.message : "Could not update profile" });
    } finally {
      setSaving(false);
    }
  };

  const displayName = user.companyName || user.name || "Staredge Solar";
  const initial = (displayName.trim()[0] || "S").toUpperCase();
  const verified = user.verificationStatus === "approved";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-ink">
          <UserIcon className="h-7 w-7 text-brand-green" />
          Company Profile
        </h1>
        <p className="mt-1 text-sm text-muted">Manage your EPC company details and contact information.</p>
      </div>

      {/* Identity banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-ink via-ink-2 to-ink p-6 text-white shadow-lg">
        <div className="absolute right-0 top-0 h-56 w-56 -translate-y-1/2 translate-x-1/3 rounded-full bg-brand-green/20 blur-3xl" />
        <div className="relative z-10 flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-gradient text-2xl font-black">
            {initial}
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-xl font-extrabold">{displayName}</h2>
            <p className="flex items-center gap-2 text-sm text-slate-300">
              <MailIcon className="h-4 w-4" /> {user.email}
            </p>
          </div>
          <span
            className={`ml-auto hidden items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold sm:inline-flex ${
              verified ? "bg-brand-green/20 text-[#7dffc4]" : "bg-amber-400/20 text-amber-200"
            }`}
          >
            <CheckCircleIcon className="h-4 w-4" />
            {verified ? "Verified" : (user.verificationStatus ?? "pending")}
          </span>
        </div>
      </div>

      {status && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            status.type === "ok"
              ? "border-brand-green/25 bg-brand-green/10 text-brand-green"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {status.msg}
        </div>
      )}

      <form onSubmit={submit} className="space-y-6">
        {/* Company */}
        <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
          <h3 className="mb-4 flex items-center gap-2 font-bold text-ink">
            <BuildingIcon className="h-5 w-5 text-brand-green" /> Company details
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className={LABEL}>Company Name</label>
              <input className={FIELD} value={form.companyName ?? ""} onChange={(e) => set("companyName", e.target.value)} />
            </div>
            <div>
              <label className={LABEL}>EPC Type</label>
              <select className={FIELD} value={form.epcType ?? ""} onChange={(e) => set("epcType", e.target.value)}>
                {EPC_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t || "Select type…"}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL}>Primary Service</label>
              <select className={FIELD} value={form.servicesOffered ?? ""} onChange={(e) => set("servicesOffered", e.target.value)}>
                {SERVICES.map((s) => (
                  <option key={s} value={s}>
                    {s || "Select service…"}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Contact */}
        <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
          <h3 className="mb-4 flex items-center gap-2 font-bold text-ink">
            <PhoneIcon className="h-5 w-5 text-brand-green" /> Contact & location
          </h3>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className={LABEL}>Contact Person</label>
              <input className={FIELD} value={form.name ?? ""} onChange={(e) => set("name", e.target.value)} />
            </div>
            <div>
              <label className={LABEL}>Phone</label>
              <input className={FIELD} value={form.phone ?? ""} onChange={(e) => set("phone", e.target.value)} />
            </div>
            <div>
              <label className={LABEL}>Email</label>
              <input className={FIELD} value={user.email} disabled title="Email cannot be changed" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={LABEL}>City</label>
                <input className={FIELD} value={form.city ?? ""} onChange={(e) => set("city", e.target.value)} />
              </div>
              <div>
                <label className={LABEL}>State</label>
                <input className={FIELD} value={form.state ?? ""} onChange={(e) => set("state", e.target.value)} />
              </div>
            </div>
          </div>
          <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-400">
            <MapPinIcon className="h-3.5 w-3.5" />
            {[form.city, form.state].filter(Boolean).join(", ") || "No location set"}
          </p>
        </section>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary text-sm disabled:opacity-60">
            {saving ? <LoaderIcon className="h-4 w-4" /> : <SaveIcon className="h-4 w-4" />}
            Save Profile
          </button>
        </div>
      </form>
    </div>
  );
}
