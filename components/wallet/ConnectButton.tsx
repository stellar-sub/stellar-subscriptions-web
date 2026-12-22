"use client";

import { useEffect, useRef, useState } from "react";
import { useWallet } from "@/hooks/useWallet";
import { shortAddress } from "@/lib/format";
import { CopyButton } from "@/components/ui/CopyButton";
import { Spinner } from "@/components/ui/Spinner";

export function ConnectButton() {
  const { address, installed, connecting, error, connect, disconnect } = useWallet();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const closeMenu = (returnFocus: boolean) => {
    setMenuOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnOutsideClick = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) closeMenu(false);
    };
    const closeOnEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMenu(true);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen]);

  if (address) {
    // A plain disclosure, not the ARIA menu pattern: role="menu" commits to
    // arrow-key navigation and typeahead that this popup never implemented.
    // aria-expanded/aria-controls alone correctly describe a toggled panel.
    return (
      <div className="relative" ref={menuRef}>
        <button
          ref={triggerRef}
          type="button"
          className="btn-secondary font-mono"
          aria-expanded={menuOpen}
          aria-controls="wallet-menu"
          onClick={() => setMenuOpen((o) => !o)}
        >
          <span aria-hidden className="h-2 w-2 rounded-full bg-ok" />
          {shortAddress(address)}
        </button>
        {menuOpen && (
          <div id="wallet-menu" className="card absolute right-0 mt-2 w-64 space-y-3 p-3 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-mono text-xs text-muted" title={address}>
                {address}
              </span>
              <CopyButton value={address} />
            </div>
            <button
              type="button"
              className="btn-secondary w-full"
              onClick={() => {
                disconnect();
                closeMenu(true);
              }}
            >
              Disconnect
            </button>
          </div>
        )}
      </div>
    );
  }

  if (!installed) {
    return (
      <div className="flex flex-col items-end gap-2">
        <a href="https://freighter.app" target="_blank" rel="noreferrer" className="btn-primary">
          Install Freighter
        </a>
        <a href="/onboarding" className="text-xs text-muted hover:text-primary">
          Learn more
        </a>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end">
      <button type="button" className="btn-primary" onClick={() => void connect()} disabled={connecting}>
        {connecting && <Spinner label="Connecting" />}
        {connecting ? "Connecting…" : "Connect wallet"}
      </button>
      {error && (
        <p role="alert" className="absolute top-full mt-1 max-w-xs text-right text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
