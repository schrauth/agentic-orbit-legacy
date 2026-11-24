// The seam between the app and an agent host: what a producer adapter supplies, and the one line
// format it feeds. Nothing here knows a host; the app's core never imports an adapter (ADR-015).
import type { HookEvent } from '../../types'

/** The wire events, frozen at `v: 1` (docs/hooks.md). A new one is a contract change, not an adapter detail. */
export type WireEvent =
  | 'sessionStart'
  | 'userPromptSubmitted'
  | 'preToolUse'
  | 'postToolUse'
  | 'errorOccurred'
  | 'agentStop'
  | 'modelStep'

export const WIRE_EVENTS: readonly WireEvent[] = [
  'sessionStart',
  'userPromptSubmitted',
  'preToolUse',
  'postToolUse',
  'errorOccurred',
  'agentStop',
  'modelStep',
]

/**
 * Every key a written line may hold (PRIVACY.md). The writer projects onto this list, so an adapter
 * cannot add a field by returning one; `v` is set by the writer itself.
 */
export const LINE_KEYS = [
  'v',
  'event',
  'ts',
  'session',
  'callId',
  'agentId',
  'tool',
  'model',
  'status',
  'error',
  'aborted',
  'description',
  'commandName',
  'fileTail',
  'urlHost',
  'skill',
  'promptTokens',
] as const

/** The only way a host value becomes a name on a line. An adapter never writes its own reduction. */
export type Reduce = {
  /** A short id or name: control characters stripped, cut at `max`. */
  id(value: unknown, max?: number): string
  /** A label: the same reduction as `id`, with the label's longer default. */
  name(value: unknown, max?: number): string
  /** The first word of a shell command only: never its arguments, never its line. */
  firstWord(command: unknown): string
  /** The last two path parts only: never a directory above them. */
  tail(path: unknown): string
  /** The host of an address only: no login, no port, no path, no query. */
  hostOf(url: unknown): string
}

/** A file an adapter's installer writes into the project. Paths are relative to the project root. */
export type InstalledFile =
  | { path: string; text: string }
  /** The adapter's own built hook bundle, copied from the app's `out/res/`. */
  | { path: string; hook: true }

/** One agent host. The app composes these; the page, the board and the classifier never see one. */
export type Adapter = {
  id: string
  /** The name a person knows, never an internal id. */
  label: string
  /** Project files whose presence says this host is used here. */
  markers: readonly string[]
  /** Where the host loads this adapter's hook script, relative to the project root. */
  hookPath?: string
  /** The host's lifecycle names, and the wire event each one means. */
  events: Readonly<Record<string, WireEvent>>
  /** One host payload in, one names-only line out — or nothing. Pure: no I/O, no throwing. */
  read(payload: unknown, event: string, reduce: Reduce): HookEvent | undefined
  /**
   * The host's own answer for this event, written before the line. `undefined` or `''` means no
   * answer. Must not throw; the runtime catches anyway.
   */
  response(event: string, line: HookEvent | undefined): string | undefined
  /** The host's own files: its hook manifest and the hook script at `hookPath`. */
  install?(hookPath: string): InstalledFile[]
  /** What the map should call this agent without a config file. */
  setupDefaults?: { coreName?: string; memoryServers?: readonly string[] }
}
