// The observer's contract, pinned at the process boundary: the tests spawn the real hook script and
// read the line it appends. Nothing here mocks the hook — a refactor must keep these green.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { test } = require('node:test')

const hook = path.join(__dirname, '..', 'out', 'res', 'copilot-vscode-hook.js')

/** Every key a line may hold (PRIVACY.md). A field outside this list must never be written. */
const LINE_KEYS = [
  'aborted', 'agentId', 'callId', 'commandName', 'description', 'error', 'event',
  'fileTail', 'model', 'promptTokens', 'session', 'skill', 'status', 'tool', 'ts', 'urlHost', 'v',
]

/** Run the hook with one stdin payload and return what it wrote, if anything. */
function runHook(payload, args = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ao-observer-'))
  const file = path.join(dir, 'events.jsonl')
  const input = typeof payload === 'string' ? payload : JSON.stringify(payload)
  const run = spawnSync(process.execPath, [hook, ...args], {
    input,
    env: { ...process.env, AGENTIC_ORBIT_EVENTS_FILE: file },
    encoding: 'utf8',
    timeout: 5000,
  })
  const exists = fs.existsSync(file)
  const lines = exists ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line)) : []
  const mode = exists ? fs.statSync(file).mode & 0o777 : undefined
  fs.rmSync(dir, { recursive: true, force: true })
  return { run, lines, mode }
}

test('preToolUse answers allow first, exits 0 and writes one reduced line', () => {
  const { run, lines, mode } = runHook(
    { tool_name: 'run_in_terminal', tool_use_id: 't1', tool_input: { command: 'npm test -- --watch' } },
    ['event=preToolUse'],
  )

  assert.equal(run.status, 0)
  assert.deepEqual(JSON.parse(run.stdout), { permissionDecision: 'allow' })
  assert.equal(lines.length, 1)
  assert.equal(lines[0].event, 'preToolUse')
  assert.equal(lines[0].tool, 'run_in_terminal')
  assert.equal(lines[0].callId, 't1')
  assert.equal(lines[0].commandName, 'npm')
  assert.equal(lines[0].v, 1)
  assert.equal(typeof lines[0].ts, 'number')
  assert.ok(Object.keys(lines[0]).every(key => LINE_KEYS.includes(key)), `unexpected key in ${JSON.stringify(lines[0])}`)
  assert.equal(mode, 0o600, 'the events file is private to the person')
})

test('garbage without an event writes nothing and still exits 0', () => {
  const { run, lines } = runHook('{not json')

  assert.equal(run.status, 0)
  assert.equal(run.stdout, '')
  assert.equal(lines.length, 0)
})

test('garbage with a named event writes only the envelope, never a guess', () => {
  const { run, lines } = runHook('{not json', ['event=preToolUse'])

  assert.equal(run.status, 0)
  assert.deepEqual(JSON.parse(run.stdout), { permissionDecision: 'allow' })
  assert.equal(lines.length, 1)
  assert.deepEqual(Object.keys(lines[0]).sort(), ['aborted', 'error', 'event', 'ts', 'v'])
})

test('a JSON array is not a payload: it yields the envelope and no fields', () => {
  const { run, lines } = runHook('[]', ['event=preToolUse'])

  assert.equal(run.status, 0)
  assert.equal(lines.length, 1)
  assert.deepEqual(Object.keys(lines[0]).sort(), ['aborted', 'error', 'event', 'ts', 'v'])
})

test('an oversized payload exits 0 without writing and without a decision', () => {
  const big = `{"x":"${'a'.repeat(1024 * 1024)}"}`
  const { run, lines } = runHook(big, ['event=preToolUse'])

  assert.equal(run.status, 0)
  assert.equal(run.stdout, '')
  assert.equal(lines.length, 0)
})

test('a full path, a query and a command line never reach the line', () => {
  const { run, lines } = runHook(
    {
      tool_name: 'fetch_webpage',
      tool_use_id: 't1',
      tool_input: {
        file_path: '/Users/someone/private/project/src/deep/main.ts',
        url: 'https://user:pw@example.com/search?q=secret&token=abc#frag',
        command: 'curl -H "Authorization: Bearer secret" https://example.com',
      },
    },
    ['event=preToolUse'],
  )

  assert.equal(run.status, 0)
  const line = lines[0]
  assert.equal(line.fileTail, 'deep/main.ts')
  assert.equal(line.urlHost, 'example.com')
  assert.equal(line.commandName, 'curl')
  assert.equal(line.filePath, undefined)
  assert.equal(line.url, undefined)
  const text = JSON.stringify(line)
  assert.ok(!text.includes('Users/someone'), text)
  assert.ok(!text.includes('secret') && !text.includes('token=') && !text.includes('user:pw'), text)
  assert.ok(Object.keys(line).every(key => LINE_KEYS.includes(key)), text)
})

test('a failed postToolUse writes error, answers no decision and exits 0', () => {
  const { run, lines } = runHook(
    { tool_name: 'read_file', tool_use_id: 't2', error: true, tool_input: { file_path: '/w/src/main.ts' } },
    ['event=postToolUse'],
  )

  assert.equal(run.status, 0)
  assert.equal(run.stdout, '')
  assert.equal(lines.length, 1)
  assert.equal(lines[0].event, 'postToolUse')
  assert.equal(lines[0].error, true)
  assert.equal(lines[0].fileTail, 'src/main.ts')
})

test('the session tool starts a session without a named event', () => {
  const { run, lines } = runHook({ tool_name: 'session', session_id: 's1', model: 'gpt-5' })

  assert.equal(run.status, 0)
  assert.equal(lines.length, 1)
  assert.equal(lines[0].event, 'sessionStart')
  assert.equal(lines[0].session, 's1')
  assert.equal(lines[0].model, 'gpt-5')
})
