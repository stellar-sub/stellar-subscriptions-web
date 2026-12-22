import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { ConnectButton } from "./ConnectButton";
import { NetworkSelector } from "./NetworkSelector";
import { WalletContext, type WalletState } from "@/hooks/useWallet";

function renderWithWallet(
  value: Partial<WalletState>,
  ui: React.ReactNode = <ConnectButton />,
) {
  const contextValue = {
    address: null,
    network: "testnet",
    walletNetwork: "testnet",
    installed: true,
    connecting: false,
    error: null,
    accountSwitched: false,
    connect: vi.fn(),
    disconnect: vi.fn(),
    setNetwork: vi.fn(),
    clearAccountSwitchWarning: vi.fn(),
    writeCtx: vi.fn(),
    ...value,
  } as WalletState;

  return {
    ...render(
      <WalletContext.Provider value={contextValue}>{ui}</WalletContext.Provider>,
    ),
    contextValue,
  };
}

describe("ConnectButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows a prompt when no wallet extension is available", () => {
    renderWithWallet({ installed: false });
    expect(screen.getByRole("link", { name: /install freighter/i })).toBeInTheDocument();
  });

  it("renders a connect action when ready", () => {
    const { contextValue } = renderWithWallet({ installed: true });
    const button = screen.getByRole("button", { name: /connect/i });
    fireEvent.click(button);
    expect(contextValue.connect).toHaveBeenCalledTimes(1);
  });

  it("disables the button while connecting", () => {
    renderWithWallet({ installed: true, connecting: true });
    expect(screen.getByRole("button", { name: /connecting/i })).toBeDisabled();
  });

  it("shows the connected address and allows disconnect", () => {
    const { contextValue } = renderWithWallet({
      address: "GBKAVFZ5GCZMMIV3ZKZL5USKFYT5DBBZTY4P5V5J75ANHWTX7GASETK4",
    });
    fireEvent.click(screen.getByRole("button", { name: /GBKAVF/i }));
    fireEvent.click(screen.getByRole("button", { name: /disconnect/i }));
    expect(contextValue.disconnect).toHaveBeenCalledTimes(1);
  });

  // ── disclosure, not a fake ARIA menu (#473) ───────────────────────────────

  it("does not claim the ARIA menu pattern it never implements arrow-key/typeahead behavior for", () => {
    renderWithWallet({ address: "GBKAVFZ5GCZMMIV3ZKZL5USKFYT5DBBZTY4P5V5J75ANHWTX7GASETK4" });
    const trigger = screen.getByRole("button", { name: /GBKAVF/i });
    expect(trigger).not.toHaveAttribute("aria-haspopup");
    fireEvent.click(trigger);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem")).not.toBeInTheDocument();
  });

  it("closes on Escape and returns focus to the trigger button", () => {
    renderWithWallet({ address: "GBKAVFZ5GCZMMIV3ZKZL5USKFYT5DBBZTY4P5V5J75ANHWTX7GASETK4" });
    const trigger = screen.getByRole("button", { name: /GBKAVF/i });
    fireEvent.click(trigger);
    expect(screen.getByText(/GBKAVFZ5GCZMMIV3ZKZL5USKFYT5DBBZTY4P5V5J75ANHWTX7GASETK4/)).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByText(/GBKAVFZ5GCZMMIV3ZKZL5USKFYT5DBBZTY4P5V5J75ANHWTX7GASETK4/)).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("returns focus to the trigger after disconnecting", () => {
    renderWithWallet({ address: "GBKAVFZ5GCZMMIV3ZKZL5USKFYT5DBBZTY4P5V5J75ANHWTX7GASETK4" });
    const trigger = screen.getByRole("button", { name: /GBKAVF/i });
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("button", { name: /disconnect/i }));
    expect(trigger).toHaveFocus();
  });

  it("shows the connect error accessibly", () => {
    renderWithWallet({ installed: true, error: "User rejected the request" });
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent(/user rejected the request/i);
  });
});

describe("NetworkSelector", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the current network", () => {
    renderWithWallet({ network: "testnet" }, <NetworkSelector />);
    expect(screen.getByRole("combobox")).toBeInTheDocument();
  });

  it("is disabled while connected", () => {
    renderWithWallet(
      {
        network: "testnet",
        address: "GBKAVFZ5GCZMMIV3ZKZL5USKFYT5DBBZTY4P5V5J75ANHWTX7GASETK4",
      },
      <NetworkSelector />,
    );
    expect(screen.getByRole("combobox")).toBeDisabled();
  });
});
