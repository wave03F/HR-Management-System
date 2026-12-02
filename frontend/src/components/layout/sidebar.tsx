"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuthStore } from "@/lib/auth-store";

const navItems = [
  { href: "/dashboard", icon: "dashboard", label: "Dashboard" },
  { href: "/employees", icon: "groups", label: "Directory" },
  { href: "/leave", icon: "calendar_today", label: "Leave" },
  { href: "/attendance", icon: "pending_actions", label: "Attendance" },
  { href: "/reports", icon: "assessment", label: "Reports" },
  { href: "/files", icon: "folder", label: "Files" },
  { href: "/settings", icon: "settings", label: "Settings" },
];

const ROLE_COLORS: Record<string, string> = {
  HR: "bg-[#336b00]/10 text-[#336b00]",
  MANAGER: "bg-[#505f76]/10 text-[#505f76]",
  EMPLOYEE: "bg-[#5c5f61]/10 text-[#5c5f61]",
  SYSTEM_ADMIN: "bg-[#336b00]/10 text-[#336b00]",
  AUDITOR: "bg-[#505f76]/10 text-[#505f76]",
  EXECUTIVE: "bg-[#336b00]/10 text-[#336b00]",
};

export function Sidebar() {
  const pathname = usePathname();
  const { user } = useAuthStore();

  const displayName = user?.email?.split("@")[0] || "User";
  const initials = displayName.slice(0, 2).toUpperCase();
  const primaryRole = user?.roles?.[0] || "USER";

  return (
    <aside className="fixed left-0 top-0 h-full w-[260px] bg-[#0f1a12] flex flex-col z-50 overflow-hidden">
      {/* Subtle gradient overlay */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(51,107,0,0.15)_0%,transparent_60%)] pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,rgba(118,188,67,0.05)_0%,transparent_50%)] pointer-events-none" />

      <div className="relative z-10 flex flex-col h-full p-4">
        {/* ── Logo ── */}
        <div className="flex items-center gap-3 mb-8 px-1">
          <img src="/logo.png.png" alt="COM7" className="w-10 h-10 object-contain drop-shadow-md" />
          <div>
            <h1 className="text-white/90 font-bold text-[18px] tracking-tight leading-none">COM7 HR</h1>
            <span className="text-white/30 text-[9px] font-semibold tracking-[0.2em] uppercase">Enterprise</span>
          </div>
        </div>

        {/* ── Navigation ── */}
        <nav className="flex-1 flex flex-col gap-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group ${
                  isActive
                    ? "bg-white/[0.08] text-white font-medium shadow-sm"
                    : "text-white/40 hover:text-white/70 hover:bg-white/[0.04]"
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[20px] transition-transform group-hover:scale-105 ${
                    isActive ? "text-[#91d95d]" : ""
                  }`}
                  style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                >
                  {item.icon}
                </span>
                <span className="text-[13px]">{item.label}</span>
                {isActive && (
                  <div className="ml-auto w-1.5 h-1.5 rounded-full bg-[#91d95d]" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* ── User Profile ── */}
        <div className="pt-4 border-t border-white/[0.06]">
          <Link
            href="/settings"
            className="flex items-center gap-3 px-2 py-2.5 rounded-xl hover:bg-white/[0.04] transition-colors group"
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#336b00] to-[#76bc43] flex items-center justify-center text-white text-[11px] font-bold shadow-md ring-2 ring-white/10">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white/80 text-[13px] font-medium truncate">{displayName}</p>
              <span className={`inline-flex px-1.5 py-0.5 rounded text-[9px] font-bold uppercase mt-0.5 ${ROLE_COLORS[primaryRole] || ROLE_COLORS.EMPLOYEE}`}>
                {primaryRole}
              </span>
            </div>
            <span className="material-symbols-outlined text-white/20 group-hover:text-white/40 text-[16px] transition-colors">
              chevron_right
            </span>
          </Link>
        </div>
      </div>
    </aside>
  );
}
