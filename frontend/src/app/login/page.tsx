"use client";

import { useState, FormEvent, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/auth-store";

export default function LoginPage() {
  const router = useRouter();
  const { login, isLoading, error, isAuthenticated, loadFromStorage } =
    useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  useEffect(() => {
    loadFromStorage();
  }, [loadFromStorage]);

  useEffect(() => {
    if (isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [isAuthenticated, router]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await login(email, password);
      router.push("/dashboard");
    } catch {
      // handled by store
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* ═══════════════════════════════════════════════════════════
          LEFT PANEL — Dark Forest / Sophisticated Green Theme
          ═══════════════════════════════════════════════════════════ */}
      <div className="hidden lg:flex lg:w-[55%] relative overflow-hidden">
        {/* Base: deep dark green-grey */}
        <div className="absolute inset-0 bg-[#0f1a12]" />

        {/* Multi-layer gradient depth */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_20%_30%,rgba(51,107,0,0.25)_0%,transparent_70%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_80%_80%,rgba(118,188,67,0.08)_0%,transparent_60%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(160deg,rgba(0,0,0,0.3)_0%,transparent_50%)]" />

        {/* Grain texture */}
        <div
          className="absolute inset-0 opacity-[0.025] mix-blend-overlay pointer-events-none"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 512 512' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E")`,
          }}
        />

        {/* Geometric accent lines */}
        <div className="absolute inset-0 opacity-[0.04]">
          <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
            <defs>
              <pattern id="diag" width="60" height="60" patternUnits="userSpaceOnUse">
                <path d="M 0 60 L 60 0" fill="none" stroke="white" strokeWidth="0.4" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#diag)" />
          </svg>
        </div>

        {/* Floating orbs — very subtle */}
        <div className="absolute top-[12%] right-[15%] w-[350px] h-[350px] rounded-full bg-[#336b00]/20 blur-[120px]" />
        <div className="absolute bottom-[10%] left-[10%] w-[280px] h-[280px] rounded-full bg-[#76bc43]/10 blur-[100px]" />
        <div className="absolute top-[55%] right-[40%] w-[120px] h-[120px] rounded-full bg-white/[0.02] blur-[40px]" />

        {/* Content */}
        <div className="relative z-10 flex flex-col justify-between p-10 xl:p-14 w-full">
          {/* ── Top: Logo ── */}
          <div className="flex items-center gap-3">
            <img src="/logo.png.png" alt="COM7" className="w-14 h-14 object-contain drop-shadow-lg" />
            <div className="flex flex-col">
              <h1 className="text-white/90 font-bold text-[20px] tracking-tight leading-none">
                COM7 HR
              </h1>
              <span className="text-white/30 text-[9px] font-semibold tracking-[0.25em] uppercase mt-0.5">
                Enterprise Platform
              </span>
            </div>
          </div>

          {/* ── Center: Hero ── */}
          <div className="max-w-lg">
            {/* Accent bar */}
            <div className="flex items-center gap-3 mb-8">
              <div className="h-[1px] w-10 bg-gradient-to-r from-[#76bc43] to-transparent" />
              <span className="text-[#76bc43]/60 text-[10px] font-bold tracking-[0.3em] uppercase">
                People Operations
              </span>
            </div>

            <h2 className="text-[52px] xl:text-[58px] leading-[1.02] font-bold tracking-[-0.03em] mb-6">
              <span className="text-white/95">Streamline.</span>
              <br />
              <span className="bg-gradient-to-r from-[#76bc43] via-[#91d95d] to-[#acf775] bg-clip-text text-transparent">
                Simplify.
              </span>
              <br />
              <span className="text-white/40">Succeed.</span>
            </h2>

            <p className="text-white/35 text-[15px] leading-[1.8] max-w-md font-light">
              ระบบบริหารทรัพยากรบุคคลที่ออกแบบมาเพื่อองค์กรระดับ Enterprise
              — จัดการข้อมูลพนักงาน การลา เวลาทำงาน และเอกสารทั้งหมดในที่เดียว
            </p>

            {/* Feature capsules */}
            <div className="flex flex-wrap gap-2 mt-10">
              {[
                { icon: "verified_user", label: "Role-Based Access" },
                { icon: "query_stats", label: "Real-time Analytics" },
                { icon: "encrypted", label: "Bank-grade Security" },
                { icon: "cloud_done", label: "Cloud-native" },
              ].map((f) => (
                <div
                  key={f.label}
                  className="flex items-center gap-1.5 px-3 py-[6px] rounded-full border border-white/[0.06] bg-white/[0.03] backdrop-blur-sm hover:bg-white/[0.06] transition-colors"
                >
                  <span className="material-symbols-outlined text-[#76bc43]/70 text-[13px]">
                    {f.icon}
                  </span>
                  <span className="text-white/45 text-[11px] font-medium">{f.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* ── Bottom: Metrics ── */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { value: "5,000+", label: "Active Employees", accent: true },
              { value: "700+", label: "Branches Nationwide", accent: false },
              { value: "99.9%", label: "Platform Uptime", accent: false },
            ].map((stat) => (
              <div
                key={stat.label}
                className={`relative py-4 px-4 rounded-xl border backdrop-blur-sm overflow-hidden ${
                  stat.accent
                    ? "bg-[#336b00]/10 border-[#76bc43]/20"
                    : "bg-white/[0.02] border-white/[0.05]"
                }`}
              >
                {stat.accent && (
                  <div className="absolute top-0 left-0 w-full h-[2px] bg-gradient-to-r from-[#76bc43] via-[#91d95d] to-transparent" />
                )}
                <div className={`text-[22px] font-bold leading-none mb-1 ${
                  stat.accent ? "text-[#91d95d]" : "text-white/80"
                }`}>
                  {stat.value}
                </div>
                <div className="text-white/30 text-[10px] font-medium">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════
          RIGHT PANEL — Minimal Clean Form
          ═══════════════════════════════════════════════════════════ */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-10 lg:px-14 bg-white relative">
        {/* Subtle warm accent */}
        <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-[#336b00]/[0.015] rounded-full blur-[120px] pointer-events-none -translate-x-1/2 -translate-y-1/2" />

        <div className="w-full max-w-[360px] relative z-10">
          {/* Mobile: logo */}
          <div className="flex flex-col items-center mb-10 lg:hidden">
            <div className="w-12 h-12 rounded-xl overflow-hidden border border-gray-200 shadow-sm mb-2">
              <img src="/logo.png.png" alt="COM7" className="w-full h-full object-contain" />
            </div>
            <span className="text-[#336b00] font-bold text-lg">COM7 HR</span>
          </div>

          {/* Header */}
          <div className="mb-8">
            <h2 className="text-[#1a1c1d] text-[26px] font-bold tracking-tight leading-tight">
              Welcome back
            </h2>
            <p className="text-[#6b7280] text-[14px] mt-1.5">
              Sign in to your HR workspace
            </p>
          </div>

          {/* Error */}
          {error && (
            <div className="mb-5 bg-red-50 border border-red-100 text-red-600 text-[13px] rounded-xl px-4 py-3 flex items-center gap-2 animate-[fadeInUp_0.3s_ease-out]">
              <span className="material-symbols-outlined text-[16px]">warning</span>
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          <form className="flex flex-col gap-[18px]" onSubmit={handleSubmit}>
            {/* Email */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[#374151] text-[13px] font-semibold" htmlFor="email">
                Work Email
              </label>
              <input
                className="w-full h-[46px] px-4 bg-[#f9fafb] border border-[#e5e7eb] rounded-xl text-[14px] text-[#1a1c1d] placeholder:text-[#9ca3af] focus:bg-white focus:border-[#336b00] focus:ring-[3px] focus:ring-[#336b00]/10 focus:outline-none transition-all"
                id="email"
                type="email"
                placeholder="name@com7.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                disabled={isLoading}
              />
            </div>

            {/* Password */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[#374151] text-[13px] font-semibold" htmlFor="password">
                Password
              </label>
              <div className="relative">
                <input
                  className="w-full h-[46px] px-4 pr-11 bg-[#f9fafb] border border-[#e5e7eb] rounded-xl text-[14px] text-[#1a1c1d] placeholder:text-[#9ca3af] focus:bg-white focus:border-[#336b00] focus:ring-[3px] focus:ring-[#336b00]/10 focus:outline-none transition-all"
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  minLength={8}
                  disabled={isLoading}
                />
                <button
                  type="button"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#9ca3af] hover:text-[#374151] transition-colors"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {showPassword ? "visibility_off" : "visibility"}
                  </span>
                </button>
              </div>
            </div>

            {/* Remember + Forgot */}
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer group">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-[15px] h-[15px] rounded border-[#d1d5db] text-[#336b00] focus:ring-[#336b00]/20 transition-colors"
                  disabled={isLoading}
                />
                <span className="text-[13px] text-[#6b7280] group-hover:text-[#374151] transition-colors select-none">
                  Remember me
                </span>
              </label>
              <a className="text-[13px] text-[#336b00] hover:text-[#255100] font-medium transition-colors" href="#">
                Forgot password?
              </a>
            </div>

            {/* Submit */}
            <button
              className="w-full h-[46px] mt-1 bg-[#336b00] text-white text-[14px] font-semibold rounded-xl shadow-[0_2px_8px_rgba(51,107,0,0.25)] hover:bg-[#255100] hover:shadow-[0_4px_16px_rgba(51,107,0,0.3)] active:scale-[0.98] transition-all flex justify-center items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
              type="submit"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin h-[18px] w-[18px]" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  <span>Signing in...</span>
                </>
              ) : (
                "Sign In"
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="mt-10 pt-6 border-t border-[#f3f4f6] text-center">
            <p className="text-[11px] text-[#9ca3af] leading-relaxed">
              © 2026 COM7 Public Company Limited. All rights reserved.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
