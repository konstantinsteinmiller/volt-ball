import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

// A pug template compiles as plain JavaScript in the dev server: a TypeScript non-null assertion (`list[i]!`, `map[k]!.x`) in a template
// expression is a syntax error there ("Unexpected token '!'") although the production build and vue-tsc accept it. Keep it out of templates.
const walk = (dir: string, out: string[] = []): string[] => {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n)
    if (statSync(p).isDirectory()) { if (n !== 'merge-golf-army') walk(p, out) } else if (n.endsWith('.vue')) out.push(p)
  }
  return out
}

describe('pug templates', () => {
  it('contain no TypeScript non-null assertions in their expressions', () => {
    const bad: string[] = []
    for (const f of walk(join(process.cwd(), 'src'))) {
      const src = readFileSync(f, 'utf8')
      const m = src.match(/<template lang="pug">([\s\S]*?)<\/template>/)
      if (!m) continue
      m[1]!.split('\n').forEach((line, i) => {
        // inside a quoted attribute value: `]!` or `)!` or `word!.` / `word!)` / `word!"`
        // only bound attributes are JavaScript (`:x="…"`, `v-x="…"`, `@x="…"`); plain text such as title="The line broke!" is not
        for (const q of line.matchAll(/(?:[:@][\w.-]+|v-[\w:.-]+)="([^"]*)"/g)) if (/[\])\w]!(?=[.\[)\s]|$)/.test(q[1]!.replace(/!==?/g, ''))) bad.push(`${f.split('src')[1]}:${i + 1}`)
      })
    }
    expect(bad).toEqual([])
  })
})
