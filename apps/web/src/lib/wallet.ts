/**
 * Wallet configuration, the same as Openfund's (apps/web-react/src/wallet/config.ts):
 * - Arbitrum One (42161) is the only wallet and sign-in network; a wallet on
 *   another chain is asked to switch before signing, and the API rejects any
 *   other SIWE chain id.
 * - With a WalletConnect project id (NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID, the
 *   Openfund one in production) RainbowKit's full config is used; without it,
 *   injected wallets only (MetaMask, Rabby), as Openfund does.
 * Sign-in only: Open Bot never asks the wallet to send a transaction.
 */
import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { createConfig, http } from "wagmi";
import { injected } from "wagmi/connectors";
import { arbitrum } from "wagmi/chains";

export const WALLETCONNECT_PROJECT_ID = (process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? "").trim();
export const walletConnectEnabled = WALLETCONNECT_PROJECT_ID.length > 0;

export const SIGN_IN_CHAIN = arbitrum;

export const wagmiConfig = walletConnectEnabled
  ? getDefaultConfig({ appName: "Open Bot by Openfund", projectId: WALLETCONNECT_PROJECT_ID, chains: [arbitrum], ssr: true })
  : createConfig({
      chains: [arbitrum],
      transports: { [arbitrum.id]: http() },
      connectors: [injected({ shimDisconnect: true })],
      ssr: true
    });
