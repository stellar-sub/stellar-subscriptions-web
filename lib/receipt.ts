/**
 * Receipt generation for charge events (#36, #515).
 *
 * Built from the shared `ChargeEvent`/`Subscription`/`TokenInfo` types
 * (`types/index.ts`) rather than a separate, narrower shape, so a receipt
 * always reflects the real event: which subscription was charged, on
 * which network, and the amount formatted with the token's own decimals
 * and symbol instead of a raw unit count and a bare contract id.
 */

import { formatAmount } from "./format";
import { explorerTxUrl } from "./stellar";
import type { ChargeEvent, Network, Subscription, TokenInfo } from "@/types";

export interface ReceiptData {
  event: ChargeEvent;
  subscription: Pick<Subscription, "id">;
  token: TokenInfo;
  network: Network;
}

/**
 * Escape HTML metacharacters so values can be safely interpolated into HTML.
 */
export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDateParts(date: Date): { date: string; time: string } {
  return {
    date: date.toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }),
    time: date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }),
  };
}

/**
 * Generate a plain-text receipt for a charge event.
 * Suitable for printing or downloading.
 */
export function generateReceiptText({ event, subscription, token, network }: ReceiptData): string {
  const { date: formattedDate, time: formattedTime } = formatDateParts(event.closedAt);
  const amount = formatAmount(event.amount, token.decimals);
  const explorerUrl = explorerTxUrl(network, event.txHash);

  return `
═══════════════════════════════════════════════════════════════
                        CHARGE RECEIPT
═══════════════════════════════════════════════════════════════

Date:                      ${formattedDate} at ${formattedTime}
Amount:                    ${amount} ${token.symbol}
Subscription:              #${subscription.id}
Merchant:                  ${event.merchant}
Network:                   ${network}
Transaction Hash:          ${event.txHash}

───────────────────────────────────────────────────────────────

This receipt confirms that the charge has been processed on the
Stellar blockchain. Keep this for your records.

View this transaction on Stellar Explorer:
${explorerUrl}

═══════════════════════════════════════════════════════════════
`.trim();
}

/**
 * Generate HTML for a printable receipt.
 */
export function generateReceiptHTML({ event, subscription, token, network }: ReceiptData): string {
  const { date: formattedDate, time: formattedTime } = formatDateParts(event.closedAt);
  const amount = formatAmount(event.amount, token.decimals);
  const explorerUrl = explorerTxUrl(network, event.txHash);

  const safeAmount = escapeHtml(amount);
  const safeSymbol = escapeHtml(token.symbol);
  const safeSubscriptionId = escapeHtml(String(subscription.id));
  const safeMerchant = escapeHtml(event.merchant);
  const safeNetwork = escapeHtml(network);
  const safeHash = escapeHtml(event.txHash);
  const safeExplorerUrl = escapeHtml(explorerUrl);
  const safeDate = escapeHtml(formattedDate);
  const safeTime = escapeHtml(formattedTime);

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Receipt - ${safeAmount} ${safeSymbol}</title>
  <style>
    body {
      font-family: system-ui, -apple-system, sans-serif;
      max-width: 600px;
      margin: 0 auto;
      padding: 20px;
      background: white;
    }
    .receipt {
      border: 2px solid #333;
      padding: 30px;
      margin: 20px 0;
    }
    h1 {
      text-align: center;
      font-size: 24px;
      margin: 0 0 30px 0;
    }
    .divider {
      border-top: 1px solid #ccc;
      margin: 20px 0;
    }
    .row {
      display: flex;
      justify-content: space-between;
      padding: 10px 0;
      font-size: 14px;
    }
    .label {
      font-weight: bold;
      color: #666;
    }
    .value {
      text-align: right;
      word-break: break-all;
    }
    .footer {
      text-align: center;
      font-size: 12px;
      color: #999;
      margin-top: 30px;
    }
    @media print {
      body { margin: 0; padding: 0; }
      .receipt { border-width: 1px; margin: 0; }
    }
  </style>
</head>
<body>
  <div class="receipt">
    <h1>Charge Receipt</h1>
    <div class="row">
      <span class="label">Date</span>
      <span class="value">${safeDate} at ${safeTime}</span>
    </div>
    <div class="row">
      <span class="label">Amount</span>
      <span class="value"><strong>${safeAmount} ${safeSymbol}</strong></span>
    </div>
    <div class="row">
      <span class="label">Subscription</span>
      <span class="value">#${safeSubscriptionId}</span>
    </div>
    <div class="row">
      <span class="label">Merchant</span>
      <span class="value">${safeMerchant}</span>
    </div>
    <div class="row">
      <span class="label">Network</span>
      <span class="value">${safeNetwork}</span>
    </div>
    <div class="divider"></div>
    <div class="row">
      <span class="label">Transaction Hash</span>
      <span class="value"><code>${safeHash}</code></span>
    </div>
    <div class="footer">
      <p>This receipt confirms that the charge has been processed on the Stellar blockchain.</p>
      <p>Keep this for your records. <a href="${safeExplorerUrl}">View on Stellar Explorer</a>.</p>
    </div>
  </div>
</body>
</html>
  `.trim();
}
