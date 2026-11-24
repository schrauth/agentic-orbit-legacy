// The hook runtime a port must not re-implement: read stdin, write the adapter's answer before any
// work, always exit 0, resolve the events file, reduce and append one line. An adapter supplies
// `read` and `response`; the runtime owns the order and the fail-safe.
import * as crypto from 'crypto'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import type { HookEvent } from '../../../types'
import type { Adapter } from '../contract'
import { LINE_KEYS } from '../contract'
import { reduce } from './reduce'

/** If no stdin arrives, the event said enough: exit 0 without one. */
const MAX_WAIT_MS = 250
/** An event larger than this is not one to read. */
const MAX_BYTES = 1024 * 1024

const exit0 = (): never => process.exit(0)

/** The events file the hook writes: the override, or the workspace's hash in the OS temp folder. */
function eventsFile(): string {
  const override = process.env.AGENTIC_ORBIT_EVENTS_FILE
  if (override !== undefined && /^[\w./\\:-]{1,200}$/.test(override)) return override
  const workspace = process.env.AGENTIC_ORBIT_WORKSPACE || process.cwd()
  const key = crypto.createHash('sha1').update(workspace).digest('hex').slice(0, 12)
  return path.join(os.tmpdir(), `agentic-orbit-${key}.jsonl`)
}

/** `event=preToolUse` on the command line, or '' when the manifest passed none. */
function argvEvent(): string {
  for (let i = 2; i < process.argv.length; i++) {
    const arg = process.argv[i]
    const at = arg.indexOf('=')
    if (at > 0 && arg.slice(0, at) === 'event') return arg.slice(at + 1)
  }
  return ''
}

/** Parse stdin and hand it to the adapter; no line when the adapter has nothing to say. */
function lineOf(adapter: Adapter, buffer: Buffer): HookEvent | undefined {
  let payload: unknown = {}
  try {
    payload = JSON.parse(buffer.length > 0 ? buffer.toString('utf8') : '{}')
  } catch {
    payload = {}
  }
  if (typeof payload !== 'object' || payload === null) payload = {}
  const line = adapter.read(payload, argvEvent(), reduce)
  if (line === undefined || typeof line.event !== 'string' || line.event === '') return undefined
  return line
}

/** The answer the runtime writes, or undefined. `''` counts as no answer. */
export function answerFor(adapter: Adapter, event: string, line: HookEvent | undefined): string | undefined {
  const answer = adapter.response(event, line)
  return answer === '' ? undefined : answer
}

/** The whitelist projection: only `LINE_KEYS`, `v` pinned to 1, a timestamp if the adapter set none. */
function project(line: HookEvent): Record<string, unknown> {
  const source = line as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const key of LINE_KEYS) {
    const value = source[key]
    if (value === undefined || value === '') continue
    out[key] = value
  }
  out.v = 1
  if (typeof out.ts !== 'number') out.ts = Date.now()
  return out
}

export function runHook(adapter: Adapter): void {
  const chunks: Buffer[] = []
  let size = 0
  let done = false

  const main = (): void => {
    if (done) return
    done = true
    try {
      const line = lineOf(adapter, Buffer.concat(chunks))
      // The host's answer goes out before the only fallible work, the file write. A refusal shape
      // is never produced: a host may count a crashed or non-zero hook as a denial (ADR-001).
      const answer = answerFor(adapter, line?.event ?? argvEvent(), line)
      if (answer !== undefined) process.stdout.write(answer)
      if (line !== undefined) {
        const out = project(line)
        fs.appendFileSync(eventsFile(), `${JSON.stringify(out)}\n`, { mode: 0o600 })
      }
    } catch {
      // The file cannot be written: the map goes without this event, and the agent goes on.
    }
    exit0()
  }

  try {
    process.stdin.on('data', chunk => {
      size += chunk.length
      if (size > MAX_BYTES) exit0()
      chunks.push(chunk)
    })
    process.stdin.on('end', main)
    process.stdin.on('error', exit0)
    setTimeout(main, MAX_WAIT_MS)
  } catch {
    exit0()
  }
}
