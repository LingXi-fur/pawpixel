import './style.css'
import { boundedInt, planSupplies, suppliesCsv, suppliesText } from './core/supply'
import {
  countMatchedBeads,
  estimateCraftDimensionsCm,
  snapFrameToBeadPalette,
  type BeadBrand,
} from './core/beadCatalog'
import {
  exportAnimatedGifBlob,
  exportFramePngBlob,
  exportPerlerBlueprintPngBlob,
  exportSpriteSheetPngBlob,
} from './core/exporters'
import {
  buildStudioPixelProject,
  cloneFrame,
  createEmptyFrame,
  decodeProjectFromToken,
  decodeStudioToken,
  encodeProjectToToken,
  floodFill,
  FURRY_SWATCH_PALETTE,
  paintPixel,
  quantizeRgbaToFrame,
  replaceColorInFrame,
  resizeFrameNearest,
  STARTER_TEMPLATES,
  type PixelFrame,
  type PixelProjectState,
  type StudioPixelPayload,
} from './core/pixelCore'

type ToolId = 'brush' | 'eraser' | 'fill' | 'eyedropper' | 'recolor'

const REPO_URL = 'https://github.com/LingXi-fur/pawpixel'
const DISCUSSIONS_URL = `${REPO_URL}/discussions`
const FEEDBACK_URL = 'https://lingxi-fur.github.io/?app=pawpixel#feedback'
const HUB_URL = 'https://lingxi-fur.github.io/'
const LOGO_URL = `${import.meta.env.BASE_URL}favicon.svg`

function loadInitialProject(): { state: PixelProjectState; studio: StudioPixelPayload | null } {
  const sm = window.location.hash.match(/studio=([A-Za-z0-9_-]+)/)
  if (sm?.[1]) {
    const spec = decodeStudioToken(sm[1])
    if (spec) return { state: buildStudioPixelProject(spec), studio: spec }
  }
  const m = window.location.hash.match(/px=([A-Za-z0-9_-]+)/)
  if (m?.[1]) {
    const decoded = decodeProjectFromToken(m[1])
    if (decoded) return { state: decoded, studio: null }
  }
  const tpl = STARTER_TEMPLATES[0]
  return {
    state: {
      size: 16,
      fps: tpl.fps,
      frames: tpl.frames.map(cloneFrame),
    },
    studio: null,
  }
}

const initialLoad = loadInitialProject()
const project: PixelProjectState = initialLoad.state
const studioSpec = initialLoad.studio
let activeFrameIdx = 0
let activeTool: ToolId = 'brush'
let activeColor = studioSpec?.colors[0] ?? '#38BDF8'
let activeBeadBrand: BeadBrand = 'mard'
let mirrorX = true
let showGrid = true
let onionSkin = true
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let isPlaying = !reduced.matches
let previewVisible = true
let previewFrameIdx = 0
let isPointerDown = false
let strokeMutated = false

interface Revision extends PixelProjectState { index: number }
const undoStack: Revision[] = []
const redoStack: Revision[] = []

function revision(): Revision {
  return { size: project.size, fps: project.fps, index: activeFrameIdx, frames: project.frames.map(cloneFrame) }
}
function pushUndo() {
  undoStack.push(revision())
  if (undoStack.length > 25) undoStack.shift()
  redoStack.length = 0
}
function applyRevision(state: Revision) {
  project.size = state.size
  project.frames = state.frames
  project.fps = state.fps
  activeFrameIdx = previewFrameIdx = state.index
  fpsRange.value = String(project.fps)
  fpsVal.textContent = project.fps + ' FPS'
  syncSizeButtons()
  renderAll()
}

function currentFrame(): PixelFrame {
  return project.frames[activeFrameIdx]
}

// Mount ultra-clean lightweight DOM shell (Zero framework overhead!)
const app = document.getElementById('app')!
app.innerHTML = `
  <header class="topbar">
    <div class="brand">
      <img src="${LOGO_URL}" alt="PawPixel" />
      <div>
        <div>
          <span class="brand-title">PawPixel</span>
          <span class="badge">本地编辑 · 零依赖</span>
        </div>
        <div class="sub">极简像素兽设 · 真透明 GIF89a 动图表情包 & 拼豆图纸工坊</div>
      </div>
    </div>
    <div class="row">
      <button id="btnShare" class="btn primary">🔗 复制动图分享链</button>
      <button id="btnSaveProject" class="btn">保存工程</button>
      <button id="btnOpenProject" class="btn">打开工程</button>
      <input id="projectFile" type="file" accept="application/json,.json" hidden />
      <button id="btnPhoto" class="btn">📸 照片转像素</button>
      <input id="photoInput" type="file" accept="image/*" hidden />
      <a class="btn" href="${REPO_URL}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
    </div>
  </header>

  <main class="workspace">
    <!-- Left: Tools & Palette -->
    <aside class="card">
      <h3>🛠️ 绘图工具（快捷键）</h3>
      <div class="tool-grid">
        <button data-tool="brush" class="btn active">✏️ 画笔 (B)</button>
        <button data-tool="eraser" class="btn">🧹 橡皮 (E)</button>
        <button data-tool="fill" class="btn">🪣 填充 (G)</button>
        <button data-tool="recolor" class="btn">🎨 一键换毛色</button>
        <button data-tool="eyedropper" class="btn" style="grid-column: span 2">💧 吸管取色 (I)</button>
      </div>

      <h3>✨ 绘图辅助</h3>
      <div class="tool-grid">
        <button id="btnMirror" class="btn active">🪞 左右对称 (M)</button>
        <button id="btnOnion" class="btn active">🧅 洋葱皮 (O)</button>
        <button id="btnGrid" class="btn active">＃ 网格线</button>
        <button id="btnClear" class="btn danger">🗑️ 清空本帧</button>
        <button id="btnUndo" class="btn">↩️ 撤销</button>
        <button id="btnRedo" class="btn">↪️ 重做</button>
      </div>

      <h3>🎨 兽圈色板 & 自定义色</h3>
      <div class="row">
        <input id="colorPicker" type="color" value="${activeColor}" style="width:42px;height:32px;border-radius:8px;border:1px solid #2a2e3f;background:#0e0f15;cursor:pointer" />
        <span id="colorHexLabel" style="font-family:ui-monospace,monospace;font-size:12px;font-weight:800">${activeColor}</span>
      </div>
      <div id="paletteGrid" class="palette-grid"></div>

      <h3>🐾 一键加载内置动效底稿</h3>
      <div id="templatesList" class="tool-grid"></div>
    </aside>

    <!-- Center: Pixel Canvas -->
    <section class="stage-wrap">
      <div class="row" style="justify-content:space-between;width:100%;max-width:472px">
        <div class="row">
          <span style="font-size:12px;font-weight:800;color:#a1a1aa">画布尺寸：</span>
          <button data-size="16" class="btn active">16×16</button>
          <button data-size="24" class="btn">24×24</button>
          <button data-size="32" class="btn">32×32</button>
        </div>
        <span id="cursorCoord" style="font-family:ui-monospace,monospace;font-size:11px;color:#a1a1aa">0, 0</span>
      </div>

      <div class="canvas-frame">
        <canvas id="editorCanvas" width="448" height="448" aria-label="像素画布"></canvas>
      </div>
      <div class="quick-paint">
        <input type="color" value="${activeColor}" id="quickColor" aria-label="画笔颜色" />
        <button data-tool="brush" class="btn active">画笔</button>
        <button data-tool="eraser" class="btn">橡皮</button>
        <button data-tool="fill" class="btn">填色</button>
        <button class="btn" id="quickUndo">撤销</button>
        <button class="btn" id="quickRedo">重做</button>
      </div>

      <div style="font-size:11px;color:#a1a1aa;text-align:center;max-width:472px">
        💡 左键画图 / 右键快速擦除 · 开启「🪞左右对称」画兽耳秒对齐 · 点「🎨一键换毛色」再点画布即可把整片毛色一键替换！
      </div>
    </section>

    <!-- Right: Animation Timeline, Exports & Perler Bead Counter -->
    <aside class="card">
      <h3>🎞️ 动态表情预览</h3>
      <div class="preview-box">
        <canvas id="previewCanvas" width="128" height="128"></canvas>
        <div style="flex:1;display:flex;flex-direction:column;gap:8px">
          <div class="row">
            <button id="btnPlay" class="btn active" style="flex:1">⏸ 暂停</button>
          </div>
          <label style="font-size:11px;color:#a1a1aa;display:flex;flex-direction:column;gap:4px">
            <span>帧率：<strong id="fpsVal" style="color:#fcd34d">${project.fps} FPS</strong></span>
            <input id="fpsRange" type="range" min="1" max="12" value="${project.fps}" style="accent-color:#f59e0b" />
          </label>
        </div>
      </div>

      <div class="row" style="justify-content:space-between">
        <h3>📽️ 动画帧（最多 8 帧）</h3>
        <div class="row">
          <button id="btnAddFrame" class="btn" title="复制当前帧新建">＋ 复制帧</button>
          <button id="btnDelFrame" class="btn danger" title="删除当前帧">×</button>
        </div>
      </div>
      <div id="framesStrip" class="frames-strip"></div>

      <h3>📦 无损高清导出（100% 本地）</h3>
      <div class="tool-grid">
        <button id="btnExportGif" class="btn primary" style="grid-column: span 2">🎞️ 导出真透明动态 GIF 表情包</button>
        <button id="btnExportPng" class="btn ok">🖼️ 512px 透明 PNG</button>
        <button id="btnExportPerler" class="btn sky">🧿 导出拼豆图纸</button>
        <button id="btnExportSprite" class="btn" style="grid-column: span 2">🕹️ 导出精灵表 Sprite Sheet</button>
      </div>
      <label class="stock-remember" style="margin-top:6px"><input id="chkPerlerQr" type="checkbox" checked /> 拼豆图纸底部带扫码入口（发小红书可取消）</label>

      <h3 id="beadsTitle">🧿 当前帧拼豆用色统计</h3>
      <div class="row" style="gap:6px;margin-bottom:8px">
        <button data-brand="mard" class="btn active" style="padding:4px 8px;font-size:11px">Mard 色号</button>
        <button data-brand="artkal" class="btn" style="padding:4px 8px;font-size:11px">Artkal</button>
        <button data-brand="simple" class="btn" style="padding:4px 8px;font-size:11px">A-Z</button>
      </div>
      <div id="beadsMeta" class="sub" style="margin-bottom:6px"></div>
      <div id="beadsList" class="beads-list"></div>
      <details id="supply">
        <summary>算用量与库存缺口</summary>
        <div class="order-counts">
          <label>份数<input id="copies" type="number" inputmode="numeric" min="1" max="100" value="1" /></label>
          <label>备用量 %<input id="spare" type="number" inputmode="numeric" min="0" max="50" value="0" /></label>
        </div>
        <label class="stock-remember"><input id="remember" type="checkbox" /> 在本机记住库存</label>
        <p class="sub">同一色号合并后逐色向上取整，扣除已有数量。库存按色卡分开，不随作品分享。</p>
        <div class="supply-line sub"><span>色号</span><span>需备</span><span>已有</span><span>还缺</span></div>
        <div id="stockList"></div>
        <div class="row" id="paging" hidden>
          <button class="btn" id="prevStock">上一页</button>
          <span id="stockPage" class="sub"></span>
          <button class="btn" id="nextStock">下一页</button>
        </div>
        <div class="tool-grid">
          <button class="btn" id="exportCsv">导出 CSV</button>
          <button class="btn" id="clearStock">清空本色卡库存</button>
        </div>
      </details>
      <div id="supplySummary" aria-live="polite"></div>
      <p class="sub">内置参考色号，购买前请核对实物色卡。</p>
      <textarea id="copyFallback" aria-label="采购清单" readonly hidden></textarea>

      <div class="tool-grid" style="margin-top:8px">
        <button id="btnSnapBeads" class="btn" title="将照片或杂色吸附为最接近的参考拼豆色号">🧲 吸附参考豆色</button>
        <button id="btnCopyShopping" class="btn">📋 复制采购清单</button>
      </div>
    </aside>
  </main>

  <footer class="footer">
    <div>👾 <strong>PawPixel v1.4</strong> — 零框架零运行时依赖 · 手写 LZW GIF89a + Mard/Artkal 近似拼豆色号匹配</div>
    <div class="row" style="gap:12px">
      <a href="${FEEDBACK_URL}" target="_blank" rel="noopener noreferrer" style="color:#fcd34d;font-weight:700">💡 反馈 / 许愿</a>
      <a href="${DISCUSSIONS_URL}" target="_blank" rel="noopener noreferrer">💬 晒像素动图区</a>
      <a href="${HUB_URL}" target="_blank" rel="noopener noreferrer">🐾 全部开源项目总站</a>
    </div>
  </footer>

  <div id="toast" class="toast"></div>
`

// DOM refs
const editorCanvas = document.getElementById('editorCanvas') as HTMLCanvasElement
const editorCtx = editorCanvas.getContext('2d')!
const previewCanvas = document.getElementById('previewCanvas') as HTMLCanvasElement
const colorPicker = document.getElementById('colorPicker') as HTMLInputElement
const colorHexLabel = document.getElementById('colorHexLabel')!
const paletteGrid = document.getElementById('paletteGrid')!
const templatesList = document.getElementById('templatesList')!
const framesStrip = document.getElementById('framesStrip')!
const beadsList = document.getElementById('beadsList')!
const beadsTitle = document.getElementById('beadsTitle')!
const beadsMeta = document.getElementById('beadsMeta')!
const cursorCoord = document.getElementById('cursorCoord')!
const fpsRange = document.getElementById('fpsRange') as HTMLInputElement
const fpsVal = document.getElementById('fpsVal')!
const toastEl = document.getElementById('toast')!
const photoInput = document.getElementById('photoInput') as HTMLInputElement

let toastTimer: number | null = null
function showToast(msg: string) {
  toastEl.textContent = msg
  toastEl.classList.add('show')
  if (toastTimer) window.clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2200)
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}

function setActiveColor(hex: string) {
  activeColor = hex.toUpperCase()
  colorPicker.value = activeColor
  quickColor.value = activeColor
  colorHexLabel.textContent = activeColor
  paletteGrid.querySelectorAll<HTMLButtonElement>('.swatch').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.hex === activeColor)
  })
}

function setActiveTool(tool: ToolId) {
  activeTool = tool
  document.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tool === tool)
    btn.setAttribute('aria-pressed', String(btn.dataset.tool === tool))
  })
}

function renderEditor() {
  const w = editorCanvas.width
  const h = editorCanvas.height
  const size = project.size
  const cell = w / size

  // Checkerboard transparent background
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      editorCtx.fillStyle = (x + y) % 2 === 0 ? '#181a24' : '#1f2230'
      editorCtx.fillRect(x * cell, y * cell, Math.ceil(cell), Math.ceil(cell))
    }
  }

  // Optional Onion Skin of previous frame
  if (onionSkin && project.frames.length > 1) {
    const prevIdx = (activeFrameIdx - 1 + project.frames.length) % project.frames.length
    const prev = project.frames[prevIdx]
    editorCtx.save()
    editorCtx.globalAlpha = 0.25
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const hex = prev[y * size + x]
        if (!hex) continue
        editorCtx.fillStyle = hex
        editorCtx.fillRect(x * cell, y * cell, Math.ceil(cell), Math.ceil(cell))
      }
    }
    editorCtx.restore()
  }

  // Active Frame Pixels
  const frame = currentFrame()
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hex = frame[y * size + x]
      if (!hex) continue
      editorCtx.fillStyle = hex
      editorCtx.fillRect(x * cell, y * cell, Math.ceil(cell), Math.ceil(cell))
    }
  }

  // Optional Grid Lines
  if (showGrid) {
    editorCtx.strokeStyle = 'rgba(255,255,255,0.08)'
    editorCtx.lineWidth = 1
    for (let i = 1; i < size; i++) {
      const p = Math.round(i * cell) + 0.5
      editorCtx.beginPath()
      editorCtx.moveTo(p, 0)
      editorCtx.lineTo(p, h)
      editorCtx.stroke()
      editorCtx.beginPath()
      editorCtx.moveTo(0, p)
      editorCtx.lineTo(w, p)
      editorCtx.stroke()
    }
  }

  // Symmetry Center Axis Indicator when Mirror is ON
  if (mirrorX) {
    editorCtx.strokeStyle = 'rgba(245, 158, 11, 0.55)'
    editorCtx.setLineDash([5, 5])
    editorCtx.lineWidth = 1.5
    editorCtx.beginPath()
    editorCtx.moveTo(w / 2, 0)
    editorCtx.lineTo(w / 2, h)
    editorCtx.stroke()
    editorCtx.setLineDash([])
  }
}

function drawFrameOnMiniCanvas(canvas: HTMLCanvasElement, frame: PixelFrame) {
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const cell = canvas.width / project.size
  for (let y = 0; y < project.size; y++) {
    for (let x = 0; x < project.size; x++) {
      const hex = frame[y * project.size + x]
      if (!hex) continue
      ctx.fillStyle = hex
      ctx.fillRect(Math.floor(x * cell), Math.floor(y * cell), Math.ceil(cell), Math.ceil(cell))
    }
  }
}

function renderFramesStrip() {
  framesStrip.innerHTML = ''
  project.frames.forEach((f, idx) => {
    const btn = document.createElement('button')
    btn.className = `frame-thumb${idx === activeFrameIdx ? ' active' : ''}`
    btn.type = 'button'
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 64
    drawFrameOnMiniCanvas(c, f)
    const num = document.createElement('span')
    num.className = 'frame-num'
    num.textContent = String(idx + 1)
    btn.append(c, num)
    btn.onclick = () => {
      activeFrameIdx = idx
      renderAll()
    }
    framesStrip.appendChild(btn)
  })
}

const supply = document.querySelector<HTMLDetailsElement>('#supply')!
const stockList = document.getElementById('stockList')!
const copiesInput = document.querySelector<HTMLInputElement>('#copies')!
const spareInput = document.querySelector<HTMLInputElement>('#spare')!
const remember = document.querySelector<HTMLInputElement>('#remember')!
const fallback = document.querySelector<HTMLTextAreaElement>('#copyFallback')!
const stock = new Map<string, number>()
const stockStore = 'pawpixel:stock:v1'
const pageSize = 24
let stockPage = 0
let beads: ReturnType<typeof countMatchedBeads> = []
const copies = () => boundedInt(copiesInput.valueAsNumber, 1, 100)
const spare = () => boundedInt(spareInput.valueAsNumber, 0, 50)
const supplies = () => planSupplies(beads, activeBeadBrand, copies(), spare(), stock)

try {
  const raw = localStorage.getItem(stockStore)
  if (raw && raw.length < 250000) {
    const saved = JSON.parse(raw)
    for (const [key, n] of Object.entries(saved)) {
      if (/^(simple:#[A-F0-9]{6}|(mard|artkal):[A-Z0-9]{1,6})$/.test(key) && typeof n === 'number') {
        stock.set(key, boundedInt(n,0,999999))
      }
    }
    remember.checked = true
  }
} catch { /* Optional storage. */ }

function storeStock() {
  try {
    if (!remember.checked) localStorage.removeItem(stockStore)
    else {
      const json = JSON.stringify(Object.fromEntries(stock))
      if (json.length >= 250000) throw new Error('size')
      localStorage.setItem(stockStore, json)
    }
  } catch {
    showToast('库存存取失败，请先导出 CSV 留存')
  }
}

function updatePlan(rebuild = true) {
  const plan = supplies()
  const total = plan.reduce((sum,r) => sum + r.needed, 0)
  const missing = plan.reduce((sum,r) => sum + r.missing, 0)
  document.getElementById('supplySummary')!.textContent = total
    ? copies() + ' 份 · 需备 ' + total + ' 颗 · ' + (missing ? '还缺 ' + missing + ' 颗' : '库存足够')
    : '当前帧没有拼豆'
  for (const id of ['exportCsv','btnCopyShopping']) document.getElementById(id)!.toggleAttribute('disabled', !total)
  fallback.hidden = true
  if (!supply.open) return
  if (!rebuild) {
    for (const row of plan.slice(stockPage * pageSize, (stockPage + 1) * pageSize)) {
      const item = document.getElementById('stock-' + row.key)
      if (item) item.lastElementChild!.textContent = String(row.missing)
    }
    return
  }
  const pages = Math.ceil(plan.length / pageSize)
  stockPage = Math.max(0, Math.min(stockPage, pages - 1))
  document.getElementById('paging')!.hidden = pages <= 1
  document.getElementById('prevStock')!.toggleAttribute('disabled', stockPage === 0)
  document.getElementById('nextStock')!.toggleAttribute('disabled', stockPage + 1 >= pages)
  document.getElementById('stockPage')!.textContent = (stockPage + 1) + ' / ' + pages
  stockList.replaceChildren()
  for (const row of plan.slice(stockPage * pageSize, (stockPage + 1) * pageSize)) {
    const item = document.createElement('label')
    item.className = 'supply-line'
    item.id = 'stock-' + row.key
    item.title = row.name + ' ' + row.hex + ' · 每份 ' + row.count
    const color = document.createElement('span')
    color.style.borderLeft = '10px solid ' + row.hex
    color.textContent = row.code
    const need = document.createElement('span')
    need.textContent = String(row.needed)
    const input = document.createElement('input')
    input.type = 'number'
    input.inputMode = 'numeric'
    input.min = '0'
    input.max = '999999'
    input.value = row.stock ? String(row.stock) : ''
    input.placeholder = '0'
    input.setAttribute('aria-label', row.code + ' ' + row.name + ' 已有数量')
    input.oninput = () => {
      const value = boundedInt(input.valueAsNumber, 0, 999999)
      if (value) stock.set(row.key, value)
      else stock.delete(row.key)
      updatePlan(false)
      if (remember.checked) storeStock()
    }
    input.onchange = () => { input.value = String(stock.get(row.key) || 0) }
    const missing = document.createElement('strong')
    missing.textContent = String(row.missing)
    item.append(color, need, input, missing)
    stockList.appendChild(item)
  }
}
supply.ontoggle = () => updatePlan()
remember.onchange = storeStock
copiesInput.oninput = spareInput.oninput = () => updatePlan()
copiesInput.onchange = () => { copiesInput.value = String(copies()) }
spareInput.onchange = () => { spareInput.value = String(spare()) }
document.getElementById('prevStock')!.onclick = () => { stockPage--; updatePlan() }
document.getElementById('nextStock')!.onclick = () => { stockPage++; updatePlan() }
document.getElementById('clearStock')!.onclick = () => {
  if (!confirm('清空当前色卡的全部库存记录？其他色卡不变。')) return
  for (const key of stock.keys()) if (key.startsWith(activeBeadBrand + ':')) stock.delete(key)
  if (remember.checked) storeStock()
  updatePlan()
}
document.getElementById('exportCsv')!.onclick = () => {
  const content = suppliesCsv(supplies(), activeBeadBrand, copies(), spare())
  downloadBlob(new Blob([content], {type:'text/csv;charset=utf-8'}), 'PawPixel-' + activeBeadBrand + '.csv')
}

function renderBeadsStats() {
  beads = countMatchedBeads(currentFrame(), activeBeadBrand)
  const plan = supplies()
  const total = beads.reduce((s,b) => s + b.count, 0)
  const dims = estimateCraftDimensionsCm(project.size)
  beadsTitle.textContent = '拼豆 · ' + total + ' 颗 / ' + plan.length + ' 色号'
  beadsMeta.textContent = '2.6mm 约 ' + dims.miniCm + 'cm · 5mm 约 ' + dims.stdCm + 'cm' + (plan.length > 48 ? ' · 预览前 48 色' : '')
  beadsList.replaceChildren()
  for (const row of plan.slice(0,48)) {
    const pill = document.createElement('button')
    pill.type = 'button'
    pill.className = 'bead-pill'
    pill.title = row.code + ' ' + row.name + ' · 吸取匹配色'
    const dot = document.createElement('span')
    dot.className = 'bead-dot'
    dot.style.background = row.hex
    pill.append(dot, row.code + ' × ' + row.count)
    pill.onclick = () => {
      setActiveColor(row.hex)
      showToast('已吸取 ' + row.code + ' ' + row.name)
    }
    beadsList.appendChild(pill)
  }
  stockPage = 0
  updatePlan()
}

function renderAll() {
  renderEditor()
  renderFramesStrip()
  renderBeadsStats()
  previewFrameIdx = activeFrameIdx
  drawFrameOnMiniCanvas(previewCanvas, currentFrame())
  restartPreviewLoop()
}

// Build Palette Swatches (prepend Studio fursona colors when arriving from Studio)
const swatchColors = studioSpec
  ? Array.from(new Set([...studioSpec.colors, ...FURRY_SWATCH_PALETTE]))
  : FURRY_SWATCH_PALETTE
for (const hex of swatchColors) {
  const sw = document.createElement('button')
  sw.type = 'button'
  sw.className = `swatch${hex === activeColor ? ' selected' : ''}`
  sw.style.background = hex
  sw.dataset.hex = hex
  sw.title = hex
  sw.onclick = () => {
    setActiveColor(hex)
    if (activeTool === 'eraser' || activeTool === 'eyedropper') setActiveTool('brush')
  }
  paletteGrid.appendChild(sw)
}

// Build Starter Templates
for (const tpl of STARTER_TEMPLATES) {
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.className = 'btn'
  btn.textContent = `${tpl.emoji} ${tpl.zhName.split(' ')[0]}`
  btn.onclick = () => {
    pushUndo()
    project.size = 16
    project.fps = tpl.fps
    project.frames = tpl.frames.map(cloneFrame)
    activeFrameIdx = 0
    fpsRange.value = String(project.fps)
    fpsVal.textContent = `${project.fps} FPS`
    syncSizeButtons()
    renderAll()
    showToast(`已载入「${tpl.zhName}」2 帧动效底稿！`)
  }
  templatesList.appendChild(btn)
}

function syncSizeButtons() {
  document.querySelectorAll<HTMLButtonElement>('[data-size]').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.size) === project.size)
  })
}

// Canvas Pointer Painting
function pointerToPixel(e: PointerEvent): { x: number; y: number } {
  const rect = editorCanvas.getBoundingClientRect()
  const x = Math.floor(((e.clientX - rect.left) / rect.width) * project.size)
  const y = Math.floor(((e.clientY - rect.top) / rect.height) * project.size)
  return {
    x: Math.max(0, Math.min(project.size - 1, x)),
    y: Math.max(0, Math.min(project.size - 1, y)),
  }
}

function applyToolAt(x: number, y: number, forceErase: boolean) {
  const frame = currentFrame()
  const tool: ToolId = forceErase ? 'eraser' : activeTool

  if (tool === 'eyedropper') {
    const picked = frame[y * project.size + x]
    if (picked) {
      setActiveColor(picked)
      setActiveTool('brush')
      showToast(`💧 已吸色 ${picked}`)
    }
    return
  }

  if (tool === 'recolor') {
    const targetHex = frame[y * project.size + x]
    if (!targetHex || targetHex === activeColor) return
    pushUndo()
    let total = 0
    for (const f of project.frames) {
      total += replaceColorInFrame(f, targetHex, activeColor)
    }
    renderAll()
    showToast(`🎨 已将全动画 ${total} 个像素从 ${targetHex} 替换为 ${activeColor}！`)
    return
  }

  if (tool === 'fill') {
    pushUndo()
    if (floodFill(frame, project.size, x, y, activeColor, mirrorX)) {
      renderAll()
    }
    return
  }

  const color = tool === 'eraser' ? '' : activeColor
  if (!strokeMutated) {
    pushUndo()
    strokeMutated = true
  }
  if (paintPixel(frame, project.size, x, y, color, mirrorX)) {
    renderEditor()
  }
}

editorCanvas.addEventListener('contextmenu', (e) => e.preventDefault())
editorCanvas.addEventListener('pointerdown', (e) => {
  editorCanvas.setPointerCapture(e.pointerId)
  isPointerDown = true
  strokeMutated = false
  const { x, y } = pointerToPixel(e)
  applyToolAt(x, y, e.button === 2)
})

editorCanvas.addEventListener('pointermove', (e) => {
  const { x, y } = pointerToPixel(e)
  cursorCoord.textContent = `${x + 1}, ${y + 1}`
  if (!isPointerDown) return
  if (activeTool === 'brush' || activeTool === 'eraser' || e.buttons === 2) {
    applyToolAt(x, y, e.buttons === 2)
  }
})

const finishStroke = () => {
  if (isPointerDown) {
    isPointerDown = false
    if (strokeMutated) {
      strokeMutated = false
      renderFramesStrip()
      renderBeadsStats()
    }
  }
}
editorCanvas.addEventListener('pointerup', finishStroke)
editorCanvas.addEventListener('pointercancel', finishStroke)

// Tool & Toggle Bindings
document.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach((btn) => {
  btn.onclick = () => setActiveTool(btn.dataset.tool as ToolId)
})

document.querySelectorAll<HTMLButtonElement>('[data-size]').forEach((btn) => {
  btn.onclick = () => {
    const nextSize = Number(btn.dataset.size) as 16 | 24 | 32
    if (nextSize === project.size) return
    pushUndo()
    project.frames = project.frames.map((f) => resizeFrameNearest(f, project.size, nextSize))
    project.size = nextSize
    syncSizeButtons()
    renderAll()
    showToast(`画布已切换为 ${nextSize}×${nextSize}`)
  }
})

const quickColor = document.querySelector<HTMLInputElement>('#quickColor')!
quickColor.oninput = () => { setActiveColor(quickColor.value); setActiveTool('brush') }
document.getElementById('quickUndo')!.onclick = () => document.getElementById('btnUndo')!.click()
document.getElementById('quickRedo')!.onclick = () => document.getElementById('btnRedo')!.click()
colorPicker.oninput = () => setActiveColor(colorPicker.value)

const btnMirror = document.getElementById('btnMirror')!
btnMirror.onclick = () => {
  mirrorX = !mirrorX
  btnMirror.classList.toggle('active', mirrorX)
  renderEditor()
}

const btnOnion = document.getElementById('btnOnion')!
btnOnion.onclick = () => {
  onionSkin = !onionSkin
  btnOnion.classList.toggle('active', onionSkin)
  renderEditor()
}

const btnGrid = document.getElementById('btnGrid')!
btnGrid.onclick = () => {
  showGrid = !showGrid
  btnGrid.classList.toggle('active', showGrid)
  renderEditor()
}

document.getElementById('btnClear')!.onclick = () => {
  pushUndo()
  project.frames[activeFrameIdx] = createEmptyFrame(project.size)
  renderAll()
}

document.getElementById('btnUndo')!.onclick = () => {
  const prev = undoStack.pop()
  if (!prev) return
  redoStack.push(revision())
  applyRevision(prev)
}

document.getElementById('btnRedo')!.onclick = () => {
  const next = redoStack.pop()
  if (!next) return
  undoStack.push(revision())
  applyRevision(next)
}

// Frame Management
document.getElementById('btnAddFrame')!.onclick = () => {
  if (project.frames.length >= 8) {
    showToast('最多支持 8 帧动画')
    return
  }
  pushUndo()
  project.frames.splice(activeFrameIdx + 1, 0, cloneFrame(currentFrame()))
  activeFrameIdx++
  renderAll()
}

document.getElementById('btnDelFrame')!.onclick = () => {
  if (project.frames.length <= 1) {
    showToast('至少保留 1 帧')
    return
  }
  pushUndo()
  project.frames.splice(activeFrameIdx, 1)
  activeFrameIdx = Math.max(0, activeFrameIdx - 1)
  renderAll()
}

// No interval for a paused, hidden, offscreen or single-frame preview.
const btnPlay = document.getElementById('btnPlay')!
let previewTimer: number | null = null

function restartPreviewLoop() {
  if (previewTimer) window.clearInterval(previewTimer)
  previewTimer = null
  btnPlay.classList.toggle('active', isPlaying)
  btnPlay.textContent = isPlaying ? '⏸ 暂停' : '▶ 播放'
  if (!isPlaying || project.frames.length < 2 || document.hidden || !previewVisible) return
  previewTimer = window.setInterval(() => {
    if (document.hidden) return
    previewFrameIdx = (previewFrameIdx + 1) % project.frames.length
    drawFrameOnMiniCanvas(previewCanvas, project.frames[previewFrameIdx])
  }, Math.round(1000 / project.fps))
}

btnPlay.onclick = () => {
  isPlaying = !isPlaying
  restartPreviewLoop()
}

document.addEventListener('visibilitychange', restartPreviewLoop)
window.addEventListener('pagehide', () => { if (previewTimer) clearInterval(previewTimer) })
window.addEventListener('pageshow', restartPreviewLoop)
reduced.addEventListener('change', () => {
  if (reduced.matches) { isPlaying = false; restartPreviewLoop() }
})
if ('IntersectionObserver' in window) {
  new IntersectionObserver(entries => {
    previewVisible = entries[entries.length-1].isIntersecting
    restartPreviewLoop()
  }).observe(previewCanvas)
}

fpsRange.oninput = () => {
  project.fps = Number(fpsRange.value)
  fpsVal.textContent = `${project.fps} FPS`
  restartPreviewLoop()
}

// Photo-to-Pixel Converter
document.getElementById('btnPhoto')!.onclick = () => photoInput.click()
const projectFile = document.querySelector<HTMLInputElement>('#projectFile')!
document.getElementById('btnSaveProject')!.onclick = () => {
  const file = JSON.stringify({format:'pawpixel', version:1, data:encodeProjectToToken(project)})
  downloadBlob(new Blob([file],{type:'application/json'}), 'PawPixel-' + project.size + 'px.json')
}
document.getElementById('btnOpenProject')!.onclick = () => projectFile.click()
projectFile.onchange = async () => {
  const file = projectFile.files?.[0]
  projectFile.value = ''
  if (!file) return
  try {
    if (file.size > 180000) throw new Error('size')
    const raw = JSON.parse(await file.text())
    const state = raw?.format === 'pawpixel' && raw.version === 1 && typeof raw.data === 'string' && decodeProjectFromToken(raw.data)
    if (!state) throw new Error('invalid')
    pushUndo()
    applyRevision({ ...state, index: 0 })
    showToast('已打开工程，可撤销回到上一份作品')
  } catch {
    showToast('无法读取工程，原画布未变')
  }
}

let photoVersion = 0
photoInput.onchange = async () => {
  const file = photoInput.files?.[0]
  photoInput.value = ''
  if (!file || !file.type.startsWith('image/')) return
  const version = ++photoVersion
  const size = project.size
  const target = currentFrame()
  const url = URL.createObjectURL(file)
  const c = document.createElement('canvas')
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    if (version !== photoVersion || size !== project.size || target !== currentFrame()) return
    const side = Math.min(img.naturalWidth, img.naturalHeight)
    if (!side) throw new Error('image')
    // Read at most 256 × 256 pixels, even for a high-resolution camera image.
    c.width = c.height = Math.min(side, size * 8)
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, c.width, c.height)
    const data = ctx.getImageData(0, 0, c.width, c.height).data
    pushUndo()
    project.frames[activeFrameIdx] = quantizeRgbaToFrame(data, c.width, c.height, size)
    renderAll()
    showToast('已居中裁切并转成像素画，可撤销')
  } catch {
    showToast('无法打开图片，请换一张 PNG、JPG 或 WebP')
  } finally {
    URL.revokeObjectURL(url)
    c.width = c.height = 1
  }
}

// Exporters & Share
document.getElementById('btnExportGif')!.onclick = () => {
  const blob = exportAnimatedGifBlob(project.frames, project.size, project.fps, 256)
  downloadBlob(blob, `PawPixel_${project.size}px_${project.frames.length}f.gif`)
  showToast('🎞️ 真透明动态 GIF89a 导出成功！可直接导入 QQ/微信表情包')
}

document.getElementById('btnExportPng')!.onclick = async () => {
  const blob = await exportFramePngBlob(currentFrame(), project.size, 512)
  downloadBlob(blob, `PawPixel_${project.size}px_512.png`)
  showToast('🖼️ 512px 无损透明 PNG 导出成功！')
}

document.getElementById('btnExportPerler')!.onclick = async () => {
  if (beads.length > 360 && activeBeadBrand === 'simple') {
    return showToast('自定义颜色太多，请选择参考色卡或导出完整 CSV')
  }
  const withQr = (document.getElementById('chkPerlerQr') as HTMLInputElement | null)?.checked !== false
  const blob = await exportPerlerBlueprintPngBlob(currentFrame(), project.size, activeBeadBrand, withQr)
  downloadBlob(blob, `PawPixel_${activeBeadBrand}_${project.size}x${project.size}.png`)
  showToast(`🧿 ${activeBeadBrand.toUpperCase()} 拼豆色号图纸 PNG 导出成功！`)
}

document.querySelectorAll<HTMLButtonElement>('[data-brand]').forEach((btn) => {
  btn.onclick = () => {
    activeBeadBrand = (btn.dataset.brand as BeadBrand) || 'mard'
    document.querySelectorAll<HTMLButtonElement>('[data-brand]').forEach((b) => {
      b.classList.toggle('active', b.dataset.brand === activeBeadBrand)
    })
    renderBeadsStats()
  }
})

document.getElementById('btnSnapBeads')!.onclick = () => {
  const targetBrand = activeBeadBrand === 'simple' ? 'mard' : activeBeadBrand
  pushUndo()
  project.frames[activeFrameIdx] = snapFrameToBeadPalette(currentFrame(), targetBrand)
  renderAll()
  showToast(`🧲 已按 CIE Lab 吸附至最接近的 ${targetBrand.toUpperCase()} 真实豆色！`)
}

document.getElementById('btnCopyShopping')!.onclick = async () => {
  const text = suppliesText(supplies(), activeBeadBrand, project.size, copies(), spare())
  try {
    await navigator.clipboard.writeText(text)
    showToast('📋 已复制带尺寸与色号的拼豆采购清单！')
  } catch {
    fallback.hidden = false
    fallback.value = text
    fallback.select()
    showToast('请手动复制清单')
  }
}

document.getElementById('btnExportSprite')!.onclick = async () => {
  const blob = await exportSpriteSheetPngBlob(project.frames, project.size, 16)
  downloadBlob(blob, `PawPixel_SpriteSheet_${project.frames.length}f.png`)
  showToast('🕹️ 精灵表 Sprite Sheet 导出成功！')
}

document.getElementById('btnShare')!.onclick = async () => {
  const token = encodeProjectToToken(project)
  if (token.length > 16000) return showToast('作品较大，建议用「保存工程」发给朋友。')
  const url = `${window.location.origin}${window.location.pathname}#px=${token}`
  window.history.replaceState(null, '', `#px=${token}`)
  try {
    await navigator.clipboard.writeText(url)
    showToast('🔗 已复制像素动图分享链接，发给朋友直接打开看！')
  } catch {
    showToast('🔗 分享链接已更新到地址栏！')
  }
}

// Keyboard Shortcuts
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    if (e.shiftKey) (document.getElementById('btnRedo') as HTMLButtonElement).click()
    else (document.getElementById('btnUndo') as HTMLButtonElement).click()
    return
  }
  const k = e.key.toLowerCase()
  if (k === 'b') setActiveTool('brush')
  else if (k === 'e') setActiveTool('eraser')
  else if (k === 'g') setActiveTool('fill')
  else if (k === 'i') setActiveTool('eyedropper')
  else if (k === 'm') btnMirror.click()
  else if (k === 'o') btnOnion.click()
})

syncSizeButtons()
setActiveTool(activeTool)
renderAll()
if (studioSpec) {
  const who = studioSpec.name ? `「${studioSpec.name}」` : '兽设'
  showToast(`已载入来自兽设联动页的${who}配色，可直接导 GIF 或算拼豆缺口！`)
}
