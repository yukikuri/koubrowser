import { t } from '@renderer/i18n'
import { ref } from 'vue'

export const questSchemaUpdateAvailable = ref(false)
export const questSchemaApplying = ref(false)
export const questSchemaApplyError = ref<string | null>(null)

export async function applyQuestSchemaUpdate(): Promise<void> {
  if (questSchemaApplying.value || !questSchemaUpdateAvailable.value) return
  questSchemaApplying.value = true
  questSchemaApplyError.value = null
  try {
    const result = await window.api.applyQuestSchema()
    if (result.questSchemaCheckStatus === 'error') {
      questSchemaApplyError.value = result.questSchemaError ?? t('questSchemaUpdate.applyFailed')
    }
    // 更新通知の表示・解除はmainからの状態通知に従う。
  } catch {
    questSchemaApplyError.value = t('questSchemaUpdate.retryApply')
  } finally {
    questSchemaApplying.value = false
  }
}
