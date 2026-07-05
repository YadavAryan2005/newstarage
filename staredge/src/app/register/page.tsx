"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthShell from "@/components/auth/AuthShell";
import OtpInput from "@/components/auth/OtpInput";
import { useAuth } from "@/context/AuthContext";
import { authApi, type RegisterPayload } from "@/lib/auth";

const inputClass =
  "w-full rounded-xl border border-gray-200 bg-gray-50/50 px-4 py-3.5 text-[15px] text-gray-900 placeholder:text-gray-400 focus:border-brand-green focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-green/15 transition-all";

const EPC_TYPES = [
  "Residential Installer",
  "Commercial EPC",
  "Industrial EPC",
  "Utility-scale EPC",
  "Freelancer / Installer",
];
const SERVICES = ["Solar EPC", "Design & Engineering", "Installation", "O&M (Maintenance)"];

export default function RegisterPage() {
  const router = useRouter();
  const { register } = useAuth();

  const [form, setForm] = useState({
    companyName: "",
    name: "",
    phone: "",
    email: "",
    password: "",
    confirmPassword: "",
    city: "",
    state: "",
    epcType: "",
    servicesOffered: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // OTP verification step.
  const [step, setStep] = useState<"form" | "otp">("form");
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState<string | null>(null);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);

  // Resend cooldown countdown.
  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const set = (key: keyof typeof form, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  const requestOtp = async () => {
    const res = await authApi.sendOtp(form.email);
    setDevOtp(res.devOtp ?? null);
    setResendIn(30);
  };

  // Step 1 — validate the form, then send the verification code.
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.companyName.trim()) errs.companyName = "Company name is required";
    if (!/^[0-9]{10}$/.test(form.phone)) errs.phone = "Enter a valid 10-digit mobile number";
    if (!form.email.trim()) errs.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) errs.email = "Enter a valid email";
    if (!form.password) errs.password = "Password is required";
    else if (form.password.length < 6) errs.password = "Password must be at least 6 characters";
    if (form.password !== form.confirmPassword) errs.confirmPassword = "Passwords do not match";
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setIsSubmitting(true);
    try {
      await requestOtp();
      setOtp("");
      setOtpError(null);
      setStep("otp");
    } catch (err) {
      setErrors({
        form: err instanceof Error ? err.message : "Could not send the verification code.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Step 2 — verify the code, then create the account.
  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length !== 4) {
      setOtpError("Enter the 4-digit code.");
      return;
    }
    setIsSubmitting(true);
    setOtpError(null);
    try {
      await authApi.verifyOtp(form.email, otp);
      await register(form as RegisterPayload);
      router.replace("/dashboard");
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : "Verification failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (resendIn > 0) return;
    setOtpError(null);
    try {
      await requestOtp();
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : "Could not resend the code.");
    }
  };

  // ── Step 2: OTP verification screen ─────────────────────────────────────────
  if (step === "otp") {
    return (
      <AuthShell title="Verify your email" subtitle="Enter the code we sent to confirm it's you">
        <form onSubmit={handleVerify} className="mt-6 space-y-5">
          <p className="text-center text-sm text-gray-500">
            We sent a 4-digit code to{" "}
            <span className="font-semibold text-gray-900">{form.email}</span>
          </p>

          {devOtp && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs font-semibold text-amber-700">
              Dev mode (email not configured) — your code is{" "}
              <span className="font-mono text-sm">{devOtp}</span>
            </p>
          )}

          <OtpInput value={otp} onChange={setOtp} length={4} hasError={Boolean(otpError)} />

          {otpError && (
            <p className="text-center text-sm font-medium text-red-500">{otpError}</p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="bg-brand-gradient w-full rounded-full py-3.5 text-[15px] font-bold text-white transition-all hover:-translate-y-0.5 hover:shadow-[0_4px_20px_rgba(34,184,90,0.3)] active:translate-y-0 disabled:pointer-events-none disabled:opacity-60"
          >
            {isSubmitting ? "Verifying…" : "Verify & Create Account"}
          </button>

          <div className="flex items-center justify-between text-sm">
            <button
              type="button"
              onClick={() => {
                setStep("form");
                setOtpError(null);
              }}
              className="font-semibold text-gray-500 hover:text-gray-800"
            >
              ← Edit details
            </button>
            <button
              type="button"
              onClick={handleResend}
              disabled={resendIn > 0}
              className="font-semibold text-brand-green hover:underline disabled:text-gray-400 disabled:no-underline"
            >
              {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend code"}
            </button>
          </div>
        </form>
      </AuthShell>
    );
  }

  // ── Step 1: Registration form ───────────────────────────────────────────────
  return (
    <AuthShell title="Create your account" subtitle="Set up your Staredge EPC workspace">
      <form onSubmit={handleFormSubmit} className="mt-6 space-y-4">
        <div>
          <label htmlFor="reg-company" className="mb-1.5 block text-sm font-semibold text-gray-800">
            Company Name
          </label>
          <input
            id="reg-company"
            type="text"
            placeholder="e.g. SolarTech EPC"
            value={form.companyName}
            onChange={(e) => set("companyName", e.target.value)}
            className={`${inputClass} ${errors.companyName ? "border-red-500" : ""}`}
          />
          {errors.companyName && <p className="mt-1 text-xs text-red-500">{errors.companyName}</p>}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="reg-name" className="mb-1.5 block text-sm font-semibold text-gray-800">
              Your Name
            </label>
            <input
              id="reg-name"
              type="text"
              placeholder="e.g. John Doe"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="reg-phone" className="mb-1.5 block text-sm font-semibold text-gray-800">
              Mobile Number
            </label>
            <input
              id="reg-phone"
              type="tel"
              placeholder="9328053120"
              maxLength={10}
              value={form.phone}
              onChange={(e) => set("phone", e.target.value.replace(/[^0-9]/g, "").slice(0, 10))}
              className={`${inputClass} ${errors.phone ? "border-red-500" : ""}`}
            />
            {errors.phone && <p className="mt-1 text-xs text-red-500">{errors.phone}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="reg-email" className="mb-1.5 block text-sm font-semibold text-gray-800">
            Email Address
          </label>
          <input
            id="reg-email"
            type="email"
            placeholder="you@epccompany.com"
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
            className={`${inputClass} ${errors.email ? "border-red-500" : ""}`}
          />
          {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email}</p>}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="reg-pass" className="mb-1.5 block text-sm font-semibold text-gray-800">
              Password
            </label>
            <input
              id="reg-pass"
              type="password"
              placeholder="••••••••"
              value={form.password}
              onChange={(e) => set("password", e.target.value)}
              className={`${inputClass} ${errors.password ? "border-red-500" : ""}`}
            />
            {errors.password && <p className="mt-1 text-xs text-red-500">{errors.password}</p>}
          </div>
          <div>
            <label htmlFor="reg-confirm" className="mb-1.5 block text-sm font-semibold text-gray-800">
              Confirm Password
            </label>
            <input
              id="reg-confirm"
              type="password"
              placeholder="••••••••"
              value={form.confirmPassword}
              onChange={(e) => set("confirmPassword", e.target.value)}
              className={`${inputClass} ${errors.confirmPassword ? "border-red-500" : ""}`}
            />
            {errors.confirmPassword && (
              <p className="mt-1 text-xs text-red-500">{errors.confirmPassword}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="reg-city" className="mb-1.5 block text-sm font-semibold text-gray-800">
              City
            </label>
            <input
              id="reg-city"
              type="text"
              placeholder="e.g. Ahmedabad"
              value={form.city}
              onChange={(e) => set("city", e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="reg-state" className="mb-1.5 block text-sm font-semibold text-gray-800">
              State
            </label>
            <input
              id="reg-state"
              type="text"
              placeholder="e.g. Gujarat"
              value={form.state}
              onChange={(e) => set("state", e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-gray-800">Type of EPC</label>
            <select
              className={inputClass}
              value={form.epcType}
              onChange={(e) => set("epcType", e.target.value)}
            >
              <option value="">Select type…</option>
              {EPC_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-gray-800">
              Services Offered
            </label>
            <select
              className={inputClass}
              value={form.servicesOffered}
              onChange={(e) => set("servicesOffered", e.target.value)}
            >
              <option value="">Select service…</option>
              {SERVICES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {errors.form && (
          <p className="text-center text-sm font-medium text-red-500">{errors.form}</p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="bg-brand-gradient mt-2 w-full rounded-full py-3.5 text-[15px] font-bold text-white transition-all hover:-translate-y-0.5 hover:shadow-[0_4px_20px_rgba(34,184,90,0.3)] active:translate-y-0 disabled:pointer-events-none disabled:opacity-60"
        >
          {isSubmitting ? "Sending code…" : "Send Verification Code"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-gray-500">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-brand-green hover:underline">
          Login
        </Link>
      </p>
    </AuthShell>
  );
}
