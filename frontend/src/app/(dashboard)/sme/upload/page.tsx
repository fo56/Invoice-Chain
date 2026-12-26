"use client";

import { useState } from "react";
import { ArrowLeft, FileText, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import InvoiceUpload from "@/components/dashboard/InvoiceUpload";
import InvoiceCorrection from "@/components/dashboard/InvoiceCorrection";
import { KycGuard } from "@/components/layout/KycGuard";

export default function UploadPage() {
  const [invoiceData, setInvoiceData] = useState<any | null>(null);

  return (
    <KycGuard>
    <div className="page-shell bg-canvas min-h-screen">
      <div className="page-container py-12 space-y-8 max-w-4xl mx-auto">
        
        {/* Progress Header */}
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-normal tracking-tight text-ink">
            Invoice Gateway
          </h1>
          <div className="flex items-center justify-center gap-4 text-xs font-semibold uppercase tracking-widest text-muted">
            <span className={!invoiceData ? "text-primary" : "opacity-50"}>1. Upload</span>
            <span className="opacity-30">——</span>
            <span className={invoiceData ? "text-primary" : "opacity-50"}>2. Verify & List</span>
          </div>
        </div>

        {!invoiceData ? (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <InvoiceUpload onUploadSuccess={(data) => setInvoiceData(data)} />
            
            <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-6 rounded-[24px] bg-surface-soft border border-hairline flex flex-col items-center text-center">
                <Zap className="h-5 w-5 text-ink mb-3" />
                <p className="text-[10px] font-bold uppercase text-ink">Instant OCR</p>
                <p className="text-[10px] text-muted mt-2">AI extracts amount, date, and debtor automatically.</p>
              </div>
              <div className="p-6 rounded-[24px] bg-surface-soft border border-hairline flex flex-col items-center text-center">
                <FileText className="h-5 w-5 text-ink mb-3" />
                <p className="text-[10px] font-bold uppercase text-ink">Smart Metadata</p>
                <p className="text-[10px] text-muted mt-2">Automatic categorization of industry sectors.</p>
              </div>
              <div className="p-6 rounded-[24px] bg-surface-soft border border-hairline flex flex-col items-center text-center">
                <ArrowLeft className="h-5 w-5 text-ink mb-3" />
                <p className="text-[10px] font-bold uppercase text-ink">Fraud Check</p>
                <p className="text-[10px] text-muted mt-2">Invoices are hashed on-chain to prevent double-funding.</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="animate-in zoom-in-95 duration-300">
            <div className="mb-4 flex justify-between items-center">
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setInvoiceData(null)}
                className="text-xs font-semibold rounded-full hover:bg-surface-soft text-muted hover:text-ink px-4 h-9"
              >
                <ArrowLeft className="mr-2 h-3 w-3" /> Cancel & Restart
              </Button>
            </div>
            <InvoiceCorrection 
              data={invoiceData} 
              onSaveSuccess={() => setInvoiceData(null)} 
            />
          </div>
        )}
      </div>
    </div>
    </KycGuard>
  );
}