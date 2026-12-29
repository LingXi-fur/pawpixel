export type PixelFrame = string[] // length = size * size; '' = transparent, '#RRGGBB' = color

export interface PixelProjectState {
  size: 16 | 24 | 32
  fps: number
  frames: PixelFrame[]
}

export interface BeadCountEntry {
  hex: string
  count: number
  code: string
}

export const FURRY_SWATCH_PALETTE: string[] = [
  '#18181B', '#3F3F46', '#94A3B8', '#F4F6FA',
  '#FFF5E1', '#F59E0B', '#D46028', '#9A5A32',
  '#EF4444', '#EC4899', '#F9A8D4', '#FDE047',
  '#10B981', '#5EEAD4', '#38BDF8', '#2563EB',
  '#8B5CF6', '#C084FC',
]

export function createEmptyFrame(size: number): PixelFrame {
  return new Array<string>(size * size).fill('')
}

export function cloneFrame(frame: PixelFrame): PixelFrame {
  return [...frame]
}

export function paintPixel(
  frame: PixelFrame,
  size: number,
  x: number,
  y: number,
  color: string,
  mirrorX = false,
): boolean {
  if (x < 0 || y < 0 || x >= size || y >= size) return false
  let changed = false
  const idx = y * size + x
  if (frame[idx] !== color) {
    frame[idx] = color
    changed = true
  }
  if (mirrorX) {
    const mx = size - 1 - x
    const mIdx = y * size + mx
    if (frame[mIdx] !== color) {
      frame[mIdx] = color
      changed = true
    }
  }
  return changed
}

/**
 * Stack-safe iterative BFS flood fill with optional horizontal symmetry mirror.
 */
export function floodFill(
  frame: PixelFrame,
  size: number,
  startX: number,
  startY: number,
  fillColor: string,
  mirrorX = false,
): boolean {
  if (startX < 0 || startY < 0 || startX >= size || startY >= size) return false
  const runSingle = (sx: number, sy: number): boolean => {
    const target = frame[sy * size + sx]
    if (target === fillColor) return false
    const queue: Array<[number, number]> = [[sx, sy]]
    const visited = new Uint8Array(size * size)
    visited[sy * size + sx] = 1
    while (queue.length > 0) {
      const [cx, cy] = queue.pop()!
      frame[cy * size + cx] = fillColor
      const dirs: Array<[number, number]> = [
        [cx + 1, cy],
        [cx - 1, cy],
        [cx, cy + 1],
        [cx, cy - 1],
      ]
      for (const [nx, ny] of dirs) {
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue
        const ni = ny * size + nx
        if (!visited[ni] && frame[ni] === target) {
          visited[ni] = 1
          queue.push([nx, ny])
        }
      }
    }
    return true
  }

  const changedA = runSingle(startX, startY)
  const changedB = mirrorX ? runSingle(size - 1 - startX, startY) : false
  return changedA || changedB
}

/**
 * 1-click recolor: swap every pixel matching `oldHex` to `newHex` across a frame!
 */
export function replaceColorInFrame(
  frame: PixelFrame,
  oldHex: string,
  newHex: string,
): number {
  if (!oldHex || oldHex === newHex) return 0
  let count = 0
  for (let i = 0; i < frame.length; i++) {
    if (frame[i] === oldHex) {
      frame[i] = newHex
      count++
    }
  }
  return count
}

/**
 * Resize a pixel frame cleanly using nearest-neighbor scaling.
 */
export function resizeFrameNearest(
  frame: PixelFrame,
  oldSize: number,
  newSize: number,
): PixelFrame {
  if (oldSize === newSize) return cloneFrame(frame)
  const out = createEmptyFrame(newSize)
  for (let y = 0; y < newSize; y++) {
    const sy = Math.min(oldSize - 1, Math.floor((y * oldSize) / newSize))
    for (let x = 0; x < newSize; x++) {
      const sx = Math.min(oldSize - 1, Math.floor((x * oldSize) / newSize))
      out[y * newSize + x] = frame[sy * oldSize + sx]
    }
  }
  return out
}

/**
 * Convert an arbitrary RGBA photo/ref image buffer into a crisp editable PixelFrame.
 */
export function quantizeRgbaToFrame(
  rgba: Uint8ClampedArray,
  imgW: number,
  imgH: number,
  targetSize: number,
): PixelFrame {
  const out = createEmptyFrame(targetSize)
  const side = Math.min(imgW, imgH)
  const offX = Math.floor((imgW - side) / 2)
  const offY = Math.floor((imgH - side) / 2)

  for (let y = 0; y < targetSize; y++) {
    for (let x = 0; x < targetSize; x++) {
      const sx = Math.min(imgW - 1, offX + Math.floor(((x + 0.5) * side) / targetSize))
      const sy = Math.min(imgH - 1, offY + Math.floor(((y + 0.5) * side) / targetSize))
      const idx = (sy * imgW + sx) * 4
      if (rgba[idx + 3] < 120) continue
      // Light 5-bit quantization keeps palette clean and GIF-friendly
      const r = Math.min(255, Math.round(rgba[idx] / 16) * 16)
      const g = Math.min(255, Math.round(rgba[idx + 1] / 16) * 16)
      const b = Math.min(255, Math.round(rgba[idx + 2] / 16) * 16)
      out[y * targetSize + x] =
        '#' +
        [r, g, b]
          .map((v) => v.toString(16).padStart(2, '0'))
          .join('')
          .toUpperCase()
    }
  }
  return out
}

export function customBeadCode(index: number) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  let code = ''
  for (let i = index; i >= 0; i = Math.floor(i / alphabet.length) - 1) {
    code = alphabet[i % alphabet.length] + code
  }
  return code
}

/**
 * Count beads/pixels by color for Perler/Mard bead crafting instructions (拼豆材料单).
 */
export function countBeadsByColor(frame: PixelFrame): BeadCountEntry[] {
  const map = new Map<string, number>()
  for (const hex of frame) {
    if (!hex) continue
    map.set(hex, (map.get(hex) ?? 0) + 1)
  }
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([hex, count], idx) => ({
      hex,
      count,
      code: customBeadCode(idx),
    }))
}

function parseAsciiFrame(rows: string[], legend: Record<string, string>): PixelFrame {
  const size = rows.length
  const out = createEmptyFrame(size)
  for (let y = 0; y < size; y++) {
    const r = rows[y]
    for (let x = 0; x < size; x++) {
      const ch = r[x]
      out[y * size + x] = legend[ch] || ''
    }
  }
  return out
}

export interface StarterPixelTemplate {
  id: string
  emoji: string
  zhName: string
  enName: string
  fps: number
  frames: PixelFrame[]
}

const FOX_FRAME_1 = [
  '..K..........K..',
  '.KFK........KFK.',
  '.KFPK......KPFK.',
  '.KFPFK....KFPFK.',
  '.KFFPFKKKKFPFFK.',
  '..KFFFFFFFFFFK..',
  '.KFFFFFFFFFFFFK.',
  '.KFFLFFFFFFRFFK.',
  '.KFFLFFFFFFRFFK.',
  'KFFBPWWKKWWPBFFK',
  '.KFFWWWWWWWWFFK.',
  '..KWWWWKKWWWWK..',
  '...KWWWWWWWWK...',
  '....KKAAAAKK....',
  '...KAAWAAWAAK...',
  '....KKKKKKKK....',
]

const FOX_FRAME_2 = [
  '................',
  '.KK..........KK.',
  '.KFK........KFK.',
  '.KFPK......KPFK.',
  '.KFFPKKKKKKPFFK.',
  '..KFFFFFFFFFFK..',
  '.KFFFFFFFFFFFFK.',
  '.KFFFFFFFFFFFFK.',
  '.KFFKKFFFFKKFFK.',
  'KFFBPWWKKWWPBFFK',
  '.KFFWWWWWWWWFFK.',
  '..KWWWWPPWWWWK..',
  '...KWWWWWWWWK...',
  '....KKAAAAKK....',
  '...KAAWAAWAAK...',
  '....KKKKKKKK....',
]

const DRAGON_FRAME_1 = [
  '...HH......HH...',
  '..KHK......KHK..',
  '..KGHK....KHGK..',
  'KKGGGHKKKKHGGGKK',
  '.KPPGGGGGGGGPPK.',
  '..KGGGGGGGGGGK..',
  '..KGGGGGGGGGGK..',
  '..KGGLGGGGRGGK..',
  '..KGGLGGGGRGGK..',
  '..KGGPWWWWPGGK..',
  '..KGGWWKKWWGGK..',
  '...KWWWWWWWWK...',
  '....KWWKKWWK....',
  '....KKHHHHKK....',
  '...KGGGGGGGGK...',
  '....KKKKKKKK....',
]

const DRAGON_FRAME_2 = [
  '..HH........HH..',
  '..KHK......KHK..',
  '..KGHK....KHGK..',
  'KKGGGHKKKKHGGGKK',
  '.KPPGGGGGGGGPPK.',
  '..KGGGGGGGGGGK..',
  '..KGGGGGGGGGGK..',
  '..KGGGGGGGGGGK..',
  '..KGGKKGGKKGGK..',
  '..KGGPWWWWPGGK..',
  '..KGGWWKKWWGGK..',
  '...KWWWWWWWWK...',
  '....KWWPPWWK....',
  '....KKHHHHKK....',
  '...KGGGGGGGGK...',
  '....KKKKKKKK....',
]

const BUNNY_FRAME_1 = [
  '....KKKKKKKK....',
  '...KFFFFFFFFK...',
  '..KFFFFFFFFFFK..',
  '.KFFKFFFFFFKFFK.',
  'KFPKFFFFFFFFKPFK',
  'KFPKFFLFFRFFKPFK',
  'KFPKFFLFFRFFKPFK',
  'KFPKFBWWWWBFKPFK',
  'KFPKFFWPPWFFKPFK',
  'KFPKKWWWWWWKKPFK',
  '.KPK.KWWWWK.KPK.',
  '.KK..KAAAAK..KK.',
  '....KAAWWAAK....',
  '....KAAAAAAK....',
  '.....KKKKKK.....',
  '................',
]

const BUNNY_FRAME_2 = [
  '................',
  '....KKKKKKKK....',
  '...KFFFFFFFFK...',
  '..KFFFFFFFFFFK..',
  '.KFFKFFFFFFKFFK.',
  'KFPKFFFFFFFFKPFK',
  'KFPKFFKFFKFFKPFK',
  'KFPKFBWWWWBFKPFK',
  'KFPKFFWPPWFFKPFK',
  'KFPKKWWWWWWKKPFK',
  'KFPK.KWWWWK.KPFK',
  '.KK..KAAAAK..KK.',
  '....KAAWWAAK....',
  '....KAAAAAAK....',
  '.....KKKKKK.....',
  '................',
]

const REDPANDA_FRAME_1 = [
  '..KKK......KKK..',
  '.KWWWK....KWWWK.',
  '.KWFFKKKKKKFFWK.',
  '.KFFFFFFFFFFFFK.',
  '.KFFWWFFFFWWFFK.',
  'KFFFWFFFFFFWFFFK',
  'KFFFLFFFFFFRFFFK',
  'KFWFLFFFFFFRFWFK',
  'KWWBWWWKKWWWBWWK',
  '.KWWWWWWWWWWWWK.',
  '..KWWDDKKDDWWK..',
  '...KDDDDDDDDK...',
  '...KDDWWWWDDK...',
  '....KDDDDDDK....',
  '.....KKKKKK.....',
  '................',
]

const REDPANDA_FRAME_2 = [
  '................',
  '..KKK......KKK..',
  '.KWWWK....KWWWK.',
  '.KWFFKKKKKKFFWK.',
  '.KFFFFFFFFFFFFK.',
  '.KFFWWFFFFWWFFK.',
  'KFFFFFFFFFFFFFFK',
  'KFWFKKFFFFKKFWFK',
  'KWWBWWWKKWWWBWWK',
  '.KWWWWWWWWWWWWK.',
  '..KWWDDPPDDWWK..',
  '...KDDDDDDDDK...',
  '...KDDWWWWDDK...',
  '....KDDDDDDK....',
  '.....KKKKKK.....',
  '................',
]

export const STARTER_TEMPLATES: StarterPixelTemplate[] = [
  {
    id: 'arctic-fox',
    emoji: '🦊',
    zhName: '异瞳白茶狐 (眨眼)',
    enName: 'Arctic Fox (Blink)',
    fps: 3,
    frames: [
      parseAsciiFrame(FOX_FRAME_1, {
        K: '#18181B',
        F: '#F4F6FA',
        W: '#FFFFFF',
        P: '#F9A8D4',
        B: '#F472B6',
        L: '#38BDF8',
        R: '#F59E0B',
        A: '#38BDF8',
      }),
      parseAsciiFrame(FOX_FRAME_2, {
        K: '#18181B',
        F: '#F4F6FA',
        W: '#FFFFFF',
        P: '#F9A8D4',
        B: '#F472B6',
        L: '#38BDF8',
        R: '#F59E0B',
        A: '#38BDF8',
      }),
    ],
  },
  {
    id: 'cyber-wolf',
    emoji: '🐺',
    zhName: '赛博星云狼 (眨眼)',
    enName: 'Cyber Wolf (Blink)',
    fps: 3,
    frames: [
      parseAsciiFrame(FOX_FRAME_1, {
        K: '#09090B',
        F: '#475569',
        W: '#CBD5E1',
        P: '#C084FC',
        B: '#8B5CF6',
        L: '#22D3EE',
        R: '#F472B6',
        A: '#8B5CF6',
      }),
      parseAsciiFrame(FOX_FRAME_2, {
        K: '#09090B',
        F: '#475569',
        W: '#CBD5E1',
        P: '#C084FC',
        B: '#8B5CF6',
        L: '#22D3EE',
        R: '#F472B6',
        A: '#8B5CF6',
      }),
    ],
  },
  {
    id: 'ginger-cat',
    emoji: '🐱',
    zhName: '元气橘猫猫 (眨眼)',
    enName: 'Ginger Cat (Blink)',
    fps: 3,
    frames: [
      parseAsciiFrame(FOX_FRAME_1, {
        K: '#27272A',
        F: '#F59E0B',
        W: '#FFF5E1',
        P: '#FDBA74',
        B: '#FB7185',
        L: '#10B981',
        R: '#10B981',
        A: '#EF4444',
      }),
      parseAsciiFrame(FOX_FRAME_2, {
        K: '#27272A',
        F: '#F59E0B',
        W: '#FFF5E1',
        P: '#FDBA74',
        B: '#FB7185',
        L: '#10B981',
        R: '#10B981',
        A: '#EF4444',
      }),
    ],
  },
  {
    id: 'mint-dragon',
    emoji: '🐉',
    zhName: '薄荷小龙 (眨眼)',
    enName: 'Mint Dragon (Blink)',
    fps: 3,
    frames: [
      parseAsciiFrame(DRAGON_FRAME_1, {
        K: '#0F172A',
        G: '#5EEAD4',
        W: '#ECFEFF',
        H: '#F59E0B',
        P: '#FDE047',
        L: '#2563EB',
        R: '#10B981',
      }),
      parseAsciiFrame(DRAGON_FRAME_2, {
        K: '#0F172A',
        G: '#5EEAD4',
        W: '#ECFEFF',
        H: '#F59E0B',
        P: '#FDE047',
        L: '#2563EB',
        R: '#10B981',
      }),
    ],
  },
  {
    id: 'lop-bunny',
    emoji: '🐰',
    zhName: '垂耳奶兔 (晃耳眨眼)',
    enName: 'Lop Bunny (Wiggle)',
    fps: 3,
    frames: [
      parseAsciiFrame(BUNNY_FRAME_1, {
        K: '#27272A',
        F: '#FFF5E1',
        W: '#FFFFFF',
        P: '#F9A8D4',
        B: '#F472B6',
        L: '#EC4899',
        R: '#EC4899',
        A: '#C084FC',
      }),
      parseAsciiFrame(BUNNY_FRAME_2, {
        K: '#27272A',
        F: '#FFF5E1',
        W: '#FFFFFF',
        P: '#F9A8D4',
        B: '#F472B6',
        L: '#EC4899',
        R: '#EC4899',
        A: '#C084FC',
      }),
    ],
  },
  {
    id: 'red-panda',
    emoji: '🐼',
    zhName: '团子小熊猫 (眨眼)',
    enName: 'Red Panda (Blink)',
    fps: 3,
    frames: [
      parseAsciiFrame(REDPANDA_FRAME_1, {
        K: '#18181B',
        F: '#D46028',
        W: '#FFFFFF',
        D: '#3E2723',
        B: '#FB7185',
        L: '#18181B',
        R: '#18181B',
        P: '#F9A8D4',
      }),
      parseAsciiFrame(REDPANDA_FRAME_2, {
        K: '#18181B',
        F: '#D46028',
        W: '#FFFFFF',
        D: '#3E2723',
        B: '#FB7185',
        L: '#18181B',
        R: '#18181B',
        P: '#F9A8D4',
      }),
    ],
  },
]

function rleEncodeIndices(nums: number[]): string {
  if (!nums.length) return ''
  const parts: string[] = []
  let runVal = nums[0]
  let runLen = 1
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] === runVal) {
      runLen++
    } else {
      parts.push(runLen > 1 ? `${runVal.toString(36)}~${runLen}` : runVal.toString(36))
      runVal = nums[i]
      runLen = 1
    }
  }
  parts.push(runLen > 1 ? `${runVal.toString(36)}~${runLen}` : runVal.toString(36))
  return parts.join('.')
}

function rleDecodeIndices(str: string, expectedLen: number, legacy: boolean, colors: number): number[] {
  const out: number[] = []
  const parts = str.split('.')
  if (parts.length > expectedLen) throw new Error('frame too long')
  for (const part of parts) {
    // Old links used x both as a base-36 digit and a separator.
    const parsed = legacy ? /^([a-z0-9]{1,3})x([1-9][0-9]{0,3})$/.exec(part) : null
    const [value, count] = legacy
      ? parsed ? [parsed[1], parsed[2]] : [part, '1']
      : part.split('~')
    if (!/^[a-z0-9]{1,3}$/.test(value) || (!legacy && part.split('~').length > 2)) throw new Error('bad index')
    const idx = parseInt(value, 36)
    const runs = count === undefined ? 1 : Number(count)
    if (idx > colors || !Number.isInteger(runs) || runs < 1 || out.length + runs > expectedLen) throw new Error('bad run')
    for (let i = 0; i < runs; i++) out.push(idx)
  }
  if (out.length !== expectedLen) throw new Error('short frame')
  return out
}

/**
 * Compact RLE-compressed URL-safe project codec so users can share animated pixel art via URL hash!
 */
export function encodeProjectToToken(project: PixelProjectState): string {
  const palette: string[] = []
  const map = new Map<string, number>()
  const encodedFrames = project.frames.slice(0, 8).map((frame) => {
    const nums = frame.map((hex) => {
      if (!hex) return 0
      let idx = map.get(hex)
      if (!idx) {
        palette.push(hex.replace(/^#/, ''))
        idx = palette.length
        map.set(hex, idx)
      }
      return idx
    })
    return rleEncodeIndices(nums)
  })
  const payload = JSON.stringify({
    v: 2,
    s: project.size,
    f: project.fps,
    p: palette,
    d: encodedFrames,
  })
  return btoa(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function decodeProjectFromToken(token: string): PixelProjectState | null {
  try {
    if (!token || token.length > 165000) return null
    const padded = token.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - token.length % 4) % 4)
    const obj = JSON.parse(atob(padded))
    if (obj?.v != null && obj.v !== 2) return null
    const size = obj.s
    if (![16,24,32].includes(size) || !Number.isInteger(obj.f) || obj.f < 1 || obj.f > 12) return null
    if (!Array.isArray(obj.p) || obj.p.length > 8192 || !Array.isArray(obj.d) || !obj.d.length || obj.d.length > 8) return null
    const palette = obj.p.map((c: unknown) => {
      if (typeof c !== 'string' || !/^#?[a-fA-F0-9]{6}$/.test(c)) throw new Error('color')
      return '#' + c.replace(/^#/, '').toUpperCase()
    })
    const frames = obj.d.map((rle: string) => {
      if (typeof rle !== 'string') throw new Error('bad frame')
      const indices = rleDecodeIndices(rle, size * size, obj.v == null, palette.length)
      return indices.map(i => i === 0 ? '' : palette[i-1])
    })
    return { size, fps: obj.f, frames }
  } catch {
    return null
  }
}
