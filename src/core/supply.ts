import { estimateCraftDimensionsCm, type MatchedBeadEntry, type BeadBrand } from './beadCatalog'

export interface SupplyRow {
  code: string
  key: string
  name: string
  hex: string
  count: number
  needed: number
  stock: number
  missing: number
}
export const boundedInt = (n: number, low: number, high: number) =>
  Number.isFinite(n) ? Math.max(low, Math.min(high, Math.trunc(n))) : low

export function planSupplies(beads: MatchedBeadEntry[], brand: BeadBrand,
  copies: number, reserve: number, stock: Map<string, number>): SupplyRow[] {
  const rows = new Map<string, SupplyRow>()
  for (const bead of beads) {
    // Letter labels change with the frame. Track custom colors by HEX instead.
    const key = brand + ':' + (brand === 'simple' ? bead.hex : bead.code)
    const found = rows.get(key)
    if (found) found.count += bead.count
    else rows.set(key, {
      key, code: bead.code, name: bead.beadName, hex: bead.matchedHex, count: bead.count,
      needed: 0, stock: boundedInt(stock.get(key) || 0, 0, 999999), missing: 0,
    })
  }
  for (const row of rows.values()) {
    row.needed = Math.ceil(row.count * boundedInt(copies, 1, 100) * (100 + boundedInt(reserve, 0, 50)) / 100)
    row.missing = Math.max(0, row.needed - row.stock)
  }
  return [...rows.values()].sort((a,b) => b.count - a.count)
}

export function suppliesText(rows: SupplyRow[], brand: BeadBrand, size: number, copies: number, reserve: number) {
  const total = rows.reduce((n,r) => n + r.needed, 0)
  const buy = rows.filter(r => r.missing)
  const dims = estimateCraftDimensionsCm(size)
  return [
    'PawPixel · ' + brand.toUpperCase() + ' · ' + size + '×' + size + ' 格',
    '预计边长 ' + dims.miniCm + ' cm（2.6 mm）或 ' + dims.stdCm + ' cm（5 mm）',
    copies + ' 份 · 余量 ' + reserve + '% · 需 ' + total + ' 颗 · 还缺 ' + buy.reduce((n,r) => n + r.missing, 0) + ' 颗',
    ...(buy.length ? buy.map(r => r.code + ' ' + r.name + ' × ' + r.missing) : ['库存足够，无需补货']),
    '内置近似色，仅供参考。下单前请核对实物色卡。',
  ].join('\n')
}

export function suppliesCsv(rows: SupplyRow[], brand: BeadBrand, copies: number, reserve: number) {
  return '\uFEFF' + [
    '色卡,色号,名称,HEX,每份,份数,余量百分比,需备,已有,还缺',
    ...rows.map(r => [brand.toUpperCase(), r.code, r.name, r.hex, r.count, copies, reserve, r.needed, r.stock, r.missing].join(',')),
  ].join('\r\n') + '\r\n'
}
