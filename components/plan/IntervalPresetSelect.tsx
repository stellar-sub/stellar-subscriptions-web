"use client";

import { INTERVAL_PRESETS, describeInterval } from "@/lib/format";

/** Initial reusable control; CreatePlanForm wiring is tracked in #397. */
export function IntervalPresetSelect({ ledgers, onChange }: { ledgers: number; onChange: (ledgers: number) => void }) {
  return <label className="flex flex-col gap-2">Billing interval
    <select value={ledgers} onChange={(event) => onChange(Number(event.target.value))}>
      {INTERVAL_PRESETS.map((preset) => <option key={preset.ledgers} value={preset.ledgers}>{preset.label}</option>)}
      {!INTERVAL_PRESETS.some((preset) => preset.ledgers === ledgers) && <option value={ledgers}>Custom: {ledgers} ledgers</option>}
    </select>
    <span className="text-xs">{describeInterval(ledgers)}</span>
  </label>;
}
