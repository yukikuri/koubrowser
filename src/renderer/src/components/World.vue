<script setup lang="ts">
import { gameText, t } from '../i18n'

import { ref, computed, onMounted, onUnmounted } from 'vue'
import { ApiCallback, ApiMapAreaType } from '@common/kcs'
import { Api } from '@common/kcsapi'
import Areas from '@renderer/components/Areas.vue'
import { svdata } from '@renderer/store/svdata'
import * as mapInfoStore from '@renderer/store/mapinfo'
import LockImage from '@renderer/assets/img/lock.svg'

type Props = { deckIndex?: number }
withDefaults(defineProps<Props>(), { deckIndex: 0 })

/////////////////////////////////////////////////////////////////////////////////////
// デバッグログ
const DEBUG = 0;

const debug = (...args: unknown[]): void => {
  if (DEBUG) console.debug("[World]", ...args);
};

/////////////////////////////////////////////////////////////////////////////////////
//
const eventAreaId = computed<number>(() => svdata.mstMapareaType(ApiMapAreaType.event)?.api_id ?? 0)

/////////////////////////////////////////////////////////////////////////////////////
//
const getBattleTabIndex = (): number => {
  if (!svdata.inMap) return 0
  const map_start = svdata.mapStart
  if (!map_start) return 0

  const indexs = [1, 2, 3, 7, 4, 5, 6]
  if (svdata.inEvent) indexs.push(eventAreaId.value)
  const i = indexs.findIndex((el) => el === map_start.api_maparea_id)
  if (i === -1) {
    return 0
  }
  return i;
}

const index = ref(getBattleTabIndex())
let cb_map_start = 0

const onMapStart = (): void => {
  selectBattleTab()
}

const selectBattleTab = (): void => {
  if (!svdata.inMap) return
  const map_start = svdata.mapStart
  if (!map_start) return

  const indexs = [1, 2, 3, 7, 4, 5, 6]
  if (svdata.inEvent) indexs.push(eventAreaId.value)
  const i = indexs.findIndex((el) => el === map_start.api_maparea_id)
  if (i !== -1) index.value = i
  debug('world selectBattleTab set index:', index.value)
}

const onChange = (valueNew: number): void => {
  // debug log if needed
  debug('world tab changed', 'old world:', index.value, 'new world:', valueNew)
}

const inEvent = (): boolean => {
  return svdata.inEvent
}

const isWorldBattle = (areaId: number): boolean => {
  debug('call is world', areaId, svdata.inMap, svdata.mapStart?.api_maparea_id)
  if (!svdata.inMap) return false
  return svdata.mapStart?.api_maparea_id === areaId
}

const getTabClass = (areaId: number): object => {
  return {
    'world-tab': true,
    'is-battle': isWorldBattle(areaId)
  }
}

const classWorld1 = computed((): object => {
  return getTabClass(1)
})

const classWorld2 = computed((): object => {
  return getTabClass(2)
})

const classWorld3 = computed((): object => {
  return getTabClass(3)
})

const classWorld4 = computed((): object => {
  return getTabClass(4)
})

const classWorld5 = computed((): object => {
  return getTabClass(5)
})

const classWorld6 = computed((): object => {
  return getTabClass(6)
})

const classWorld7 = computed((): object => {
  return getTabClass(7)
})

const classWorldEvent = computed((): object => {
  return {
    'is-battle': isWorldBattle(svdata.mstMapareaType(ApiMapAreaType.event)?.api_id ?? 0),
    'is-event': true
  }
})

const getEventName = (): string => {
  const name = svdata.mstMapareaType(ApiMapAreaType.event)?.api_name ?? '????'
  return gameText(name).replace('反撃！', '反撃！\n')
}

const eventName = computed<string>(() => getEventName())

onMounted(() => {
  debug('world mounted')
  cb_map_start = ApiCallback.set([Api.REQ_MAP_START, () => onMapStart()])
})

onUnmounted(() => {
  ApiCallback.unset(cb_map_start)
})

function isWorldLocked(id: number): boolean {
  const mapinfos = svdata.mapinfos.length > 0 ? svdata.mapinfos : mapInfoStore.mapInfo.api_map_info
  return !mapinfos.some((el) => el.api_id === id)
}

const worldsLocked = computed(() => ({
  2: isWorldLocked(21),
  3: isWorldLocked(31),
  4: isWorldLocked(41),
  5: isWorldLocked(51),
  6: isWorldLocked(61),
  7: isWorldLocked(71)
}))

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
      <b-tab-item :header-class="classWorld1">
        <template #header>
          <img class="world-img" :title="t('world.area1')" src="../assets/img/world/world1.png" />
        </template>
        <Areas v-if="index === 0" :area-id="1" :deck-index="deckIndex" :single-row="true" />
      </b-tab-item>
      <b-tab-item :header-class="classWorld2" :disabled="worldsLocked[2]">
        <template #header>
          <LockImage v-if="worldsLocked[2]" />
          <img class="world-img" :title="t('world.area2')" src="../assets/img/world/world2.png" />
        </template>
        <Areas v-if="index === 1" :area-id="2" :deck-index="deckIndex" :single-row="true" />
      </b-tab-item>
      <b-tab-item :header-class="classWorld3" :disabled="worldsLocked[3]">
        <template #header>
          <LockImage v-if="worldsLocked[3]" />
          <img class="world-img" :title="t('world.area3')" src="../assets/img/world/world3.png" />
        </template>
        <Areas v-if="index === 2" :area-id="3" :deck-index="deckIndex" :single-row="true" />
      </b-tab-item>
      <b-tab-item :header-class="classWorld7" :disabled="worldsLocked[7]">
        <template #header>
          <LockImage v-if="worldsLocked[7]" />
          <img class="world-img" :title="t('world.area7')" src="../assets/img/world/world7.png" />
        </template>
        <Areas v-if="index === 3" :area-id="7" :deck-index="deckIndex" :single-row="true" />
      </b-tab-item>
      <b-tab-item :header-class="classWorld4" :disabled="worldsLocked[4]">
        <template #header>
          <LockImage v-if="worldsLocked[4]" />
          <img class="world-img" :title="t('world.area4')" src="../assets/img/world/world4.png" />
        </template>
        <Areas v-if="index === 4" :area-id="4" :deck-index="deckIndex" :single-row="true" />
      </b-tab-item>
      <b-tab-item :header-class="classWorld5" :disabled="worldsLocked[5]">
        <template #header>
          <LockImage v-if="worldsLocked[5]" />
          <img class="world-img" :title="t('world.area5')" src="../assets/img/world/world5.png" />
        </template>
        <Areas v-if="index === 5" :area-id="5" :deck-index="deckIndex" :single-row="true" />
      </b-tab-item>
      <b-tab-item :header-class="classWorld6" :disabled="worldsLocked[6]">
        <template #header>
          <LockImage v-if="worldsLocked[6]" />
          <img class="world-img" :title="t('world.area6')" src="../assets/img/world/world6.png" />
        </template>
        <Areas v-if="index === 6" :area-id="6" :deck-index="deckIndex" :single-row="true" />
      </b-tab-item>
      <b-tab-item v-if="inEvent()" :header-class="classWorldEvent">
        <template #header>
          <span class="world-event" :title="eventName">{{ eventName }}</span>
        </template>
        <Areas
          v-if="index === 7"
          :area-id="eventAreaId"
          :deck-index="deckIndex"
          :single-row="true"
        />
      </b-tab-item>
    </b-tabs>
  </div>
</template>