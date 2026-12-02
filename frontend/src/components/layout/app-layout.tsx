"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/auth-store";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isAuthenticated, loadFromStorage } = useAuthStore();

  useEffect(() => {
    loadFromStorage();
  }, [loadFromStorage]);

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace("/login");
    }
  }, [isAuthenticated, router]);

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="h-full overflow-hidden flex bg-[#f9fafb]">
      <Sidebar />
      <Topbar />
      <main className="ml-[260px] mt-[60px] flex-1 w-full p-6 lg:p-8 overflow-y-auto">
        <div className="page-enter max-w-7xl mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
