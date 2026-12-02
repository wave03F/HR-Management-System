"use client";

import { useState, useRef } from "react";
import { AppLayout } from "@/components/layout/app-layout";
import { api } from "@/lib/api";

interface FileRecord {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  status: string;
  uploadedBy: string;
  createdAt: string;
}

const MIME_ICONS: Record<string, string> = {
  "application/pdf": "picture_as_pdf",
  "image/jpeg": "image",
  "image/png": "image",
  "image/jpg": "image",
  "application/msword": "description",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "description",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
    "table_chart",
};

const STATUS_STYLES: Record<string, string> = {
  SAFE: "bg-primary/10 text-primary",
  PENDING_SCAN: "bg-surface-variant text-on-surface-variant",
  QUARANTINED: "bg-error-container text-on-error-container",
  REJECTED: "bg-error-container text-on-error-container",
};

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function FilesPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    setUploadSuccess(null);
    setIsUploading(true);

    const results: string[] = [];
    for (const file of Array.from(fileList)) {
      try {
        const formData = new FormData();
        formData.append("file", file);
        await api.post("/files/upload", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        results.push(file.name);
      } catch (err: any) {
        const msg = err.response?.data?.message || `Failed to upload ${file.name}`;
        setUploadError(Array.isArray(msg) ? msg.join(", ") : msg);
      }
    }

    if (results.length > 0) {
      setUploadSuccess(`Uploaded: ${results.join(", ")}`);
    }
    setIsUploading(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleUpload(e.dataTransfer.files);
  };

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto space-y-lg">
        {/* Page Header */}
        <div className="flex justify-between items-center">
          <div>
            <h2 className="font-headline-sm text-headline-sm text-on-surface">
              File Manager
            </h2>
            <p className="font-body-sm text-body-sm text-secondary mt-base">
              Upload and manage documents securely.
            </p>
          </div>
        </div>

        {/* Upload Area */}
        <div
          className={`border-2 border-dashed rounded-xl p-xl flex flex-col items-center justify-center text-center cursor-pointer transition-colors ${
            isDragging
              ? "border-primary bg-primary-container/10"
              : "border-outline-variant bg-surface-container-lowest hover:bg-surface-container-low"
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
            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xlsx"
            multiple
            onChange={(e) => handleUpload(e.target.files)}
          />
          <div className="w-16 h-16 rounded-full bg-surface-variant flex items-center justify-center mb-md">
            {isUploading ? (
              <svg
                className="animate-spin h-8 w-8 text-primary"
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
            ) : (
              <span className="material-symbols-outlined text-secondary text-[32px]">
                cloud_upload
              </span>
            )}
          </div>
          <p className="font-body-md text-on-surface mb-xs">
            {isUploading
              ? "Uploading..."
              : "Click to upload or drag and drop"}
          </p>
          <p className="font-body-sm text-on-surface-variant">
            PDF, JPG, PNG, DOC, DOCX, XLSX (max 10MB)
          </p>
        </div>

        {/* Messages */}
        {uploadSuccess && (
          <div className="bg-primary-container/20 text-on-primary-container text-body-sm rounded-DEFAULT px-sm py-xs flex items-center gap-xs">
            <span className="material-symbols-outlined text-[18px]">
              check_circle
            </span>
            {uploadSuccess}
          </div>
        )}
        {uploadError && (
          <div className="bg-error-container text-on-error-container text-body-sm rounded-DEFAULT px-sm py-xs flex items-center gap-xs">
            <span className="material-symbols-outlined text-[18px]">error</span>
            {uploadError}
          </div>
        )}

        {/* File Types Info */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-md">
          <div className="glass-panel border border-outline-variant rounded-xl p-md flex items-start gap-sm">
            <div className="w-10 h-10 rounded-lg bg-error/10 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-error text-[20px]">
                picture_as_pdf
              </span>
            </div>
            <div>
              <p className="font-body-sm font-medium text-on-surface">
                PDF Documents
              </p>
              <p className="font-body-sm text-secondary text-xs">
                Medical certificates, contracts, official letters
              </p>
            </div>
          </div>
          <div className="glass-panel border border-outline-variant rounded-xl p-md flex items-start gap-sm">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-primary text-[20px]">
                image
              </span>
            </div>
            <div>
              <p className="font-body-sm font-medium text-on-surface">Images</p>
              <p className="font-body-sm text-secondary text-xs">
                JPG, PNG — ID copies, receipts, photos
              </p>
            </div>
          </div>
          <div className="glass-panel border border-outline-variant rounded-xl p-md flex items-start gap-sm">
            <div className="w-10 h-10 rounded-lg bg-tertiary/10 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-tertiary text-[20px]">
                description
              </span>
            </div>
            <div>
              <p className="font-body-sm font-medium text-on-surface">
                Office Documents
              </p>
              <p className="font-body-sm text-secondary text-xs">
                Word, Excel — reports, forms, templates
              </p>
            </div>
          </div>
        </div>

        {/* Info */}
        <div className="glass-panel border border-outline-variant rounded-xl p-md">
          <div className="flex items-start gap-sm">
            <span className="material-symbols-outlined text-primary text-[20px] mt-0.5">
              info
            </span>
            <div>
              <p className="font-body-sm font-medium text-on-surface mb-xs">
                About File Management
              </p>
              <ul className="font-body-sm text-on-surface-variant space-y-xs list-disc ml-sm">
                <li>
                  Files attached to leave requests or employee records are managed from those pages directly.
                </li>
                <li>
                  All uploaded files undergo security scanning before becoming available for download.
                </li>
                <li>
                  Access to files is controlled by your role and data scope permissions.
                </li>
                <li>
                  Files are retained according to the organization&apos;s retention policy.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
