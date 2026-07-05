"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import Logo from "@/components/Logo";

function TrustBadges() {
  const badges = ["Real 3D Rooftop Design", "Instant BOQ & Finance", "Built for Solar EPCs"];
  return (
    <div className="mt-8 flex flex-wrap items-start justify-start gap-3">
      {badges.map((b) => (
        <div
          key={b}
          className="flex items-center gap-2 rounded-full border border-white/60 bg-white/60 px-4 py-1.5 text-[12px] font-bold text-slate-700 shadow-sm backdrop-blur-md"
        >
          <svg className="h-3.5 w-3.5 text-brand-green" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
              clipRule="evenodd"
            />
          </svg>
          {b}
        </div>
      ))}
    </div>
  );
}

function TestimonialCard() {
  return (
    <div className="mt-12 max-w-[420px] rounded-2xl border border-white/60 bg-white/70 p-6 shadow-[0_8px_32px_rgba(0,0,0,0.06)] backdrop-blur-xl">
      <div className="mb-3 flex items-center gap-1">
        {[...Array(5)].map((_, i) => (
          <svg key={i} className="h-4 w-4 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
          </svg>
        ))}
      </div>
      <p className="mb-5 text-[14px] font-bold leading-relaxed text-slate-700">
        &ldquo;Staredge replaced five tools. We design the rooftop, generate the BOQ and send a
        finance-backed proposal in one afternoon.&rdquo;
      </p>
      <div className="flex items-center gap-3">
        <div className="bg-brand-gradient flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white shadow-inner">
          RK
        </div>
        <div>
          <div className="text-[14px] font-extrabold text-slate-900">Rajesh Kumar</div>
          <div className="text-[12px] font-bold text-slate-500">Founder, SolarTech EPC</div>
        </div>
      </div>
    </div>
  );
}

export default function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen w-full overflow-hidden bg-white font-sans">
      {/* Background video */}
      <video
        autoPlay
        muted
        loop
        playsInline
        className="pointer-events-none absolute inset-0 z-0 h-full w-full object-cover"
      >
        <source
          src="https://installer-pwa-dev.s3.ap-south-1.amazonaws.com/media/sunstore-login.mp4"
          type="video/mp4"
        />
      </video>

      {/* Readability overlays */}
      <div className="pointer-events-none absolute inset-0 z-0 bg-white/10 backdrop-blur-[1px]" />
      <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-r from-white/85 via-white/60 to-transparent" />

      {/* Top bar */}
      <div className="pointer-events-none absolute left-0 right-0 top-0 z-[9999] flex items-center justify-between px-6 py-8 lg:px-16">
        <Link href="/" className="pointer-events-auto block cursor-pointer">
          <Logo />
        </Link>
        <Link
          href="/"
          className="pointer-events-auto flex items-center gap-2 rounded-full border border-gray-200 bg-white/80 px-4 py-2 text-sm font-bold text-slate-700 shadow-sm backdrop-blur-md transition-colors hover:bg-white hover:text-brand-green"
        >
          ← Back to site
        </Link>
      </div>

      {/* Two-column layout */}
      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1400px] flex-col items-center justify-between px-6 py-20 lg:flex-row lg:px-16">
        {/* Left marketing */}
        <div className="hidden w-full max-w-[550px] flex-col justify-center pr-8 lg:flex">
          <h2 className="text-4xl font-extrabold leading-[1.15] tracking-tight text-slate-900 xl:text-[46px]">
            The Operating System
            <span className="mt-2 block">
              for <span className="text-gradient">Solar EPCs</span>
            </span>
          </h2>
          <p className="mt-6 max-w-[420px] text-[17px] font-bold leading-relaxed text-slate-600">
            Design real 3D rooftops, generate BOQs, run finance models and track every project — from
            one workspace.
          </p>
          <TrustBadges />
          <TestimonialCard />
        </div>

        {/* Right form */}
        <div className="w-full max-w-[500px]">
          <div className="relative w-full rounded-[24px] border border-gray-200/60 bg-white/95 px-7 py-9 shadow-[0_16px_50px_rgba(0,0,0,0.06)] backdrop-blur-3xl sm:px-10 sm:py-10">
            <div className="text-center">
              <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
              <p className="mt-1.5 text-sm text-gray-500">{subtitle}</p>
            </div>
            {children}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[12px] font-bold text-slate-500">
            <span>🔒 SSL Secured</span>
            <span className="h-1.5 w-1.5 rounded-full bg-gray-300" />
            <span>256-bit Encryption</span>
            <span className="h-1.5 w-1.5 rounded-full bg-gray-300" />
            <span>JWT Auth</span>
          </div>
        </div>
      </div>
    </div>
  );
}
