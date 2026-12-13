import { AggregateShipType } from '@common/calc_record'
import { AirBaseActionKind, ApiFormation, ApiShipBacks, YCutin, YSCutin } from '@common/kcs'
import type jaTerms from '@common/i18n/locales/ja/terms.json'
import { t } from './i18n'

type Term = keyof typeof jaTerms

function term(key: Term): string {
  return t(`terms.${key}`)
}

// Resolve on access so Vue tracks the current language in the caller.
function labels(keys: (Term | '')[]): readonly string[]
function labels<K extends number>(keys: Record<K, Term>): Record<K, string>
function labels(keys: Record<number, Term | ''>): Record<number, string> {
  return new Proxy(keys, {
    get(target, key, receiver) {
      const value = Reflect.get(target, key, receiver)
      return typeof value === 'string' && value ? term(value as Term) : value
    }
  })
}

export const SyateiText = labels(['', 'rangeShort', 'rangeMedium', 'rangeLong', 'rangeVeryLong', 'rangeVeryLongPlus'])
export const SokuText = labels(['', 'speedSlow', 'speedFast', 'speedFastPlus', 'speedFastest'])
export const FACutinText = labels([
  'cutinMainMain',
  'cutinMainAP',
  'cutinMainRadar',
  'cutinMainSecondary',
  'doubleAttack',
  'cutinSeaAir',
  'cutinZuiun'
])
export const AACutinText = labels(['cutinFBA', 'cutinBBA', 'cutinBA'])
export const SenseiTaisenText = labels(['openingASW', 'automaticASW'])
export const DeckNames = labels(['fleet1', 'fleet2', 'fleet3', 'fleet4'])
export const CombinedNames = labels(['', 'carrierFleet', 'surfaceFleet', 'transport'])
export const DispSeikuText = labels(['airParity', 'airSupremacy', 'airSuperiority', 'airDisadvantage', 'airLoss'])
export const TacticsText = labels(['', 'parallelCourse', 'oppositeCourse', 'crossingAdvantage', 'crossingDisadvantage'])
export const QuestCategoryText = labels([
  '',
  'organization',
  'sortie',
  'exercise',
  'expedition',
  'supplyRepair',
  'arsenal',
  'modernization',
  'sortie',
  'sortie',
  'sortie',
  'arsenal'
])
export const QuestTypeText = labels(['', 'questDaily', 'questWeekly', 'questMonthly', 'questOnce', 'questOther'])
export const MapLvText = labels(['', 'difficultyCasual', 'difficultyEasy', 'difficultyNormal', 'difficultyHard'])
export const StateText = labels([
  'airParityShort',
  'airSupremacyShort',
  'airSuperiorityShort',
  'airDisadvantageShort',
  'airLossShort'
])
const FormationText = labels([
  '',
  'lineAhead',
  'doubleLine',
  'diamond',
  'echelon',
  'lineAbreast',
  'vanguard',
  '',
  '',
  '',
  '',
  'combinedFormation1',
  'combinedFormation2',
  'combinedFormation3',
  'combinedFormation4'
])
export const FormationShortText = labels([
  '',
  'lineAheadShort',
  'doubleLineShort',
  'diamondShort',
  'echelonShort',
  'lineAbreastShort',
  'vanguardShort',
  '',
  '',
  '',
  '',
  'combinedFormation1Short',
  'combinedFormation2Short',
  'combinedFormation3Short',
  'combinedFormation4Short'
])
export const AirSearchResultText = labels(['failure', 'success', 'greatSuccess'])
export const AirBaseActionKindText = labels(['standby', 'sortie', 'airDefense', 'evacuate', 'rest'])

export const AirbaseActionKindText = AirBaseActionKindText
export const getQuestTypeTextYear = (): string => term('questYearly')

export const SlotitemRareTextMap = labels<number>({
  0: 'rarityCommon',
  1: 'rarityRare',
  2: 'rarityHolo',
  3: 'raritySHolo',
  4: 'raritySSHolo',
  5: 'raritySSHolo',
  6: 'raritySSHoloPlus',
  7: 'raritySSPlusPlus'
})

export const ShipTypeText = labels<AggregateShipType>({
  [AggregateShipType.nodrop]: 'noDrop',
  [AggregateShipType.unknown]: 'unknown',
  [AggregateShipType.senkan]: 'battleshipClass',
  [AggregateShipType.kubo]: 'carrierClass',
  [AggregateShipType.jyujyun]: 'heavyCruiserClass',
  [AggregateShipType.keijyun]: 'lightCruiserClass',
  [AggregateShipType.kutikukan]: 'destroyer',
  [AggregateShipType.kaiboukan]: 'coastalDefenseShip',
  [AggregateShipType.sensuikan]: 'submarine',
  [AggregateShipType.hojo]: 'auxiliary'
})

export const ShipRareText = labels<ApiShipBacks>({
  [ApiShipBacks.none]: 'rarityNone',
  [ApiShipBacks.common1]: 'rarityCommon',
  [ApiShipBacks.common2]: 'rarityCommon',
  [ApiShipBacks.common3]: 'rarityCommon',
  [ApiShipBacks.rare1]: 'rarityRare',
  [ApiShipBacks.rare2]: 'rarityRare',
  [ApiShipBacks.unique1]: 'rarityUnique',
  [ApiShipBacks.unique2]: 'rarityUnique',
  [ApiShipBacks.unique3]: 'rarityUnique',
})


type CutinLabel = [name: Term, multiplier?: string, shortName?: Term]

function cutinText(label: CutinLabel, isShort: boolean): string {
  if (!label) return ''
  const [name, multiplier, shortName] = label
  if (isShort) return term(shortName ?? name)
  return multiplier ? `${term(name)}(${multiplier})` : term(name)
}

const YCutinText: Record<YCutin, CutinLabel> = {
  [YCutin.COMMON_RENGEKI]: ['nightDoubleAttack', undefined, 'doubleAttack'],
  [YCutin.COMMON_SYU3]: ['cutinMainMain', '2.0'],
  [YCutin.COMMON_SYU_FUKU]: ['cutinMainSecondary', '1.75'],
  [YCutin.COMMON_GYO2]: ['cutinTorpedo', '1.5'],
  [YCutin.COMMON_SYU_GYO]: ['cutinMainTorpedo', '1.3'],
  [YCutin.KUTIKU_SYU_GYO_DEN]: ['cutinMainTorpedoRadar', '1.3', 'cutinMainTorpedoRadarWeak'],
  [YCutin.KUTIKU_SYU_GYO_DEN3_3]: ['cutinMainTorpedoRadar', '2.0', 'cutinMainTorpedoRadarStrongPlus'],
  [YCutin.KUTIKU_SYU_GYO_DEN2_3]: ['cutinMainTorpedoRadar', '1.9', 'cutinMainTorpedoRadarStrongPlus'],
  [YCutin.KUTIKU_SYU_GYO_DEN2_2]: ['cutinMainTorpedoRadar', '1.8', 'cutinMainTorpedoRadarStrongPlus'],
  [YCutin.KUTIKU_SYU_GYO_DEN3]: ['cutinMainTorpedoRadar', '1.7', 'cutinMainTorpedoRadarStrong'],
  [YCutin.KUTIKU_SYU_GYO_DEN2]: ['cutinMainTorpedoRadar', '1.6', 'cutinMainTorpedoRadarStrong'],
  [YCutin.KUTIKU_GYO_MI_DEN]: ['cutinTorpedoLookoutRadar', '1.2', 'cutinTorpedoLookoutRadarWeak'],
  [YCutin.KUTIKU_GYO_MI_DEN3_3]: ['cutinTorpedoLookoutRadar', '1.84', 'cutinTorpedoLookoutRadarStrongPlus'],
  [YCutin.KUTIKU_GYO_MI_DEN2_3]: ['cutinTorpedoLookoutRadar', '1.76', 'cutinTorpedoLookoutRadarStrongPlus'],
  [YCutin.KUTIKU_GYO_MI_DEN2_2]: ['cutinTorpedoLookoutRadar', '1.68', 'cutinTorpedoLookoutRadarStrongPlus'],
  [YCutin.KUTIKU_GYO_MI_DEN3]: ['cutinTorpedoLookoutRadar', '1.57', 'cutinTorpedoLookoutRadarStrong'],
  [YCutin.KUTIKU_GYO_MI_DEN2]: ['cutinTorpedoLookoutRadar', '1.5', 'cutinTorpedoLookoutRadarStrong'],
  [YCutin.KUTIKU_MI_GYO2]: ['cutinTorpedoLookoutTorpedo', '1.5'],
  [YCutin.KUTIKU_MI_GYO_D]: ['cutinDrumLookoutTorpedo', '1.3'],
  [YCutin.YAKAN_ZUIUN1]: ['cutinNightZuiun', '1.24'],
  [YCutin.YAKAN_ZUIUN1_DEN]: ['cutinNightZuiunRadar', '1.28'],
  [YCutin.YAKAN_ZUIUN2]: ['cutinNightZuiun2', '1.32'],
  [YCutin.YAKAN_ZUIUN2_DEN]: ['cutinNightZuiun2Radar', '1.36'],
  [YCutin.SENSUI_SGYO_SDEN]: ['cutinSubTorpedoRadar', '1.75'],
  [YCutin.SENSUI_SGYO2]: ['cutinSubTorpedo', '1.6'],
}

export function getYCutinText(cutin: YCutin, isShort: boolean): string {
  return cutinText(YCutinText[cutin], isShort)
}

export const isMaxYCutins: YCutin[] = [
  YCutin.COMMON_SYU3,
  YCutin.KUTIKU_SYU_GYO_DEN3,
  YCutin.KUTIKU_SYU_GYO_DEN2_3,
  YCutin.KUTIKU_SYU_GYO_DEN3_3,
  YCutin.KUTIKU_GYO_MI_DEN3,
  YCutin.KUTIKU_GYO_MI_DEN2_3,
  YCutin.KUTIKU_GYO_MI_DEN3_3,
  YCutin.YAKAN_ZUIUN1_DEN,
  YCutin.YAKAN_ZUIUN2_DEN,
  YCutin.SENSUI_SGYO_SDEN,
] as const

const YSCutinText: Record<YSCutin, CutinLabel> = {
  [YSCutin.YAKOU]: ['cutinNightAttack'],
  [YSCutin.SEN2_KOU1]: ['cutinFighterFighterAttack', '1.25'],
  [YSCutin.SEN1_KOU1]: ['cutinFighterAttack', '1.2'],
  [YSCutin.SEN1_KOUSUISEI1]: ['cutinFighterSuisei', '1.2'],
  [YSCutin.KOU1_KOUSUISEI1]: ['cutinAttackSuisei', '1.2'],
  [YSCutin.SEN1_BAKU1]: ['cutinFighterBomber', '1.2'],
  [YSCutin.KOU1_BAKU1]: ['cutinAttackBomber', '1.2'],
  [YSCutin.BAKU1_KOUSUISEI1]: ['cutinBomberSuisei', '1.2'],
  [YSCutin.SEN1_YAKANKOKU2]: ['cutinFighterOtherOther', '1.18'],
}

export function getYSCutinText(cutin: YSCutin, isShort: boolean): string {
  return cutinText(YSCutinText[cutin], isShort)
}

export function getTacticsText(tactics: number | undefined): string {
  if (tactics === undefined) {
    return ''
  }
  return TacticsText[tactics] || ''
}

export function getStateText(seiku: number): string {
  return StateText[seiku] || ''
}

export function getFormationText(formationId: ApiFormation, errText: string): string {
  return FormationText[formationId] || errText
}

export function getFormationShortText(formation: number): string {
  return FormationShortText[formation] || ''
}

export function getShipRareText(rare: ApiShipBacks): string {
  if (rare > ApiShipBacks.unique3) {
    return ShipRareText[ApiShipBacks.unique3]
  }
  return ShipRareText[rare] || ''
}

export function getAirSearchResultText(result: number): string {
  return AirSearchResultText[result] || ''
}

export function getAirBaseActionKindText(kind: AirBaseActionKind): string {
  return AirBaseActionKindText[kind] || ''
}
