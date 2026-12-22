"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isAccountFunded, getFriendbotUrl } from "@/lib/stellar-account";
import { useWallet } from "@/hooks/useWallet";

/**
 * Display a warning if connected on Testnet with an unfunded account.
 * Offer a Friendbot button to fund the account, or explain that Mainnet
 * accounts must be funded with real XLM.
 */
export function AccountFundingStatus() {
  const { address, network } = useWallet();
  const [funded, setFunded] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);
  // Identifies the latest funding check; responses from older checks are ignored.
  const requestIdRef = useRef(0);

  const checkFunding = useCallback(async () => {
    const requestId = ++requestIdRef.current;

    if (!address) {
      setFunded(null);
      setChecking(false);
      return;
    }

    setChecking(true);
    try {
      const isFunded = await isAccountFunded(address, network);
      if (requestId !== requestIdRef.current) return;
      setFunded(isFunded);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      console.error("Failed to check account funding status:", err);
      setFunded(null);
    } finally {
      if (requestId === requestIdRef.current) setChecking(false);
    }
  }, [address, network]);

  useEffect(() => {
    void checkFunding();
    return () => {
      // Invalidate in-flight checks when the address/network changes or on unmount.
      requestIdRef.current += 1;
    };
  }, [checkFunding]);

  useEffect(() => {
    const onFocus = () => {
      void checkFunding();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [checkFunding]);

  if (!address || funded === true || funded === null) {
    return null;
  }

  return (
    <div className="rounded-lg border border-warn/30 bg-warn/10 p-4 space-y-3">
      <p className="text-sm text-warn font-semibold">Account not funded</p>

      {network === "testnet" ? (
        <div className="space-y-2">
          <p className="text-sm text-muted">
            Your Testnet account needs to be funded before you can transact. Use Friendbot below.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={getFriendbotUrl(address)}
              target="_blank"
              rel="noreferrer"
              className="btn-primary inline-block text-sm py-2 px-3"
            >
              Fund with Friendbot
            </a>
            <button
              type="button"
              onClick={() => void checkFunding()}
              disabled={checking}
              className="btn-secondary text-sm py-2 px-3 disabled:opacity-50"
            >
              {checking ? "Checking…" : "Check again"}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-sm text-muted">
            Mainnet accounts must be funded with real XLM before you can transact. You can purchase
            XLM from an exchange or transfer from another account.
          </p>
          <button
            type="button"
            onClick={() => void checkFunding()}
            disabled={checking}
            className="btn-secondary text-sm py-2 px-3 disabled:opacity-50"
          >
            {checking ? "Checking…" : "Check again"}
          </button>
        </div>
      )}
    </div>
  );
}
