const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')
const { runInNewContext } = require('node:vm')

const { classifyShell } = require('../out/test-entry.js')
const { projectView } = require('../out/test-entry.js')
const { setupFrom, mergeSetup } = require('../out/test-entry.js')
const { emptyBoard, transitionBoard } = require('../out/test-entry.js')
const { COPILOT_EVENTS, hookJson } = require('../out/test-entry.js')
const { AGENT_HOLD_MS, AGENT_FADE_MS } = require('../out/test-entry.js')

function stationCenter(svg, label) {
  const text = svg.match(new RegExp(`<text x="([^"]+)" y="([^"]+)"[^>]+>${label}</text>`))
  assert.ok(text, `missing ${label} label`)
  // The label's baseline is 16px below the 27px tile.
  return [Number(text[1]), Number((Number(text[2]) - 43).toFixed(1))]
}

test('shell classification keeps wrappers, nested network calls, and PowerShell file commands', () => {
  const setup = setupFrom()

  assert.equal(classifyShell('sudo env MODE=1 timeout 5 curl -I https://example.com', 'fetch', setup).station, 'web')
  assert.equal(classifyShell('echo "$(curl -I https://example.com)"', 'fetch', setup).station, 'web')
  assert.equal(classifyShell('Get-Content .\\README.md', '', setup, true).station, 'files')
})

test('what the person sets wins over what the agent brings', () => {
  const brought = { memoryServers: ['memory'] }
  assert.deepEqual([...setupFrom(brought).memoryServers], ['memory'])
  const merged = mergeSetup(brought, { memoryServers: ['mine'] })
  assert.deepEqual([...setupFrom(merged).memoryServers], ['mine'])
  assert.deepEqual([...setupFrom(mergeSetup({}, {})).memoryServers], [], 'no adapter defaults, no memory server')
})

test('the core shows a brain until a model name is available, unless a label is configured', () => {
  const icon = /<path class="core-icon" [^>]+>/
  const draw = (board, options) => projectView(board, 1400, setupFrom(options)).svg
  const empty = emptyBoard()

  assert.match(draw(empty), icon)
  assert.doesNotMatch(draw(empty), />CORE<\/text>/)
  assert.match(draw(empty, { coreName: '   ' }), icon)

  const step = { type: 'modelStep', model: '', step: 1, label: 'model step 1', promptTokens: 25, limit: 100 }
  const unnamed = transitionBoard(empty, step, 1200).board
  assert.match(draw(unnamed), icon)
  assert.match(draw(unnamed), />25%<\/text>/)
  const custom = draw(unnamed, { coreName: ' MINE ' })
  assert.match(custom, />MINE<\/text>/)
  assert.doesNotMatch(custom, icon)

  const named = transitionBoard(unnamed, { ...step, model: 'gpt-5.2', step: 2 }, 1300).board
  const known = draw(named, { coreName: 'MINE' })
  assert.match(known, />gpt<\/text>/)
  assert.match(known, />gpt 5\.2<\/text>/)
  assert.doesNotMatch(known, /core-icon|>MINE<\/text>/)
})

test('Fraunhofer light theme selects its palette and keeps custom color overrides', () => {
  const setup = setupFrom({ theme: 'fraunhofer' })
  const svg = projectView(emptyBoard(), 1400, setup).svg

  assert.equal(setup.theme, 'fraunhofer')
  assert.match(svg, /rx="12" fill="#f5f2ea"/)
  assert.match(svg, /fill="#005b7f"/)
  assert.doesNotMatch(svg, /@media \(prefers-color-scheme: light\)/)

  const overridden = setupFrom({ theme: 'fraunhofer', colors: 'background=#123456' })
  assert.match(projectView(emptyBoard(), 1400, overridden).svg, /fill="#123456"/)
  assert.equal(setupFrom({ theme: 'dark' }).theme, 'dark')
  assert.equal(setupFrom({ theme: 'light' }).theme, 'light')
  assert.equal(setupFrom({ theme: 'not-a-theme' }).theme, 'auto')
})

test('board transitions preserve call counts, errors, and turn completion', () => {
  let board = transitionBoard(emptyBoard(), { type: 'prompt', label: 'new message' }, 1000).board
  const started = transitionBoard(board, { type: 'entryStarted', start: { station: 'files', label: 'README.md' } }, 1100)
  // A main-loop call counts at its station.
  assert.equal(started.board.counts.files, 1)
  board = transitionBoard(started.board, { type: 'entryFinished', id: started.id, status: 'err' }, 1300).board
  board = transitionBoard(board, { type: 'turnFinished', label: 'answer ready', status: 'ok', mark: 'done' }, 2000).board

  assert.equal(board.counts.files, 1)
  assert.equal(board.faults?.files, 1)
  assert.equal(board.entries.find(entry => entry.id === started.id)?.status, 'err')
  assert.equal(board.entries.at(-1)?.mark, 'done')

  // A subagent's call raises the station's total like any other.
  const crew = transitionBoard(board, { type: 'entryStarted', start: { station: 'files', label: 'plan.md', from: 'agents', agentId: 'a1' } }, 2100).board
  assert.equal(crew.counts.files, 2)
  // The board carries the station's total only: no per-origin counter exists.
  assert.deepEqual(Object.keys(crew).sort(), ['agents', 'counts', 'entries', 'faults'])

  // A session reset — the reset transition or a fresh board — leaves the counts empty.
  const reset = transitionBoard(crew, { type: 'reset' }, 3000).board
  assert.deepEqual(reset.counts, {})
  assert.deepEqual(emptyBoard().counts, {})
})

test('a failure transition records the status it is given, and err without one', () => {
  const started = transitionBoard(emptyBoard(), { type: 'entryStarted', start: { station: 'hooks', label: 'edit_file' } }, 1000)
  const blocked = transitionBoard(started.board, { type: 'failure', id: started.id, station: 'hooks', label: 'edit_file', status: 'block' }, 1100).board
  assert.equal(blocked.entries.find(entry => entry.id === started.id)?.status, 'block')
  assert.equal(blocked.faults?.hooks, 1)

  const open = transitionBoard(emptyBoard(), { type: 'entryStarted', start: { station: 'files', label: 'README.md' } }, 1200)
  const failed = transitionBoard(open.board, { type: 'failure', id: open.id, station: 'files', label: 'README.md' }, 1300).board
  assert.equal(failed.entries.find(entry => entry.id === open.id)?.status, 'err')
  assert.equal(failed.faults?.files, 1)

  // Without an open entry the failure opens and closes its own row, blocked when asked.
  const alone = transitionBoard(emptyBoard(), { type: 'failure', station: 'hooks', label: 'run_in_terminal', status: 'block' }, 1400).board
  assert.equal(alone.entries.at(-1)?.status, 'block')
  assert.equal(alone.entries.at(-1)?.station, 'hooks')
  assert.equal(alone.faults?.hooks, 1)
})

test('view projection includes feed rows, counts, and the shared drawing', () => {
  const setup = setupFrom({ language: 'en' })
  let board = transitionBoard(emptyBoard(), { type: 'prompt', label: setup.t.newMessage }, 1000).board
  const started = transitionBoard(board, { type: 'entryStarted', start: { station: 'files', label: 'README.md' } }, 1100)
  board = transitionBoard(started.board, { type: 'entryFinished', id: started.id, status: 'ok' }, 1300).board

  const view = projectView(board, 1400, setup)
  assert.equal(view.type, 'view')
  assert.ok(view.rows.some(row => row.label === 'README.md'))
  assert.match(view.counts, /Files 1/)
  assert.match(view.svg, /<svg/)
})

test('Agents uses one center for the tile, orbits, spokes, effects and route in both layouts', () => {
  const entry = (station, startedAt, options) => ({
    id: `${station}-${startedAt}`, station, label: station, startedAt, from: 'core', status: 'ok', ...options,
  })
  const now = 1000
  const board = {
    counts: { files: 2 },
    agents: [{ id: 'crew', name: 'Research' }],
    entries: [
      entry('shell', now - 850),
      entry('agents', now - 800),
      entry('files', now - 750),
      entry('agents', now, { endedAt: now }),
      entry('files', now, { from: 'agents', agentId: 'crew', status: 'run' }),
    ],
  }
  const near = (x, y, center, radius, label) =>
    assert.ok(Math.abs(Math.hypot(x - center[0], y - center[1]) - radius) < 0.2, label)

  for (const [layout, rest, middle, outside] of [
    ['you-top', [214.1, 485.2], [178.9, 498.7], [143.8, 512.1]],
    ['you-bottom', [685.9, 338.8], [721.1, 325.3], [756.2, 311.9]],
  ]) {
    const setup = setupFrom({ layout, language: 'en' })
    const resting = projectView(emptyBoard(), now, setup).svg
    const extended = projectView(board, now, setup).svg
    assert.deepEqual(stationCenter(resting, 'Agents'), rest)
    assert.deepEqual(stationCenter(extended, 'Agents'), outside)

    const svg = projectView(board, now, setup, { agentsPosition: 0.5 }).svg
    assert.deepEqual(stationCenter(svg, 'Agents'), middle)
    assert.deepEqual(stationCenter(svg, 'Files'), stationCenter(resting, 'Files'))
    const [x, y] = middle
    assert.ok(svg.includes(`<circle cx="${x}" cy="${y}" r="27" fill="`), 'tile radius stays fixed')
    assert.ok(svg.includes(`<circle cx="${x}" cy="${y}" r="69" fill="none"`), 'orbit')
    assert.ok(svg.includes(` ${x} ${y})"><animateTransform`), 'planet rotates around current center')
    assert.ok(svg.includes(`<circle cx="${x}" cy="${(y - 69).toFixed(1)}" r="10.5"`), 'planet seat')
    assert.ok(svg.includes(`<circle cx="${x}" cy="${y}" r="27" fill="none"`), 'ripple')

    const lines = [...svg.matchAll(/<line x1="([^"]+)" y1="([^"]+)" x2="([^"]+)" y2="([^"]+)" ([^>]+)>/g)]
    // The core spokes come first, one base line each; a worn spoke adds its coloured overlay right after.
    const spokes = lines.filter(line => line[5].includes('stroke-linecap="round"') && !line[5].includes('opacity='))
    const spoke = spokes[7]
    near(spoke[3], spoke[4], middle, 27, 'Agents spoke')
    // The main loop's call and the crew's call wear the one core Files spoke: the station's total counts.
    const filesCenter = stationCenter(resting, 'Files')
    assert.match(spokes[3][5], /stroke-width="1\.6"/, 'the core Files spoke wears the station\'s total')
    near(spokes[3][3], spokes[3][4], filesCenter, 27, 'core Files spoke lands on Files')
    // No static line leaves the Agents panel: the crew flies from its planets, and nothing is a chord.
    assert.ok(
      !lines.some(line => Math.abs(Math.hypot(Number(line[1]) - middle[0], Number(line[2]) - middle[1]) - 31) < 0.2),
      'no line begins at the Agents panel',
    )
    const beam = lines.find(line => line[5].includes('stroke-width="1.4"') && line[1] === spoke[1] && line[2] === spoke[2])
    assert.ok(beam, 'core beam shares the spoke start')
    near(beam[3], beam[4], middle, 27, 'core beam lands on Agents')
    const orbitBeam = lines.find(line => svg.slice(line.index + line[0].length).startsWith('<animate attributeName="x1"'))
    assert.ok(orbitBeam, 'subagent beam travels on its orbit')
    near(orbitBeam[1], orbitBeam[2], middle, 69, 'beam leaves the moving orbit')

    const flights = [...svg.matchAll(/<animateMotion path="M([^ ]+) ([^L]+)L([^ ]+) ([^"]+)"[^>]* begin="0.000s"/g)]
    assert.ok(flights.length >= 2, 'outbound and return flights')
    near(flights[0][3], flights[0][4], middle, 27, 'outbound flight to Agents')
    near(flights.at(-1)[1], flights.at(-1)[2], middle, 27, 'return flight from Agents')

    const route = [...svg.matchAll(/<path d="M([^ ]+) ([^Q]+)Q[^ ]+ [^ ]+ ([^ ]+) ([^"]+)" fill="none" stroke="[^"]+" stroke-width="1\.[15]"/g)]
    assert.equal(route.length, 3)
    near(route[0][3], route[0][4], middle, 31, 'historical route into Agents')
    near(route[1][1], route[1][2], middle, 31, 'historical route out of Agents')
    near(route[2][3], route[2][4], middle, 31, 'route head')
  }
})

test('a fading leg is redrawn at the opacity its fade has reached, not at full strength', () => {
  const entry = (station, startedAt) => ({ id: `${station}-${startedAt}`, station, label: station, startedAt, from: 'core', status: 'ok', endedAt: startedAt })
  const now = 200_000
  const board = { counts: {}, entries: [entry('files', now - 90_000), entry('shell', now - 50_000)] }
  const svg = projectView(board, now, setupFrom({ language: 'en' })).svg
  const leg = svg.match(/<path d="M[^"]+" fill="none" stroke="[^"]+" stroke-width="1\.5"[^>]*opacity="([^"]+)"[^>]*>.*?<animate attributeName="opacity" values="([^"]+);0" begin="([^"]+)" dur="([^"]+)"/)
  assert.ok(leg, 'the head leg carries its fade')
  // Ten of the twenty fade seconds are gone: the leg shows half its 0.62 strength and finishes in ten.
  assert.equal(leg[1], '0.3')
  assert.equal(leg[2], '0.3')
  assert.equal(leg[3], '0.000s')
  assert.equal(leg[4], '10.000s')
})

test('a leg redrawn while drawing itself carries the dash offset it has reached', () => {
  const entry = (station, startedAt) => ({ id: `${station}-${startedAt}`, station, label: station, startedAt, from: 'core', status: 'ok', endedAt: startedAt })
  const now = 200_000
  const board = { counts: {}, entries: [entry('files', now - 90_000), entry('shell', now - 200)] }
  const svg = projectView(board, now, setupFrom({ language: 'en' })).svg
  const leg = svg.match(/stroke-dashoffset="([^"]+)"><animate attributeName="stroke-dashoffset" values="([^"]+);0" begin="([^"]+)" dur="([^"]+)"/)
  assert.ok(leg, 'the head leg carries its draw')
  // 200 of 500 ms drawn: 60 % of the line is in, the rest takes 300 ms.
  assert.equal(leg[1], '0.6')
  assert.equal(leg[2], '0.6')
  assert.equal(leg[3], '0.000s')
  assert.equal(leg[4], '0.300s')
})

test('the endpoint projection keeps Agents out through the last satellite hold and fade', () => {
  const goneAt = 2000
  const cutoff = goneAt + AGENT_HOLD_MS + AGENT_FADE_MS
  const board = { ...emptyBoard(), agents: [{ id: 'earlier', goneAt: 0 }, { id: 'last', name: 'Last satellite', goneAt }] }
  const setup = setupFrom({ language: 'en' })
  for (const now of [goneAt + AGENT_HOLD_MS - 1, cutoff - 1000, cutoff - 1]) {
    const svg = projectView(board, now, setup).svg
    assert.deepEqual(stationCenter(svg, 'Agents'), [143.8, 512.1])
    assert.match(svg, />Last satellite<\/text>/)
  }
  const expired = projectView(board, cutoff, setup).svg
  assert.deepEqual(stationCenter(expired, 'Agents'), [214.1, 485.2])
  assert.doesNotMatch(expired, /Last satellite|r="10\.5"/)
})

test('hook manifest lists every event exactly once and parses as JSON', () => {
  const manifest = hookJson('.github/hooks/agentic-orbit-hook.js')
  const parsed = JSON.parse(manifest)

  assert.equal(parsed.version, 1)
  const events = Object.keys(COPILOT_EVENTS)
  assert.deepEqual(Object.keys(parsed.hooks), events)
  for (const event of events) {
    const entries = parsed.hooks[event]
    assert.equal(entries.length, 1, `${event} must appear exactly once`)
    assert.equal(entries[0].type, 'command')
  }
})

// M-001 / ADR-005: the page loads this file as a classic <script src>, where
// `require` and `import` do not exist. It must be the esbuild bundle, not the
// tsc CommonJS emission, and must actually wire the event stream.
const bundlePath = path.join(__dirname, '..', 'out', 'web', 'bundle.js')
const bundleMissing = !fs.existsSync(bundlePath)
const needsBundle = { skip: bundleMissing ? `out/web/bundle.js is missing — run 'npm run build' first` : false }

test('served page bundle is self-contained (no require/import) and wires the event stream', needsBundle, () => {
  const bundle = fs.readFileSync(bundlePath, 'utf8')

  assert.ok(!bundle.includes('require('), 'bundle.js must not contain require( — it is a classic script on the page (M-001)')
  assert.ok(!/(^|\W)import\s*[({'"]/.test(bundle), 'bundle.js must not contain import statements (M-001)')
  assert.match(bundle, /new EventSource/, 'bundle.js must wire the event stream')
})

/** Drive the built page with a fake DOM, clock and SSE, without a running server or browser. */
function livePage(setup = {}) {
  let now = 0
  let nextFrame
  const events = new Map()
  const writes = { map: 0, feed: 0, counts: 0, nowline: 0, log: 0 }
  let svg = null
  let mapHtml = ''
  const elements = {
    map: {
      set innerHTML(value) {
        mapHtml = value
        writes.map++
        const attributes = {}
        svg = { attributes, setAttribute: (name, value) => { attributes[name] = value }, style: {} }
      },
      querySelector: () => svg,
    },
    feed: { set innerHTML(value) { writes.feed++ }, querySelectorAll: () => [] },
    counts: { set textContent(value) { writes.counts++ } },
    nowline: { set textContent(value) { writes.nowline++ } },
  }
  runInNewContext(fs.readFileSync(bundlePath, 'utf8'), {
    Date: class extends Date { static now() { return now } },
    performance: { now: () => now },
    EventSource: class { addEventListener(name, callback) { events.set(name, callback) } },
    requestAnimationFrame: callback => { nextFrame = callback },
    document: {
      documentElement: { dataset: {} },
      getElementById: id => {
        if (id === 'log') writes.log++ // a log update begins with this lookup
        return elements[id] ?? null
      },
      querySelector: () => svg,
      addEventListener: () => {},
    },
    HTMLSelectElement: class {},
    window: { localStorage: { getItem: () => null } },
  })
  const send = (name, data) => events.get(name)({ data: JSON.stringify(data) })
  send('setup', { language: 'en', ...setup })
  return {
    board: value => send('board', value),
    setup: value => send('setup', { language: 'en', ...value }),
    frame: time => {
      now = time
      const callback = nextFrame
      nextFrame = undefined
      callback(time)
    },
    center: () => stationCenter(mapHtml, 'Agents'),
    writes,
    get attributes() { return svg.attributes },
  }
}

test('the live page glides out in two seconds and keeps the normal redraw beat at either pace', needsBundle, () => {
  for (const pace of ['normal', 'slow']) {
    const page = livePage({ pace })
    page.board(emptyBoard())
    page.frame(1000)
    assert.deepEqual(page.center(), [214.1, 485.2])
    page.board({ ...emptyBoard(), agents: [{ id: 'new' }] })
    page.frame(1010)
    assert.deepEqual(page.center(), [214.1, 485.2], 'start without a jump')
    const startWrites = { ...page.writes }
    const alt = page.attributes['aria-label']
    assert.ok(alt, 'the map has an accessible label')

    page.frame(1510)
    assert.equal(page.center()[0], 203.1, 'starts eased rather than linear')
    assert.deepEqual(page.writes, { ...startWrites, map: startWrites.map + 1 })
    assert.equal(page.attributes.role, 'img')
    assert.equal(page.attributes['aria-label'], alt)
    page.frame(2010)
    assert.deepEqual(page.center(), [178.9, 498.7])
    assert.equal(page.writes.feed, startWrites.feed + 1, 'ordinary feed redraw stays on the beat')
    page.frame(3010)
    assert.deepEqual(page.center(), [143.8, 512.1])
    const settled = { ...page.writes }
    page.frame(3011)
    page.frame(4009)
    assert.deepEqual(page.writes, settled, 'no extra redraws once settled')
    page.frame(4010)
    assert.deepEqual(page.writes, { ...settled, map: settled.map + 1, feed: settled.feed + 1, counts: settled.counts + 1, nowline: settled.nowline + 1 })
  }
})

test('the live page starts outside on a fading snapshot and returns without new events', needsBundle, () => {
  const page = livePage()
  const cutoff = 1000 + AGENT_HOLD_MS + AGENT_FADE_MS
  page.board({ ...emptyBoard(), agents: [{ id: 'last', goneAt: 1000 }] })
  page.frame(cutoff - 10)
  assert.deepEqual(page.center(), [143.8, 512.1])
  page.frame(cutoff - 1)
  assert.deepEqual(page.center(), [143.8, 512.1])
  page.frame(cutoff)
  assert.deepEqual(page.center(), [143.8, 512.1], 'no snap when the fade ends')
  const before = { ...page.writes }
  page.frame(cutoff + 500)
  assert.equal(page.center()[0], 154.8)
  assert.deepEqual(page.writes, { ...before, map: before.map + 1 })
  page.frame(cutoff + 2000)
  assert.deepEqual(page.center(), [214.1, 485.2])
  const settled = { ...page.writes }
  page.frame(cutoff + 2016)
  assert.deepEqual(page.writes, settled)
})

test('the live page retargets from its current sample when a satellite interrupts the return', needsBundle, () => {
  const page = livePage()
  const cutoff = 1000 + AGENT_HOLD_MS + AGENT_FADE_MS
  page.board({ ...emptyBoard(), agents: [{ id: 'last', goneAt: 1000 }] })
  page.frame(cutoff - 1)
  page.frame(cutoff)
  page.frame(cutoff + 1000)
  const midpoint = page.center()
  assert.deepEqual(midpoint, [178.9, 498.7])

  page.board({ ...emptyBoard(), agents: [{ id: 'new' }] })
  page.frame(cutoff + 1000)
  assert.deepEqual(page.center(), midpoint, 'new target does not snap to either endpoint')
  page.frame(cutoff + 1500)
  assert.ok(page.center()[0] < midpoint[0], 'heads outward again')
  page.frame(cutoff + 3000)
  assert.deepEqual(page.center(), [143.8, 512.1])
})

test('reduced motion cancels the glide and snaps inward at the fade cutoff', needsBundle, () => {
  const page = livePage()
  page.board(emptyBoard())
  page.frame(1000)
  page.board({ ...emptyBoard(), agents: [{ id: 'last' }] })
  page.frame(1010)
  page.frame(1510)
  assert.equal(page.center()[0], 203.1)
  page.setup({ motion: 'reduced' })
  assert.deepEqual(page.center(), [143.8, 512.1])
  page.board({ ...emptyBoard(), agents: [{ id: 'last', goneAt: 1510 }] })
  const cutoff = 1510 + AGENT_HOLD_MS + AGENT_FADE_MS
  page.frame(cutoff - 1)
  const before = { ...page.writes }
  page.frame(cutoff)
  assert.deepEqual(page.center(), [214.1, 485.2])
  assert.deepEqual(page.writes, { ...before, map: before.map + 1 })
  page.frame(cutoff + 16)
  assert.deepEqual(page.writes, { ...before, map: before.map + 1 })
  page.board({ ...emptyBoard(), agents: [{ id: 'new' }] })
  page.frame(cutoff + 32)
  assert.deepEqual(page.center(), [143.8, 512.1], 'reduced motion also snaps outward')
})
