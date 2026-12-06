"use client";

/** Dashboard chrome: top nav + sidebar + mobile menu + wallet chip. */
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { BrandMark, OPENFUND_PRODUCTS } from "@/components/BrandMark";
import { usePathname } from "next/navigation";
import { useAccount } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { signOut } from "@/lib/auth";
import { getToken } from "@/lib/api";
import { shortenAddress } from "@/lib/format";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/positions", label: "Positions" },
  { href: "/dashboard/trades", label: "Trades" },
  { href: "/dashboard/chart", label: "Chart & Alerts" },
  { href: "/dashboard/alerts", label: "Alert log" },
  { href: "/dashboard/exchanges", label: "Exchanges" },
  { href: "/dashboard/settings", label: "Settings" }
] as const;

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { address, isConnected } = useAccount();
  const [mobileOpen, setMobileOpen] = useState(false);
  /* read after mount: the server render has no session, and the first client
     render must match it */
  const [authed, setAuthed] = useState(false);
  useEffect(() => setAuthed(Boolean(getToken())), []);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line-soft bg-obsidian/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center gap-4 px-4 lg:px-6">
          <button
            type="button"
            className="of-btn-ghost px-2 md:hidden"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((open) => !open)}
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M2 4.5h16v1.5H2v-1.5Zm0 5h16v1.5H2v-1.5Zm0 5h16v1.5H2v-1.5Z" />
            </svg>
          </button>
          <Link href="/dashboard" aria-label="Open Bot by Openfund — dashboard">
            <BrandMark />
          </Link>
          <nav aria-label="Openfund products" className="ml-6 hidden items-center gap-5 text-[11px] text-ink-300 lg:flex">
            {OPENFUND_PRODUCTS.map((product) =>
              product.name === "Open Bot" ? (
                <span key={product.name} className="text-mint" aria-current="true">
                  {product.name}
                </span>
              ) : (
                <a key={product.name} href={product.href} title={product.note} className="hover:text-ink" target="_blank" rel="noreferrer">
                  {product.name}
                </a>
              )
            )}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            {authed && isConnected && address ? (
              <span
                className="hidden rounded-sm border border-line px-3 py-2 text-xs text-ink-300 sm:inline"
                title={address}
              >
                {shortenAddress(address)}
              </span>
            ) : null}
            <ConnectButton.Custom>
              {({ account, chain, openAccountModal, openConnectModal, mounted }) => (
                <div
                  {...(!mounted && {
                    "aria-hidden": true,
                    style: { opacity: 0, pointerEvents: "none", userSelect: "none" }
                  })}
                >
                  {(() => {
                    if (!mounted || !account || !chain) {
                      return (
                        <button
                          type="button"
                          onClick={openConnectModal}
                          className="of-btn-light"
                        >
                          Connect Wallet
                        </button>
                      );
                    }
                    return (
                      <button
                        type="button"
                        onClick={openAccountModal}
                        className="of-btn-ghost"
                      >
                        {account.displayName}
                      </button>
                    );
                  })()}
                </div>
              )}
            </ConnectButton.Custom>
            {authed ? (
              <button
                type="button"
                onClick={() => void signOut()}
                className="of-btn-ghost text-ink-300"
              >
                Sign out
              </button>
            ) : null}
          </div>
        </div>
        {mobileOpen ? (
          <nav aria-label="Dashboard navigation" className="border-t border-line md:hidden">
            <ul>
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`block px-4 py-3 text-sm ${
                      pathname === item.href
                        ? "bg-surface-raised text-mint"
                        : "text-ink-300 hover:bg-surface"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </header>

      <div className="mx-auto flex max-w-[1440px] gap-6 px-4 py-6 lg:px-6">
        <aside className="hidden w-52 shrink-0 md:block" aria-label="Sidebar">
          <nav className="sticky top-24">
            <p className="of-eyebrow mb-3 px-3">Open Bot</p>
            <ul className="space-y-1">
              {NAV_ITEMS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={pathname === item.href ? "page" : undefined}
                    className={`block rounded-md border px-3 py-2 text-sm transition ${
                      pathname === item.href
                        ? "border-mint/25 bg-mint/10 text-mint"
                        : "border-transparent text-ink-300 hover:bg-surface hover:text-ink"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <p className="mt-8 px-3 text-[11px] leading-relaxed text-ink-500">
            Open Bot is an Openfund product. It trades with your own exchange keys; Openfund Prop accounts are separate.
          </p>
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
