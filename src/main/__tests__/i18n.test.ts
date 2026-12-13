import { expect, it } from 'vitest'
import { translate } from '../i18n'

it('resolves the app name in window titles for each language', () => {
  expect(translate('ja', 'kcBrowser.settingsTitle')).toBe('甲ブラウザ 設定')
  expect(translate('ko', 'kcBrowser.settingsTitle')).toBe('갑브라우저 설정')
  expect(translate('ja', 'kcBrowser.title')).toBe('甲ブラウザ')
})

it('translates the extension folder dialog title', () => {
  expect(translate('ja', 'kcBrowser.selectExtensionFolder')).toBe('読み込む拡張機能フォルダを選択')
  expect(translate('ko', 'kcBrowser.selectExtensionFolder')).toBe('불러올 확장 프로그램 폴더 선택')
})
