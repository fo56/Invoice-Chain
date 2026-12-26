"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useWallet } from "@/hooks/useWallet";
import { NavLink } from "./NavLink";

export function TopBar() {
  const pathname = usePathname();
  const router = useRouter();

  const { user, kycStatus, isAuthenticated, isLoading, logout } = useAuth();
  const { isConnected, shortAddress, balance } = useWallet();

  const roleValue = user?.role?.toLowerCase() || "";
  const avatarLetter = (user?.email?.[0] || "U").toUpperCase();

  const homeHref =
    roleValue === "admin"
      ? "/admin/dashboard"
      : roleValue === "investor"
        ? "/investor/marketplace"
        : roleValue === "seller"
          ? "/sme/dashboard"
          : "/profile";
  const isKycPending = kycStatus === "pending" || kycStatus === "review";

  return (
    <header className="sticky top-0 z-40 flex w-full flex-col bg-canvas border-b border-hairline">
      {isKycPending && (
        <div className="bg-surface-soft border-b border-hairline text-ink text-xs font-medium px-4 py-1.5 text-center">
          KYC verification in progress. Some features are currently locked.
        </div>
      )}

      <div className="flex h-16 w-full items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link
            href={isAuthenticated ? homeHref : "/"}
            className="text-xl font-medium tracking-tight text-primary"
          >
            InvoiceChain
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-muted sm:flex">
            {!isAuthenticated ? (
              <>
                <Link href="/#investors" className="hover:text-ink transition-colors">For Investors</Link>
                <Link href="/#smes" className="hover:text-ink transition-colors">For SMEs</Link>
                <Link href="/#about" className="hover:text-ink transition-colors">About Us</Link>
              </>
            ) : roleValue === "investor" ? (
              <>
                <NavLink
                  to="/investor/marketplace"
                  activeClassName="text-ink"
                >
                  Marketplace
                </NavLink>
                <NavLink
                  to="/investor/portfolio"
                  activeClassName="text-ink"
                >
                  Portfolio
                </NavLink>
              </>
            ) : (roleValue === "sme" || roleValue === "seller") ? (
              <>
                <NavLink to="/sme/dashboard" activeClassName="text-ink">
                  Dashboard
                </NavLink>
                <NavLink to="/sme/invoices" activeClassName="text-ink">
                  Invoices
                </NavLink>
                <NavLink to="/sme/upload" activeClassName="text-ink">
                  Upload
                </NavLink>
              </>
            ) : null}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {isLoading ? null : !isAuthenticated ? (
            <>
              <Link
                href="/auth/login"
                className="hidden md:inline-flex items-center justify-center text-sm font-medium text-ink hover:text-primary transition-colors px-4 py-2"
              >
                Sign In
              </Link>
              <Link
                href="/auth/register"
                className="inline-flex items-center justify-center rounded-full bg-primary px-5 py-2 text-sm font-medium text-on-primary hover:bg-primary-active transition-colors"
              >
                Get Started
              </Link>
            </>
          ) : (
            <>
              {isConnected && (
                <div className="hidden md:flex flex-col items-end mr-3">
                  <span className="text-[10px] text-muted leading-none">
                    {shortAddress}
                  </span>
                  <span className="text-xs font-medium text-ink leading-tight font-mono">
                    {balance || "0.00"} MATIC
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => router.push("/profile")}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-strong text-sm font-medium text-ink hover:bg-hairline transition-colors"
              >
                {avatarLetter}
              </button>

              <button
                onClick={async () => {
                  await logout();
                  router.push("/auth/login");
                }}
                className="inline-flex items-center justify-center rounded-full px-4 py-2 text-sm font-medium text-ink hover:bg-surface-soft transition-colors"
              >
                Log out
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
