import { useQuery } from "@tanstack/react-query";
import { ConfirmAction } from "@/client/components/optic";
import { useCostAsks } from "@/client/lib/costApproval";
import { TREG_TOP_UP_URL, tregBalanceQuery } from "@/client/lib/tregBalance";

/** Rounded up, so the price shown is never below the estimate. */
function price(usd: number) {
  return usd < 1
    ? `$${(Math.ceil(usd * 1000 - 1e-6) / 1000).toFixed(3)}`
    : `$${(Math.ceil(usd * 100 - 1e-6) / 100).toFixed(2)}`;
}

/** Shows what an action would take from the treg credit before it is spent. */
export function CostApprovalDialog() {
  const asks = useCostAsks();
  const open = asks.length > 0;
  const { data } = useQuery({ ...tregBalanceQuery, enabled: open });
  if (!open) return null;

  const usd = asks.reduce((sum, ask) => sum + ask.usd, 0);
  const balance = data?.balanceUsd ?? null;
  // Only the requests in this price: one that arrives during the click asks
  // on its own.
  const answer = (approved: boolean) => {
    for (const ask of asks) ask.answer(approved);
  };
  return (
    <ConfirmAction
      className="o-area-rank-tracking"
      title={`Spend up to ${price(usd)}?`}
      confirmLabel="Continue"
      tone="default"
      onConfirm={() => answer(true)}
      onClose={() => answer(false)}
      extra={
        <dl className="rt-cost">
          <div>
            <dt>Your treg credit</dt>
            <dd>{balance === null ? "…" : `$${balance.toFixed(2)}`}</dd>
          </div>
          <div>
            <dt>This costs up to</dt>
            <dd>{price(usd)}</dd>
          </div>
          {balance !== null && balance < usd ? (
            <p role="alert">
              Your credit may run out before this finishes.{" "}
              <a href={TREG_TOP_UP_URL} target="_blank" rel="noreferrer">
                Top up
              </a>
            </p>
          ) : (
            <div>
              <dt>Left after, at least</dt>
              <dd>
                {balance === null ? "…" : `$${(balance - usd).toFixed(2)}`}
              </dd>
            </div>
          )}
        </dl>
      }
    >
      This needs new data from treg. Nothing is spent if you cancel.
    </ConfirmAction>
  );
}
