<script setup lang="ts">
import { t } from '../i18n'

import ShipList from '@renderer/components/ShipList.vue'
import SlotitemList from '@renderer/components/SlotitemList.vue'
import ItemList from '@renderer/components/ItemList.vue'
import { ShipItemsTabUIState as us } from '@renderer/store/ui_state'
const index = us.tabIndex

function onTabChange(valueNew: number): void {
  console.log('ship items index updated:', 'old:', index.value, 'new:',valueNew);

  const tabName = us.getTabName(valueNew)
  if (tabName) {
    us.saveTabName(tabName)
  }
}

</script>
<template>
  <div class="ship-items-root">
    <b-tabs 
      v-model="index" 
      type="is-toggle" size="is-small" class="ship-items-tabs" expanded 
      destroy-on-hide
      @update:model-value="onTabChange"
    >
      <b-tab-item :label="t('shipItems.ships')">
        <ShipList />
      </b-tab-item>
      <b-tab-item :label="t('shipItems.equipment')">
        <SlotitemList />
      </b-tab-item>
      <b-tab-item :label="t('shipItems.items')">
        <ItemList />
      </b-tab-item>
    </b-tabs>
  </div>
</template>