import { describe, it, expect, vi, afterEach } from 'vitest';
import { getServer } from '@/lib/stellar';
import { isAccountFunded, getFriendbotUrl } from './stellar-account';

vi.mock('@/lib/stellar', () => ({
  getServer: vi.fn(),
}));

const mockedGetServer = vi.mocked(getServer);

describe('isAccountFunded', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    mockedGetServer.mockReset();
  });

  it('returns true when the account exists', async () => {
    const getAccount = vi.fn().mockResolvedValue({} as never);
    mockedGetServer.mockReturnValue({ getAccount } as never);

    const result = await isAccountFunded('GABC123', 'testnet');
import { describe, it, expect, vi, afterEach } from "vitest";
import { getServer } from "@/lib/stellar";
import { isAccountFunded, getFriendbotUrl } from "./stellar-account";

vi.mock("@/lib/stellar", () => ({
  getServer: vi.fn(),
}));

describe("isAccountFunded", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("returns true when the account exists", async () => {
    const getAccount = vi.fn().mockResolvedValue({} as never);
    vi.mocked(getServer).mockReturnValue({ getAccount } as never);

    const result = await isAccountFunded("GABC123", "testnet");

    expect(getServer).toHaveBeenCalledWith("testnet");
    expect(result).toBe(true);
    expect(mockedGetServer).toHaveBeenCalledWith('testnet');
  });

  it('returns false when the account is not found', async () => {
    const getAccount = vi.fn().mockRejectedValue(new Error('account not found'));
    mockedGetServer.mockReturnValue({ getAccount } as never);

    const result = await isAccountFunded('GABC123', 'testnet');
  it("returns false when the account is not found", async () => {
    const getAccount = vi.fn().mockRejectedValue(new Error("account not found"));
    vi.mocked(getServer).mockReturnValue({ getAccount } as never);

    const result = await isAccountFunded("GABC123", "testnet");

    expect(result).toBe(false);
  });

  it('re-throws unexpected errors', async () => {
    const unexpectedError = new Error('unexpected failure');
    const getAccount = vi.fn().mockRejectedValue(unexpectedError);
    mockedGetServer.mockReturnValue({ getAccount } as never);

    await expect(isAccountFunded('GABC123', 'testnet')).rejects.toThrow(
      'unexpected failure',
    );
  it("re-throws unexpected errors", async () => {
    const getAccount = vi.fn().mockRejectedValue(new Error("unexpected failure"));
    vi.mocked(getServer).mockReturnValue({ getAccount } as never);

    await expect(isAccountFunded("GABC123", "testnet")).rejects.toThrow("unexpected failure");
  });
});

describe("getFriendbotUrl", () => {
  it("URL-encodes the address correctly", () => {
    const address = "GABC+DEF/123";

    const url = getFriendbotUrl(address);

    expect(url).toContain(encodeURIComponent(address));
  });
});
