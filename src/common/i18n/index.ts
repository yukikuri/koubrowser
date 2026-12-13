import koShipNames from './locales/ko/ship-names.json'
import confirmedTerms from './terms.json'

export const supportedLanguages = ['ja', 'ko'] as const
export type Language = (typeof supportedLanguages)[number]
export type MessageValues = readonly (string | number | boolean | null | undefined)[]

/** Older settings and unsupported values always retain the original Japanese UI. */
export function normalizeLanguage(value: unknown): Language {
  return value === 'ko' ? 'ko' : 'ja'
}

const terms: Readonly<Record<string, string>> = confirmedTerms

/** Exact, reviewed names only. Never rewrite server data or guess partial name matches. */
export function translateTerm(language: Language, source: string): string {
  return language === 'ko' && Object.hasOwn(terms, source) ? terms[source] : source
}

type ShipNames = Readonly<Partial<Record<number, string>>>
const shipNames: Partial<Record<Language, ShipNames>> = { ko: koShipNames }

// Always use the master ID, not the instance ID of a ship in the player's fleet.
export function translateShipName(language: Language, masterId: number, originalName: string): string {
  return shipNames[language]?.[masterId] || originalName
}
