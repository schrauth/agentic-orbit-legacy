const GLIDE_MS = 2000

/** Sample the browser's Agents position on a monotonic clock, even as the SVG is replaced. */
export function createAgentsMotion(): (outside: boolean, reduced: boolean, now: number) => number {
  let target: 0 | 1 | undefined
  let glide: { from: number; since: number } | undefined

  return (outside, reduced, now) => {
    const next = outside ? 1 : 0
    // The first board is already where it belongs. Reduced motion also cancels a glide in progress.
    if (target === undefined || reduced) {
      target = next
      glide = undefined
      return target
    }

    let position: number = target
    if (glide !== undefined) {
      const t = (now - glide.since) / GLIDE_MS
      if (t >= 1) glide = undefined
      else position = glide.from + (target - glide.from) * (t * t * (3 - 2 * t))
    }
    if (target !== next) {
      // Retarget from the current sample, not from either endpoint.
      glide = position === next ? undefined : { from: position, since: now }
      target = next
    }
    return position
  }
}
