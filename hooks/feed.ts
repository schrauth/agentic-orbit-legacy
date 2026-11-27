// The rows under the map: what is folded into one, and the line of what runs now.
// Nothing here touches the engine.
import type { Board, Entry } from '../types'
import { shortModel } from './classify'
import { isThinking } from './draw'
import type { Strings } from './text'

/** A row of the feed: one entry, or several finished ones in a row at one station, shown as the newest of them. */
export type Row = { entry: Entry; times: number; tookMs: number }

const isPlain = (e: Entry): boolean => e.status === 'ok' && e.mark === undefined

/** The newest rows first. Finished calls that follow one another at one station fold into a single row. */
export function foldRows(entries: readonly Entry[], max = 16): Row[] {
  const rows: Row[] = []
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i]
    if (e === undefined) continue
    const took = e.endedAt === undefined ? 0 : Math.max(0, e.endedAt - e.startedAt)
    const last = rows[rows.length - 1]
    if (last !== undefined && isPlain(e) && isPlain(last.entry) && last.entry.station === e.station && last.entry.from === e.from) {
      last.times++
      last.tookMs += took
      continue
    }
    if (rows.length === max) break
    rows.push({ entry: e, times: 1, tookMs: took })
  }
  return rows
}

/**
 * What runs now, in one place so the two lines cannot drift: the last open call first, then the newest
 * subagent seat still at work, then the thinking words, then idle. The open entry comes back too, so the
 * figures can leave the model out while the line itself names a model step.
 */
function nowWhat(board: Board, t: Strings): { what: string; top?: Entry } {
  const running = board.entries.filter(e => e.status === 'run')
  const top = running[running.length - 1]
  if (top !== undefined) {
    return { what: `${t.stations[top.station]}: ${top.label}${running.length > 1 ? t.andMore(running.length - 1) : ''}`, top }
  }
  const active = (board.agents ?? []).filter(seat => seat.goneAt === undefined)
  const newest = active[active.length - 1]
  if (newest !== undefined) {
    return { what: `${t.stations.agents}: ${newest.name ?? t.subagent}${active.length > 1 ? t.andMore(active.length - 1) : ''}` }
  }
  return { what: isThinking(board.entries) ? t.thinking : t.idle }
}

/**
 * The same in two parts, for a line that keeps its figures at the right: what runs now, and how full the context is with
 * the model's name. The model is left out while the line itself names a model step, so it is not said twice.
 * An open call comes first, then a subagent seat still at work; otherwise the thinking words stand in while the person's
 * message is open — the same state that breathes the centre — and the finished turn takes them back.
 */
export function nowParts(board: Board, t: Strings): { what: string; meter: string } {
  const { what, top } = nowWhat(board, t)
  const figures = [board.context === undefined ? '' : `${Math.round(board.context)}%`, board.model === undefined || top?.station === 'model' ? '' : shortModel(board.model)]
  return { what, meter: figures.filter(Boolean).join(' · ') }
}

export function describeNow(board: Board, t: Strings): string {
  const { what, top } = nowWhat(board, t)
  const context = board.context === undefined ? '' : ` · ${t.context} ${Math.round(board.context)}%`
  const model = board.model !== undefined && top === undefined ? ` · ${shortModel(board.model)}` : ''
  return `${what}${context}${model}`
}
