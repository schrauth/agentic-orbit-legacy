// The route the main loop's work takes from station to station: which stops it made, and the
// legs the drawing keeps of them. Nothing here touches the engine.
import type { Entry, StationId } from '../../types'
import type { Palette } from '../palette'
import { clock, indexOf, leg, n1 } from './geometry'
import type { Point } from './geometry'
import { TRAIL_HOLD_MS, TRAIL_FADE_MS } from './durations'
import { fadeAt } from './effects'

const TRAIL_STOPS = 7
const DRAW_MS = 500

/** The stations the main loop went through, oldest first, a station visited twice in a row counted once.
 * A prompt's inbound row is a turn boundary: at a station already the last stop it opens no stop and
 * refreshes nothing, so the previous turn's closing Operator stop keeps its own moment; at a different
 * station it starts a new stop like any other row. */
export function routeOf(entries: readonly Entry[], max = TRAIL_STOPS): { station: StationId; at: number }[] {
  const stops: { station: StationId; at: number }[] = []
  for (const e of entries) {
    if (e.from === 'agents' || e.station === 'model') continue
    const last = stops[stops.length - 1]
    if (last !== undefined && last.station === e.station) {
      // Only the main loop's own rows refresh a stop; a prompt must not revive the leg it just ended.
      if (e.from !== 'inbound') last.at = e.startedAt
    } else stops.push({ station: e.station, at: e.startedAt })
  }
  return stops.slice(-max)
}

/** Whether the main loop is thinking, inferred from the gaps between the hook's events — the host fires
 * none while it thinks. Reading the entries from the end: a call of the main loop still open ends the
 * answer, and so does the row the bare `agentStop` leaves (the `done` mark, or an aborted turn's fault);
 * the person's message is where it begins. A subagent's rows carry its id and are not the main loop's,
 * so they do not count against it. */
export function isThinking(entries: readonly Entry[]): boolean {
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i]
    if (e.station === 'you' && e.from === 'core' && (e.mark === 'done' || e.status === 'err')) return false
    if (e.status === 'run' && e.agentId === undefined) return false
    if (e.station === 'you' && e.from === 'inbound' && e.mark === undefined) return true
  }
  return false
}

export function trail(entries: readonly Entry[], now: number, c: Palette, isStill: boolean, shift: number, pointAt: (i: number) => Point): string {
  const stops = routeOf(entries)
  let out = ''
  for (let k = 1; k < stops.length; k++) {
    const from = stops[k - 1]
    const to = stops[k]
    if (from === undefined || to === undefined) continue
    const { path, end } = leg(indexOf(from.station), indexOf(to.station), shift, pointAt)
    const isHead = k === stops.length - 1
    const age = now - to.at
    if (age >= TRAIL_HOLD_MS + TRAIL_FADE_MS) continue
    const opacity = n1(0.12 + (0.5 * k) / (stops.length - 1))
    // The fading is written into the drawing, so a leg goes out on time even when nothing redraws the map;
    // a redrawn mid-fade leg carries the opacity it has reached, never the full design strength.
    const fade = fadeAt(age, TRAIL_HOLD_MS, TRAIL_FADE_MS)
    const shade = n1(Number(opacity) * fade.opacity)
    const fadeAnimation = `<animate attributeName="opacity" values="${shade};0" begin="${clock(fade.begin)}" dur="${clock(fade.dur)}" fill="freeze"/>`
    // The newest leg draws itself over half a second; a redraw mid-draw continues where it is.
    const drawn = Math.min(1, Math.max(0, (now - to.at) / DRAW_MS))
    const drawing = isHead && !isStill
      ? drawn >= 1
        ? '>'
        : ` pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${n1(1 - drawn)}"><animate attributeName="stroke-dashoffset" values="${n1(1 - drawn)};0" begin="${clock(Math.max(0, to.at - now))}" dur="${clock(DRAW_MS * (1 - drawn))}" fill="freeze"/>`
      : '>'
    out += `<path d="${path}" fill="none" stroke="${c.trail}" stroke-width="${isHead ? 1.5 : 1.1}" stroke-linecap="round" opacity="${shade}"${drawing}${fadeAnimation}</path>`
    if (isHead) {
      const dot = n1(0.85 * fade.opacity)
      const intro = !isStill && age < 400
      out +=
        `<circle cx="${n1(end.x)}" cy="${n1(end.y)}" r="2.4" fill="${c.trail}" opacity="${intro ? '0' : dot}">` +
        (intro ? `<animate attributeName="opacity" values="0;.85" begin="${clock(to.at - now + 400)}" dur=".15s" fill="freeze"/>` : '') +
        `<animate attributeName="opacity" values="${dot};0" begin="${clock(fade.begin)}" dur="${clock(fade.dur)}" fill="freeze"/></circle>`
    }
  }
  return out
}
