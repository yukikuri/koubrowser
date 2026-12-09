<script setup lang="ts">
import { gameText, t } from '../i18n'

import { ref, computed, onMounted, onUnmounted } from 'vue'
import DropAreas from '@renderer/components/DropAreas.vue'
import { EventName, eventNames } from '@common/area_name'

const index = ref(0)
const selectedAreaId = ref(0)

const onChange = (valueNew: number): void => {
  // debug log if needed
  console.log('world tab changed', 'old world:', index.value, 'new world:', valueNew)
  if (valueNew !== 7) {
    eventSelected(0);
    selectedAreaId.value = 0;
  }
}

onMounted(() => {
  console.log('world mounted')
})

onUnmounted(() => {
})

interface EventAreaDropDownItem extends EventName {
  isSelected?: boolean
}

const eventDropdownItems: EventAreaDropDownItem[] = [...eventNames.toReversed()];

function eventSelected(areaId: number): void {
  console.log('event area selected:', areaId)
  const oldSelected = eventDropdownItems.find(item => item.isSelected);
  if (oldSelected) {
    oldSelected.isSelected = false;
  }

  if (areaId) {
    const newSelected = eventDropdownItems.find(item => item.areaId === areaId);
    if (newSelected) {
      newSelected.isSelected = true;
      selectedAreaId.value = newSelected.areaId;
    }
    index.value = 7;
  }
}

const selectedEventPeriod = computed((): string => {
  const selected = eventDropdownItems.find(item => selectedAreaId.value === item.areaId);
  if (selected) {
    return selected.periodName;
  } else {
    return '';
  }
});

const selectedEventTitle = computed((): string => {
  const selected = eventDropdownItems.find(item => selectedAreaId.value === item.areaId);
  if (selected) {
    return selected.title;
  } else {
    return t('dropWorld.selectEventArea');
  }
});

</script>

<template>
  <div class="world-root">
    <b-tabs
      v-model="index"
      type="is-toggle"
      size="is-small"
      expanded
      class="world-tabs"
      @update:model-value="onChange"
    >
      <b-tab-item>
        <template #header>
          <img class="world-img" :title="t('dropWorld.area1')" src="../assets/img/world/world1.png" />
        </template>
        <DropAreas v-if="index === 0" :area-id="1" />
      </b-tab-item>
      <b-tab-item>
        <template #header>
          <img class="world-img" :title="t('dropWorld.area2')" src="../assets/img/world/world2.png" />
        </template>
        <DropAreas v-if="index === 1" :area-id="2" />
      </b-tab-item>
      <b-tab-item>
        <template #header>
          <img class="world-img" :title="t('dropWorld.area3')" src="../assets/img/world/world3.png" />
        </template>
        <DropAreas v-if="index === 2" :area-id="3" />
      </b-tab-item>
      <b-tab-item>
        <template #header>
          <img class="world-img" :title="t('dropWorld.area7')" src="../assets/img/world/world7.png" />
        </template>
        <DropAreas v-if="index === 3" :area-id="7" />
      </b-tab-item>
      <b-tab-item>
        <template #header>
          <img class="world-img" :title="t('dropWorld.area4')" src="../assets/img/world/world4.png" />
        </template>
        <DropAreas v-if="index === 4" :area-id="4" />
      </b-tab-item>
      <b-tab-item>
        <template #header>
          <img class="world-img" :title="t('dropWorld.area5')" src="../assets/img/world/world5.png" />
        </template>
        <DropAreas v-if="index === 5" :area-id="5" />
      </b-tab-item>
      <b-tab-item>
        <template #header>
          <img class="world-img" :title="t('dropWorld.area6')" src="../assets/img/world/world6.png" />
        </template>
        <DropAreas v-if="index === 6" :area-id="6" />
      </b-tab-item>
      <b-tab-item header-class="is-event-tab">
        <DropAreas
          v-if="index === 7"
          :key="selectedAreaId"
          :area-id="selectedAreaId"
        />
      </b-tab-item>
    </b-tabs>
    <div class="event-select-dropdown" :class="{ 'is-selected': index===7}">
      <!-- todo fix warning dropdown item selected
      https://w3c.github.io/aria/#aria-hidden -->
      <b-dropdown
        @change="eventSelected">
          <template #trigger="{ active }">
            <div class="trigger" :class="{ 'active' : active }">
              <div class="name-parts">
                <span class="event-period-name">{{ selectedEventPeriod }}</span>
                <span class="event-title">{{ selectedEventTitle }}</span>
              </div>
              <div class="chevron-parts">
                <b-icon pack="fa" icon="chevron-down"/>
              </div>
            </div>
          </template>
          <b-dropdown-item 
            v-for="(item, eventIndex) in eventDropdownItems" :key="eventIndex" 
            :value="item.areaId"><span 
              class="event-period-name">{{ gameText(item.periodName) }}</span><span
              class="event-title">{{ gameText(item.title) }}</span></b-dropdown-item>
      </b-dropdown>
    </div>
  </div>
</template>