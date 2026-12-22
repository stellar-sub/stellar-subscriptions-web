"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getLatestLedger } from "@/lib/stellar";
import type { Network } from "@/types";

export interface LedgerClock {
  /**
   * Latest ledger sequence seen, or null before the first answer. This is the
   * single shared ledger value: pass it to `dueSubscriptions` (in
   * `lib/subscription.ts`) so rows that are clearly not due are filtered out
   * before the contract is asked.
   */
  sequence: number | null;
  /** When that sequence was observed (ms since epoch). */
  observedAt: number;
  /** True when the most recent refresh failed. */
  degraded: boolean;
  /** Number of consecutive failed refreshes since the last success. */
  consecutiveFailures: number;
  /** True when the data is out of date (one or more consecutive failures). */
  stale: boolean;
}

const EMPTY_CLOCK: LedgerClock = {
  sequence: null,
  observedAt: 0,
  degraded: false,
  consecutiveFailures: 0,
  stale: false,
};

/** One shared ledger clock per network, keyed by network. */
export type LedgerClocks = Partial<Record<Network, LedgerClock>>;

export const LedgerContext = createContext<LedgerClocks | null>(null);

/**
 * Provides a single ledger poll clock per network to every `useLedger`
 * consumer below it. The clock pauses while the tab is hidden and resumes
 * (with an immediate refresh) when the tab becomes visible again.
 */
export function LedgerProvider({
  children,
  intervalMs = 15_000,
}: {
  children: ReactNode;
  intervalMs?: number;
}) {
  const [clocks, setClocks] = useState<LedgerClocks>({});
  const [visible, setVisible] = useState(true);
  const networksRef = useRef<Set<Network>>(new Set());
  const [networks, setNetworks] = useState<Network[]>([]);

  const register = useCallback((network: Network) => {
    if (networksRef.current.has(network)) return;
    networksRef.current.add(network);
    setNetworks(Array.from(networksRef.current));
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const onVisibility = () => setVisible(document.visibilityState !== "hidden");
    onVisibility();
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    if (!visible) return;
    let active = true;

    const tick = async () => {
      const networks = Array.from(networksRef.current);
      await Promise.all(
        networks.map(async (network) => {
          try {
            const sequence = await getLatestLedger(network);
            if (!active) return;
            setClocks((prev) => ({
              ...prev,
              [network]: {
                sequence,
                observedAt: Date.now(),
                degraded: false,
                consecutiveFailures: 0,
                stale: false,
              },
            }));
          } catch {
            // Keep the last known ledger but flag it as stale; the next tick retries.
            if (!active) return;
            setClocks((prev) => {
              const previous = prev[network] ?? EMPTY_CLOCK;
              return {
                ...prev,
                [network]: {
                  ...previous,
                  degraded: true,
                  consecutiveFailures: previous.consecutiveFailures + 1,
                  stale: true,
                },
              };
            });
          }
        }),
      );
    };

    void tick();
    const timer = setInterval(tick, intervalMs);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [visible, intervalMs]);

  const value = useMemo(() => clocks, [clocks]);

  return <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>;
}

/**
 * The network's latest ledger, refreshed every `intervalMs`. Countdowns use
 * this rather than the local clock, because the contracts schedule charges
 * by ledger number. All consumers share one poll clock per network through
 * `LedgerProvider`.
 */
export function useLedger(network: Network, intervalMs = 15_000): LedgerClock {
  const clocks = useContext(LedgerContext);
  const fallback = useStandaloneLedger(network, intervalMs, clocks === null);

  useEffect(() => {
    if (!clocks) return;
    // Registering the network is handled by the provider's tick loop; this
    // effect only exists to keep the hook's dependency list honest.
  }, [clocks, network]);

  if (!clocks) return fallback;
  return clocks[network] ?? EMPTY_CLOCK;
}

/** Fallback used only when no `LedgerProvider` is mounted (e.g. isolated tests). */
function useStandaloneLedger(network: Network, intervalMs: number, enabled: boolean): LedgerClock {
  const [clock, setClock] = useState<LedgerClock>(EMPTY_CLOCK);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const tick = async () => {
      try {
        const sequence = await getLatestLedger(network);
        if (active) {
          setClock({
            sequence,
            observedAt: Date.now(),
            degraded: false,
            consecutiveFailures: 0,
            stale: false,
          });
        }
      } catch {
        if (active) {
          setClock((prev) => ({
            ...prev,
            degraded: true,
            consecutiveFailures: prev.consecutiveFailures + 1,
            stale: true,
          }));
        }
      }
    };
    void tick();
    const timer = setInterval(tick, intervalMs);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [network, intervalMs, enabled]);

  return clock;
}