// Add missing Korean names from a local master snapshot and the reviewed glossary.
const fs = require('node:fs')
const path = require('node:path')
const glossary = require('../src/common/i18n/terminology.json')
const output = path.join(__dirname, '../src/common/i18n/locales/ko/ship-names.json')
const input = process.argv[2]
if (!input) throw new Error('Usage: node scripts/i18n-ship-names.cjs <master.json>')
const data = JSON.parse(fs.readFileSync(input, 'utf8').replace(/^\uFEFF?(?:svdata=)?/, ''))
const ships = data.api_data?.api_mst_ship ?? data.api_mst_ship
if (!Array.isArray(ships) || !ships.length) throw new Error('Missing api_mst_ship')

const names = new Map()
const suffixes = new Map()
const exact = new Map()
for (const { source, korean, kind, status } of glossary) {
  if (status !== 'confirmed' || !korean) continue
  if (kind === 'suffix') suffixes.set(source.replace(/^suffix::/, ''), korean)
  else exact.set(source, korean)
  if (kind === 'ship' || kind === 'abyssal') names.set(source, korean)
}
const longestFirst = map => [...map.keys()].filter(Boolean).sort((a, b) => b.length - a.length)
const bases = longestFirst(names)
const endings = longestFirst(suffixes)

function translate(name) {
  if (exact.has(name)) return exact.get(name)
  const base = bases.find(key => name.startsWith(key))
  if (!base) return
  let result = names.get(base)
  let rest = name.slice(base.length)
  while (rest) {
    const suffix = endings.find(key => rest.startsWith(key))
    if (!suffix) return
    result += suffixes.get(suffix)
    rest = rest.slice(suffix.length)
  }
  return result
}

const dictionary = fs.existsSync(output) ? JSON.parse(fs.readFileSync(output, 'utf8')) : {}
const ids = new Set()
let added = 0
let missing = 0
for (const { api_id: id, api_name: name } of ships) {
  if (!Number.isSafeInteger(id) || id <= 0 || ids.has(id) || typeof name !== 'string' || !name) {
    throw new Error('Invalid or duplicate ship master entry')
  }
  ids.add(id)
  if (Object.hasOwn(dictionary, id)) continue
  const translated = translate(name)
  if (translated) {
    dictionary[id] = translated
    added++
  } else {
    console.warn('Untranslated ship:', id, name)
    missing++
  }
}
if (added) fs.writeFileSync(output, JSON.stringify(dictionary, null, 2) + '\n')
console.log(`Ships: ${ids.size} checked, ${added} added, ${missing} untranslated.`)
