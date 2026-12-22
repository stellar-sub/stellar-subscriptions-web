import { NextResponse, type NextRequest } from "next/server";

/**
 * Soroban RPC origins the browser may call. Mirrors `NETWORKS` in `lib/stellar.ts`,
 * which cannot be imported here because middleware runs on the edge runtime.
 */
const RPC_ORIGINS = [
  ...(process.env.NEXT_PUBLIC_TESTNET_RPC_URL || "https://soroban-testnet.stellar.org").split(","),
  ...(process.env.NEXT_PUBLIC_MAINNET_RPC_URL || "https://mainnet.sorobanrpc.com").split(","),
]
  .map((url) => url.trim())
  .filter(Boolean)
  .map((url) => new URL(url).origin);

export function contentSecurityPolicy(nonce: string, isDev: boolean) {
  return [
    "default-src 'self'",
    // Next's hydration scripts and the theme script carry the per-request nonce.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    // React renders inline style attributes (e.g. the cap progress bar).
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    // RPC calls only. Freighter talks to the page through its extension, not fetch.
    `connect-src 'self' ${[...new Set(RPC_ORIGINS)].join(" ")}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const csp = contentSecurityPolicy(nonce, process.env.NODE_ENV !== "production");

  // Next reads the policy from the request headers to nonce its own scripts.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  return response;
}

export const config = {
  matcher: [{ source: "/((?!_next/static|_next/image|favicon.ico).*)" }],
};
