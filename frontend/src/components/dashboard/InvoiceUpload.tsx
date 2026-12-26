"use client";

import React, { useState} from "react";
import { toast } from "sonner";
import { Upload, FileText, Loader2, CheckCircle } from "lucide-react";
import { invoiceApi } from "@/lib/api";
import { Button } from "@/components/ui/button";

type OcrField = { value: string | number | null; confidence: number };
type InvoiceUploadResponse = {
  invoice_id: number;
  filename: string;
  status: string;
  ocr_fields: Record<string, OcrField>;
  hash: string;
  overall_ocr_confidence?: number;
};

interface InvoiceUploadProps {
  onUploadSuccess: (data: InvoiceUploadResponse) => void;
}

export default function InvoiceUpload({ onUploadSuccess }: InvoiceUploadProps) {
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) validateAndSetFile(selectedFile);
  };

  const validateAndSetFile = (selectedFile: File) => {
    const isValidType = ["application/pdf", "image/png", "image/jpeg", "image/jpg"].includes(selectedFile.type);
    const isValidSize = selectedFile.size <= 10 * 1024 * 1024; // 10MB

    if (!isValidType) {
      toast.error("Invalid file type. Please upload a PDF or Image.");
      return;
    }
    if (!isValidSize) {
      toast.error("File is too large. Max size is 10MB.");
      return;
    }

    setFile(selectedFile);
  };

  const uploadFile = async () => {
    if (!file) return;
    setIsUploading(true);

    const formData = new FormData();
    formData.append("file", file);

    try {
      // OCR + scanning can take longer than default API timeout.
      const response = await invoiceApi.post("/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 120000,
      });

      if (!response?.data?.invoice_id) {
        throw new Error("Upload completed but invoice payload is missing");
      }

      setFile(null);
      onUploadSuccess(response.data);
      toast.success("Upload complete. Please verify extracted fields.");
    } catch (err: any) {
      const isTimeout =
        err?.code === "ECONNABORTED" ||
        String(err?.message || "").toLowerCase().includes("timeout");

      const message = isTimeout
        ? "Upload took too long. Wait a few seconds and check My Invoices before retrying."
        : err.response?.data?.detail || "Upload failed. Please try again.";
      toast.error(message);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="surface-card p-8 space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-medium text-ink">Upload Invoice</h2>
        <p className="text-sm text-muted">Upload your PDF or Image invoice to automatically extract data via AI.</p>
      </div>

      <div
        className={`relative border border-dashed rounded-[24px] p-12 transition-all flex flex-col items-center justify-center gap-3 ${
          file ? "border-primary bg-surface-soft" : "border-hairline hover:border-primary/50 hover:bg-surface-soft"
        }`}
      >
        <input
          type="file"
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          onChange={handleFileChange}
          accept=".pdf,.png,.jpg,.jpeg"
          disabled={isUploading}
        />

        {file ? (
          <div className="flex flex-col items-center animate-in fade-in zoom-in duration-300">
            <div className="bg-surface-strong p-3 rounded-full mb-3">
              <CheckCircle className="h-8 w-8 text-primary" />
            </div>
            <p className="text-sm font-semibold max-w-[200px] truncate text-ink">{file.name}</p>
            <button 
              onClick={(e) => { e.stopPropagation(); setFile(null); }}
              className="text-[10px] uppercase font-bold text-semantic-down mt-3 hover:underline tracking-widest z-10 relative"
            >
              Remove File
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center">
            <div className="bg-surface-soft p-4 rounded-full mb-3 border border-hairline">
              <Upload className="h-8 w-8 text-muted" />
            </div>
            <p className="text-sm font-semibold text-ink">Click or drag & drop</p>
            <p className="text-[10px] text-muted uppercase tracking-widest mt-1">PDF, PNG, JPG (Max 10MB)</p>
          </div>
        )}
      </div>

      <Button
        onClick={uploadFile}
        disabled={!file || isUploading}
        className="w-full h-12 font-semibold transition-all rounded-full bg-primary hover:bg-primary-active text-on-primary"
      >
        {isUploading ? (
          <>
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            AI Processing...
          </>
        ) : (
          <>
            <FileText className="mr-2 h-5 w-5" />
            Process Invoice
          </>
        )}
      </Button>
    </div>
  );
}