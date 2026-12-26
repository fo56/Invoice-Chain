"use client";

import React, {
  useState,
  useMemo,
  useEffect,
  useCallback,
  useRef,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import {
  Search,
  ShieldCheck,
  X,
  ShoppingCart,
  Clock,
  CheckCircle2,
  Loader2,
  Trash2,
  Database,
  Calendar,
  BarChart3,
  Banknote,
  TrendingUp,
  AlertCircle,
  Zap,
  Trophy,
} from "lucide-react";

import { MarketplaceStats } from "@/components/dashboard/MarketplaceStats";
import { formatCurrency } from "@/lib/utils";
import {
  CheckoutSidebar,
  type CheckoutInvoice,
} from "@/components/marketplace/CheckoutSidebar";
import { openNotificationSocket } from "@/lib/realtime";
import type { NotificationSocketHandle } from "@/lib/realtime";
import {
  cancelMyActiveBid,
  fundInvoice,
  getInvoiceBids,
  getMarketplaceInvoices,
  placeInvoiceBid,
  type MarketplaceInvoiceItem,
} from "@/lib/api";

// --- TYPES ---
interface Bid {
  id?: number;
  bidderId?: number;
  isMine?: boolean;
  user: string;
  amount: number;
  time: string;
  status?: string;
}

interface Invoice {
  id: string;
  invoiceNumber?: string;
  client: string;
  sector: string;
  amount: number;
  risk: number;
  type: "fixed" | "auction" | "fractional";
  dueDate: string;
  price: number;
  sharePrice?: number;
  irr: string;
  contractAddr: string;
  riskMetrics: { label: string; score: number }[];
  highestBid?: number;
  minIncrement?: number;
  auctionEnd?: string;
  bids?: Bid[];
  totalShares?: number; // New
  availableShares?: number; // New
}

const safeDate = (value?: string | null): string => {
  if (!value) return new Date().toISOString().slice(0, 10);
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime()))
    return new Date().toISOString().slice(0, 10);
  return parsed.toISOString().slice(0, 10);
};

const calculateIrr = (
  amount: number,
  price: number,
  dueDate: string,
): string => {
  if (!amount || !price || price <= 0) return "-";
  const days = Math.max(
    1,
    Math.ceil(
      (new Date(dueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24),
    ),
  );
  const annualized = (amount / price - 1) * (365 / days) * 100;
  const bounded = Math.max(-99, Math.min(250, annualized));
  return `${bounded.toFixed(1)}%`;
};

const toMarketplaceInvoice = (inv: MarketplaceInvoiceItem): Invoice => {
  const amount = Number(inv.amount ?? 0);
  const dueDate = safeDate(inv.due_date);
  const price = Number(inv.ask_price ?? amount);
  const type = inv.financing_type ?? "fixed";
  const risk = Math.max(
    1,
    Math.min(99, Math.round((inv.ocr_confidence?.overall ?? 0.75) * 100)),
  );

  return {
    id: String(inv.id),
    invoiceNumber: inv.invoice_number || undefined,
    client: inv.client_name || `Invoice #${inv.id}`,
    sector: inv.sector || "General",
    amount,
    risk,
    type,
    dueDate,
    price,
    sharePrice: inv.share_price ?? undefined,
    irr: calculateIrr(amount, price, dueDate),
    contractAddr: inv.canonical_hash
      ? `0x${inv.canonical_hash.slice(0, 10)}...`
      : "Not minted",
    riskMetrics: [
      { label: "OCR Trust", score: risk },
      { label: "Amount Quality", score: amount > 0 ? 80 : 40 },
      {
        label: "Tenor Health",
        score: new Date(dueDate) >= new Date() ? 85 : 50,
      },
    ],
    highestBid:
      type === "auction" ? Number(inv.ask_price ?? amount) : undefined,
    minIncrement: inv.min_bid_increment ?? 100,
  };
};
export default function FullMarketplace() {
  const pathname = usePathname();
  const [searchTerm, setSearchTerm] = useState("");
  const [riskFilter, setRiskFilter] = useState("all");
  const [amountFilter, setAmountFilter] = useState("all");
  const [dueFilter, setDueFilter] = useState("all");
  const [viewingDetails, setViewingDetails] = useState<Invoice | null>(null);
  const [selectedInv, setSelectedInv] = useState<Invoice | null>(null);
  const [cart, setCart] = useState<
    (Invoice & { selectedAmount: number; shares?: number })[]
  >([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [purchaseStep, setPurchaseStep] = useState<
    "idle" | "processing" | "success"
  >("idle");
  const [purchaseError, setPurchaseError] = useState<string | null>(null);
  const [checkoutInvoice, setCheckoutInvoice] = useState<Invoice | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [fractionalShares, setFractionalShares] = useState<number>(1);
  const [bidAmount, setBidAmount] = useState<number>(0);
  const [bids, setBids] = useState<Bid[]>([]);
  const [highestBid, setHighestBid] = useState<number>(0);
  const [myActiveBidId, setMyActiveBidId] = useState<number | null>(null);
  const [bidActionError, setBidActionError] = useState<string | null>(null);
  const [bidActionSuccess, setBidActionSuccess] = useState<string | null>(null);
  const [isPlacingBid, setIsPlacingBid] = useState(false);
  const [isRetractingBid, setIsRetractingBid] = useState(false);
  const [confirmRetract, setConfirmRetract] = useState(false);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const realtimeRef = useRef<NotificationSocketHandle | null>(null);
  const selectedInvRef = useRef<Invoice | null>(null);

  const fetchMarketplaceInvoices = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const payload = await getMarketplaceInvoices({ limit: 200 });

      const mapped = (payload?.invoices ?? [])
        .filter((item) => item.amount != null)
        .map((item) => toMarketplaceInvoice(item));
      setInvoices(mapped);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to load marketplace invoices";
      setLoadError(message);
      setInvoices([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMarketplaceInvoices();
  }, [fetchMarketplaceInvoices]);

  React.useEffect(() => {
    if (selectedInv?.type !== "auction") {
      setMyActiveBidId(null);
      setBidActionError(null);
      setBidActionSuccess(null);
      setConfirmRetract(false);
      return;
    }

    const loadBids = async () => {
      try {
        const payload = await getInvoiceBids(Number(selectedInv.id));
        const mapped: Bid[] = payload.bids.map((item) => ({
          id: item.id,
          bidderId: item.bidder_id,
          isMine: item.is_mine,
          user: item.bidder_id === 0 ? "System" : `Investor ${item.bidder_id}`,
          amount: item.amount,
          time: item.created_at
            ? new Date(item.created_at).toLocaleString("en-US", {
                month: "short",
                day: "numeric",
                hour: "numeric",
                minute: "2-digit",
              })
            : "just now",
          status: item.status,
        }));

        setBids(mapped);
        setMyActiveBidId(payload.my_active_bid_id ?? null);
        setHighestBid(payload.highest_bid ?? selectedInv.price);
      } catch {
        const existingBids = selectedInv.bids || [];
        setBids(existingBids);
        setMyActiveBidId(null);
        const maxBid =
          existingBids.length > 0
            ? Math.max(...existingBids.map((b) => b.amount))
            : selectedInv.price;
        setHighestBid(maxBid);
      }
    };

    void loadBids();
  }, [selectedInv]);

  useEffect(() => {
    if (!bidActionSuccess) return;
    const timer = window.setTimeout(() => setBidActionSuccess(null), 3000);
    return () => window.clearTimeout(timer);
  }, [bidActionSuccess]);

  useEffect(() => {
    if (!bidActionError) return;
    const timer = window.setTimeout(() => setBidActionError(null), 4500);
    return () => window.clearTimeout(timer);
  }, [bidActionError]);

  useEffect(() => {
    const handle = openNotificationSocket((msg) => {
      const invoiceId = String(msg.payload?.invoice_id ?? "");
      const selected = selectedInvRef.current;

      if (
        (msg.event === "auction_bid_placed" ||
          msg.event === "auction_bid_retracted") &&
        selected?.type === "auction" &&
        selected.id === invoiceId
      ) {
        void getInvoiceBids(Number(selected.id)).then((payload) => {
          const mapped: Bid[] = payload.bids.map((item) => ({
            id: item.id,
            bidderId: item.bidder_id,
            isMine: item.is_mine,
            user:
              item.bidder_id === 0 ? "System" : `Investor ${item.bidder_id}`,
            amount: item.amount,
            time: item.created_at
              ? new Date(item.created_at).toLocaleString("en-US", {
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })
              : "just now",
            status: item.status,
          }));

          setBids(mapped);
          setMyActiveBidId(payload.my_active_bid_id ?? null);
          setHighestBid(payload.highest_bid ?? selected.price);
        });
      }

      if (msg.event === "auction_closed") {
        const winnerName =
          (msg.payload?.winner_name as string | undefined) ||
          `Investor ${String(msg.payload?.winner_bidder_id ?? "-")}`;
        toast.success(
          `Auction closed for invoice #${invoiceId}. Winner: ${winnerName}.`,
        );
      }

      if (msg.event === "auction_outbid") {
        toast.warning(`You were outbid on invoice #${invoiceId}.`);
      }

      if (
        msg.event === "invoice_funded" ||
        msg.event === "auction_closed" ||
        msg.event === "invoice_settled"
      ) {
        void fetchMarketplaceInvoices();
      }
    });

    realtimeRef.current = handle;

    return () => {
      handle.close();
      realtimeRef.current = null;
    };
  }, [fetchMarketplaceInvoices]);

  useEffect(() => {
    selectedInvRef.current = selectedInv;
  }, [selectedInv]);

  useEffect(() => {
    const handle = realtimeRef.current;
    if (!handle) return;

    const invoiceId = Number(selectedInv?.id ?? 0);
    if (selectedInv?.type === "auction" && invoiceId > 0) {
      handle.subscribeInvoice(invoiceId);
      return () => {
        handle.unsubscribeInvoice(invoiceId);
      };
    }
  }, [selectedInv?.id, selectedInv?.type]);

  const filteredData = useMemo(() => {
    return invoices.filter((inv) => {
      const matchesSearch = inv.client
        .toLowerCase()
        .includes(searchTerm.toLowerCase());
      const matchesRisk =
        riskFilter === "all"
          ? true
          : riskFilter === "high"
            ? inv.risk >= 80
            : inv.risk < 80;
      const matchesAmount =
        amountFilter === "all"
          ? true
          : amountFilter === "small"
            ? inv.amount < 10000
            : amountFilter === "mid"
              ? inv.amount >= 10000 && inv.amount <= 25000
              : inv.amount > 25000;
      const daysToDue =
        (new Date(inv.dueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
      const matchesDue =
        dueFilter === "all"
          ? true
          : dueFilter === "30"
            ? daysToDue >= 0 && daysToDue <= 30
            : true;
      return matchesSearch && matchesRisk && matchesAmount && matchesDue;
    });
  }, [invoices, searchTerm, riskFilter, amountFilter, dueFilter]);

  const visibleAuctionIds = useMemo(
    () =>
      filteredData
        .filter((inv) => inv.type === "auction")
        .slice(0, 16)
        .map((inv) => Number(inv.id))
        .filter((id) => Number.isFinite(id) && id > 0),
    [filteredData],
  );

  useEffect(() => {
    const handle = realtimeRef.current;
    if (!handle || visibleAuctionIds.length === 0) return;

    for (const invoiceId of visibleAuctionIds) {
      handle.subscribeInvoice(invoiceId);
    }

    return () => {
      for (const invoiceId of visibleAuctionIds) {
        handle.unsubscribeInvoice(invoiceId);
      }
    };
  }, [visibleAuctionIds]);

  const handleAddToCart = () => {
    if (!selectedInv) return;
    const finalPrice =
      selectedInv.type === "fractional"
        ? fractionalShares * (selectedInv.sharePrice || 0)
        : selectedInv.price;
    const cartItem = {
      ...selectedInv,
      selectedAmount: finalPrice,
      shares: selectedInv.type === "fractional" ? fractionalShares : undefined,
    };
    setCart([...cart, cartItem]);
    setSelectedInv(null);
    setIsCartOpen(true);
  };

  const removeFromCart = (id: string) =>
    setCart(cart.filter((item) => item.id !== id));
  const cartTotal = cart.reduce((sum, item) => sum + item.selectedAmount, 0);

  const handleBatchCheckout = async () => {
    setPurchaseError(null);
    setPurchaseStep("processing");

    try {
      await Promise.all(
        cart.map((item) => {
          const payload =
            item.type === "fractional"
              ? {
                  shares: item.shares,
                  investment_amount: item.selectedAmount,
                  notes: "Simulated cart checkout",
                }
              : {
                  investment_amount: item.selectedAmount,
                  notes: "Simulated cart checkout",
                };

          return fundInvoice(Number(item.id), payload);
        }),
      );

      setPurchaseStep("success");
      setCart([]);
      await fetchMarketplaceInvoices();
    } catch (error) {
      const detail = axios.isAxiosError(error)
        ? (error.response?.data as { detail?: string } | undefined)?.detail
        : null;
      setPurchaseError(
        detail || "Purchase simulation failed. Please try again.",
      );
      setPurchaseStep("idle");
    }
  };

  const openCheckoutForInvoice = (inv: Invoice) => {
    setCheckoutInvoice(inv);
    setIsCheckoutOpen(true);
  };

  const handleSingleCheckoutConfirm = async (inv: CheckoutInvoice) => {
    const response = await fundInvoice(Number(inv.id), {
      investment_amount: inv.price,
      notes: "Single-item checkout purchase",
    });
    await fetchMarketplaceInvoices();

    const txHash =
      (response as { tx_hash?: string; transaction_hash?: string }).tx_hash ||
      (response as { tx_hash?: string; transaction_hash?: string })
        .transaction_hash;
    const base =
      process.env.NEXT_PUBLIC_BLOCK_EXPLORER_BASE_URL ||
      "https://polygonscan.com/tx/";

    return {
      txHash: txHash || undefined,
      explorerUrl: txHash ? `${base}${txHash}` : undefined,
    };
  };

  const placeBid = async () => {
    if (!selectedInv) return;
    const minBid = highestBid + (selectedInv.minIncrement || 100);
    setBidActionError(null);
    setBidActionSuccess(null);

    if (bidAmount < minBid) {
      setBidActionError(`Minimum bid is ${formatCurrency(minBid)}`);
      return;
    }

    try {
      setIsPlacingBid(true);
      await placeInvoiceBid(Number(selectedInv.id), bidAmount);

      const payload = await getInvoiceBids(Number(selectedInv.id));
      const mapped: Bid[] = payload.bids.map((item) => ({
        id: item.id,
        bidderId: item.bidder_id,
        isMine: item.is_mine,
        user: item.bidder_id === 0 ? "System" : `Investor ${item.bidder_id}`,
        amount: item.amount,
        time: item.created_at
          ? new Date(item.created_at).toLocaleString("en-US", {
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })
          : "just now",
        status: item.status,
      }));

      setBids(mapped);
      setHighestBid(payload.highest_bid ?? selectedInv.price);
      setMyActiveBidId(payload.my_active_bid_id ?? null);
      setBidAmount(0);
      setConfirmRetract(false);
      setBidActionSuccess("Bid placed successfully.");
      await fetchMarketplaceInvoices();
    } catch (error) {
      const detail = axios.isAxiosError(error)
        ? (error.response?.data as { detail?: string } | undefined)?.detail
        : null;
      setBidActionError(detail || "Bid placement failed. Please try again.");
    } finally {
      setIsPlacingBid(false);
    }
  };

  const retractMyActiveBid = async () => {
    if (!selectedInv) return;

    try {
      setIsRetractingBid(true);
      setBidActionError(null);
      setBidActionSuccess(null);

      await cancelMyActiveBid(Number(selectedInv.id));

      const payload = await getInvoiceBids(Number(selectedInv.id));
      const mapped: Bid[] = payload.bids.map((item) => ({
        id: item.id,
        bidderId: item.bidder_id,
        isMine: item.is_mine,
        user: item.bidder_id === 0 ? "System" : `Investor ${item.bidder_id}`,
        amount: item.amount,
        time: item.created_at
          ? new Date(item.created_at).toLocaleString("en-US", {
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })
          : "just now",
        status: item.status,
      }));

      setBids(mapped);
      setMyActiveBidId(payload.my_active_bid_id ?? null);
      setHighestBid(payload.highest_bid ?? selectedInv.price);
      setConfirmRetract(false);
      setBidActionSuccess("Your active bid was retracted.");
      await fetchMarketplaceInvoices();
    } catch (error) {
      const detail = axios.isAxiosError(error)
        ? (error.response?.data as { detail?: string } | undefined)?.detail
        : null;
      setBidActionError(detail || "Unable to retract bid right now.");
    } finally {
      setIsRetractingBid(false);
    }
  };

  return (
    <div className="page-shell pb-24">
      <main className="page-container">
        {/* HEADER */}
        <header className="flex flex-col md:flex-row justify-between items-end mb-12 gap-6">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <div className="status-chip">
                <Zap size={14} />
                InvoiceChain
              </div>
              <span className="text-muted text-xs font-semibold uppercase tracking-wide">
                Global Marketplace
              </span>
            </div>
            <h2 className="text-5xl md:text-6xl font-normal text-ink tracking-tight">
              Active Invoices
            </h2>
            <p className="text-muted mt-2 text-lg">
              Discover verified invoice opportunities
            </p>
          </div>

          <button
            onClick={() => setIsCartOpen(true)}
            className="relative p-5 bg-surface-soft border border-hairline rounded-full hover:bg-surface-strong transition-colors"
          >
            <ShoppingCart size={24} className="text-ink" />
            {cart.length > 0 && (
              <span className="absolute -top-1 -right-1 bg-primary text-on-primary text-xs font-bold px-2 py-0.5 rounded-full">
                {cart.length}
              </span>
            )}
          </button>
        </header>



        {/* FILTERS */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-12">
          <div className="relative">
            <Search
              className="absolute left-4 top-1/2 -translate-y-1/2 text-muted"
              size={18}
            />
            <input
              type="text"
              placeholder="Search client..."
              className="w-full pl-12 pr-4 py-2 h-11 bg-surface-strong rounded-full border-none text-sm font-medium focus:ring-2 focus:ring-primary outline-none transition-all"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-3 bg-surface-strong h-11 px-4 rounded-full">
            <BarChart3 size={18} className="text-muted" />
            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              className="bg-transparent w-full text-sm font-medium text-ink outline-none cursor-pointer"
            >
              <option value="all">All Risk Levels</option>
              <option value="high">Low Risk (80+)</option>
              <option value="low">Higher Risk (&lt;80)</option>
            </select>
          </div>

          <div className="flex items-center gap-3 bg-surface-strong h-11 px-4 rounded-full">
            <Banknote size={18} className="text-muted" />
            <select
              value={amountFilter}
              onChange={(e) => setAmountFilter(e.target.value)}
              className="bg-transparent w-full text-sm font-medium text-ink outline-none cursor-pointer"
            >
              <option value="all">Any Amount</option>
              <option value="small">&lt; ₹10k</option>
              <option value="mid">₹10k - ₹25k</option>
              <option value="large">&gt; ₹25k</option>
            </select>
          </div>

          <div className="flex items-center gap-3 bg-surface-strong h-11 px-4 rounded-full">
            <Calendar size={18} className="text-muted" />
            <select
              value={dueFilter}
              onChange={(e) => setDueFilter(e.target.value)}
              className="bg-transparent w-full text-sm font-medium text-ink outline-none cursor-pointer"
            >
              <option value="all">Any Maturity</option>
              <option value="30">Next 30 Days</option>
            </select>
          </div>
        </div>

        {isLoading && (
          <div className="mb-8 surface-card bg-surface-soft p-5 border border-hairline flex items-center gap-3 text-muted">
            <Loader2 size={18} className="animate-spin text-primary" />
            <span className="font-semibold">Loading marketplace invoices...</span>
          </div>
        )}

        {loadError && (
          <div className="mb-8 surface-card bg-surface-soft p-5 border border-semantic-down/20 text-semantic-down text-sm font-semibold">
            {loadError}
          </div>
        )}

        {/* STATS BAR */}
        <MarketplaceStats />

        {/* INVOICE GRID */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredData.map((inv) => (
            <div
              key={inv.id}
              onClick={() => setViewingDetails(inv)}
              className="surface-card p-6 hover:-translate-y-1 hover:shadow-lg transition-all cursor-pointer flex flex-col"
            >
              <div className="flex justify-between items-start mb-6">
                <div className="flex flex-col gap-2">
                  <span className="status-chip bg-surface-strong">
                    {inv.type === "auction" && (
                      <Trophy size={12} className="inline mr-1.5" />
                    )}
                    {inv.type}
                  </span>
                  <div className="text-xs font-semibold text-muted">
                    {inv.sector}
                  </div>
                </div>
                <div className="status-chip bg-surface-strong gap-1">
                  <ShieldCheck size={14} />
                  {inv.risk}
                </div>
              </div>

              <h3 className="text-xl font-medium text-ink mb-1 group-hover:text-primary transition-colors">
                {inv.client}
              </h3>
              <p className="text-xs text-muted mb-4">
                {inv.invoiceNumber
                  ? `${inv.invoiceNumber} (ID #${inv.id})`
                  : `Invoice #${inv.id}`}
              </p>

              <div className="flex items-center gap-2 text-muted text-sm font-medium mb-6">
                <Clock size={14} />
                <span>
                  Due{" "}
                  {new Date(inv.dueDate).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
              </div>

              <div className="mt-auto pt-6 border-t border-hairline">
                <div className="flex justify-between items-end mb-4">
                  <div>
                    <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-1">
                      Price
                    </p>
                    <p className="text-2xl font-mono text-ink">
                      {formatCurrency(inv.price)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-1">
                      IRR
                    </p>
                    <p className="text-lg font-mono text-semantic-up flex items-center gap-1 justify-end">
                      <TrendingUp size={16} />
                      {inv.irr}
                    </p>
                  </div>
                </div>

                {inv.type === "fixed" && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      openCheckoutForInvoice(inv);
                    }}
                    className="w-full inline-flex items-center justify-center rounded-full bg-primary px-4 py-2 text-sm font-semibold text-on-primary hover:bg-primary-active transition-colors disabled:opacity-50"
                  >
                    Review & Buy
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {filteredData.length === 0 && (
          <div className="text-center py-20 surface-card bg-surface-soft border border-hairline mt-10">
            <AlertCircle size={48} className="text-muted/40 mx-auto mb-4" />
            <p className="text-muted font-semibold">
              No invoices match your filters
            </p>
          </div>
        )}
      </main>

      {/* DETAIL DRAWER */}
      {viewingDetails && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="absolute inset-0 bg-slate-900/70 backdrop-blur-md"
            onClick={() => setViewingDetails(null)}
          />
          <div className="relative w-full max-w-xl bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
              <div className="p-8 border-b border-hairline">
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <h3 className="text-3xl font-medium mb-2 text-ink">
                      {viewingDetails.client}
                    </h3>
                    <p className="text-xs font-semibold text-muted mb-2">
                      {viewingDetails.invoiceNumber
                        ? `${viewingDetails.invoiceNumber} (ID #${viewingDetails.id})`
                        : `Invoice #${viewingDetails.id}`}
                    </p>
                    <div className="flex items-center gap-3">
                      <span className="status-chip bg-surface-strong">
                        {viewingDetails.type}
                      </span>
                      <span className="text-muted text-xs font-semibold">
                        {viewingDetails.sector}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => setViewingDetails(null)}
                    className="p-2 hover:bg-surface-strong rounded-full transition-colors text-muted"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="surface-subtle p-4 border border-hairline">
                    <p className="text-[10px] text-muted font-bold tracking-wide uppercase mb-1">
                      INVOICE VALUE
                    </p>
                    <p className="text-xl font-mono text-ink">
                      {formatCurrency(viewingDetails.amount)}
                    </p>
                  </div>
                  <div className="surface-subtle p-4 border border-hairline">
                    <p className="text-[10px] text-muted font-bold tracking-wide uppercase mb-1">
                      OFFER PRICE
                    </p>
                    <p className="text-xl font-mono text-ink">
                      {formatCurrency(viewingDetails.price)}
                    </p>
                  </div>
                  <div className="surface-subtle p-4 border border-hairline">
                    <p className="text-[10px] text-muted font-bold tracking-wide uppercase mb-1">
                      EST. RETURN
                    </p>
                    <p className="text-xl font-mono text-semantic-up">
                      {viewingDetails.irr}
                    </p>
                  </div>
                </div>
              </div>

            <div className="flex-1 overflow-y-auto p-8 space-y-8">
              {/* Blockchain Section */}
                <section className="surface-subtle p-6 border border-hairline">
                  <div className="flex items-center gap-2 mb-4 text-ink">
                    <Database size={20} />
                    <h4 className="font-semibold">
                      Blockchain Verification
                    </h4>
                  </div>
                  <div className="bg-canvas border border-hairline p-3 rounded-xl font-mono text-xs text-muted mb-4 truncate">
                    {viewingDetails.contractAddr}
                  </div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-semantic-up bg-semantic-up/10 w-fit px-3 py-1.5 rounded-full">
                    <CheckCircle2 size={14} />
                    Verified on Polygon
                  </div>
                </section>

              {/* Risk Metrics */}
              <section>
                <h5 className="text-sm font-bold text-slate-700 mb-6 flex items-center gap-2">
                  <BarChart3 size={16} className="text-slate-400" />
                  Risk Assessment
                </h5>
                <div className="space-y-4">
                  {viewingDetails.riskMetrics.map((metric, idx) => (
                    <div key={idx}>
                      <div className="flex justify-between mb-2 text-sm">
                        <span className="font-semibold text-slate-600">
                          {metric.label}
                        </span>
                        <span
                          className={`font-bold ${
                            metric.score >= 80
                              ? "text-emerald-600"
                              : metric.score >= 60
                                ? "text-amber-600"
                                : "text-red-600"
                          }`}
                        >
                          {metric.score}%
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            metric.score >= 80
                              ? "bg-gradient-to-r from-emerald-400 to-emerald-500"
                              : metric.score >= 60
                                ? "bg-gradient-to-r from-amber-400 to-amber-500"
                                : "bg-gradient-to-r from-red-400 to-red-500"
                          }`}
                          style={{ width: `${metric.score}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Overall Risk Score */}
                <div className="mt-6 p-4 bg-slate-50 rounded-xl">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-semibold text-slate-600">
                      Overall Risk Score
                    </span>
                    <div
                      className={`text-2xl font-black flex items-center gap-2 ${
                        viewingDetails.risk >= 80
                          ? "text-emerald-600"
                          : viewingDetails.risk >= 60
                            ? "text-amber-600"
                            : "text-red-600"
                      }`}
                    >
                      <ShieldCheck size={20} />
                      {viewingDetails.risk}
                    </div>
                  </div>
                </div>
              </section>
            </div>

              <div className="p-8 border-t border-hairline bg-canvas">
                <button
                  onClick={async () => {
                    if (viewingDetails.type === "fixed") {
                      openCheckoutForInvoice(viewingDetails);
                      setViewingDetails(null);
                      return;
                    }
  
                    setSelectedInv(viewingDetails);
                    setViewingDetails(null);
                    setFractionalShares(1);
                  }}
                  className="w-full inline-flex h-12 items-center justify-center rounded-full bg-primary px-6 text-base font-semibold text-on-primary hover:bg-primary-active transition-colors disabled:opacity-50"
                >
                  {viewingDetails.type === "auction"
                    ? "Join Auction"
                    : viewingDetails.type === "fractional"
                      ? "Purchase Shares"
                      : "Review & Buy"}
                </button>
              </div>
          </div>
        </div>
      )}

      {/* INVESTMENT MODAL */}
      {selectedInv && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/70 backdrop-blur-xl p-4">
          <div className="bg-canvas w-full max-w-md rounded-[24px] shadow-2xl relative max-h-[90vh] overflow-hidden flex flex-col">
            {/* Header */}
            <div className="p-8 pb-6 border-b border-hairline relative">
              <button
                onClick={() => setSelectedInv(null)}
                className="absolute right-6 top-6 p-2 hover:bg-surface-strong rounded-full transition-colors text-muted"
              >
                <X size={20} />
              </button>
              <h2 className="text-3xl font-medium mb-1 text-ink">{selectedInv.client}</h2>
              <p className="text-muted text-sm">
                {selectedInv.type === "auction"
                  ? "Place Your Bid"
                  : selectedInv.type === "fractional"
                    ? "Select Shares"
                    : "Confirm Purchase"}
              </p>
            </div>

            <div className="p-8 overflow-y-auto max-h-[60vh] flex-1">
              {/* Price Display */}
              <div className="surface-subtle p-6 rounded-[24px] mb-6 text-center border border-hairline">
                <p className="text-muted text-xs font-bold uppercase tracking-wide mb-2">
                  {selectedInv.type === "fractional"
                    ? "Total Investment"
                    : "Invoice Price"}
                </p>
                <p className="text-5xl font-mono text-ink">
                  {selectedInv.type === "fractional"
                    ? formatCurrency(fractionalShares * (selectedInv.sharePrice || 0))
                    : formatCurrency(selectedInv.price)}
                </p>
                {selectedInv.type === "fractional" && (
                  <p className="text-sm text-muted mt-2">
                    {fractionalShares} shares × {formatCurrency(selectedInv.sharePrice || 0)}/share
                  </p>
                )}
              </div>

              {/* Auction Interface */}
              {selectedInv.type === "auction" && (
                <>
                  <div className="bg-gradient-to-br from-purple-50 to-purple-100 p-6 rounded-2xl mb-6">
                    <div className="flex justify-between items-center mb-4">
                      <span className="text-xs font-semibold text-purple-600 uppercase">
                        Current Leader
                      </span>
                      <Trophy size={16} className="text-purple-600" />
                    </div>
                    <p className="text-4xl font-black text-purple-700">
                      {formatCurrency(highestBid)}
                    </p>
                    <p className="text-xs text-purple-600 mt-2">
                      Min increment: {formatCurrency(selectedInv.minIncrement || 0)}
                    </p>
                  </div>

                  <div className="relative mb-6">
                    <input
                      type="number"
                      placeholder={`Min bid: ${formatCurrency(highestBid + (selectedInv.minIncrement || 100))}`}
                      className="w-full p-4 pl-12 rounded-xl border-2 border-slate-200 font-semibold focus:border-purple-500 outline-none transition-colors"
                      value={bidAmount}
                      onChange={(e) => setBidAmount(Number(e.target.value))}
                    />
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">
                      ₹
                    </span>
                  </div>

                  <button
                    onClick={placeBid}
                    disabled={isPlacingBid || isRetractingBid}
                    className="w-full py-4 bg-gradient-to-r from-purple-600 to-purple-700 text-white rounded-2xl font-bold text-lg hover:shadow-xl transition-all mb-3 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {isPlacingBid ? "Placing Bid..." : "Place Bid"}
                  </button>

                  {myActiveBidId ? (
                    <div className="mb-6">
                      {!confirmRetract ? (
                        <button
                          onClick={() => setConfirmRetract(true)}
                          disabled={isPlacingBid || isRetractingBid}
                          className="w-full py-3 bg-white text-purple-700 border border-purple-300 rounded-2xl font-bold text-sm hover:bg-purple-50 transition-all disabled:cursor-not-allowed disabled:opacity-70"
                        >
                          Retract My Active Bid
                        </button>
                      ) : (
                        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                          <p className="mb-3 text-xs font-semibold text-amber-800">
                            Confirm retract? You may lose the leading position
                            for this auction.
                          </p>
                          <div className="flex gap-2">
                            <button
                              onClick={retractMyActiveBid}
                              disabled={isPlacingBid || isRetractingBid}
                              className="flex-1 rounded-xl bg-amber-600 py-2.5 text-xs font-bold text-white transition-all hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-70"
                            >
                              {isRetractingBid
                                ? "Retracting..."
                                : "Yes, Retract"}
                            </button>
                            <button
                              onClick={() => setConfirmRetract(false)}
                              disabled={isPlacingBid || isRetractingBid}
                              className="flex-1 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-bold text-slate-700 transition-all hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-70"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="mb-6 text-xs text-slate-500">
                      You have no active leading bid to retract.
                    </div>
                  )}

                  {bidActionSuccess && (
                    <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
                      {bidActionSuccess}
                    </div>
                  )}

                  {bidActionError && (
                    <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                      {bidActionError}
                    </div>
                  )}

                  {/* Bid History */}
                  {bids.length > 0 && (
                    <div>
                      <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-3">
                        Recent Bids
                      </h4>
                      <div className="space-y-2">
                        {bids.slice(0, 3).map((b, i) => (
                          <div
                            key={i}
                            className={`flex justify-between items-center p-3 rounded-xl ${
                              i === 0
                                ? "bg-purple-50 border border-purple-200"
                                : "bg-slate-50"
                            }`}
                          >
                            <span className="font-semibold text-slate-700">
                              {b.user}
                              {b.isMine ? " (You)" : ""}
                            </span>
                            <span className="font-bold text-purple-600">
                              {formatCurrency(b.amount)}
                            </span>
                            <span className="text-xs text-slate-400">
                              {b.status || "active"} • {b.time}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Fractional Shares Selector */}
              {selectedInv.type === "fractional" && (
                <div className="mb-6">
                  <div className="flex justify-between items-center mb-4">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                      Select Number of Shares
                    </p>
                    <span className="text-xs font-bold px-2 py-1 bg-blue-100 text-blue-700 rounded-lg">
                      {selectedInv.availableShares} available
                    </span>
                  </div>

                  <div className="flex items-center justify-between bg-slate-50 p-4 rounded-2xl border border-slate-100">
                    <button
                      className="w-12 h-12 bg-white rounded-xl shadow-md font-bold text-xl hover:shadow-lg transition-shadow disabled:opacity-50 disabled:cursor-not-allowed"
                      onClick={() =>
                        setFractionalShares(Math.max(1, fractionalShares - 1))
                      }
                      disabled={fractionalShares <= 1}
                    >
                      -
                    </button>

                    <div className="flex flex-col items-center">
                      <input
                        type="number"
                        className="text-3xl font-black text-slate-900 w-24 text-center bg-transparent outline-none"
                        value={fractionalShares}
                        onChange={(e) => {
                          const val = Math.min(
                            Number(e.target.value),
                            selectedInv.availableShares || 1,
                          );
                          setFractionalShares(val < 1 ? 1 : val);
                        }}
                      />
                      <button
                        onClick={() =>
                          setFractionalShares(selectedInv.availableShares || 1)
                        }
                        className="text-[10px] text-blue-600 font-bold hover:underline mt-1"
                      >
                        Buy Max
                      </button>
                    </div>

                    <button
                      className="w-12 h-12 bg-white rounded-xl shadow-md font-bold text-xl hover:shadow-lg transition-shadow disabled:opacity-50"
                      onClick={() =>
                        setFractionalShares(
                          Math.min(
                            selectedInv.availableShares || 999,
                            fractionalShares + 1,
                          ),
                        )
                      }
                      disabled={
                        fractionalShares >= (selectedInv.availableShares || 0)
                      }
                    >
                      +
                    </button>
                  </div>

                  {/* Visual Progress Bar */}
                  <div className="mt-4">
                    <div className="flex justify-between text-[10px] font-bold text-slate-400 mb-1 uppercase">
                      <span>Availability</span>
                      <span>
                        {Math.round(
                          ((selectedInv.availableShares || 0) /
                            (selectedInv.totalShares || 1)) *
                            100,
                        )}
                        % Left
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-500 transition-all duration-500"
                        style={{
                          width: `${((selectedInv.availableShares || 0) / (selectedInv.totalShares || 1)) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Add to Cart Button */}
              {selectedInv.type !== "auction" && (
                <button
                  onClick={handleAddToCart}
                  className="w-full inline-flex h-12 items-center justify-center rounded-full bg-primary px-6 text-base font-semibold text-on-primary hover:bg-primary-active transition-colors mt-2"
                >
                  Add to Cart
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CART DRAWER */}
      {isCartOpen && (
        <div className="fixed inset-0 z-[70] flex justify-end">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setIsCartOpen(false)}
          />
          <div className="relative w-full max-w-md bg-canvas h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300">
            {/* Header */}
            <div className="p-8 border-b border-hairline bg-canvas">
              <div className="flex justify-between items-center">
                <div>
                  <h3 className="text-2xl font-medium text-ink">Your Cart</h3>
                  <p className="text-muted text-sm mt-1">
                    {cart.length} items selected
                  </p>
                </div>
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="p-2 hover:bg-surface-strong rounded-full transition-colors text-muted"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Cart Items */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50">
              {cart.length === 0 ? (
                <div className="text-center py-20">
                  <ShoppingCart
                    size={48}
                    className="text-slate-300 mx-auto mb-4"
                  />
                  <p className="text-slate-400 font-semibold">
                    Your cart is empty
                  </p>
                </div>
              ) : (
                cart.map((item, idx) => (
                  <div
                    key={idx}
                    className="bg-white p-5 rounded-2xl shadow-sm relative group hover:shadow-md transition-shadow"
                  >
                    <button
                      onClick={() => removeFromCart(item.id)}
                      className="absolute -top-2 -right-2 bg-red-500 text-white p-2 rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                    >
                      <Trash2 size={14} />
                    </button>
                    <div className="flex justify-between items-start mb-3">
                      <h4 className="font-bold text-slate-800 text-lg">
                        {item.client}
                      </h4>
                      <span
                        className={`px-2 py-1 rounded text-[9px] font-bold uppercase ${
                          item.type === "fixed"
                            ? "bg-blue-100 text-blue-600"
                            : item.type === "fractional"
                              ? "bg-orange-100 text-orange-600"
                              : "bg-purple-100 text-purple-600"
                        }`}
                      >
                        {item.type}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-xs text-slate-500">
                        {item.shares ? `${item.shares} shares` : "Full invoice"}
                      </span>
                      <span className="font-bold text-xl text-slate-900">
                        {formatCurrency(item.selectedAmount)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Checkout Section */}
            {cart.length > 0 && (
              <div className="p-8 bg-canvas border-t border-hairline">
                <div className="flex justify-between items-center mb-6">
                  <span className="font-semibold text-muted">
                    Total Amount
                  </span>
                  <span className="text-3xl font-mono text-ink">
                    {formatCurrency(cartTotal)}
                  </span>
                </div>

                {purchaseStep === "idle" && (
                  <>
                    {purchaseError && (
                      <div className="mb-4 rounded-xl border border-semantic-down/20 bg-semantic-down/5 px-4 py-3 text-sm font-semibold text-semantic-down">
                        {purchaseError}
                      </div>
                    )}
                    <button
                      onClick={handleBatchCheckout}
                      className="w-full inline-flex h-12 items-center justify-center rounded-full bg-primary px-6 text-base font-semibold text-on-primary hover:bg-primary-active transition-colors"
                    >
                      Complete Purchase
                    </button>
                  </>
                )}

                {purchaseStep === "processing" && (
                  <div className="text-center py-4">
                    <Loader2
                      className="animate-spin text-blue-600 mx-auto mb-3"
                      size={40}
                    />
                    <p className="font-semibold text-slate-700">
                      Processing transaction...
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Confirming on Polygon network
                    </p>
                  </div>
                )}

                {purchaseStep === "success" && (
                  <div className="text-center bg-gradient-to-br from-emerald-50 to-green-50 p-8 rounded-2xl border border-emerald-200">
                    <CheckCircle2
                      className="text-emerald-500 mx-auto mb-3"
                      size={48}
                    />
                    <p className="font-bold text-emerald-800 text-xl">
                      Purchase Complete!
                    </p>
                    <p className="text-emerald-600 text-sm mt-2">
                      Your invoices have been added to your portfolio
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <CheckoutSidebar
        open={isCheckoutOpen}
        invoice={checkoutInvoice}
        onOpenChange={(open) => {
          setIsCheckoutOpen(open);
          if (!open) setCheckoutInvoice(null);
        }}
        onConfirmPurchase={handleSingleCheckoutConfirm}
      />
    </div>
  );
}
