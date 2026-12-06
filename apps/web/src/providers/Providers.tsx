"use client";

import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider } from "wagmi";
import { RainbowKitProvider, darkTheme } from "@rainbow-me/rainbowkit";
import "@rainbow-me/rainbowkit/styles.css";
import { wagmiConfig } from "@/lib/wallet";
import { SessionProvider } from "@/lib/session";

/* RainbowKit in the Openfund theme: mint accent, Ubuntu/Dastkhat in the modal. */
const theme = darkTheme({ accentColor: "#82e7bd", accentColorForeground: "#08130d" });
const openfundTheme = { ...theme, fonts: { ...theme.fonts, body: "'Ubuntu', 'Dastkhat', system-ui, sans-serif" } };

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 15_000, retry: 1, refetchOnWindowFocus: false }
        }
      })
  );

  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider theme={openfundTheme} modalSize="compact" initialChain={42161}>
          <SessionProvider>{children}</SessionProvider>
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
