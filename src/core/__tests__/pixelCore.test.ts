import { describe, expect, it } from 'vitest'
import { encodeAnimatedGif, upscaleIndexedGrid } from '../gifEncoder'
import {
  buildStudioPixelProject,
  countBeadsByColor,
  createEmptyFrame,
  decodeProjectFromToken,
  decodeStudioToken,
  encodeProjectToToken,
  floodFill,
  paintPixel,
  replaceColorInFrame,
  STARTER_TEMPLATES,
  type StudioSpecies,
} from '../pixelCore'

describe('PawPixel zero-dependency pixel engine & GIF89a encoder', () => {
  it('paints symmetrically when horizontal mirror is enabled and flood-fills regions cleanly', () => {
    const frame = createEmptyFrame(8)
    paintPixel(frame, 8, 1, 2, '#F59E0B', true)
    expect(frame[2 * 8 + 1]).toBe('#F59E0B')
    expect(frame[2 * 8 + 6]).toBe('#F59E0B')

    floodFill(frame, 8, 0, 0, '#38BDF8', false)
    expect(frame[0]).toBe('#38BDF8')
    expect(frame[2 * 8 + 1]).toBe('#F59E0B')

    const replaced = replaceColorInFrame(frame, '#F59E0B', '#EC4899')
    expect(replaced).toBe(2)
    expect(frame[2 * 8 + 6]).toBe('#EC4899')
  })

  it('counts Perler/Mard beads accurately on built-in animated furry templates', () => {
    expect(STARTER_TEMPLATES).toHaveLength(8)
    for (const tpl of STARTER_TEMPLATES) {
      expect(tpl.frames).toHaveLength(2)
      expect(tpl.frames[0]).toHaveLength(256)
      expect(tpl.frames[1]).toHaveLength(256)
    }
    const beads = countBeadsByColor(STARTER_TEMPLATES[0].frames[0])
    expect(beads.length).toBeGreaterThan(4)
    expect(beads[0].count).toBeGreaterThan(10)
    expect(beads[0].code).toBe('A')
  })

  it('decodes Studio handoff tokens for all 6 species with exact heterochromia colors and rejects invalid tokens', () => {
    const toTok = (obj: unknown) => {
      const bytes = new TextEncoder().encode(JSON.stringify(obj))
      let bin = ''
      for (const b of bytes) bin += String.fromCharCode(b)
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
    }
    const allSpecies: StudioSpecies[] = ['dragon', 'fox', 'bunny', 'shiba', 'snowleopard', 'redpanda']
    for (const sp of allSpecies) {
      const tok = toTok({
        n: '凌浠',
        sp,
        c: ['#40c6c6', '#fff7ef', '#1273dd', '#e11d48', '#f37d9f'],
      })
      const spec = decodeStudioToken(tok)
      expect(spec).not.toBeNull()
      expect(spec!.species).toBe(sp)
      expect(spec!.name).toBe('凌浠')
      const proj = buildStudioPixelProject(spec!)
      expect(proj.size).toBe(16)
      expect(proj.frames).toHaveLength(2)
      expect(proj.frames[0]).toContain('#40C6C6')
      expect(proj.frames[0]).toContain('#FFF7EF')
      expect(proj.frames[0]).toContain('#1273DD')
      expect(proj.frames[0]).toContain('#E11D48')
      expect(proj.frames[0]).toContain('#F37D9F')
    }

    expect(decodeStudioToken('invalid!!!')).toBeNull()
    expect(decodeStudioToken(toTok({ sp: 'unicorn', c: ['#111111','#222222','#333333','#444444','#555555'] }))).toBeNull()
    expect(decodeStudioToken(toTok({ sp: 'fox', c: ['#111111','bad','#333333','#444444','#555555'] }))).toBeNull()
  })

  it('compresses and restores multi-frame pixel projects via compact RLE URL tokens', () => {
    const project = {
      size: 16 as const,
      fps: 4,
      frames: STARTER_TEMPLATES[0].frames,
    }
    const token = encodeProjectToToken(project)
    expect(token.length).toBeLessThan(1200)

    const decoded = decodeProjectFromToken(token)
    expect(decoded).not.toBeNull()
    expect(decoded!.size).toBe(16)
    expect(decoded!.fps).toBe(4)
    expect(decoded!.frames).toEqual(project.frames)
    expect(decodeProjectFromToken('broken!!!')).toBeNull()
  })

  it('encodes a structurally valid looping transparent GIF89a binary stream with zero dependencies', () => {
    const raw1 = new Uint8Array([0, 1, 1, 0])
    const raw2 = new Uint8Array([1, 0, 0, 1])
    const up1 = upscaleIndexedGrid(raw1, 2, 4)
    const up2 = upscaleIndexedGrid(raw2, 2, 4)
    expect(up1.length).toBe(64)

    const gif = encodeAnimatedGif(8, 8, ['#F59E0B'], [
      { indices: up1, delayCs: 25 },
      { indices: up2, delayCs: 25 },
    ])

    // Verify GIF89a header, NETSCAPE2.0 loop block, and 0x3B trailer
    const header = String.fromCharCode(...gif.slice(0, 6))
    expect(header).toBe('GIF89a')
    expect(gif[gif.length - 1]).toBe(0x3b)
    const asLatin1 = String.fromCharCode(...gif)
    expect(asLatin1).toContain('NETSCAPE2.0')
  })
})
