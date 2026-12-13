import { afterEach, expect, it } from 'vitest'
import { computed } from 'vue'
import { createI18n } from 'vue-i18n'
import { setLanguage, t } from '@renderer/i18n'
import { questProgressDetailFormat } from '@common/kcquest'
import { detailFormatMaps, detailFormat } from '@common/kcquest_formatter'
import type { Quest } from '@common/record'
import ja from '@common/i18n/locales/ja/messages.json'
import ko from '@common/i18n/locales/ko/messages.json'

afterEach(() => setLanguage('ja'))

it('renders internal labels in the selected language and defaults to Japanese without t', () => {
  const quest = { no: 201, state: { count: [1], countMax: [1] } } as Quest
  const result = computed(() => questProgressDetailFormat(quest, t))
  const japanese = '<span class="cleared">戦闘勝利：済</span>'
  expect(result.value).toBe(japanese)
  setLanguage('ko')
  expect(result.value).toBe('<span class="cleared">전투 승리:완료</span>')
  expect(questProgressDetailFormat(quest)).toBe(japanese)
})

it('formats map gauges, completion states and counts without parsing HTML', () => {
  const quest = { state: { count: [1, 0, 2], countMax: [1, 1, 3] } } as Quest
  setLanguage('ko')
  expect(detailFormatMaps(quest, [[7, 2, 'S', [15]], [3, 3, 'S'], [5, 6, 'S', [43]]], undefined, t))
    .toBe('<span class="cleared">7-2S(제2):완료</span> <span>3-3S:미완</span> <span>5-6S(제3):2/3</span>')
})

it('localizes counter labels and preserves Japanese punctuation when t is omitted', () => {
  const quest = { state: { count: [1], countMax: [1] } } as Quest
  setLanguage('ko')
  expect(detailFormat(['expedition05'], quest, t)).toBe('<span class="cleared">원정05:1/1</span>')
  expect(detailFormat(['expedition05'], quest)).toBe('<span class="cleared">遠征05：1/1</span>')
})

it('resolves all progress keys in both languages', () => {
  expect(Object.keys(ko.questProgress).sort()).toEqual(Object.keys(ja.questProgress).sort())
  const { global } = createI18n({ legacy: false, locale: 'ja', messages: { ja, ko } })
  for (const locale of ['ja', 'ko'] as const) {
    global.locale.value = locale
    const messages = locale === 'ja' ? ja : ko
    for (const [key, expected] of Object.entries(messages.questProgress)) {
      expect(global.t(`questProgress.${key}`, [2])).toBe(expected.replace('{0}', '2'))
    }
  }
})
