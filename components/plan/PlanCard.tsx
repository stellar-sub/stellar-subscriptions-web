"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { describeInterval, maxCharges, pluralize, shortAddress } from "@/lib/format";
import { TokenAmount } from "@/components/ui/TokenAmount";
import { CopyButton } from "@/components/ui/CopyButton";
import type { Plan } from "@/types";
import { PlanBadge } from "./PlanBadge";

const LEDGER_SECONDS = 5;

export function PlanCard({
  plan,
  latestLedger,
  latestClosedAt,
}: {
  plan: Plan;
  latestLedger?: number | null;
  latestClosedAt?: number | null;
}) {
  const intervalLabel = describeInterval(plan.intervalLedgers);
  const created =
    latestLedger != null && latestClosedAt != null
      ? new Date(latestClosedAt - (latestLedger - plan.createdAt) * LEDGER_SECONDS * 1000)
      : null;
  const createdLabel = created
    ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(created)
    : null;
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);
  return (
    <div className="card group relative flex flex-col gap-4 p-5 transition hover:border-brand/50">
      <Link
        href={`/plans/${plan.id}`}
        className="flex flex-col gap-4 after:absolute after:inset-0 after:content-['']"
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-semibold text-fg group-hover:text-brand">{plan.name}</h3>
          <PlanBadge active={plan.active} />
        </div>
        <p className="text-2xl font-semibold text-fg">
          <TokenAmount token={plan.token} value={plan.amountPerPeriod} />
          <span className="ml-1 text-sm font-normal text-muted">{intervalLabel}</span>
        </p>
        <dl className="mt-auto grid grid-cols-2 gap-2 text-xs text-muted">
          <div>
            <dt>Suggested cap</dt>
            <dd className="text-fg">
              <TokenAmount token={plan.token} value={plan.defaultCap} />
            </dd>
          </div>
          <div>
            <dt>At most</dt>
            <dd className="text-fg">{pluralize(maxCharges(plan.defaultCap, plan.amountPerPeriod), "charge")}</dd>
          </div>
          <div className="col-span-2">
            <dt>Merchant</dt>
            <dd className="font-mono text-fg">{shortAddress(plan.merchant)}</dd>
          </div>
          {createdLabel && (
            <div className="col-span-2">
              <dt>Created</dt>
              <dd className="text-fg" title="Estimated from ledger sequence; approximate">
                ≈ {createdLabel}
              </dd>
            </div>
          )}
        </dl>
      </Link>
      <div className="relative z-10 flex justify-end">
        <CopyButton value={`${origin}/plans/${plan.id}`} label="Copy link" iconOnly />
      </div>
    </div>
  );
}
