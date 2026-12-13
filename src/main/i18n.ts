import type { Language } from '@common/i18n'
import jaMessages from '@common/i18n/locales/ja/messages.json'
import jaTerms from '@common/i18n/locales/ja/terms.json'
import koMessages from '@common/i18n/locales/ko/messages.json'
import koTerms from '@common/i18n/locales/ko/terms.json'

const locales = {
  ja: { messages: jaMessages.kcBrowser, terms: jaTerms },
  ko: { messages: koMessages.kcBrowser, terms: koTerms }
}

type MessageKey = keyof typeof jaMessages.kcBrowser

export function translate(language: Language, key: `kcBrowser.${MessageKey}`): string {
  const { messages, terms } = locales[language] ?? locales.ja
  const name = key.slice('kcBrowser.'.length) as MessageKey
  return messages[name].replaceAll("@:{'terms.appName'}", terms.appName)
}
