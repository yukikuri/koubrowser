import { afterEach, expect, it } from 'vitest'
import { computed } from 'vue'
import { ApiFormation, ApiShipBacks, YCutin, YSCutin } from '@common/kcs'
import { AggregateShipType } from '@common/calc_record'
import * as labels from '@renderer/locale'
import { setLanguage } from '@renderer/i18n'

afterEach(() => setLanguage('ja'))

it('maps Japanese labels to their game IDs', () => {
  setLanguage('ja')
  expect(labels.SyateiText).toEqual(['', '短', '中', '長', '超長', '超長+'])
  expect(labels.SokuText).toEqual(['', '低速', '高速', '高速+', '最速'])
  expect(labels.FACutinText).toEqual(['主主', '主徹', '主電', '主副', '連撃', '海空', '瑞立'])
  expect(labels.AACutinText).toEqual(['FBA', 'BBA', 'BA'])
  expect(labels.SlotitemRareTextMap).toEqual({
    0: 'コモン',
    1: 'レア',
    2: 'ホロ',
    3: 'Sホロ',
    4: 'SSホロ',
    5: 'SSホロ',
    6: 'SSホロ+',
    7: 'SS++'
  })
  expect(labels.SenseiTaisenText).toEqual(['先制対潜', '自動対潜'])
  expect(labels.DeckNames).toEqual(['第一艦隊', '第二艦隊', '第三艦隊', '第四艦隊'])
  expect(labels.CombinedNames).toEqual(['', '機動', '水上', '輸送'])
  expect(labels.DispSeikuText).toEqual(['制空均衡', '制空権確保', '航空優勢', '航空劣勢', '制空権喪失'])
  expect(labels.TacticsText).toEqual(['', '同航戦', '反航戦', 'T字有利', 'T字不利'])
  expect(labels.QuestCategoryText).toEqual(['', '編成', '出撃', '演習', '遠征', '補/入', '工廠', '改装', '出撃', '出撃', '出撃', '工廠'])
  expect(labels.QuestTypeText).toEqual(['', '日', '週', '月', '単', '他'])
  expect(labels.MapLvText).toEqual(['', '丁', '丙', '乙', '甲'])
  expect(labels.StateText).toEqual(['均衡', '確保', '優勢', '劣勢', '喪失'])
  expect(labels.AirbaseActionKindText).toEqual(labels.AirBaseActionKindText)
  expect(labels.FormationShortText).toEqual(['', '単縦', '複縦', '輪形', '梯形', '単横', '警戒', '', '', '', '', '第一', '第二', '第三', '第四'])
  expect(labels.ShipTypeText).toEqual({
    [AggregateShipType.nodrop]: 'ドロップなし',
    [AggregateShipType.unknown]: '不明',
    [AggregateShipType.senkan]: '戦艦級',
    [AggregateShipType.kubo]: '空母級',
    [AggregateShipType.jyujyun]: '重巡級',
    [AggregateShipType.keijyun]: '軽巡級',
    [AggregateShipType.kutikukan]: '駆逐艦',
    [AggregateShipType.kaiboukan]: '海防艦',
    [AggregateShipType.sensuikan]: '潜水艦',
    [AggregateShipType.hojo]: '補助'
  })
  expect(labels.ShipRareText).toEqual({
    [ApiShipBacks.none]: '-',
    [ApiShipBacks.common1]: 'コモン',
    [ApiShipBacks.common2]: 'コモン',
    [ApiShipBacks.common3]: 'コモン',
    [ApiShipBacks.rare1]: 'レア',
    [ApiShipBacks.rare2]: 'レア',
    [ApiShipBacks.unique1]: 'ユニーク',
    [ApiShipBacks.unique2]: 'ユニーク',
    [ApiShipBacks.unique3]: 'ユニーク',
  })
  expect(labels.AirSearchResultText).toEqual(['失敗', '成功', '大成功'])
  expect(labels.AirBaseActionKindText).toEqual(['待機', '出撃', '防空', '退避', '休息'])
  expect(labels.getQuestTypeTextYear()).toBe('年')
})

it('maps formation IDs to their Japanese labels', () => {
  const expected = ['', '単縦陣', '複縦陣', '輪形陣', '梯形陣', '単横陣', '警戒陣', '', '', '', '', '第一対潜警戒', '第二前方警戒', '第三輪形陣', '第四戦闘隊形']
  for (const id of Object.values(ApiFormation)) {
    expect(labels.getFormationText(id, '?')).toBe(expected[id])
  }
})

it.each([
  [YCutin.COMMON_RENGEKI, '夜連撃', '連撃'],
  [YCutin.COMMON_SYU3, '主主(2.0)', '主主'],
  [YCutin.COMMON_SYU_FUKU, '主副(1.75)', '主副'],
  [YCutin.COMMON_GYO2, '魚雷(1.5)', '魚雷'],
  [YCutin.COMMON_SYU_GYO, '主魚(1.3)', '主魚'],
  [YCutin.KUTIKU_SYU_GYO_DEN, '主魚電(1.3)', '主魚電弱'],
  [YCutin.KUTIKU_SYU_GYO_DEN3_3, '主魚電(2.0)', '主魚電強+'],
  [YCutin.KUTIKU_SYU_GYO_DEN2_3, '主魚電(1.9)', '主魚電強+'],
  [YCutin.KUTIKU_SYU_GYO_DEN2_2, '主魚電(1.8)', '主魚電強+'],
  [YCutin.KUTIKU_SYU_GYO_DEN3, '主魚電(1.7)', '主魚電強'],
  [YCutin.KUTIKU_SYU_GYO_DEN2, '主魚電(1.6)', '主魚電強'],
  [YCutin.KUTIKU_GYO_MI_DEN, '魚見電(1.2)', '魚見電弱'],
  [YCutin.KUTIKU_GYO_MI_DEN3_3, '魚見電(1.84)', '魚見電強+'],
  [YCutin.KUTIKU_GYO_MI_DEN2_3, '魚見電(1.76)', '魚見電強+'],
  [YCutin.KUTIKU_GYO_MI_DEN2_2, '魚見電(1.68)', '魚見電強+'],
  [YCutin.KUTIKU_GYO_MI_DEN3, '魚見電(1.57)', '魚見電強'],
  [YCutin.KUTIKU_GYO_MI_DEN2, '魚見電(1.5)', '魚見電強'],
  [YCutin.KUTIKU_MI_GYO2, '魚水魚(1.5)', '魚水魚'],
  [YCutin.KUTIKU_MI_GYO_D, 'ド水魚(1.3)', 'ド水魚'],
  [YCutin.YAKAN_ZUIUN1, '夜瑞(1.24)', '夜瑞'],
  [YCutin.YAKAN_ZUIUN1_DEN, '夜瑞電(1.28)', '夜瑞電'],
  [YCutin.YAKAN_ZUIUN2, '夜瑞2(1.32)', '夜瑞2'],
  [YCutin.YAKAN_ZUIUN2_DEN, '夜瑞2電(1.36)', '夜瑞2電'],
  [YCutin.SENSUI_SGYO_SDEN, '潜魚電(1.75)', '潜魚電'],
  [YCutin.SENSUI_SGYO2, '潜魚(1.6)', '潜魚'],
] as const)('maps YCutin %i to its long and short labels', (id, long, short) => {
  expect(labels.getYCutinText(id, false)).toBe(long)
  expect(labels.getYCutinText(id, true)).toBe(short)
})

it.each([
  [YSCutin.YAKOU, '夜攻', '夜攻'],
  [YSCutin.SEN2_KOU1, '戦戦攻(1.25)', '戦戦攻'],
  [YSCutin.SEN1_KOU1, '戦攻(1.2)', '戦攻'],
  [YSCutin.SEN1_KOUSUISEI1, '戦彗(1.2)', '戦彗'],
  [YSCutin.KOU1_KOUSUISEI1, '攻彗(1.2)', '攻彗'],
  [YSCutin.SEN1_BAKU1, '戦爆(1.2)', '戦爆'],
  [YSCutin.KOU1_BAKU1, '攻爆(1.2)', '攻爆'],
  [YSCutin.BAKU1_KOUSUISEI1, '爆彗(1.2)', '爆彗'],
  [YSCutin.SEN1_YAKANKOKU2, '戦他他(1.18)', '戦他他'],
] as const)('maps YSCutin %i to its long and short labels', (id, long, short) => {
  expect(labels.getYSCutinText(id, false)).toBe(long)
  expect(labels.getYSCutinText(id, true)).toBe(short)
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
