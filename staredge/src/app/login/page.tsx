"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import AuthShell from "@/components/auth/AuthShell";
import { useAuth } from "@/context/AuthContext";

const inputClass =
  "w-full rounded-xl border border-gray-200 bg-gray-50/50 px-4 py-3.5 text-[15px] text-gray-900 placeholder:text-gray-400 focus:border-brand-green focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-green/15 transition-all";

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!email.trim()) errs.email = "Email is required";
    else if (!/\S+@\S+\.\S+/.test(email)) errs.email = "Enter a valid email";
    if (!password) errs.password = "Password is required";
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setIsSubmitting(true);
    try {
      const user = await login({ email, password });
      // Platform admins land in the Super Admin console; tenants in their workspace.
      router.replace(user.role === "admin" ? "/admin" : "/dashboard");
    } catch (err) {
      setErrors({ form: err instanceof Error ? err.message : "Login failed. Please try again." });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell title="Welcome back 👋" subtitle="Sign in to your Staredge workspace">
      <form onSubmit={handleSubmit} className="mt-7 space-y-4">
        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-sm font-semibold text-gray-800">
            Email
          </label>
          <input
            id="login-email"
            type="email"
            placeholder="you@epccompany.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={`${inputClass} ${errors.email ? "border-red-500" : ""}`}
            autoComplete="email"
          />
          {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email}</p>}
        </div>

        <div>
          <label htmlFor="login-pass" className="mb-1.5 block text-sm font-semibold text-gray-800">
            Password
          </label>
          <div className="relative">
            <input
              id="login-pass"
              type={showPassword ? "text" : "password"}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${inputClass} pr-11 ${errors.password ? "border-red-500" : ""}`}
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <Eye size={20} /> : <EyeOff size={20} />}
            </button>
          </div>
          {errors.password && <p className="mt-1 text-xs text-red-500">{errors.password}</p>}
        </div>

        {errors.form && (
          <p className="text-center text-sm font-medium text-red-500">{errors.form}</p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="bg-brand-gradient w-full rounded-full py-3.5 text-[15px] font-bold text-white transition-all hover:-translate-y-0.5 hover:shadow-[0_4px_20px_rgba(34,184,90,0.3)] active:translate-y-0 disabled:pointer-events-none disabled:opacity-60"
        >
          {isSubmitting ? "Signing in..." : "Login"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-gray-500">
        Don&apos;t have an account?{" "}
        <Link href="/register" className="font-semibold text-brand-green hover:underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}
