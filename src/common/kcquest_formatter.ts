import type { Quest, QuestCounter } from '@common/record'
import type { QuestMapOrCell } from '@common/kcquest_definition'
import type { MessageValues } from '@common/i18n'
import ja from '@common/i18n/locales/ja/messages.json'

type ProgressKey = keyof typeof ja.questProgress
export type QuestTranslate = (key: `questProgress.${ProgressKey}`, values?: MessageValues) => string

function text(t: QuestTranslate | undefined, key: ProgressKey, values?: MessageValues): string {
  if (t) return t(`questProgress.${key}`, values)
  return ja.questProgress[key].replace(/\{(\d+)\}/g, (match, index) => String(values?.[Number(index)] ?? match))
}

function escapeText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function formatCounters(
  quest: Quest,
  prefix: (index: number) => string,
  mode: 'count' | 'status' | 'auto',
  t?: QuestTranslate
): string {
  const state = quest.state as QuestCounter
  if (!state) return ''

  return state.count.map((count, index) => {
    const max = state.countMax[index]
    const cleared = count === max
    const status = mode === 'status' || (mode === 'auto' && max === 1)
      ? text(t, cleared ? 'completed' : 'incomplete')
      : `${count}/${max}`
    const content = escapeText(prefix(index) + status)
    return `<span${cleared ? ' class="cleared"' : ''}>${content}</span>`
  }).join(' ')
}

// External labels are literal text, even when they look like translation keys.
export function detailFormatExternal(prefixes: string[], quest: Quest): string {
  return formatCounters(quest, index => prefixes[index] ?? '', 'count')
}

export function detailFormat(keys: ProgressKey[], quest: Quest, t?: QuestTranslate): string {
  return formatCounters(quest, index => keys[index] ? text(t, keys[index]) : '', 'count', t)
}

export function detailFormatOne(keys: ProgressKey[], quest: Quest, t?: QuestTranslate): string {
  return formatCounters(quest, index => keys[index] ? text(t, keys[index]) : '', 'status', t)
}

function mapSuffix(map: QuestMapOrCell, t?: QuestTranslate): string {
  const [area, number, , cells] = map
  const firstCell = Array.isArray(cells) ? cells[0] : undefined
  if (area === 5 && number === 6 && firstCell === 43) return text(t, 'gauge', [3])
  if (area !== 7) return ''
  switch (number) {
    case 2: return text(t, 'gauge', [firstCell === 15 ? 2 : 1])
    case 3: return text(t, 'gauge', [Array.isArray(cells) && cells.length === 4 ? 2 : 1])
    case 5: return text(t, 'gauge', [firstCell === 19 ? 2 : 3])
    default: return ''
  }
}

function formatMaps(
  quest: Quest,
  maps: QuestMapOrCell[],
  mode: 'count' | 'status' | 'auto',
  colon?: string,
  t?: QuestTranslate
): string {
  if (!maps.length || !quest.state) return ''
  const separator = colon ?? text(t, 'separator')
  return formatCounters(quest, index => {
    const map = maps[index]
    return `${map[0]}-${map[1]}${map[2]}${mapSuffix(map, t)}${separator}`
  }, mode, t)
}

export function detailFormatByMap(quest: Quest, maps: QuestMapOrCell[], colon?: string, t?: QuestTranslate): string {
  return formatMaps(quest, maps, 'count', colon, t)
}

export function detailFormatOneByMap(quest: Quest, maps: QuestMapOrCell[], colon?: string, t?: QuestTranslate): string {
  return formatMaps(quest, maps, 'status', colon, t)
}

export function detailFormatMaps(quest: Quest, maps: QuestMapOrCell[], colon?: string, t?: QuestTranslate): string {
  return formatMaps(quest, maps, 'auto', colon, t)
}
