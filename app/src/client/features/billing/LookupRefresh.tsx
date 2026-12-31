import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  getErrorCode,
  getStandardErrorMessage,
} from "@/client/lib/error-messages";
import type { SavedLookup } from "@/client/lib/paidSearchOptions";
import { PaidSearchActions } from "./PaidSearchActions";

type Props = { lookup?: SavedLookup; label: string; compact?: boolean };

export function LookupRefresh({ lookup, label, compact }: Props) {
  if (!lookup) return null;
  return <RefreshButton lookup={lookup} label={label} compact={compact} />;
}

function RefreshButton({
  lookup,
  label,
  compact,
}: Props & { lookup: SavedLookup }) {
  const client = useQueryClient();
  // Refresh separately: declining the quote or losing the response leaves the
  // previous data intact, even when the user has switched tabs in the meantime.
  const refresh = useMutation({
    mutationKey: lookup.queryKey,
    retry: false,
    mutationFn: async (target: SavedLookup) => {
      const result = await target.load();
      client.setQueryData(target.queryKey, result);
    },
    onError: (error) => {
      if (getErrorCode(error) !== "COST_NOT_APPROVED")
        toast.error(getStandardErrorMessage(error));
    },
  });
  const date = lookup.fetchedAt ? new Date(lookup.fetchedAt) : null;
  const hasDate = date && Number.isFinite(date.getTime());
  const saved = hasDate
    ? "Saved " +
      date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year:
          date.getFullYear() === new Date().getFullYear()
            ? undefined
            : "numeric",
      })
    : "Saved";
  const hint =
    (lookup.missing
      ? "No saved " + label
      : (hasDate ? date.toLocaleString() : saved) + " · " + label) +
    ". Review the price before spending credits.";
  return (
    <span className="o-lookup" title={hint}>
      {!compact && !lookup.missing ? (
        <span className="o-hint">{saved}</span>
      ) : null}
      <PaidSearchActions
        outOfCredits={false}
        onRetry={() => refresh.mutate(lookup)}
        retrying={refresh.isPending}
        label="Refresh"
        ariaLabel={"Refresh " + label}
      />
    </span>
  );
}

export function MissingLookup({ lookup, label }: Props) {
  return (
    <div className="o-msg o-compact">
      <h3>No saved {label}</h3>
      <p>Refresh to check the price. You decide whether to spend credits.</p>
      <LookupRefresh lookup={lookup} label={label} />
    </div>
  );
}
