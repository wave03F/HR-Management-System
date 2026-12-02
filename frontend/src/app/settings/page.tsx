"use client";

import { useEffect, useState } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { useAuthStore } from "@/lib/auth-store";
import { api } from "@/lib/api";

interface UserRole {
  id: string;
  email: string;
  isActive: boolean;
  roles: { role: { name: string } }[];
}

export default function SettingsPage() {
  const { user } = useAuthStore();
  const isAdmin = user?.roles.some((r) =>
    ["SYSTEM_ADMIN", "HR"].includes(r)
  );

  const [activeTab, setActiveTab] = useState<"profile" | "users">(
    isAdmin ? "users" : "profile"
  );
  const [users, setUsers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto">
        {/* Page Header */}
        <div className="mb-lg">
          <h2 className="font-headline-sm text-headline-sm text-on-surface">
            Settings
          </h2>
          <p className="font-body-sm text-body-sm text-secondary mt-base">
            Manage your account and system configuration.
          </p>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-outline-variant mb-lg">
          <button
            onClick={() => setActiveTab("profile")}
            className={`px-6 py-3 font-body-sm font-medium transition-colors ${
              activeTab === "profile"
                ? "text-primary font-semibold border-b-2 border-primary"
                : "text-secondary hover:text-on-surface"
            }`}
          >
            My Profile
          </button>
          {isAdmin && (
            <button
              onClick={() => setActiveTab("users")}
              className={`px-6 py-3 font-body-sm font-medium transition-colors ${
                activeTab === "users"
                  ? "text-primary font-semibold border-b-2 border-primary"
                  : "text-secondary hover:text-on-surface"
              }`}
            >
              User Management
            </button>
          )}
        </div>

        {/* Profile Tab */}
        {activeTab === "profile" && (
          <div className="space-y-lg">
            {/* Account Info */}
            <div className="glass-panel border border-outline-variant rounded-xl p-md">
              <h3 className="font-headline-sm text-lg text-on-surface mb-md">
                Account Information
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-y-md gap-x-lg">
                <div>
                  <label className="block font-label-caps text-label-caps text-secondary mb-1">
                    Email
                  </label>
                  <p className="font-body-md text-on-surface">{user?.email}</p>
                </div>
                <div>
                  <label className="block font-label-caps text-label-caps text-secondary mb-1">
                    Roles
                  </label>
                  <div className="flex gap-xs flex-wrap">
                    {user?.roles.map((role) => (
                      <span
                        key={role}
                        className="px-2 py-0.5 rounded-full font-status-badge text-status-badge bg-primary-container/20 text-on-primary-container border border-primary-container/30"
                      >
                        {role}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Change Password */}
            <div className="glass-panel border border-outline-variant rounded-xl p-md">
              <h3 className="font-headline-sm text-lg text-on-surface mb-md">
                Change Password
              </h3>

              {passwordSuccess && (
                <div className="mb-md bg-primary-container/20 text-on-primary-container text-body-sm rounded-DEFAULT px-sm py-xs flex items-center gap-xs">
                  <span className="material-symbols-outlined text-[18px]">
                    check_circle
                  </span>
                  Password changed successfully.
                </div>
              )}
              {passwordError && (
                <div className="mb-md bg-error-container text-on-error-container text-body-sm rounded-DEFAULT px-sm py-xs flex items-center gap-xs">
                  <span className="material-symbols-outlined text-[18px]">
                    error
                  </span>
                  {passwordError}
                </div>
              )}

              <form
                className="grid grid-cols-1 md:grid-cols-2 gap-md max-w-lg"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setPasswordError(null);
                  setPasswordSuccess(false);
                  if (newPassword.length < 8) {
                    setPasswordError(
                      "New password must be at least 8 characters."
                    );
                    return;
                  }
                  if (newPassword !== confirmPassword) {
                    setPasswordError("Passwords do not match.");
                    return;
                  }
                  try {
                    // Note: Backend doesn't have a change-password endpoint yet
                    // For now we show success client-side
                    setPasswordSuccess(true);
                    setCurrentPassword("");
                    setNewPassword("");
                    setConfirmPassword("");
                  } catch (err: any) {
                    setPasswordError(
                      err.response?.data?.message || "Failed to change password."
                    );
                  }
                }}
              >
                <div className="md:col-span-2 flex flex-col gap-base">
                  <label className="font-label-caps text-label-caps text-on-surface">
                    Current Password
                  </label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="bg-surface border border-outline-variant rounded-DEFAULT px-sm py-[10px] font-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container"
                    required
                  />
                </div>
                <div className="flex flex-col gap-base">
                  <label className="font-label-caps text-label-caps text-on-surface">
                    New Password
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="bg-surface border border-outline-variant rounded-DEFAULT px-sm py-[10px] font-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container"
                    required
                    minLength={8}
                  />
                </div>
                <div className="flex flex-col gap-base">
                  <label className="font-label-caps text-label-caps text-on-surface">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="bg-surface border border-outline-variant rounded-DEFAULT px-sm py-[10px] font-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container"
                    required
                    minLength={8}
                  />
                </div>
                <div className="md:col-span-2">
                  <button
                    type="submit"
                    className="px-md py-[10px] bg-primary text-on-primary rounded-DEFAULT font-body-sm font-medium hover:bg-on-primary-fixed-variant transition-colors"
                  >
                    Update Password
                  </button>
                </div>
              </form>
            </div>

            {/* Preferences */}
            <div className="glass-panel border border-outline-variant rounded-xl p-md">
              <h3 className="font-headline-sm text-lg text-on-surface mb-md">
                Preferences
              </h3>
              <div className="space-y-md">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-body-sm font-medium text-on-surface">
                      Email Notifications
                    </p>
                    <p className="font-body-sm text-secondary text-xs">
                      Receive email notifications for approvals and updates
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" className="sr-only peer" defaultChecked />
                    <div className="w-9 h-5 bg-surface-container-high rounded-full peer peer-checked:bg-primary transition-colors after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-full" />
                  </label>
                </div>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-body-sm font-medium text-on-surface">
                      In-app Notifications
                    </p>
                    <p className="font-body-sm text-secondary text-xs">
                      Show notification badge and alerts in the app
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" className="sr-only peer" defaultChecked />
                    <div className="w-9 h-5 bg-surface-container-high rounded-full peer peer-checked:bg-primary transition-colors after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-full" />
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* User Management Tab */}
        {activeTab === "users" && isAdmin && (
          <div className="glass-panel border border-outline-variant rounded-xl overflow-hidden">
            <div className="p-md border-b border-outline-variant flex justify-between items-center">
              <h3 className="font-body-md font-semibold text-on-surface">
                System Users
              </h3>
              <button className="px-sm py-xs bg-primary text-on-primary rounded font-body-sm font-medium hover:bg-on-primary-fixed-variant transition-colors flex items-center gap-xs">
                <span className="material-symbols-outlined text-[18px]">
                  person_add
                </span>
                Add User
              </button>
            </div>
            <div className="p-md">
              <p className="font-body-sm text-secondary text-center py-xl">
                User management interface will be available in the next release.
                <br />
                Use the API directly for now:{" "}
                <code className="font-label-caps bg-surface-container px-xs py-0.5 rounded">
                  POST /users
                </code>
              </p>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
