import Link from "next/link";
import { TrendingUp, Landmark, Shield, BarChart3, Clock3, Percent, Globe, Lock, Cpu } from "lucide-react";

export default function Home() {
  return (
    <main className="flex flex-col bg-canvas">
      {/* Dark Hero Section (Fills initial viewport) */}
      <section className="relative flex flex-col items-center justify-center bg-surface-dark px-6 text-center min-h-[calc(100vh-64px)] overflow-hidden">
        {/* Subtle background glow */}
        <div className="absolute inset-0 z-0 flex items-center justify-center opacity-30">
          <div className="h-[400px] w-[600px] rounded-full bg-primary blur-[120px]" />
        </div>

        <div className="relative z-10 max-w-5xl space-y-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-hairline/20 bg-surface-dark-elevated px-4 py-1.5 backdrop-blur-md">
            <span className="flex h-2 w-2 rounded-full bg-semantic-up animate-pulse" />
            <span className="text-xs font-semibold tracking-widest text-on-dark-soft uppercase">
              Now Live on Ethereum Mainnet
            </span>
          </div>

          <h1 className="text-5xl font-medium tracking-tight text-on-dark md:text-7xl lg:text-8xl leading-[1.05]">
            Liquidity, <span className="text-primary">decentralized.</span>
          </h1>

          <p className="mx-auto max-w-2xl text-lg text-on-dark-soft md:text-xl leading-relaxed font-normal">
            Unlock immediate liquidity and high-yield investment opportunities by transforming unpaid invoices into secure, fractionalized assets.
          </p>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/auth/register"
              className="inline-flex w-full sm:w-auto items-center justify-center rounded-full bg-primary px-8 py-4 text-base font-medium text-on-primary hover:bg-primary-active transition-colors"
            >
              Get Started
            </Link>
            <Link
              href="/auth/login"
              className="inline-flex w-full sm:w-auto items-center justify-center rounded-full bg-surface-dark-elevated border border-hairline/20 px-8 py-4 text-base font-medium text-on-dark hover:bg-surface-dark transition-colors"
            >
              Sign In
            </Link>
          </div>
        </div>
      </section>

      {/* For Investors Section */}
      <section id="investors" className="px-6 py-24 bg-surface-soft scroll-mt-16">
        <div className="mx-auto max-w-6xl space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-4">
            <h2 className="text-3xl font-medium tracking-tight text-ink md:text-5xl">For Investors</h2>
            <p className="text-lg text-muted leading-relaxed">
              Access high-yield, short-term debt instruments backed by verified real-world invoices.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3 pt-8">
            <div className="surface-card p-8">
              <TrendingUp className="h-8 w-8 text-primary mb-4" />
              <h3 className="text-xl font-medium text-ink mb-2">High Yields</h3>
              <p className="text-sm text-muted">Earn competitive returns ranging from 8% to 15% APY by financing short-term receivables.</p>
            </div>
            <div className="surface-card p-8">
              <Shield className="h-8 w-8 text-primary mb-4" />
              <h3 className="text-xl font-medium text-ink mb-2">Verified Assets</h3>
              <p className="text-sm text-muted">All invoices undergo rigorous cryptographic verification and AI-driven risk assessment.</p>
            </div>
            <div className="surface-card p-8">
              <BarChart3 className="h-8 w-8 text-primary mb-4" />
              <h3 className="text-xl font-medium text-ink mb-2">Deep Liquidity</h3>
              <p className="text-sm text-muted">Easily enter and exit positions via our secondary marketplace for fractionalized invoice NFTs.</p>
            </div>
          </div>
        </div>
      </section>

      {/* For SMEs Section */}
      <section id="smes" className="px-6 py-24 bg-canvas scroll-mt-16">
        <div className="mx-auto max-w-6xl space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-4">
            <h2 className="text-3xl font-medium tracking-tight text-ink md:text-5xl">For SMEs</h2>
            <p className="text-lg text-muted leading-relaxed">
              Turn your outstanding receivables into immediate working capital without waiting 90 days.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3 pt-8">
            <div className="surface-subtle p-8 bg-surface-soft">
              <Clock3 className="h-8 w-8 text-primary mb-4" />
              <h3 className="text-xl font-medium text-ink mb-2">Instant Liquidity</h3>
              <p className="text-sm text-muted">Upload your invoices and get funded within 24 hours, completely on-chain.</p>
            </div>
            <div className="surface-subtle p-8 bg-surface-soft">
              <Percent className="h-8 w-8 text-primary mb-4" />
              <h3 className="text-xl font-medium text-ink mb-2">Low Cost</h3>
              <p className="text-sm text-muted">Bypass traditional factoring intermediaries and connect directly with global liquidity providers.</p>
            </div>
            <div className="surface-subtle p-8 bg-surface-soft">
              <Landmark className="h-8 w-8 text-primary mb-4" />
              <h3 className="text-xl font-medium text-ink mb-2">Build Credit</h3>
              <p className="text-sm text-muted">Establish an on-chain repayment history to unlock larger credit limits and lower discount rates.</p>
            </div>
          </div>
        </div>
      </section>

      {/* About Us Section */}
      <section id="about" className="px-6 py-24 bg-surface-dark text-on-dark scroll-mt-16">
        <div className="mx-auto max-w-4xl space-y-12 text-center">
          <div className="space-y-4">
            <h2 className="text-3xl font-medium tracking-tight md:text-5xl">About Us</h2>
            <p className="text-lg text-on-dark-soft leading-relaxed max-w-2xl mx-auto">
              InvoiceChain is bringing institutional-grade credit systems onto the blockchain, bridging real-world assets with decentralized liquidity.
            </p>
          </div>

          <div className="prose prose-invert max-w-none text-on-dark-soft leading-relaxed text-left space-y-6">
            <p>
              The traditional invoice factoring industry is plagued by high fees, opaque processes, and multi-day settlement times. We believe that blockchain technology provides the perfect infrastructure to democratize access to working capital for small businesses globally.
            </p>
            <p>
              By tokenizing unpaid invoices as NFTs and utilizing smart contracts to govern risk, settlement, and yield distribution, we have created a transparent marketplace where businesses can access immediate liquidity and investors can earn sustainable yield backed by real-world commerce.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3 pt-12 border-t border-hairline/20">
            <div className="p-6">
              <Globe className="h-6 w-6 text-primary mx-auto mb-3" />
              <h4 className="font-medium">Global Access</h4>
            </div>
            <div className="p-6">
              <Lock className="h-6 w-6 text-primary mx-auto mb-3" />
              <h4 className="font-medium">Cryptographic Security</h4>
            </div>
            <div className="p-6">
              <Cpu className="h-6 w-6 text-primary mx-auto mb-3" />
              <h4 className="font-medium">AI Risk Scoring</h4>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}