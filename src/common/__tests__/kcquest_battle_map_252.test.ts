import { describe, expect, it } from 'vitest'
import { getQuestStuff, type QuestBattleMapDeck } from '@common/kcquest'
import { QuestKey, QuestType } from '@common/kcquest_types'
import { SvData, createSvDataRaw, type ApiShip, type MstShip } from '@common/kcs'

function quest(): QuestBattleMapDeck {
  const result = getQuestStuff(252)
  if (!result || result.questType !== QuestType.battleMapDeck) {
    throw new Error('Missing battleMapDeck quest: 252')
  }
  return result
}

function matches(masterIds: number[]): boolean {
  const raw = createSvDataRaw()
  // Include the remodel chain so the real shipMstIds helper is exercised.
  const remodels = [[23, 82], [82, 151], [151, 593], [593, 954], [954, 593], [149, 591], [591, 0]]
  raw.apiData.api_mst_ship.push(...remodels.map(([id, after]) => ({
    api_id: id,
    api_aftershipid: String(after),
  }) as MstShip))
  raw.apiData.api_ship.push(...masterIds.map((id, index) => ({
    api_id: index + 1,
    api_ship_id: id,
  }) as ApiShip))
  const ids = masterIds.map((_id, index) => index + 1)
  return quest().isDeckMatch(new SvData(raw), [...ids, ...Array<number>(6 - ids.length).fill(-1)])
}

describe('quest 252', () => {
  it('registers 5-1 S rank once with matching map and counter lengths', () => {
    const stuff = quest()
    expect(stuff.maps).toEqual([[5, 1, 'S']])
    expect(stuff.max).toEqual([1])
    expect(stuff.maps).toHaveLength(stuff.max.length)
    expect(stuff.key).toBe(QuestKey.infer)
  })

  it.each([151, 593, 954])('accepts Haruna remodel %i as flagship or escort', (id) => {
    expect(matches([id, 149])).toBe(true)
    expect(matches([149, id])).toBe(true)
  })

  it.each([23, 82])('rejects Haruna before kai ni: %i', (id) => {
    expect(matches([id, 149])).toBe(false)
    expect(matches([149, id])).toBe(false)
  })

  it('rejects a fleet without Haruna and an empty fleet', () => {
    expect(matches([149, 591])).toBe(false)
    expect(matches([])).toBe(false)
  })
})
