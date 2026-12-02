"use client";

import { useEffect, useState } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { api } from "@/lib/api";

interface AttendanceReportData {
  asOf: string;
  summary: {
    totalRecords: number;
    present: number;
    late: number;
    absent: number;
    totalLateMinutes: number;
    totalOvertimeMinutes: number;
  };
  data: {
    id: string;
    employeeId: string;
    date: string;
    status: string;
    anomalies: string[];
    lateMinutes: number;
    workMinutes: number;
    employee: {
      employeeCode: string;
      firstName: string;
      lastName: string;
      departmentId?: string;
    };
  }[];
}

interface LeaveReportData {
  asOf: string;
  balanceSummary: {
    employee: { employeeCode: string; firstName: string; lastName: string };
    leaveType: { code: string; name: string };
    entitlement: number;
    used: number;
    pending: number;
    available: number;
  }[];
}

export default function ReportsPage() {
  const [attendanceReport, setAttendanceReport] = useState<AttendanceReportData | null>(null);
  const [leaveReport, setLeaveReport] = useState<LeaveReportData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [dateRange, setDateRange] = useState(() => {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    return {
      from: firstDay.toISOString().split("T")[0],
      to: now.toISOString().split("T")[0],
    };
  });

  useEffect(() => {
    const fetchReports = async () => {
      setIsLoading(true);
      try {
        const [attRes, leaveRes] = await Promise.all([
          api.get("/reports/attendance", {
            params: { dateFrom: dateRange.from, dateTo: dateRange.to },
          }),
          api.get("/reports/leave"),
        ]);
        setAttendanceReport(attRes.data);
        setLeaveReport(leaveRes.data);
      } catch (err) {
        console.error("Failed to load reports:", err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchReports();
  }, [dateRange]);

  const anomalies =
    attendanceReport?.data.filter((r) => r.anomalies.length > 0) || [];

  const totalEmployeesOnLeave =
    leaveReport?.balanceSummary.filter((b) => b.used > 0).length || 0;

  const avgLeaveUsage =
    leaveReport && leaveReport.balanceSummary.length > 0
      ? Math.round(
          leaveReport.balanceSummary.reduce((sum, b) => sum + b.used, 0) /
            leaveReport.balanceSummary.length
        )
      : 0;

  return (
    <AppLayout>
      <div className="max-w-7xl mx-auto space-y-margin">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-sm">
          <div>
            <h2 className="font-headline-sm text-headline-sm text-on-surface">
              Reports & Analytics
            </h2>
            <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
              High-level insights and detailed exports for HR metrics.
            </p>
          </div>
          <div className="flex gap-sm">
            <button
              onClick={() => alert("Advanced filters will be available in the next release.")}
              className="px-sm py-xs border border-outline rounded text-on-surface font-label-caps text-label-caps hover:bg-surface-container flex items-center gap-xs transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]">
                filter_list
              </span>
              Filter
            </button>
            <button
              onClick={() => {
                const dataStr = JSON.stringify(attendanceReport, null, 2);
                const blob = new Blob([dataStr], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "reports-export.json";
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="px-sm py-xs bg-primary text-on-primary rounded font-label-caps text-label-caps hover:bg-on-primary-fixed-variant flex items-center gap-xs transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]">
                download
              </span>
              Export All
            </button>
          </div>
        </div>

        {/* Copilot Insights Banner */}
        <div className="copilot-panel rounded-xl p-md flex items-start gap-md">
          <div className="w-10 h-10 rounded-full bg-primary-container/30 flex items-center justify-center flex-shrink-0">
            <span className="material-symbols-outlined text-primary text-[24px]">
              auto_awesome
            </span>
          </div>
          <div>
            <h3 className="font-body-lg text-body-lg font-semibold text-on-surface mb-xs">
              Copilot Summary
            </h3>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {isLoading
                ? "Analyzing data..."
                : `This period shows ${attendanceReport?.summary.present || 0} present days, ${attendanceReport?.summary.late || 0} late arrivals, and ${attendanceReport?.summary.absent || 0} absences. ${anomalies.length > 0 ? `${anomalies.length} attendance anomalies require review.` : "No anomalies detected."} Average leave usage across employees is ${avgLeaveUsage} days.`}
            </p>
            {anomalies.length > 0 && (
              <button className="mt-sm text-primary font-label-caps text-label-caps hover:underline flex items-center gap-xs">
                View anomalies below{" "}
                <span className="material-symbols-outlined text-[14px]">
                  arrow_forward
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Bento Grid: Metric Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-margin">
          {/* Attendance Summary */}
          <div className="glass-panel card-interactive rounded-xl p-md flex flex-col h-[280px] stagger-item">
            <div className="flex justify-between items-center mb-sm">
              <h3 className="font-body-md text-body-md font-semibold text-on-surface">
                Attendance Summary
              </h3>
              <span className="material-symbols-outlined text-on-surface-variant text-[20px]">
                schedule
              </span>
            </div>
            {isLoading ? (
              <div className="flex-1 flex items-center justify-center">
                <span className="material-symbols-outlined animate-spin text-primary">
                  progress_activity
                </span>
              </div>
            ) : (
              <>
                <div className="flex items-baseline gap-xs mb-xs">
                  <span className="font-headline-md text-headline-md text-on-surface">
                    {attendanceReport?.summary.totalRecords || 0}
                  </span>
                  <span className="font-body-sm text-body-sm text-secondary">
                    records
                  </span>
                </div>
                <div className="flex-1 grid grid-cols-2 gap-sm mt-sm">
                  <div className="border border-outline-variant/50 rounded-lg p-3 bg-surface-container-lowest">
                    <span className="font-label-caps text-label-caps text-secondary block mb-1">
                      Present
                    </span>
                    <span className="font-headline-sm text-primary text-[20px]">
                      {attendanceReport?.summary.present || 0}
                    </span>
                  </div>
                  <div className="border border-outline-variant/50 rounded-lg p-3 bg-surface-container-lowest">
                    <span className="font-label-caps text-label-caps text-secondary block mb-1">
                      Late
                    </span>
                    <span className="font-headline-sm text-on-error-container text-[20px]">
                      {attendanceReport?.summary.late || 0}
                    </span>
                  </div>
                  <div className="border border-outline-variant/50 rounded-lg p-3 bg-surface-container-lowest">
                    <span className="font-label-caps text-label-caps text-secondary block mb-1">
                      Absent
                    </span>
                    <span className="font-headline-sm text-on-surface text-[20px]">
                      {attendanceReport?.summary.absent || 0}
                    </span>
                  </div>
                  <div className="border border-outline-variant/50 rounded-lg p-3 bg-surface-container-lowest">
                    <span className="font-label-caps text-label-caps text-secondary block mb-1">
                      Overtime
                    </span>
                    <span className="font-headline-sm text-tertiary text-[20px]">
                      {Math.round(
                        (attendanceReport?.summary.totalOvertimeMinutes || 0) /
                          60
                      )}
                      h
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Leave Usage */}
          <div className="glass-panel card-interactive rounded-xl p-md col-span-1 md:col-span-2 flex flex-col h-[280px] stagger-item">
            <div className="flex justify-between items-center mb-sm">
              <h3 className="font-body-md text-body-md font-semibold text-on-surface">
                Leave Usage Overview
              </h3>
              <div className="flex gap-xs">
                <span className="font-label-caps text-label-caps text-secondary px-xs py-1 rounded bg-surface-container">
                  Sick
                </span>
                <span className="font-label-caps text-label-caps text-primary px-xs py-1 rounded bg-primary-container/20">
                  Annual
                </span>
                <span className="font-label-caps text-label-caps text-tertiary px-xs py-1 rounded bg-tertiary-container/20">
                  Personal
                </span>
              </div>
            </div>
            {isLoading ? (
              <div className="flex-1 flex items-center justify-center">
                <span className="material-symbols-outlined animate-spin text-primary">
                  progress_activity
                </span>
              </div>
            ) : !leaveReport || leaveReport.balanceSummary.length === 0 ? (
              <div className="flex-1 flex items-center justify-center text-secondary font-body-sm">
                No leave data available
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto">
                <table className="w-full font-body-sm text-body-sm">
                  <thead>
                    <tr className="text-secondary font-label-caps text-label-caps border-b border-outline-variant">
                      <th className="text-left py-xs px-xs">Employee</th>
                      <th className="text-left py-xs px-xs">Type</th>
                      <th className="text-right py-xs px-xs">Used</th>
                      <th className="text-right py-xs px-xs">Available</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/30">
                    {leaveReport.balanceSummary.slice(0, 8).map((b, idx) => (
                      <tr key={idx} className="hover:bg-surface-container-low">
                        <td className="py-xs px-xs font-medium">
                          {b.employee.firstName} {b.employee.lastName}
                        </td>
                        <td className="py-xs px-xs text-secondary">
                          {b.leaveType.name}
                        </td>
                        <td className="py-xs px-xs text-right">{b.used}</td>
                        <td className="py-xs px-xs text-right text-primary font-medium">
                          {b.available}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Attendance Anomalies Table */}
        <div className="glass-panel rounded-xl overflow-hidden flex flex-col">
          <div className="p-md border-b border-outline-variant flex justify-between items-center bg-surface/50">
            <h3 className="font-body-md text-body-md font-semibold text-on-surface">
              Attendance Anomalies
            </h3>
            <button
              onClick={() => {
                const dataStr = JSON.stringify(anomalies, null, 2);
                const blob = new Blob([dataStr], { type: "application/json" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "anomalies-export.json";
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="text-primary font-label-caps text-label-caps hover:underline flex items-center gap-xs"
            >
              Export Table{" "}
              <span className="material-symbols-outlined text-[14px]">
                file_download
              </span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full font-body-sm text-body-sm text-on-surface">
              <thead className="bg-surface-container-lowest text-on-surface-variant font-label-caps text-label-caps">
                <tr>
                  <th className="py-xs px-sm text-left border-b border-outline-variant">
                    Employee
                  </th>
                  <th className="py-xs px-sm text-left border-b border-outline-variant">
                    Date
                  </th>
                  <th className="py-xs px-sm text-left border-b border-outline-variant">
                    Anomaly Type
                  </th>
                  <th className="py-xs px-sm text-left border-b border-outline-variant">
                    Late (min)
                  </th>
                  <th className="py-xs px-sm text-left border-b border-outline-variant">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-secondary">
                      <span className="material-symbols-outlined animate-spin text-primary">
                        progress_activity
                      </span>
                    </td>
                  </tr>
                ) : anomalies.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-12 text-center text-secondary font-body-sm"
                    >
                      <div className="flex flex-col items-center gap-xs">
                        <span className="material-symbols-outlined text-[36px] text-outline">
                          check_circle
                        </span>
                        No anomalies found for this period
                      </div>
                    </td>
                  </tr>
                ) : (
                  anomalies.slice(0, 20).map((record) => (
                    <tr
                      key={record.id}
                      className="h-[40px] hover:bg-surface-container-low border-b border-surface-container-high"
                    >
                      <td className="py-xs px-sm">
                        <div className="flex items-center gap-xs">
                          <div className="w-6 h-6 rounded-full bg-secondary-container flex items-center justify-center text-[10px] font-bold text-on-secondary-container">
                            {record.employee.firstName[0]}
                            {record.employee.lastName[0]}
                          </div>
                          <span className="font-medium">
                            {record.employee.firstName}{" "}
                            {record.employee.lastName}
                          </span>
                        </div>
                      </td>
                      <td className="py-xs px-sm text-secondary">
                        {new Date(record.date).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </td>
                      <td className="py-xs px-sm">
                        {record.anomalies
                          .map((a) =>
                            a
                              .replace(/_/g, " ")
                              .replace(/\b\w/g, (c) => c.toUpperCase())
                          )
                          .join(", ")}
                      </td>
                      <td className="py-xs px-sm text-secondary">
                        {record.lateMinutes > 0 ? record.lateMinutes : "—"}
                      </td>
                      <td className="py-xs px-sm">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full font-status-badge text-status-badge bg-error-container text-on-error-container">
                          Pending Review
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
