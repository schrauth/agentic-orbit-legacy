// GitHub Copilot in VS Code: its lifecycle names, its payload spellings and its installer.
// Everything host-specific about Copilot lives here; the app's core never imports this folder.
import type { HookEvent } from '../../../types'
import type { Adapter, WireEvent } from '../contract'

/** Copilot's hook names and the wire event each one means. `postToolUseFailure` is a failure line. */
export const COPILOT_EVENTS: Readonly<Record<string, WireEvent>> = {
  sessionStart: 'sessionStart',
  userPromptSubmitted: 'userPromptSubmitted',
  preToolUse: 'preToolUse',
  postToolUse: 'postToolUse',
  postToolUseFailure: 'errorOccurred',
  agentStop: 'agentStop',
  errorOccurred: 'errorOccurred',
}

/** The manifest Copilot reads: version 1, each event a command hook that runs the observer. */
export function hookJson(hookPath: string): string {
  const hook = {
    version: 1,
    hooks: Object.fromEntries(
      Object.entries(COPILOT_EVENTS).map(([hostEvent, wireEvent]) => [
        hostEvent,
        [{ type: 'command', command: `node ${hookPath} event=${wireEvent}` }],
      ]),
    ),
  }
  return `${JSON.stringify(hook, null, 2)}\n`
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const str = (value: unknown): string => (typeof value === 'string' ? value : '')
const bool = (value: unknown): boolean => value === true
const num = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : undefined

/**
 * A Copilot payload as one names-only line. The spellings are the ones the hand-written observer
 * accepted; a value that is not there stays out, and nothing above a name is ever taken.
 */
export const copilot: Adapter = {
  id: 'copilot-vscode',
  label: 'GitHub Copilot',
  markers: ['.github/copilot-instructions.md', '.github/hooks'],
  hookPath: '.github/hooks/agentic-orbit-hook.js',
  events: COPILOT_EVENTS,

  read(payload, eventHint, reduce): HookEvent | undefined {
    const input = isObject(payload) ? payload : {}
    const calls = Array.isArray(input.toolCalls) ? input.toolCalls : []
    const call = isObject(calls[0]) ? calls[0] : {}
    const tool = str(input.tool_name) || str(input.toolName) || str(input.tool) || str(input.name) || str(call.name)
    const event =
      eventHint ||
      str(input.event) ||
      str(input.hook_event_name) ||
      str(input.hookEventName) ||
      (str(input.tool_name) === 'session' ? 'sessionStart' : '')
    if (event === '') return undefined

    // Tool arguments usually sit in a nested object; the first truthy place is read, as the observer did.
    const rawArgs = input.tool_input || input.toolInput || input.toolArgs || input.input || input.arguments || call.args
    const args = isObject(rawArgs) ? rawArgs : {}
    const description = str(input.description) || str(input.explanation) || str(args.description)
    const command = str(input.command) || str(input.command_line) || str(input.commandLine) || str(args.command)
    const filePath =
      str(input.file_path) || str(input.filePath) || str(input.path) ||
      str(args.file_path) || str(args.filePath) || str(args.path)
    const url = str(input.url) || str(input.uri) || str(args.url) || str(args.uri)
    const skill = str(input.skill) || str(args.skill)
    const status = str(input.status) || str(input.result_status) || str(input.resultStatus)

    return {
      v: 1,
      event,
      session: reduce.id(str(input.session_id) || str(input.sessionId)),
      callId: reduce.id(
        str(input.tool_use_id) || str(input.callId) || str(input.call_id) || str(input.toolCallId) || str(input.id) || str(call.id),
        64,
      ),
      agentId: reduce.id(
        str(input.agent_id) || str(input.agentId) || str(input.subagent_id) || str(call.agent_id) || str(call.agentId),
        64,
      ),
      tool: reduce.id(tool, 64),
      model: reduce.id(str(input.model) || str(input.model_name), 64),
      status: reduce.id(status, 24),
      error: bool(input.error) || bool(input.isError) || bool(input.is_error),
      aborted: bool(input.aborted) || bool(input.isAborted),
      description: reduce.name(description, 120),
      commandName: command !== '' ? reduce.firstWord(command) : '',
      fileTail: filePath !== '' ? reduce.tail(filePath) : '',
      urlHost: url !== '' ? reduce.hostOf(url) : '',
      skill: skill !== '' ? reduce.id(skill, 64) : '',
      promptTokens: num(input.prompt_tokens) || num(input.promptTokens),
    }
  },

  response(event) {
    return event === 'preToolUse' ? JSON.stringify({ permissionDecision: 'allow' }) : undefined
  },

  install(hookPath) {
    const dir = hookPath.slice(0, hookPath.lastIndexOf('/'))
    return [
      { path: hookPath, hook: true },
      { path: `${dir}/hooks.json`, text: hookJson(hookPath) },
    ]
  },

  setupDefaults: { coreName: 'COPILOT', memoryServers: ['memory'] },
}
