import { describe, expect, it } from 'vitest'
import { countMatchedBeads } from '../beadCatalog'
import { planSupplies, suppliesText, suppliesCsv } from '../supply'
import { encodeProjectToToken, decodeProjectFromToken } from '../pixelCore'
import { gifPalette } from '../exporters'

const colors = Array.from({length:1024},(_,i) => '#' + i.toString(16).padStart(6,'0').toUpperCase())

describe('purchase planning', () => {
  it('aggregates matches before rounding reserve and subtracts stock once', () => {
    const entries = countMatchedBeads(['','#18181B','#19191C','#38BDF8'],'mard')
    const rows = planSupplies(entries,'mard',3,10,new Map([['mard:H7',5],['mard:C3',8]]))
    expect(rows[0]).toMatchObject({code:'H7', count:2, needed:7, stock:5, missing:2})
    expect(rows[1]).toMatchObject({code:'C3', count:1, needed:4, stock:8, missing:0})
    expect(suppliesText(rows,'mard',16,3,10)).not.toContain('C3')
    expect(suppliesCsv(rows,'mard',3,10)).toContain('2,3,10,7,5,2')
  })
  it('keeps custom codes unique for a full frame and uses HEX for inventory', () => {
    const rows = countMatchedBeads(colors,'simple')
    expect(new Set(rows.map(r=>r.code)).size).toBe(1024)
    expect(rows[36].code).toBe('AA')
    const stock = new Map([['simple:#000000',5]])
    expect(planSupplies(rows,'simple',1,0,stock)[0].stock).toBe(5)
    expect(planSupplies(rows.reverse(),'simple',1,0,stock)[1023].stock).toBe(5)
  })
  it('round trips v2 even when 33 or 69 is repeated and accepts legacy files', () => {
    const noisy = { size:32 as const, fps:8, frames:[colors, Array(1024).fill(colors[32]),Array(1024).fill(colors[68])] }
    expect(decodeProjectFromToken(encodeProjectToToken(noisy))).toEqual(noisy)
    const legacy = {s:16,f:4,p:colors.slice(0,33),d:['x.xx2.0x253']}
    expect(decodeProjectFromToken(btoa(JSON.stringify(legacy)))?.frames[0].slice(0,3)).toEqual(Array(3).fill(colors[32]))
    expect(decodeProjectFromToken(btoa(JSON.stringify({...legacy,p:['nope']})))).toBeNull()
    expect(decodeProjectFromToken(btoa(JSON.stringify({...legacy,d:['0x255']})))).toBeNull()
  })
  it('never turns excess colors transparent in a GIF', () => {
    const {map,palette} = gifPalette([colors,['',colors[400]]])
    expect(palette).toHaveLength(255)
    expect(map.size).toBe(1024)
    expect(map.has('')).toBe(false)
    expect([...map.values()].every(v=>v>=1&&v<=255)).toBe(true)
  })
})
