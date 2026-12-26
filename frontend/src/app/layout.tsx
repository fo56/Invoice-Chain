import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import { Toaster } from "sonner";
import { AuthProvider } from "@/context/AuthContext";
import { WalletProvider } from "@/context/WalletContext";
import { RPC_PROVIDER } from "@/lib/config";
import { TopBar } from "@/components/layout/TopBar";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope" });

export const metadata: Metadata = {
  title: "InvoiceChain | Decentralized Liquidity",
  description: "Institutional-grade invoice factoring meets DeFi.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning> 
      <body className={`${inter.variable} ${manrope.variable} font-sans antialiased bg-canvas text-ink`}>
        <AuthProvider>
          <WalletProvider rpcProvider={RPC_PROVIDER}>
            <div className="relative min-h-screen flex flex-col">
              <TopBar />
              <main className="flex-1">{children}</main>
            </div>
            <Toaster position="top-center" richColors />
          </WalletProvider>
        </AuthProvider>
      </body>
    </html>
  );
}