import { normalizeLanguage } from '@common/i18n'
import { translate } from './i18n'
import {
  BrowserWindow,
  ipcMain,
  type Rectangle,
  powerMonitor,
  type WebContents,
  session,
  screen,
  shell,
  dialog,
  app,
  type Event,
  type HandlerDetails,
  type DidCreateWindowDetails,
  type BrowserWindowConstructorOptions,
  type IpcMainInvokeEvent,
  type MenuItem,
  Menu,
  type Display,
  type Input,
  type MouseInputEvent,
} from 'electron'
import { autoUpdater } from 'electron-updater'
import { is } from '@electron-toolkit/utils'
import * as fs from 'fs'
import { once } from 'events'
import { svdata } from '@main/svdata'
import { Const, RectRate } from '@common/const'
import { AppStuff } from '@main/app'
import { MapStuff } from '@main/map'
import {
  MainChannel,
  MainMessage,
  GameChannel,
  QuestContext,
  AirbaseSpot,
  OptionChannel,
  TaihaSingekiBlockState,
} from '@common/channel'
import moment from 'moment'
import { KcRecord } from '@main/kcrecord'
import { ApiCallback, ApiMap, KcsUtil, MstMapinfo, ApiDataRoot, ApiResult, ApiMapInfoList, EmptyApiMapInfoList, ApiMissionList, EmptyApiMissionList, ApiQuestListWithParam, ApiQuestListParamTabId, ApiQuestList, EmptyApiQuestList } from '@common/kcs'
import * as  kcsapi from '@common/kcsapi'
import * as kcsapi_hook from '@common/kcsapi_hook'
import { appState } from '@global/appstate'
import {
  BattleRecord,
  DbName,
  PortChartData,
  Query,
  QueryReturn
} from '@common/record'
import { type Spot, type CellInfo, CommonMap } from '@common/map'
import { Env } from '@common/env'
import { airbaseSpotStore, appSettingStore, inheritScoreStoreLoader, mapInfoStoreLoader, missionListStoreLoader, optionSettingStore, questListStoreLoader } from '@main/store'
import { globalSettingStore } from '@main/store'
import { getMainDir, PathStuff } from '@main/path'
import iconv from 'iconv-lite'
import * as  kcapi_debug from '@main/kcapi_debug'
import type { ApiReqMessage, ApiResMessage, ApiResMessageAdditional, QuestSchemaMessage, QuestsMessage, RequiredMessage } from '@common/message'
import { gameSetting, gameSettingProxy, gameState } from '@main/settings'
import path from 'node:path'
import { getWorkerDriver, start as WorkersStart } from '@main/stuff/wrokers'
import { AppSetting, defaultAppSetting, defaultInheritScoreList, InheritScoreList } from '@common/store'
import { defaultGlobalSetting, GlobalSetting } from '@common/global_setting'
import { streamManager } from '@main/stream'
import { AggregatedCellRank, AggregatedCellShipDrop } from '@common/calc_record'
import { Intaker } from '@main/stuff/intaker'
import { setTestData } from '@main/debug-data'
import { UpdateCheckResult, UpdateStateSnapshot } from '@common/type'
import * as appSetting from '@main/app_setting'
import * as RectUtil from '@common/rect_util'
import crypto from 'node:crypto'
import { defaultOptionSetting, OptionData, OptionSetting } from '@common/option'
import { getAfterBattleFleetHpsInfo, updateFleetHps } from '@common/kcsbattle_util'
import { DevEnv } from '@common/devenv'
import { fetchQuestSchemaFile } from './kcquest_schema_fetcher'
import { QuestSchemaUpdater } from './kcquest_schema_updater'
import { QuestSchemaScheduler } from './kcquest_schema_scheduler'
import type { QuestSchemaCheckState } from '@common/option'
import { UrlStuff } from '@main/url'
import { regQuestSchemaFromFile } from '@main/kcquest'
import * as qs from '@common/kcquest'
import { QuestSchemaHolder } from '@common/kcquest_schema_holder'

/////////////////////////////////////////////////////////////////////////////////////
// debug
const DEBUG = 0;

const debug = (...args: unknown[]): void => {
  if (DEBUG) console.info("[KcBrowser]", ...args);
};


const setUseragent = (): void => {
  const ua = session.defaultSession.getUserAgent()
  const ua1 = ua.replace(/ koubrowser\/[0-9\\.]+/, '')
  const ua2 = ua1.replace(/ Electron\/[0-9\\.]+/, '')
  session.defaultSession.setUserAgent(ua2)
}

/**
 * autoUpdaterの設定
 * 
 * update checkでローカルホストに更新用ファイルを配置し確認する場合、
 * まず以下の環境変数を設定する
 * $env:KOU_UPDATE_URL='http://localhost:8080/releases'
 * 
 * httpサーバは
 * scripts/run-dev-http-server.bat
 * から起動できる。scripts/releasesフォルダ配下に更新用ファイルを配置する
 * 
 * 後は開発モードで動かせばよい(npm run dev)
 */
const getUpdateFeedUrl = (): string | null => {
  const overrideUrl = DevEnv.updateUrl
  if (Env.isDevelopment && overrideUrl) return overrideUrl
  return null
}

const updateFeedUrl = getUpdateFeedUrl()
if (Env.isDevelopment && updateFeedUrl) {
  autoUpdater.setFeedURL({
    provider: 'generic',
    url: updateFeedUrl,
  })
}
debug('update feed url:', updateFeedUrl ?? 'default')

// betaバージョンの更新チェックでは以下を指定すること
//autoUpdater.channel = 'beta'
//caption: if set channel value, allowDowngrade(default is false) set to true.
autoUpdater.allowDowngrade = false
autoUpdater.forceDevUpdateConfig = Env.isDevelopment
autoUpdater.autoDownload = false
autoUpdater.autoInstallOnAppQuit = false
autoUpdater.autoRunAppAfterInstall = false    
debug('auto updater currentVersion', autoUpdater.currentVersion.format())

type UpdateChannel = 'beta' | 'latest'

/**
 *
 */
const calcMainWindowSize = (isAssistInGame: boolean): { width: number; height: number } => {
  if (isAssistInGame) {
    const width = Const.GameWidth + Const.AssistWidth
    const height =
      Const.GameHeight + Const.GameBarHeight + Const.TitleBarHeight + Const.AssistBottomHeight
    return { width, height }
  }

  const width = appState.game_only_width ? appState.game_only_width : Const.GameWidth
  const height = appState.game_only_height
    ? appState.game_only_height
    : Const.GameHeight + Const.GameBarHeight + Const.TitleBarHeight
  return { width, height }
}

/**
 *
 */
const defaultGameOnlySize = (): { width: number; height: number } => {
  const width = Const.GameWidth
  const height = Const.GameHeight + Const.GameBarHeight + Const.TitleBarHeight
  return { width, height }
}

/**
 * 
 */
const calcMainWindowMinSize = (): { minWidth: number; minHeight: number, frame_ratio: number } => {
  const defGameOnlySize = defaultGameOnlySize()
  const frame_ratio = AppStuff.calcFrameRatio(defGameOnlySize.width, defGameOnlySize.height)
  const minWidth = 600
  const minHeight = AppStuff.calcFrameHeight(frame_ratio, minWidth)
  gameSetting.zoom_factor = AppStuff.calcGameZoomFactor(defGameOnlySize.width)
  return { minWidth, minHeight, frame_ratio }
}


/**
 * 
 */
const isAssistRestricted = (): boolean => {
  //screen.getAllDisplays().forEach(el => console.log(el));
  // const pdisp = screen.getPrimaryDisplay()
  // const ok = [pdisp].some((el) => {
  //   return el.bounds.height >= Const.InGameAssistDisplayRequirementHeight && 
  //   el.bounds.width >= Const.InGameAssistDisplayRequirementWidth
  // })
  //debug('primary display:', pdisp, 'has required size:', ok)
  const ok = screen
    .getAllDisplays()
    .some((el) => {
      return el.bounds.height >= Const.InGameAssistDisplayRequirementHeight && 
      el.bounds.width >= Const.InGameAssistDisplayRequirementWidth}
    )
  return !ok;
}

/**
 * 
 */
const installVueDevtoolsIfDev = (): void => {
  if (Env.isDevelopment) {
    const path =
      process.env.LOCALAPPDATA +
      '/Google/Chrome/User Data/Default/Extensions/nhdogjmejiglipccpnnnanhbledajbpd/7.7.7_0'
    if (fs.existsSync(path)) {
      session.defaultSession.extensions
        .loadExtension(path, { allowFileAccess: true })
        .then(() => {
          debug('Vue Devtools loaded')
        })
        .catch((err) => {
          debug('Vue Devtools load failed:', err)
        })
    }
  }
}

/**
 *
 * @param win
 */
const openAppHtml = (win: BrowserWindow): void => {
  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  debug('open renderer url:', process.env['ELECTRON_RENDERER_URL'])
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(path.join(getMainDir(), '../renderer/index.html'))
  }
}

const openOptionHtml = (win: BrowserWindow): void => {
  debug('open option renderer url:', process.env['ELECTRON_RENDERER_URL'])
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/option.html`)
  } else {
    win.loadFile(path.join(getMainDir(), '../renderer/option.html'))
  }
}

let kcapp: KcApp
export const getKcApp = (): KcApp | undefined => {
  return kcapp
}

/**
 * 甲ブラウザアプリ
 */
export class KcApp {
  private main_window: BrowserWindow
  private assist_window: BrowserWindow | null = null
  private option_window: BrowserWindow | null = null
  private frame_ratio: number
  private kcrecord: KcRecord | null = null
  private cbBasicFirst: number = 0
  private nohandle_resize: boolean = false
  private wsRecording: fs.WriteStream | null = null
  private questUpdated_called: boolean = false
  private availableUpdateVersion: string | null = null
  private downloadedUpdateVersion: string | null = null
  private isStartupUpdateChecked: boolean = false
  private startupUpdateCheckResult: UpdateCheckResult | null = null
  private isSilentUpdate: boolean = true
  private globalSetting: GlobalSetting = defaultGlobalSetting()
  private updateState: UpdateStateSnapshot = {
    status: 'idle',
    availableVersion: '',
    errorMessage: '',
    downloadPercent: null,
  }
  private taihaSingekiBlockStates: TaihaSingekiBlockState[] = []
  private ctrl_key_state: boolean = false
  private readonly questSchemaUpdater = new QuestSchemaUpdater({
    fetch: () => fetchQuestSchemaFile(UrlStuff.questSchema, false),
    save: (json): void => fs.writeFileSync(PathStuff.questSchemaFilePath, json, 'utf8'),
    register: (quests): void => {
      for (const schema of quests) qs.questRegisterReplace(schema.no, schema.stuff)
    },
    didApply: (json): void => {
      this.kcrecord?.rebuildQuestUpdaters()
      this.postQuestSchema(null, json)
    },
    notify: (state): void => {
      streamManager.postToRenderers({ type: 'quest_schema_update', available: state.questSchemaPendingMeta !== null })
      const win = this.option_window
      if (win && !win.isDestroyed() && !win.webContents.isDestroyed()) {
        win.webContents.send(OptionChannel.questSchemaStateChanged, state)
      }
    }
  })

  private readonly questSchemaScheduler = new QuestSchemaScheduler(() => {
    void this.questSchemaUpdater.check(this.questSchemaCheckNotifyOnly).catch((err) => debug('periodic quest schema check failed', err))
  })
  private questSchemaCheckNotifyOnly = defaultOptionSetting().questSchemaCheckNotifyOnly
  private questSchemaIntervalConfigured = false

  public stopQuestSchemaScheduler(): void {
    this.questSchemaIntervalConfigured = true
    this.questSchemaScheduler.dispose()
  }

  public get mainWindow(): BrowserWindow {
    return this.main_window
  }

  public get assistWindow(): BrowserWindow | null {
    return this.assist_window
  }

  public saveAppState(): void {
    debug('saveAppState called isRestricted:', gameSetting.assistRestricted)

    // ディスプレイ要件を満たすディスプレイがない場合は
    // ・ミュート状態
    // ・topmost状態
    // のみ保存する
    if (gameSetting.assistRestricted) {
      appSetting.saveAppStateRestricted(this.mainWindow, gameSetting.topmost, gameState.muted)
    } else {
      appSetting.saveAppState(this.mainWindow, gameSetting.assistInGame, {
        width: appState.game_only_width,
        height: appState.game_only_height
      }, gameSetting.topmost, gameState.muted)
    }
  }

  constructor() { 
    // eslint警告対策thisを直に変数に入れない
    const setKcApp = (app: KcApp): void => {
      kcapp = app
    }
    setKcApp(this)

    const appLaunchId = crypto.randomUUID()

    debug('app dir(dirname):', __dirname)
    debug('app dir(user data):', app.getPath('userData'))
    debug('app launch id:', appLaunchId)

    // start worker driver
    WorkersStart(getMainDir());

    // load app setting
    appSetting.loadAppJsonSetting()

    // set useragent
    setUseragent()

    // install Vue.js devtools
    installVueDevtoolsIfDev()

    // イベントやIPCハンドラ設定
    this.setupHandlers()

    // reg quest schema
    const localSchemaResult = regQuestSchemaFromFile()
    if (localSchemaResult === 'error' && fs.existsSync(PathStuff.questSchemaFilePath)) {
      QuestSchemaHolder.setError('保存済みの任務データを読み込めませんでした。')
    }

    // fetch quest schema
    void this.fetchQuestSchema();
    // 読み込み中の設定変更・終了を、古い読み込み結果で上書きしない。
    void optionSettingStore.loadAsync(defaultOptionSetting()).catch(() => defaultOptionSetting()).then((setting) => {
      if (!this.questSchemaIntervalConfigured) {
        this.questSchemaCheckNotifyOnly = setting.questSchemaCheckNotifyOnly === true
        this.questSchemaIntervalConfigured = true
        this.questSchemaScheduler.configure(setting.questSchemaCheckIntervalHours)
      }
    })

    // detect restricted assist
    gameSetting.setAssistRestricted(isAssistRestricted())

    // calc main window min size
    const { minWidth, minHeight, frame_ratio } = calcMainWindowMinSize();
    this.frame_ratio = frame_ratio

    // メインウインドウにアシストを表示するか？
    // ディスプレイ要件を満たすディスプレイがない場合は、アシストをゲームと別ウインドウで表示する
    if (gameSetting.assistRestricted) {
      gameSetting.setAssistInGame(false)
    } else {
      const restoredAssistInGame = appSetting.restoreAssistInGame()
      if (restoredAssistInGame !== undefined) {
        gameSetting.setAssistInGame(restoredAssistInGame)
      }
    }

    const restoredTopmost = appSetting.restoreTopmost()
    if (restoredTopmost !== undefined) {
      gameSetting.topmost = restoredTopmost
    }
    const restoredMuted = appSetting.restoreMuted()
    if (restoredMuted !== undefined) {
      gameState.muted = restoredMuted
    }

    // Create the browser window.

    // 前回終了ウインドウ位置で現環境のdisplayに表示できる場合の座標取得
    // 取得できない場合、undef
    const restoredMainWindowBounds = appSetting.restoreMainWindowBounds(gameSetting.isAssistInGame)

    // メインウインドウ表示サイズ
    const mainWindowSize = ((): { width: number, height: number, resizable: boolean } => {

      // 推奨サイズの要件を満たすディスプレイがない場合はゲーム画面と別ウインドウアシストを表示する
      // プライマリディスプレイに表示する
      if (gameSetting.assistRestricted) {
        const primaryDisplay = screen.getPrimaryDisplay()
        const bounds = primaryDisplay.workArea
        const width = Math.max(bounds.width - Const.AssistWidth, minWidth)
        const height = AppStuff.calcFrameHeight(frame_ratio, width)
        return { width, height, resizable: true }
      }

      // 前回起動座標が無効
      if (! restoredMainWindowBounds) {
        // デフォルト初期サイズで表示
        return { ...calcMainWindowSize(gameSetting.isAssistInGame), resizable: !gameSetting.isAssistInGame }
      }

      // 前回起動座標が有効
      if (gameSetting.isAssistInGame) {
        // サイズは固定
        return { ...calcMainWindowSize(true), resizable: false }
      }

      // ゲームのみ表示、保存されているサイズを返却
      return { width: restoredMainWindowBounds.width, height: restoredMainWindowBounds.height, resizable: true }
    })()

    // メインウインドウ表示位置
    const mainWindowPos = ((): { x: number, y: number } | undefined => {

      // 推奨サイズの要件を満たすディスプレイがない場合
      if (gameSetting.assistRestricted) {
        // 表示位置保存が無い場合、プライマリディスプレイに表示する
        const primaryDisplay = screen.getPrimaryDisplay()
        const bounds = primaryDisplay.workArea
        return { x: bounds.x, y: bounds.y + (bounds.height - mainWindowSize.height)/2 }
      }

      // 前回起動座標が無効
      if (! restoredMainWindowBounds) {
        // 表示位置を指定しない
        return undefined
      }

      // 前回起動座標が有効
      return { x: restoredMainWindowBounds.x, y: restoredMainWindowBounds.y }
    })()

    // 表示座標を指定しない場合、中央表示
    const mainWindowPlacement = mainWindowPos ?? { center: true }

    // create main frame
    const additionalArguments: string[] = [];
    additionalArguments.push(`${Const.ArgAppLaunchId}=${appLaunchId}`);
    if (Env.isTestMode) {
      additionalArguments.push(Const.ArgIsTestMode);
    }
    if (gameState.muted) {
      additionalArguments.push(Const.ArgIsInitMuted);
    }
    additionalArguments.push(`${Const.ArgLanguage}=${gameSetting.language}`);

    const mainWindowOptions: BrowserWindowConstructorOptions = {
      useContentSize: true,
      width: mainWindowSize.width,
      height: mainWindowSize.height,
      ...mainWindowPlacement,
      minWidth: minWidth,
      minHeight: minHeight,
      fullscreenable: false,
      maximizable: false,
      titleBarStyle: 'hidden',
      frame: false,
      resizable: !gameSetting.isAssistInGame,
      backgroundColor: '#000',
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: false,
        nodeIntegrationInSubFrames: true,
        webviewTag: true,
        spellcheck: false,
        preload: path.join(__dirname, '../preload/index.js'),
        additionalArguments,
        sandbox: false
        //sandbox: true
      }
    }
    this.main_window = new BrowserWindow(mainWindowOptions)

    // ゲームのみ表示で保存されていたサイズを復元
    const restoredGameOnlySize = appSetting.restoreGameOnlySize()
    if (restoredGameOnlySize) {
      appState.game_only_width = restoredGameOnlySize.width
      appState.game_only_height = restoredGameOnlySize.height
    }

    // ゲームページの場合にプリロード指定
    this.main_window.webContents.on('will-attach-webview', (_event, webPreferences, params) => {
      debug('will-attach-webview:', params, webPreferences)
      if (params.src === Const.GamePageUrl) {
        webPreferences.preload = path.join(getMainDir(), '../preload/xhr-hook.js')
      }
    })

    // 轟沈防止でCTRLキー押下状態を検知するため、webviewのbefore-input-eventを監視する(game webview側)
    this.main_window.webContents.on('did-attach-webview', (_event, webContents: WebContents) => {
      debug('did-attach-webview')
      webContents.on('before-input-event', (_event, input) => this.onBeforeInputEvent(input))
      webContents.on('before-mouse-event', (_event, mouse) => this.onBeforeMouseEvent(_event, mouse))
    })


    // 轟沈防止でCTRLキー押下状態を検知するため、webviewのbefore-input-eventを監視する(main webcontents側)
    // フォーカスロストはmain webcontents側でのみ検知できる
    this.main_window.webContents.on('before-input-event', (_event, input) => this.onBeforeInputEvent(input))
    this.main_window.webContents.on('blur', () => this.onMainWindowBlur())

    if (Env.isDevelopment) {
      this.main_window.webContents.openDevTools()
    }

    appState.media_source_id = this.main_window.getMediaSourceId()
    debug({
      'assistRestricted': gameSetting.assistRestricted,
      main_window_id: this.main_window.id,
      media_source_id: appState.media_source_id,
      mainWindowSize: mainWindowSize,
      mainWindowPos: mainWindowPos,
      frame_ratio: this.frame_ratio,
      minWidth,
      minHeight,
      'calcFrameRatio:': AppStuff.calcFrameRatio(minWidth, minHeight)
    })

    debug(
      'mainWindow pos info', {
        'getPosition': this.main_window.getPosition(),
        'getBounds': this.main_window.getBounds(),
        'getContentBounds': this.main_window.getContentBounds(),
        'getSize': this.main_window.getSize()
      }
    )

    gameSettingProxy.webContents = this.main_window.webContents
    if (!gameSetting.isAssistInGame) {
      this.updateGameOnlyZoomFactor()
    }
    this.main_window.setAlwaysOnTop(gameSetting.topmost)

    // open app html
    openAppHtml(this.mainWindow)

    // アシストウインドウを別画面で表示する場合
    // display要件を満たすディスプレイがない場合はアシストウインドウを別画面で表示する
    const restoredAssistWindowState = appSetting.restoreAssistWindowState(true)
    if (restoredAssistWindowState || gameSetting.assistRestricted) {
      const state = gameSetting.assistRestricted ? undefined : restoredAssistWindowState
      this.openAssistWindow(state?.position ? { ...state.position, display: state.display } : undefined)
    }

    // Persist window state before any child windows are closed by the main window shutdown path.
    this.mainWindow.on('close', () => {
      this.closeRelatedWindows()
      this.saveAppState()
    })

    this.mainWindow.on('closed', () => this.onClosed())
    this.mainWindow.on('resize', () => this.onResize())
    this.mainWindow.on('will-resize', (event, newBounds, _details) =>
      this.onWillResize(event, newBounds)
    )

    // set intake schedule
    Intaker.setIntakeSchedule();
  }

  /**
   *
   */
  private openAssistWindow(position?: { x: number; y: number, display: Display }): void {
    if (this.assist_window) {
      // noop
      return
    }

    // 表示位置計算
    const assistWindowPosition = ((): { x: number; y: number, display: Display } => {

      // 位置情報が有効
      if (position) {
        return position
      }

      // 推奨サイズの要件を満たすディスプレイがない場合
      if (gameSetting.assistRestricted) {
        // 表示位置保存が無い場合、プライマリディスプレイに表示する
        // ウインドウはcontentsizeでの作成で実際はフレームサイズ分補正が必要
        // 補正はウインドウ非表示で作成後に行う
        const primaryDisplay = screen.getPrimaryDisplay()
        const bounds = primaryDisplay.workArea
        const y = Math.max(bounds.y, bounds.y + (bounds.height-Const.InGameAssistDisplayRequirementHeight)/2)
        // debug('assist window position for restricted:', 
        //   { x: bounds.x + bounds.width - Const.AssistWidth, y, display: primaryDisplay,
        //     assistWindowWidth: Const.AssistWidth,
        //     bounds: bounds
        //   })
        return { 
          x: bounds.x + bounds.width - Const.AssistWidth, 
          y, 
          display: primaryDisplay }
      }

      // 位置情報が無効、メインウインドウの表示位置から空いている領域に表示
      const mainRect = this.main_window.getNormalBounds();
      const display = screen.getDisplayMatching(this.main_window.getBounds());
      const bounds = display.workArea
      const y = Math.max(bounds.y, bounds.y + (bounds.height-Const.InGameAssistDisplayRequirementHeight)/2)

      // 空き領域判定
      const intersectRect = RectUtil.intersect(mainRect, bounds)
      if (! intersectRect) {
        return { x: mainRect.x + mainRect.width - 100, y, display }
      }

      const leftSpace = intersectRect.x - bounds.x
      const rightSpace = bounds.x + bounds.width - (intersectRect.x + intersectRect.width)
      if (rightSpace >= leftSpace) {
        return { x: intersectRect.x + intersectRect.width, y, display }
      } else {
        return { x: intersectRect.x - Const.AssistWidth, y, display }
      }
    })()

    // 表示サイズ計算
    const assistWindowSize = ((): { width: number; height: number } => {
      return {
        width: Const.AssistWidth, 
        height: Math.min(
          Const.InGameAssistDisplayRequirementHeight - Const.TitleBarHeight, 
          assistWindowPosition.display.workArea.height)
      }
    })()

    const additionalArguments: string[] = [Const.ArgIsAssist];
    if (Env.isTestMode) {
      additionalArguments.push(Const.ArgIsTestMode);
    }
    additionalArguments.push(`${Const.ArgLanguage}=${gameSetting.language}`);

    debug('assist window info', {
      assistRestricted: gameSetting.assistRestricted,
      assistWindowPosition,
      assistWindowSize,
      display: assistWindowPosition.display,
    })

    const iconPath = app.isPackaged 
      ? path.join(process.resourcesPath, 'resources/app.ico') : path.join(__dirname, '../../resources/app.ico')
    this.assist_window = new BrowserWindow({
      title: translate(gameSetting.language, 'kcBrowser.title'),
      icon: iconPath,
      parent: this.main_window,
      useContentSize: true,
      width: assistWindowSize.width,
      height: assistWindowSize.height,
      x: assistWindowPosition.x,
      y: assistWindowPosition.y,
      show: false,
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: false,
        nodeIntegrationInSubFrames: true,
        spellcheck: false,
        preload: path.join(getMainDir(), '../preload/index.js'),
        additionalArguments,
        sandbox: false
        //sandbox: true
      }
    })
    this.assist_window.setMenu(null)

    // ウインドウ位置とサイズをフレームサイズで補正
    if (gameSetting.assistRestricted) {

      // 位置補正
      const contentBounds = this.assist_window.getContentBounds()
      const windowBounds = this.assist_window.getBounds()
      const fixX = windowBounds.width - contentBounds.width
      const fixX2 = Math.trunc(fixX/assistWindowPosition.display.scaleFactor)
      this.assist_window.setPosition(
        assistWindowPosition.x - fixX2,
        assistWindowPosition.y);

      // サイズ補正
      const workArea = assistWindowPosition.display.workArea
      if (workArea.height < windowBounds.height) {
        this.assist_window.setSize(
          windowBounds.width,
          workArea.height+Math.max(0, fixX2-2),
          false
        )
      }
    }

    // 補正後に表示
    this.assist_window.show()

    this.assist_window.addListener('close', () => {
      if (! gameSetting.assistRestricted) {
        // 閉じた位置を保存
        if (this.assist_window) {
          appSetting.updateAssistWindowState(this.assist_window, true)
        }
      }
    })
    this.assist_window.addListener('closed', () => {
      this.assist_window = null
    })

    // open app html
    openAppHtml(this.assist_window)

    if (Env.isDevelopment) {
      this.assist_window.webContents.openDevTools()
    }
  }

  /**
   *
   */
  private openOptionWindow(): void {
    if (this.option_window) {
      this.option_window.show()
      this.option_window.focus()
      return
    }

    const mainBounds = this.main_window.getBounds()
    const targetDisplay = screen.getDisplayMatching(mainBounds)
    const area = targetDisplay.workArea
    const width = Math.min(960, area.width)
    const height = Math.min(680, area.height)
    const x = area.x + Math.floor((area.width - width) / 2)
    const y = area.y + Math.floor((area.height - height) / 2)
    const iconPath = app.isPackaged
      ? path.join(process.resourcesPath, 'resources/app.ico')
      : path.join(__dirname, '../../resources/app.ico')

    const additionalArguments: string[] = [];
    if (Env.isTestMode) {
      additionalArguments.push(Const.ArgIsTestMode);
    }
    additionalArguments.push(`${Const.ArgLanguage}=${gameSetting.language}`);

    // 非表示で作成
    // 現オプション設定内容を取得後に表示
    this.option_window = new BrowserWindow({
      title: translate(gameSetting.language, 'kcBrowser.settingsTitle'),
      show: false,
      icon: iconPath,
      frame: false,
      useContentSize: true,
      width,
      height,
      x,
      y,
      minWidth: 720,
      minHeight: 480,
      backgroundColor: '#111318',
      webPreferences: {
        additionalArguments,
        nodeIntegration: false,
        contextIsolation: true,
        spellcheck: false,
        preload: path.join(getMainDir(), '../preload/option-api.js'),
        // preload指定ではsandboxを無効にする必要がある
        sandbox: false
      }
    })
    this.option_window.setMenu(null)
    this.option_window.addListener('closed', () => {
      this.option_window = null
    })

    openOptionHtml(this.option_window)

    if (Env.isDevelopment) {
      this.option_window.webContents.openDevTools()
    }
  }

  /**
   *
   */
  private closeRelatedWindows(): void {
    if (this.option_window && !this.option_window.isDestroyed()) {
      this.option_window.close()
    }

    if (this.assist_window && !this.assist_window.isDestroyed()) {
      if (! gameSetting.assistRestricted) {
        appSetting.updateAssistWindowState(this.assist_window, false)
      }
    }
  }

  /**
   * 
   */
  private setupHandlers(): void {
    app.on('web-contents-created', (event, webContents) =>
      this.onWebContentsCreated(event, webContents)
    )

    ipcMain.handle(MainChannel.renderer_ready, async (event) => this.onChannelRendererReady(event))
    ipcMain.handle(MainChannel.show_assist, () => this.onChannelShowAssist(true))
    ipcMain.handle(MainChannel.hide_assist, () => this.onChannelShowAssist(false))
    ipcMain.handle(MainChannel.minimize, async () => this.onChannelMinimize())
    ipcMain.handle(MainChannel.close, async () => this.onChannelClose())
    ipcMain.handle(MainChannel.devtool, async () => this.onChannelDevTool())
    ipcMain.handle(MainChannel.reload, async (_event, arg) => this.onChannelReload(arg))
    ipcMain.handle(MainChannel.openAssist, async () => this.onChannelOpenAssist())
    ipcMain.handle(MainChannel.topmost, async () => this.onChannelTopmost())
    ipcMain.handle(MainChannel.notify_mute_state, async (_event, arg) => this.onChannelNotifyMuteState(arg))
    ipcMain.handle(MainChannel.open_capture_folder, async () => this.onChannelOpenCaptureFolder())
    ipcMain.handle(MainChannel.save_capture, async (_event, date, buffer) =>
      this.onChannelSaveCapture(date, buffer)
    )
    ipcMain.handle(MainChannel.openOption, async () => this.onChannelOpenOption())
    ipcMain.handle(MainChannel.applyQuestSchema, (event) => {
      const trusted = event.sender === this.main_window?.webContents || event.sender === this.assist_window?.webContents
      if (!trusted || event.senderFrame !== event.sender.mainFrame) throw new Error('Invalid app window')
      return this.questSchemaUpdater.applyPending()
    })
    ipcMain.handle(MainChannel.refresh_assist, async () => this.onChannelRefreshAssist())
    ipcMain.handle(MainChannel.store_rec, async (_event, buffer, isEnd) =>
      this.onChannelStoreRec(buffer, isEnd)
    )
    ipcMain.handle(MainChannel.timeline, async () => this.onChannelTimeline())
    ipcMain.handle(MainChannel.request_required_data, (event) => this.onChannelRequestRequiredData(event))
    ipcMain.handle(MainChannel.ship_csv, async (_event, csv) => this.onChannelShipCsv(csv))
    ipcMain.handle(MainChannel.get_airbase_spots, async (_event, area_id, area_no) =>
      this.onChannelGetAirbaseSpots(area_id, area_no)
    )
    ipcMain.handle(MainChannel.set_airbase_spots, async (_event, arg) =>
      this.onChannelSetAirbaseSpots(arg)
    )
    ipcMain.handle(MainChannel.open_external_url, async (_event, url) =>
      this.onChannelOpenExternalUrl(url)
    )
    ipcMain.handle(MainChannel.get_version, () => this.onChannelGetVersion())
    ipcMain.handle(MainChannel.query_db, async (_event, query) => this.onChannelQueryDb(query))
    ipcMain.handle(MainChannel.clear_session_cache, async () => this.onChannelClearSessionCache())
    ipcMain.handle(MainChannel.find_spot_for_label, async (_event, mapnifo, map) =>
      this.onChannelFindSpotForLabel(mapnifo, map)
    )
    ipcMain.handle(MainChannel.cell_info_async, async (_event, area_id, area_no) =>
      this.onChannelCellInfoAsync(area_id, area_no)
    )
    ipcMain.handle(MainChannel.calc_port_chart_data, async (_event) =>
      this.onChannelCalcPortChartData()
    )
    ipcMain.handle(MainChannel.save_app_setting, (event, store) =>
      this.onChannelSaveAppSetting(event, store)
    )
    ipcMain.handle(MainChannel.save_global_setting, (event, setting) =>
      this.onChannelSaveGlobalSetting(event, setting)
    )
    ipcMain.handle(MainChannel.aggregate_cell_rank, (_event, area_id, area_no) =>
      this.onChannelAggregateRankByArea(area_id, area_no)
    )
    ipcMain.handle(MainChannel.aggregate_ship_drop, (_event, ship_id) =>
      this.onChannelAggregateShipDrop(ship_id)
    )
    ipcMain.handle(MainChannel.get_inherit_score_list, async () => 
      this.onChannelGetInheritScoreList()
    )
    ipcMain.handle(MainChannel.save_inherit_score_list, (_event, list) => 
      this.onChannelSaveInheritScoreList(list)
    )
    ipcMain.handle(MainChannel.get_update_state, async () =>
      this.onChannelGetUpdateState()
    )
    ipcMain.handle(MainChannel.check_for_updates, async (_event, setting?: GlobalSetting) =>
      this.onChannelCheckForUpdates(setting)
    )
    ipcMain.handle(MainChannel.download_update, async () =>
      this.onChannelDownloadUpdate()
    )
    ipcMain.handle(MainChannel.restart_and_install_update, async () =>
      this.onChannelRestartAndInstallUpdate()
    )
    ipcMain.handle(MainChannel.set_taiha_singeki_block_state, (_event, states) =>
      this.onChannelSetTaihaSingekiBlockState(states)
    )
    autoUpdater.on('download-progress', (progress) =>
      this.notifyUpdateDownloadProgress(progress.percent)
    )

    powerMonitor.on('resume', () => this.onPowerResume())
    this.cbBasicFirst = ApiCallback.set([kcsapi.Api.GET_MEMBER_REQUIRE_INFO, () => this.onRequireInfo()])
    ApiCallback.set([kcsapi.Api.GET_MEMBER_MAPINFO, (args) => this.onMapInfo(args)])
    ApiCallback.set([kcsapi.Api.GET_MEMBER_MISSION, (args) => this.onMissionList(args)])
    ApiCallback.set([kcsapi.Api.GET_MEMBER_QUESTLIST, (args) => this.onQuestList(args)])

    // api request/response hook event
    ipcMain.on(kcsapi_hook.HookedType.serverid, (_event, data) => this.onApiHookServerId(data));
    ipcMain.on(kcsapi_hook.HookedType.loadstart, (_event, data) => this.onApiHookLoadStart(data, true));
    ipcMain.on(kcsapi_hook.HookedType.loadend, (_event, data) => this.onApiHookLoadEnd(data, true));
    if (Env.isDevelopment) { 
      ipcMain.on(kcsapi_hook.HookedType.unk_loadstart, (_event, data) => this.onApiHookUnknownLoadStart(data));
      ipcMain.on(kcsapi_hook.HookedType.unk_loadend, (_event, data) => this.onApiHookUnknownLoadEnd(data));
    }

    // option
    ipcMain.handle(OptionChannel.checkQuestSchema, (event) => {
      if (event.sender !== this.option_window?.webContents) throw new Error('Invalid option window')
      return this.fetchQuestSchema()
    })
    ipcMain.handle(OptionChannel.applyQuestSchema, (event) => {
      if (event.sender !== this.option_window?.webContents) throw new Error('Invalid option window')
      return this.questSchemaUpdater.applyPending()
    })
    ipcMain.handle(OptionChannel.getQuestSchemaState, (event) => {
      if (event.sender !== this.option_window?.webContents) throw new Error('Invalid option window')
      return this.questSchemaUpdater.getState()
    })
    ipcMain.handle(OptionChannel.getCurrentSetting, async () => this.onChannelOptionGetCurrentSetting())
    ipcMain.handle(OptionChannel.readyToShow, () => this.onChannelOptionReadyToShow())
    ipcMain.handle(OptionChannel.selectCaptureSavePath, () => this.onChannelOptionSelectCaptureSavePath())
    ipcMain.handle(OptionChannel.selectExtensionPath, () => this.onChannelOptionSelectExtensionPath())
    ipcMain.handle(OptionChannel.minimize, () => this.onChannelOptionMinimize())
    ipcMain.handle(OptionChannel.close, () => this.onChannelOptionClose())
    ipcMain.handle(OptionChannel.saveSetting, (_event, data) => this.onChannelOptionSaveSetting(data))
  }

  /**
   * カスタムメニュー設定
   */
  private static buildCustomMenu(): Menu {
    const goBackFoward = (id: number, isBack: boolean): void => {
      const w = BrowserWindow.fromId(id)
      if (w) {
        const wc = w.webContents
        if (isBack) {
          if (wc.navigationHistory.canGoBack()) {
            wc.navigationHistory.goBack()
          }
        } else {
          if (wc.navigationHistory.canGoForward()) {
            wc.navigationHistory.goForward()
          }
        }
      }
    };

    const template: (MenuItem | Electron.MenuItemConstructorOptions)[] = [
      {
        label: translate(gameSetting.language, 'kcBrowser.file'),
        submenu: [
          {
            label: translate(gameSetting.language, 'kcBrowser.close'),
            accelerator: 'Ctrl+W',
            role: 'close',
          }
        ]
      },
      {
        label: translate(gameSetting.language, 'kcBrowser.view'),
        submenu: [
          {
            label: translate(gameSetting.language, 'kcBrowser.reload'),
            accelerator: 'Ctrl+R',
            role: 'reload',
          },
          {
            label: translate(gameSetting.language, 'kcBrowser.reload'),
            accelerator: 'F5',
            role: 'reload',
            visible: false
          },
          {
            label: translate(gameSetting.language, 'kcBrowser.reloadIgnoringCache'),
            accelerator: 'Ctrl+Shift+R',
            role: 'forceReload',
          },
          {
            label: translate(gameSetting.language, 'kcBrowser.reloadIgnoringCache'),
            accelerator: 'Ctrl+F5',
            role: 'forceReload',
            visible: false
          },
          { type: 'separator' },
          {
            label: translate(gameSetting.language, 'kcBrowser.back'),
            accelerator: 'Alt+Left',
            click: (_menuItem, window) => goBackFoward(window?.id ?? -1, true)
          },
          {
            label: translate(gameSetting.language, 'kcBrowser.forward'),
            accelerator: 'Alt+Right',
            click: (_menuItem, window) => goBackFoward(window?.id ?? -1, false)
          },
          { type: 'separator' },
          {
            label: translate(gameSetting.language, 'kcBrowser.developerTools'),
            accelerator: 'F12',
            role: 'toggleDevTools',
          }
        ]
      },
    ]

    return Menu.buildFromTemplate(template)
  }

  /**
   * 
   * @param window 
   */
  private static setCustomMenu(window: BrowserWindow): void {
    window.setMenu(KcApp.buildCustomMenu())
  }

  // private closeAssistWindow(): void {
  //   if (this.assist_window) {
  //     this.assist_window.close()
  //   }
  // }

  /**
   *
   */
  private postReqToRenderer(api: kcsapi.Api, data: string): void {
    const msg: ApiReqMessage = { type: 'api_req', api, data }
    streamManager.postToRenderers(msg);
  }

  /**
   *
   */
  private postResToRenderer(api: kcsapi.Api, data: string, additional? : ApiResMessageAdditional): void {
    const msg: ApiResMessage = { type: 'api_res', api, data, additional }
    streamManager.postToRenderers(msg);
  }

  /**
   *
   * @param event
   * @param webContents
   */
  private onWebContentsCreated(_event: Event, webContents: WebContents): void {
    debug('onWebContentsCreated', _event, 'url:', webContents.getURL());

    const didCreateWindowHandler = (window: BrowserWindow, detail: DidCreateWindowDetails): void => 
      this.onDidCreateWindow(window, detail, webContents)

    webContents.addListener('did-create-window', (window, detail) => didCreateWindowHandler(window, detail))
    webContents.setWindowOpenHandler((details) => this.windowOpenHandler(details))

    // destroyed イベントでリスナー削除
    webContents.once('destroyed', () => {
      webContents.removeListener('did-create-window', didCreateWindowHandler)
    })
  }

  /**
   * 
   */
  private get isMainWindowDestroyed(): boolean {
    const mainWindow = this.main_window
    if (!mainWindow || mainWindow.isDestroyed()) {
      return true
    }

    const webContents = mainWindow.webContents
    if (!webContents || webContents.isDestroyed()) {
      return true
    }

    return false
  }

  /**
   * 
   * @param state 
   */
  private setCtrlKeyState(state: boolean): void {
    debug('setCtrlKeyState', state)
    this.ctrl_key_state = state
    this.main_window.webContents.send(GameChannel.set_ctrl_state, state)
  }

  /**
   * キー入力イベント処理
   * CTRLキー押下で轟沈防止画面クリックを可とするためにgame側レンダラに通知する
   * 
   * @param input 
   */
  private onBeforeInputEvent(input: Input): void {
    if (input.key === 'Control') {

      if (this.isMainWindowDestroyed) {
        debug('main window destroyed, ignore ctrl key event')
        return
      }

      if (input.type === 'keyDown') {
        this.setCtrlKeyState(true)
      }
      
      if (input.type === 'keyUp') {
        this.setCtrlKeyState(false)
      }
    }
  }

  /**
   * 大破進撃ブロック状態をmainプロセスに設定
   * 
   * ブロック状態をmainプロセスで持つ理由は以下の通り
   *   以下の操作をブロックするため
   *   1) 右クリック押しっぱなしのまま進撃ボタンへマウス移動
   *   2) 進撃ボタンで右クリックを離す
   *   3) ブロック要素がボタン上に存在しても進撃ボタンが押下されてしまう
   *   本操作ブロックのため、mainプロセスで右クリックが離された場所がBlock UI上の場合イベントをpreventする
   * 
   * @param state 
   */
  private onChannelSetTaihaSingekiBlockState(states: TaihaSingekiBlockState[]): void {
    debug('onChannelSetTaihaSingekiBlockState', states)
    this.taihaSingekiBlockStates = [...states]
  }

  /**
   * 
   */
  private onBeforeMouseEvent(event: Event, mouse: MouseInputEvent): void {
    if (! this.taihaSingekiBlockStates.length) {
      return
    }
    if (this.ctrl_key_state) {
      debug('onBeforeMouseEvent mouseUp ctrl key pressed, ignore block')
      return
    }
    if (mouse.type !== 'mouseUp') {
      return
    }

    const hittest = (state: TaihaSingekiBlockState): boolean => {

      let rectRate: RectRate | undefined
      if (state === TaihaSingekiBlockState.normalBlock) {
        rectRate = Const.TaihaSingeki.normalBlockRect
      }
      if (state === TaihaSingekiBlockState.repairBlock) {
        rectRate = Const.TaihaSingeki.repairBlockRect
      }
      if (state === TaihaSingekiBlockState.megamiBlock) {
        rectRate = Const.TaihaSingeki.megamiBlockRect
      }
      if (!rectRate) {
        return false
      }

      const blockUIRect: Rectangle = {
        x: Math.floor(Const.GameWidth * rectRate.left),
        // マウスイベントでのyはゲーム内window座標によりゲーム外上部バナー分を補正する
        y: Math.floor((Const.GameHeight + Const.GameBarHeight) * rectRate.top) - Const.GameBarHeight, 
        width: Math.round(Const.GameWidth * rectRate.width),
        height: Math.round((Const.GameHeight + Const.GameBarHeight) * rectRate.height)
      }

      // ゲームのみ表示の場合、表示倍率で補正
      if (!gameSetting.isAssistInGame) {
        const zoomFactor = gameSetting.zoom_factor
        blockUIRect.x = Math.floor(blockUIRect.x * zoomFactor)
        blockUIRect.y = Math.floor(blockUIRect.y * zoomFactor)
        blockUIRect.width = Math.round(blockUIRect.width * zoomFactor)
        blockUIRect.height = Math.round(blockUIRect.height * zoomFactor)
      }

      let ret = false
      if ((blockUIRect.x <= mouse.x) && (mouse.x <= (blockUIRect.x + blockUIRect.width)) && 
          (blockUIRect.y <= mouse.y) && (mouse.y <= (blockUIRect.y + blockUIRect.height))) {
        ret = true
      }

      debug('taihaSingekiBlockUI mouseUp ishit:', ret, 
        'state:', state, 'blockUIRect:', blockUIRect,
        'mouseX:', mouse.x, 'mouseY:', mouse.y, 'zoomFactor:', gameSetting.zoom_factor)

      return ret
    }

    const states = this.taihaSingekiBlockStates
    const hitted = states.find((state) => hittest(state))
    if (hitted) {
      debug('onBeforeMouseEvent mouseUp in block area, prevent default')
      event.preventDefault()
      this.main_window.webContents.send(GameChannel.guard_hit_effect, hitted)
    }
  }

  /**
   * フォーカスロストイベント処理
   * CTRLキー状態をgame側レンダラに通知する
   */
  private onMainWindowBlur(): void {
    const isDestroyed = this.isMainWindowDestroyed
    debug('main window blur. isDestroyed:', isDestroyed)
    if (isDestroyed) {
      return
    }
    this.setCtrlKeyState(false)
  }

  /**
   *
   */
  private onChannelRendererReady(event: IpcMainInvokeEvent): void {

    // set test data
    if (Env.isTestMode) {
      setTestData(this)
    }

    const webContents = event.sender
    const isMainContents = webContents === this.main_window.webContents
    debug(MainChannel.renderer_ready, 
      'srcid:', appState.media_source_id, 'isMainContents:', isMainContents)

    // send game state
    if(isMainContents) {
      webContents.send(GameChannel.set_app_state, appState)
      webContents.send(GameChannel.set_game_setting, gameSettingProxy.value)
    }

    // notify start up check result if already checked
    if (this.startupUpdateCheckResult) {
      webContents.send(MainMessage.startup_update_checked, this.startupUpdateCheckResult)
    }
    webContents.send(MainMessage.update_state_changed, this.updateState)

    // connect stream port
    streamManager.connect(webContents);

    // send quest schema json to renderer
    this.postQuestSchema(webContents, null);
    streamManager.postToRendererA(webContents, {
      type: 'quest_schema_update', available: this.questSchemaUpdater.getState().questSchemaPendingMeta !== null
    })
  }

  /**
   *
   */
  private onChannelShowAssist(show: boolean): void {
    debug('show assist show:', show)

    if (gameSetting.isAssistInGame === show) {
      return
    }

    if (!gameSetting.assistInGame) {
      const size = this.mainWindow.getContentSize()
      appState.game_only_width = size[0]
      appState.game_only_height = size[1]
      gameSetting.zoom_factor = 1
    }

    gameSetting.setAssistInGame(show)
    this.mainWindow.setResizable(!gameSetting.isAssistInGame)

    const size = calcMainWindowSize(gameSetting.isAssistInGame)
    debug('resize main window for assist show change', size)
    this.nohandle_resize = true
    this.mainWindow.setContentSize(size.width, size.height, false)
    if (!gameSetting.isAssistInGame) {
      const { minWidth, minHeight } = calcMainWindowMinSize();
      this.mainWindow.setMinimumSize(minWidth, minHeight)
    }
    debug('resize main window contents size', this.mainWindow.getContentSize())
    if (!gameSetting.isAssistInGame) {
      gameSetting.zoom_factor = AppStuff.calcGameZoomFactor(size.width)
    }
    this.nohandle_resize = false
  }

  /**
   *
   */
  private updateGameOnlyZoomFactor(): void {
    if (gameSetting.isAssistInGame) {
      return
    }

    const size = this.mainWindow.getContentSize()
    appState.game_only_width = size[0]
    appState.game_only_height = size[1]
    const calcSize = calcMainWindowSize(gameSetting.isAssistInGame)
    gameSetting.zoom_factor = AppStuff.calcGameZoomFactor(calcSize.width)
  }

  /**
   *
   * @param details
   * @returns
   */
  private windowOpenHandler(details: HandlerDetails):
    | { action: 'deny' }
    | {
        action: 'allow'
        outlivesOpener?: boolean
        overrideBrowserWindowOptions?: BrowserWindowConstructorOptions
      } {
    debug('windowOpenHandler', details)
    //return { action: 'deny' };
    return { action: 'allow' }
  }

  /**
   *
   * @param window
   * @param detail
   */
  private onDidCreateWindow(window: BrowserWindow, detail: DidCreateWindowDetails, parentWebContents: WebContents): void {
    debug('onDidCreateWindow detail:', detail)

    // set custom menu
    KcApp.setCustomMenu(window)

    const parentWindow = BrowserWindow.fromWebContents(parentWebContents) ?? this.mainWindow
    const targetDisplay = parentWindow
      ? screen.getDisplayMatching(parentWindow.getBounds())
      : screen.getDisplayMatching(window.getBounds())
    const area = targetDisplay.workArea
    const width = Math.floor(area.width * 3 / 5)
    const height = Math.floor(area.height * 4 / 5)
    const x = area.x + Math.floor((area.width - width) / 2)
    const y = area.y + Math.floor((area.height - height) / 2)
    window.setBounds({ x, y, width, height }, false)
  }

  /**
   *
   */
  private onChannelMinimize(): void {
    debug(MainChannel.minimize)
    this.mainWindow.minimize()
  }

  /**
   *
   */
  private async onChannelClose(): Promise<void> {
    debug('on channel msg', MainChannel.close)

    this.closeRelatedWindows()
    this.saveAppState()
    // no effect
    //mainWindow.close();
    this.mainWindow.destroy()
  }

  /**
   *
   */
  private onChannelDevTool(): void {
    debug(MainChannel.devtool)
    const webContents = this.mainWindow.webContents
    if (webContents) {
      if (webContents.isDevToolsOpened()) {
        webContents.closeDevTools()
      } else {
        webContents.openDevTools()
      }
    }
  }

  /**
   *
   */
  private onChannelReload(ignoreCache: boolean): void {
    debug(MainChannel.reload, 'ignoreCache:', ignoreCache)
    const webContents = this.mainWindow.webContents
    if (webContents) {
      if (ignoreCache) {
        webContents.reloadIgnoringCache()
      } else {
        webContents.reload()
      }
    }
  }

  /**
   *
   */
  private onChannelTopmost(): void {
    debug(MainChannel.topmost)
    this.main_window.setAlwaysOnTop(!gameSetting.topmost)
    gameSetting.topmost = !gameSetting.topmost
  }

  /**
   * Keep the main-process mute state in sync with the renderer.
   */
  private onChannelNotifyMuteState(muted: boolean): void {
    debug(MainChannel.notify_mute_state, 'muted:', muted)
    gameState.muted = muted
  }

  /**
   *
   */
  private onChannelOpenAssist(): void {
    debug(MainChannel.openAssist, 'assist_window:', this.assist_window !== null)
    if (this.assist_window) {
      this.assist_window.show()
      this.assist_window.focus()
    } else {
      const state = appSetting.restoreAssistWindowState(false)
      this.openAssistWindow(state?.position ? { ...state.position, display: state.display } : undefined)
    }
  }

  /**
   *
   */
  private onChannelOpenOption(): void {
    debug(MainChannel.openOption, 'option_window:', this.option_window !== null)
    this.openOptionWindow()
  }

  /**
   * 
   */
  private onChannelOptionGetCurrentSetting(): Promise<OptionData> {
    debug(OptionChannel.getCurrentSetting)
    return new Promise<OptionData>((resolve, reject) => {
      optionSettingStore.load(defaultOptionSetting(), (data) => {
        resolve({
          setting: data,
          viewInfo: {
            defaultCaptureSavePath: PathStuff.defaultCapturePath,
            ...this.questSchemaUpdater.getState()
          }
        })
      }, (err) => reject(err))
    });
  }

  /**
   * 
   */
  private onChannelOptionReadyToShow(): void {
    debug(OptionChannel.readyToShow)
    if (!this.option_window || this.option_window.isDestroyed()) {
      // noop
      return
    }
    this.option_window.show()
    this.option_window.focus()
  }

  /**
   * 
   */
  private onChannelOptionSelectCaptureSavePath(): string | null {
    debug(OptionChannel.selectCaptureSavePath)
    if (!this.option_window || this.option_window.isDestroyed()) {
      // noop
      return null
    }

    const result = dialog.showOpenDialogSync(
      this.option_window, {
      title: translate(gameSetting.language, 'kcBrowser.selectCaptureFolder'),
      properties: ['openDirectory', 'createDirectory']
    })
    if (result && result.length > 0) {
      return result[0]
    }
    return null
  }

  /**
   *
   */
  private onChannelOptionSelectExtensionPath(): string | null {
    debug(OptionChannel.selectExtensionPath)
    if (!this.option_window || this.option_window.isDestroyed()) {
      // noop
      return null
    }

    const result = dialog.showOpenDialogSync(
      this.option_window, {
      title: translate(gameSetting.language, 'kcBrowser.selectExtensionFolder'),
      properties: ['openDirectory']
    })
    if (result && result.length > 0) {
      return result[0]
    }
    return null
  }

  /**
   *
   */
  private onChannelOptionMinimize(): void {
    debug(OptionChannel.minimize)
    if (this.option_window && !this.option_window.isDestroyed()) {
      this.option_window.minimize()
    }
  }

  /**
   *
   */
  private onChannelOptionClose(): void {
    debug(OptionChannel.close)
    if (this.option_window && !this.option_window.isDestroyed()) {
      this.option_window.close()
    }
  }

  /**
   * 
   */
  private onChannelOptionSaveSetting(setting: OptionSetting): void {
    debug(OptionChannel.saveSetting, setting)
    setting = { ...setting, language: normalizeLanguage(setting.language) }
    optionSettingStore.save(setting)
    this.questSchemaCheckNotifyOnly = setting.questSchemaCheckNotifyOnly === true
    this.questSchemaIntervalConfigured = true
    this.questSchemaScheduler.configure(setting.questSchemaCheckIntervalHours)

    // キャプチャ保存先更新する
    PathStuff.setCapturePath(setting.captureSavePath)

    // オプション設定をゲーム設定に反映する
    gameSetting.applyOptionSetting(setting)
    if (gameSetting.language !== setting.language) {
      gameSetting.language = setting.language
      for (const win of [this.main_window, this.assist_window, this.option_window]) {
        if (win && !win.isDestroyed() && !win.webContents.isDestroyed()) {
          win.webContents.send(MainMessage.language_changed, setting.language)
        }
      }
    }
  }

  /**
   *
   */
  private onChannelOpenCaptureFolder(): void {
    debug(MainChannel.open_capture_folder)
    shell.openPath(PathStuff.capturePath(true))
  }

  /**
   *
   * @param date
   * @param buffer
   */
  private async onChannelSaveCapture(date: Date, buffer: Buffer): Promise<string> {
    const capture_dir = PathStuff.capturePath(true)
    const filename = `${moment(date).format('YYYYMMDD-HHmmss')}.png`
    debug(MainChannel.save_capture, 'date:', date, filename, capture_dir)
    await fs.promises.writeFile(path.join(capture_dir, filename), buffer, {})
    debug('save writed to file', filename)
    return filename
  }

  private closeRecorder(): void {
    if (this.wsRecording) {
      const ws = this.wsRecording
      this.wsRecording = null
      if (ws) {
        ws.end(() => {
          debug('save recording closed')
        })
      }
    }
  }

  /**
   *
   * @param buffer
   * @param isEnd
   */
  private async onChannelStoreRec(buffer: Buffer, isEnd: boolean): Promise<void> {
    debug(
      MainChannel.store_rec,
      'buffer size',
      buffer.length,
      'bytes(if 0 byte, noop)',
      'isEnd',
      isEnd
    )
    if (!buffer || buffer.length === 0) {
      return
    }

    if (!this.wsRecording) {
      const capture_dir = PathStuff.capturePath(true)
      const date = new Date()
      const filename = `${moment(date).format('YYYYMMDD-HHmmss')}.webm`
      const filepath = path.join(capture_dir, filename)
      // default highWaterMark is 16KB. set 4MB.
      this.wsRecording = fs.createWriteStream(filepath, {
        flags: 'a',
        highWaterMark: 4 * 1024 * 1024
      })
      debug(
        MainChannel.store_rec,
        'date:',
        new Date(),
        filepath,
        capture_dir,
        this.wsRecording.writableHighWaterMark
      )
    }

    if (this.wsRecording) {
      if (!this.wsRecording.write(buffer)) {
        // 一度だけ待つ
        await once(this.wsRecording, 'drain') // バックプレッシャ対応
        if (!this.wsRecording.write(buffer)) {
          debug(
            'recording write failed',
            this.wsRecording.path,
            this.wsRecording.bytesWritten,
            'bytes written'
          )
          dialog.showErrorBox(translate(gameSetting.language, 'kcBrowser.recordingFailed'), translate(gameSetting.language, 'kcBrowser.fileWriteFailed'))
          const path = this.wsRecording.path
          this.wsRecording.end(() => {
            fs.unlinkSync(path)
          })
          this.wsRecording = null
        }
      } else {
        debug(MainChannel.store_rec, this.wsRecording.bytesWritten, 'bytes written')
      }
    }

    if (isEnd) {
      this.closeRecorder()
    }
  }

  /**
   * 
   * @param setting 
   * @returns 
   */
  private checkUpdateIfNeeded(setting: GlobalSetting): void {
    if (! setting.checkUpdateOnStartup) {
      return
    }
    if (this.isStartupUpdateChecked) {
      return
    }
    this.isStartupUpdateChecked = true
    this.setUpdateState({
      status: 'checking',
      availableVersion: '',
      errorMessage: '',
      downloadPercent: null,
    })
    this.checkForUpdatesCore(setting).then((result) => {
      this.startupUpdateCheckResult = result
      this.notifyStartupUpdateChecked(result)
    })
  } 

  /**
   * quest schema json取得
   */
  private fetchQuestSchema(): Promise<QuestSchemaCheckState> {

    // 外部クエスト達成条件取得に時間がかかってもアプリ動作は止めない以下の設計とする
    // アプリ動作を止めない：取得完了を起動・初期表示の必須条件にしない
    // 
    // 1) 任務判定開始前に達成条件更新を行った場合
    //    影響なし
    // 2）任務判定開始後に達成条件更新を行った場合
    //    更新タイミングで任務達成判定に影響が出る
    //    更新前に任務達成判定が動作：内部クエスト達成判定が動作
    //    更新後に任務達成判定が動作：外部クエスト達成判定が動作
    //    
    //    ここで
    //      内部クエスト達成判定が誤りであれば、誤った判定が動作
    //    する。
    //    外部クエスト達成判定は内部クエスト達成判定が誤りであった場合に対応することが
    //    目的に含まれることから、外部クエスト達成条件が取得中であることを画面で分かる
    //    ようにする
    //       画面表示内容：取得中/取得エラー
    //    画面表示により任務を進めない方が良いことを伝えることができる。
    //    
    //    2が出る状況として回線速度やネットワーク関連での通信異常を想定する。
    //    

    return this.questSchemaUpdater.check()
  }

  /**
   * 
   * @param webContents 
   */
  private postQuestSchema(webContents: WebContents | null, jsonText: string | null): void {
        
    const filepath = PathStuff.questSchemaFilePath
    if (fs.existsSync(filepath)) {
      try {
        const quest_schema_json = jsonText ?? fs.readFileSync(filepath, 'utf8')
        const msg: QuestSchemaMessage = { type: 'quest_schema', quest_schema_json }
        if (webContents) {
          streamManager.postToRendererA(webContents, msg);
        } else {
          streamManager.postToRenderers(msg);
        }
      } catch (err) {
        debug('postQuestSchema read file error', err)
      }
    }
  }

  /**
   * 
   * @param webContents 
   */
  private postRequiredData(
    webContents: WebContents | null, 
    sendSvData: boolean,
    emptyData: boolean
  ): void {

    const task1 = new Promise<GlobalSetting>((resolve, reject) => {
      globalSettingStore.load(defaultGlobalSetting(), (data) => resolve(data), (err) => reject(err))
    });

    if (emptyData) {
      Promise.allSettled([task1]).then((results) => {
        const globalSettingResult = results[0]
        const globalSetting = globalSettingResult.status === 'fulfilled' ? globalSettingResult.value : defaultGlobalSetting()
        this.globalSetting = globalSetting
        Intaker.setEnabled(globalSetting.enableIntake)

        // グローバル設定読み込み時、必要なら更新チェックは行う
        this.checkUpdateIfNeeded(globalSetting)

        const msg: RequiredMessage  = { 
          type: 'required',
          svdata: null,
          quests: [],
          globalSetting,
          appSetting: defaultAppSetting(),
          mapInfo: EmptyApiMapInfoList(),
          missionList: EmptyApiMissionList(),
          questList: EmptyApiQuestList()
        }
        if (webContents) {
          streamManager.postToRendererA(webContents, msg);
        } else {
          streamManager.postToRenderers(msg);
        }
      })
      return
    }

    const task2 = new Promise<void>((resolve, reject) => {
      appSettingStore.load(() => resolve(), (err) => reject(err))
    });
    const taks3 = new Promise<ApiMapInfoList>((resolve, reject) => {
      mapInfoStoreLoader.load(EmptyApiMapInfoList(), (data) => resolve(data), (err: Error) => reject(err))
    });
    const taks4 = new Promise<ApiMissionList>((resolve, reject) => {
      missionListStoreLoader.load(EmptyApiMissionList(), (data) => resolve(data), (err: Error) => reject(err))
    });
    const task5 = new Promise<ApiQuestList>((resolve, reject) => {
      questListStoreLoader.load(EmptyApiQuestList(), (data) => resolve(data), (err: Error) => reject(err))
    });

    //debug('send to quests(sv data):', quests);
    Promise.allSettled([task1, task2, taks3, taks4, task5]).then((results) => {
      const globalSettingResult = results[0]
      const mapInfoResult = results[2]
      const missionListResult = results[3]
      const questListResult = results[4]
      const quests = this.kcrecord?.quests ?? []
      const globalSetting = globalSettingResult.status === 'fulfilled' ? globalSettingResult.value : defaultGlobalSetting()
      this.globalSetting = globalSetting
      Intaker.setEnabled(globalSetting.enableIntake)

      // グローバル設定読み込み時、必要なら更新チェックは行う
      this.checkUpdateIfNeeded(globalSetting)

      const msg: RequiredMessage  = { 
        type: 'required',
        svdata: sendSvData ? svdata.svdataRaw : null,
        quests,
        globalSetting,
        appSetting: appSettingStore.get(),
        mapInfo: mapInfoResult.status === 'fulfilled' ? mapInfoResult.value : EmptyApiMapInfoList(),
        missionList: missionListResult.status === 'fulfilled' ? missionListResult.value : EmptyApiMissionList(),
        questList: questListResult.status === 'fulfilled' ? questListResult.value : EmptyApiQuestList()
      }
      if (webContents) {
        streamManager.postToRendererA(webContents, msg);
      } else {
        streamManager.postToRenderers(msg);
      }
    });
  }

  /**
   *
   */
  private onChannelRequestRequiredData(event: IpcMainInvokeEvent): void {

    const webContents = event.sender

    // まだゲームを開始していない場合は必要なデータがないことから、データなしで返す
    if (this.cbBasicFirst) {
      debug('onChannelRequestRequiredData: no data. maybe game not started yet.')
      this.postRequiredData(webContents, false, true);
      return
    }

    this.postRequiredData(webContents, true, false);
  }

  /**
   *
   */
  private onChannelShipCsv(lines: string): void {
    const filename = `${moment(new Date()).format('YYYYMMDD-HHmmss')}.csv`
    debug(MainChannel.ship_csv)
    dialog.showSaveDialog({ defaultPath: filename }).then((dialog_return) => {
      if (!dialog_return.canceled && dialog_return.filePath) {
        const buf = iconv.encode(lines, 'Shift_JIS')
        fs.open(dialog_return.filePath, 'w', (err, fd) => {
          if (err) {
            dialog.showErrorBox(translate(gameSetting.language, 'kcBrowser.saveFailed'), dialog_return.filePath ?? translate(gameSetting.language, 'kcBrowser.missingPath'))
          } else {
            fs.write(fd, buf, 0, buf.length, (err, _written, _buffer) => {
              fs.close(fd, (err) => {
                if (err) {
                  debug('save csv err', err)
                }
              })
              debug('save writed to file', dialog_return.filePath, err)
              if (err) {
                dialog.showErrorBox(
                  translate(gameSetting.language, 'kcBrowser.writeFailed'),
                  dialog_return.filePath ?? translate(gameSetting.language, 'kcBrowser.missingPath')
                )
              }
            })
          }
        })
      }
    })
  }

  /**
   *
   */
  private onChannelGetAirbaseSpots(
    area_id: number,
    area_no: number
  ): [[string, string], [string, string], [string, string]] {
    debug(MainChannel.get_airbase_spots, area_id, area_no)
    return airbaseSpotStore.getSpots(area_id, area_no)
  }

  /**
   *
   */
  private onChannelSetAirbaseSpots(arg: AirbaseSpot): void {
    debug(MainChannel.set_airbase_spots, arg)
    airbaseSpotStore.setSpots(arg.area_id, arg.area_no, arg.spots)
  }

  /**
   *
   */
  private onChannelOpenExternalUrl(url: string): void {
    shell.openExternal(url)
  }

  /**
   *
   */
  private onChannelGetVersion(): string {
    return app.getVersion()
  }

  /**
   * 
   * @returns 
   */
  private async onChannelCheckForUpdates(setting: GlobalSetting = this.globalSetting): Promise<UpdateCheckResult> {
    this.globalSetting = setting
    this.setUpdateState({
      status: 'checking',
      availableVersion: '',
      errorMessage: '',
      downloadPercent: null,
    })
    return this.checkForUpdatesCore(setting)
  }

  private onChannelGetUpdateState(): UpdateStateSnapshot {
    return { ...this.updateState }
  }

  /**
   * 
   * @returns 
   */
  private async checkForUpdatesCore(setting: GlobalSetting = this.globalSetting): Promise<UpdateCheckResult> {
    const channels = this.getUpdateCheckChannels(setting)
    for (const channel of channels) {
      const result = await this.checkForUpdatesByChannel(channel)
      if (result.status === 'available') {
        return result
      }
      if (result.status === 'error') {
        const isBetaChannelNotFound = channel === 'beta' && result.errorCode === 'ERR_UPDATER_CHANNEL_FILE_NOT_FOUND'
        if (!isBetaChannelNotFound) {
          this.setUpdateStateFromResult(result)
          return result
        }
      }
    }

    this.availableUpdateVersion = null
    const updateResult: UpdateCheckResult = { status: 'not-available' }
    this.setUpdateStateFromResult(updateResult)
    return updateResult
  }

  private getUpdateCheckChannels(setting: GlobalSetting): UpdateChannel[] {
    return setting.checkBetaUpdate ? ['beta', 'latest'] : ['latest']
  }

  private async checkForUpdatesByChannel(channel: UpdateChannel): Promise<UpdateCheckResult> {
    try {
      autoUpdater.channel = channel
      autoUpdater.allowDowngrade = false

      const result = await autoUpdater.checkForUpdates()
      const version = result?.updateInfo?.version
      const currentVersion = app.getVersion()
      debug('checkForUpdatesCore', {
        channel,
        currentVersion: currentVersion, 
        latestVersion: version,
        isUpdateAvailable: result?.isUpdateAvailable, 
      })

      if (result?.isUpdateAvailable && version) {
        this.availableUpdateVersion = version
        const updateResult: UpdateCheckResult = { status: 'available', version }
        this.setUpdateStateFromResult(updateResult)
        return updateResult
      }

      return { status: 'not-available' }
    } catch (error) {
      debug('check for updates failed', error, 'channel:', channel, 'url:', getUpdateFeedUrl())
      this.availableUpdateVersion = null
      const updateResult: UpdateCheckResult = {
        status: 'error',
        errorCode: this.getUpdateErrorCode(error, 'CHECK_FOR_UPDATES_FAILED'),
      }
      return updateResult
    }
  }

  private async onChannelDownloadUpdate(): Promise<void> {
    this.isSilentUpdate = true
    this.setUpdateState({
      status: 'updating',
      availableVersion: this.availableUpdateVersion ?? '',
      errorMessage: '',
      downloadPercent: 0,
    })

    if (!this.availableUpdateVersion) {
      const result = await this.checkForUpdatesCore()
      if (result.status !== 'available') {
        throw new Error(
          result.status === 'error' ? result.errorCode : 'NO_UPDATE_AVAILABLE',
        )
      }
    }

    try {
      await autoUpdater.downloadUpdate()
      this.downloadedUpdateVersion = this.availableUpdateVersion
      this.setUpdateState({
        status: 'ready',
        availableVersion: this.downloadedUpdateVersion ?? '',
        errorMessage: '',
        downloadPercent: 100,
      })
    } catch (error) {
      debug('install update failed.', error)
      debug('error msg.', this.getUpdateErrorCode(error, 'INSTALL_UPDATE_FAILED'))
      this.setUpdateState({
        status: 'error',
        availableVersion: '',
        errorMessage: this.getUpdateErrorCode(error, 'INSTALL_UPDATE_FAILED'),
        downloadPercent: null,
      })
      //throw new Error(this.getUpdateErrorCode(error, 'INSTALL_UPDATE_FAILED'))
    }
  }

  private async onChannelRestartAndInstallUpdate(): Promise<void> {
    if (!this.downloadedUpdateVersion) {
      throw new Error('NO_READY_UPDATE')
    }
    this.isSilentUpdate = false
    app.quit()
  }

  private getUpdateErrorCode(error: unknown, fallback: string): string {
    if (error && typeof error === 'object') {
      const code = Reflect.get(error, 'code')
      if (typeof code === 'string' && code) {
        return code
      }
      if (typeof code === 'number') {
        return String(code)
      }
    }
    return fallback
  }

  private notifyUpdateDownloadProgress(percent: number): void {
    const normalizedPercent = Math.max(0, Math.min(100, Math.round(percent)))
    this.updateState = {
      ...this.updateState,
      status: 'updating',
      downloadPercent: normalizedPercent,
      errorMessage: '',
    }
    this.notifyUpdateStateChanged()
    const webContents = streamManager.webContentsList
    webContents.forEach((wc) => {
      wc.send(MainMessage.update_download_progress, normalizedPercent)
    })
  }

  private setUpdateState(state: UpdateStateSnapshot): void {
    this.updateState = { ...state }
    this.notifyUpdateStateChanged()
  }

  private setUpdateStateFromResult(result: UpdateCheckResult): void {
    switch (result.status) {
      case 'available':
        this.setUpdateState({
          status: 'available',
          availableVersion: result.version,
          errorMessage: '',
          downloadPercent: null,
        })
        break
      case 'not-available':
        this.setUpdateState({
          status: 'latest',
          availableVersion: '',
          errorMessage: '',
          downloadPercent: null,
        })
        break
      case 'error':
        this.setUpdateState({
          status: 'error',
          availableVersion: '',
          errorMessage: result.errorCode,
          downloadPercent: null,
        })
        break
    }
  }

  private notifyUpdateStateChanged(): void {
    const webContents = streamManager.webContentsList
    webContents.forEach((wc) => {
      wc.send(MainMessage.update_state_changed, this.updateState)
    })
  }

  private notifyStartupUpdateChecked(result: UpdateCheckResult): void {
    const webContents = streamManager.webContentsList
    webContents.forEach((wc) => {
      wc.send(MainMessage.startup_update_checked, result)
    })
  }

  public hasDownloadedUpdate(): boolean {
    return this.downloadedUpdateVersion !== null
  }

  public quitAndInstallDownloadedUpdate(): void {
    if (!this.downloadedUpdateVersion) {
      return
    }
    const version = this.downloadedUpdateVersion
    this.downloadedUpdateVersion = null
    this.availableUpdateVersion = null
    debug(
      'quit and install downloaded update:', 
      version, 
      'is silent update:', this.isSilentUpdate)
    autoUpdater.quitAndInstall(this.isSilentUpdate, false);
  }

  /**
   *
   */
  private async onChannelQueryDb(query: Query): Promise<QueryReturn> {
    debug('onChannelQueryDb', query)
    if (!this.kcrecord) {
      return new Promise<[]>((resolve) => resolve([]))
    }
    return this.kcrecord.query(query)
  }

  /**
   *
   */
  private async onChannelClearSessionCache(): Promise<void> {
    debug(MainChannel.clear_session_cache)
    return session.defaultSession.clearCache()
  }

  /**
   *
   * @param mapinfo
   * @param map
   * @returns
   */
  public async onChannelFindSpotForLabel(mapinfo: MstMapinfo, map: ApiMap): Promise<Spot | null> {
    debug(MainChannel.find_spot_for_label, mapinfo, map)
    const cell_info = MapStuff.cellInfo(mapinfo.api_maparea_id, mapinfo.api_no)
    const spot = CommonMap.findSpotForLabel(cell_info.spots, map.api_no)
    return spot ? spot : null
  }

  /**
   * 
   * @param area_id 
   * @param area_no 
   * @returns 
   */
  public async onChannelCellInfoAsync(area_id: number, area_no: number): Promise<CellInfo> {
    debug(MainChannel.cell_info_async)
    return MapStuff.cellInfoAsync(area_id, area_no)
  }

  /**
   * 
   */
  async onChannelCalcPortChartData(): Promise<PortChartData> {
    debug(MainChannel.calc_port_chart_data)
    return getWorkerDriver().calcPortChartData();
  }

  /**
   * 
   */
  private onChannelSaveAppSetting(event: IpcMainInvokeEvent, setting: AppSetting): void {
    debug(MainChannel.save_app_setting, 'sender id:', event.sender.id)
    appSettingStore.save(setting)
    streamManager.postToRendererOthers(event.sender, { type: 'app_setting', setting });
  }

  /**
   * 
   * @param setting 
   */
  private onChannelSaveGlobalSetting(event: IpcMainInvokeEvent, setting: GlobalSetting): void {
    debug(MainChannel.save_global_setting, 'sender id:', event.sender.id)
    this.globalSetting = setting
    Intaker.setEnabled(setting.enableIntake)
    globalSettingStore.save(setting)
    streamManager.postToRendererOthers(event.sender, { type: 'global_setting', setting });
  }

  /**
   * 
   * @param area_id 
   * @param area_no 
   * @returns 
   */
  private onChannelAggregateRankByArea(
    area_id: number, area_no: number): Promise<AggregatedCellRank[]> {
    debug(MainChannel.aggregate_cell_rank)
    return getWorkerDriver().aggregateRankByArea(area_id, area_no)
  }

  /**
   * 
   * @param ship_id 
   * @returns 
   */
  private onChannelAggregateShipDrop(ship_id: number): Promise<AggregatedCellShipDrop[]> {
    return getWorkerDriver().aggregateShipDrop(ship_id)
  }

  /**
   * 
   */
  private onChannelGetInheritScoreList() : Promise<InheritScoreList> {
    debug(MainChannel.get_inherit_score_list)
    return new Promise<InheritScoreList>((resolve, reject) => {
      inheritScoreStoreLoader.load(defaultInheritScoreList(), (list: InheritScoreList) => {
        resolve(list)
      }, (err: Error) => {
        reject(err)
      })
    })
  }
  
  /**
   * 
   * @param list 
   */
  private onChannelSaveInheritScoreList(list: InheritScoreList): void {
    debug(MainChannel.save_inherit_score_list)
    inheritScoreStoreLoader.save(list)  
  }

  /**
   *
   */
  private async onChannelTimeline(): Promise<[QuestContext, BattleRecord[]]> {
    if (!this.kcrecord) {
      return Promise.resolve([{ quest_max: 0, quests: null }, []])
    }

    debug(MainChannel.timeline)
    const questTask = (): Promise<QuestContext> => {
      return new Promise<QuestContext>((resolve) => {
        const questlist = svdata.questlist
        resolve({
          quest_max: svdata.parallelQuestCount,
          quests: questlist ? KcsUtil.questlistInProgress(questlist) : null
        })
      })
    }
    const query = { 
      dbName: DbName.battle, 
      find: {
        cellId : { $ne: -1 }
      },
      limit: 10,
      sort: { date: -1 }
    }
    return Promise.all([questTask(), this.kcrecord!.queryBattleRecord(query)])
  }

  /**
   *
   */
  private onChannelRefreshAssist(): void {
    // todo: remount vue app
    // debug(MainChannel.refresh_assist)
    // this.assist_webcontents.forEach((el) => el.webcontents.reload())
    // if (this.assist_window) {
    //   this.assist_window.webContents.reload()
    // }
  }

  /**
   *
   */
  private onPowerResume(): void {
    debug('power resume')
    this.mainWindow.webContents.send(GameChannel.resume)
  }

  /**
   *
   */
  private onRequireInfo(): void {
    if (this.cbBasicFirst) {
      ApiCallback.unset(this.cbBasicFirst)
      this.cbBasicFirst = 0
    }

    // create store dir
    PathStuff.createStoreDir()

    // load kc record
    if (!this.kcrecord) {
      this.kcrecord = new KcRecord(
        PathStuff.storeUser, 
        () => this.questUpdated(),
        () => this.questUpdated())
    }

    // send required data to renderer
    this.postRequiredData(null, false, false)
  }

  /**
   * 
   * @param args 
   */
  private onMapInfo(args: ApiMapInfoList): void {
    if (Env.isTestMode) {
      console.log('test mode: skip save map info list')
      return ;
    }
    mapInfoStoreLoader.save(args)
  }

  /**
   * 
   * @param args 
   */
  private onMissionList(args: ApiMissionList): void {
    if (Env.isTestMode) {
      console.log('test mode: skip save mission list')
      return ;
    }
    missionListStoreLoader.save(args)
  }

  /**
   * 
   * @param args 
   */
  private onQuestList(args: ApiQuestListWithParam): void {
    if (args.api_tab_id === ApiQuestListParamTabId.all) {
      if (Env.isTestMode) {
        console.log('test mode: skip save quest list')
        return ;
      }
      const { api_tab_id: _api_tab_id, ...questlist }: ApiQuestListWithParam = args
      questListStoreLoader.save(questlist)
    }
  }

  /**
   * 
   * @param data 
   */
  private onApiHookServerId(data: kcsapi_hook.ServerId): void {
    debug('main process received server id:', data.api_server_id);
    const api_data: ApiDataRoot = {
      api_result: ApiResult.ok,
      api_result_msg: '',
      api_data: {
        api_world_id: data.api_server_id
      }
    }
    const json = JSON.stringify(api_data)
    svdata.update(kcsapi.Api.API_WORLD_GET_ID, json)
    this.postResToRenderer(kcsapi.Api.API_WORLD_GET_ID, json)  
  }

  /**
   * 
   * @param data 
   * @param logRequest 
   */
  public onApiHookLoadStart(data: kcsapi_hook.LoadStart, logRequest: boolean): void {
    debug('[XHR Request Started(in main)]', data.api, data.method)
    if (logRequest) {
      kcapi_debug.logRequest(data);
    }
    if (data.body) {
      svdata.setReq(data.api, data.body)
      this.postReqToRenderer(data.api, data.body)
    }
  }

  /**
   * 
   * @param data 
   * @param logResponse 
   */
  public onApiHookLoadEnd(data: kcsapi_hook.LoadEnd, logResponse: boolean): void {
    debug('[XHR Request Ended(in main)]', data.api, data.method)
    if (logResponse) {
      kcapi_debug.logResponse(data);
    }
    if (data.response) {
      svdata.update(data.api, data.response)
      let additional: ApiResMessageAdditional | undefined
      if (data.api === kcsapi.Api.REQ_MAP_START) {
        additional = {
          mapStartUuid: svdata.prvBattleMapInfo?.uuid
        }
      }
      else if (kcsapi.isBattleResultApi(data.api)) {
        // 戦闘後の味方HP計算、更新
        const afterBattleFleetHps = getAfterBattleFleetHpsInfo(svdata)
        if (afterBattleFleetHps) {
          additional = {
            afterBattleFleetHps
          }

          // mainプロセス側を反映
          // renderer側はメッセージ受信時に更新
          updateFleetHps(svdata, afterBattleFleetHps)
        }
      }
      this.postResToRenderer(data.api, data.response, additional)
    }
  }

  /**
   * 
   * @param data 
   */
  private onApiHookUnknownLoadStart(data: kcsapi_hook.UnknownLoadStart): void {
    debug('[XHR Unknown Request Started(in main)]', data.url, data.method)
    kcapi_debug.logUnknownRequest(data);
  }     

  /**
   * 
   * @param data 
   */
  private onApiHookUnknownLoadEnd(data: kcsapi_hook.UnknownLoadEnd): void {
    debug('[XHR Unknown Request Ended(in main)]', data.url, data.method)
    kcapi_debug.logUnknownResponse(data);
  }     

  /**
   *
   */
  private questUpdated(): void {
    if (this.questUpdated_called) {
      return ;
    }
    this.questUpdated_called = true;
    setTimeout(() => {
      this.questUpdated_called = false;
      const quests = this.kcrecord?.quests ?? []
      const msg: QuestsMessage = { type: 'quests', quests }
      streamManager.postToRenderers(msg);
    }, 0);
  }

  /**
   *
   */
  private onClosed(): void {
    this.stopQuestSchemaScheduler()
    debug('main window closed. data ok:', svdata.isShipDataOk)
    this.kcrecord?.doDispose()
    this.closeRecorder()
  }

  /**
   *
   */
  private onResize(): void {
    if (this.nohandle_resize) {
      debug('mainWindow handle esize')
      return
    }

    //debug('mainWindow. resize>> ', this.mainWindow.getPosition(), this.mainWindow.getSize(), this.mainWindow.getContentSize(), gameSetting.assistInGame, gameSetting.isAssistInGame);
    const size = this.main_window.getContentSize()
    if (size) {
      const width = size[0]
      const height = AppStuff.calcFrameHeight(this.frame_ratio, width)
      //debug('>>>>>size', size[1], height, 'width', size[0]);
      process.nextTick(() => {
        //debug('tick', size[1], height, this.main_window.getSize());
        if (size[1] !== height) {
          this.main_window.setContentSize(width, height)
        }
        gameSetting.zoom_factor = AppStuff.calcGameZoomFactor(width)
        //mainWindow.webContents.send(GameChannel.set_zoom_factor, gameSetting.zoom_factor);
      })
      //debug('<<<<<size');
    }
  }

  /**
   *
   * @param event
   * @param newBounds
   */
  private onWillResize(event: Event, newBounds: Rectangle): void {
    const size = this.main_window.getContentSize()
    if (size) {
      debug(
        'mainWindow. will resize',
        newBounds.width,
        newBounds.height,
        'now(w,h):',
        size[0],
        size[1]
      )
      if (size[0] == newBounds.width) {
        event.preventDefault()
      }
    }
  }
}
