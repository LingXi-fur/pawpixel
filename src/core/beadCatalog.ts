import type { PixelFrame } from './pixelCore'

export type BeadBrand = 'mard' | 'artkal' | 'simple'

export interface BeadSwatch {
  mard: string
  artkal: string
  name: string
  hex: string
}

export interface MatchedBeadEntry {
  hex: string
  count: number
  code: string
  beadName: string
  matchedHex: string
  deltaE: number
}

/**
 * Curated 44-shade domestic craft bead palette (Mard Fusion & Artkal S series)
 * covering neutrals, fur browns/oranges, pastel pinks, sky/cobalt blues, mint/greens,
 * purples & golds frequently used in Furry fursona pixel art.
 */
export const BEAD_CATALOG: BeadSwatch[] = [
  // Neutrals (H)
  { mard: 'H1', artkal: 'S01', name: '纯白', hex: '#FFFFFF' },
  { mard: 'H2', artkal: 'S91', name: '奶白', hex: '#F4F6FA' },
  { mard: 'H3', artkal: 'S08', name: '浅灰', hex: '#CBD5E1' },
  { mard: 'H4', artkal: 'S07', name: '中灰', hex: '#94A3B8' },
  { mard: 'H5', artkal: 'S44', name: '深灰', hex: '#475569' },
  { mard: 'H6', artkal: 'S45', name: '炭灰', hex: '#27272A' },
  { mard: 'H7', artkal: 'S13', name: '纯黑', hex: '#18181B' },
  // Yellows & Creams (A)
  { mard: 'A1', artkal: 'S59', name: '奶油米', hex: '#FFF5E1' },
  { mard: 'A2', artkal: 'S30', name: '浅鹅黄', hex: '#FEF08A' },
  { mard: 'A3', artkal: 'S03', name: '柠檬黄', hex: '#FDE047' },
  { mard: 'A4', artkal: 'S22', name: '向日葵黄', hex: '#FACC15' },
  { mard: 'A5', artkal: 'S21', name: '琥珀金', hex: '#F59E0B' },
  { mard: 'A6', artkal: 'S04', name: '蜜橘橙', hex: '#FB923C' },
  { mard: 'A7', artkal: 'S35', name: '狐狸橙', hex: '#EA580C' },
  // Browns & Fur Tones (G)
  { mard: 'G1', artkal: 'S29', name: '浅肉肤', hex: '#FDE6CC' },
  { mard: 'G2', artkal: 'S57', name: '杏仁米', hex: '#FDBA74' },
  { mard: 'G3', artkal: 'S58', name: '奶茶棕', hex: '#D4A373' },
  { mard: 'G4', artkal: 'S39', name: '赤狐焦糖', hex: '#D46028' },
  { mard: 'G5', artkal: 'S19', name: '柴犬棕', hex: '#9A5A32' },
  { mard: 'G6', artkal: 'S12', name: '巧克力棕', hex: '#6B3E26' },
  { mard: 'G7', artkal: 'S43', name: '深咖啡', hex: '#3E2723' },
  // Reds & Pinks (E / F)
  { mard: 'E1', artkal: 'S28', name: '樱花粉', hex: '#FBCFE8' },
  { mard: 'E2', artkal: 'S17', name: '肉垫粉', hex: '#F9A8D4' },
  { mard: 'E3', artkal: 'S40', name: '甜心粉', hex: '#F472B6' },
  { mard: 'E4', artkal: 'S06', name: '桃玫红', hex: '#EC4899' },
  { mard: 'E5', artkal: 'S26', name: '珊瑚粉', hex: '#FB7185' },
  { mard: 'F1', artkal: 'S05', name: '正大红', hex: '#EF4444' },
  { mard: 'F2', artkal: 'S15', name: '绯红', hex: '#DC2626' },
  { mard: 'F3', artkal: 'S41', name: '酒红', hex: '#881337' },
  // Greens & Mints (B)
  { mard: 'B1', artkal: 'S47', name: '冰薄荷', hex: '#ECFEFF' },
  { mard: 'B2', artkal: 'S48', name: '薄荷青', hex: '#5EEAD4' },
  { mard: 'B3', artkal: 'S23', name: '嫩芽绿', hex: '#86EFAC' },
  { mard: 'B4', artkal: 'S10', name: '翡翠绿', hex: '#10B981' },
  { mard: 'B5', artkal: 'S11', name: '森林绿', hex: '#15803D' },
  { mard: 'B6', artkal: 'S38', name: '松石青', hex: '#14B8A6' },
  // Blues (C)
  { mard: 'C1', artkal: 'S49', name: '冰川蓝', hex: '#BAE6FD' },
  { mard: 'C2', artkal: 'S24', name: '赛博青', hex: '#22D3EE' },
  { mard: 'C3', artkal: 'S09', name: '晴空蓝', hex: '#38BDF8' },
  { mard: 'C4', artkal: 'S33', name: '宝石蓝', hex: '#2563EB' },
  { mard: 'C5', artkal: 'S18', name: '深海蓝', hex: '#1E3A8A' },
  // Purples (D)
  { mard: 'D1', artkal: 'S50', name: '丁香紫', hex: '#DDD6FE' },
  { mard: 'D2', artkal: 'S25', name: '星云紫', hex: '#C084FC' },
  { mard: 'D3', artkal: 'S16', name: '电光紫', hex: '#8B5CF6' },
  { mard: 'D4', artkal: 'S36', name: '暗夜紫', hex: '#581C87' },
]

interface LabColor {
  l: number
  a: number
  b: number
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace(/^#/, '')
  const n = parseInt(clean.length === 6 ? clean : '000000', 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function rgbToLab(r: number, g: number, b: number): LabColor {
  const lin = (c: number) => {
    const v = c / 255
    return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  }
  const rl = lin(r)
  const gl = lin(g)
  const bl = lin(b)

  const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047
  const y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.072175) / 1.0
  const z = (rl * 0.0193339 + gl * 0.119192 + bl * 0.9503041) / 1.08883

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const fx = f(x)
  const fy = f(y)
  const fz = f(z)
  return { l: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) }
}

const CATALOG_LAB: Array<{ swatch: BeadSwatch; lab: LabColor }> = BEAD_CATALOG.map((swatch) => {
  const [r, g, b] = hexToRgb(swatch.hex)
  return { swatch, lab: rgbToLab(r, g, b) }
})

export function matchNearestBead(
  hex: string,
  brand: Exclude<BeadBrand, 'simple'> = 'mard',
): { code: string; name: string; hex: string; deltaE: number } {
  const [r, g, b] = hexToRgb(hex)
  const target = rgbToLab(r, g, b)

  let best = CATALOG_LAB[0]
  let bestDist = Infinity
  for (const item of CATALOG_LAB) {
    const dl = target.l - item.lab.l
    const da = target.a - item.lab.a
    const db = target.b - item.lab.b
    const d = Math.sqrt(dl * dl + da * da + db * db)
    if (d < bestDist) {
      bestDist = d
      best = item
    }
  }
  return {
    code: brand === 'artkal' ? best.swatch.artkal : best.swatch.mard,
    name: best.swatch.name,
    hex: best.swatch.hex,
    deltaE: Math.round(bestDist * 10) / 10,
  }
}

/**
 * Count frame pixels and assign either real Mard / Artkal codes (merging same matched code if snapped)
 * or compact A-Z labels.
 */
export function countMatchedBeads(frame: PixelFrame, brand: BeadBrand = 'mard'): MatchedBeadEntry[] {
  const map = new Map<string, number>()
  for (const hex of frame) {
    if (!hex) continue
    map.set(hex.toUpperCase(), (map.get(hex.toUpperCase()) ?? 0) + 1)
  }

  const sorted = Array.from(map.entries()).sort((a, b) => b[1] - a[1])
  if (brand === 'simple') {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
    return sorted.map(([hex, count], idx) => ({
      hex,
      count,
      code: letters[idx % letters.length],
      beadName: hex,
      matchedHex: hex,
      deltaE: 0,
    }))
  }

  return sorted.map(([hex, count]) => {
    const m = matchNearestBead(hex, brand)
    return {
      hex,
      count,
      code: m.code,
      beadName: m.name,
      matchedHex: m.hex,
      deltaE: m.deltaE,
    }
  })
}

/**
 * Snap every non-transparent pixel in a frame to its nearest real Mard/Artkal bead hex color!
 * Ideal after Photo-to-Pixel conversion to eliminate messy uncraftable intermediate shades.
 */
export function snapFrameToBeadPalette(
  frame: PixelFrame,
  brand: Exclude<BeadBrand, 'simple'> = 'mard',
): PixelFrame {
  const cache = new Map<string, string>()
  return frame.map((hex) => {
    if (!hex) return ''
    const up = hex.toUpperCase()
    let snapped = cache.get(up)
    if (!snapped) {
      snapped = matchNearestBead(up, brand).hex
      cache.set(up, snapped)
    }
    return snapped
  })
}

export function estimateCraftDimensionsCm(size: number): { miniCm: string; stdCm: string } {
  return {
    miniCm: ((size * 2.6) / 10).toFixed(1),
    stdCm: ((size * 5.0) / 10).toFixed(1),
  }
}

export function formatBeadShoppingList(
  entries: MatchedBeadEntry[],
  brand: BeadBrand,
  size: number,
): string {
  const total = entries.reduce((sum, e) => sum + e.count, 0)
  const dims = estimateCraftDimensionsCm(size)
  const brandLabel =
    brand === 'mard' ? 'Mard 融合豆' : brand === 'artkal' ? 'Artkal S 系列' : '自定义色号'

  // Merge duplicate bead codes when multiple custom shades map to the same craft bead
  const merged = new Map<string, { code: string; name: string; count: number }>()
  for (const e of entries) {
    const prev = merged.get(e.code)
    if (prev) prev.count += e.count
    else merged.set(e.code, { code: e.code, name: e.beadName, count: e.count })
  }
  const mergedList = Array.from(merged.values()).sort((a, b) => b.count - a.count)

  const lines = [
    `🧿 PawPixel 拼豆采购清单（${brandLabel} · ${size}×${size} 格）`,
    `📐 成品尺寸预估：2.6mm 迷你豆约 ${dims.miniCm}×${dims.miniCm}cm / 5mm 标准豆约 ${dims.stdCm}×${dims.stdCm}cm`,
    `📦 总计：${total} 颗豆 / ${mergedList.length} 种色号`,
    ...mergedList.map((m) => `- ${m.code} (${m.name}) × ${m.count} 颗`),
    `✨ 由 PawPixel 生成：https://lingxi-fur.github.io/pawpixel/`,
  ]
  return lines.join('\n')
}
