const { createI18n } = require('vue-i18n')

function catalog(locale) {
  const dir = '../src/common/i18n/locales/' + locale
  const terms = require(dir + '/terms.json')
  const messages = { ...require(dir + '/messages.json'), terms }
  const raw = new Map()
  function visit(group, prefix = '') {
    for (const [name, value] of Object.entries(group)) {
      const key = prefix + name
      if (typeof value === 'string') raw.set(key, value)
      else if (value && typeof value === 'object' && !Array.isArray(value)) visit(value, key + '.')
      else throw new Error(locale + ': invalid message ' + key)
    }
  }
  visit(messages)
  const { global } = createI18n({ legacy: false, locale, messages: { [locale]: messages }, warnHtmlMessage: false })
  const resolved = new Map()
  for (const [key, value] of raw) {
    if (!value.trim()) throw new Error(locale + ': empty message ' + key)
    for (const match of value.matchAll(/@:\{'([^']+)'\}/g)) {
      if (!raw.has(match[1])) throw new Error(locale + ': missing link ' + match[1] + ' in ' + key)
    }
    // Resolve linked terms while retaining numbered slots for template comparisons.
    const values = []
    for (const match of value.matchAll(/\{(\d+)\}/g)) values[Number(match[1])] = match[0]
    try {
      resolved.set(key, global.t(key, values))
    } catch (error) {
      throw new Error(locale + ': ' + key + ': ' + error.message)
    }
  }
  return resolved
}

module.exports = { catalog }
