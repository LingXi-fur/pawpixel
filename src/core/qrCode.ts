/**
 * Zero-dependency ISO/IEC 18004 QR Code encoder (Versions 1–5, ECC Level L, Byte mode).
 * Supports UTF-8 payloads up to 106 bytes with automatic version & optimal mask selection.
 */

interface QrVersionSpec {
  version: number
  size: number
  dataCodewords: number
  ecCodewords: number
  alignCenters: number[]
}

const VERSION_SPECS: QrVersionSpec[] = [
  { version: 1, size: 21, dataCodewords: 19, ecCodewords: 7, alignCenters: [] },
  { version: 2, size: 25, dataCodewords: 34, ecCodewords: 10, alignCenters: [6, 18] },
  { version: 3, size: 29, dataCodewords: 55, ecCodewords: 15, alignCenters: [6, 22] },
  { version: 4, size: 33, dataCodewords: 80, ecCodewords: 20, alignCenters: [6, 26] },
  { version: 5, size: 37, dataCodewords: 108, ecCodewords: 26, alignCenters: [6, 30] },
]

// GF(256) tables with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
const GF_EXP = new Uint8Array(512)
const GF_LOG = new Uint8Array(256)
{
  let x = 1
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x
    GF_LOG[x] = i
    x <<= 1
    if (x & 0x100) x ^= 0x11d
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255]
  }
}

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0
  return GF_EXP[GF_LOG[a] + GF_LOG[b]]
}

function rsComputeRemainder(data: Uint8Array, ecLen: number): Uint8Array {
  // Generator polynomial: prod_{i=0..ecLen-1} (x - alpha^i)
  let gen = new Uint8Array([1])
  for (let i = 0; i < ecLen; i++) {
    const next = new Uint8Array(gen.length + 1)
    const root = GF_EXP[i]
    for (let j = 0; j < gen.length; j++) {
      next[j] ^= gen[j]
      next[j + 1] ^= gfMul(gen[j], root)
    }
    gen = next
  }

  const rem = new Uint8Array(ecLen)
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0]
    rem.copyWithin(0, 1)
    rem[ecLen - 1] = 0
    for (let j = 0; j < ecLen; j++) {
      rem[j] ^= gfMul(gen[j + 1], factor)
    }
  }
  return rem
}

function evaluateMaskPenalty(grid: boolean[][]): number {
  const n = grid.length
  let penalty = 0

  // Rule 1: 5+ consecutive same-color modules in row or col
  for (let r = 0; r < n; r++) {
    let runColor = grid[r][0]
    let runLen = 1
    for (let c = 1; c < n; c++) {
      if (grid[r][c] === runColor) {
        runLen++
        if (runLen === 5) penalty += 3
        else if (runLen > 5) penalty += 1
      } else {
        runColor = grid[r][c]
        runLen = 1
      }
    }
  }
  for (let c = 0; c < n; c++) {
    let runColor = grid[0][c]
    let runLen = 1
    for (let r = 1; r < n; r++) {
      if (grid[r][c] === runColor) {
        runLen++
        if (runLen === 5) penalty += 3
        else if (runLen > 5) penalty += 1
      } else {
        runColor = grid[r][c]
        runLen = 1
      }
    }
  }

  // Rule 2: 2x2 same-color blocks
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = grid[r][c]
      if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
        penalty += 3
      }
    }
  }

  // Rule 4: Dark/light balance
  let dark = 0
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (grid[r][c]) dark++
    }
  }
  const ratio = Math.abs((dark * 100) / (n * n) - 50)
  penalty += Math.floor(ratio / 5) * 10
  return penalty
}

function maskPredicate(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0
    case 1:
      return r % 2 === 0
    case 2:
      return c % 3 === 0
    case 3:
      return (r + c) % 3 === 0
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0
    default:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
  }
}

function drawFormatBits(grid: boolean[][], mask: number): void {
  const n = grid.length
  // ECC Level L = 0b01
  const data = (0b01 << 3) | (mask & 7)
  let rem = data
  for (let i = 0; i < 10; i++) {
    rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
  }
  const bits = ((data << 10) | rem) ^ 0x5412

  // Copy 1 (around top-left finder)
  for (let i = 0; i <= 5; i++) grid[i][8] = ((bits >>> i) & 1) !== 0
  grid[7][8] = ((bits >>> 6) & 1) !== 0
  grid[8][8] = ((bits >>> 7) & 1) !== 0
  grid[8][7] = ((bits >>> 8) & 1) !== 0
  for (let i = 9; i < 15; i++) grid[8][14 - i] = ((bits >>> i) & 1) !== 0

  // Copy 2 (top-right and bottom-left)
  for (let i = 0; i < 8; i++) grid[8][n - 1 - i] = ((bits >>> i) & 1) !== 0
  for (let i = 8; i < 15; i++) grid[n - 15 + i][8] = ((bits >>> i) & 1) !== 0
  // Fixed dark module
  grid[n - 8][8] = true
}

export interface QrMatrix {
  version: number
  size: number
  modules: boolean[][]
}

export function encodeQrCode(text: string): QrMatrix {
  const bytes = new TextEncoder().encode(text)
  const spec = VERSION_SPECS.find((v) => bytes.length <= v.dataCodewords - 2)
  if (!spec) {
    throw new Error(`QR payload too long (${bytes.length} bytes, max 106)`)
  }

  // Build bit buffer: Mode(0100) + Length(8b) + Data + Terminator + Pad
  const bits: number[] = []
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1)
  }
  pushBits(0b0100, 4)
  pushBits(bytes.length, 8)
  for (const b of bytes) pushBits(b, 8)

  const capBits = spec.dataCodewords * 8
  const termLen = Math.min(4, capBits - bits.length)
  for (let i = 0; i < termLen; i++) bits.push(0)
  while (bits.length % 8 !== 0) bits.push(0)

  const dataCw = new Uint8Array(spec.dataCodewords)
  let cwIdx = 0
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0
    for (let b = 0; b < 8; b++) val = (val << 1) | bits[i + b]
    dataCw[cwIdx++] = val
  }
  const padBytes = [0xec, 0x11]
  for (let p = 0; cwIdx < spec.dataCodewords; p++) {
    dataCw[cwIdx++] = padBytes[p & 1]
  }

  const ecCw = rsComputeRemainder(dataCw, spec.ecCodewords)
  const allCw = new Uint8Array(dataCw.length + ecCw.length)
  allCw.set(dataCw, 0)
  allCw.set(ecCw, dataCw.length)

  const n = spec.size
  const baseGrid: boolean[][] = Array.from({ length: n }, () => Array<boolean>(n).fill(false))
  const isFunc: boolean[][] = Array.from({ length: n }, () => Array<boolean>(n).fill(false))

  const setFunc = (r: number, c: number, dark: boolean) => {
    if (r < 0 || r >= n || c < 0 || c >= n) return
    baseGrid[r][c] = dark
    isFunc[r][c] = true
  }

  // Finder patterns + 1-module quiet separator
  const finders: [number, number][] = [
    [0, 0],
    [0, n - 7],
    [n - 7, 0],
  ]
  for (const [r0, c0] of finders) {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6
        const dark =
          inBox &&
          (dr === 0 ||
            dr === 6 ||
            dc === 0 ||
            dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4))
        setFunc(r0 + dr, c0 + dc, dark)
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    setFunc(6, i, i % 2 === 0)
    setFunc(i, 6, i % 2 === 0)
  }

  // Alignment patterns
  for (const ar of spec.alignCenters) {
    for (const ac of spec.alignCenters) {
      if (isFunc[ar][ac]) continue
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          setFunc(ar + dr, ac + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1)
        }
      }
    }
  }

  // Reserve format info cells & dark module
  for (let i = 0; i <= 8; i++) {
    if (!isFunc[i][8]) setFunc(i, 8, false)
    if (!isFunc[8][i]) setFunc(8, i, false)
  }
  for (let i = n - 8; i < n; i++) {
    if (!isFunc[8][i]) setFunc(8, i, false)
    if (!isFunc[i][8]) setFunc(i, 8, false)
  }
  setFunc(n - 8, 8, true)

  // Place data & ECC bits in standard 2-column zigzag
  let bitIdx = 0
  const totalBits = allCw.length * 8
  let upward = true
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let vert = 0; vert < n; vert++) {
      const r = upward ? n - 1 - vert : vert
      for (let j = 0; j < 2; j++) {
        const c = right - j
        if (!isFunc[r][c]) {
          let dark = false
          if (bitIdx < totalBits) {
            dark = ((allCw[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) !== 0
          }
          baseGrid[r][c] = dark
          bitIdx++
        }
      }
    }
    upward = !upward
  }

  // Evaluate all 8 masks and keep lowest penalty
  let bestMask = 0
  let bestScore = Infinity
  let bestGrid: boolean[][] = baseGrid

  for (let mask = 0; mask < 8; mask++) {
    const candidate = baseGrid.map((row, r) =>
      row.map((val, c) => (!isFunc[r][c] && maskPredicate(mask, r, c) ? !val : val)),
    )
    drawFormatBits(candidate, mask)
    const score = evaluateMaskPenalty(candidate)
    if (score < bestScore) {
      bestScore = score
      bestMask = mask
      bestGrid = candidate
    }
  }
  void bestMask

  return { version: spec.version, size: n, modules: bestGrid }
}

/**
 * Draw a crisp scannable QR code badge with rounded white card & quiet zone onto Canvas 2D.
 */
export function drawQrBadgeOnCanvas(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  boxSize: number,
  fg = '#0F172A',
  bg = '#FFFFFF',
): void {
  const qr = encodeQrCode(text)
  const quiet = 3
  const totalMods = qr.size + quiet * 2
  const cell = Math.max(2, Math.floor(boxSize / totalMods))
  const drawSize = cell * totalMods
  const padX = Math.floor((boxSize - drawSize) / 2)
  const padY = Math.floor((boxSize - drawSize) / 2)

  ctx.save()
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.roundRect(x, y, boxSize, boxSize, 14)
  ctx.fill()

  ctx.fillStyle = fg
  for (let r = 0; r < qr.size; r++) {
    for (let c = 0; c < qr.size; c++) {
      if (qr.modules[r][c]) {
        ctx.fillRect(x + padX + (c + quiet) * cell, y + padY + (r + quiet) * cell, cell, cell)
      }
    }
  }
  ctx.restore()
}
