"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/ui/ErrorState";

/**
 * Segment error boundary for /subscriptions and its routes (e.g.
 * /subscriptions/[id]). Catches render/data-loading errors here instead of
 * falling through to the app-wide boundary, so retrying only re-renders
 * this segment.
 */
export default function SubscriptionsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto w-full max-w-page px-4 py-16">
      <ErrorState error={error} title="Couldn't load your subscriptions" onRetry={reset} />
    </div>
  );
}
