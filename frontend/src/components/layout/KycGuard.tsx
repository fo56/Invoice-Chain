"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";

export function KycGuard({ children }: { children: React.ReactNode }) {
  const { profile, isLoading } = useAuth();

  const isKycVerifiedForAccess =
    profile?.kyc?.status === "approved" || profile?.kyc?.status === "review";

  if (!isLoading && !isKycVerifiedForAccess) {
    return (
      <div className="flex flex-1 items-center justify-center px-4 min-h-[calc(100vh-64px)]">
        <div className="w-full max-w-xl rounded-xl border bg-card p-8 text-center shadow-sm">
          <h1 className="text-2xl font-bold">KYC Not Verified</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            You cannot access this page until your KYC is submitted and under
            review or approved.
          </p>
          <div className="mt-6">
            <Link
              href="/profile"
              className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              Go to Profile
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
