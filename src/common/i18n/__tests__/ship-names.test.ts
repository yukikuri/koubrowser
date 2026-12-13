import { expect, it } from 'vitest'
import { translateShipName, translateTerm } from '../index'

it('uses the master ID for each remodel and falls back to the supplied name', () => {
  expect(translateShipName('ko', 78, '金剛')).toBe('콩고')
  expect(translateShipName('ko', 209, '金剛改')).toBe('콩고 개')
  expect(translateShipName('ko', 149, '金剛改二')).toBe('콩고 개2')
  expect(translateShipName('ko', 591, '金剛改二丙')).toBe('콩고 개2 병')
  expect(translateShipName('ko', 961, '時雨改三')).toBe('시구레 개3')
  expect(translateShipName('ko', 228, '雪風改')).toBe('유키카제 개')
  expect(translateShipName('ja', 149, '金剛改二')).toBe('金剛改二')
  expect(translateShipName('ko', 999999, '金剛改二')).toBe('金剛改二')
  expect(translateShipName('ko', 149, '旧表記')).toBe('콩고 개2')
})

it('keeps separate master IDs for enemy ships with the same name', () => {
  for (const id of [1951, 1952]) {
    expect(translateShipName('ko', id, '駆逐ナ級後期型II')).toBe('구축 나급 후기형II')
  }
})

it('keeps exact equipment names distinct from ship suffix processing', () => {
  expect(translateTerm('ko', '三式弾')).toBe('삼식탄')
  expect(translateTerm('ja', '三式弾')).toBe('三式弾')
  expect(translateTerm('ko', '未知の装備改二')).toBe('未知の装備改二')
})
