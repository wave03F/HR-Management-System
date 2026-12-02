"use client";

import { useEffect, useState, useRef, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AppLayout } from "@/components/layout/app-layout";
import { api } from "@/lib/api";

interface LeaveType {
  id: string;
  code: string;
  name: string;
  allowHalfDay: boolean;
  requiresDocument: boolean;
  minDaysForDoc?: number;
}

export default function LeaveRequestPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [leaveTypes, setLeaveTypes] = useState<LeaveType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Form state
  const [leaveTypeId, setLeaveTypeId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [isHalfDay, setIsHalfDay] = useState(false);
  const [halfDayPeriod, setHalfDayPeriod] = useState<string>("");
  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const fetchLeaveTypes = async () => {
      try {
        const res = await api.get("/leave/types");
        setLeaveTypes(res.data || []);
      } catch {
        // ignore
      } finally {
        setIsLoading(false);
      }
    };
    fetchLeaveTypes();
  }, []);

  const selectedType = leaveTypes.find((t) => t.id === leaveTypeId);

  const handleFileChange = (newFiles: FileList | null) => {
    if (!newFiles) return;
    const validFiles = Array.from(newFiles).filter((f) => {
      const validTypes = [
        "application/pdf",
        "image/jpeg",
        "image/png",
        "image/jpg",
      ];
      return validTypes.includes(f.type) && f.size <= 10 * 1024 * 1024;
    });
    setFiles((prev) => [...prev, ...validFiles]);
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    handleFileChange(e.dataTransfer.files);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!leaveTypeId || !startDate || !endDate) {
      setError("Please fill in all required fields.");
      return;
    }

    if (new Date(endDate) < new Date(startDate)) {
      setError("End date must be after start date.");
      return;
    }

    if (isHalfDay && !halfDayPeriod) {
      setError("Please select morning or afternoon for half-day leave.");
      return;
    }

    setIsSubmitting(true);

    try {
      // Step 1: Create leave request as draft
      const createRes = await api.post("/leave/requests", {
        leaveTypeId,
        startDate,
        endDate,
        isHalfDay,
        halfDayPeriod: isHalfDay ? halfDayPeriod : undefined,
        reason: reason || undefined,
      });

      const requestId = createRes.data.id;

      // Step 2: Upload files if any
      if (files.length > 0) {
        for (const file of files) {
          const formData = new FormData();
          formData.append("file", file);
          formData.append("resourceType", "LEAVE_REQUEST");
          formData.append("resourceId", requestId);
          await api.post("/files/upload", formData, {
            headers: { "Content-Type": "multipart/form-data" },
          });
        }
      }

      // Step 3: Submit for approval
      await api.post(`/leave/requests/${requestId}/submit`);

      setSuccess(true);
      setTimeout(() => {
        router.push("/leave");
      }, 2000);
    } catch (err: any) {
      const msg =
        err.response?.data?.message || "Failed to submit leave request.";
      setError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (success) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="glass-panel border border-outline-variant rounded-xl p-xl max-w-md w-full text-center flex flex-col items-center gap-md">
            <div className="w-16 h-16 rounded-full bg-primary-container/20 flex items-center justify-center">
              <span className="material-symbols-outlined text-primary text-[36px]">
                check_circle
              </span>
            </div>
            <h2 className="font-headline-sm text-headline-sm text-on-surface">
              Request Submitted!
            </h2>
            <p className="font-body-md text-on-surface-variant">
              Your leave request has been submitted for approval. Redirecting...
            </p>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      {/* Back button */}
      <button
        onClick={() => router.push("/leave")}
        className="flex items-center gap-xs text-secondary hover:text-on-surface transition-colors mb-md font-body-sm"
      >
        <span className="material-symbols-outlined text-[18px]">
          arrow_back
        </span>
        Back to Leave
      </button>

      {/* Form Container */}
      <div className="max-w-2xl mx-auto">
        <div className="glass-panel border border-outline-variant rounded-xl overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between p-md border-b border-outline-variant/30 bg-surface/50">
            <div className="flex items-center gap-sm">
              <div className="w-10 h-10 rounded-DEFAULT bg-primary-container flex items-center justify-center">
                <span className="material-symbols-outlined text-on-primary-container text-[20px]">
                  calendar_today
                </span>
              </div>
              <div>
                <h1 className="font-headline-sm text-headline-sm text-on-surface">
                  Request Leave
                </h1>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  Submit your time off request for approval.
                </p>
              </div>
            </div>
          </div>

          {/* Form Body */}
          <form
            className="p-md flex flex-col gap-lg bg-surface-container-lowest"
            onSubmit={handleSubmit}
          >
            {/* Error */}
            {error && (
              <div className="bg-error-container text-on-error-container text-body-sm font-body-sm rounded-DEFAULT px-sm py-xs flex items-center gap-xs">
                <span className="material-symbols-outlined text-[18px]">
                  error
                </span>
                <span>{error}</span>
              </div>
            )}

            {/* Bento Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-md">
              {/* Leave Type */}
              <div className="flex flex-col gap-base col-span-1 md:col-span-2">
                <label
                  className="font-label-caps text-label-caps text-on-surface"
                  htmlFor="leave_type"
                >
                  Leave Type
                </label>
                <div className="relative">
                  <select
                    className="w-full appearance-none bg-surface border border-outline-variant rounded-DEFAULT px-sm py-[10px] font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container cursor-pointer transition-shadow"
                    id="leave_type"
                    value={leaveTypeId}
                    onChange={(e) => setLeaveTypeId(e.target.value)}
                    disabled={isLoading}
                    required
                  >
                    <option disabled value="">
                      Select a leave type
                    </option>
                    {leaveTypes.map((lt) => (
                      <option key={lt.id} value={lt.id}>
                        {lt.name}
                      </option>
                    ))}
                  </select>
                  <span className="material-symbols-outlined absolute right-sm top-1/2 -translate-y-1/2 pointer-events-none text-on-surface-variant">
                    expand_more
                  </span>
                </div>
              </div>

              {/* Start Date */}
              <div className="flex flex-col gap-base">
                <label
                  className="font-label-caps text-label-caps text-on-surface"
                  htmlFor="start_date"
                >
                  Start Date
                </label>
                <div className="relative">
                  <input
                    className="w-full bg-surface border border-outline-variant rounded-DEFAULT px-sm py-[10px] font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container transition-shadow"
                    id="start_date"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    required
                    disabled={isSubmitting}
                  />
                  <span className="material-symbols-outlined absolute right-sm top-1/2 -translate-y-1/2 pointer-events-none text-on-surface-variant">
                    calendar_today
                  </span>
                </div>
              </div>

              {/* End Date */}
              <div className="flex flex-col gap-base">
                <label
                  className="font-label-caps text-label-caps text-on-surface"
                  htmlFor="end_date"
                >
                  End Date
                </label>
                <div className="relative">
                  <input
                    className="w-full bg-surface border border-outline-variant rounded-DEFAULT px-sm py-[10px] font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container transition-shadow"
                    id="end_date"
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    min={startDate}
                    required
                    disabled={isSubmitting}
                  />
                  <span className="material-symbols-outlined absolute right-sm top-1/2 -translate-y-1/2 pointer-events-none text-on-surface-variant">
                    event
                  </span>
                </div>
              </div>

              {/* Half Day Option */}
              {selectedType?.allowHalfDay && (
                <div className="flex flex-col gap-base col-span-1 md:col-span-2">
                  <div className="flex items-center gap-sm">
                    <input
                      type="checkbox"
                      id="half_day"
                      checked={isHalfDay}
                      onChange={(e) => {
                        setIsHalfDay(e.target.checked);
                        if (!e.target.checked) setHalfDayPeriod("");
                      }}
                      className="rounded border-outline-variant text-primary focus:ring-primary"
                      disabled={isSubmitting}
                    />
                    <label
                      htmlFor="half_day"
                      className="font-body-sm text-body-sm text-on-surface cursor-pointer"
                    >
                      Half-day leave
                    </label>
                  </div>
                  {isHalfDay && (
                    <div className="flex gap-md ml-lg">
                      <label className="flex items-center gap-xs cursor-pointer">
                        <input
                          type="radio"
                          name="halfDayPeriod"
                          value="MORNING"
                          checked={halfDayPeriod === "MORNING"}
                          onChange={(e) => setHalfDayPeriod(e.target.value)}
                          className="text-primary focus:ring-primary"
                        />
                        <span className="font-body-sm text-on-surface">
                          Morning
                        </span>
                      </label>
                      <label className="flex items-center gap-xs cursor-pointer">
                        <input
                          type="radio"
                          name="halfDayPeriod"
                          value="AFTERNOON"
                          checked={halfDayPeriod === "AFTERNOON"}
                          onChange={(e) => setHalfDayPeriod(e.target.value)}
                          className="text-primary focus:ring-primary"
                        />
                        <span className="font-body-sm text-on-surface">
                          Afternoon
                        </span>
                      </label>
                    </div>
                  )}
                </div>
              )}

              {/* Reason */}
              <div className="flex flex-col gap-base col-span-1 md:col-span-2">
                <label
                  className="font-label-caps text-label-caps text-on-surface flex justify-between"
                  htmlFor="reason"
                >
                  Reason{" "}
                  <span className="text-on-surface-variant font-normal normal-case">
                    Optional
                  </span>
                </label>
                <textarea
                  className="w-full bg-surface border border-outline-variant rounded-DEFAULT px-sm py-sm font-body-md text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container resize-none transition-shadow"
                  id="reason"
                  placeholder="Briefly describe the reason for your leave..."
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  disabled={isSubmitting}
                />
              </div>

              {/* File Upload Dropzone */}
              <div className="flex flex-col gap-base col-span-1 md:col-span-2">
                <label className="font-label-caps text-label-caps text-on-surface">
                  Supporting Documents
                  {selectedType?.requiresDocument && (
                    <span className="text-error ml-xs normal-case font-normal">
                      Required for {selectedType.minDaysForDoc}+ days
                    </span>
                  )}
                </label>
                <div
                  className={`border-2 border-dashed rounded-lg p-lg flex flex-col items-center justify-center text-center cursor-pointer group transition-colors ${
                    isDragging
                      ? "border-primary bg-surface-container-high"
                      : "border-outline-variant bg-surface hover:bg-surface-container"
                  }`}
                  onClick={() => fileInputRef.current?.click()}
                  onDragEnter={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                  }}
                  onDrop={handleDrop}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    accept=".pdf,.jpg,.jpeg,.png"
                    multiple
                    onChange={(e) => handleFileChange(e.target.files)}
                  />
                  <div className="w-12 h-12 rounded-full bg-surface-variant flex items-center justify-center mb-sm group-hover:scale-110 transition-transform">
                    <span className="material-symbols-outlined text-secondary text-[24px]">
                      cloud_upload
                    </span>
                  </div>
                  <p className="font-body-md text-body-md text-on-surface mb-xs">
                    Click to upload or drag and drop
                  </p>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    Medical certificates or related documents (PDF, JPG, PNG)
                  </p>
                </div>

                {/* File List */}
                {files.length > 0 && (
                  <div className="flex flex-col gap-xs mt-xs">
                    {files.map((file, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between px-sm py-xs bg-surface border border-outline-variant rounded-DEFAULT"
                      >
                        <div className="flex items-center gap-xs min-w-0">
                          <span className="material-symbols-outlined text-secondary text-[18px]">
                            description
                          </span>
                          <span className="font-body-sm text-on-surface truncate">
                            {file.name}
                          </span>
                          <span className="font-label-caps text-secondary text-[10px] shrink-0">
                            {(file.size / 1024).toFixed(0)} KB
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFile(idx)}
                          className="text-secondary hover:text-error transition-colors shrink-0"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            close
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex justify-end gap-sm pt-sm border-t border-outline-variant/30">
              <button
                type="button"
                onClick={() => router.push("/leave")}
                className="px-md py-[10px] rounded-DEFAULT border border-outline text-on-surface font-body-md hover:bg-surface-variant transition-colors"
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-md py-[10px] rounded-DEFAULT bg-primary text-on-primary font-body-md hover:bg-primary/90 transition-colors shadow-sm disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-xs"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <svg
                      className="animate-spin h-4 w-4"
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
                    Submitting...
                  </>
                ) : (
                  "Submit Request"
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </AppLayout>
  );
}
