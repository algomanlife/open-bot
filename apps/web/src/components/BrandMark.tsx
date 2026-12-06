/**
 * The Openfund mark with the product wordmark, as in the openfi.cloud header
 * (mark · wordmark · caption). Open Bot is an Openfund product, so it carries
 * the Openfund mark unchanged and names itself beside it.
 */
import Image from "next/image";

export function BrandMark({ size = 31, caption = "BY OPENFUND" }: { size?: number; caption?: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <Image src="/assets/mark-mint.svg" alt="" width={size} height={size} priority />
      <span className="flex flex-col leading-none">
        <span className="text-[22px] font-medium tracking-[-0.03em] text-ink">Open Bot</span>
        <span className="mt-1 text-[7px] font-bold tracking-[0.22em] text-ink-500">{caption}</span>
      </span>
    </span>
  );
}

/** Openfund products, linked from every Open Bot screen. */
export const OPENFUND_PRODUCTS = [
  { name: "Openfund Prop", href: "https://openfi.cloud", note: "Prop trading challenges and terminal" },
  { name: "Open Trade", href: "https://github.com/algomanlife/openfund/tree/main/apps/open-trade", note: "Desktop Vela workspace" },
  { name: "Open Bot", href: "https://github.com/algomanlife/open-bot", note: "Alert routing to DEXes" }
] as const;
