"use client";
import React, { useState, useEffect, useMemo } from "react";
import { useWallet } from "@/context/WalletContext";
import { isMetaMaskAvailable } from "@/lib/web3";
import { Button } from "@/components/ui/button";
import { Loader2, Link as LinkIcon, Unlink, Wallet, ExternalLink } from "lucide-react";
import { toast } from "sonner";

export default function WalletLogin() {
  const { 
    connectWallet, 
    currentAccount, 
    disconnectWallet, 
    linkWallet, 
    linkedWallets, 
    unlinkWallet 
  } = useWallet();

  const [loading, setLoading] = useState(false);
  const [metaAvailable, setMetaAvailable] = useState<boolean>(true);

  useEffect(() => {
    isMetaMaskAvailable().then(ok => setMetaAvailable(!!ok));
  }, []);

  const isCurrentlyLinked = useMemo(() => {
    if (!currentAccount || !linkedWallets) return false;
    return linkedWallets.some(
      (w) => w.wallet_address.toLowerCase() === currentAccount.toLowerCase()
    );
  }, [currentAccount, linkedWallets]);

  const handleConnectAndLink = async () => {
    setLoading(true);
    try {
      // Step A: Browser-level connection
      if (!currentAccount) {
        await connectWallet();
      }
      
      // Step B: Backend-level linking (Nonce -> Sign -> Verify)
      // Note: Success toast is handled inside the Context
      await linkWallet();
      
    } catch (e: any) {
      // Only show error if it wasn't a user rejection (prevents annoying error toasts)
      if (e?.code !== 4001) {
        const message = e.response?.data?.detail || e.message || "Failed to link wallet";
        toast.error(message);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleUnlink = async () => {
    if (!currentAccount) return;
    setLoading(true);
    try {
      await unlinkWallet(currentAccount);
    } catch (e: any) {
      toast.error(e.response?.data?.detail || "Unlink failed");
    } finally {
      setLoading(false);
    }
  };

  if (!metaAvailable) {
    return (
      <Button variant="outline" className="w-full font-semibold rounded-full bg-surface-soft text-ink h-11 border-hairline hover:bg-surface-strong" asChild>
        <a href="https://metamask.io/download/" target="_blank" rel="noreferrer">
          <ExternalLink className="mr-2 h-4 w-4" />
          Install MetaMask
        </a>
      </Button>
    );
  }

  return (
    <div className="surface-card p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <p className="text-sm font-medium leading-none text-ink">
            {currentAccount ? 'MetaMask Active' : 'Wallet Status'}
          </p>
          <p className="text-[11px] font-mono text-muted truncate max-w-[180px]">
            {currentAccount ?? 'No wallet detected'}
          </p>
        </div>
        <div className={`h-2.5 w-2.5 rounded-full animate-pulse ${currentAccount ? 'bg-semantic-up' : 'bg-surface-strong'}`} />
      </div>

      <div className="flex flex-col gap-2">
        {!currentAccount ? (
          <Button onClick={handleConnectAndLink} disabled={loading} className="w-full font-semibold rounded-full bg-primary hover:bg-primary-active text-on-primary h-11">
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Wallet className="mr-2 h-4 w-4" />}
            Connect Wallet
          </Button>
        ) : isCurrentlyLinked ? (
          <div className="space-y-2">
            <div className="flex items-center justify-center gap-1.5 py-2 px-3 bg-surface-soft border border-semantic-up/20 rounded-[16px]">
              <span className="text-[10px] text-semantic-up font-bold uppercase tracking-widest">
                Verified Link
              </span>
            </div>
            <Button onClick={handleUnlink} variant="ghost" disabled={loading} className="w-full text-xs font-semibold text-muted hover:text-semantic-down rounded-full h-11">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Unlink className="mr-2 h-4 w-4" />}
              Remove Link
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="py-2 px-3 bg-surface-soft border border-hairline rounded-[16px] text-center">
              <p className="text-[10px] text-semantic-down font-bold uppercase">Signature Required</p>
              <p className="text-[9px] text-muted">Link this wallet to start bidding.</p>
            </div>
            <Button onClick={handleConnectAndLink} disabled={loading} className="w-full font-semibold rounded-full bg-primary hover:bg-primary-active text-on-primary h-11">
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LinkIcon className="mr-2 h-4 w-4" />}
              Verify & Link
            </Button>
            <Button onClick={disconnectWallet} variant="ghost" size="sm" className="w-full text-[10px] uppercase tracking-tighter text-muted hover:text-ink rounded-full h-9">
              Switch Account
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}