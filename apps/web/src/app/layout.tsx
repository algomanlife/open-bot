import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/providers/Providers";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Open Bot · Openfund", template: "%s · Open Bot · Openfund" },
  description:
    "Open Bot by Openfund routes TradingView webhooks and Openfund chart alerts to Gains, Hyperliquid, dYdX, GMX, Perpetual and Bluefin.",
  applicationName: "Open Bot",
  icons: { icon: "/assets/mark-mint.svg" }
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark" data-theme="dark">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
