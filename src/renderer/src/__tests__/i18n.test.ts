import { afterEach, expect, it, vi } from 'vitest'
import { gameText, i18n, setLanguage, t } from '@renderer/i18n'

afterEach(() => {
  vi.restoreAllMocks()
  setLanguage('ja')
})

it('uses keyed UI messages separately from exact game terminology', () => {
  setLanguage('ko')
  expect(t('style.sortie')).toBe('출격 중')
  expect(document.documentElement.style.getPropertyValue('--text-sortie')).toBe('"출격 중"')
  expect(t('optionApp.clearExtensionFolder')).toBe(' 지우기 ')
  expect(t('optionTitleBar.close')).toBe('닫기')
  expect(gameText('閉じる')).toBe('閉じる')
  expect(i18n.global.te('出撃中')).toBe(false)
  setLanguage('ja')
  expect(t('style.sortie')).toBe('出撃中')
})

it('interpolates values without interpreting them as translation keys', () => {
  setLanguage('ko')
  expect(t('update.downloadProgress', [37])).toBe('업데이트 다운로드 중... 37%')
  expect(t('update.checkError', ['terms.appName'])).toBe('업데이트 확인 오류(terms.appName)')
  expect(t('update.checkError', ['{0}'])).toBe('업데이트 확인 오류({0})')
})

it('falls back to Japanese and then the key on compilation errors', () => {
  setLanguage('ko')
  const fail = (): never => { throw new SyntaxError('Invalid message') }
  const translate = vi.spyOn(i18n.global, 't').mockImplementationOnce(fail)
  expect(t('update.downloadProgress', [37])).toBe('更新をダウンロード中... 37%')
  translate.mockImplementation(fail)
  expect(t('update.downloadProgress', [37])).toBe('update.downloadProgress')
})
