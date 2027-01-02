import { describe, expect, it } from 'vitest'
import {
  BEAD_CATALOG,
  countMatchedBeads,
  estimateCraftDimensionsCm,
  formatBeadShoppingList,
  matchNearestBead,
  snapFrameToBeadPalette,
} from '../beadCatalog'
import { STARTER_TEMPLATES } from '../pixelCore'

describe('beadCatalog (CIE Lab Mard/Artkal matching)', () => {
  it('matches exact and near Furry colors to real Mard & Artkal bead codes', () => {
    expect(BEAD_CATALOG.length).toBeGreaterThanOrEqual(40)

    const blackMard = matchNearestBead('#18181B', 'mard')
    expect(blackMard.code).toBe('H7')
    expect(blackMard.deltaE).toBe(0)

    const blackArtkal = matchNearestBead('#141418', 'artkal')
    expect(blackArtkal.code).toBe('S13')
    expect(blackArtkal.deltaE).toBeLessThan(4)

    const skyMard = matchNearestBead('#38BDF8', 'mard')
    expect(skyMard.code).toBe('C3')
  })

  it('snaps arbitrary noisy photo colors into clean craftable bead shades & preserves transparency', () => {
    const noisy = ['', '#19191C', '#17171A', '#FFFFFF', '#FEFEFD']
    const snapped = snapFrameToBeadPalette(noisy, 'mard')
    expect(snapped[0]).toBe('')
    expect(snapped[1]).toBe('#18181B')
    expect(snapped[2]).toBe('#18181B')
    expect(snapped[3]).toBe('#FFFFFF')
    expect(snapped[4]).toBe('#FFFFFF')

    const counted = countMatchedBeads(snapped, 'mard')
    expect(counted.length).toBe(2)
    expect(counted[0].count).toBe(2)
  })

  it('formats shopping list with physical dimensions and merged code counts', () => {
    const entries = countMatchedBeads(['#18181B', '#19191C', '#38BDF8'], 'mard')
    const list = formatBeadShoppingList(entries, 'mard', 16)
    expect(list).toContain('Mard 融合豆')
    expect(list).toContain('4.2×4.2cm')
    expect(list).toContain('H7 (纯黑) × 2 颗')
    expect(list).toContain('C3 (晴空蓝) × 1 颗')

    expect(estimateCraftDimensionsCm(24)).toEqual({ miniCm: '6.2', stdCm: '12.0' })
  })

  it('includes all 8 animated starter templates including lop bunny, red panda, snow leopard and shiba', () => {
    expect(STARTER_TEMPLATES.length).toBe(8)
    for (const tpl of STARTER_TEMPLATES) {
      expect(tpl.frames.length).toBe(2)
      expect(tpl.frames[0].length).toBe(256)
      expect(tpl.frames[1].length).toBe(256)
    }
  })
})
