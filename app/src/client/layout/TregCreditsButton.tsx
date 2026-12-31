import { useQuery } from "@tanstack/react-query";
import { ArrowSquareOutIcon, WalletIcon } from "@phosphor-icons/react";
import { cn } from "cn";
import { btnClass } from "@/client/components/optic";
import { TREG_TOP_UP_URL, tregBalanceQuery } from "@/client/lib/tregBalance";

// A backlinks lookup costs about $0.025, so this leaves around 40 of them.
const LOW_BALANCE_USD = 1;

/** The treg credit left, linking to its top-up page. Hidden without treg. */
export function TregCreditsButton({
  ready,
  className,
}: {
  /** The session is confirmed, so the balance can load. */
  ready: boolean;
  className?: string;
}) {
  const { data, isError } = useQuery({
    ...tregBalanceQuery,
    enabled: ready,
    refetchInterval: 60_000,
    // Back from the top-up page: show the new balance at once.
    refetchOnWindowFocus: "always",
  });
  if (data?.balanceUsd === null) return null;

  // A failed refresh must not pass off an old balance as today's.
  const balance = isError ? undefined : data?.balanceUsd;
  const isLow = balance !== undefined && balance < LOW_BALANCE_USD;
  return (
    <a
      href={TREG_TOP_UP_URL}
      target="_blank"
      rel="noreferrer"
      title="treg credit left. Opens the top-up page."
      className={cn(btnClass(isLow ? "danger" : "secondary", "sm"), className)}
    >
      <WalletIcon aria-hidden />
      <span>
        <span className="max-[400px]:sr-only">Credits </span>
        <strong className="tabular-nums">
          {balance !== undefined
            ? `$${balance.toFixed(2)}`
            : isError
              ? "unknown"
              : "…"}
        </strong>
      </span>
      <span className="ml-auto">Top up</span>
      <ArrowSquareOutIcon aria-hidden />
    </a>
  );
}
