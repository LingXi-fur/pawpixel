/**
 * Pure zero-dependency GIF89a Animated GIF Encoder with Transparency & LZW Compression.
 * Optimized for crisp nearest-neighbor pixel art sprites & Furry stickers.
 */

export interface GifFrameInput {
  /** Indexed pixel buffer (width * height), where 0 = transparent and 1..N = palette index */
  indices: Uint8Array
  /** Delay in centiseconds (1/100 sec), e.g. 20 = 200ms (5 FPS) */
  delayCs: number
}

class ByteWriter {
  private buf: number[] = []

  u8(v: number) {
    this.buf.push(v & 0xff)
  }

  u16(v: number) {
    this.buf.push(v & 0xff, (v >> 8) & 0xff)
  }

  ascii(s: string) {
    for (let i = 0; i < s.length; i++) this.buf.push(s.charCodeAt(i) & 0xff)
  }

  bytes(arr: number[] | Uint8Array) {
    for (let i = 0; i < arr.length; i++) this.buf.push(arr[i] & 0xff)
  }

  toUint8Array(): Uint8Array {
    return new Uint8Array(this.buf)
  }
}

function lzwEncode(indices: Uint8Array, minCodeSize: number): Uint8Array {
  const clearCode = 1 << minCodeSize
  const eoiCode = clearCode + 1
  let codeSize = minCodeSize + 1
  let nextCode = eoiCode + 1

  const out: number[] = []
  let bitBuf = 0
  let bitCount = 0

  const emitCode = (code: number) => {
    bitBuf |= code << bitCount
    bitCount += codeSize
    while (bitCount >= 8) {
      out.push(bitBuf & 0xff)
      bitBuf >>= 8
      bitCount -= 8
    }
  }

  let table = new Map<number, number>()
  const resetTable = () => {
    table = new Map<number, number>()
    codeSize = minCodeSize + 1
    nextCode = eoiCode + 1
  }

  emitCode(clearCode)
  if (indices.length > 0) {
    let prefix = indices[0]
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i]
      const key = (prefix << 8) | k
      const hit = table.get(key)
      if (hit !== undefined) {
        prefix = hit
      } else {
        emitCode(prefix)
        if (nextCode < 4096) {
          table.set(key, nextCode++)
          if (nextCode > 1 << codeSize && codeSize < 12) {
            codeSize++
          }
        } else {
          emitCode(clearCode)
          resetTable()
        }
        prefix = k
      }
    }
    emitCode(prefix)
  }

  emitCode(eoiCode)
  if (bitCount > 0) {
    out.push(bitBuf & 0xff)
  }

  return new Uint8Array(out)
}

function parseHexToRgbTuple(hex: string): [number, number, number] {
  const c = hex.replace(/^#/, '')
  return [
    parseInt(c.slice(0, 2), 16) || 0,
    parseInt(c.slice(2, 4), 16) || 0,
    parseInt(c.slice(4, 6), 16) || 0,
  ]
}

/**
 * Encode indexed pixel frames + hex color palette into a valid looping transparent GIF89a Uint8Array.
 * Index 0 is strictly reserved as transparent background!
 */
export function encodeAnimatedGif(
  width: number,
  height: number,
  paletteHexes: string[],
  frames: GifFrameInput[],
): Uint8Array {
  const totalColors = Math.min(255, paletteHexes.length) + 1 // +1 for transparent index 0
  let colorTableBits = 1
  while (1 << colorTableBits < totalColors && colorTableBits < 8) {
    colorTableBits++
  }
  const colorTableSize = 1 << colorTableBits
  const minCodeSize = Math.max(2, colorTableBits)

  const w = new ByteWriter()

  // 1. Header
  w.ascii('GIF89a')

  // 2. Logical Screen Descriptor
  w.u16(width)
  w.u16(height)
  // Global Color Table Flag (1) | Color Res (7) | Sort (0) | Size of GCT (bits - 1)
  w.u8(0x80 | 0x70 | ((colorTableBits - 1) & 0x07))
  w.u8(0) // Background Color Index = 0 (transparent)
  w.u8(0) // Pixel Aspect Ratio

  // 3. Global Color Table (Index 0 = transparent placeholder, 1..N = palette)
  w.u8(0)
  w.u8(0)
  w.u8(0)
  for (let i = 1; i < colorTableSize; i++) {
    const hex = paletteHexes[i - 1]
    if (hex) {
      const [r, g, b] = parseHexToRgbTuple(hex)
      w.u8(r)
      w.u8(g)
      w.u8(b)
    } else {
      w.u8(0)
      w.u8(0)
      w.u8(0)
    }
  }

  // 4. NETSCAPE 2.0 Application Extension (Infinite Loop)
  if (frames.length > 1) {
    w.u8(0x21)
    w.u8(0xff)
    w.u8(11)
    w.ascii('NETSCAPE2.0')
    w.u8(3)
    w.u8(1)
    w.u16(0) // 0 = loop forever
    w.u8(0)
  }

  // 5. Image Frames
  for (const frame of frames) {
    // Graphic Control Extension (Disposal 2 = Restore to background + Transparency index 0)
    w.u8(0x21)
    w.u8(0xf9)
    w.u8(4)
    w.u8(0x09) // Disposal = 2 (0b00001000) | Transparent Color Flag = 1
    w.u16(Math.max(2, Math.round(frame.delayCs)))
    w.u8(0) // Transparent Color Index
    w.u8(0)

    // Image Descriptor
    w.u8(0x2c)
    w.u16(0)
    w.u16(0)
    w.u16(width)
    w.u16(height)
    w.u8(0) // Use Global Color Table, non-interlaced

    // Image Data (LZW sub-blocks <= 255 bytes each)
    w.u8(minCodeSize)
    const compressed = lzwEncode(frame.indices, minCodeSize)
    let pos = 0
    while (pos < compressed.length) {
      const chunkLen = Math.min(255, compressed.length - pos)
      w.u8(chunkLen)
      w.bytes(compressed.subarray(pos, pos + chunkLen))
      pos += chunkLen
    }
    w.u8(0) // Block Terminator
  }

  // 6. Trailer
  w.u8(0x3b)
  return w.toUint8Array()
}

/**
 * Nearest-neighbor upscale a small indexed grid into a crisp large indexed grid for sharp GIF stickers.
 */
export function upscaleIndexedGrid(
  src: Uint8Array,
  size: number,
  scale: number,
): Uint8Array {
  const outSize = size * scale
  const dst = new Uint8Array(outSize * outSize)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = src[y * size + x]
      if (v === 0) continue
      const baseY = y * scale
      const baseX = x * scale
      for (let dy = 0; dy < scale; dy++) {
        const rowOff = (baseY + dy) * outSize + baseX
        for (let dx = 0; dx < scale; dx++) {
          dst[rowOff + dx] = v
        }
      }
    }
  }
  return dst
}
