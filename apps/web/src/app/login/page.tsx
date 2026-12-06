"use client";

/** Wallet sign-in page (SIWE). */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BrandMark, OPENFUND_PRODUCTS } from "@/components/BrandMark";
import { useAccount, useSignMessage } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { signInWithWallet } from "@/lib/auth";
import { getToken } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const { address, isConnected, chainId } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (getToken()) router.replace("/dashboard");
  }, [router]);

  async function handleSignIn(): Promise<void> {
    if (!address) return;
    setPending(true);
    setError(null);
    try {
      const domain =
        typeof window !== "undefined" ? window.location.host : "localhost";
      await signInWithWallet(
        address,
        (message) => signMessageAsync({ message }),
        domain,
        { uri: window.location.origin, chainId }
      );
      router.replace("/dashboard");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign-in failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[-30%] mx-auto h-[640px] max-w-4xl rounded-full bg-[radial-gradient(closest-side,#82e7bd22,transparent)]"
      />
      <div className="relative w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <BrandMark size={44} />
        </div>
        <section className="of-card p-8 text-center">
          <p className="of-eyebrow">An Openfund product</p>
          <h1 className="mt-3 text-2xl font-bold text-ink">Route your alerts to every DEX</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            TradingView webhooks and Openfund chart alerts, routed to Gains, Hyperliquid, dYdX, GMX, Perpetual and Bluefin
            with your own keys. Sign in with an owner wallet.
          </p>

          <div className="mt-8 flex flex-col items-center gap-4">
            <ConnectButton />
            {isConnected && address ? (
              <button type="button" onClick={() => void handleSignIn()} disabled={pending} className="of-btn-mint h-12 w-full rounded-lg text-[15px]">
                {pending ? "Waiting for signature…" : "Sign in with Ethereum"}
              </button>
            ) : null}
            {error ? (
              <p className="text-sm text-negative" role="alert">
                {error}
              </p>
            ) : null}
            <p className="text-xs text-ink-500">Signing costs nothing and sends no transaction.</p>
          </div>
        </section>

        <nav aria-label="Openfund products" className="mt-8 grid grid-cols-3 gap-2 text-center text-[11px]">
          {OPENFUND_PRODUCTS.map((product) => (
            <a
              key={product.name}
              href={product.href}
              target="_blank"
              rel="noreferrer"
              className={`rounded-lg border px-2 py-3 transition ${
                product.name === "Open Bot" ? "border-mint/30 bg-mint/10 text-mint" : "border-line text-ink-300 hover:border-mint/40 hover:text-ink"
              }`}
            >
              <span className="block font-bold">{product.name}</span>
              <span className="mt-1 block text-ink-500">{product.note}</span>
            </a>
          ))}
        </nav>
      </div>
    </main>
  );
}
