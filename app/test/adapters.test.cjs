// The shared reduction and the adapter contract: a host value becomes a name here, and nowhere else.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')

const { copilot, answerFor, reduce, LINE_KEYS, WIRE_EVENTS, ADAPTERS, adapterById, detectAdapters, resolveAdapter, refusalFor, checkAdapter, checkRegistry, applyHookEvent, emptyState, setupFrom } = require('../out/test-entry.js')

const fixturesDir = path.join(__dirname, '..', 'adapters', 'copilot-vscode', 'fixtures')
const fixtures = fs.readdirSync(fixturesDir)
  .filter(name => name.endsWith('.json'))
  .map(name => ({ file: name, ...JSON.parse(fs.readFileSync(path.join(fixturesDir, name), 'utf8')) }))

test('tail keeps the last two path parts and nothing above them', () => {
  assert.equal(reduce.tail('/Users/someone/private/project/src/deep/main.ts'), 'deep/main.ts')
  assert.equal(reduce.tail('C:\\work\\src\\main.ts'), 'src/main.ts')
  assert.equal(reduce.tail('README.md'), 'README.md')
  assert.equal(reduce.tail(undefined), '')
})

test('firstWord keeps the command name only', () => {
  assert.equal(reduce.firstWord('  sudo env MODE=1 npm test -- --watch'), 'sudo')
  assert.equal(reduce.firstWord('`git status`'), 'git')
  assert.equal(reduce.firstWord('(cd src && ls)'), 'cd')
  assert.equal(reduce.firstWord(undefined), '')
})

test('hostOf keeps the host alone: no login, no port, no path, no query', () => {
  assert.equal(reduce.hostOf('https://user:pw@example.com:8443/search?q=secret#frag'), 'example.com')
  assert.equal(reduce.hostOf('EXAMPLE.com/path'), 'example.com')
  assert.equal(reduce.hostOf('localhost:3000'), 'localhost')
  assert.equal(reduce.hostOf('not a url at all'), '')
  assert.equal(reduce.hostOf('file:///tmp/x'), '')
  assert.equal(reduce.hostOf(undefined), '')
})

test('id and name strip control characters and cut at the asked length', () => {
  assert.equal(reduce.name('a\u0000b\u202ec'), 'a b c')
  assert.equal(reduce.name(42), '')
  assert.equal(reduce.id('x'.repeat(200), 8), 'xxxxxxxx')
  assert.equal(reduce.id('call-1'), 'call-1')
})

test('the wire event list is the frozen seven, and the line whitelist covers them', () => {
  assert.deepEqual(WIRE_EVENTS, [
    'sessionStart', 'userPromptSubmitted', 'preToolUse', 'postToolUse',
    'errorOccurred', 'agentStop', 'modelStep',
  ])
  assert.ok(LINE_KEYS.includes('v') && LINE_KEYS.includes('event') && LINE_KEYS.includes('ts'))
  assert.ok(!LINE_KEYS.includes('filePath') && !LINE_KEYS.includes('url'), 'full locations never reach a line')
})

test('the Copilot adapter turns every lifecycle fixture into one names-only line', () => {
  assert.ok(fixtures.length >= 8, 'the fixtures cover the lifecycle and the edge cases')
  for (const fixture of fixtures) {
    const line = copilot.read(fixture.payload, fixture.event, reduce)
    if (fixture.expect === null) {
      assert.equal(line, undefined, fixture.name)
      continue
    }
    assert.ok(line, fixture.name)
    for (const [key, value] of Object.entries(fixture.expect)) {
      assert.equal(line[key], value, `${fixture.name}: ${key}`)
    }
    for (const key of Object.keys(line)) {
      assert.ok(LINE_KEYS.includes(key), `${fixture.name}: unexpected key ${key}`)
    }
    const text = JSON.stringify(line)
    assert.ok(!text.includes('SECRET'), `${fixture.name} leaked content: ${text}`)
    assert.ok(!/[\u0000-\u001f]/.test(text), `${fixture.name} carries a control character`)
  }
})

test('the Copilot lifecycle map uses wire events only', () => {
  assert.equal(copilot.id, 'copilot-vscode')
  assert.equal(copilot.label, 'GitHub Copilot')
  for (const [hostEvent, wireEvent] of Object.entries(copilot.events)) {
    assert.ok(WIRE_EVENTS.includes(wireEvent), `${hostEvent} maps to ${wireEvent}`)
  }
  assert.equal(copilot.events.postToolUseFailure, 'errorOccurred')
})

test('the runtime writes the adapter answer, never a hardcoded one', () => {
  assert.deepEqual(JSON.parse(copilot.response('preToolUse', undefined)), { permissionDecision: 'allow' })
  assert.equal(copilot.response('postToolUse', undefined), undefined)
  const fake = { ...copilot, response: () => '{"decision":"continue"}' }
  assert.equal(answerFor(fake, 'preToolUse', undefined), '{"decision":"continue"}')
  assert.equal(answerFor({ ...copilot, response: () => '' }, 'preToolUse', undefined), undefined)
})

test('the registry conforms, and a broken adapter is named problem by problem', () => {
  assert.deepEqual(checkRegistry(ADAPTERS, { 'copilot-vscode': fixtures }), [])
  assert.equal(adapterById('copilot-vscode'), copilot)
  assert.equal(adapterById('nope'), undefined)

  const broken = {
    id: 'Bad ID',
    label: ' ',
    markers: [],
    events: { preToolUse: 'notAnEvent' },
    read: () => ({ event: 'preToolUse', tool: 'x', filePath: '/home/SECRET' }),
    response: () => undefined,
  }
  const problems = checkAdapter(broken, [{ name: 'leak', event: 'preToolUse', payload: {}, expect: { tool: 'y' } }])
  for (const needle of ['id "Bad ID"', 'label is empty', 'no markers', 'unknown event notAnEvent', 'unexpected key filePath', 'tool is "x"']) {
    assert.ok(problems.some(problem => problem.includes(needle)), `expected a problem about ${needle}: ${problems.join(' | ')}`)
  }

  const silent = { ...copilot, read: () => undefined }
  assert.ok(checkAdapter(silent, [{ name: 'wanted', event: 'preToolUse', payload: {}, expect: { tool: 'x' } }])
    .includes('wanted: expected a line'))
  const noAnswer = { ...copilot, response: undefined }
  assert.ok(checkAdapter(noAnswer, fixtures).some(problem => problem.includes('no response, so the host gets no answer')))
  assert.ok(checkAdapter(copilot, [{ name: 'surplus', event: 'preToolUse', payload: { tool_name: 'read_file', tool_input: { file_path: '/a/b.ts' } }, expect: null }])
    .some(problem => problem.includes('surplus: expected no line')))
})

test('detection names one host, refuses two, and falls back only when none is there', () => {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'orbit-adapters-'))
  const host = (id, label, marker) => ({ id, label, markers: [marker], events: {}, read: () => undefined, response: () => undefined })
  const a = host('a-host', 'A Host', 'a.marker')
  const b = host('b-host', 'B Host', 'b.marker')
  try {
    assert.deepEqual(resolveAdapter(dir, undefined, [a]), { adapter: a, detected: false })
    fs.writeFileSync(path.join(dir, 'a.marker'), '')
    assert.deepEqual(detectAdapters(dir, [a, b]), [a])
    assert.deepEqual(resolveAdapter(dir, undefined, [a, b]), { adapter: a, detected: true })
    fs.writeFileSync(path.join(dir, 'b.marker'), '')
    assert.deepEqual(resolveAdapter(dir, undefined, [a, b]), { problem: 'ambiguous', labels: ['A Host', 'B Host'] })
    assert.deepEqual(resolveAdapter(dir, 'b-host', [a, b]), { adapter: b, detected: true })
    assert.deepEqual(resolveAdapter(dir, 'nope', [a, b]), { problem: 'unknown', id: 'nope' })
    fs.rmSync(path.join(dir, 'a.marker'))
    fs.rmSync(path.join(dir, 'b.marker'))
    assert.deepEqual(resolveAdapter(dir, undefined, [a, b]), { problem: 'none' })
    assert.equal(
      refusalFor({ problem: 'none' }, dir, [a, b]),
      `no agent found in ${dir} — choose one with --agent: a-host, b-host`,
    )
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('a refusal names the ids that exist, or the labels that were found', () => {
  assert.equal(refusalFor({ problem: 'unknown', id: 'xide' }, undefined), 'unknown agent: xide — known: copilot-vscode')
  assert.equal(
    refusalFor({ problem: 'ambiguous', labels: ['A Host', 'B Host'] }, '/work'),
    'several agents found in /work: A Host, B Host — choose one with --agent',
  )
})

test('a different host needs a folder, not a new suite: the same check accepts it', () => {
  // xIDE names its lifecycle and its payload fields differently; only its folder knows that.
  const xide = {
    id: 'xide',
    label: 'xIDE',
    markers: ['.xide/agent.json'],
    events: { turn_started: 'sessionStart', tool_begin: 'preToolUse', tool_end: 'postToolUse', turn_ended: 'agentStop' },
    read(payload, event, reduce) {
      const p = payload ?? {}
      if (typeof p.operation !== 'string') return undefined
      return {
        v: 1,
        event,
        tool: reduce.id(p.operation, 64),
        callId: reduce.id(p.operationId, 64),
        fileTail: typeof p.target === 'string' ? reduce.tail(p.target) : '',
        error: p.outcome === 'failed',
      }
    },
    response: () => undefined,
    install: hookPath => [{ path: hookPath, hook: true }],
    setupDefaults: { coreName: 'XIDE' },
  }
  const xideFixtures = [
    { name: 'begin', event: 'preToolUse', payload: { operation: 'edit', operationId: 'o1', target: '/home/u/project/src/a.ts' }, expect: { event: 'preToolUse', tool: 'edit', callId: 'o1', fileTail: 'src/a.ts', error: false } },
    { name: 'failed', event: 'postToolUse', payload: { operation: 'run', operationId: 'o2', outcome: 'failed' }, expect: { error: true } },
    { name: 'nothing', event: 'preToolUse', payload: { operationId: 'o3' }, expect: null },
  ]
  assert.deepEqual(checkRegistry([copilot, xide], { 'copilot-vscode': fixtures, xide: xideFixtures }), [])
  assert.ok(checkRegistry([copilot, { ...copilot }], { 'copilot-vscode': fixtures })
    .some(problem => problem.includes('duplicate id copilot-vscode')))

  // The line the second host writes goes through the same applier: an unknown tool name lands on
  // Model under its own name, the documented second step of a port.
  const state = emptyState()
  const line = xide.read({ operation: 'glorp', operationId: 'o9' }, 'preToolUse', reduce)
  assert.equal(line.tool, 'glorp')
  applyHookEvent(state, line, setupFrom({ language: 'en' }), 100)
  assert.equal(state.board.entries.at(-1).station, 'model')
})
