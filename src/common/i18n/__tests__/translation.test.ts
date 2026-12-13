import { describe, expect, it } from 'vitest'
import { defaultOptionSetting } from '@common/option'
import { normalizeLanguage, translateTerm } from '../index'
import terminology from '../terminology.json'

describe('interface translation safety', () => {
  it('defaults old, missing, and unsupported settings to Japanese', () => {
    expect(defaultOptionSetting().language).toBe('ja')
    for (const value of [undefined, null, '', 'en', 'KO', 1, {}, []]) {
      expect(normalizeLanguage(value)).toBe('ja')
    }
    expect(normalizeLanguage('ko')).toBe('ko')
  })

  it('uses only confirmed exact terminology, keeping all pending names intact', () => {
    for (const term of terminology) {
      if (term.kind === 'suffix') continue
      expect(translateTerm('ja', term.source)).toBe(term.source)
      expect(translateTerm('ko', term.source)).toBe(
        term.status === 'confirmed' && term.korean ? term.korean : term.source
      )
    }
    // Game names must not pass through the ordinary interface dictionary.
    expect(translateTerm('ko', '閉じる')).toBe('閉じる')
    expect(translateTerm('ko', '__proto__')).toBe('__proto__')
    expect(translateTerm('ko', 'constructor')).toBe('constructor')
  })
})
