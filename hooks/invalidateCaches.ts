import { invalidateAsyncCache } from "@/hooks/useAsync";
import { invalidatePlans } from "@/hooks/usePlans";
import { invalidateSubscriptions } from "@/hooks/useSubscriptions";

/** Invalidate every read cache after a confirmed write. */
export function invalidateAllCaches(): void {
  invalidateAsyncCache();
  invalidatePlans();
  invalidateSubscriptions();
}
