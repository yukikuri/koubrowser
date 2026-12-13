import { afterEach, expect, it } from 'vitest'
import { computed } from 'vue'
import { ApiFormation, YCutin, YSCutin } from '@common/kcs'
import * as original from '@common/locale'
import * as labels from '@renderer/locale'
import { setLanguage } from '@renderer/i18n'

afterEach(() => setLanguage('ja'))

it('keeps the Japanese labels aligned with the game IDs and short forms', () => {
  setLanguage('ja')
  for (const name of [
    'SyateiText', 'SokuText', 'FACutinText', 'AACutinText', 'SlotitemRareTextMap',
    'SenseiTaisenText', 'DeckNames', 'CombinedNames', 'DispSeikuText', 'TacticsText',
    'QuestCategoryText', 'QuestTypeText', 'MapLvText', 'StateText', 'AirbaseActionKindText',
    'FormationShortText', 'ShipTypeText', 'ShipRareText', 'AirSearchResultText', 'AirBaseActionKindText'
  ] as const) {
    expect(labels[name], name).toEqual(original[name])
  }
  expect(labels.getQuestTypeTextYear()).toBe(original.QuestTypeTextYear)
  for (const id of Object.values(ApiFormation)) {
    expect(labels.getFormationText(id, '?')).toBe(original.getFormationText(id, '?'))
  }
  for (const short of [true, false]) {
    for (const id of Object.values(YCutin)) {
      expect(labels.getYCutinText(id, short)).toBe(original.getYCutinText(id, short))
    }
    for (const id of Object.values(YSCutin)) {
      expect(labels.getYSCutinText(id, short)).toBe(original.getYSCutinText(id, short))
    }
  }
})

it('updates indexed labels and formatted text when switching languages', () => {
  const summary = computed(() => [
    labels.DeckNames[0], labels.SokuText[1], labels.getFormationText(ApiFormation.tanjyuu, '?'),
    labels.getYCutinText(YCutin.COMMON_SYU3, false), labels.getQuestTypeTextYear()
  ])
  expect(summary.value).toEqual(['第一艦隊', '低速', '単縦陣', '主主(2.0)', '年'])
  setLanguage('ko')
  expect(summary.value).toEqual(['제1함대', '저속', '단종진', '주주(2.0)', '년'])
  expect(labels.getTacticsText(undefined)).toBe('')
  expect(labels.getFormationShortText(7)).toBe('')
})
