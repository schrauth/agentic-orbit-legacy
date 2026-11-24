// The one reduction: a host value in, a name out. The hook bundle and the app share this module,
// so a port never writes its own `tail`, `hostOf` or control-character rule (ADR-002, ADR-015).
import type { Reduce } from '../contract'

// Control characters and direction marks never reach a line; a terminal would act on them.
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]+/g

const text = (value: unknown): string => (typeof value === 'string' ? value : '')

/** Strip, cut — and nothing else: the line's values are names, not prose. */
function short(value: unknown, max: number): string {
  const clean = text(value).replace(CONTROL, ' ').trim()
  return clean.length > max ? clean.slice(0, max) : clean
}

export const reduce: Reduce = {
  id: (value, max = 120) => short(value, max),

  name: (value, max = 120) => short(value, max),

  firstWord(command) {
    const trimmed = text(command).trim().replace(/^[(`]'?/, '')
    return short(trimmed.split(/\s+/)[0] || trimmed.slice(0, 40), 40)
  },

  tail(path) {
    const parts = text(path).replace(/\\/g, '/').split('/').filter(Boolean)
    return short(parts.slice(-2).join('/'), 120)
  },

  hostOf(url) {
    const value = text(url).trim()
    if (value === '') return ''
    const afterScheme = /^[a-z][a-z0-9+.-]*:\/\/(.*)$/i.exec(value)
    const rest = afterScheme === null ? value : afterScheme[1]
    const authority = rest.split(/[/?#]/)[0]
    // A login is content: drop it, and drop the port with it, which the map does not draw.
    const host = authority.slice(authority.lastIndexOf('@') + 1).replace(/:\d+$/, '').toLowerCase()
    if (!/^[a-z0-9.-]{1,120}$/.test(host)) return ''
    // A host is a dotted name or localhost; anything else is a path segment or a word, and is left out.
    if (!host.includes('.') && host !== 'localhost') return ''
    return host
  },
}
