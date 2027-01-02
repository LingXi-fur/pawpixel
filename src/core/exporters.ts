import {
  countMatchedBeads,
  estimateCraftDimensionsCm,
  type BeadBrand,
} from './beadCatalog'
import { encodeAnimatedGif, upscaleIndexedGrid } from './gifEncoder'
import type { PixelFrame } from './pixelCore'
import { drawQrBadgeOnCanvas } from './qrCode'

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
 * Export a printable Perler/Mard/Artkal Bead Pattern Blueprint PNG (拼豆图纸) with real bead codes & dimensions!
 */
export function exportPerlerBlueprintPngBlob(
  frame: PixelFrame,
  size: number,
  brand: BeadBrand = 'mard',
  includeQr = true,
): Promise<Blob> {
  const beads = countMatchedBeads(frame, brand)
  const codeMap = new Map(beads.map((b) => [b.hex.toUpperCase(), b.code]))
  // Merge legend counts by matched bead code so crafters get an exact shopping list
  const mergedMap = new Map<string, { code: string; name: string; hex: string; count: number }>()
  for (const b of beads) {
    const prev = mergedMap.get(b.code)
    if (prev) prev.count += b.count
    else mergedMap.set(b.code, { code: b.code, name: b.beadName, hex: b.matchedHex, count: b.count })
  }
  const legendItems = Array.from(mergedMap.values()).sort((a, b) => b.count - a.count)

  const cell = size <= 16 ? 48 : size <= 24 ? 36 : 28
  const margin = 64
  const headerExtra = 26
  const gridPx = size * cell
  const cols = size <= 16 ? 2 : 3
  const legendRows = Math.ceil(Math.max(1, legendItems.length) / cols)
  const footerH = includeQr ? 106 : 52
  const legendH = 88 + legendRows * 38 + footerH

  const canvas = document.createElement('canvas')
  canvas.width = gridPx + margin * 2
  canvas.height = gridPx + margin * 2 + headerExtra + legendH
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  const dims = estimateCraftDimensionsCm(size)
  const brandLabel = brand === 'mard' ? 'Mard 色号' : brand === 'artkal' ? 'Artkal 色号' : '字母编码'
  const gridTop = margin + headerExtra

  // Header + 1:1 Mini Finished-Look Preview
  ctx.fillStyle = '#18181B'
  ctx.font = '800 20px system-ui, -apple-system, "PingFang SC", sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(`PawPixel 拼豆图纸 · ${brandLabel} (${size}×${size})`, margin, 32)
  ctx.fillStyle = '#71717A'
  ctx.font = '600 13px system-ui, -apple-system, "PingFang SC", sans-serif'
  ctx.fillText(
    `2.6mm 迷你豆约 ${dims.miniCm}×${dims.miniCm}cm · 5mm 标准豆约 ${dims.stdCm}×${dims.stdCm}cm`,
    margin,
    56,
  )

  // Mini 1:1 crisp pixel preview thumbnail on top-right
  const thumbSize = 56
  const thumbX = canvas.width - margin - thumbSize
  const thumbY = 16
  ctx.fillStyle = '#F4F4F5'
  ctx.fillRect(thumbX - 4, thumbY - 4, thumbSize + 8, thumbSize + 8)
  ctx.strokeStyle = '#D4D4D8'
  ctx.lineWidth = 1
  ctx.strokeRect(thumbX - 4, thumbY - 4, thumbSize + 8, thumbSize + 8)
  const tCell = thumbSize / size
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hex = frame[y * size + x]
      if (!hex) continue
      ctx.fillStyle = hex
      ctx.fillRect(thumbX + x * tCell, thumbY + y * tCell, Math.ceil(tCell), Math.ceil(tCell))
    }
  }

  // Draw bead grid
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = margin + x * cell
      const py = gridTop + y * cell
      const hex = frame[y * size + x]?.toUpperCase()
      if (hex) {
        ctx.fillStyle = hex
        ctx.fillRect(px, py, cell, cell)
        const r = parseInt(hex.slice(1, 3), 16)
        const g = parseInt(hex.slice(3, 5), 16)
        const b = parseInt(hex.slice(5, 7), 16)
        const lum = 0.299 * r + 0.587 * g + 0.114 * b
        ctx.fillStyle = lum > 145 ? '#18181B' : '#FFFFFF'
        const label = codeMap.get(hex) || ''
        const fontSize = Math.max(9, Math.round(cell * (label.length >= 3 ? 0.28 : 0.34)))
        ctx.font = `800 ${fontSize}px ui-monospace, monospace`
        ctx.textAlign = 'center'
        ctx.fillText(label, px + cell / 2, py + cell / 2 + 1)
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
    ctx.moveTo(margin + i * cell, gridTop)
    ctx.lineTo(margin + i * cell, gridTop + gridPx)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(margin, gridTop + i * cell)
    ctx.lineTo(margin + gridPx, gridTop + i * cell)
    ctx.stroke()
  }

  ctx.fillStyle = '#71717A'
  ctx.font = '700 11px ui-monospace, monospace'
  ctx.textAlign = 'center'
  for (let i = 0; i < size; i++) {
    ctx.fillText(String(i + 1), margin + i * cell + cell / 2, gridTop - 11)
    ctx.fillText(String(i + 1), margin - 16, gridTop + i * cell + cell / 2)
  }

  // Legend & Bead Counts
  const ly0 = gridTop + gridPx + 30
  const totalBeads = legendItems.reduce((s, b) => s + b.count, 0)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#18181B'
  ctx.font = '800 15px system-ui, "PingFang SC", sans-serif'
  ctx.fillText(
    `色号与豆数清单（共 ${totalBeads} 颗 / ${legendItems.length} 色）`,
    margin,
    ly0,
  )
  ctx.fillStyle = '#71717A'
  ctx.font = '600 12px system-ui, "PingFang SC", sans-serif'
  ctx.fillText(
    `成品尺寸预估：2.6mm 迷你豆约 ${dims.miniCm}×${dims.miniCm}cm · 5mm 标准豆约 ${dims.stdCm}×${dims.stdCm}cm`,
    margin,
    ly0 + 22,
  )

  const colW = Math.floor(gridPx / cols)
  legendItems.forEach((b, i) => {
    const col = i % cols
    const row = Math.floor(i / cols)
    const bx = margin + col * colW
    const by = ly0 + 44 + row * 36
    ctx.fillStyle = b.hex
    ctx.fillRect(bx, by, 24, 24)
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'
    ctx.lineWidth = 1
    ctx.strokeRect(bx, by, 24, 24)
    ctx.fillStyle = '#18181B'
    ctx.font = '700 13px ui-monospace, system-ui, sans-serif'
    ctx.fillText(`${b.code} ${b.name} × ${b.count}`, bx + 32, by + 13)
  })

  // Footer strip + optional scannable QR badge
  const footY = canvas.height - footerH + 10
  ctx.strokeStyle = '#E4E4E7'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(margin, footY)
  ctx.lineTo(canvas.width - margin, footY)
  ctx.stroke()

  const qrSize = includeQr ? 84 : 0
  ctx.textAlign = 'left'
  ctx.fillStyle = '#52525B'
  ctx.font = '700 13px ui-monospace, system-ui, sans-serif'
  ctx.fillText(
    'PawPixel · lingxi-fur.github.io/pawpixel  ·  免费开源本地拼豆色号工坊',
    margin,
    footY + (includeQr ? 44 : 24),
    canvas.width - margin * 2 - qrSize - 16,
  )

  if (includeQr) {
    drawQrBadgeOnCanvas(
      ctx,
      'https://lingxi-fur.github.io/pawpixel/',
      canvas.width - margin - qrSize,
      canvas.height - qrSize - 8,
      qrSize,
      '#18181B',
      '#FFFFFF',
    )
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Pattern export failed'))), 'image/png')
  })
}

// GIF uses one transparent index. Map any additional colors to an opaque
// neighbor instead of turning the last part of a busy image into holes.
export function gifPalette(frames: PixelFrame[]) {
  const frequency = new Map<string, number>()
  for (const frame of frames) for (const hex of frame) {
    if (hex) frequency.set(hex, (frequency.get(hex) || 0) + 1)
  }
  const colors = [...frequency.keys()]
  if (colors.length > 255) colors.sort((a,b) => frequency.get(b)! - frequency.get(a)!)
  const palette = colors.slice(0, 255)
  const map = new Map(palette.map((hex,i) => [hex, i + 1]))
  const rgb = (hex: string) => [1,3,5].map(i => parseInt(hex.slice(i,i+2), 16))
  const samples = palette.map(rgb)
  for (const hex of colors.slice(255)) {
    const [r,g,b] = rgb(hex)
    let best = 0
    let distance = Infinity
    for (let i = 0; i < samples.length; i++) {
      const [x,y,z] = samples[i]
      const d = (x-r)**2 + (y-g)**2 + (z-b)**2
      if (d < distance) { best = i; distance = d }
    }
    map.set(hex, best + 1)
  }
  return { palette, map }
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
  const { palette, map } = gifPalette(frames)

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
