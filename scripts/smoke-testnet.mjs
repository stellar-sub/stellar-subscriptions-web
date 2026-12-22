/**
 * Testnet smoke test: reads the deployed contracts and prints a summary.
 *
 * Run with: node --import tsx scripts/smoke-testnet.mjs
 */

import {
  contractsFor,
  getRegistryStats,
  getSubscription,
  getSubscriptionsByMerchant,
  getSubscriptionsBySubscriber,
} from "@/lib/contracts";

const NETWORK = "testnet";

async function main() {
  const ids = contractsFor(NETWORK);
  if (!ids) {
    throw new Error(`Contracts are not deployed on ${NETWORK}`);
  }

  console.log(`Contracts on ${NETWORK}:`, ids);

  const stats = await getRegistryStats(NETWORK);
  console.log("Registry stats:", stats);

  const subscription = await getSubscription(NETWORK, 1);
  console.log("Subscription #1:", subscription);

  const bySubscriber = await getSubscriptionsBySubscriber(NETWORK, subscription.subscriber);
  console.log(`Subscriptions for ${subscription.subscriber}:`, bySubscriber.length);

  const byMerchant = await getSubscriptionsByMerchant(NETWORK, subscription.merchant);
  console.log(`Subscriptions for ${subscription.merchant}:`, byMerchant.length);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
