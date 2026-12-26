"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CircleCheck,
  Clock3,
  Database,
  FileText,
  DollarSign,
  TrendingUp,
  Users,
  RefreshCw,
} from "lucide-react";
import {
  getAdminOverview,
  getBlockchainSyncStatus,
  getRiskMetrics,
  type AdminOverview,
  type BlockchainSyncStatusItem,
  type RiskMetrics,
} from "@/lib/api";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default function Dashboard() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [risk, setRisk] = useState<RiskMetrics | null>(null);
  const [syncStates, setSyncStates] = useState<BlockchainSyncStatusItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);

    const overviewPromise = getAdminOverview()
      .then((data) => setOverview(data))
      .catch(() => {
        setError("Unable to load admin overview right now.");
      });

    const riskPromise = getRiskMetrics()
      .then((data) => setRisk(data))
      .catch(() => {
        // Risk is non-critical for the initial dashboard render.
      });

    const syncPromise = getBlockchainSyncStatus()
      .then((data) => setSyncStates(data.items || []))
      .catch(() => {
        // Sync is non-critical for the initial dashboard render.
      });

    await Promise.allSettled([overviewPromise, riskPromise, syncPromise]);
    setLoading(false);
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 30000);
    return () => clearInterval(interval);
  }, []);

  if (loading && !overview) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold">Admin Overview</h1>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg border border-border bg-muted/50" />
          ))}
        </div>
      </div>
    );
  }

  if (error && !overview) {
    return <div className="text-sm text-destructive">{error}</div>;
  }

  if (!overview) {
    return (
      <div className="text-sm text-muted-foreground">No overview data available.</div>
    );
  }

  const riskFallback: RiskMetrics = {
    total_sellers: 0,
    high_risk: 0,
    medium_risk: 0,
    low_risk: 0,
    avg_composite_score: 0,
    risk_distribution: [],
    fraud_alerts_over_time: [],
    seller_risk_trends: [],
    top_high_risk_sellers: [],
    risk_level_breakdown: [],
  };

  const riskSafe = risk ?? riskFallback;

  const kpiCards = [
    {
      label: "Pending Invoices",
      value: overview.kpis.pending_invoices,
      icon: FileText,
    },
    {
      label: "Funded Live",
      value: overview.kpis.funded_live,
      icon: DollarSign,
    },
    {
      label: "Overdue Live",
      value: overview.kpis.overdue_live,
      icon: AlertTriangle,
    },
    {
      label: "Due Today",
      value: overview.kpis.due_today,
      icon: Clock3,
    },
    {
      label: "Pending KYC",
      value: overview.kpis.pending_kyc,
      icon: Users,
    },
    {
      label: "Fraud Queue",
      value: overview.kpis.unresolved_fraud,
      icon: AlertTriangle,
    },
    {
      label: "Investors",
      value: overview.kpis.investors_count,
      icon: Users,
    },
    {
      label: "Sellers",
      value: riskSafe.total_sellers,
      icon: TrendingUp,
    },
  ];

  const latestSync = syncStates[0] || null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-normal tracking-tight text-ink">Admin Overview</h1>
          <p className="mt-1 text-sm text-muted">
            Real-time operations, risk posture, and action queue for platform
            admins.
          </p>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-on-primary transition-colors hover:bg-primary-active"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <Card
              key={card.label}
              className="transition-all hover:shadow-sm"
            >
              <CardContent className="p-5 flex items-start justify-between">
                <div className="flex-1">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted">
                    {card.label}
                  </p>
                  <p className="mt-3 text-3xl font-medium font-mono tracking-tight text-ink">
                    {card.value}
                  </p>
                </div>
                <Icon className="h-6 w-6 text-muted opacity-60" />
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Actionable Insights</CardTitle>
            <p className="text-sm text-muted">
              Prioritized operational tasks generated from live queues.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {overview.actionable_insights.length === 0 ? (
              <div className="rounded-lg border border-primary/30 bg-primary/10 p-4 text-sm font-medium text-foreground">
                ✓ No urgent actions right now.
              </div>
            ) : (
              overview.actionable_insights.map((insight) => (
                <div
                  key={`${insight.type}-${insight.title}`}
                  className={`rounded-xl border p-4 transition-all ${
                    insight.priority === "HIGH"
                      ? "border-hairline bg-surface-soft"
                      : insight.priority === "MEDIUM"
                        ? "border-hairline bg-surface-strong"
                        : "border-hairline bg-canvas"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <p className="font-medium text-ink">
                        {insight.title}
                      </p>
                      <p className="mt-1 text-sm text-muted">
                        {insight.description}
                      </p>
                    </div>
                    <Badge
                      variant="secondary"
                      className={`whitespace-nowrap ${
                      insight.priority === "HIGH" 
                        ? "bg-surface-strong text-ink"
                        : insight.priority === "MEDIUM"
                          ? "bg-canvas border border-hairline text-ink"
                          : "bg-surface-soft text-ink"
                    }`}
                    >
                      {insight.priority}
                    </Badge>
                  </div>
                  <Link
                    href={insight.cta_path}
                    className="mt-3 inline-flex items-center text-sm font-semibold text-primary transition-colors hover:text-primary/80"
                  >
                    Open queue →
                  </Link>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Risk Snapshot</CardTitle>
            <p className="text-sm text-muted">
              Current seller-risk distribution for quick triage.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-hairline bg-surface-soft p-4">
              <div className="flex items-center gap-3">
                <AlertTriangle className="h-5 w-5 text-semantic-down" />
                <span className="font-medium text-ink">
                  High risk sellers
                </span>
              </div>
              <span className="text-xl font-medium font-mono text-ink">
                {riskSafe.high_risk}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-hairline bg-surface-soft p-4">
              <div className="flex items-center gap-3">
                <Clock3 className="h-5 w-5 text-muted" />
                <span className="font-medium text-ink">
                  Medium risk sellers
                </span>
              </div>
              <span className="text-xl font-medium font-mono text-ink">
                {riskSafe.medium_risk}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-hairline bg-surface-soft p-4">
              <div className="flex items-center gap-3">
                <CircleCheck className="h-5 w-5 text-semantic-up" />
                <span className="font-medium text-ink">
                  Low risk sellers
                </span>
              </div>
              <span className="text-xl font-medium font-mono text-ink">
                {riskSafe.low_risk}
              </span>
            </div>
            <div className="rounded-[24px] border border-hairline bg-surface-strong p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Platform Average
              </p>
              <p className="mt-2 text-2xl font-medium font-mono tracking-tight text-ink">
                {riskSafe.avg_composite_score.toFixed(2)}
              </p>
              <p className="text-xs text-muted">Composite score</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Blockchain Sync</CardTitle>
            <p className="text-sm text-muted">
              Event ingestion worker cursor and latest processing state.
            </p>
          </CardHeader>
          <CardContent>

          {!latestSync ? (
            <div className="mt-5 rounded-xl border border-hairline bg-surface-soft p-4 text-sm text-muted">
              No sync cursor found yet. Enable sync worker to initialize state.
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              <div className="flex items-center justify-between rounded-xl bg-surface-strong p-4">
                <div className="flex items-center gap-3">
                  <Database className="h-5 w-5 text-muted" />
                  <span className="font-medium text-ink">Last synced block</span>
                </div>
                <span className="text-xl font-medium font-mono tracking-tight text-ink">
                  {latestSync.last_synced_block.toLocaleString()}
                </span>
              </div>

              <div className="rounded-lg border border-border p-4 text-sm text-muted-foreground">
                <p className="font-semibold text-foreground">Contract</p>
                <p className="mt-1 break-all font-mono text-xs">{latestSync.contract_address}</p>
                <p className="mt-3 text-xs text-muted-foreground">
                  Last sync time: {latestSync.last_synced_at ? new Date(latestSync.last_synced_at).toLocaleString() : "-"}
                </p>
              </div>

              {latestSync.last_error ? (
                <div className="rounded-xl border border-hairline bg-surface-soft p-3 text-xs text-semantic-down">
                  {latestSync.last_error}
                </div>
              ) : (
                <div className="rounded-xl border border-hairline bg-surface-soft p-3 text-xs text-semantic-up">
                  Sync worker healthy. No recent processing errors.
                </div>
              )}
            </div>
          )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
