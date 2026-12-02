"use client";

import { useEffect, useState, useCallback } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { api } from "@/lib/api";

interface AttendanceRecord {
  id: string;
  employeeId: string;
  date: string;
  actualIn?: string;
  actualOut?: string;
  status: string;
  anomalies: string[];
  lateMinutes: number;
  workMinutes: number;
}

interface CalendarDay {
  day: number;
  date: string;
  isWeekend: boolean;
  isFuture: boolean;
  isToday: boolean;
  record?: AttendanceRecord;
}

export default function AttendancePage() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());

  const fetchRecords = useCallback(async () => {
    setIsLoading(true);
    try {
      const startDate = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-01`;
      const lastDay = new Date(currentYear, currentMonth + 1, 0).getDate();
      const endDate = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${lastDay}`;

      const res = await api.get("/attendance/records/my", {
        params: { dateFrom: startDate, dateTo: endDate, limit: 50 },
      });
      setRecords(res.data.data || []);
    } catch (err) {
      console.error("Failed to fetch attendance:", err);
    } finally {
      setIsLoading(false);
    }
  }, [currentMonth, currentYear]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const prevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(currentYear - 1);
    } else {
      setCurrentMonth(currentMonth - 1);
    }
  };

  const nextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(currentYear + 1);
    } else {
      setCurrentMonth(currentMonth + 1);
    }
  };

  // Build calendar grid
  const buildCalendar = (): CalendarDay[] => {
    const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
    // Adjust to Monday start (0=Mon, 6=Sun)
    const startOffset = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1;
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const today = new Date();

    const days: CalendarDay[] = [];

    // Empty cells before the 1st
    for (let i = 0; i < startOffset; i++) {
      days.push({ day: 0, date: "", isWeekend: false, isFuture: false, isToday: false });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(currentYear, currentMonth, d);
      const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const dayOfWeek = date.getDay();
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const isFuture = date > today;
      const isToday = date.toDateString() === today.toDateString();

      const record = records.find((r) => r.date.startsWith(dateStr));

      days.push({ day: d, date: dateStr, isWeekend, isFuture, isToday, record });
    }

    return days;
  };

  const calendarDays = buildCalendar();

  // Stats
  const onTimeCount = records.filter(
    (r) => r.status === "PRESENT" && !r.anomalies.includes("LATE")
  ).length;
  const lateCount = records.filter((r) => r.anomalies.includes("LATE")).length;
  const absentCount = records.filter((r) => r.status === "ABSENT").length;
  const totalWorkHours = Math.round(
    records.reduce((sum, r) => sum + r.workMinutes, 0) / 60
  );
  const expectedHours = records.length * 8;
  const progressPercent = expectedHours > 0 ? Math.round((totalWorkHours / expectedHours) * 100) : 0;

  const monthName = new Date(currentYear, currentMonth).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const formatTime = (dateStr?: string) => {
    if (!dateStr) return "--:--";
    return new Date(dateStr).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  };

  return (
    <AppLayout>
      {/* Page Header */}
      <div className="flex justify-between items-end mb-lg">
        <div>
          <h1 className="font-headline-md text-headline-md text-on-surface mb-xs">
            Attendance Overview
          </h1>
          <p className="font-body-sm text-body-sm text-secondary">
            Track daily clock-in/out times and monitor monthly performance metrics.
          </p>
        </div>
        <div className="flex gap-sm">
          <button
            onClick={() => {
              const dataStr = JSON.stringify(records, null, 2);
              const blob = new Blob([dataStr], { type: "application/json" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `attendance-${monthName.replace(/\s/g, "-")}.json`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="px-sm py-2 rounded border border-outline-variant text-on-surface font-body-sm hover:bg-surface-container transition-colors flex items-center gap-xs"
          >
            <span className="material-symbols-outlined text-[18px]">download</span>
            Export
          </button>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-lg">
        {/* Left Column: Calendar */}
        <div className="col-span-12 lg:col-span-8 flex flex-col gap-md">
          {/* View Toggle & Filters */}
          <div className="flex justify-between items-center bg-surface border border-outline-variant rounded-xl p-sm">
            <div className="flex bg-surface-container rounded-lg p-1">
              <button className="px-4 py-1.5 rounded-md bg-surface shadow-sm text-on-surface font-body-sm font-medium flex items-center gap-xs">
                <span className="material-symbols-outlined text-[16px]">
                  calendar_view_month
                </span>
                Calendar
              </button>
              <button className="px-4 py-1.5 rounded-md text-secondary hover:text-on-surface font-body-sm flex items-center gap-xs transition-colors">
                <span className="material-symbols-outlined text-[16px]">
                  format_list_bulleted
                </span>
                List
              </button>
            </div>
            <div className="flex items-center gap-2 text-secondary font-body-sm">
              <button
                onClick={prevMonth}
                className="p-1 hover:bg-surface-container rounded-full"
              >
                <span className="material-symbols-outlined text-[20px]">
                  chevron_left
                </span>
              </button>
              <span className="font-medium text-on-surface min-w-[140px] text-center">
                {monthName}
              </span>
              <button
                onClick={nextMonth}
                className="p-1 hover:bg-surface-container rounded-full"
              >
                <span className="material-symbols-outlined text-[20px]">
                  chevron_right
                </span>
              </button>
            </div>
          </div>

          {/* Calendar Grid */}
          <div className="bg-surface border border-outline-variant rounded-xl overflow-hidden">
            {/* Days Header */}
            <div className="grid grid-cols-7 border-b border-outline-variant bg-surface-container-low/50">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                <div
                  key={day}
                  className={`py-2 text-center font-label-caps text-label-caps ${
                    day === "Sat" || day === "Sun"
                      ? "text-on-surface-variant/50"
                      : "text-secondary"
                  }`}
                >
                  {day}
                </div>
              ))}
            </div>

            {/* Grid Cells */}
            <div className="grid grid-cols-7 auto-rows-[100px]">
              {isLoading
                ? // Loading skeleton
                  Array.from({ length: 35 }).map((_, i) => (
                    <div
                      key={i}
                      className="border-r border-b border-outline-variant/30 p-2 animate-pulse"
                    >
                      <div className="h-3 w-4 bg-surface-container-high rounded" />
                    </div>
                  ))
                : calendarDays.map((cell, idx) => {
                    if (cell.day === 0) {
                      return (
                        <div
                          key={`empty-${idx}`}
                          className="border-r border-b border-outline-variant/30 bg-surface-container-lowest/30 p-2"
                        />
                      );
                    }

                    let bgClass = "";
                    if (cell.isToday) bgClass = "bg-primary-container/5 ring-1 ring-inset ring-primary";
                    else if (cell.isWeekend) bgClass = "bg-surface-container-highest/20";
                    else if (cell.isFuture) bgClass = "bg-surface-bright/50";
                    else if (cell.record?.anomalies.includes("LATE")) bgClass = "bg-error-container/5";
                    else if (cell.record?.status === "ABSENT") bgClass = "bg-surface-container-low";

                    return (
                      <div
                        key={cell.date}
                        className={`border-r border-b border-outline-variant/30 p-2 flex flex-col gap-0.5 cursor-pointer hover:bg-surface-container-lowest transition-colors ${bgClass}`}
                      >
                        <div className="flex justify-between items-center">
                          <span
                            className={`font-body-sm text-body-sm ${
                              cell.isToday
                                ? "font-bold text-primary"
                                : cell.isWeekend || cell.isFuture
                                  ? "text-secondary/50"
                                  : "text-secondary"
                            }`}
                          >
                            {cell.day}
                          </span>
                          {cell.isToday && (
                            <span className="w-2 h-2 rounded-full bg-primary" />
                          )}
                        </div>

                        {!cell.isWeekend && !cell.isFuture && cell.record && (
                          <div className="mt-0.5 flex flex-col gap-0.5">
                            {/* Clock In */}
                            <div
                              className={`flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium ${
                                cell.record.anomalies.includes("LATE")
                                  ? "bg-error-container/40 border border-error/30 text-on-error-container"
                                  : "bg-primary-container/10 border border-primary/20 text-primary"
                              }`}
                            >
                              In: {formatTime(cell.record.actualIn)}
                            </div>
                            {/* Clock Out */}
                            <div className="flex items-center px-1.5 py-0.5 rounded bg-surface-container border border-outline-variant/50 text-[11px] text-secondary">
                              {cell.isToday && !cell.record.actualOut ? (
                                <span className="flex items-center gap-1">
                                  --:--
                                  <span className="material-symbols-outlined text-[10px] animate-pulse text-primary">
                                    radio_button_checked
                                  </span>
                                </span>
                              ) : (
                                `Out: ${formatTime(cell.record.actualOut)}`
                              )}
                            </div>
                          </div>
                        )}

                        {!cell.isWeekend &&
                          !cell.isFuture &&
                          !cell.record &&
                          !cell.isToday && (
                            <div className="mt-auto mb-auto flex items-center justify-center">
                              <span className="font-status-badge text-status-badge text-on-surface-variant bg-surface-container border border-outline-variant px-1.5 py-0.5 rounded-full text-[10px]">
                                No data
                              </span>
                            </div>
                          )}
                      </div>
                    );
                  })}
            </div>
          </div>
        </div>

        {/* Right Column: Stats */}
        <div className="col-span-12 lg:col-span-4 flex flex-col gap-md">
          {/* Copilot Insight */}
          <div className="glass-panel border border-outline-variant rounded-xl p-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 p-2 opacity-10">
              <span className="material-symbols-outlined text-[64px]">
                psychiatry
              </span>
            </div>
            <div className="flex items-center gap-2 mb-xs">
              <span className="material-symbols-outlined text-primary text-[18px]">
                auto_awesome
              </span>
              <span className="font-label-caps text-label-caps text-primary">
                Copilot Insight
              </span>
            </div>
            <p className="font-body-sm text-body-sm text-on-surface">
              {lateCount === 0
                ? "Great performance! No late arrivals this month. Keep it up!"
                : `You are on track to meet your expected hours for this month. ${lateCount} late arrival${lateCount > 1 ? "s" : ""} noted.`}
            </p>
          </div>

          {/* Monthly Stats */}
          <div className="bg-surface border border-outline-variant rounded-xl p-md flex flex-col gap-sm">
            <h3 className="font-headline-sm text-[18px] font-semibold text-on-surface mb-2">
              {new Date(currentYear, currentMonth).toLocaleDateString("en-US", {
                month: "long",
              })}{" "}
              Summary
            </h3>
            <div className="grid grid-cols-2 gap-sm">
              <div className="border border-outline-variant/50 rounded-lg p-3 bg-surface-container-lowest">
                <span className="font-label-caps text-label-caps text-secondary block mb-1">
                  On Time
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="font-headline-md text-headline-md text-primary leading-none">
                    {onTimeCount}
                  </span>
                  <span className="font-body-sm text-body-sm text-secondary">
                    days
                  </span>
                </div>
              </div>
              <div className="border border-outline-variant/50 rounded-lg p-3 bg-surface-container-lowest">
                <span className="font-label-caps text-label-caps text-secondary block mb-1">
                  Late
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="font-headline-md text-headline-md text-on-error-container leading-none">
                    {lateCount}
                  </span>
                  <span className="font-body-sm text-body-sm text-secondary">
                    {lateCount === 1 ? "day" : "days"}
                  </span>
                </div>
              </div>
              <div className="border border-outline-variant/50 rounded-lg p-3 bg-surface-container-lowest">
                <span className="font-label-caps text-label-caps text-secondary block mb-1">
                  Absent
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="font-headline-md text-headline-md text-on-surface leading-none">
                    {absentCount}
                  </span>
                  <span className="font-body-sm text-body-sm text-secondary">
                    {absentCount === 1 ? "day" : "days"}
                  </span>
                </div>
              </div>
              <div className="border border-outline-variant/50 rounded-lg p-3 bg-surface-container-lowest">
                <span className="font-label-caps text-label-caps text-secondary block mb-1">
                  Total Hrs
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="font-headline-md text-headline-md text-on-surface leading-none">
                    {totalWorkHours}
                  </span>
                  <span className="font-body-sm text-body-sm text-secondary">
                    /{expectedHours}
                  </span>
                </div>
              </div>
            </div>

            {/* Progress bar */}
            <div className="mt-2 flex flex-col gap-1.5">
              <div className="flex justify-between items-center">
                <span className="font-body-sm text-body-sm text-secondary">
                  Monthly Progress
                </span>
                <span className="font-body-sm text-body-sm font-medium text-on-surface">
                  {progressPercent}%
                </span>
              </div>
              <div className="w-full bg-surface-container-highest rounded-full h-1.5 overflow-hidden">
                <div
                  className="bg-primary h-1.5 rounded-full transition-all"
                  style={{ width: `${Math.min(progressPercent, 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Legend */}
          <div className="bg-surface border border-outline-variant rounded-xl p-md">
            <h3 className="font-headline-sm text-[18px] font-semibold text-on-surface mb-3">
              Legend
            </h3>
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-sm">
                <div className="w-4 h-4 rounded bg-primary-container/10 border border-primary/20" />
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  On Time
                </span>
              </div>
              <div className="flex items-center gap-sm">
                <div className="w-4 h-4 rounded bg-error-container/40 border border-error/30" />
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Late
                </span>
              </div>
              <div className="flex items-center gap-sm">
                <div className="w-4 h-4 rounded bg-surface-container border border-outline-variant" />
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Absent / No Data
                </span>
              </div>
              <div className="flex items-center gap-sm">
                <div className="w-4 h-4 rounded bg-surface-container-highest/30 border border-outline-variant/30" />
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Weekend
                </span>
              </div>
              <div className="flex items-center gap-sm">
                <div className="w-4 h-4 rounded ring-1 ring-primary bg-primary-container/5" />
                <span className="font-body-sm text-body-sm text-on-surface-variant">
                  Today
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
