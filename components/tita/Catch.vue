<script setup lang="ts">
const props = defineProps<{ active?: boolean }>()

const t = useTita()

type Screen = 'start' | 'playing' | 'paused' | 'over'
interface Item { x: number; y: number; vy: number; e: string; bad: boolean; pts: number; rot: number; spin: number }
interface Part { x: number; y: number; vx: number; vy: number; life: number; c: string; r: number }
interface Float { x: number; y: number; life: number; text: string; c: string }

const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'
const BASKET_W = 70
const BASKET_H = 42
const INK = '#4a2f6b'

const screen = ref<Screen>('start')
const score = ref(0)
const lives = ref(3)
const streak = ref(0)
const comboKey = ref(0)
const newRecord = ref(false)
const best = t.persist<number>('catchBest', 0)

const arena = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)

let ctx: CanvasRenderingContext2D | null = null
let W = 300
let H = 400
let dpr = 1
let raf = 0
let lastTs = 0
let elapsed = 0
let spawnT = 0
let basketX = 150
let basketVx = 0
let squash = 0
let flash = 0
let dragging = false
let dragId = -1
const keys = { left: false, right: false }
let items: Item[] = []
let parts: Part[] = []
let floats: Float[] = []
let ro: ResizeObserver | null = null

const mult = computed(() => 1 + Math.floor(streak.value / 5))
const basketTop = () => H - BASKET_H - 14

function resize() {
  const el = arena.value
  const cv = canvas.value
  if (!el || !cv) return
  const r = el.getBoundingClientRect()
  const nw = Math.max(1, Math.round(r.width))
  const nh = Math.max(1, Math.round(r.height))
  const ratio = W > 0 ? basketX / W : 0.5
  W = nw
  H = nh
  dpr = Math.min(2, window.devicePixelRatio || 1)
  cv.width = Math.round(W * dpr)
  cv.height = Math.round(H * dpr)
  ctx = cv.getContext('2d')
  basketX = Math.max(BASKET_W / 2, Math.min(W - BASKET_W / 2, ratio * W))
  draw()
}

function spawn() {
  const badP = Math.min(0.3, 0.16 + elapsed * 0.002)
  const speed = Math.min(330, 130 + elapsed * 3.2) * (0.9 + Math.random() * 0.25)
  let e: string
  let pts = 1
  let bad = false
  const r = Math.random()
  if (r < badP) {
    bad = true
    e = Math.random() < 0.5 ? '🥦' : '🫑'
    pts = 0
  } else {
    const g = Math.random()
    if (g < 0.4) e = '🍰'
    else if (g < 0.75) e = '🧁'
    else if (g < 0.93) { e = '🍓'; pts = 2 } else { e = '🎁'; pts = 3 }
  }
  items.push({
    x: 22 + Math.random() * (W - 44), y: -24, vy: speed, e, bad, pts,
    rot: (Math.random() - 0.5) * 0.4, spin: (Math.random() - 0.5) * 1.6,
  })
}

function burstParts(x: number, y: number, colors: string[], n = 10) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const s = 60 + Math.random() * 140
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, life: 0.5 + Math.random() * 0.3, c: colors[i % colors.length]!, r: 2 + Math.random() * 3 })
  }
  if (parts.length > 160) parts.splice(0, parts.length - 160)
}

function loseLife() {
  lives.value--
  streak.value = 0
  flash = 0.45
  t.sfx('wrong')
  t.buzz(60)
  if (lives.value <= 0) gameOver()
}

function goodCatch(it: Item) {
  streak.value++
  comboKey.value++
  const gain = it.pts * (1 + Math.floor(streak.value / 5))
  score.value += gain
  squash = 1
  t.sfx('coin')
  t.buzz(8)
  burstParts(it.x, it.y, ['#ff7eb6', '#ffd166', '#7cc8ff', '#8fe3c4'])
  floats.push({ x: it.x, y: it.y - 10, life: 0.9, text: `+${gain}`, c: it.pts >= 3 ? '#ffd166' : '#fff' })
  if (score.value >= 20) t.complete('catch')
  if (score.value >= 30) t.findSticker('star', arena.value ?? undefined)
}

function update(dt: number) {
  elapsed += dt
  spawnT -= dt
  if (spawnT <= 0) {
    spawn()
    spawnT = Math.max(0.34, 0.95 - elapsed * 0.011) * (0.8 + Math.random() * 0.4)
  }
  /* basket: keyboard + tilt (drag sets position directly) */
  const prev = basketX
  if (!dragging) {
    let v = 0
    if (keys.left) v -= 420
    if (keys.right) v += 420
    if (t.state.motion === 'on') v += t.state.tilt.x * 620
    basketX += v * dt
  }
  basketX = Math.max(BASKET_W / 2, Math.min(W - BASKET_W / 2, basketX))
  basketVx = (basketX - prev) / Math.max(dt, 0.001)

  const top = basketTop()
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i]!
    it.y += it.vy * dt
    it.rot += it.spin * dt
    if (it.y > top - 8 && it.y < top + 18 && Math.abs(it.x - basketX) < BASKET_W / 2 + 2) {
      items.splice(i, 1)
      if (it.bad) {
        burstParts(it.x, it.y, ['#ef5b5b', '#8fc46a'], 8)
        loseLife()
        if (screen.value !== 'playing') return
      } else goodCatch(it)
    } else if (it.y > H + 40) items.splice(i, 1)
  }
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]!
    p.life -= dt
    p.vy += 420 * dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    if (p.life <= 0) parts.splice(i, 1)
  }
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i]!
    f.life -= dt
    f.y -= 50 * dt
    if (f.life <= 0) floats.splice(i, 1)
  }
  squash = Math.max(0, squash - dt * 5)
  flash = Math.max(0, flash - dt * 1.6)
}

function rr(x: number, y: number, w: number, h: number, r: number) {
  const c = ctx!
  c.beginPath()
  c.moveTo(x + r, y)
  c.arcTo(x + w, y, x + w, y + h, r)
  c.arcTo(x + w, y + h, x, y + h, r)
  c.arcTo(x, y + h, x, y, r)
  c.arcTo(x, y, x + w, y, r)
  c.closePath()
}

function drawBasket() {
  const c = ctx!
  const top = basketTop()
  const sq = squash * 0.12
  c.save()
  c.translate(basketX, top + BASKET_H)
  c.rotate(Math.max(-0.18, Math.min(0.18, basketVx / 3000)))
  c.scale(1 + sq, 1 - sq)
  c.translate(0, -BASKET_H)
  c.lineWidth = 3
  c.strokeStyle = INK
  c.lineJoin = 'round'
  /* body */
  c.fillStyle = '#f0b866'
  c.beginPath()
  c.moveTo(-BASKET_W / 2 + 4, 8)
  c.lineTo(BASKET_W / 2 - 4, 8)
  c.lineTo(BASKET_W / 2 - 12, BASKET_H)
  c.lineTo(-BASKET_W / 2 + 12, BASKET_H)
  c.closePath()
  c.fill()
  c.stroke()
  /* weave */
  c.save()
  c.clip()
  c.lineWidth = 1.6
  c.strokeStyle = 'rgba(74,47,107,.55)'
  for (let y = 18; y < BASKET_H; y += 10) {
    c.beginPath(); c.moveTo(-BASKET_W / 2, y); c.lineTo(BASKET_W / 2, y); c.stroke()
  }
  for (let x = -BASKET_W / 2 + 6; x < BASKET_W / 2; x += 11) {
    c.beginPath(); c.moveTo(x, 8); c.lineTo(x * 0.85, BASKET_H); c.stroke()
  }
  c.restore()
  /* rim */
  c.lineWidth = 3
  c.fillStyle = '#ff9f6b'
  rr(-BASKET_W / 2, 0, BASKET_W, 11, 5)
  c.fill()
  c.stroke()
  c.fillStyle = 'rgba(255,255,255,.55)'
  rr(-BASKET_W / 2 + 7, 3, 16, 3, 1.5)
  c.fill()
  c.restore()
}

function draw() {
  const c = ctx
  if (!c) return
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  c.clearRect(0, 0, W, H)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = `34px ${EMOJI_FONT}`
  for (const it of items) {
    c.save()
    c.translate(it.x, it.y)
    c.rotate(it.rot)
    c.fillText(it.e, 0, 0)
    c.restore()
  }
  drawBasket()
  for (const p of parts) {
    c.globalAlpha = Math.max(0, Math.min(1, p.life * 2))
    c.fillStyle = p.c
    c.beginPath()
    c.arc(p.x, p.y, p.r, 0, Math.PI * 2)
    c.fill()
  }
  c.globalAlpha = 1
  c.font = '800 20px "Mochiy Pop One", "Mitr", sans-serif'
  c.lineWidth = 4
  c.strokeStyle = INK
  c.lineJoin = 'round'
  for (const f of floats) {
    c.globalAlpha = Math.max(0, Math.min(1, f.life * 2))
    c.strokeText(f.text, f.x, f.y)
    c.fillStyle = f.c
    c.fillText(f.text, f.x, f.y)
  }
  c.globalAlpha = 1
  if (flash > 0) {
    c.fillStyle = `rgba(239,68,68,${flash * 0.55})`
    c.fillRect(0, 0, W, H)
  }
}

function loop(ts: number) {
  raf = requestAnimationFrame(loop)
  const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016
  lastTs = ts
  update(dt)
  draw()
}

function startLoop() {
  if (raf) return
  lastTs = 0
  raf = requestAnimationFrame(loop)
}
function stopLoop() {
  if (raf) cancelAnimationFrame(raf)
  raf = 0
}

function startGame() {
  t.sfx('levelup')
  t.buzz(15)
  items = []
  parts = []
  floats = []
  elapsed = 0
  spawnT = 0.5
  score.value = 0
  lives.value = 3
  streak.value = 0
  newRecord.value = false
  flash = 0
  basketX = W / 2
  screen.value = 'playing'
  startLoop()
}

function gameOver() {
  stopLoop()
  screen.value = 'over'
  if (score.value > best.value) {
    best.value = score.value
    newRecord.value = score.value > 0
  }
  if (score.value >= 20) t.complete('catch')
  if (score.value >= 30) t.findSticker('star', arena.value ?? undefined)
  if (newRecord.value) t.sfx('fanfare')
  draw()
}

function pause() {
  if (screen.value !== 'playing') return
  stopLoop()
  screen.value = 'paused'
  keys.left = keys.right = false
  dragging = false
}
function resume() {
  t.sfx('tap')
  screen.value = 'playing'
  startLoop()
}

/* ---------- input ---------- */
function setFromPointer(e: PointerEvent) {
  const r = canvas.value!.getBoundingClientRect()
  basketX = Math.max(BASKET_W / 2, Math.min(W - BASKET_W / 2, e.clientX - r.left))
}
function onDown(e: PointerEvent) {
  if (screen.value !== 'playing') return
  dragging = true
  dragId = e.pointerId
  canvas.value?.setPointerCapture(e.pointerId)
  setFromPointer(e)
}
function onMove(e: PointerEvent) {
  if (!dragging || e.pointerId !== dragId) return
  setFromPointer(e)
}
function onUp(e: PointerEvent) {
  if (e.pointerId !== dragId) return
  dragging = false
  dragId = -1
}
function onKey(e: KeyboardEvent, down: boolean) {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  if (screen.value !== 'playing' || !props.active) return
  e.preventDefault()
  if (e.key === 'ArrowLeft') keys.left = down
  else keys.right = down
}
const onKeyDown = (e: KeyboardEvent) => onKey(e, true)
const onKeyUp = (e: KeyboardEvent) => onKey(e, false)
function onVis() {
  if (document.hidden) pause()
}

async function onTilt() {
  t.sfx('tap')
  const ok = await t.enableMotion()
  if (ok) t.toast('เอียงมือถือเพื่อบังคับตะกร้าได้แล้ว!', '📳')
}

watch(() => props.active, (a) => {
  if (!a) pause()
})

onMounted(() => {
  if (arena.value) {
    ro = new ResizeObserver(() => resize())
    ro.observe(arena.value)
  }
  resize()
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  document.addEventListener('visibilitychange', onVis)
})

onBeforeUnmount(() => {
  stopLoop()
  ro?.disconnect()
  ro = null
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  document.removeEventListener('visibilitychange', onVis)
})
</script>

<template>
  <div class="ti-catch">
    <header class="ti-head">
      <span class="ti-ep">EP.7</span>
      <h2 class="ti-title">
        มินิเกม: รับเค้ก!
      </h2>
      <p class="ti-sub">
        ลากตะกร้ารับของหวาน หลบผักให้ได้!
      </p>
    </header>

    <div ref="arena" class="ti-catch-arena">
      <div class="ti-catch-cloud is-a" aria-hidden="true">
        ☁️
      </div>
      <div class="ti-catch-cloud is-b" aria-hidden="true">
        ☁️
      </div>
      <div class="ti-catch-cloud is-c" aria-hidden="true">
        ☁️
      </div>
      <canvas
        ref="canvas"
        class="ti-catch-cv"
        aria-label="พื้นที่เล่นเกมรับเค้ก ลากเพื่อเลื่อนตะกร้า"
        @pointerdown="onDown"
        @pointermove="onMove"
        @pointerup="onUp"
        @pointercancel="onUp"
      />

      <!-- HUD -->
      <div v-if="screen === 'playing' || screen === 'paused'" class="ti-catch-hud">
        <div class="ti-catch-hearts" :aria-label="`ชีวิต ${lives}`">
          <span v-for="i in 3" :key="i" :class="{ 'is-lost': i > lives }">{{ i > lives ? '🖤' : '❤️' }}</span>
        </div>
        <div class="ti-catch-score ti-jp">
          {{ score }}
        </div>
      </div>
      <div v-if="screen === 'playing' && streak >= 3" :key="comboKey" class="ti-catch-combo ti-jp">
        x{{ streak }} COMBO!<small v-if="mult > 1"> ×{{ mult }}</small>
      </div>

      <!-- start -->
      <div v-if="screen === 'start'" class="ti-catch-ov">
        <div class="ti-catch-panel ti-card">
          <div class="ti-catch-big">
            🧺
          </div>
          <div class="ti-catch-legend">
            <span><b>🍰 🧁</b> +1</span>
            <span><b>🍓</b> +2</span>
            <span><b>🎁</b> +3</span>
            <span class="is-bad"><b>🥦 🫑</b> เสียหัวใจ</span>
          </div>
          <p class="ti-catch-hint">
            ลากนิ้วเพื่อเลื่อนตะกร้า · ได้ 20 แต้มรับตั๋วกาชา
          </p>
          <div class="ti-chip">
            🏆 สูงสุด: {{ best }}
          </div>
          <button class="ti-btn is-block" @click="startGame">
            🧺 เริ่มเกม
          </button>
        </div>
      </div>

      <!-- game over -->
      <div v-else-if="screen === 'over'" class="ti-catch-ov">
        <div class="ti-catch-panel ti-card">
          <div class="ti-catch-over ti-jp">
            GAME OVER
          </div>
          <div class="ti-catch-final ti-jp">
            {{ score }}
          </div>
          <div v-if="newRecord" class="ti-catch-record ti-jp">
            ✨ NEW RECORD! ✨
          </div>
          <div class="ti-chip">
            🏆 สูงสุด: {{ best }}
          </div>
          <p class="ti-catch-hint">
            {{ score >= 30 ? 'สุดยอดนักล่าเค้ก! 🌟' : score >= 20 ? 'ผ่านภารกิจแล้ว! 🎉' : 'เกือบแล้ว ลองอีกทีนะ ต้อง 20 แต้ม' }}
          </p>
          <button class="ti-btn is-block" @click="startGame">
            เล่นอีกครั้ง
          </button>
        </div>
      </div>

      <!-- paused -->
      <button v-else-if="screen === 'paused'" class="ti-catch-ov ti-catch-pause" @click="resume">
        <span class="ti-card ti-catch-panel">⏸ หยุดชั่วคราว — แตะเพื่อเล่นต่อ</span>
      </button>
    </div>

    <div class="ti-catch-foot">
      <button v-if="t.state.motion === 'off'" class="ti-btn is-ghost is-sm" @click="onTilt">
        📳 เอียงมือถือเพื่อบังคับ
      </button>
      <span v-else-if="t.state.motion === 'on'" class="ti-chip">📳 เอียงมือถือเพื่อบังคับได้</span>
      <span v-else class="ti-chip">⌨️ ลาก หรือใช้ ← → ก็ได้</span>
    </div>
  </div>
</template>

<style scoped>
.ti-catch {
  width: 100%;
  max-width: 440px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.ti-catch-arena {
  position: relative;
  width: 100%;
  height: min(56dvh, 440px);
  border: 3px solid var(--ink);
  border-radius: 18px;
  box-shadow: 5px 6px 0 rgba(74, 47, 107, .45);
  background: linear-gradient(180deg, #bfe6ff 0%, #e4f4ff 55%, #fdeaf5 100%);
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
}
.ti-catch-arena::after {
  content: '';
  position: absolute; left: 0; right: 0; bottom: 0; height: 12px;
  background: repeating-linear-gradient(90deg, #8fe3c4 0 14px, #7ad6b3 14px 28px);
  border-top: 3px solid var(--ink);
  pointer-events: none;
}
.ti-catch-cloud { position: absolute; font-size: 38px; opacity: .85; pointer-events: none; animation: ti-catch-drift 26s linear infinite; }
.ti-catch-cloud.is-a { top: 14%; left: -12%; }
.ti-catch-cloud.is-b { top: 40%; left: -12%; font-size: 28px; animation-duration: 38s; animation-delay: -14s; opacity: .6; }
.ti-catch-cloud.is-c { top: 62%; left: -12%; font-size: 44px; animation-duration: 50s; animation-delay: -30s; opacity: .5; }
.ti-catch-cv {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
  z-index: 2;
}
.ti-catch-hud {
  position: absolute;
  top: 8px; left: 10px; right: 10px;
  z-index: 3;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  pointer-events: none;
}
.ti-catch-hearts { display: flex; gap: 2px; font-size: 20px; filter: drop-shadow(1px 2px 0 rgba(74, 47, 107, .4)); }
.ti-catch-hearts .is-lost { opacity: .6; }
.ti-catch-score {
  min-width: 44px;
  text-align: center;
  font-size: 22px;
  color: #fff;
  background: var(--pink-deep);
  border: 3px solid var(--ink);
  border-radius: 12px;
  padding: 0 10px;
  line-height: 1.5;
  box-shadow: 2px 3px 0 rgba(74, 47, 107, .45);
}
.ti-catch-combo {
  position: absolute;
  top: 44px; left: 0; right: 0;
  z-index: 3;
  text-align: center;
  pointer-events: none;
  font-size: 22px;
  color: var(--sun);
  -webkit-text-stroke: 5px var(--ink);
  paint-order: stroke fill;
  animation: ti-catch-combopop .45s cubic-bezier(.2, 1.6, .4, 1);
}
.ti-catch-combo small { font-size: 14px; }
.ti-catch-ov {
  position: absolute; inset: 0;
  z-index: 4;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, .35);
  backdrop-filter: blur(2px);
  padding: 12px;
  border: 0;
  width: 100%;
  font: inherit;
  color: var(--ink);
  animation: ti-catch-fade .25s ease both;
}
.ti-catch-pause { cursor: pointer; }
.ti-catch-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 14px 16px;
  width: min(100%, 270px);
  text-align: center;
  font-family: 'Mitr', sans-serif;
}
.ti-catch-big { font-size: 44px; line-height: 1; animation: ti-catch-bob 1.6s ease-in-out infinite; }
.ti-catch-legend {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px 10px;
  font-size: 14px;
  width: 100%;
}
.ti-catch-legend b { font-weight: 500; }
.ti-catch-legend .is-bad { grid-column: 1 / -1; color: #d63d3d; }
.ti-catch-hint { margin: 0; font-family: 'Krub', sans-serif; font-size: 12.5px; opacity: .85; }
.ti-catch-panel .ti-btn { width: 100%; }
.ti-catch-over { font-size: 22px; color: var(--pink-deep); }
.ti-catch-final { font-size: 52px; line-height: 1; }
.ti-catch-record { font-size: 15px; color: #e08a00; animation: ti-catch-combopop .6s ease infinite alternate; }
.ti-catch-foot { min-height: 40px; display: flex; align-items: center; justify-content: center; }

@keyframes ti-catch-drift { from { transform: translateX(0); } to { transform: translateX(520px); } }
@keyframes ti-catch-combopop { from { transform: scale(.4); } to { transform: scale(1); } }
@keyframes ti-catch-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes ti-catch-bob { 0%, 100% { transform: translateY(0) rotate(-4deg); } 50% { transform: translateY(-5px) rotate(4deg); } }

@media (max-height: 640px) {
  .ti-catch { gap: 4px; }
  .ti-catch-arena { height: min(52dvh, 440px); }
  .ti-catch-panel { padding: 10px 14px; gap: 5px; }
  .ti-catch-big { font-size: 34px; }
  .ti-catch-final { font-size: 42px; }
}
@media (prefers-reduced-motion: reduce) {
  .ti-catch-cloud, .ti-catch-big { animation: none; }
  .ti-catch-record { animation: none; }
}
</style>
