"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppLayout } from "@/components/layout/app-layout";
import { useAuthStore } from "@/lib/auth-store";
import { api } from "@/lib/api";

interface DashboardData {
  asOf: string;
  scope: string;
  employees?: { total: number; active: number; pending: number };
  pendingApprovals?: { leaveRequests: number; adjustments: number };
  myLeaveBalance?: {
    type: string;
    code: string;
    entitlement: number;
    used: number;
    pending: number;
    available: number;
  }[];
  todayAttendance?: Record<string, number>;
  onLeaveToday?: number;
  unreadNotifications: number;
}

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  readAt: string | null;
  createdAt: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [dashRes, notifRes] = await Promise.all([
          api.get("/dashboard"),
          api.get("/notifications?limit=5"),
        ]);
        setDashboard(dashRes.data);
        setNotifications(notifRes.data.data || []);
      } catch (err) {
        console.error("Failed to load dashboard:", err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  const totalPending =
    (dashboard?.pendingApprovals?.leaveRequests || 0) +
    (dashboard?.pendingApprovals?.adjustments || 0);

  const getTimeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins} MIN AGO`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} HOURS AGO`;
    const days = Math.floor(hours / 24);
    return `${days} DAYS AGO`;
  };

  return (
    <AppLayout>
      {/* Copilot Insight Banner */}
      <div className="mb-lg glass-panel rounded-xl p-md border border-primary/20 relative overflow-hidden flex items-start gap-md">
        <div className="absolute inset-0 ai-shimmer opacity-20 pointer-events-none" />
        <div className="w-12 h-12 rounded-lg bg-primary-container flex items-center justify-center text-on-primary-container shrink-0 shadow-sm relative z-10">
          <span className="material-symbols-outlined text-[28px]">
            auto_awesome
          </span>
        </div>
        <div className="relative z-10 flex-1">
          <h3 className="font-body-lg font-medium text-primary mb-xs">
            Morning Briefing
          </h3>
          <p className="font-body-md text-on-surface-variant">
            Welcome back, {user?.email?.split("@")[0]}.
            {totalPending > 0 && (
              <>
                {" "}
                You have{" "}
                <strong>
                  {totalPending} pending request{totalPending > 1 ? "s" : ""}
                </strong>{" "}
                that require attention today.
              </>
            )}
            {dashboard?.onLeaveToday !== undefined &&
              dashboard.onLeaveToday > 0 && (
                <>
                  {" "}
                  <strong>{dashboard.onLeaveToday}</strong> team member
                  {dashboard.onLeaveToday > 1 ? "s" : ""} on leave today.
                </>
              )}
          </p>
        </div>
        {totalPending > 0 && (
          <div className="relative z-10 shrink-0">
            <button
              onClick={() => router.push("/leave")}
              className="px-sm py-xs bg-primary text-on-primary rounded font-body-sm font-medium hover:bg-on-primary-fixed-variant transition-colors"
            >
              Review Requests
            </button>
          </div>
        )}
      </div>

      {/* Bento Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-md">
        {/* 1. Leave Summary */}
        <div className="glass-panel card-interactive rounded-xl p-md flex flex-col h-[320px] stagger-item">
          <div className="flex items-center justify-between mb-sm">
            <h2 className="font-headline-sm text-lg flex items-center gap-xs">
              <span className="material-symbols-outlined text-primary">
                calendar_today
              </span>
              My Leave Balance
            </h2>
            <button
              onClick={() => router.push("/leave")}
              className="text-primary hover:text-on-primary-fixed-variant"
            >
              <span className="material-symbols-outlined">arrow_forward</span>
            </button>
          </div>
          <div className="flex-1 flex flex-col justify-center gap-md overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center h-full text-secondary">
                <span className="material-symbols-outlined animate-spin">
                  progress_activity
                </span>
              </div>
            ) : dashboard?.myLeaveBalance &&
              dashboard.myLeaveBalance.length > 0 ? (
              dashboard.myLeaveBalance.slice(0, 3).map((bal) => (
                <div
                  key={bal.code}
                  className="bg-surface-container-low rounded-lg p-sm border border-outline-variant flex items-center justify-between"
                >
                  <div>
                    <span className="font-label-caps text-secondary block mb-xs">
                      {bal.type.toUpperCase()}
                    </span>
                    <div className="flex items-baseline gap-xs">
                      <span className="font-headline-md text-3xl">
                        {bal.available}
                      </span>
                      <span className="font-body-sm text-on-surface-variant">
                        / {bal.entitlement} days
                      </span>
                    </div>
                  </div>
                  <div className="w-12 h-12 rounded-full border-4 border-primary-container flex items-center justify-center">
                    <span className="material-symbols-outlined text-primary text-sm">
                      {bal.code === "SICK"
                        ? "medical_services"
                        : bal.code === "PERSONAL"
                          ? "person"
                          : "flight"}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center text-secondary font-body-sm">
                No leave balance data
              </div>
            )}
          </div>
          <button
            onClick={() => router.push("/leave/request")}
            className="mt-auto w-full py-2 bg-surface text-on-surface border border-outline rounded font-body-sm font-medium hover:bg-surface-container-high transition-colors"
          >
            Request Leave
          </button>
        </div>

        {/* 2. Pending Approvals */}
        <div className="glass-panel card-interactive rounded-xl p-md flex flex-col h-[320px] lg:col-span-2 stagger-item">
          <div className="flex items-center justify-between mb-sm pb-xs border-b border-outline-variant">
            <h2 className="font-headline-sm text-lg flex items-center gap-xs">
              <span className="material-symbols-outlined text-primary">
                pending_actions
              </span>
              Pending Approvals
            </h2>
            {totalPending > 0 && (
              <span className="font-status-badge bg-error-container text-on-error-container px-2 py-1 rounded-full">
                {totalPending} Requires Action
              </span>
            )}
          </div>
          <div className="flex-1 overflow-y-auto pr-2 space-y-2 mt-xs">
            {isLoading ? (
              <div className="flex items-center justify-center h-full text-secondary">
                <span className="material-symbols-outlined animate-spin">
                  progress_activity
                </span>
              </div>
            ) : totalPending === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-secondary gap-xs">
                <span className="material-symbols-outlined text-[36px] text-outline">
                  task_alt
                </span>
                <span className="font-body-sm">All caught up!</span>
              </div>
            ) : (
              <>
                {dashboard?.pendingApprovals?.leaveRequests &&
                  dashboard.pendingApprovals.leaveRequests > 0 && (
                    <div className="group flex items-center justify-between p-sm rounded-lg bg-surface hover:bg-surface-container-low border border-transparent hover:border-outline-variant transition-all cursor-pointer">
                      <div className="flex items-center gap-sm">
                        <div className="w-10 h-10 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center">
                          <span className="material-symbols-outlined text-[20px]">
                            calendar_today
                          </span>
                        </div>
                        <div>
                          <p className="font-body-sm font-medium">
                            Leave Requests
                          </p>
                          <p className="font-label-caps text-secondary text-[10px]">
                            {dashboard.pendingApprovals.leaveRequests} PENDING
                            APPROVAL
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => router.push("/leave")}
                          className="px-3 py-1.5 rounded bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary transition-colors font-body-sm font-medium"
                        >
                          Review
                        </button>
                      </div>
                    </div>
                  )}
                {dashboard?.pendingApprovals?.adjustments &&
                  dashboard.pendingApprovals.adjustments > 0 && (
                    <div className="group flex items-center justify-between p-sm rounded-lg bg-surface hover:bg-surface-container-low border border-transparent hover:border-outline-variant transition-all cursor-pointer">
                      <div className="flex items-center gap-sm">
                        <div className="w-10 h-10 rounded-full bg-tertiary-container text-on-tertiary-container flex items-center justify-center">
                          <span className="material-symbols-outlined text-[20px]">
                            edit_calendar
                          </span>
                        </div>
                        <div>
                          <p className="font-body-sm font-medium">
                            Attendance Adjustments
                          </p>
                          <p className="font-label-caps text-secondary text-[10px]">
                            {dashboard.pendingApprovals.adjustments} PENDING
                            APPROVAL
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => router.push("/attendance")}
                          className="px-3 py-1.5 rounded bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary transition-colors font-body-sm font-medium"
                        >
                          Review
                        </button>
                      </div>
                    </div>
                  )}
              </>
            )}
          </div>
        </div>

        {/* 3. Attendance Today */}
        <div className="glass-panel card-interactive rounded-xl p-md flex flex-col h-[320px] lg:col-span-2 stagger-item">
          <div className="flex items-center justify-between mb-sm pb-xs border-b border-outline-variant">
            <h2 className="font-headline-sm text-lg flex items-center gap-xs">
              <span className="material-symbols-outlined text-primary">
                schedule
              </span>
              Today&apos;s Attendance
            </h2>
            <span className="font-body-sm text-secondary">
              {new Date().toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
          </div>
          <div className="flex-1 flex flex-col md:flex-row gap-md items-center">
            {/* Status Circle */}
            <div className="w-32 h-32 rounded-full border-[8px] border-primary-container flex flex-col items-center justify-center shrink-0 relative">
              <div className="absolute inset-0 rounded-full border-[8px] border-primary border-r-transparent border-b-transparent transform rotate-45" />
              <span className="font-headline-md text-2xl text-primary">
                {new Date().toLocaleTimeString("en-US", {
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                })}
              </span>
              <span className="font-label-caps text-[10px] text-secondary">
                CURRENT
              </span>
            </div>

            {/* Details */}
            <div className="flex-1 grid grid-cols-2 gap-sm w-full">
              {dashboard?.employees && (
                <>
                  <div className="bg-surface-container-low p-sm rounded border border-outline-variant">
                    <span className="font-label-caps text-secondary block">
                      TOTAL EMPLOYEES
                    </span>
                    <span className="font-body-md font-medium">
                      {dashboard.employees.total}
                    </span>
                  </div>
                  <div className="bg-surface-container-low p-sm rounded border border-outline-variant">
                    <span className="font-label-caps text-secondary block">
                      ACTIVE
                    </span>
                    <span className="font-body-md font-medium">
                      {dashboard.employees.active}
                    </span>
                  </div>
                </>
              )}
              <div className="bg-surface-container-low p-sm rounded border border-outline-variant">
                <span className="font-label-caps text-secondary block">
                  ON LEAVE TODAY
                </span>
                <span className="font-body-md font-medium">
                  {dashboard?.onLeaveToday ?? 0}
                </span>
              </div>
              <div className="bg-surface-container-low p-sm rounded border border-outline-variant">
                <span className="font-label-caps text-secondary block">
                  UNREAD ALERTS
                </span>
                <span className="font-body-md font-medium">
                  {dashboard?.unreadNotifications ?? 0}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 4. Notifications Panel */}
        <div className="glass-panel card-interactive rounded-xl p-md flex flex-col h-[320px] stagger-item">
          <div className="flex items-center justify-between mb-sm pb-xs border-b border-outline-variant">
            <h2 className="font-headline-sm text-lg flex items-center gap-xs">
              <span className="material-symbols-outlined text-primary">
                notifications_active
              </span>
              Activity
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto space-y-3 mt-xs">
            {isLoading ? (
              <div className="flex items-center justify-center h-full text-secondary">
                <span className="material-symbols-outlined animate-spin">
                  progress_activity
                </span>
              </div>
            ) : notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-secondary gap-xs">
                <span className="material-symbols-outlined text-[36px] text-outline">
                  notifications_off
                </span>
                <span className="font-body-sm">No recent activity</span>
              </div>
            ) : (
              notifications.map((notif, idx) => (
                <div
                  key={notif.id}
                  className="flex gap-sm items-start relative pb-3"
                >
                  {idx < notifications.length - 1 && (
                    <div className="w-px h-full bg-outline-variant absolute left-4 top-6" />
                  )}
                  <div className="w-8 h-8 rounded-full bg-surface-container-high border-2 border-surface flex items-center justify-center shrink-0 z-10 text-primary">
                    <span className="material-symbols-outlined text-sm">
                      {notif.type === "APPROVAL_REQUIRED"
                        ? "pending_actions"
                        : notif.type === "REQUEST_APPROVED"
                          ? "check_circle"
                          : notif.type === "REQUEST_REJECTED"
                            ? "cancel"
                            : "campaign"}
                    </span>
                  </div>
                  <div>
                    <p className="font-body-sm text-on-surface">
                      <strong>{notif.title}</strong>
                    </p>
                    <p className="font-label-caps text-secondary text-[10px] mt-1">
                      {getTimeAgo(notif.createdAt)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
          <button
            onClick={() => router.push("/dashboard")}
            className="mt-3 text-center text-primary font-body-sm hover:underline w-full"
          >
            View All Notifications
          </button>
        </div>
      </div>
    </AppLayout>
  );
}
