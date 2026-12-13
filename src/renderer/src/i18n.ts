import { createI18n } from 'vue-i18n'
import jaMessages from '@common/i18n/locales/ja/messages.json'
import jaTerms from '@common/i18n/locales/ja/terms.json'
import ko from '@common/i18n/ko.json'
import koMessages from '@common/i18n/locales/ko/messages.json'
import koTerms from '@common/i18n/locales/ko/terms.json'
import { readonly, ref } from 'vue'
import { 
  normalizeLanguage, 
  translate, 
  translateTerm, 
  translateShipName, 
  type MessageValues
} from '@common/i18n'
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

export function t(source: string, values?: MessageValues, context?: string): string {

  // vue i18n trans
  const key = context ? `${context}::${source}` : source
  try {
    const ret = i18n.global.t(key, [...(values ?? [])])
    console.log(`i18n trans key: ${key}, ret: ${ret}`)
    return ret
  } catch (e) {
    console.error(`i18n translation failed for key: ${context ? `${context}::${source}` : source}`, e)
    
    // default trans
    const ret = translate(currentLanguage.value, source, values, context)
    console.log(`default trans key:${key} ret: ${ret}`)
    return ret
  }
}

/** For game-provided names: deliberately separate from ordinary interface messages. */
export function gameText(source: string | null | undefined): string {
  return translateTerm(currentLanguage.value, source ?? '')
}

export function shipText(source: string | null | undefined): string {
  return translateShipName(currentLanguage.value, source ?? '')
}

/** Localize the app's generated quest-counter markup, never the game webview. */
export function localizeProgressHtml(source: string): string {
  if (currentLanguage.value !== 'ko' || !source) return source
  const fragment = document.createElement('template')
  fragment.innerHTML = source
  const walker = document.createTreeWalker(fragment.content, NodeFilter.SHOW_TEXT)
  let node = walker.nextNode()
  while (node) {
    const text = node.nodeValue ?? ''
    const count = /^(.*?)(\d+\/\d+)(.*)$/.exec(text)
    const state = /^(.*?)(済|未)$/.exec(text) // e.g. "2-5S：済"
    // Korean labels use a half-width colon; untranslated Japanese stays as it is.
    const label = (value: string): string => {
      const text = t(value)
      return /[\u3040-\u30ff\u3400-\u9fff]/.test(text) ? text : text.replace(/：/g, ':')
    }
    node.nodeValue = count
      ? label(count[1]) + count[2] + t(count[3])
      : state
        ? label(state[1]) + t(state[2], [], 'progress')
        : t(text)
    node = walker.nextNode()
  }
  return fragment.innerHTML
}

function messageResolver(obj: unknown, path: string): string | null {

  console.log(`messageResolver called with path: ${path}, obj:`, obj)

  if (typeof obj !== 'object' || obj === null) return null

  // まず、キー全体の完全一致で探す
  if (Object.hasOwn(obj, path)) {
    const value = (obj as Record<string, unknown>)[path]
    return typeof value === 'string' ? value : null
  }

  // なければ、ドット区切りで階層をたどる
  let value: unknown = obj

  for (const key of path.split('.')) {
    if (
      typeof value !== 'object' ||
      value === null ||
      !Object.hasOwn(value, key)
    ) {
      return null
    }

    value = (value as Record<string, unknown>)[key]
  }

  return typeof value === 'string' ? value : null
}

export const i18n = createI18n({
  legacy: false,
  locale: 'ja',

  // 言語が見つからない場合のフォールバック
  fallbackLocale: 'ja',

  // キーが見つからない場合、警告をコンソールに出す
  missingWarn: true,

  // キーが見つからない場合、フォールバック言語も探し、それでも見つからない場合はキー値自体を出力する
  fallbackFormat: true,

  messageResolver,
  messages: {
    ja: {
      ...jaMessages,
      terms: jaTerms
    },
    ko: {
      ...ko,
      ...koMessages,
      terms: koTerms
    }
  }
})
