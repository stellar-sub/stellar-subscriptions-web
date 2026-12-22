# Avoid hydration mismatch from the user-agent link (#475)

## Summary
`installUrl` read `navigator` during render, so server and client HTML differed.
The page now renders a deterministic default and refines the link in an effect
after hydration.

## Changes
- `app/onboarding/page.tsx`: `installUrl` is a `useState(FREIGHTER_URL)` updated
  in `useEffect` from `navigator.userAgent`; the shared
  `getFreighterInstallUrl` helper is unchanged.
- `app/onboarding/page.test.tsx` (new): verifies the server default and
  user-agent specific URLs.

## Acceptance criteria
- [x] `navigator` is no longer read during render.
- [x] A sensible server default (FREIGHTER_URL) is kept.

## Validation
Focused unit test included; not executed here (node_modules not installed).

closes #475
