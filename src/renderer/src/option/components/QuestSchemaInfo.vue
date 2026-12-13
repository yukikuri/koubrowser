<script setup lang="ts">
import { language, t } from '../../i18n'

import { computed } from 'vue'
import type { QuestSchemaMetaV1 } from '@common/kcquest_schema_file'
import { defaultOptionSetting, type QuestSchemaCheckIntervalHours, type QuestSchemaCheckStatus } from '@common/option'

const checkIntervalHours = defineModel<QuestSchemaCheckIntervalHours>('checkIntervalHours', {
  default: defaultOptionSetting().questSchemaCheckIntervalHours
})
const checkNotifyOnly = defineModel<boolean>('checkNotifyOnly', { default: false })

const props = defineProps<{
  meta: Readonly<QuestSchemaMetaV1> | null
  errorMessage?: string | null
  checkStatus?: QuestSchemaCheckStatus
  lastCheckedAt?: string | null
  checkPending?: boolean
  pendingMeta?: Readonly<QuestSchemaMetaV1> | null
}>()

const emit = defineEmits<{ check: []; apply: [] }>()
const checking = computed(() => props.checkPending || props.checkStatus === 'checking')
const statusText = computed(() => {
  if (checking.value) return t('questSchemaInfo.checking')
  switch (props.checkStatus) {
    case 'latest': return t('questSchemaInfo.latest')
    case 'available': return t('questSchemaInfo.available')
    case 'partial': return t('questSchemaInfo.partial')
    case 'older': return t('questSchemaInfo.older')
    case 'error': return t('questSchemaInfo.checkError')
    default: return ''
  }
})

function formatDate(value: string): string {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return value

  // JST等は出さない
  const timeZoneName = undefined; // 'short'
  return new Intl.DateTimeFormat(language.value === 'ko' ? 'ko-KR' : 'ja-JP', {
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    timeZoneName
  }).format(date)
}
const updatedAtText = computed(() => props.meta ? formatDate(props.meta.updatedAt) : '')
</script>

<template>
  <section class="option-section" :aria-label="t('questSchemaInfo.title')">
    <div class="section-title">{{ t('questSchemaInfo.title') }}</div>
    <div class="option-row-description">{{ t('questSchemaInfo.description') }}</div>
    <p v-if="errorMessage" class="quest-schema-error" role="alert">{{ errorMessage }}</p>
    <dl class="quest-schema-info">
        <dt class="option-row-description" :title="meta ? t('questSchemaInfo.schemaVersion', [meta.schemaVersion]) : undefined">{{ t('questSchemaInfo.revision') }}</dt>
        <dd class="option-row-title quest-schema-revision">
          <span>{{ meta?.revision ?? t('questSchemaInfo.notFetched') }}</span>
          <span
            v-if="statusText" class="quest-schema-check-status" :class="{ 'is-latest': checkStatus === 'latest' && !checking }" role="status"
            :title="checkStatus === 'latest' ? t('questSchemaInfo.latestDescription') : undefined"
          >{{ statusText }}</span>
        </dd>
        <dt class="option-row-description">{{ t('questSchemaInfo.updatedAt') }}</dt>
        <dd class="option-row-title">
          <time v-if="meta" :datetime="meta.updatedAt">{{ updatedAtText }}</time>
          <span v-else>{{ t('questSchemaInfo.notFetched') }}</span>
        </dd>
        <dt class="option-row-description">{{ t('questSchemaInfo.lastCheckedAt') }}</dt>
        <dd class="option-row-title">
          <time v-if="lastCheckedAt" :datetime="lastCheckedAt">{{ formatDate(lastCheckedAt) }}</time>
          <span v-else>{{ t('questSchemaInfo.notChecked') }}</span>
        </dd>
    </dl>
    <div v-if="meta?.questInfos?.length" class="quest-schema-contents">
      <div class="option-row-title">{{ t('questSchemaInfo.includedQuests') }}</div>
      <ul :aria-label="t('questSchemaInfo.includedQuestData')">
        <li v-for="(questInfo, index) in meta.questInfos" :key="`${questInfo.no}-${index}`">
          <span class="option-row-description quest-schema-description">{{ questInfo.info }}</span>
        </li>
      </ul>
    </div>
    <div class="quest-schema-check-action">
      <button class="option-path-button" type="button" :disabled="checking" @click="emit('check')">
        {{ checking ? t('questSchemaInfo.checking') : t('questSchemaInfo.checkNow') }}
      </button>
      <button v-if="pendingMeta" class="option-path-button" type="button" :disabled="checking" @click="emit('apply')">{{ t('questSchemaInfo.applyUpdate') }}</button>
    </div>
    <p v-if="pendingMeta" class="option-row-description">{{ t('questSchemaInfo.pendingRevision') }}{{ pendingMeta.revision }}</p>
  </section>
  <section class="option-section" :aria-label="t('questSchemaInfo.checkInterval')">
    <div class="section-title">{{ t('questSchemaInfo.checkInterval') }}</div>
    <label class="option-row option-row-vertical">
      <span>
        <span class="option-row-description">{{ t('questSchemaInfo.intervalDescription') }}</span>
      </span>
      <select v-model.number="checkIntervalHours" :aria-label="t('questSchemaInfo.intervalLabel')" class="quest-schema-control">
        <option :value="0">{{ t('questSchemaInfo.startupOnly') }}</option>
        <option :value="1">{{ t('questSchemaInfo.hourly') }}</option>
        <option :value="3">{{ t('questSchemaInfo.everyThreeHours') }}</option>
        <option :value="6">{{ t('questSchemaInfo.everySixHours') }}</option>
        <option :value="12">{{ t('questSchemaInfo.everyTwelveHours') }}</option>
      </select>
    </label>
    <label class="option-checkbox">
      <input v-model="checkNotifyOnly" type="checkbox" />
      <span class="option-checkbox-body">
        <span class="option-checkbox-title">{{ t('questSchemaInfo.notifyOnly') }}</span>
        <span class="option-checkbox-description">{{ t('questSchemaInfo.notifyOnlyDescription') }}</span>
      </span>
    </label>
  </section>
</template>
