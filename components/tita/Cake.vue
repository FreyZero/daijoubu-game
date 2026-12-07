<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from 'vue'

const props = defineProps<{ active?: boolean }>()
const t = useTita()
const TITA = useTitaContent()

/* ---------- static cake geometry (deterministic, SSR-safe) ---------- */
const N = TITA.candles
const r2 = (n: number) => Math.round(n * 100) / 100

interface Tier { x: number; y: number; w: number; h: number; frost: string }
const TIERS: Tier[] = [
  { x: 20, y: 160, w: 220, h: 72, frost: '#ff9ec7' },
  { x: 52, y: 118, w: 156, h: 42, frost: '#ffc2dc' },
  { x: 78, y: 84, w: 104, h: 34, frost: '#ff9ec7' },
]
const DRIPS = TIERS.map((tr, ti) => {
  const n = Math.floor(tr.w / 24)
  return Array.from({ length: n }, (_, i) => ({
    x: r2(tr.x + 8 + i * ((tr.w - 28) / (n - 1))),
    h: r2(10 + 12 * Math.abs(Math.sin(i * 2.3 + ti * 1.7))),
  }))
})
const SPR_COLORS = ['#7cc8ff', '#ffd166', '#8fe3c4', '#a78bfa', '#ffffff']
const SPRINKLES = TIERS.map((tr, ti) => Array.from({ length: Math.floor(tr.w / 14) }, (_, i) => ({
  x: r2(tr.x + 8 + ((i * 37.7 + ti * 11) % (tr.w - 16))),
  y: r2(tr.y + 24 + ((i * 11 + ti * 5) % Math.max(1, tr.h - 32))),
  rot: (i * 47 + ti * 20) % 180,
  c: SPR_COLORS[(i + ti) % SPR_COLORS.length]!,
})))

/* candle x positions: leave a gap in the middle for the cherry */
const CANDLE_X = (() => {
  const left = Math.ceil(N / 2)
  const out: number[] = []
  for (let i = 0; i < N; i++) {
    out.push(i < left ? 110 - i * 12 : 150 + (i - left) * 12)
  }
  return out.sort((a, b) => a - b)
})()

function starPoints(cx: number, cy: number, R: number, r: number) {
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rad = i % 2 === 0 ? R : r
    pts.push(`${r2(cx + Math.cos(a) * rad)},${r2(cy + Math.sin(a) * rad)}`)
  }
  return pts.join(' ')
}
const STAR_PTS = starPoints(30, 31, 27, 11)

/* ---------- state ---------- */
type Step = 'blow' | 'wish' | 'cut' | 'done'
const step = ref<Step>('blow')
const lit = ref<boolean[]>(Array.from({ length: N }, () => true))
const smoke = ref<boolean[]>(Array.from({ length: N }, () => false))
const litCount = computed(() => lit.value.filter(Boolean).length)
const trickDone = t.persist('cakeTrick', false)
const trickBubble = ref(false)
const banner = ref(false)
const cherryWig = ref(false)
const cut = ref(false)
const halves = computed(() => (cut.value ? ['l', 'r'] : ['m']))
const cutMode = computed(() => step.value === 'cut' && !cut.value)

const stageEl = ref<HTMLElement | null>(null)
const meterEl = ref<HTMLElement | null>(null)
const wishCard = ref<HTMLElement | null>(null)

const timers = new Set<ReturnType<typeof setTimeout>>()
function later(fn: () => void, ms: number) {
  const id = setTimeout(() => { timers.delete(id); fn() }, ms)
  timers.add(id)
}
function clearTimers() {
  timers.forEach(clearTimeout)
  timers.clear()
}

/* ---------- candles ---------- */
function snuff(i: number) {
  if (!lit.value[i] || step.value !== 'blow') return
  lit.value[i] = false
  smoke.value[i] = true
  later(() => { smoke.value[i] = false }, 1400)
  t.sfx('whoosh')
  t.buzz(15)
  checkAllOut()
}
function litIndexes() {
  return lit.value.map((v, i) => (v ? i : -1)).filter(i => i >= 0)
}
function checkAllOut() {
  if (litCount.value > 0) return
  if (!trickDone.value) {
    trickDone.value = true
    later(relight, 1200)
    return
  }
  finish()
}
function relight() {
  if (step.value !== 'blow') return
  const i = Math.floor(Math.random() * N)
  lit.value[i] = true
  trickBubble.value = true
  t.sfx('boing')
  t.buzz([20, 30, 20])
  later(() => { trickBubble.value = false }, 2400)
}
function finish() {
  stopMic()
  step.value = t.isDone('wish') ? 'cut' : 'wish'
  banner.value = true
  later(() => { banner.value = false }, 2800)
  t.sfx('fanfare')
  t.complete('candles')
  t.fireworks()
}

/* ---------- microphone (blow detection) ---------- */
const micState = ref<'off' | 'calib' | 'on'>('off')
const micFailed = ref(false)
let stream: MediaStream | null = null
let actx: AudioContext | null = null
let analyser: AnalyserNode | null = null
let buf: Float32Array<ArrayBuffer> | null = null
let raf = 0
let calibStart = 0
let calibSum = 0
let calibN = 0
let thr = 0.08
let lean = 0
let level = 0
let blowStart = 0
let lastBlow = 0
let lastExt = 0

async function startMic() {
  if (micState.value !== 'off' || step.value !== 'blow') return
  t.sfx('tap')
  micFailed.value = false
  if (!navigator.mediaDevices?.getUserMedia) return micFail()
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    })
  } catch {
    return micFail()
  }
  if (!props.active || step.value !== 'blow') { stopMic(); return }
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) throw new Error('no audio')
    actx = new AC()
    actx.resume().catch(() => {})
    const src = actx.createMediaStreamSource(stream)
    analyser = actx.createAnalyser()
    analyser.fftSize = 1024
    src.connect(analyser)
    buf = new Float32Array(analyser.fftSize)
  } catch {
    return micFail()
  }
  micState.value = 'calib'
  calibStart = performance.now()
  calibSum = 0
  calibN = 0
  thr = 0.08
  blowStart = 0
  raf = requestAnimationFrame(tick)
}
function micFail() {
  stopMic()
  micFailed.value = true
  t.toast('เปิดไมค์ไม่ได้', '🎤', 'แตะที่เปลวไฟแทนได้เลย')
}
function setLean(v: number) {
  stageEl.value?.style.setProperty('--lean', v.toFixed(3))
}
function tick(now: number) {
  raf = requestAnimationFrame(tick)
  if (!analyser || !buf) return
  analyser.getFloatTimeDomainData(buf)
  let sum = 0
  for (let i = 0; i < buf.length; i++) sum += buf[i]! * buf[i]!
  const rms = Math.sqrt(sum / buf.length)
  if (micState.value === 'calib') {
    calibSum += rms
    calibN++
    if (now - calibStart >= 500) {
      thr = Math.max(0.08, (calibSum / Math.max(1, calibN)) * 2.5)
      micState.value = 'on'
    }
    return
  }
  const blowing = rms > thr
  lean += ((blowing && litCount.value > 0 ? 1 : 0) - lean) * 0.25
  setLean(lean)
  level += (Math.min(1, rms / (thr * 2.5)) - level) * 0.35
  if (meterEl.value) meterEl.value.style.width = `${Math.round(level * 100)}%`
  if (blowing) {
    lastBlow = now
    if (!blowStart) blowStart = now
    if (now - blowStart >= 350 && now - lastExt >= 250 && litCount.value > 0) {
      const idx = litIndexes()
      snuff(idx[Math.floor(Math.random() * idx.length)]!)
      lastExt = now
    }
  } else if (now - lastBlow > 120) {
    blowStart = 0
  }
}
function stopMic() {
  if (raf) cancelAnimationFrame(raf)
  raf = 0
  stream?.getTracks().forEach(tr => tr.stop())
  stream = null
  if (actx) actx.close().catch(() => {})
  actx = null
  analyser = null
  buf = null
  micState.value = 'off'
  lean = 0
  level = 0
  blowStart = 0
  setLean(0)
  if (meterEl.value) meterEl.value.style.width = '0%'
}

/* ---------- cherry ---------- */
function tapCherry(e: Event) {
  cherryWig.value = false
  requestAnimationFrame(() => { cherryWig.value = true })
  later(() => { cherryWig.value = false }, 700)
  t.sfx('pop')
  t.buzz(10)
  t.findSticker('cherry', e.currentTarget as Element)
}

/* ---------- wish -> paper star ---------- */
const wishText = ref('')
const fly = ref<null | { x: number; y: number; phase: 'fold' | 'star' | 'fly' }>(null)
function sendWish() {
  if (!wishText.value.trim() || fly.value) return
  const r = wishCard.value?.getBoundingClientRect()
  const x = r ? r.left + r.width / 2 : window.innerWidth / 2
  const y = r ? r.top + r.height / 2 : window.innerHeight * 0.7
  wishText.value = '' // never stored anywhere
  fly.value = { x, y, phase: 'fold' }
  step.value = 'cut'
  t.sfx('tap')
  t.buzz(15)
  later(() => {
    if (!fly.value) return
    fly.value.phase = 'star'
    t.sfx('whoosh')
  }, 650)
  later(() => {
    if (!fly.value) return
    fly.value.phase = 'fly'
    t.sfx('sparkle')
    t.buzz([20, 30, 40])
    t.complete('wish')
  }, 1150)
  later(() => { fly.value = null }, 2600)
}
function skipWish() {
  t.sfx('tap')
  step.value = 'cut'
}

/* ---------- cut the cake ---------- */
const trail = ref<{ x: number; y: number }[]>([])
let dragging = false
let minY = 0
let maxY = 0
const trailPts = computed(() => trail.value.map(p => `${p.x},${p.y}`).join(' '))

function localPt(e: PointerEvent) {
  const r = stageEl.value!.getBoundingClientRect()
  return { x: r2(((e.clientX - r.left) / r.width) * 260), y: r2(((e.clientY - r.top) / r.height) * 250) }
}
function cutDown(e: PointerEvent) {
  if (!cutMode.value || !stageEl.value) return
  dragging = true
  stageEl.value.setPointerCapture(e.pointerId)
  trail.value = [localPt(e)]
  minY = maxY = e.clientY
}
function cutMove(e: PointerEvent) {
  if (!dragging) return
  trail.value.push(localPt(e))
  minY = Math.min(minY, e.clientY)
  maxY = Math.max(maxY, e.clientY)
}
function cutUp() {
  if (!dragging) return
  dragging = false
  const r = stageEl.value!.getBoundingClientRect()
  const bodyH = r.height * (148 / 250)
  const xs = trail.value.map(p => p.x)
  const inside = xs.length > 0 && Math.min(...xs) < 215 && Math.max(...xs) > 45
  if (inside && maxY - minY >= bodyH * 0.6) {
    doCut()
  } else if (trail.value.length > 3) {
    t.sfx('tap')
    t.toast('ปัดยาว ๆ ผ่านเค้กอีกนิด!', '🔪')
  }
  later(() => { trail.value = [] }, 350)
}
function doCut() {
  cut.value = true
  step.value = 'done'
  t.sfx('whoosh')
  t.buzz([20, 40, 30])
  later(() => t.sfx('pop'), 450)
  t.burstAt(stageEl.value, 60)
  t.complete('cut')
}

/* ---------- reset ---------- */
function reset() {
  t.sfx('tap')
  stopMic()
  clearTimers()
  lit.value = lit.value.map(() => true)
  smoke.value = smoke.value.map(() => false)
  step.value = 'blow'
  cut.value = false
  banner.value = false
  trickBubble.value = false
  fly.value = null
  wishText.value = ''
  trail.value = []
  micFailed.value = false
}

watch(() => props.active, (a) => { if (!a) stopMic() })
onBeforeUnmount(() => {
  stopMic()
  clearTimers()
})
</script>

<template>
  <div class="ti-cake">
    <header class="ti-head">
      <span class="ti-ep">EP.1</span>
      <h2 class="ti-title">เป่าเทียนอธิษฐาน</h2>
      <p class="ti-sub">เป่าใส่ไมค์ หรือแตะเปลวไฟก็ได้</p>
    </header>

    <div
      ref="stageEl"
      class="ti-cake-stage"
      :class="{ 'is-cut-mode': cutMode }"
      @pointerdown="cutDown"
      @pointermove="cutMove"
      @pointerup="cutUp"
      @pointercancel="cutUp"
    >
      <div v-if="cut" class="ti-cake-inside" aria-hidden="true">
        <svg viewBox="0 0 260 250">
          <g v-for="(tr, ti) in TIERS" :key="ti">
            <rect :x="tr.x" :y="tr.y" :width="tr.w" :height="tr.h" rx="12" fill="#ffe3b3" />
            <rect :x="tr.x" :y="tr.y + tr.h * 0.28" :width="tr.w" height="7" fill="#fffdf8" />
            <rect :x="tr.x" :y="tr.y + tr.h * 0.58" :width="tr.w" height="6" fill="#ff9ec7" />
            <rect :x="tr.x" :y="tr.y" :width="tr.w" :height="tr.h" rx="12" fill="none" stroke="#4a2f6b" stroke-width="3.5" stroke-linejoin="round" />
          </g>
        </svg>
      </div>

      <div v-for="h in halves" :key="h" class="ti-cake-half" :class="`is-${h}`">
        <svg viewBox="0 0 260 250" class="ti-cake-svg" role="img" aria-label="เค้กวันเกิด">
          <defs>
            <pattern id="ti-cake-stripe-a" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
              <rect width="8" height="8" fill="#fff" /><rect width="4" height="8" fill="#ff7eb6" />
            </pattern>
            <pattern id="ti-cake-stripe-b" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(40)">
              <rect width="8" height="8" fill="#fff" /><rect width="4" height="8" fill="#7cc8ff" />
            </pattern>
          </defs>
          <ellipse cx="130" cy="235" rx="120" ry="9" fill="#fff" stroke="#4a2f6b" stroke-width="3.5" />

          <g v-for="(tr, ti) in TIERS" :key="ti" stroke-linejoin="round">
            <rect :x="tr.x" :y="tr.y" :width="tr.w" :height="tr.h" rx="12" fill="#ffe3b3" />
            <rect :x="tr.x" :y="tr.y + tr.h * 0.58" :width="tr.w" height="7" fill="#fffdf8" />
            <rect :x="tr.x" :y="tr.y" :width="tr.w" :height="tr.h" rx="12" fill="none" stroke="#4a2f6b" stroke-width="3.5" />
            <!-- frosting: outline pass then fill pass hides inner lines -->
            <g v-for="pass in ['s', 'f']" :key="pass" :stroke="pass === 's' ? '#4a2f6b' : 'none'" stroke-width="3.5" :fill="tr.frost">
              <rect :x="tr.x - 3" :y="tr.y - 5" :width="tr.w + 6" height="15" rx="7.5" />
              <rect v-for="(d, di) in DRIPS[ti]" :key="di" :x="d.x" :y="tr.y + 3" width="12" :height="d.h + 4" rx="6" />
            </g>
            <ellipse :cx="tr.x + 20" :cy="tr.y - 1" rx="9" ry="2.2" fill="#fff" opacity=".7" />
            <rect
              v-for="(s, si) in SPRINKLES[ti]"
              :key="si"
              :x="s.x" :y="s.y" width="6" height="2.6" rx="1.3" :fill="s.c"
              :transform="`rotate(${s.rot} ${s.x + 3} ${s.y + 1.3})`"
            />
          </g>

          <!-- candles -->
          <g v-for="(cx, i) in CANDLE_X" :key="i">
            <g :transform="`translate(${cx} 58)`">
              <rect x="-3.8" y="0" width="7.6" height="28" rx="2.5" :fill="`url(#ti-cake-stripe-${i % 2 ? 'a' : 'b'})`" stroke="#4a2f6b" stroke-width="2.5" />
              <line x1="0" y1="0" x2="0" y2="-4" stroke="#4a2f6b" stroke-width="2" stroke-linecap="round" />
            </g>
            <g v-if="lit[i]" :transform="`translate(${cx} 54)`" class="ti-cake-flame-hit" role="button" tabindex="0" :aria-label="`ดับเทียนเล่มที่ ${i + 1}`" @click.stop="snuff(i)" @keydown.enter.prevent="snuff(i)">
              <circle cx="0" cy="-10" r="15" fill="transparent" />
              <g class="ti-cake-flame-lean">
                <g class="ti-cake-flame-flick" :style="{ '--d': `${(i * 0.17).toFixed(2)}s` }">
                  <circle cx="0" cy="-9" r="12" fill="#ffd166" opacity=".3" />
                  <path d="M0,0 C-6.5,-4 -6.5,-12 0,-21 C6.5,-12 6.5,-4 0,0Z" fill="#ffb347" stroke="#4a2f6b" stroke-width="2" stroke-linejoin="round" />
                  <path d="M0,-1 C-3,-4 -3,-8 0,-12 C3,-8 3,-4 0,-1Z" fill="#fff3b0" />
                </g>
              </g>
            </g>
            <path v-if="smoke[i]" class="ti-cake-smoke" :transform="`translate(${cx} 50)`" d="M0,0 q-6,-7 0,-14 q6,-7 0,-14 q-5,-6 0,-12" fill="none" stroke="#b9a9d6" stroke-width="3" stroke-linecap="round" />
          </g>

          <!-- cherry on the very top -->
          <g class="ti-cake-cherry-hit" role="button" tabindex="0" aria-label="เชอร์รีบนยอดเค้ก" @click.stop="tapCherry" @keydown.enter.prevent="tapCherry">
            <g class="ti-cake-cherry" :class="{ 'is-wig': cherryWig }">
              <path d="M130,75 C130,64 136,58 143,56" fill="none" stroke="#4a2f6b" stroke-width="2.6" stroke-linecap="round" />
              <path d="M143,56 C146,50 153,50 156,54 C152,58 147,58 143,56Z" fill="#8fe3c4" stroke="#4a2f6b" stroke-width="2" stroke-linejoin="round" />
              <circle cx="130" cy="80" r="10.5" fill="#f43f5e" stroke="#4a2f6b" stroke-width="3" />
              <ellipse cx="126" cy="76" rx="3" ry="2" fill="#fff" opacity=".85" />
            </g>
            <circle cx="130" cy="72" r="16" fill="transparent" />
          </g>
        </svg>
      </div>

      <div v-if="cut" class="ti-cake-heart" aria-hidden="true">
        <svg viewBox="0 0 60 56">
          <defs>
            <linearGradient id="ti-cake-hg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#ffe3b3" /><stop offset=".3" stop-color="#ffe3b3" />
              <stop offset=".3" stop-color="#fffdf8" /><stop offset=".45" stop-color="#fffdf8" />
              <stop offset=".45" stop-color="#ffb3d1" /><stop offset=".7" stop-color="#ffb3d1" />
              <stop offset=".7" stop-color="#ffe3b3" /><stop offset="1" stop-color="#ffe3b3" />
            </linearGradient>
          </defs>
          <path d="M30,52 C8,36 4,22 8,13 C13,3 26,4 30,14 C34,4 47,3 52,13 C56,22 52,36 30,52Z" fill="url(#ti-cake-hg)" stroke="#4a2f6b" stroke-width="3.5" stroke-linejoin="round" />
          <circle cx="30" cy="9" r="4.5" fill="#f43f5e" stroke="#4a2f6b" stroke-width="2.5" />
        </svg>
      </div>

      <svg v-if="trail.length > 1" class="ti-cake-trail" viewBox="0 0 260 250" aria-hidden="true">
        <polyline :points="trailPts" fill="none" stroke="#4a2f6b" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" opacity=".5" />
        <polyline :points="trailPts" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" />
      </svg>

      <div v-if="trickBubble" class="ti-cake-bubble">ฮึ่ย! เทียนแกล้ง 😈</div>
      <div v-if="banner" class="ti-cake-banner">🎉 สุขสันต์วันเกิด!</div>
    </div>

    <div class="ti-cake-ctl">
      <Transition name="ti-cake-sw" mode="out-in">
        <div v-if="step === 'blow'" key="blow" class="ti-cake-box">
          <p class="ti-cake-count">🕯️ เทียนที่ยังติดอยู่ <b>{{ litCount }}</b>/{{ N }}</p>
          <template v-if="micState === 'off'">
            <button class="ti-btn is-sun" @click="startMic">🎤 เป่าใส่ไมค์</button>
            <small class="ti-cake-note">{{ micFailed ? 'แตะที่เปลวไฟแทนได้เลย' : 'ใช้ไมค์ตรวจเสียงลมเท่านั้น ไม่มีการอัดเสียง' }}</small>
          </template>
          <template v-else>
            <div class="ti-cake-meter" aria-label="ระดับลมเป่า">
              <span class="ti-cake-wind">🌬️</span>
              <div class="ti-cake-bar"><i ref="meterEl" /></div>
            </div>
            <small class="ti-cake-note">{{ micState === 'calib' ? 'กำลังฟังเสียงรอบข้าง... เงียบ ๆ ก่อนนะ' : 'เป่าแรง ๆ ค้างไว้เลย!' }}</small>
            <button class="ti-btn is-sm is-ghost" @click="stopMic">ปิดไมค์</button>
          </template>
        </div>

        <div v-else-if="step === 'wish'" key="wish" ref="wishCard" class="ti-card ti-cake-wish">
          <textarea
            v-model="wishText"
            class="ti-cake-ta"
            maxlength="80"
            rows="2"
            placeholder="พิมพ์คำอธิษฐาน... (ไม่มีใครเห็นนะ)"
          />
          <div class="ti-cake-wrow">
            <span class="ti-cake-cnt">{{ wishText.length }}/80</span>
            <button class="ti-btn is-sm is-lav" @click="skipWish">ข้าม</button>
            <button class="ti-btn is-sm" :disabled="!wishText.trim()" @click="sendWish">🌠 ส่งขึ้นฟ้า</button>
          </div>
        </div>

        <div v-else-if="step === 'cut'" key="cut" class="ti-cake-box">
          <p class="ti-cake-hint">🔪 ปัดผ่านเค้กเพื่อตัด</p>
          <small class="ti-cake-note">ลากนิ้วจากบนลงล่างผ่านกลางเค้กเลย</small>
        </div>

        <div v-else key="done" class="ti-cake-box">
          <p class="ti-cake-hint">🍰 ตัดแล้ว! ชิ้นหัวใจเป็นของ {{ TITA.name }}</p>
        </div>
      </Transition>
      <button class="ti-btn is-sm is-ghost ti-cake-reset" @click="reset">🔁 จุดเทียนใหม่</button>
    </div>

    <div v-if="fly" class="ti-cake-flyroot" aria-hidden="true">
      <div class="ti-cake-fly" :class="`is-${fly.phase}`" :style="{ left: `${fly.x}px`, top: `${fly.y}px`, '--fly-y': `${-(fly.y + 140)}px` }">
        <div v-if="fly.phase === 'fold'" class="ti-cake-fly-note" />
        <svg v-else class="ti-cake-fly-star" viewBox="0 0 60 60">
          <polygon :points="STAR_PTS" fill="#ffd166" stroke="#4a2f6b" stroke-width="3.5" stroke-linejoin="round" />
          <polygon :points="STAR_PTS" fill="none" stroke="#fff6c7" stroke-width="1.2" stroke-linejoin="round" transform="translate(30 31) scale(.55) translate(-30 -31)" />
        </svg>
        <template v-if="fly.phase === 'fly'">
          <span v-for="k in 9" :key="k" class="ti-cake-spark" :style="{ '--sx': `${((k * 37) % 40) - 20}px`, '--sy': `${20 + k * 14}px`, '--sd': `${k * 0.07}s` }">✦</span>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ti-cake { width: 100%; max-width: 440px; display: flex; flex-direction: column; align-items: center; gap: clamp(4px, 1.2dvh, 10px); }
.ti-cake-stage {
  position: relative; width: min(66vw, 260px, 38dvh); aspect-ratio: 260 / 250;
  user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent;
  --lean: 0;
}
.ti-cake-stage.is-cut-mode { touch-action: none; cursor: crosshair; }
.ti-cake-half, .ti-cake-inside { position: absolute; inset: 0; }
.ti-cake-svg, .ti-cake-inside svg { width: 100%; height: 100%; overflow: visible; display: block; filter: drop-shadow(0 4px 0 rgba(74, 47, 107, .18)); }
.ti-cake-half.is-l { clip-path: inset(-20% 50% -20% -20%); animation: ti-cake-split-l .7s cubic-bezier(.2, 1.3, .4, 1) forwards; }
.ti-cake-half.is-r { clip-path: inset(-20% -20% -20% 50%); animation: ti-cake-split-r .7s cubic-bezier(.2, 1.3, .4, 1) forwards; }
@keyframes ti-cake-split-l { to { transform: translateX(-9%) rotate(-3deg); } }
@keyframes ti-cake-split-r { to { transform: translateX(9%) rotate(3deg); } }
.ti-cake-inside svg { filter: none; }

.ti-cake-flame-hit { cursor: pointer; outline: none; }
.ti-cake-flame-lean {
  transform-box: fill-box; transform-origin: 50% 100%;
  transform: translateX(calc(var(--lean) * 3px)) skewX(calc(var(--lean) * -24deg)) scale(calc(1 - var(--lean) * .35));
}
.ti-cake-flame-flick { transform-box: fill-box; transform-origin: 50% 100%; animation: ti-cake-flick .8s ease-in-out infinite alternate; animation-delay: var(--d, 0s); }
@keyframes ti-cake-flick {
  0% { transform: scale(1, 1) rotate(-3deg); }
  50% { transform: scale(.9, 1.1) rotate(2deg); }
  100% { transform: scale(1.06, .94) rotate(-1deg); }
}
.ti-cake-smoke { transform-box: fill-box; animation: ti-cake-smoke 1.3s ease-out forwards; }
@keyframes ti-cake-smoke {
  0% { opacity: 0; transform: translate(var(--tx, 0), 4px) scale(.6); }
  25% { opacity: .9; }
  100% { opacity: 0; transform: translate(var(--tx, 0), -26px) scale(1.3); }
}
.ti-cake-cherry-hit { cursor: pointer; outline: none; }
.ti-cake-cherry { transform-box: fill-box; transform-origin: 50% 100%; }
.ti-cake-cherry.is-wig { animation: ti-cake-wig .6s ease-in-out; }
@keyframes ti-cake-wig {
  0%, 100% { transform: rotate(0) scale(1); }
  20% { transform: rotate(-16deg) scale(1.12); }
  45% { transform: rotate(13deg) scale(1.08); }
  70% { transform: rotate(-7deg); }
}

.ti-cake-heart {
  position: absolute; left: 50%; top: 62%; width: 24%; z-index: 5;
  transform: translate(-50%, -50%); animation: ti-cake-heartpop .7s .25s cubic-bezier(.3, 1.6, .5, 1) both;
  filter: drop-shadow(0 4px 0 rgba(74, 47, 107, .3));
}
.ti-cake-heart svg { width: 100%; display: block; }
@keyframes ti-cake-heartpop {
  0% { transform: translate(-50%, -30%) scale(0); }
  100% { transform: translate(-50%, -50%) scale(1); }
}
.ti-cake-trail { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 6; }

.ti-cake-bubble {
  position: absolute; left: 50%; top: -2%; transform: translateX(-50%); z-index: 8; pointer-events: none;
  white-space: nowrap; background: #fff; border: 3px solid var(--ink); border-radius: 14px; padding: 4px 12px;
  font: 700 13px 'Mitr', sans-serif; color: var(--ink); box-shadow: 3px 3px 0 var(--ink);
  animation: ti-cake-bubblein .4s cubic-bezier(.3, 1.6, .5, 1) both;
}
.ti-cake-bubble::after {
  content: ''; position: absolute; left: 50%; bottom: -9px; width: 12px; height: 12px; background: #fff;
  border-right: 3px solid var(--ink); border-bottom: 3px solid var(--ink); transform: translateX(-50%) rotate(45deg);
}
@keyframes ti-cake-bubblein { from { opacity: 0; transform: translateX(-50%) scale(.4); } to { opacity: 1; transform: translateX(-50%) scale(1); } }
.ti-cake-banner {
  position: absolute; left: 50%; top: 18%; z-index: 8; pointer-events: none; white-space: nowrap;
  background: var(--sun); border: 3px solid var(--ink); border-radius: 999px; padding: 6px 16px;
  font: 400 16px 'Mochiy Pop One', sans-serif; color: var(--ink); box-shadow: 4px 4px 0 var(--ink);
  animation: ti-cake-banner 2.8s ease both;
}
@keyframes ti-cake-banner {
  0% { opacity: 0; transform: translateX(-50%) scale(.3) rotate(-8deg); }
  12% { opacity: 1; transform: translateX(-50%) scale(1.1) rotate(-3deg); }
  20% { transform: translateX(-50%) scale(1) rotate(-3deg); }
  85% { opacity: 1; }
  100% { opacity: 0; transform: translateX(-50%) translateY(-14px) rotate(-3deg); }
}

/* controls */
.ti-cake-ctl { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 8px; min-height: 140px; }
.ti-cake-box { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 6px; min-height: 100px; justify-content: center; }
.ti-cake-count { margin: 0; font: 500 13px 'Mitr', sans-serif; color: var(--ink); }
.ti-cake-note { font-size: 12px; color: var(--ink); opacity: .7; text-align: center; }
.ti-cake-hint { margin: 0; font: 500 16px 'Mitr', sans-serif; color: var(--ink); text-align: center; }
.ti-cake-meter { display: flex; align-items: center; gap: 8px; width: min(100%, 260px); }
.ti-cake-wind { font-size: 24px; animation: ti-cake-windy 1.2s ease-in-out infinite; }
@keyframes ti-cake-windy { 50% { transform: translateX(4px) rotate(8deg); } }
.ti-cake-bar { flex: 1; height: 18px; border: 3px solid var(--ink); border-radius: 999px; background: #fff; overflow: hidden; }
.ti-cake-bar i { display: block; height: 100%; width: 0; background: linear-gradient(90deg, var(--sky), var(--mint)); border-radius: 999px; }
.ti-cake-wish { width: 100%; padding: 10px; display: flex; flex-direction: column; gap: 8px; }
.ti-cake-ta {
  width: 100%; resize: none; border: 2px dashed var(--lav); border-radius: 12px; padding: 8px 10px; background: var(--cream);
  font: 400 14px 'Krub', sans-serif; color: var(--ink); outline: none; box-sizing: border-box;
}
.ti-cake-ta:focus { border-color: var(--pink-deep); }
.ti-cake-wrow { display: flex; align-items: center; gap: 8px; justify-content: flex-end; }
.ti-cake-cnt { margin-right: auto; font-size: 11px; color: var(--ink); opacity: .6; }
.ti-cake-reset { margin-top: auto; }
.ti-cake-sw-enter-active, .ti-cake-sw-leave-active { transition: opacity .2s, transform .2s; }
.ti-cake-sw-enter-from { opacity: 0; transform: translateY(10px); }
.ti-cake-sw-leave-to { opacity: 0; transform: translateY(-6px); }

/* wish -> star flight (fixed overlay) */
.ti-cake-flyroot { position: fixed; inset: 0; z-index: 70; pointer-events: none; overflow: hidden; }
.ti-cake-fly { position: absolute; width: 0; height: 0; }
.ti-cake-fly-note {
  position: absolute; left: 0; top: 0; width: 170px; height: 96px; background: var(--paper);
  border: 3px solid var(--ink); border-radius: 10px; box-shadow: 4px 4px 0 var(--ink);
  background-image: repeating-linear-gradient(to bottom, transparent 0 17px, rgba(167, 139, 250, .35) 17px 18px);
  transform: translate(-50%, -50%); animation: ti-cake-fold .65s ease-in forwards;
}
@keyframes ti-cake-fold {
  0% { transform: translate(-50%, -50%) scale(1) rotate(0); }
  55% { transform: translate(-50%, -50%) scale(.45, .32) rotate(-10deg); }
  100% { transform: translate(-50%, -50%) scale(.22) rotate(225deg); border-radius: 30%; }
}
.ti-cake-fly-star { position: absolute; left: 0; top: 0; width: 60px; height: 60px; transform: translate(-50%, -50%); filter: drop-shadow(0 0 8px #ffd166); }
.ti-cake-fly.is-star .ti-cake-fly-star { animation: ti-cake-starin .5s cubic-bezier(.3, 1.6, .5, 1) both; }
@keyframes ti-cake-starin {
  from { transform: translate(-50%, -50%) scale(.1) rotate(-200deg); }
  to { transform: translate(-50%, -50%) scale(1) rotate(0); }
}
.ti-cake-fly.is-fly { animation: ti-cake-rise 1.4s cubic-bezier(.5, 0, .9, .45) forwards; }
@keyframes ti-cake-rise {
  0% { transform: translateY(0) scale(1) rotate(0); }
  100% { transform: translateY(var(--fly-y)) scale(.55) rotate(360deg); }
}
.ti-cake-spark {
  position: absolute; left: var(--sx); top: var(--sy); color: #ffd166; font-size: 14px; opacity: 0;
  animation: ti-cake-twinkle .7s var(--sd) ease-out infinite;
}
@keyframes ti-cake-twinkle {
  0% { opacity: 0; transform: scale(.3); }
  40% { opacity: 1; transform: scale(1.1); }
  100% { opacity: 0; transform: scale(.4) translateY(14px); }
}

@media (max-height: 640px) {
  .ti-cake-ctl { min-height: 120px; gap: 4px; }
  .ti-cake-box { min-height: 84px; gap: 4px; }
}
@media (prefers-reduced-motion: reduce) {
  .ti-cake-flame-flick, .ti-cake-wind, .ti-cake-spark { animation: none; }
  .ti-cake-half.is-l, .ti-cake-half.is-r { animation-duration: .01s; }
}
</style>
