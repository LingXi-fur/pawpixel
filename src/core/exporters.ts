import { encodeAnimatedGif, upscaleIndexedGrid } from './gifEncoder'
import { countBeadsByColor, type PixelFrame } from './pixelCore'

/**
 * Export a single pixel frame as a crisp transparent-background PNG (nearest-neighbor sharp edges).
 */
export function exportFramePngBlob(
  frame: PixelFrame,
  size: number,
  outputSize = 512,
): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = outputSize
  canvas.height = outputSize
  const ctx = canvas.getContext('2d')!
  const cell = outputSize / size

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hex = frame[y * size + x]
      if (!hex) continue
      ctx.fillStyle = hex
      ctx.fillRect(Math.floor(x * cell), Math.floor(y * cell), Math.ceil(cell), Math.ceil(cell))
    }
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png')
  })
}

/**
 * Export all animation frames horizontally into a crisp transparent Sprite Sheet PNG.
 */
export function exportSpriteSheetPngBlob(
  frames: PixelFrame[],
  size: number,
  scale = 16,
): Promise<Blob> {
  const framePx = size * scale
  const canvas = document.createElement('canvas')
  canvas.width = framePx * frames.length
  canvas.height = framePx
  const ctx = canvas.getContext('2d')!

  frames.forEach((frame, fIdx) => {
    const offX = fIdx * framePx
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const hex = frame[y * size + x]
        if (!hex) continue
        ctx.fillStyle = hex
        ctx.fillRect(offX + x * scale, y * scale, scale, scale)
      }
    }
  })

  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Sprite export failed'))), 'image/png')
  })
}

/**
 * Export a printable Perler/Mard Bead Pattern Blueprint PNG (拼豆图纸) with coordinates & bead counts!
 */
export function exportPerlerBlueprintPngBlob(frame: PixelFrame, size: number): Promise<Blob> {
  const beads = countBeadsByColor(frame)
  const codeMap = new Map(beads.map((b) => [b.hex, b.code]))
  const cell = size <= 16 ? 44 : size <= 24 ? 32 : 26
  const margin = 52
  const gridPx = size * cell
  const legendRows = Math.ceil(Math.max(1, beads.length) / 3)
  const legendH = 68 + legendRows * 38

  const canvas = document.createElement('canvas')
  canvas.width = gridPx + margin * 2
  canvas.height = gridPx + margin * 2 + legendH
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  // Header
  ctx.fillStyle = '#18181B'
  ctx.font = '800 18px system-ui, -apple-system, "PingFang SC", sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(`🐾 PawPixel 拼豆图纸 (${size}×${size})`, margin, 26)

  // Draw bead grid
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = margin + x * cell
      const py = margin + y * cell
      const hex = frame[y * size + x]
      if (hex) {
        ctx.fillStyle = hex
        ctx.fillRect(px, py, cell, cell)
        const r = parseInt(hex.slice(1, 3), 16)
        const g = parseInt(hex.slice(3, 5), 16)
        const b = parseInt(hex.slice(5, 7), 16)
        const lum = 0.299 * r + 0.587 * g + 0.114 * b
        ctx.fillStyle = lum > 145 ? '#18181B' : '#FFFFFF'
        ctx.font = `700 ${Math.max(10, Math.round(cell * 0.38))}px ui-monospace, monospace`
        ctx.textAlign = 'center'
        ctx.fillText(codeMap.get(hex) || '', px + cell / 2, py + cell / 2 + 1)
      } else {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#FAFAFA' : '#F4F4F5'
        ctx.fillRect(px, py, cell, cell)
      }
      ctx.strokeStyle = 'rgba(0,0,0,0.16)'
      ctx.lineWidth = 1
      ctx.strokeRect(px, py, cell, cell)
    }
  }

  // Bold 5x5 guide lines & coordinate numbers
  ctx.strokeStyle = 'rgba(24,24,27,0.55)'
  ctx.lineWidth = 2
  for (let i = 0; i <= size; i += 5) {
    ctx.beginPath()
    ctx.moveTo(margin + i * cell, margin)
    ctx.lineTo(margin + i * cell, margin + gridPx)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(margin, margin + i * cell)
    ctx.lineTo(margin + gridPx, margin + i * cell)
    ctx.stroke()
  }

  ctx.fillStyle = '#71717A'
  ctx.font = '700 11px ui-monospace, monospace'
  ctx.textAlign = 'center'
  for (let i = 0; i < size; i++) {
    ctx.fillText(String(i + 1), margin + i * cell + cell / 2, margin - 10)
    ctx.fillText(String(i + 1), margin - 14, margin + i * cell + cell / 2)
  }

  // Legend & Bead Counts
  const ly0 = margin + gridPx + 34
  const totalBeads = beads.reduce((s, b) => s + b.count, 0)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#18181B'
  ctx.font = '800 15px system-ui, "PingFang SC", sans-serif'
  ctx.fillText(`色号与豆数清单（共 ${totalBeads} 颗豆 / ${beads.length} 色）`, margin, ly0)

  const colW = Math.floor(gridPx / 3)
  beads.forEach((b, i) => {
    const col = i % 3
    const row = Math.floor(i / 3)
    const bx = margin + col * colW
    const by = ly0 + 26 + row * 36
    ctx.fillStyle = b.hex
    ctx.fillRect(bx, by, 24, 24)
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'
    ctx.lineWidth = 1
    ctx.strokeRect(bx, by, 24, 24)
    ctx.fillStyle = '#18181B'
    ctx.font = '700 13px ui-monospace, monospace'
    ctx.fillText(`[${b.code}] ${b.hex} × ${b.count}`, bx + 32, by + 13)
  })

  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Pattern export failed'))), 'image/png')
  })
}

/**
 * Export all animation frames as a real transparent looping GIF89a Blob (zero external libraries!).
 */
export function exportAnimatedGifBlob(
  frames: PixelFrame[],
  size: number,
  fps: number,
  targetPx = 256,
): Blob {
  const palette: string[] = []
  const map = new Map<string, number>()

  for (const frame of frames) {
    for (const hex of frame) {
      if (!hex || map.has(hex)) continue
      if (palette.length < 255) {
        palette.push(hex)
        map.set(hex, palette.length)
      }
    }
  }

  const scale = Math.max(1, Math.round(targetPx / size))
  const delayCs = Math.max(4, Math.round(100 / Math.max(1, fps)))

  const gifFrames = frames.map((frame) => {
    const raw = new Uint8Array(size * size)
    for (let i = 0; i < frame.length; i++) {
      raw[i] = frame[i] ? map.get(frame[i]) ?? 0 : 0
    }
    return {
      indices: scale > 1 ? upscaleIndexedGrid(raw, size, scale) : raw,
      delayCs,
    }
  })

  const bytes = encodeAnimatedGif(size * scale, size * scale, palette, gifFrames)
  return new Blob([bytes.buffer as ArrayBuffer], { type: 'image/gif' })
}
