import { ArrowClockwiseIcon } from "@phosphor-icons/react";
import { Spinner } from "@/client/components/optic";
import type { ErrorCode } from "@/shared/error-codes";
import { providers } from "@/shared/lab";
import { GetCreditsButton } from "./InsufficientCreditsError";

export function tregRecovery(code: ErrorCode | null) {
  const button = "o-btn o-btn-primary o-sm";
  if (code === "DATAFORSEO_AUTH_FAILED")
    return (
      <a className={button} href="/integrations?setup=treg">
        Connect Treg
      </a>
    );
  if (
    code === "TREG_NO_CREDIT" ||
    code === "BACKLINKS_BILLING_ISSUE" ||
    code === "AI_SEARCH_BILLING_ISSUE"
  )
    return (
      <a
        className={button}
        href={providers.treg.link}
        target="_blank"
        rel="noreferrer"
      >
        Check Treg billing
      </a>
    );
  if (code === "TREG_UNAVAILABLE")
    return (
      <a
        className={button}
        href="https://treg.to/catalog"
        target="_blank"
        rel="noreferrer"
      >
        Check Treg coverage
      </a>
    );
  return null;
}

// A top-up can happen in another tab. Keep an explicit way back without
// automatically spending credits when the balance or the active tab changes.
export function PaidSearchActions({
  outOfCredits,
  code = null,
  onRetry,
  retrying,
  label = "Try again",
  ariaLabel,
}: {
  outOfCredits: boolean;
  code?: ErrorCode | null;
  onRetry?: () => void;
  retrying?: boolean;
  label?: string;
  ariaLabel?: string;
}) {
  return (
    <>
      {outOfCredits ? <GetCreditsButton /> : tregRecovery(code)}
      {onRetry ? (
        <button
          type="button"
          className="o-btn o-btn-secondary o-sm"
          onClick={onRetry}
          aria-label={ariaLabel}
          disabled={retrying}
        >
          {retrying ? (
            <Spinner size="xs" />
          ) : (
            <ArrowClockwiseIcon aria-hidden />
          )}
          {label}
        </button>
      ) : null}
    </>
  );
}
