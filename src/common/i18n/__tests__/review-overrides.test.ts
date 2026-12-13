import { expect, it, vi } from 'vitest'

vi.mock('../terms.json', async (importOriginal) => {
  const original = await importOriginal<{ default: Record<string, string> }>()
  return { default: {
    ...original.default,
    '戦艦級': '검수된 함종',
    'クリア': '검수된 게임 표기'
  } }
})

import { translateTerm, translateShipName } from '../index'

it('keeps reviewed game terms separate from ID-based ship translations', () => {
  expect(translateTerm('ko', '戦艦級')).toBe('검수된 함종')
  expect(translateShipName('ko', 149, '金剛改二')).toBe('콩고 개2')
  expect(translateTerm('ko', 'クリア')).toBe('검수된 게임 표기')
  expect(translateTerm('ja', '戦艦級')).toBe('戦艦級')
})
