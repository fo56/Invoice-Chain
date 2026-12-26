import Link from "next/link";
import { ReactNode } from "react";

interface AuthCardProps {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  footerText?: string;
  footerActionText?: string;
  footerHref?: string;
}

export function AuthCard({
  title = "Welcome Back",
  subtitle = "Access your InvoiceChain account to manage your dashboard.",
  children,
  footerText,
  footerActionText,
  footerHref,
}: AuthCardProps) {
  return (
    <div className="bg-surface-soft flex h-[calc(100vh-64px)] flex-col items-center justify-center px-4 overflow-hidden">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-medium tracking-tight text-ink leading-tight">
            {title}
          </h1>
          <p className="mt-3 text-base text-muted">{subtitle}</p>
        </div>

        <div className="p-6 sm:p-10 rounded-[24px] bg-canvas border border-hairline shadow-sm text-ink">
          {children}
          
          {footerHref && (
            <div className="mt-6 text-center text-base text-muted border-t border-hairline pt-6">
              {footerText}{" "}
              <Link 
                href={footerHref} 
                className="font-medium text-primary hover:underline"
              >
                {footerActionText}
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}