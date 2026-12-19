"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSubscriptions } from "@/hooks/useSubscriptions";
import { useTx } from "@/hooks/useTx";
import { pauseSubscription } from "@/lib/contract";
import { sortForDisplay } from "@/lib/subscription";
import { scoreHealth, type HealthLevel } from "@/lib/subscription-health";
import { CommittedSpend } from "@/components/subscription/CommittedSpend";
import { SubscriptionCard } from "@/components/subscription/SubscriptionCard";
import { AllowanceBanner } from "@/components/subscription/AllowanceBanner";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingBlock } from "@/components/ui/Spinner";
import { RequireWallet } from "@/components/wallet/RequireWallet";
import { SubStatus, type Subscription } from "@/types";

const BASE_TITLE = "My Subscriptions";

export type SortKey = "default" | "amount" | "next-charge";

const VALID_STATUSES = ["all", "active", "paused", "cancelled", "exhausted"] as const;
type StatusFilter = (typeof VALID_STATUSES)[number];

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "default", label: "Default" },
  { value: "amount", label: "Amount" },
  { value: "next-charge", label: "Next charge" },
];

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
  { value: "cancelled", label: "Cancelled" },
  { value: "exhausted", label: "Exhausted" },
];

const STATUS_PARAM_TO_ENUM: Record<Exclude<StatusFilter, "all">, SubStatus> = {
  active: SubStatus.Active,
  paused: SubStatus.Paused,
  cancelled: SubStatus.Cancelled,
  exhausted: SubStatus.Exhausted,
};

/** Browser-tab title: the active count once loaded, the bare title otherwise. */
function subscriptionsTitle(activeCount: number | undefined): string {
  return activeCount === undefined ? BASE_TITLE : `${BASE_TITLE} (${activeCount})`;
}

function parseStatusParam(raw: string | null): StatusFilter {
  if (raw && (VALID_STATUSES as readonly string[]).includes(raw)) {
    return raw as StatusFilter;
  }
  return "all";
}

function parseSortParam(raw: string | null): SortKey {
  const valid: SortKey[] = ["default", "amount", "next-charge"];
  if (raw && valid.includes(raw as SortKey)) return raw as SortKey;
  return "default";
}

function applyFilter(subs: Subscription[], status: StatusFilter): Subscription[] {
  if (status === "all") return subs;
  const target = STATUS_PARAM_TO_ENUM[status];
  return subs.filter((s) => s.status === target);
}

function applySort(subs: Subscription[], sort: SortKey): Subscription[] {
  if (sort === "amount") {
    return [...subs].sort((a, b) => Number(b.amountPerPeriod - a.amountPerPeriod));
  }
  if (sort === "next-charge") {
    return [...subs].sort((a, b) => a.nextChargeLedger - b.nextChargeLedger);
  }
  return sortForDisplay(subs);
}

export default function MySubscriptionsPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold text-fg">My subscriptions</h1>
        <p className="max-w-2xl text-sm text-muted">
          Everything you&apos;ve authorized. Pause or cancel any of it here — a cancelled subscription can never be
          charged again.
        </p>
      </header>

      <Suspense fallback={<LoadingBlock label="Loading your subscriptions" />}>
        <RequireWallet purpose="see your subscriptions">{(address) => <Subscriptions address={address} />}</RequireWallet>
      </Suspense>
    </div>
  );
}

type PauseAllResult = { sub: Subscription; ok: boolean; error?: string };

function Subscriptions({ address }: { address: string }) {
  const subs = useSubscriptions(address);
  const router = useRouter();
  const searchParams = useSearchParams();
  const tx = useTx();

  const [pauseAllOpen, setPauseAllOpen] = useState(false);
  const [pauseAllRunning, setPauseAllRunning] = useState(false);
  const [pauseAllResults, setPauseAllResults] = useState<PauseAllResult[] | null>(null);

  const statusFilter = parseStatusParam(searchParams.get("status"));
  const sortKey = parseSortParam(searchParams.get("sort"));

  const activeSubs = subs.data?.filter((sub) => sub.status === SubStatus.Active) ?? [];
  const activeCount = subs.data ? activeSubs.length : undefined;

  useEffect(() => {
    document.title = subscriptionsTitle(activeCount);
  }, [activeCount]);

  // Don't leave a stale count behind when the list unmounts (e.g. wallet disconnects).
  useEffect(
    () => () => {
      document.title = BASE_TITLE;
    },
    [],
  );

  async function runPauseAll() {
    setPauseAllRunning(true);
    const results: PauseAllResult[] = [];
    for (const sub of activeSubs) {
      try {
        await tx.run(() => pauseSubscription(address, sub.id));
        results.push({ sub, ok: true });
      } catch (err) {
        results.push({ sub, ok: false, error: err instanceof Error ? err.message : String(err) });
      }
    }
    setPauseAllResults(results);
    setPauseAllRunning(false);
    setPauseAllOpen(false);
    subs.reload();
  }

  function updateParams(updates: { status?: StatusFilter; sort?: SortKey }) {
    const params = new URLSearchParams(searchParams.toString());
    if (updates.status !== undefined) {
      if (updates.status === "all") {
        params.delete("status");
      } else {
        params.set("status", updates.status);
      }
    }
    if (updates.sort !== undefined) {
      if (updates.sort === "default") {
        params.delete("sort");
      } else {
        params.set("sort", updates.sort);
      }
    }
    const qs = params.toString();
    // Filter/sort changes update in-place — no new history entry.
    router.replace(qs ? `?${qs}` : "?");
  }

  if (subs.error) {
    return <ErrorState error={subs.error} title="Couldn't load your subscriptions" onRetry={subs.reload} />;
  }
  if (!subs.data) return <LoadingBlock label="Loading your subscriptions" />;

  if (subs.data.length === 0) {
    return (
      <EmptyState
        title="No subscriptions yet"
        description="When you subscribe to a plan, it shows up here with your cap, what's been charged, and controls to pause or cancel."
        action={
          <Link href="/plans" className="btn-primary">
            Browse plans
          </Link>
        }
      />
    );
  }

  const filtered = applyFilter(subs.data, statusFilter);
  const ordered = applySort(filtered, sortKey);
  // scoreHealth uses its own Subscription shape (status as string); map across.
  const healthInput = subs.data.map((s) => ({
    id: String(s.id),
    amount: Number(s.amountPerPeriod),
    status:
      s.status === SubStatus.Active
        ? "active"
        : s.status === SubStatus.Paused
          ? "paused"
          : s.status === SubStatus.Exhausted
            ? "exhausted"
            : "cancelled",
  }));
  const health = scoreHealth(healthInput, subs.balances ?? [], subs.allowances ?? []);

  return (
    <div className="space-y-6">
      <HealthBadge health={health} />
      <AllowanceBanner subs={subs.data} />
      <CommittedSpend subs={subs.data} />

      {activeSubs.length > 0 && (
        <div>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setPauseAllResults(null);
              setPauseAllOpen(true);
            }}
          >
            Pause all
          </button>
        </div>
      )}

      {pauseAllResults && (
        <div className="rounded border border-border bg-surface p-4" role="status">
          <h2 className="mb-2 text-sm font-semibold text-fg">Pause all results</h2>
          <ul className="space-y-1 text-sm">
            {pauseAllResults.map(({ sub, ok, error }) => (
              <li key={sub.id} className={ok ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}>
                Subscripti

/* … truncated 182 chars — edit only what you need near the top … */
