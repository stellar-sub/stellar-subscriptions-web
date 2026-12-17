import type { Plan } from "@/types";

export interface ActivePlanPage {
  plans: Plan[];
  nextCursor: number | null;
}

/** First pass: paging driver; deployed get_active_plans_page decoding remains. */
export async function collectActivePlanPages(
  readPage: (cursor: number | null, limit: number) => Promise<ActivePlanPage>,
  limit = 50,
): Promise<Plan[]> {
  if (!Number.isInteger(limit) || limit <= 0) throw new RangeError("limit must be a positive integer");
  const plans = new Map<number, Plan>();
  const seen = new Set<number>();
  let cursor: number | null = null;
  do {
    const page = await readPage(cursor, limit);
    for (const plan of page.plans) plans.set(plan.id, plan);
    cursor = page.nextCursor;
    if (cursor !== null) {
      if (seen.has(cursor)) throw new Error("Plan pagination cursor did not advance");
      seen.add(cursor);
    }
  } while (cursor !== null);
  return [...plans.values()];
}
