const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '..')
const read = (file) => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'))
const { catalog } = require('./i18n-catalog.cjs')
const ja = catalog('ja')
const ko = catalog('ko')
const terms = read('src/common/i18n/terminology.json')
const runtime = read('src/common/i18n/terms.json')
const seen = new Set()
const errors = []
const shipNames = read('src/common/i18n/locales/ko/ship-names.json')
for (const [id, name] of Object.entries(shipNames)) {
  if (!/^[1-9]\d*$/.test(id) || typeof name !== 'string' || !name.trim()) {
    errors.push('Invalid ship translation: ' + id)
  }
}
const placeholders = (text) => [...text.matchAll(/\{(\d+)\}/g)].map((match) => match[1]).sort().join(',')
for (const key of new Set([...ja.keys(), ...ko.keys()])) {
  if (!ja.has(key) || !ko.has(key)) errors.push('Missing translation: ' + key)
  else if (placeholders(ja.get(key)) !== placeholders(ko.get(key))) errors.push('Invalid parameters: ' + key)
}
for (const term of terms) {
  if (seen.has(term.source)) errors.push(`Duplicate term: ${term.source}`)
  seen.add(term.source)
  if (!['review', 'confirmed'].includes(term.status)) errors.push(`Invalid status: ${term.source}`)
  if (term.status === 'confirmed') {
    if (!term.korean || !['namuwiki', 'translation', 'user'].includes(term.basis)) errors.push(`Missing confirmation basis: ${term.source}`)
    if (term.kind !== 'suffix' && runtime[term.source] !== term.korean) errors.push(`Stale runtime term: ${term.source}`)
  } else if (Object.hasOwn(runtime, term.source)) errors.push(`Unconfirmed term in runtime: ${term.source}`)
}
for (const source of Object.keys(runtime)) if (!seen.has(source)) errors.push(`Runtime term without glossary: ${source}`)
const { references, inventory } = require('./i18n-extract.cjs').extract()
for (const { key, file, line } of references) {
  if (!ja.has(key)) errors.push(`Unknown UI key: ${key} (${file}:${line})`)
}
// These game labels and line-break patterns are not UI translation keys.
const gameLiterals = new Map([
  ['src/renderer/src/util.ts', new Set(['家具箱(小)', '家具箱(中)', '家具箱(大)'])],
  ['src/renderer/src/components/World.vue', new Set(['反撃！', '反撃！\n'])]
])
for (const entry of inventory) {
  if (entry.uses.some(use => use.file.startsWith('src/renderer/') && !gameLiterals.get(use.file)?.has(entry.source)) && !seen.has(entry.source)) {
    errors.push('Untracked UI string: ' + entry.source)
  }
}
if (errors.length) { console.error(errors.slice(0,20).join('\n'), errors.length > 20 ? `... ${errors.length} errors total` : ''); process.exitCode = 1 }
else console.log(`Localization check passed: ${ko.size} UI messages and terms, ${Object.keys(runtime).length} confirmed terms, ${terms.filter((term) => term.status !== 'confirmed').length} explicit fallbacks.`)
