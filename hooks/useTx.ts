"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ContractError, checkTransaction, explorerTxUrl, type WriteCtx } from "@/lib/stellar";
import { useWallet } from "@/hooks/useWallet";
import { invalidateAllCaches } from "@/hooks/invalidateCaches";
import { useToast } from "@/components/ui/ToastProvider";
import type { TxPhase, TxResult } from "@/types";

export interface TxState {
  phase: TxPhase;
  hash: string | null;
  error: string | null;
  /** True from the first step until success or failure. */
  pending: boolean;
  /** Run one write, tracking its phases. Resolves to null on failure. */
  run: <T extends TxResult>(action: (ctx: WriteCtx) => Promise<T>) => Promise<T | null>;
  /** Re-check the status of a transaction whose confirmation timed out (#460). */
  recheck: () => Promise<void>;
  reset: () => void;
}

const PENDING: TxPhase[] = ["checking", "building", "signing", "submitting", "confirming"];

/** Drives a single on-chain write so the UI can show where it is. */
export function useTx(): TxState {
  const { writeCtx, network } = useWallet();
  const { toast } = useToast();
  const [phase, setPhase] = useState<TxPhase>("idle");
  const [hash, setHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Tracks the hash we've already toasted so each successful write fires once.
  const toastedHash = useRef<string | null>(null);
  // Guards against a second write starting while one is still in flight (#458).
  const inFlight = useRef(false);

  const reset = useCallback(() => {
    setPhase("idle");
    setHash(null);
    setError(null);
    toastedHash.current = null;
  }, []);

  // Centralized confirmation toast for every successful write (#213)
  useEffect(() => {
    if (phase !== "success" || !hash) return;
    if (toastedHash.current === hash) return;
    toastedHash.current = hash;
    toast({
      tone: "success",
      message: "Transaction confirmed",
      href: explorerTxUrl(network, hash),
    });
  }, [phase, hash, network, toast]);

  // Register beforeunload guard while transaction is pending (#35)
  useEffect(() => {
    if (!PENDING.includes(phase)) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
      return "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [phase]);

  const run = useCallback(
    async <T extends TxResult>(action: (ctx: WriteCtx) => Promise<T>): Promise<T | null> => {
      if (inFlight.current) return null;
      inFlight.current = true;
      setError(null);
      setHash(null);
      toastedHash.current = null;
      setPhase("building");
      try {
        const result = await action(writeCtx(setPhase));
        invalidateAllCaches();
        setHash(result.hash);
        setPhase("success");
        return result;
      } catch (e) {
        if (e instanceof ContractError && e.detail) console.error(e.message, e.detail);
        setError(e instanceof Error ? e.message : "Something went wrong. Nothing was changed.");
        // A confirm timeout still has a submitted hash worth keeping (#460).
        if (e instanceof ContractError && e.hash) {
          setHash(e.hash);
          setPhase("timeout");
        } else {
          setPhase("error");
        }
        return null;
      } finally {
        inFlight.current = false;
      }
    },
    [writeCtx],
  );

  const recheck = useCallback(async () => {
    if (!hash) return;
    setPhase("confirming");
    try {
      const res = await checkTransaction(network, hash);
      if (res.status === rpc.Api.GetTransactionStatus.SUCCESS) {
        setError(null);
        setPhase("success");
      } else if (res.status === rpc.Api.GetTransactionStatus.FAILED) {
        setError("The transaction was included but failed, so nothing changed on-chain.");
        setPhase("error");
      } else {
        setPhase("timeout");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't check the transaction. Try again in a moment.");
      setPhase("timeout");
    }
  }, [hash, network]);

  return { phase, hash, error, pending: PENDING.includes(phase), run, recheck, reset };
}