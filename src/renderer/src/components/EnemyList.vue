<script setup lang="ts">
import { gameText, shipText, t } from '../i18n'

import { svdata } from '@renderer/store/svdata'
import { MinMax, MaxMin } from '@common/type'
import { KcsUtil, ShipInfo, HoseiType, HoseiConst, ApiDeckPort, deckShipCount } from '@common/kcs'
import { RUtil, EnemyInfo, EShipInfo } from '@renderer/util'
import { EnemyEtc } from '@common/enemy_etc'
import { computed } from 'vue'

interface Dmgs {
  [key: number]: Dmg
}
interface ShipInfoDmg extends ShipInfo {
  readonly dmgs: Dmgs
}
interface _RemodelInfo {
  readonly fire: number
  readonly armor: number
  readonly tor: number
  readonly asw: number
  readonly ev: number
  readonly hit: number
}
interface DmgInfo {
  dmg: MinMax
  hit: number
  hosei: HoseiType[]
}
interface Dmg {
  readonly hougeki: DmgInfo | undefined
  readonly raigeki: DmgInfo | undefined
  readonly taisen: DmgInfo | undefined
}

const mmArmor = (armor: number): MaxMin => [armor * 1.3 - 0.6, armor * 0.7]

const bullRate = (ship: ShipInfo): number => {
  const rate = ship.api.api_bull / ship.mst.api_bull_max
  if (rate >= 0.5) return 1.0
  return rate * 2
}

const rateDmg = (d: number, hp: number, min: boolean): number => {
  if (d >= 1.0) return d
  const dmg = hp * (min ? 0.06 : 0.14)
  return dmg < 1.0 ? 1.0 : dmg
}

type capDmgLimit = 220 | 180 | 360 | 170
const HIT_MAX = 97.0

const capDmg = (fire: number, cap: capDmgLimit): number =>
  fire <= cap ? fire : Math.floor(cap + Math.sqrt(fire - cap))
const capHit = (hit: number): number => (hit > HIT_MAX ? HIT_MAX : Math.floor(hit))

const calcFire = (ship: ShipInfo, e: EShipInfo): DmgInfo => {
  const mm = mmArmor(e.status.api_souk)
  const hosei = KcsUtil.shipFireHosei(ship, e.status.api_stype)
  const hoseiRate = hosei.length ? HoseiConst[hosei[0]] : 1.0
  const fire = capDmg(KcsUtil.shipFire(ship), 220) * hoseiRate
  const fireHit = KcsUtil.shipHit(ship)
  const brate = bullRate(ship)
  return {
    dmg: mm.map((v, i) => Math.floor(rateDmg((fire - v) * brate, e.status.api_taik, i === 0))),
    hit: capHit(fireHit.hit - e.status.api_kaih),
    hosei
  } as DmgInfo
}

const calcTor = (ship: ShipInfo, e: EShipInfo): DmgInfo => {
  const mm = mmArmor(e.status.api_souk)
  const tor = capDmg(KcsUtil.shipTor(ship), 180)
  const torHit = KcsUtil.shipTorHit(ship)
  const brate = bullRate(ship)
  return {
    dmg: mm.map((v, i) => Math.floor(rateDmg((tor - v) * brate, e.status.api_taik, i === 0))),
    hit: capHit(torHit.hit - e.status.api_kaih),
    hosei: []
  } as DmgInfo
}

const calcAsw = (ship: ShipInfo, e: EShipInfo): DmgInfo => {
  const mm = mmArmor(e.status.api_souk)
  const asw = capDmg(KcsUtil.shipAsw(ship), 170)
  const hit = KcsUtil.shipAswHit(ship)
  const brate = bullRate(ship)
  return {
    dmg: mm.map((v, i) => Math.floor(rateDmg((asw - v) * brate, e.status.api_taik, i === 0))),
    hit: capHit(hit.hit - e.status.api_kaih),
    hosei: []
  } as DmgInfo
}

const calcDmg = (ship: ShipInfo, e: EShipInfo): Dmgs[number] => {
  const attackable = KcsUtil.shipAttackable(ship, e.status.api_stype)
  return {
    hougeki: attackable.fire ? calcFire(ship, e) : undefined,
    raigeki: attackable.tor ? calcTor(ship, e) : undefined,
    taisen: attackable.asw ? calcAsw(ship, e) : undefined
  } as Dmg
}

const shipDmgs = (ship: ShipInfo, ids: number[]): Dmgs =>
  ids.reduce<Dmgs>((acc, id) => {
    if (!acc[id]) {
      const enemy = RUtil.eshipInfo(id)
      if (enemy) acc[id] = calcDmg(ship, enemy)
    }
    return acc
  }, {})

const NaNtoString = (v: number): string => (isNaN(v) ? '?' : v.toString())

interface EShipSlot {
  type_img: string
  title: string
  onslot: string
}
interface EShip {
  info: EShipInfo
  bannerImg: string
  position: string
  slots: EShipSlot[]
}

const eshipSlots = (enemy: EnemyEtc): EShipSlot[] => {
  const hasOnSlot = enemy.api_seiku > 0
  const msts = RUtil.eshipMstSlots(enemy)
  return msts.reduce<EShipSlot[]>((acc, el, index) => {
    acc.push({
      type_img: RUtil.slotTypeImgMst(el),
      title: gameText(el.api_name),
      onslot: hasOnSlot ? enemy.api_onslot[index].toString() : ''
    })
    return acc
  }, [])
}

const props = withDefaults(defineProps<{ info: EnemyInfo; deckIndex?: number }>(), {
  deckIndex: 0
})
const deck = computed<ApiDeckPort>(() => svdata.deckPorts[props.deckIndex!])

function fireText(ship: ShipInfoDmg, id_enemy: number, index: number): number {
  return ship.dmgs[id_enemy]!.hougeki!.dmg[index]
}
function torText(ship: ShipInfoDmg, id_enemy: number, index: number): number {
  return ship.dmgs[id_enemy]!.raigeki!.dmg[index]
}
function aswText(ship: ShipInfoDmg, id_enemy: number, index: number): number {
  return ship.dmgs[id_enemy]!.taisen!.dmg[index]
}
function fireHitText(ship: ShipInfoDmg, id_enemy: number): string {
  const hougeki = ship.dmgs[id_enemy]!.hougeki!
  return NaNtoString(hougeki.hit)
}
function torHitText(ship: ShipInfoDmg, id_enemy: number): string {
  const raigeki = ship.dmgs[id_enemy]!.raigeki!
  return NaNtoString(raigeki.hit)
}
function aswHitText(ship: ShipInfoDmg, id_enemy: number): string {
  const taisen = ship.dmgs[id_enemy]!.taisen!
  return NaNtoString(taisen.hit)
}

function isFireAttach(ship: ShipInfoDmg, id_enemy: number): boolean {
  const dmg = ship.dmgs[id_enemy]
  return !!(dmg && dmg.hougeki)
}
function isTorAttach(ship: ShipInfoDmg, id_enemy: number): boolean {
  const dmg = ship.dmgs[id_enemy]
  return !!(dmg && dmg.raigeki)
}
function isAswAttach(ship: ShipInfoDmg, id_enemy: number): boolean {
  const dmg = ship.dmgs[id_enemy]
  return !!(dmg && dmg.taisen)
}
function isFireHitMax(ship: ShipInfoDmg, id_enemy: number): boolean {
  return ship.dmgs[id_enemy]!.hougeki!.hit === HIT_MAX
}
function isTorHitMax(ship: ShipInfoDmg, id_enemy: number): boolean {
  return ship.dmgs[id_enemy]!.raigeki!.hit === HIT_MAX
}
function isAswHitMax(ship: ShipInfoDmg, id_enemy: number): boolean {
  return ship.dmgs[id_enemy]!.taisen!.hit === HIT_MAX
}

function fireIconClass(ship: ShipInfoDmg, id_enemy: number): object {
  if (ship.dmgs[id_enemy]!.hougeki!.hosei.length) return { apshell: true }
  return { 'fire-a': true }
}

const eships = computed<EShip[]>(() =>
  RUtil.eshipInfos(props.info.enemy, true).map((info, index) => ({
    info,
    bannerImg: info.status.api_id !== 0 ? eshipBanner(info) : '',
    position: index < 3 ? 'is-right' : 'is-left',
    slots: eshipSlots(info.status)
  }))
)

const ships = computed<ShipInfoDmg[]>(() => {
  const deckPort = deck.value
  const shipCount = deckShipCount(deckPort.api_ship)

  // 遊撃部隊の場合は3隻までの表示に制限する
  const shipIds = shipCount >= 7 ? deckPort.api_ship.slice(0, 3) : deckPort.api_ship
  const list = svdata.shipInfoSps(shipIds)
  return list.map(
    (ship) => ({ ...ship, dmgs: shipDmgs(ship, props.info.enemy) }) as ShipInfoDmg
  )
})

function _eshipTitle(info: EShipInfo): string {
  let ret = `${info.status.api_id}: ${shipText(info.status.api_name)}`
  if (info.status.api_id) {
    ret += t('enemyList.hp', [info.status.api_taik])
    ret += t('enemyList.evasion', [info.status.api_kaih])
  }
  return ret
}

function eshipBanner(info: EShipInfo): string {
  return RUtil.eshipBannerImg(info.status.api_id)
}
function stype(ship: ShipInfo): string {
  return gameText(svdata.mstStypeFromSafe(ship.mst))
}
function shipName(ship: ShipInfo): string {
  return shipText(ship.mst.api_name)
}
const currentDeckName = computed<string>(() => gameText(deck.value.api_name ?? ''))
function hpClassesTT(ship: ShipInfo): object {
  return RUtil.hpClassesTT(ship.api)
}
</script>

<template>
  <div class="enemy-list">
    <section>
      <b-table
        :data="ships"
        :bordered="false"
        :striped="false"
        :narrowed="false"
        :hoverable="false"
        :mobile-cards="false"
      >
        <b-table-column label="" centered header-class="enemy-col0" cell-class="cell-name">
          <template #header="{}"> </template>
          <template #default="columnProps">
            <div :class="hpClassesTT(columnProps.row)">
              <div class="stype">{{ stype(columnProps.row) }}</div>
              <div class="name">{{ shipName(columnProps.row) }}</div>
            </div>
          </template>
        </b-table-column>

        <b-table-column
          v-for="(eship, index) in eships" :key="index"
          centered
          :label="eship.info.status.api_id.toString()"
          header-class="enemy-col"
        >
          <template #header="{}">
            <div class="enemy-cell">
              <div v-if="eship.info.status.api_id !== 0">
                <b-tooltip
                  :position="eship.position"
                  :always0="index === 0"
                  multilined
                  :square="true"
                  :animated="false"
                  class="enemy-tip"
                >
                  <template #content>
                    <div>
                      <div class="tip-name">
                        <span>ID:{{ eship.info.status.api_id }}&nbsp;</span
                        >{{ shipText(eship.info.status.api_name)
                        }}<span
                          v-if="eship.info.status.api_yomi !== '-'"
                          :class="eship.info.status.api_yomi"
                        >
                          {{ eship.info.status.api_yomi }}</span
                        >
                      </div>
                      <div class="tip-content">
                        <div class="status-col1">
                          <img :src="eship.bannerImg" class="enemy-img" />
                          <div class="enemy-slots">
                            <span
                              v-for="(slot, slotIndex) in eship.slots" :key="slotIndex"
                              class="slot-img"
                            >
                              <img
                                v-if="slot !== undefined"
                                class="type-img"
                                :src="slot.type_img"
                                :title="gameText(slot.title)"
                              />
                              <span v-if="slot.onslot" class="onslot">{{ slot.onslot }}</span>
                            </span>
                          </div>
                        </div>
                        <div>
                          <div class="status-col2">
                            <span class="s-icon heart-a2">{{ eship.info.status_txt.api_taik }}</span>
                            <span class="s-icon armor">{{ eship.info.status_txt.api_souk }}</span>
                            <span class="s-icon fire">{{ eship.info.status_txt.api_houg }}</span>
                            <span class="s-icon tor">{{ eship.info.status_txt.api_raig }}</span>
                            <span class="s-icon aa">{{ eship.info.status_txt.api_tyku }}</span>
                            <span class="s-icon ev">{{ eship.info.status_txt.api_kaih }}</span>
                            <span class="s-icon luck">{{ eship.info.status_txt.api_luck }}</span>
                            <span class="s-icon seiku">{{ eship.info.status_txt.api_seiku }}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </template>
                  <div class="enemy-cell-content">
                    <img class="enemy-banner" :src="eship.bannerImg" />
                    <div class="enemy-status">
                      <span class="s-icon xxsmall heart-a2">{{ eship.info.status_txt.api_taik }}</span>
                      <span class="s-icon xxsmall armor">{{ eship.info.status_txt.api_souk }}</span>
                      <span class="s-icon xxsmall ev">{{ eship.info.status_txt.api_kaih }}</span>
                    </div>
                  </div>
                </b-tooltip>
              </div>
            </div>
          </template>
          <template #default="columnProps">
            <div v-if="columnProps.column.label > 0" class="enemy-dmg">
              <div v-if="isFireAttach(columnProps.row, columnProps.column.label)">
                <span class="s-icon small" :class="fireIconClass(columnProps.row, columnProps.column.label)"
                  >{{ fireText(columnProps.row, columnProps.column.label, 0) }}<span class="small-mod">～</span
                  >{{ fireText(columnProps.row, columnProps.column.label, 1) }}</span
                >
                <span
                  class="s-icon xxsmall hit"
                  :class="{ 'state-plus': isFireHitMax(columnProps.row, columnProps.column.label) }"
                  >{{ fireHitText(columnProps.row, columnProps.column.label) }}%</span
                >
              </div>
              <div v-if="isTorAttach(columnProps.row, columnProps.column.label)">
                <span class="s-icon small tor-a"
                  >{{ torText(columnProps.row, columnProps.column.label, 0) }}<span class="small-mod">～</span
                  >{{ torText(columnProps.row, columnProps.column.label, 1) }}</span
                >
                <span
                  class="s-icon xxsmall hit"
                  :class="{ 'state-plus': isTorHitMax(columnProps.row, columnProps.column.label) }"
                  >{{ torHitText(columnProps.row, columnProps.column.label) }}%</span
                >
              </div>
              <div v-if="isAswAttach(columnProps.row, columnProps.column.label)">
                <span class="s-icon small asw-a"
                  >{{ aswText(columnProps.row, columnProps.column.label, 0) }}<span class="small-mod">～</span
                  >{{ aswText(columnProps.row, columnProps.column.label, 1) }}</span
                >
                <span
                  class="s-icon xxsmall hit"
                  :class="{ 'state-plus': isAswHitMax(columnProps.row, columnProps.column.label) }"
                  >{{ aswHitText(columnProps.row, columnProps.column.label) }}%</span
                >
              </div>
            </div>
          </template>
        </b-table-column>

        <template #footer>
          <div class="has-text-right enemy-list-deck">
            {{ currentDeckName }}
          </div>
        </template>
      </b-table>
    </section>
  </div>
</template>