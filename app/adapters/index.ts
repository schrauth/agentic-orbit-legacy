// The static registry: one line per shipped host. No discovery, no plugin loading (ADR-015).
import * as fs from 'fs'
import * as path from 'path'
import type { Adapter } from './contract'
import { copilot } from './copilot-vscode/adapter'

export const ADAPTERS: readonly Adapter[] = [copilot]

export const adapterById = (id: string, adapters: readonly Adapter[] = ADAPTERS): Adapter | undefined =>
  adapters.find(adapter => adapter.id === id)

/** The hosts whose markers exist in `dir`, in registry order. */
export const detectAdapters = (dir: string, adapters: readonly Adapter[] = ADAPTERS): Adapter[] =>
  adapters.filter(adapter => adapter.markers.some(marker => fs.existsSync(path.join(dir, marker))))

export type AdapterChoice =
  | { adapter: Adapter; detected: boolean }
  | { problem: 'unknown'; id: string }
  | { problem: 'ambiguous'; labels: string[] }
  | { problem: 'none' }

/** A refusal a person can act on: the ids that exist, or the labels that were found. */
export function refusalFor(
  choice: Extract<AdapterChoice, { problem: 'unknown' | 'ambiguous' | 'none' }>,
  dir: string | undefined,
  adapters: readonly Adapter[] = ADAPTERS,
): string {
  if (choice.problem === 'unknown') {
    return `unknown agent: ${choice.id} — known: ${adapters.map(adapter => adapter.id).join(', ')}`
  }
  if (choice.problem === 'ambiguous') {
    return `several agents found in ${dir}: ${choice.labels.join(', ')} — choose one with --agent`
  }
  return `no agent found in ${dir ?? 'this project'} — choose one with --agent: ${adapters.map(adapter => adapter.id).join(', ')}`
}

/**
 * The one host to use: an explicit `--agent`, the single host whose markers exist, or — while only
 * one ships — that host, flagged as not detected so the caller can say so.
 */
export function resolveAdapter(
  dir: string | undefined,
  id: string | undefined,
  adapters: readonly Adapter[] = ADAPTERS,
): AdapterChoice {
  if (id !== undefined) {
    const found = adapterById(id, adapters)
    return found === undefined ? { problem: 'unknown', id } : { adapter: found, detected: true }
  }
  const found = dir === undefined ? [] : detectAdapters(dir, adapters)
  if (found.length === 1) return { adapter: found[0], detected: true }
  if (found.length > 1) return { problem: 'ambiguous', labels: found.map(adapter => adapter.label) }
  // The silent fallback exists only while one host ships; with two, the person must say which.
  return adapters.length === 1
    ? { adapter: adapters[0], detected: false }
    : { problem: 'none' }
}
