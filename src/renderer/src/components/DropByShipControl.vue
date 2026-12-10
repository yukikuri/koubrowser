<script setup lang="ts">
import { shipText, t } from '../i18n'

import { ApiShipType, ApiShipTypeHojoClasses, ApiShipTypeJyujyunClasses, ApiShipTypeKaiboukanClasses, ApiShipTypeKeijyunClasses, ApiShipTypeKuboClasses, ApiShipTypeKutikukanClasses, ApiShipTypeSenkanClasses, ApiShipTypeSensuikanClasses, MstShip, MstShipIdBeginEnemy } from '@common/kcs';
import { svdata } from '@renderer/store/svdata';
import { onMounted, onUnmounted, computed, ref, toRaw, nextTick } from 'vue';
import ShipBanner from '@renderer/components/ShipBanner.vue';
import { DropByShipTabUIState as us } from '@renderer/store/ui_state'

const tabIndex = us.tabIndex
const el = ref<HTMLElement | null>(null);
let selectedId = 0;

// -----------------------------------------------------------------
//
withDefaults(
  defineProps<{
    selectedShipId?: number
  }>(),
  {
    selectedShipId: 0,
  }
)

const emit = defineEmits<{
  (e: 'update:selectedShipId', v: number): void
}>()

// -----------------------------------------------------------------
//
interface TabInfo {
  name: string;
  types: ApiShipType[];
}
const tabNames = computed<TabInfo[]>(() => [
  { name: t('dropByShipControl.battleshipClass'), types: ApiShipTypeSenkanClasses },
  { name: t('dropByShipControl.aircraftCarrier'), types: ApiShipTypeKuboClasses },
  { name: t('dropByShipControl.heavyCruiserClass'), types: ApiShipTypeJyujyunClasses },
  { name: t('dropByShipControl.lightCruiserClass'), types: ApiShipTypeKeijyunClasses },
  { name: t('dropByShipControl.destroyer'), types: ApiShipTypeKutikukanClasses },
  { name: t('dropByShipControl.coastalDefenseShip'), types: ApiShipTypeKaiboukanClasses },
  { name: t('dropByShipControl.submarine'), types: ApiShipTypeSensuikanClasses },
  { name: t('dropByShipControl.auxiliaryShips'), types: ApiShipTypeHojoClasses },
]);

// -----------------------------------------------------------------
//
const dropShips = ref<MstShip[]>([])
function initShipRMap(): void {
  // ドロップ艦の抽出
  interface RMapInfo {
    afters: MstShip[]
  }
  const shipRInfos : RMapInfo[] = []
  const msts = toRaw(svdata.mstShips).filter(mst => {
    // 敵は除外
    if (mst.api_id >= MstShipIdBeginEnemy) {
      return false;
    }
    return true;
  }).sort((a, b) => {
    return a.api_sort_id - b.api_sort_id;
  });

  for (const mst of msts) {
    let mstAfterId = parseInt(mst.api_aftershipid);
    const finded = shipRInfos.find((rinfo) => {
      return rinfo.afters.find((after) => {
        const afterid = parseInt(after.api_aftershipid)
        return afterid === mst.api_id || 
        after.api_id === mstAfterId
      })
    })
    if (finded) {
      // 登録済み
    } else {
      // 新規登録
      // 改装順をたどり、最初の艦をドロップ艦とする

      const afters: MstShip[] = [];

      const findMstByAfterId =(api_id: number): MstShip | undefined => {
        const idStr = api_id.toString();
        return msts.find((m) => {
          return m.api_aftershipid === idStr;
        });
      }

      // find first
      let preMst = findMstByAfterId(mst.api_id);
      if (preMst) {
        const checkIds: number[] = [];
        checkIds.push(preMst.api_id);
        while(preMst) {
          const prepre = findMstByAfterId(preMst.api_id);
          if (prepre && ! checkIds.includes(prepre.api_id)) {
            checkIds.push(prepre.api_id);
            preMst = prepre;
          } else {
            break;
          }
        }
      } else {
        preMst = mst;
      }

      let nextMst : MstShip | undefined = preMst;
      while(nextMst) {
        afters.push(nextMst);
        mstAfterId = parseInt(nextMst.api_aftershipid);
        if (afters.find((m) => m.api_id === mstAfterId)) {
          // 無限ループ防止
          break;
        }
        nextMst =  mstAfterId ? msts.find((m) => {
          return m.api_id === mstAfterId;
        }) : undefined
      }

      if (afters.length) {
        shipRInfos.push({afters});
      }
    }
  }

  // 改装前の艦をドロップ艦として登録
  const dropShipsLocal: MstShip[] = []
  shipRInfos.forEach((rinfo) => {
    dropShipsLocal.push(rinfo.afters[0]);
  })
  dropShips.value = dropShipsLocal;
}

// -----------------------------------------------------------------
//
interface ShipInfo {
  mst: MstShip
}

const shipsByType = computed(() : ShipInfo[] => {
  console.log('shipsByType computed. tabIndex:', tabIndex.value);

  const msts = dropShips.value
  const ret: ShipInfo[] = [];
  const tab = tabNames.value[tabIndex.value];
  for (const mst of msts) {
    if (tab.types.indexOf(mst.api_stype) >= 0) {
      ret.push({mst});
    }
  }
  return ret;
})

onMounted(() => {
  console.log('DropByShipControl mounted');
});

onUnmounted(() => {
  console.log('DropByShipControl unmounted');
}); 

const setSelectedStyle = (id: number, selected: boolean): void => {
  const selector = '#ship-selector-' + id;
  const elSelected = el.value?.querySelector(selector);
  const selectedClassName = 'is-selected';
  if (elSelected) {
    if (selected) {
      elSelected.classList.add(selectedClassName);
      console.log('added selected class to', id);
    } else {
      elSelected.classList.remove(selectedClassName);
      console.log('removed selected class from', id);
    }
  }
}

function selectShipChanged(id: number): void {
  if (selectedId === id) {
   return;
  }
  if (selectedId > 0) {
    setSelectedStyle(selectedId, false);
  }
  selectedId = id;
  if (selectedId > 0) {
    setSelectedStyle(selectedId, true);
  }
}

function shipSelected(mst_id: number): void {
  console.log('ship selected:', mst_id, !!el.value);
  selectShipChanged(mst_id);
  emit('update:selectedShipId', mst_id);
}

function onTabChange(valueNew: number): void {
  console.log('ship type tab changed:', valueNew, 'selectedId:', selectedId);
  nextTick(() => {
    if (selectedId > 0) {
      setSelectedStyle(selectedId, true);
    }
  });

  // 
  const tabName = us.getTabName(valueNew)
  if (tabName) {
    us.saveTabName(tabName)
  }
}

// -----------------------------------------------------------------
// initialize
(() => {
  initShipRMap();
  console.log('dropShips count:', dropShips.value.length);
})();

// -----------------------------------------------------------------
// ref elem
</script>
<template>
  <section ref="el" class="ship-select-control">
    <b-tabs 
      v-model="tabIndex" 
      type="is-toggle" 
      size="is-small" 
      class="ship-type-tabs" 
      :animated="false" destroy-on-hide
      expanded 
      @update:model-value="onTabChange"
    >
      <b-tab-item 
        v-for="(tab, tabNameIndex) in tabNames" :key="tabNameIndex"
        :label="tab.name"
      >
        <div class="ship-selector-container">
          <span v-for="(ship) in shipsByType" :key="ship.mst.api_id">
            <span 
              :id="'ship-selector-'+ship.mst.api_id"
              class="ship-selector"
              :title="ship.mst.api_id.toString() + ' ' + shipText(ship.mst.api_name)"
              @click="shipSelected(ship.mst.api_id)"
            ><ShipBanner 
              :mst-id="ship.mst.api_id" /><span 
              class="ship-name">{{ shipText(ship.mst.api_name) }}</span></span>
          </span>
        </div>
      </b-tab-item>
    </b-tabs>
  </section>
</template>
