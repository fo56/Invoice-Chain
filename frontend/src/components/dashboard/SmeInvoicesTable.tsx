"use client";

import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Eye, AlertCircle, CheckCircle2, Clock } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

export function SmeInvoicesTable({ invoices }: { invoices: any[] }) {
  const getStatusBadge = (status: string) => {
    const s = status.toLowerCase();
    if (s === "approved" || s === "verified") {
      return <span className="inline-block rounded-full bg-surface-soft border border-semantic-up/20 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-semantic-up">Verified</span>;
    }
    if (s === "pending" || s === "review") {
      return <span className="inline-block rounded-full bg-surface-soft border border-hairline px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-muted">In Review</span>;
    }
    if (s === "rejected") {
      return <span className="inline-block rounded-full bg-surface-soft border border-semantic-down/20 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-semantic-down">Rejected</span>;
    }
    return <span className="inline-block rounded-full bg-surface-soft px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-muted">{status}</span>;
  };

  return (
    <Table>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <TableHead className="w-[120px]">Invoice #</TableHead>
          <TableHead>Client / Debtor</TableHead>
          <TableHead>Amount</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {invoices.map((inv) => (
          <TableRow key={inv.id}>
            <TableCell className="font-mono text-xs">{inv.invoice_number}</TableCell>
            <TableCell className="font-medium">{inv.client_name}</TableCell>
            <TableCell>{formatCurrency(inv.amount)}</TableCell>
            <TableCell>{getStatusBadge(inv.status)}</TableCell>
            <TableCell className="text-right">
              <button className="p-2 hover:bg-muted rounded-full transition-colors">
                <Eye className="h-4 w-4 text-muted-foreground" />
              </button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}