# Agents station motion

## Executive summary

The [map geometry](../../hooks/draw/geometry.ts) currently places the Agents
station permanently outside the normal station ring so satellite orbits have
room. The [scene](../../hooks/draw/scene.ts) already knows which satellites
are visible, including those still fading. The [browser page](../../app/main.ts)
has a frame loop, but normally redraws once per second; the
[renderer](../../app/render.ts) replaces the SVG on redraw.

Use the normal ring when no satellite is visible and the existing outside
position while any satellite is visible. Glide between those positions in
about two seconds, with eased starts and stops. A new satellite during the
return glide reverses it from its current position. Reduced motion uses the
same positions without a glide.

## Design decisions

- Keep the radius of the station's tile, the existing orbit sizes and
  lifetime, and the other stations' positions unchanged, in both layouts.
- Keep timing and transition state in the browser. The drawing receives one
  normalized position for the Agents station and uses it consistently.
  Projections without animation state can pick the appropriate endpoint from
  the board and time. No board, event, adapter or settings changes.
- Preserve the shared drawing boundary and the self-contained page bundle
  ([ADR-003 and ADR-005](../ADR.md)). A transition must survive SVG replacement
  and complete even when no further events arrive.

## Phase 1: Resolve one position for the drawing

- [x] **Problem:** Every part of the map currently assumes a permanently
  displaced Agents station. **Affected files:**
  [geometry](../../hooks/draw/geometry.ts), [scene](../../hooks/draw/scene.ts),
  [trail](../../hooks/draw/trail.ts), the
  [drawing exports](../../hooks/draw.ts)/[view](../../hooks/view.ts) as needed,
  and [quality tests](../../app/test/quality.test.cjs).
  **Target state:** Sample one position between the existing two ring
  radii and use it for the tile, its spoke, route legs, effects and satellite
  orbits. Share the existing visible-crew rule with the browser so the
  station does not return early during fade.
  **Verification:** Test the resting, intermediate and outside positions,
  both layouts, and the visibility cutoff, including a satellite still fading.
  Check that attachments follow the same position.
  **Result:** Deterministic SVG tests passed for both layouts, shared
  attachments and the last satellite's hold/fade cutoff (`npm --prefix app test`).

## Phase 2: Drive the glide in the browser

- [x] **Problem:** The normal redraw cadence is too slow for a glide, and
  a CSS transition on the SVG would be lost when it is replaced.
  **Affected files:** [page](../../app/main.ts),
  [renderer](../../app/render.ts), a small timing helper if needed, and
  [quality tests](../../app/test/quality.test.cjs).
  **Target state:** Initialize at the first board's appropriate position.
  Sample an eased, roughly two-second transition at animation cadence only
  while the position changes. Drive the return from elapsed time, not from
  the next board event. Retarget from the current sample if a satellite
  reappears during the return. When reduced motion is enabled, settle
  directly at the target. Leave the log and feed on their ordinary update
  paths; do not rebuild them on animation-only frames.
  **Verification:** Use deterministic times to cover endpoints, reversal
  without a positional jump, idle completion, and reduced motion. Check the
  built page with synthetic local events if browser validation is available.
  **Result:** Deterministic tests drove the built page with synthetic boards
  and frame times. Endpoints, reversal, idle completion, reduced motion and
  map-only frames passed. A headless Chromium smoke test with synthetic
  local events also passed for the outward glide, orbit alignment, fade
  cutoff, reversal, full return and reduced motion.

## Phase 3: Document and verify

- [x] **Problem:** The guide currently describes Agents as permanently
  outside the ring. **Affected files:** [user guide](../../docs/usage.md).
  **Target state:** Explain the inward and outward positions and how reduced
  motion behaves. **Verification:** Run `cd app && npm test` (type check,
  bundle and tests) and record the result here.
  **Result:** `npm --prefix app test` passed typecheck, bundle build and all
  72 tests (0 failed, 0 skipped).

## Guard-rails

- Start on `feature/agents-station-motion`, preserving the existing worktree
  changes; do not commit or push.
- Keep the brain and Agents glyphs, palette, timeouts and satellite seat
  assignment unchanged. Do not animate neighboring stations or scale tiles.
- Increase redraw frequency only during this brief motion; use the existing
  browser loop rather than adding a second polling loop.
