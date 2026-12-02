"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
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
  positionTitle?: string;
  departmentId?: string;
  status: string;
  hireDate: string;
  department?: { id: string; name: string; code: string };
}

interface PaginatedResponse {
  data: Employee[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

const STATUS_STYLES: Record<string, string> = {
  ACTIVE:
    "bg-primary-container/20 text-on-primary-container border-primary-container/30",
  PENDING:
    "bg-surface-variant text-on-surface-variant border-outline-variant",
  SUSPENDED:
    "bg-tertiary-container/30 text-on-tertiary-container border-tertiary-container/40",
  TERMINATED:
    "bg-error-container/30 text-on-error-container border-error-container/40",
};

const AVATAR_COLORS = [
  "bg-primary-container text-on-primary-container",
  "bg-tertiary-container text-on-tertiary-container",
  "bg-secondary-container text-on-secondary-container",
  "bg-error-container text-on-error-container",
];

function getInitials(firstName: string, lastName: string) {
  return `${firstName[0] || ""}${lastName[0] || ""}`.toUpperCase();
}

function getAvatarColor(name: string) {
  const hash = name.split("").reduce((a, b) => a + b.charCodeAt(0), 0);
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export default function EmployeesPage() {
  const router = useRouter();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, limit: 20, totalPages: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [department, setDepartment] = useState("");
  const [page, setPage] = useState(1);

  const fetchEmployees = useCallback(async () => {
    setIsLoading(true);
    try {
      const params: Record<string, any> = { page, limit: 20 };
      if (search) params.search = search;
      if (status) params.status = status;
      if (department) params.departmentId = department;

      const res = await api.get<PaginatedResponse>("/employees", { params });
      setEmployees(res.data.data);
      setMeta(res.data.meta);
    } catch (err) {
      console.error("Failed to fetch employees:", err);
    } finally {
      setIsLoading(false);
    }
  }, [page, search, status, department]);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  // Debounced search
  const [searchInput, setSearchInput] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const handleStatusChange = (value: string) => {
    setStatus(value);
    setPage(1);
  };

  const renderPagination = () => {
    const pages = [];
    for (let i = 1; i <= Math.min(meta.totalPages, 5); i++) {
      pages.push(i);
    }
    return pages;
  };

  return (
    <AppLayout>
      {/* Header Actions */}
      <div className="flex items-center justify-between mb-md">
        <div>
          <h2 className="font-headline-sm text-headline-sm text-on-surface mb-1">
            Employee Directory
          </h2>
          <p className="font-body-sm text-body-sm text-secondary">
            Manage and view all employee records within the organization.
          </p>
        </div>
        <button
          onClick={() => router.push("/employees")}
          className="bg-primary text-on-primary hover:bg-on-primary-fixed-variant transition-colors px-4 py-2 rounded flex items-center gap-2 font-medium text-sm shadow-sm active:scale-[0.98]"
        >
          <span className="material-symbols-outlined text-[18px]">
            person_add
          </span>
          Add Employee
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-sm mb-md p-sm bg-surface-container-lowest border border-outline-variant rounded-lg">
        {/* Search */}
        <div className="relative flex-1 min-w-[250px]">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-secondary text-[20px]">
            search
          </span>
          <input
            className="w-full bg-surface pl-10 pr-4 py-1.5 rounded border border-outline-variant focus:border-primary focus:ring-1 focus:ring-primary text-sm outline-none transition-all"
            placeholder="Filter by name, code, or email..."
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
        </div>

        {/* Status Dropdown */}
        <div className="relative">
          <select
            className="appearance-none bg-surface border border-outline-variant text-on-surface text-sm rounded pl-3 pr-8 py-1.5 focus:border-primary focus:ring-1 focus:ring-primary outline-none cursor-pointer hover:bg-surface-container-low transition-colors"
            value={status}
            onChange={(e) => handleStatusChange(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="PENDING">Pending</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="TERMINATED">Terminated</option>
          </select>
          <span className="material-symbols-outlined absolute right-2 top-1/2 -translate-y-1/2 text-secondary pointer-events-none text-[20px]">
            arrow_drop_down
          </span>
        </div>

        {/* Refresh */}
        <button
          onClick={fetchEmployees}
          className="p-1.5 rounded border border-outline-variant text-secondary hover:text-on-surface hover:bg-surface-container transition-colors"
          title="Refresh"
        >
          <span className="material-symbols-outlined text-[20px]">refresh</span>
        </button>
      </div>

      {/* Data Table */}
      <div className="bg-surface-container-lowest border border-outline-variant rounded-lg overflow-x-auto shadow-sm">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-surface-container-low border-b border-outline-variant font-label-caps text-label-caps text-secondary">
              <th className="py-2 px-4 w-10 text-center">
                <input
                  className="rounded border-outline-variant text-primary focus:ring-primary"
                  type="checkbox"
                />
              </th>
              <th className="py-2 px-4 font-medium uppercase tracking-wider">
                Employee
              </th>
              <th className="py-2 px-4 font-medium uppercase tracking-wider">
                Code
              </th>
              <th className="py-2 px-4 font-medium uppercase tracking-wider">
                Position
              </th>
              <th className="py-2 px-4 font-medium uppercase tracking-wider">
                Department
              </th>
              <th className="py-2 px-4 font-medium uppercase tracking-wider">
                Status
              </th>
              <th className="py-2 px-4 font-medium uppercase tracking-wider">
                Hire Date
              </th>
              <th className="py-2 px-4 w-12 text-center" />
            </tr>
          </thead>
          <tbody className="font-body-sm text-body-sm divide-y divide-outline-variant/50">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-secondary">
                  <div className="flex flex-col items-center gap-xs">
                    <svg
                      className="animate-spin h-6 w-6 text-primary"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                      />
                    </svg>
                    <span>Loading employees...</span>
                  </div>
                </td>
              </tr>
            ) : employees.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-secondary">
                  <div className="flex flex-col items-center gap-xs">
                    <span className="material-symbols-outlined text-[36px] text-outline">
                      person_off
                    </span>
                    <span>No employees found</span>
                  </div>
                </td>
              </tr>
            ) : (
              employees.map((emp) => (
                <tr
                  key={emp.id}
                  className="hover:bg-primary-container/5 transition-all h-[40px] group cursor-pointer stagger-item"
                  onClick={() => router.push(`/employees/${emp.id}`)}
                >
                  <td className="py-2 px-4 text-center">
                    <input
                      className="rounded border-outline-variant text-primary focus:ring-primary"
                      type="checkbox"
                    />
                  </td>
                  <td className="py-2 px-4">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs ${getAvatarColor(emp.firstName + emp.lastName)}`}
                      >
                        {getInitials(emp.firstName, emp.lastName)}
                      </div>
                      <div className="flex flex-col">
                        <span className="font-medium text-on-surface leading-tight">
                          {emp.firstName} {emp.lastName}
                        </span>
                        {emp.email && (
                          <span className="text-xs text-secondary leading-tight">
                            {emp.email}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="py-2 px-4 text-on-surface-variant font-label-caps text-label-caps">
                    {emp.employeeCode}
                  </td>
                  <td className="py-2 px-4 text-on-surface-variant">
                    {emp.positionTitle || "-"}
                  </td>
                  <td className="py-2 px-4 text-on-surface-variant">
                    {emp.department?.name || "-"}
                  </td>
                  <td className="py-2 px-4">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full font-status-badge text-status-badge border ${STATUS_STYLES[emp.status] || STATUS_STYLES.PENDING}`}
                    >
                      {emp.status}
                    </span>
                  </td>
                  <td className="py-2 px-4 text-secondary">
                    {new Date(emp.hireDate).toLocaleDateString("th-TH", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </td>
                  <td className="py-2 px-4 text-right">
                    <button className="opacity-0 group-hover:opacity-100 text-secondary hover:text-primary transition-all p-1 rounded hover:bg-surface-container">
                      <span className="material-symbols-outlined text-[18px]">
                        more_vert
                      </span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Pagination Footer */}
        {!isLoading && meta.total > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-outline-variant bg-surface-container-lowest font-body-sm text-body-sm text-secondary">
            <div>
              Showing {(meta.page - 1) * meta.limit + 1} to{" "}
              {Math.min(meta.page * meta.limit, meta.total)} of {meta.total}{" "}
              employees
            </div>
            <div className="flex gap-1">
              <button
                className="p-1 rounded border border-outline-variant hover:bg-surface-container disabled:opacity-50"
                disabled={meta.page <= 1}
                onClick={() => setPage(page - 1)}
              >
                <span className="material-symbols-outlined text-[18px]">
                  chevron_left
                </span>
              </button>
              {renderPagination().map((p) => (
                <button
                  key={p}
                  className={`px-2.5 py-1 rounded border border-outline-variant ${
                    p === meta.page
                      ? "bg-surface-container-high text-on-surface font-medium"
                      : "hover:bg-surface-container"
                  }`}
                  onClick={() => setPage(p)}
                >
                  {p}
                </button>
              ))}
              {meta.totalPages > 5 && (
                <span className="px-1 py-1">...</span>
              )}
              <button
                className="p-1 rounded border border-outline-variant hover:bg-surface-container disabled:opacity-50"
                disabled={meta.page >= meta.totalPages}
                onClick={() => setPage(page + 1)}
              >
                <span className="material-symbols-outlined text-[18px]">
                  chevron_right
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
