"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AppLayout } from "@/components/layout/app-layout";
import { api } from "@/lib/api";

interface Employee {
  id: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  firstNameTh?: string;
  lastNameTh?: string;
  email?: string;
  phone?: string;
  nationalId?: string;
  dateOfBirth?: string;
  gender?: string;
  address?: string;
  hireDate: string;
  terminationDate?: string;
  status: string;
  positionTitle?: string;
  departmentId?: string;
  managerId?: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  department?: { id: string; name: string; code: string };
  manager?: { id: string; firstName: string; lastName: string; employeeCode: string };
}

interface HistoryEntry {
  id: string;
  fieldName: string;
  oldValue?: string;
  newValue?: string;
  effectiveDate: string;
  changedBy: string;
  changeReason?: string;
  version: number;
  createdAt: string;
}

const STATUS_STYLES: Record<string, string> = {
  ACTIVE: "bg-primary/10 text-primary",
  PENDING: "bg-surface-variant text-on-surface-variant",
  SUSPENDED: "bg-tertiary-container/30 text-on-tertiary-container",
  TERMINATED: "bg-error-container/30 text-on-error-container",
};

const AVATAR_COLORS = [
  "bg-primary-container text-on-primary-container",
  "bg-tertiary-container text-on-tertiary-container",
  "bg-secondary-container text-on-secondary-container",
];

function getAvatarColor(name: string) {
  const hash = name.split("").reduce((a, b) => a + b.charCodeAt(0), 0);
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

type Tab = "general" | "history" | "files";

export default function EmployeeDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [employee, setEmployee] = useState<Employee | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>("general");
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    const fetchEmployee = async () => {
      try {
        const res = await api.get(`/employees/${id}`);
        setEmployee(res.data);
      } catch (err: any) {
        if (err.response?.status === 404) {
          router.replace("/employees");
        }
      } finally {
        setIsLoading(false);
      }
    };
    fetchEmployee();
  }, [id, router]);

  useEffect(() => {
    if (activeTab === "history" && history.length === 0) {
      const fetchHistory = async () => {
        setHistoryLoading(true);
        try {
          const res = await api.get(`/employees/${id}/history?limit=50`);
          setHistory(res.data.data || []);
        } catch {
          // ignore
        } finally {
          setHistoryLoading(false);
        }
      };
      fetchHistory();
    }
  }, [activeTab, id, history.length]);

  if (isLoading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center h-64">
          <svg
            className="animate-spin h-8 w-8 text-primary"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        </div>
      </AppLayout>
    );
  }

  if (!employee) {
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center h-64 text-secondary gap-xs">
          <span className="material-symbols-outlined text-[48px]">person_off</span>
          <p>Employee not found</p>
        </div>
      </AppLayout>
    );
  }

  const initials = `${employee.firstName[0]}${employee.lastName[0]}`.toUpperCase();

  return (
    <AppLayout>
      {/* Back button */}
      <button
        onClick={() => router.push("/employees")}
        className="flex items-center gap-xs text-secondary hover:text-on-surface transition-colors mb-md font-body-sm"
      >
        <span className="material-symbols-outlined text-[18px]">arrow_back</span>
        Back to Directory
      </button>

      <div className="max-w-7xl mx-auto flex flex-col lg:flex-row gap-lg">
        {/* Left Column: Profile Card */}
        <div className="w-full lg:w-1/3 space-y-6">
          <div className="glass-panel card-interactive border border-outline-variant rounded-xl p-md flex flex-col items-center text-center">
            {/* Avatar */}
            <div className="relative w-32 h-32 mb-4">
              <div
                className={`w-full h-full rounded-full border-4 border-surface shadow-sm flex items-center justify-center text-3xl font-bold ${getAvatarColor(employee.firstName + employee.lastName)}`}
              >
                {initials}
              </div>
              {employee.status === "ACTIVE" && (
                <span className="absolute bottom-1 right-1 w-4 h-4 bg-primary rounded-full border-2 border-surface" />
              )}
            </div>

            <h2 className="font-headline-sm text-headline-sm text-on-surface mb-1">
              {employee.firstName} {employee.lastName}
            </h2>
            {employee.firstNameTh && (
              <p className="font-body-sm text-secondary mb-1">
                {employee.firstNameTh} {employee.lastNameTh}
              </p>
            )}
            <p className="font-body-md text-body-md text-secondary mb-4">
              {employee.positionTitle || "No position assigned"}
            </p>
            <span
              className={`px-3 py-1 font-status-badge text-status-badge rounded-full mb-6 ${STATUS_STYLES[employee.status] || STATUS_STYLES.PENDING}`}
            >
              {employee.status}
            </span>

            {/* Contact Info */}
            <div className="w-full space-y-3 text-left">
              {employee.email && (
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-secondary text-sm">mail</span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    {employee.email}
                  </span>
                </div>
              )}
              {employee.phone && (
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-secondary text-sm">phone</span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    {employee.phone}
                  </span>
                </div>
              )}
              {employee.address && (
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-secondary text-sm">location_on</span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    {employee.address}
                  </span>
                </div>
              )}
              {employee.department && (
                <div className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-secondary text-sm">corporate_fare</span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    {employee.department.name}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-3">
                <span className="material-symbols-outlined text-secondary text-sm">badge</span>
                <span className="font-label-caps text-label-caps text-on-surface-variant">
                  {employee.employeeCode}
                </span>
              </div>
            </div>
          </div>

          {/* Manager Card */}
          {employee.manager && (
            <div className="glass-panel border border-outline-variant rounded-xl p-md">
              <h3 className="font-label-caps text-label-caps text-secondary mb-4">
                Direct Manager
              </h3>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-tertiary-container text-on-tertiary-container flex items-center justify-center font-bold text-sm">
                  {employee.manager.firstName[0]}
                  {employee.manager.lastName[0]}
                </div>
                <div>
                  <p className="font-body-sm text-body-sm font-semibold text-on-surface">
                    {employee.manager.firstName} {employee.manager.lastName}
                  </p>
                  <p className="font-body-sm text-body-sm text-secondary text-xs">
                    {employee.manager.employeeCode}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Tabs & Content */}
        <div className="w-full lg:w-2/3 flex flex-col">
          {/* Tab Navigation */}
          <div className="flex border-b border-outline-variant mb-6">
            <button
              onClick={() => setActiveTab("general")}
              className={`px-6 py-3 font-body-sm text-body-sm font-medium transition-colors ${
                activeTab === "general"
                  ? "text-primary font-semibold border-b-2 border-primary"
                  : "text-secondary hover:text-on-surface"
              }`}
            >
              General Information
            </button>
            <button
              onClick={() => setActiveTab("history")}
              className={`px-6 py-3 font-body-sm text-body-sm font-medium transition-colors ${
                activeTab === "history"
                  ? "text-primary font-semibold border-b-2 border-primary"
                  : "text-secondary hover:text-on-surface"
              }`}
            >
              Employment History
            </button>
            <button
              onClick={() => setActiveTab("files")}
              className={`px-6 py-3 font-body-sm text-body-sm font-medium transition-colors ${
                activeTab === "files"
                  ? "text-primary font-semibold border-b-2 border-primary"
                  : "text-secondary hover:text-on-surface"
              }`}
            >
              Files
            </button>
          </div>

          {/* Tab Content */}
          {activeTab === "general" && (
            <div className="space-y-6">
              {/* Personal Details */}
              <div className="glass-panel border border-outline-variant rounded-xl p-md">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="font-headline-sm text-headline-sm text-on-surface text-lg">
                    Personal Details
                  </h3>
                  <button
                    onClick={() => alert("Edit mode will be available in the next release.")}
                    className="text-secondary hover:text-primary transition-colors"
                  >
                    <span className="material-symbols-outlined">edit</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-y-6 gap-x-8">
                  <div>
                    <label className="block font-label-caps text-label-caps text-secondary mb-1">
                      Full Name
                    </label>
                    <p className="font-body-md text-body-md text-on-surface">
                      {employee.firstName} {employee.lastName}
                    </p>
                  </div>
                  {employee.firstNameTh && (
                    <div>
                      <label className="block font-label-caps text-label-caps text-secondary mb-1">
                        Thai Name
                      </label>
                      <p className="font-body-md text-body-md text-on-surface">
                        {employee.firstNameTh} {employee.lastNameTh}
                      </p>
                    </div>
                  )}
                  {employee.dateOfBirth && (
                    <div>
                      <label className="block font-label-caps text-label-caps text-secondary mb-1">
                        Date of Birth
                      </label>
                      <p className="font-body-md text-body-md text-on-surface">
                        {new Date(employee.dateOfBirth).toLocaleDateString("en-US", {
                          month: "long",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  )}
                  {employee.gender && (
                    <div>
                      <label className="block font-label-caps text-label-caps text-secondary mb-1">
                        Gender
                      </label>
                      <p className="font-body-md text-body-md text-on-surface">
                        {employee.gender}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Employment Details */}
              <div className="glass-panel border border-outline-variant rounded-xl p-md">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="font-headline-sm text-headline-sm text-on-surface text-lg">
                    Employment Details
                  </h3>
                  <button
                    onClick={() => alert("Edit mode will be available in the next release.")}
                    className="text-secondary hover:text-primary transition-colors"
                  >
                    <span className="material-symbols-outlined">edit</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-y-6 gap-x-8">
                  <div>
                    <label className="block font-label-caps text-label-caps text-secondary mb-1">
                      Employee Code
                    </label>
                    <p className="font-body-md text-body-md text-on-surface">
                      {employee.employeeCode}
                    </p>
                  </div>
                  <div>
                    <label className="block font-label-caps text-label-caps text-secondary mb-1">
                      Position
                    </label>
                    <p className="font-body-md text-body-md text-on-surface">
                      {employee.positionTitle || "—"}
                    </p>
                  </div>
                  <div>
                    <label className="block font-label-caps text-label-caps text-secondary mb-1">
                      Department
                    </label>
                    <p className="font-body-md text-body-md text-on-surface">
                      {employee.department?.name || "—"}
                    </p>
                  </div>
                  <div>
                    <label className="block font-label-caps text-label-caps text-secondary mb-1">
                      Hire Date
                    </label>
                    <p className="font-body-md text-body-md text-on-surface">
                      {new Date(employee.hireDate).toLocaleDateString("en-US", {
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  {employee.terminationDate && (
                    <div>
                      <label className="block font-label-caps text-label-caps text-secondary mb-1">
                        Termination Date
                      </label>
                      <p className="font-body-md text-body-md text-on-surface">
                        {new Date(employee.terminationDate).toLocaleDateString("en-US", {
                          month: "long",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                  )}
                  <div>
                    <label className="block font-label-caps text-label-caps text-secondary mb-1">
                      Status
                    </label>
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full font-status-badge text-status-badge ${STATUS_STYLES[employee.status] || STATUS_STYLES.PENDING}`}
                    >
                      {employee.status}
                    </span>
                  </div>
                </div>
              </div>

              {/* Metadata */}
              <div className="glass-panel border border-outline-variant rounded-xl p-md">
                <h3 className="font-headline-sm text-headline-sm text-on-surface text-lg mb-4">
                  Record Info
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-8">
                  <div>
                    <label className="block font-label-caps text-label-caps text-secondary mb-1">
                      Version
                    </label>
                    <p className="font-body-sm text-body-sm text-on-surface-variant">
                      v{employee.version}
                    </p>
                  </div>
                  <div>
                    <label className="block font-label-caps text-label-caps text-secondary mb-1">
                      Last Updated
                    </label>
                    <p className="font-body-sm text-body-sm text-on-surface-variant">
                      {new Date(employee.updatedAt).toLocaleString("en-US")}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "history" && (
            <div className="glass-panel border border-outline-variant rounded-xl p-md">
              <h3 className="font-headline-sm text-headline-sm text-on-surface text-lg mb-4">
                Change History
              </h3>
              {historyLoading ? (
                <div className="flex items-center justify-center py-12 text-secondary">
                  <svg
                    className="animate-spin h-6 w-6 text-primary"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                </div>
              ) : history.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-secondary gap-xs">
                  <span className="material-symbols-outlined text-[36px] text-outline">
                    history
                  </span>
                  <span className="font-body-sm">No change history</span>
                </div>
              ) : (
                <div className="space-y-1">
                  {history.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-start gap-sm p-sm rounded-lg hover:bg-surface-container-low transition-colors border-b border-outline-variant/50 last:border-0"
                    >
                      <div className="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center shrink-0 mt-0.5">
                        <span className="material-symbols-outlined text-secondary text-[16px]">
                          edit_note
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-body-sm text-on-surface">
                          <strong className="capitalize">{entry.fieldName.replace(/([A-Z])/g, " $1").trim()}</strong>{" "}
                          changed
                          {entry.oldValue && (
                            <> from <span className="text-secondary line-through">{entry.oldValue}</span></>
                          )}
                          {entry.newValue && (
                            <> to <span className="text-primary font-medium">{entry.newValue}</span></>
                          )}
                        </p>
                        {entry.changeReason && (
                          <p className="font-body-sm text-secondary text-xs mt-0.5">
                            Reason: {entry.changeReason}
                          </p>
                        )}
                        <p className="font-label-caps text-label-caps text-secondary text-[10px] mt-1">
                          {new Date(entry.effectiveDate).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                          })}{" "}
                          • v{entry.version}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "files" && (
            <div className="glass-panel border border-outline-variant rounded-xl p-md">
              <h3 className="font-headline-sm text-headline-sm text-on-surface text-lg mb-4">
                Attached Files
              </h3>
              <div className="flex flex-col items-center justify-center py-12 text-secondary gap-xs">
                <span className="material-symbols-outlined text-[36px] text-outline">
                  folder_open
                </span>
                <span className="font-body-sm">No files attached to this employee</span>
                <button className="mt-md px-4 py-2 bg-primary text-on-primary rounded font-body-sm font-medium hover:bg-on-primary-fixed-variant transition-colors">
                  Upload File
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
