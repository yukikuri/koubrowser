import type { MstShipBase } from '@common/kcs'
import { createI18n } from 'vue-i18n'
import jaMessages from '@common/i18n/locales/ja/messages.json'
import jaTerms from '@common/i18n/locales/ja/terms.json'
import koMessages from '@common/i18n/locales/ko/messages.json'
import koTerms from '@common/i18n/locales/ko/terms.json'
import { readonly, ref } from 'vue'
import { normalizeLanguage, translateTerm, translateShipName, type MessageValues } from '@common/i18n'
import { startTextFit } from '@renderer/fit-text'

const currentLanguage = ref(normalizeLanguage(undefined))
export const language = readonly(currentLanguage)

/** Apply the display language when opening a window or receiving a language change. */
export function setLanguage(value: unknown): void {
  currentLanguage.value = normalizeLanguage(value)

  i18n.global.locale.value = currentLanguage.value
  
  if (typeof document === 'undefined') return
  document.documentElement.lang = currentLanguage.value
  for (const [name, text] of Object.entries(styleTexts())) {
    document.documentElement.style.setProperty(name, JSON.stringify(text))
  }
  if (currentLanguage.value === 'ko') startTextFit()
}

/** Texts that stylesheets show with `content: var(...)`. */
function styleTexts(): Record<string, string> {
  return {
    '--text-sortie': t('style.sortie'),
    '--text-escaped': t('style.escaped'),
    '--text-mission-failed': t('style.missionFailed'),
    '--text-mission-succeeded': t('style.missionSucceeded'),
    '--text-mission-succeeded2': t('style.missionGreatSuccess'),
    '--text-titlebar-ship': t('style.ship'),
    '--text-titlebar-slotitem': t('style.equipment')
  }
}

export function t(key: string, values: MessageValues = []): string {
  try {
    return i18n.global.t(key, [...values])
  } catch {
    // A malformed translation should not prevent the rest of the UI from rendering.
    if (currentLanguage.value !== 'ja') {
      try {
        return i18n.global.t(key, [...values], { locale: 'ja' })
      } catch {
        return key
      }
    }
    return key
  }
}

/** For game-provided names: deliberately separate from ordinary interface messages. */
export function gameText(source: string | null | undefined): string {
  return translateTerm(currentLanguage.value, source ?? '')
}

type ShipNameSource = Pick<MstShipBase, 'api_id' | 'api_name'>

export function shipText(mst: ShipNameSource | null | undefined): string {
  return mst ? translateShipName(currentLanguage.value, mst.api_id, mst.api_name) : ''
}

export const i18n = createI18n({
  legacy: false,
  locale: 'ja',
  fallbackLocale: 'ja',
  messages: {
    ja: {
      ...jaMessages,
      terms: jaTerms
    },
    ko: {
      ...koMessages,
      terms: koTerms
    }
  }
})
