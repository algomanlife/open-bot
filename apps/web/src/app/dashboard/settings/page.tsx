"use client";

/** Settings: the TradingView webhook URL and the signed-in owner wallet. */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { API_URL } from "@/lib/api";
import { useSession } from "@/lib/session";

export default function SettingsPage() {
  const router = useRouter();
  const { user, signOut } = useSession();
  const [origin, setOrigin] = useState(API_URL);
  const [copied, setCopied] = useState(false);
  useEffect(() => setOrigin(API_URL || window.location.origin), []);
  const webhook = `${origin}/api/webhook`;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-ink">Settings</h1>
        <p className="mt-1 text-sm text-muted">Webhook and session.</p>
      </div>

      <section aria-label="Webhook configuration" className="of-card p-5">
        <h2 className="text-sm font-bold text-ink">TradingView webhook URL</h2>
        <p className="mt-1 text-xs text-muted">
          Use it as the alert&apos;s webhook URL (POST, JSON body). Every alert must carry your WEBHOOK_PASSPHRASE.
        </p>
        <div className="mt-3 flex gap-2">
          <code className="min-w-0 flex-1 truncate rounded-lg border border-line bg-obsidian px-3 py-2 text-sm text-mint">{webhook}</code>
          <button
            type="button"
            className="of-btn-ghost"
            onClick={() => void navigator.clipboard.writeText(webhook).then(() => setCopied(true))}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </section>

      <section aria-label="Session" className="of-card p-5">
        <h2 className="text-sm font-bold text-ink">Session</h2>
        <p className="mt-1 text-xs text-muted">
          Signed in with SIWE on Arbitrum One as <span className="text-ink">{user?.walletAddress}</span>, an owner
          wallet of this Open Bot. Switching or disconnecting the wallet signs out.
        </p>
        <button
          type="button"
          onClick={() => void signOut().then(() => router.replace("/login"))}
          className="of-btn mt-4 border border-negative/40 text-negative hover:border-negative"
        >
          Sign out
        </button>
      </section>
    </div>
  );
}
