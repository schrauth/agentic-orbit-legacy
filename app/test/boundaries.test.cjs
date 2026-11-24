// The adapter boundary, checked mechanically: a port may import the shared contract, `types/` and
// `hooks/` — never the app's core; the core may not import an adapter. Only the composition points do.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')

const app = path.join(__dirname, '..')

function sources(dir) {
  const out = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...sources(full))
    else if (entry.name.endsWith('.ts')) out.push(full)
  }
  return out
}

/** Every module specifier a source file imports or re-exports. */
function imports(file) {
  const text = fs.readFileSync(file, 'utf8')
  return [...text.matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/g)].map(match => match[1])
}

/** An absolute target for a relative specifier; `undefined` for a package import. */
function resolve(file, spec) {
  return spec.startsWith('.') ? path.resolve(path.dirname(file), spec) : undefined
}

const relative = target => path.relative(app, target).split(path.sep).join('/')

test('an adapter imports only the contract, types and hooks', () => {
  for (const file of sources(path.join(app, 'adapters'))) {
    for (const spec of imports(file)) {
      const target = resolve(file, spec)
      if (target === undefined) continue
      const rel = relative(target)
      const allowed = rel.startsWith('adapters/') || rel === '../types' || rel.startsWith('../hooks')
      assert.ok(allowed, `${relative(file)} must not import ${rel}`)
    }
  }
})

test('the app core never imports an adapter', () => {
  const root = fs.readdirSync(app, { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith('.ts'))
    .map(entry => entry.name)
  for (const name of root) {
    if (name === 'cli.ts' || name === 'test-entry.ts') continue
    for (const spec of imports(path.join(app, name))) {
      const target = resolve(path.join(app, name), spec)
      if (target === undefined) continue
      assert.ok(!relative(target).startsWith('adapters'), `${name} must not import ${relative(target)}`)
    }
  }
})

test('only the CLI and the test entry compose adapters', () => {
  const root = fs.readdirSync(app, { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith('.ts'))
    .map(entry => entry.name)
  const importers = root.filter(name => imports(path.join(app, name)).some(spec => spec.includes('adapters')))
  for (const name of importers) {
    assert.ok(name === 'cli.ts' || name === 'test-entry.ts', `${name} must not import an adapter`)
  }
})
