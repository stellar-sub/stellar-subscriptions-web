/**
 * Soroban RPC engine: network configuration, read-only simulation, and the
 * build → simulate → sign → submit → confirm pipeline for writes.
 *
 * Per-contract bindings live in `lib/contracts.ts`; this module knows nothing
 * about subscriptions.
 */

import {
  Account,
  Address,
  BASE_FEE,
  Contract,
  Networks,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import type { Network, TxPhase, TxResult } from "@/types";
import { ContractError } from "@/lib/errors";

export { ContractError };

interface NetworkConfig {
  label: string;
  /** Primary RPC URL, kept for callers that only need one endpoint. */
  rpcUrl: string;
  /** Every configured RPC URL, primary first, for failover. */
  rpcUrls: string[];
  passphrase: string;
  explorer: string;
  /** Funded account used only as the source of read simulations. */
  readAccount: string | null;
}

/**
 * Parse a comma-separated RPC URL list into trimmed, non-empty URLs, keeping
 * the primary first. Falls back to `fallback` when nothing is configured.
 */
export function parseRpcUrls(raw: string | undefined, fallback: string): string[] {
  const urls = (raw ?? "")
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean);
  return urls.length > 0 ? urls : [fallback];
}

const TESTNET_RPC_URLS = parseRpcUrls(
  process.env.NEXT_PUBLIC_TESTNET_RPC_URL,
  "https://soroban-testnet.stellar.org",
);
const MAINNET_RPC_URLS = parseRpcUrls(process.env.NEXT_PUBLIC_MAINNET_RPC_URL, "https://mainnet.sorobanrpc.com");

export const NETWORKS: Record<Network, NetworkConfig> = {
  testnet: {
    label: "Testnet",
    rpcUrl: TESTNET_RPC_URLS[0],
    rpcUrls: TESTNET_RPC_URLS,
    passphrase: Networks.TESTNET,
    explorer: "https://stellar.expert/explorer/testnet",
    readAccount:
      process.env.NEXT_PUBLIC_TESTNET_READ_ACCOUNT || "GBQHBOJHJ3SPU5TYNOABLKIXOZQFMN25ZNALA3QC46Q3I4IN5Q2KXZXI",
  },
  mainnet: {
    label: "Mainnet",
    rpcUrl: MAINNET_RPC_URLS[0],
    rpcUrls: MAINNET_RPC_URLS,
    passphrase: Networks.PUBLIC,
    explorer: "https://stellar.expert/explorer/public",
    readAccount: process.env.NEXT_PUBLIC_MAINNET_READ_ACCOUNT || null,
  },
};

export const DEFAULT_NETWORK: Network = process.env.NEXT_PUBLIC_DEFAULT_NETWORK === "mainnet" ? "mainnet" : "testnet";

/** Approximate seconds per ledger on Stellar. */
export const LEDGER_SECONDS = 5;

export const explorerTxUrl = (network: Network, hash: string) => `${NETWORKS[network].explorer}/tx/${hash}`;
export const explorerAccountUrl = (network: Network, account: string) =>
  `${NETWORKS[network].explorer}/account/${account}`;
export const explorerContractUrl = (network: Network, id: string) => `${NETWORKS[network].explorer}/contract/${id}`;

const servers = new Map<Network, rpc.Server[]>();
/** Index of the RPC URL currently preferred for each network. */
const activeIndex = new Map<Network, number>();

function serversFor(network: Network): rpc.Server[] {
  let list = servers.get(network);
  if (!list) {
    list = NETWORKS[network].rpcUrls.map(
      (url) => new rpc.Server(url, { allowHttp: url.startsWith("http://") }),
    );
    servers.set(network, list);
  }
  return list;
}

/** The RPC server currently preferred for `network` (the primary until it fails). */
export function getServer(network: Network): rpc.Server {
  const list = serversFor(network);
  return list[activeIndex.get(network) ?? 0] ?? list[0];
}

/**
 * Run `fn` against the preferred RPC server for `network`, failing over to the
 * next configured URL when a call fails. Each endpoint gets its own retry
 * budget via {@link withRetry}; once an endpoint is exhausted the next one is
 * tried, and the last error is rethrown if every endpoint fails.
 */
export async function withRpc<T>(network: Network, fn: (server: rpc.Server) => Promise<T>): Promise<T> {
  const list = serversFor(network);
  const start = activeIndex.get(network) ?? 0;
  let lastError: unknown;
  for (let offset = 0; offset < list.length; offset++) {
    const index = (start + offset) % list.length;
    try {
      const result = await withRetry(() => fn(list[index]));
      activeIndex.set(network, index);
      return result;
    } catch (e) {
      lastError = e;
      // Contract errors are deterministic: retrying another node won't help.
      if (e instanceof ContractError) throw e;
    }
  }
  throw lastError;
}

/**
 * A failure with a message safe to show a person, plus an optional raw
 * `detail` for the console and an optional contract error `code`.
 */
export class ContractError extends Error {
  readonly detail?: string;
  readonly code?: number;
  /** Set when a submitted transaction's confirmation timed out (#460). */
  readonly hash?: string;
  constructor(message: string, detail?: string, code?: number, hash?: string) {
    super(message);
    this.name = "ContractError";
    this.detail = detail;
    this.code = code;
    this.hash = hash;
  }
}

/** Contract error code → sentence, one table per contract. */
export type ErrorTable = Record<number, string>;

/**
 * Host error codes that mean the payer cannot cover the transfer: the token
 * contract's `InsufficientBalance` (contract error #10) and the classic
 * `BalanceError` / `TrustLineMissing` host errors.
 */
const INSUFFICIENT_FUNDS_HOST_CODES = new Set([10, 13]);

/** Turn a raw simulation / host error into a sentence using `errors`. */
export function explainError(raw: string, errors: ErrorTable): ContractError {
  const match = /Error\(Contract,\s*#(\d+)\)/.exec(raw);
  if (match) {
    const code = Number(match[1]);
    return new ContractError(errors[code] ?? `The contract rejected this (error ${code}).`, raw, code);
  }
  const host = /Error\((?:Storage|Auth|Context|WasmVm|Value|Budget),\s*#(\d+)\)/.exec(raw);
  if (host && INSUFFICIENT_FUNDS_HOST_CODES.has(Number(host[1]))) {
    return new ContractError("The account doesn't hold enough of this token.", raw);
  }
  return new ContractError("The network couldn't complete this request.", raw);
}

export const arg = {
  address: (v: string): xdr.ScVal => new Address(v).toScVal(),
  string: (v: string): xdr.ScVal => nativeToScVal(v, { type: "string" }),
  u32: (v: number): xdr.ScVal => nativeToScVal(v, { type: "u32" }),
  u64: (v: number | bigint): xdr.ScVal => nativeToScVal(BigInt(v), { type: "u64" }),
  i128: (v: bigint): xdr.ScVal => nativeToScVal(v, { type: "i128" }),
};

const RETRIES = 3;

/**
 * Run `fn`, retrying transient RPC failures with exponential back-off.
 *
 * Public RPC nodes rate-limit bursts, so a call is attempted at most
 * `RETRIES` (3) times. Between attempts it waits
 * `300ms × 2^attempt + jitter`, where jitter is up to 200ms of random delay
 * (so roughly 300–500ms, then 600–800ms). Only transient errors are retried:
 * HTTP 429 / rate-limit responses, timeouts, and network / fetch failures.
 * Anything else — contract errors in particular — is rethrown immediately,
 * as is the last transient error once the attempts are exhausted.
 */
async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < RETRIES; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      const message = e instanceof Error ? e.message : String(e);
      const transient = /429|rate.?limit|too many|timeout|network|fetch failed/i.test(message);
      if (!transient || attempt === RETRIES - 1) throw e;
      await sleep(300 * 2 ** attempt + Math.random() * 200);
    }
  }
  throw lastError;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** A Soroban contract id is a 56-character strkey starting with `C`. */
const CONTRACT_ID_RE = /^C[A-Z2-7]{55}$/;

/** True when `id` looks like a valid Soroban contract id. */
export function isContractId(id: string): boolean {
  return CONTRACT_ID_RE.test(id);
}

/**
 * Call a contract function read-only by simulating it. Nothing is signed or
 * submitted. Returns the decoded native value.
 */
export async function readContract<T>(
  network: Network,
  contractId: string,
  method: string,
  args: xdr.ScVal[],
  errors: ErrorTable,
): Promise<T> {
  if (!isContractId(contractId)) {
    throw new ContractError("Invalid contract id");
  }
  const source = NETWORKS[network].readAccount;
  if (!source) {
    throw new ContractError(`Reading from ${NETWORKS[network].label} isn't configured.`);
  }
  const tx = new TransactionBuilder(new Account(source, "0"), {
    fee: BASE_FEE,
    networkPassphrase: NETWORKS[network].passphrase,
  })
    .addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(30)
    .build();

  const sim = await withRpc(network, (server) => server.simulateTransaction(tx));
  if (rpc.Api.isSimulationError(sim)) throw explainError(sim.error, errors);
  const retval = sim.result?.retval;
  return (retval ? scValToNative(retval) : undefined) as T;
}

/** Everything a write needs: who signs, on which network, and progress. */
export interface WriteCtx {
  network: Network;
  source: string;
  sign: (xdr: string) => Promise<string>;
  onPhase?: (phase: TxPhase) => void;
}

/**
 * Invoke a contract function as `ctx.source`. Simulates first, so a contract
 * rejection is reported before the wallet is ever asked to sign, then signs
 * through `ctx.sign`, submits, and waits for the ledger to confirm.
 */
export async function invokeContract(
  ctx: WriteCtx,
  contractId: string,
  method: string,
  args: xdr.ScVal[],
  errors: ErrorTable,
): Promise<TxResult> {
  const passphrase = NETWORKS[ctx.network].passphrase;

  ctx.onPhase?.("building");
  const account = await withRpc(ctx.network, (server) => server.getAccount(ctx.source)).catch((e: unknown) => {
    throw new ContractError(
      "This account isn't funded on this network yet, so it can't send transactions.",
      e instanceof Error ? e.message : String(e),
    );
  });
  const built = new TransactionBuilder(account, { fee: BASE_FEE, networkPassphrase: passphrase })
    .addOperation(new Contract(contractId).call(method, ...args))
    .setTimeout(120)
    .build();

  const sim = await withRpc(ctx.network, (server) => server.simulateTransaction(built));
  if (rpc.Api.isSimulationError(sim)) throw explainError(sim.error, errors);
  const prepared = rpc.assembleTransaction(built, sim).build();

  ctx.onPhase?.("signing");
  const signed = TransactionBuilder.fromXDR(await ctx.sign(prepared.toXDR()), passphrase);

  ctx.onPhase?.("submitting");
  const sent = await server.sendTransaction(signed);
  if (sent.status 

/* … truncated 3465 chars — edit only what you need near the top … */
  const sent = await withRpc(ctx.network, (server) => server.sendTransaction(signed));
  if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER") {
    throw new ContractError(
      sent.status === "TRY_AGAIN_LATER"
        ? "The network is busy. Nothing was charged — try again in a moment."
        : "The network rejected the transaction. Nothing was changed.",
      JSON.stringify(sent.errorResult ?? sent),
    );
  }

  ctx.onPhase?.("confirming");
  const final = await confirm(ctx.network, sent.hash);
  if (final.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new ContractError(
      "The transaction was included but failed, so nothing changed on-chain.",
      `${sent.hash}: ${JSON.stringify(final.status)}`,
    );
  }

  let returnValue: unknown;
  if (final.returnValue) {
    try {
      returnValue = scValToNative(final.returnValue);
    } catch {
      returnValue = undefined;
    }
  }
  return { hash: sent.hash, returnValue };
}

async function confirm(
  network: Network,
  hash: string,
  timeoutMs = 60_000,
): Promise<rpc.Api.GetTransactionResponse> {
  const started = Date.now();
  for (;;) {
    const res = await withRpc(network, (server) => server.getTransaction(hash));
    if (res.status !== rpc.Api.GetTransactionStatus.NOT_FOUND) return res;
    if (Date.now() - started > timeoutMs) {
      throw new ContractError(
        "Still waiting for the network to confirm. It may yet succeed — check the explorer before retrying.",
        hash,
        undefined,
        hash,
      );
    }
    await sleep(2_000);
  }
}

/**
 * Re-check a submitted transaction's status without waiting. Returns the raw
 * RPC response so callers can tell "not found yet" from a final outcome.
 */
export async function checkTransaction(network: Network, hash: string): Promise<rpc.Api.GetTransactionResponse> {
  return withRetry(() => getServer(network).getTransaction(hash));
}

export async function getLatestLedger(network: Network): Promise<number> {
  const res = await withRpc(network, (server) => server.getLatestLedger());
  return res.sequence;
}

/** Events fetched per page by {@link walkEvents}. */
export const PAGE_SIZE = 200;
/** Upper bound on pages walked by {@link walkEvents}. */
export const MAX_PAGES = 40;
/**
 * Ledgers of slack added to the node's oldest retained ledger when computing
 * an event window start. The oldest ledger advances every few seconds, so
 * starting a little inside the window avoids "startLedger must be within the
 * ledger range" when it moves between our two requests. 200 ledgers is roughly
 * 20 minutes at the ~5s average close time — far more than the few seconds of
 * drift between requests, while still covering nearly the whole window.
 */
export const WINDOW_MARGIN = 200;

/** The first ledger to request events from, given the node's oldest ledger. */
export function eventWindowStart(oldestLedger: number): number {
  return oldestLedger + WINDOW_MARGIN;
}

/**
 * The ledger encoded in a paging cursor. Cursors are `toid` values: the
 * ledger sequence shifted left by 32 bits, plus a transaction/op index.
 */
export function cursorLedger(cursor: string): number {
  return Math.floor(Number(BigInt(cursor) >> 32n));
}

/**
 * Walk a contract's events from `startLedger` forward, page by page, decoding
 * each event with `decoder`. Stops once the cursor catches up with the latest
 * ledger or after {@link MAX_PAGES} pages.
 */
export async function walkEvents<T>(
  server: rpc.Server | Network,
  filters: rpc.Api.EventFilter[],
  decoder: (event: rpc.Api.EventResponse) => T,
  startLedger: number,
): Promise<{ events: T[]; latestLedger: number; truncated: boolean }> {
  const events: T[] = [];
  let cursor: string | undefined;
  let latestLedger = startLedger;
  let truncated = true;

  for (let page = 0; page < MAX_PAGES; page++) {
    const params = {
      startLedger: cursor ? undefined : startLedger,
      cursor,
      filters,
      limit: PAGE_SIZE,
    };
    const res =
      typeof server === "string"
        ? await withRpc(server, (s) => s.getEvents(params))
        : await withRetry(() => server.getEvents(params));
    latestLedger = res.latestLedger;
    for (const event of res.events) events.push(decoder(event));
    if (!res.cursor || cursorLedger(res.cursor) >= res.latestLedger) {
      truncated = false;
      break;
    }
    cursor = res.cursor;
  }

  return { events, latestLedger, truncated };
}

/** Oldest and latest ledger the RPC node still holds events for. */
export async function getEventWindow(network: Network): Promise<{ oldest: number; latest: number }> {
  const health = await withRpc(network, (server) => server.getHealth());
  return { oldest: health.oldestLedger, latest: health.latestLedger };
}
