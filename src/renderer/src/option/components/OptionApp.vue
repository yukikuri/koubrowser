<script setup lang="ts">
import { t } from '../../i18n'

import { computed, nextTick, onMounted, onUnmounted, ref, watch, WritableComputedRef } from 'vue'
import OptionTitleBar from './OptionTitleBar.vue'
import QuestSchemaInfo from './QuestSchemaInfo.vue'
import { optionSetting, optionViewInfo, setQuestSchemaCheckState } from '@option/store/optionSetting'
import type { NullableStringOptionKey } from '@common/option'

// 何らかの要因で設定が読み取れないときはエラー状態とし閉じるのみ可能とする
const props = withDefaults(
  defineProps<{
    isError?: boolean
  }>(),
  {
    isError: false
  }
)

type CategoryKey = 'general' | 'quest' | 'network' | 'extension';
interface CategoryInfo {
  readonly key: CategoryKey
  readonly title: string
  readonly description: string
}

const categories = computed<CategoryInfo[]>(() => [
  {
    key: 'general',
    title: t('optionApp.general'),
    description: t('optionApp.generalDescription')
  },
  {
    key: 'quest',
    title: t('optionApp.questData'),
    description: t('optionApp.questDescription')
  },
  {
    key: 'network',
    title: t('optionApp.network'),
    description: t('optionApp.networkDescription')
  },
  {
    key: 'extension',
    title: t('optionApp.extensions'),
    description: t('optionApp.extensionsDescription')
  },
  // {
  //   key: 'assist',
  //   title: 'アシスト',
  //   description: 'ゲーム内アシスト表示とアシストウインドウに関する設定'
  // },
  // {
  //   key: 'record',
  //   title: '記録',
  //   description: 'スクリーンショット、録画、ローカル記録に関する設定'
  // }
])

///////////////////////////////////////////////////////////////
// option stuff
const selectedCategoryKey = ref<CategoryKey>('general')
const currentCategory = computed(
  () => categories.value.find((category) => category.key === selectedCategoryKey.value) ?? categories.value[0]
)

const isCurrentCategory = (key: CategoryKey): boolean => {
  return selectedCategoryKey.value === key
}

const close = (): void => {
  window.optionApi.close()
}

const questCheckPending = ref(false)
let stopQuestSchemaListener: (() => void) | undefined
let disposed = false

onMounted(async () => {
  if (props.isError) return
  let receivedState = false
  stopQuestSchemaListener = window.optionApi.onQuestSchemaStateChanged((state) => {
    receivedState = true
    setQuestSchemaCheckState(state)
  })
  try {
    const state = await window.optionApi.getQuestSchemaState()
    // 初期情報取得中に届いた新しい通知を、古いスナップショットで上書きしない。
    if (!disposed && !receivedState) setQuestSchemaCheckState(state)
  } catch {
    if (!disposed && !receivedState) {
      optionViewInfo.questSchemaCheckStatus = 'error'
      optionViewInfo.questSchemaError = t('optionApp.questStateError')
    }
  }
})

onUnmounted(() => {
  disposed = true
  stopQuestSchemaListener?.()
})

async function checkQuestSchemaNow(applyPending = false): Promise<void> {
  if (questCheckPending.value || optionViewInfo.questSchemaCheckStatus === 'checking') return
  questCheckPending.value = true
  try {
    // 確認結果は状態通知で反映する。起動時確認の結果も同じ経路で受け取る。
    if (applyPending) await window.optionApi.applyQuestSchema()
    else await window.optionApi.checkQuestSchema()
  } catch {
    if (!disposed) {
      optionViewInfo.questSchemaCheckStatus = 'error'
      optionViewInfo.questSchemaError = t('optionApp.questCheckError')
    }
  } finally {
    questCheckPending.value = false
  }
}

///////////////////////////////////////////////////////////////
// option - path
const selectCaptureSavePath = (): void => {
  window.optionApi.selectCaptureSavePath().then((path => {
    if (path) {
      optionSetting.captureSavePath = path
    }
  }))
}

const resetCaptureSavePath = (): void => {
  optionSetting.captureSavePath = null
}

const isCaptureSavePathDefault = computed(() => {
  return ! optionSetting.captureSavePath
})

///////////////////////////////////////////////////////////////
// option - extension
const extensionPath = computed(() => optionSetting.extensions[0]?.path ?? '')

const selectExtensionPath = (): void => {
  window.optionApi.selectExtensionPath().then((path => {
    if (path) {
      optionSetting.extensions = [{ path }]
    }
  }))
}

const resetExtensionPath = (): void => {
  optionSetting.extensions = []
}

const isExtensionPathDefault = computed(() => {
  return optionSetting.extensions.length === 0
})

///////////////////////////////////////////////////////////////
// option - proxy
function nullableStringInput(key: NullableStringOptionKey): WritableComputedRef<string> {
  return computed({
    get: () => optionSetting[key] ?? '',
    set: (value: string) => {
      const trimmed = value.trim()
      optionSetting[key] = trimmed === '' ? null : trimmed
    }
  })
}
const proxyPacScriptInput = nullableStringInput('proxyPacScript')
const proxyFixedServersInput = nullableStringInput('proxyFixedServers')
const proxyPacScriptInputRef = ref<HTMLInputElement | null>(null)
const proxyFixedServersInputRef = ref<HTMLInputElement | null>(null)

watch(
  () => optionSetting.proxyMode,
  async (mode) => {
    await nextTick()

    if (mode === 'pac_script') {
      proxyPacScriptInputRef.value?.focus()
    } else if (mode === 'fixed_servers') {
      proxyFixedServersInputRef.value?.focus()
    }
  }
)

const hasProxyPacScriptInput = ref(Boolean(optionSetting.proxyPacScript))
const hasProxyFixedServersInput = ref(Boolean(optionSetting.proxyFixedServers))

const onProxyPacScriptInput = (event: Event): void => {
  hasProxyPacScriptInput.value = (event.target as HTMLInputElement).value !== ''
}

const clearProxyPacScriptInput = (): void => {
  optionSetting.proxyPacScript = null
  hasProxyPacScriptInput.value = false
}

const onProxyFixedServersInput = (event: Event): void => {
  hasProxyFixedServersInput.value = (event.target as HTMLInputElement).value !== ''
}

const clearProxyFixedServersInput = (): void => {
  optionSetting.proxyFixedServers = null
  hasProxyFixedServersInput.value = false
}

</script>

<template>
  <div class="option-window">
    <OptionTitleBar />

    <div v-if="props.isError" class="option-error-overlay" role="alertdialog" aria-modal="true">
      <div class="option-error-dialog">
        <div class="option-error-title">{{ t('optionApp.loadError') }}</div>
        <div class="option-error-message">{{ t('optionApp.loadErrorDescription') }}</div>
        <button class="option-error-close-button" type="button" @click="close">{{ t('optionApp.close') }}</button>
      </div>
    </div>

    <main class="option-shell" :class="{ 'is-error': props.isError }">
      <aside class="option-sidebar" :aria-label="t('optionApp.categories')">
        <div class="option-brand">
          <div class="option-title">{{ t('optionApp.title') }}</div>
        </div>
        <nav class="option-categories">
          <button
            v-for="category in categories"
            :key="category.key"
            class="option-category"
            :class="{ 'is-active': selectedCategoryKey === category.key }"
            type="button"
            @click="selectedCategoryKey = category.key"
          >
            {{ category.title }}
            <span
              v-if="category.key === 'quest' && optionViewInfo.questSchemaError"
              class="quest-schema-error-dot"
              role="img"
              :aria-label="t('optionApp.questDataError')"
              :title="optionViewInfo.questSchemaError"
            />
          </button>
        </nav>
      </aside>

      <section class="option-content">
        <header class="option-content-header">
          <div>
            <span class="header-text">{{ currentCategory.title }}</span>
            <span class="header-desc-text">{{ currentCategory.description }}</span>
          </div>
        </header>

        <div class="option-panel">
          
          <!-- 一般 -->
          <section v-if="isCurrentCategory('general')" class="option-section">
            <div class="section-title">{{ t('optionApp.savePath') }}</div>
            <div class="option-row option-row-vertical">
              <span>
                <span class="option-row-title">{{ t('optionApp.captureFolder') }}</span>
                <span class="option-row-description">{{ t('optionApp.captureFolderDescription') }}</span>
                <span class="option-row-subdescription">{{ t('optionApp.defaultValue') }}<span class="selectable">{{ optionViewInfo.defaultCaptureSavePath }}</span>
                </span>
              </span>
              <div class="option-path-control">
                <input
                  class="option-path-input"
                  type="text"
                  :value="optionSetting.captureSavePath ?? ''"
                  readonly
                  :aria-label="t('optionApp.captureFolderLabel')"
                  :placeholder="t('optionApp.selectFolder')"
                />
                <button class="option-path-button" type="button" @click="selectCaptureSavePath">{{ t('optionApp.browse') }}</button>
                <button 
                  class="option-path-button secondary" 
                  type="button" 
                  :disabled="isCaptureSavePathDefault"
                  @click="resetCaptureSavePath">{{ t('optionApp.resetToDefault') }}</button>
              </div>
            </div>

            <div class="section-title">{{ t('optionApp.advanceProtection') }}</div>
            <div class="option-row option-row-vertical">
              <label class="option-checkbox option-checkbox-with-description">
                <input v-model="optionSetting.taihaSingekiBlockEnable" type="checkbox" />

                <span class="option-checkbox-body">
                  <span class="option-checkbox-title">{{ t('optionApp.enableAdvanceProtection') }}</span>
                  <span class="option-checkbox-description">{{ t('optionApp.protectionDescription') }}<br>{{ t('optionApp.protectionOverride') }}</span>
                </span>
              </label>

              <label class="option-checkbox option-checkbox-with-description option-sub-checkbox">
                <input
                  v-model="optionSetting.taihaSingekiBlockSkipSafeCell"
                  type="checkbox"
                  :disabled="!optionSetting.taihaSingekiBlockEnable"
                />

                <span class="option-checkbox-body">
                  <span class="option-checkbox-title">{{ t('optionApp.skipSafeNodes') }}</span>
                  <span class="option-checkbox-description">{{ t('optionApp.safeNodesDescription') }}<br>{{ t('optionApp.safeNodesIntro') }}<br>
                    <br>{{ t('optionApp.node1_6B') }}<br>{{ t('optionApp.node2_2B') }}<br>{{ t('optionApp.node3_1B') }}<br>{{ t('optionApp.node3_2A') }}<br>{{ t('optionApp.node7_2J') }}<br>{{ t('optionApp.node5_6H') }}</span>
                </span>
              </label>
            </div>

            <div class="section-title">{{ t('optionApp.language') }}</div>
            <div class="option-row option-row-vertical">
              <label class="option-row-title" for="interface-language">{{ t('optionApp.displayLanguage') }}</label>
              <select id="interface-language" v-model="optionSetting.language" class="option-text-input">
                <option value="ja">{{ t('optionApp.japanese') }}</option>
                <option value="ko">{{ t('optionApp.korean') }}</option>
              </select>
            </div>
          </section>

          <!-- 任務データ -->
          <QuestSchemaInfo
            v-if="isCurrentCategory('quest')"
            v-model:check-interval-hours="optionSetting.questSchemaCheckIntervalHours"
            v-model:check-notify-only="optionSetting.questSchemaCheckNotifyOnly"
            :meta="optionViewInfo.questSchemaMeta"
            :error-message="optionViewInfo.questSchemaError"
            :check-status="optionViewInfo.questSchemaCheckStatus"
            :last-checked-at="optionViewInfo.questSchemaLastCheckedAt"
            :check-pending="questCheckPending"
            :pending-meta="optionViewInfo.questSchemaPendingMeta"
            @check="checkQuestSchemaNow()"
            @apply="checkQuestSchemaNow(true)"
          />

          <!-- 通信設定 -->
          <section v-if="isCurrentCategory('network')" class="option-section">
            <div class="section-title">{{ t('optionApp.proxySettings') }}</div>

            <div class="option-row option-row-vertical">
              <div>
                <div class="option-row-title">{{ t('optionApp.proxyMode') }}</div>
                <div class="option-row-description">{{ t('optionApp.proxyDescription') }}</div>
              </div>

              <div class="option-radio-group">
                <label class="option-radio">
                  <input v-model="optionSetting.proxyMode" type="radio" value="system" />
                  <span>{{ t('optionApp.systemProxy') }}</span>
                </label>

                <label class="option-radio">
                  <input v-model="optionSetting.proxyMode" type="radio" value="direct" />
                  <span>{{ t('optionApp.noProxy') }}</span>
                </label>

                <label class="option-radio">
                  <input v-model="optionSetting.proxyMode" type="radio" value="auto_detect" />
                  <span>{{ t('optionApp.autoDetect') }}</span>
                </label>

                <label class="option-radio option-radio-with-description">
                  <input v-model="optionSetting.proxyMode" type="radio" value="pac_script" />

                  <span class="option-radio-body">
                    <span class="option-radio-title">{{ t('optionApp.pacScript') }}</span>
                    <span class="option-radio-description">
                      <span>{{ t('optionApp.pacProtocols') }}</span>
                    </span>
                    <span class="option-radio-description">{{ t('optionApp.pacHttpExample') }}<span class="selectable">http://localhost:8080/proxy.pac</span>
                    </span>
                    <span class="option-radio-description">{{ t('optionApp.pacDataExample') }}<span class="selectable">data:application/x-ns-proxy-autoconfig,xxxxx</span>
                    </span>
                  </span>

                </label>

                <div class="option-input-clearable">
                  <input
                    ref="proxyPacScriptInputRef"
                    v-model.lazy="proxyPacScriptInput"
                    class="option-text-input"
                    type="url"
                    :placeholder="t('optionApp.pacPlaceholder')"
                    :aria-label="t('optionApp.pacUrl')"
                    :disabled="optionSetting.proxyMode !== 'pac_script'"
                    @input="onProxyPacScriptInput"
                  />
                  <button
                    v-if="hasProxyPacScriptInput"
                    class="option-input-clear-button"
                    type="button"
                    :aria-label="t('optionApp.clearPacUrl')"
                    @click="clearProxyPacScriptInput"
                  >&#10005;</button>
                </div>

                <label class="option-radio option-radio-with-description">
                  <input v-model="optionSetting.proxyMode" type="radio" value="fixed_servers" />

                  <span class="option-radio-body">
                    <span class="option-radio-title">{{ t('optionApp.fixedProxy') }}</span>
                    <span class="option-radio-description">{{ t('optionApp.fixedProxyExample') }}<span class="selectable">http=localhost:40620;https=localhost:40620</span>
                    </span>
                  </span>
                </label>

                <div class="option-input-clearable">
                  <input
                    ref="proxyFixedServersInputRef"
                    v-model.lazy="proxyFixedServersInput"
                    class="option-text-input"
                    type="text"
                    :placeholder="t('optionApp.fixedProxyPlaceholder')"
                    :aria-label="t('optionApp.fixedProxyServer')"
                    :disabled="optionSetting.proxyMode !== 'fixed_servers'"
                    @input="onProxyFixedServersInput"
                  />
                  <button
                    v-if="hasProxyFixedServersInput"
                    class="option-input-clear-button"
                    type="button"
                    :aria-label="t('optionApp.clearFixedProxy')"
                    @click="clearProxyFixedServersInput"
                  >&#10005;</button>
                </div>
              </div>
            </div>
          </section>

          <!-- 拡張機能 -->
          <section v-if="isCurrentCategory('extension')" class="option-section">
            <div class="section-title">{{ t('optionApp.loadSettings') }}</div>
            <div class="option-row option-row-vertical">
              <span>
                <span class="option-row-title">{{ t('optionApp.extensionFolder') }}</span>
                <span class="option-row-description">{{ t('optionApp.extensionDescription') }}</span>
                <span class="option-row-description">{{ t('optionApp.extensionWarning') }}</span>
              </span>
              <div class="option-path-control">
                <input
                  class="option-path-input"
                  type="text"
                  :value="extensionPath"
                  readonly
                  :aria-label="t('optionApp.extensionFolderLabel')"
                  :placeholder="t('optionApp.selectExtensionFolder')"
                />
                <button class="option-path-button" type="button" @click="selectExtensionPath">{{ t('optionApp.browse') }}</button>
                <button 
                  class="option-path-button secondary"
                  type="button"
                  :disabled="isExtensionPathDefault"
                  @click="resetExtensionPath">{{ t('optionApp.clearExtensionFolder') }}</button>
              </div>
            </div>
          </section>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.quest-schema-error-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-left: 8px;
  border-radius: 50%;
  background-color: #ef4444;
  vertical-align: middle;
}
</style>
