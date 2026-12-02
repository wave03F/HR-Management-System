"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppLayout } from "@/components/layout/app-layout";
import { api } from "@/lib/api";

interface LeaveBalance {
  id: string;
  leaveTypeId: string;
  year: number;
  entitlement: number;
  used: number;
  pending: number;
  carried: number;
  adjustment: number;
  available: number;
  leaveType: { id: string; code: string; name: string };
}

interface LeaveRequest {
  id: string;
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  status: string;
  reason?: string;
  createdAt: string;
  leaveType: { code: string; name: string };
}

const LEAVE_ICONS: Record<string, { icon: string; color: string; bg: string }> = {
  ANNUAL: { icon: "flight_takeoff", color: "text-primary", bg: "bg-primary-container/20" },
  SICK: { icon: "medical_services", color: "text-error", bg: "bg-error-container/50" },
  PERSONAL: { icon: "person", color: "text-tertiary", bg: "bg-tertiary-container/30" },
  MATERNITY: { icon: "child_care", color: "text-tertiary", bg: "bg-tertiary-container/30" },
};

const PROGRESS_COLORS: Record<string, string> = {
  ANNUAL: "bg-primary",
  SICK: "bg-error",
  PERSONAL: "bg-tertiary",
  MATERNITY: "bg-tertiary",
};

const STATUS_STYLES: Record<string, string> = {
  APPROVED: "bg-primary/10 text-primary",
  PENDING_APPROVAL: "bg-surface-variant text-on-surface-variant",
  DRAFT: "bg-surface-variant text-secondary",
  REJECTED: "bg-error-container/30 text-on-error-container",
  CANCELLED: "bg-surface-variant text-secondary",
};

const STATUS_LABELS: Record<string, string> = {
  APPROVED: "Approved",
  PENDING_APPROVAL: "Pending",
  DRAFT: "Draft",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

export default function LeavePage() {
  const router = useRouter();
  const [balances, setBalances] = useState<LeaveBalance[]>([]);
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [balRes, reqRes] = await Promise.all([
          api.get("/leave/my-balance"),
          api.get("/leave/requests?limit=10"),
        ]);
        setBalances(balRes.data || []);
        setRequests(reqRes.data.data || []);
      } catch (err) {
        console.error("Failed to load leave data:", err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, []);

  const getUsedPercent = (bal: LeaveBalance) => {
    const total = bal.entitlement + bal.carried + bal.adjustment;
    if (total === 0) return 0;
    return Math.round(((total - bal.available) / total) * 100);
  };

  return (
    <AppLayout>
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-sm mb-lg">
        <div>
          <h2 className="font-headline-md text-headline-md text-on-surface">
            Leave Balances
          </h2>
          <p className="font-body-md text-body-md text-secondary mt-base">
            Manage and request time off.
          </p>
        </div>
        <button
          onClick={() => router.push("/leave/request")}
          className="bg-primary text-on-primary px-md py-sm rounded-lg font-body-sm font-semibold hover:bg-on-primary-fixed-variant transition-colors flex items-center justify-center gap-xs shadow-sm"
        >
          <span className="material-symbols-outlined text-[20px]">add</span>
          Request Leave
        </button>
      </div>

      {/* Bento Grid Layout */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter mb-xl">
        {/* Left Column: Quotas */}
        <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter">
          {isLoading ? (
            // Loading skeleton
            <>
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="glass-panel rounded-xl p-md animate-pulse"
                >
                  <div className="h-4 bg-surface-container-high rounded w-24 mb-sm" />
                  <div className="h-10 bg-surface-container-high rounded w-16 mb-sm" />
                  <div className="h-2 bg-surface-container-high rounded w-full mt-md" />
                </div>
              ))}
            </>
          ) : balances.length === 0 ? (
            <div className="sm:col-span-2 lg:col-span-3 glass-panel rounded-xl p-xl flex flex-col items-center justify-center text-secondary gap-xs">
              <span className="material-symbols-outlined text-[36px] text-outline">
                event_busy
              </span>
              <span className="font-body-sm">No leave balance data</span>
            </div>
          ) : (
            balances.map((bal) => {
              const style = LEAVE_ICONS[bal.leaveType.code] || LEAVE_ICONS.ANNUAL;
              const progressColor = PROGRESS_COLORS[bal.leaveType.code] || "bg-primary";
              const total = bal.entitlement + bal.carried + bal.adjustment;
              const used = total - bal.available;
              const usedPercent = getUsedPercent(bal);

              return (
                <div
                  key={bal.id}
                  className="glass-panel card-interactive rounded-xl p-md flex flex-col justify-between stagger-item"
                >
                  <div>
                    <div className="flex justify-between items-start mb-sm">
                      <span className="font-label-caps text-label-caps text-secondary uppercase">
                        {bal.leaveType.name}
                      </span>
                      <span
                        className={`material-symbols-outlined ${style.color} ${style.bg} p-xs rounded-md`}
                      >
                        {style.icon}
                      </span>
                    </div>
                    <div className="font-display-lg text-display-lg text-on-surface">
                      {bal.available}
                      <span className="font-body-md text-body-md text-secondary ml-xs">
                        days
                      </span>
                    </div>
                    <div className="font-body-sm text-body-sm text-secondary mt-base">
                      of {total} days total
                    </div>
                  </div>
                  <div className="mt-md">
                    <div className="w-full bg-surface-container-high rounded-full h-2 mb-xs">
                      <div
                        className={`${progressColor} h-2 rounded-full transition-all`}
                        style={{ width: `${usedPercent}%` }}
                      />
                    </div>
                    <div className="flex justify-between font-label-caps text-[10px] text-secondary uppercase">
                      <span>Used: {used}</span>
                      <span>Remaining: {bal.available}</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right Column: AI Insight */}
        <div className="md:col-span-4">
          <div className="bg-surface-container-lowest rounded-xl border border-primary/20 p-md h-full relative overflow-hidden ai-glow">
            <div className="absolute -right-10 -top-10 w-32 h-32 bg-primary/5 rounded-full blur-2xl" />
            <div className="flex items-center gap-sm mb-sm text-primary">
              <span className="material-symbols-outlined">auto_awesome</span>
              <h3 className="font-body-md text-body-md font-semibold">
                Copilot Insights
              </h3>
            </div>
            <p className="font-body-sm text-body-sm text-on-surface-variant mb-md">
              {balances.length > 0 && balances[0].available > 5
                ? "You have a healthy annual leave balance. Consider planning time off around upcoming public holidays to maximize your continuous rest period."
                : "Your leave balance is getting low. Plan ahead and coordinate with your team for upcoming time off."}
            </p>
            <div className="bg-surface-container p-sm rounded-lg border border-outline-variant/30">
              <div className="font-label-caps text-label-caps text-secondary uppercase mb-xs">
                Tip
              </div>
              <div className="font-body-sm text-body-sm text-on-surface font-semibold flex items-center justify-between">
                Submit requests early for better planning
                <button className="text-primary hover:underline text-[12px]">
                  Draft Request
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent History Table */}
      <div className="bg-surface-container-lowest rounded-xl border border-outline-variant overflow-hidden">
        <div className="px-md py-sm border-b border-outline-variant flex justify-between items-center bg-surface-container-low/50">
          <h3 className="font-body-lg text-body-lg font-semibold text-on-surface">
            Recent Leave History
          </h3>
          <button className="text-secondary hover:text-primary transition-colors">
            <span className="material-symbols-outlined">filter_list</span>
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-variant bg-surface">
                <th className="py-sm px-md font-label-caps text-label-caps text-secondary uppercase font-medium">
                  Type
                </th>
                <th className="py-sm px-md font-label-caps text-label-caps text-secondary uppercase font-medium">
                  Dates
                </th>
                <th className="py-sm px-md font-label-caps text-label-caps text-secondary uppercase font-medium">
                  Duration
                </th>
                <th className="py-sm px-md font-label-caps text-label-caps text-secondary uppercase font-medium">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="font-body-sm text-body-sm text-on-surface divide-y divide-outline-variant/50">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-secondary">
                    <span className="material-symbols-outlined animate-spin text-primary">
                      progress_activity
                    </span>
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="py-12 text-center text-secondary font-body-sm"
                  >
                    No leave requests yet
                  </td>
                </tr>
              ) : (
                requests.map((req) => (
                  <tr
                    key={req.id}
                    className="hover:bg-surface-container-lowest transition-colors h-[40px]"
                  >
                    <td className="py-xs px-md font-medium">
                      {req.leaveType.name}
                    </td>
                    <td className="py-xs px-md text-secondary">
                      {new Date(req.startDate).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                      {req.startDate !== req.endDate && (
                        <>
                          {" - "}
                          {new Date(req.endDate).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}
                        </>
                      )}
                      {req.startDate === req.endDate && (
                        <>, {new Date(req.startDate).getFullYear()}</>
                      )}
                    </td>
                    <td className="py-xs px-md">
                      {req.totalDays} Day{Number(req.totalDays) !== 1 ? "s" : ""}
                    </td>
                    <td className="py-xs px-md">
                      <span
                        className={`inline-flex items-center px-2 py-1 rounded-full font-status-badge text-status-badge ${STATUS_STYLES[req.status] || STATUS_STYLES.DRAFT}`}
                      >
                        {STATUS_LABELS[req.status] || req.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppLayout>
  );
}
