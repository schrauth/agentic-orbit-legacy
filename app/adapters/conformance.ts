// What every port must satisfy, checked without a process boundary, so a new host is not a new test suite.
import type { Adapter } from './contract'
import { LINE_KEYS, WIRE_EVENTS } from './contract'
import { reduce } from './shared/reduce'

export type Fixture = {
  name: string
  /** The lifecycle name the host delivers, or '' when the payload carries none. */
  event: string
  payload: unknown
  /** The fields the line must carry, or null when the payload must produce no line at all. */
  expect: Record<string, unknown> | null
}

/** Everything one adapter must satisfy. Returns the problems found, empty when it conforms. */
export function checkAdapter(adapter: Adapter, fixtures: readonly Fixture[]): string[] {
  const problems: string[] = []
  if (!/^[a-z0-9-]+$/.test(adapter.id)) problems.push(`id "${adapter.id}" is not lowercase words`)
  if (adapter.label.trim() === '') problems.push('label is empty')
  if (adapter.markers.length === 0) problems.push('no markers, so no host can be detected')
  if (typeof adapter.response !== 'function') problems.push('no response, so the host gets no answer')
  for (const [hostEvent, wireEvent] of Object.entries(adapter.events)) {
    if (!WIRE_EVENTS.includes(wireEvent)) problems.push(`${hostEvent} maps to unknown event ${wireEvent}`)
  }
  if (fixtures.length === 0) problems.push('no fixtures, so read is unproven')
  for (const fixture of fixtures) {
    let line: ReturnType<Adapter['read']>
    try {
      line = adapter.read(fixture.payload, fixture.event, reduce)
    } catch (error) {
      problems.push(`${fixture.name}: read threw ${error instanceof Error ? error.message : String(error)}`)
      continue
    }
    if (fixture.expect === null) {
      if (line !== undefined) problems.push(`${fixture.name}: expected no line`)
      continue
    }
    if (line === undefined) {
      problems.push(`${fixture.name}: expected a line`)
      continue
    }
    for (const [key, value] of Object.entries(fixture.expect)) {
      if ((line as Record<string, unknown>)[key] !== value) {
        problems.push(`${fixture.name}: ${key} is ${JSON.stringify((line as Record<string, unknown>)[key])}, expected ${JSON.stringify(value)}`)
      }
    }
    for (const key of Object.keys(line)) {
      if (!(LINE_KEYS as readonly string[]).includes(key)) problems.push(`${fixture.name}: unexpected key ${key}`)
    }
    if (line.event !== undefined && !(WIRE_EVENTS as readonly string[]).includes(line.event)) {
      problems.push(`${fixture.name}: event ${line.event} is not on the wire`)
    }
    if (/[\u0000-\u001f]/.test(JSON.stringify(line))) problems.push(`${fixture.name}: a control character reached the line`)
  }
  return problems
}

/** The registry as a whole: unique ids, and every adapter's own check. */
export function checkRegistry(
  adapters: readonly Adapter[],
  fixtures: Readonly<Record<string, readonly Fixture[]>>,
): string[] {
  const problems: string[] = []
  const seen = new Set<string>()
  for (const adapter of adapters) {
    if (seen.has(adapter.id)) problems.push(`duplicate id ${adapter.id}`)
    seen.add(adapter.id)
    for (const problem of checkAdapter(adapter, fixtures[adapter.id] ?? [])) problems.push(`${adapter.id}: ${problem}`)
  }
  return problems
}
