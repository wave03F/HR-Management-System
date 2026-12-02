"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/auth-store";
import { api } from "@/lib/api";

export function Topbar() {
  const router = useRouter();
  const { user, logout } = useAuthStore();
  const [unreadCount, setUnreadCount] = useState(0);

  const displayName = user?.email?.split("@")[0] || "User";
  const initials = displayName.slice(0, 2).toUpperCase();

  useEffect(() => {
    const fetchUnread = async () => {
      try {
        const res = await api.get("/notifications?limit=1");
        // Count unread from total or check data
        const notifications = res.data.data || [];
        const unread = notifications.filter((n: any) => !n.readAt).length;
        // Use total from API if available, or just check if any unread
        setUnreadCount(res.data.total > 0 ? notifications.filter((n: any) => !n.readAt).length : 0);
      } catch {
        setUnreadCount(0);
      }
    };
    fetchUnread();
    // Poll every 30s
    const interval = setInterval(fetchUnread, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="bg-white/80 backdrop-blur-xl border-b border-[#f0f0f0] fixed top-0 right-0 w-[calc(100%-260px)] z-40 flex justify-between items-center h-[60px] px-6 ml-[260px]">
      {/* Left: Search */}
      <div className="flex items-center w-1/3">
        <div className="relative w-full max-w-sm group">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[#9ca3af] group-focus-within:text-[#336b00] text-[18px] transition-colors">
            search
          </span>
          <input
            className="w-full h-9 pl-9 pr-4 bg-[#f9fafb] border border-[#e5e7eb] rounded-lg text-[13px] text-[#1a1c1d] placeholder:text-[#9ca3af] focus:bg-white focus:border-[#336b00] focus:ring-[3px] focus:ring-[#336b00]/10 focus:outline-none transition-all"
            placeholder="Search..."
            type="text"
          />
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => router.push("/dashboard")}
          className="relative w-9 h-9 rounded-lg flex items-center justify-center text-[#6b7280] hover:text-[#336b00] hover:bg-[#f3f4f6] transition-all"
          title="Notifications"
        >
          <span className="material-symbols-outlined text-[20px]">notifications</span>
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full ring-2 ring-white" />
          )}
        </button>

        <button
          onClick={() => router.push("/reports")}
          className="w-9 h-9 rounded-lg flex items-center justify-center text-[#6b7280] hover:text-[#336b00] hover:bg-[#f3f4f6] transition-all"
          title="Activity"
        >
          <span className="material-symbols-outlined text-[20px]">history</span>
        </button>

        <div className="w-px h-5 bg-[#e5e7eb] mx-2" />

        {/* User */}
        <button
          onClick={() => router.push("/settings")}
          className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-lg hover:bg-[#f3f4f6] transition-all group"
        >
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#336b00] to-[#76bc43] flex items-center justify-center text-white text-[10px] font-bold">
            {initials}
          </div>
          <span className="text-[13px] text-[#374151] font-medium hidden xl:block group-hover:text-[#1a1c1d] transition-colors">
            {displayName}
          </span>
        </button>

        <button
          onClick={logout}
          className="w-9 h-9 rounded-lg flex items-center justify-center text-[#9ca3af] hover:text-red-500 hover:bg-red-50 transition-all ml-1"
          title="Sign out"
        >
          <span className="material-symbols-outlined text-[18px]">logout</span>
        </button>
      </div>
    </header>
  );
}
