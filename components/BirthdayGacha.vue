<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from 'vue'

type Rarity = 'N' | 'R' | 'SR' | 'SSR'
export interface GachaPhoto { src: string; cap: string; r: Rarity }

const props = defineProps<{
  photos: GachaPhoto[]
  message: string
  storageKey?: string
  burst?: (x: number, y: number, count: number) => void
  /** optional ticket economy: when set, each pull needs a ticket (parent decrements on `spend`) */
  tickets?: number
  /** optional sound hook */
  sfx?: (name: 'coin' | 'pop' | 'sparkle' | 'fanfare' | 'wrong' | 'flip') => void
}>()
const emit = defineEmits<{ spend: []; complete: [] }>()

const RAR: Record<Rarity, { fr: string; bd: string; holo: number }> = {
  N: { fr: 'linear-gradient(135deg,#d9e6f5,#f3e6f5)', bd: '#9fb4cc', holo: 0 },
  R: { fr: 'linear-gradient(135deg,#8fd3ff,#b9a6ff)', bd: '#5fb0f0', holo: 0.35 },
  SR: { fr: 'linear-gradient(135deg,#ff9fd2,#ffd27a)', bd: '#ff7fb8', holo: 0.65 },
  SSR: { fr: 'linear-gradient(135deg,#ffe36e,#ff8fc4,#7cd6ff,#b9ff9f)', bd: '#ffa63d', holo: 1 },
}
const KEY = props.storageKey ?? 'tonnam-gacha-v1'
const N = props.photos.length
const BALL_COLORS = ['#ff9fd2', '#7cc8ff', '#ffd36e', '#c9a6ff', '#9fe8c8', '#ffb38a']

/* ---------- mock photo when src is empty ---------- */
const PAL = [['#bfe6ff', '#ffc2e0'], ['#ffd6ec', '#cfeaff'], ['#e3d4ff', '#bfe6ff'], ['#ffe3f1', '#d5f0ff'], ['#c9f0ff', '#f3d6ff']]
function mock(i: number) {
  const [a, b] = PAL[i % PAL.length]!
  const x = 60 + (i * 37) % 60
  const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="300" height="400" fill="url(#g)"/><circle cx="${x}" cy="70" r="40" fill="#fff" opacity=".5"/><circle cx="150" cy="168" r="48" fill="#fff" opacity=".9"/><path d="M52 400q0-118 98-128t98 128z" fill="#fff" opacity=".9"/><text x="150" y="200" font-size="26" text-anchor="middle" fill="#9b8fd0" font-family="sans-serif" font-weight="700">PHOTO ${String(i + 1).padStart(2, '0')}</text></svg>`
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s)
}
const img = (i: number) => props.photos[i]!.src || mock(i)

/* ---------- deterministic capsule pile inside the dome (SSR-safe) ---------- */
const balls = (() => {
  const out: { x: number; y: number; c: string; rot: number; delay: string }[] = []
  const rows = [206, 180, 155, 131]
  let k = 0
  rows.forEach((y, row) => {
    const half = Math.sqrt(90 * 90 - (y - 138) ** 2) - 14
    const off = row % 2 ? 20 : 0
    for (let x = 150 - half + off; x <= 150 + half; x += 40) {
      const r = (n: number) => (Math.sin(k * 7919 + n * 104729) + 1) / 2
      out.push({
        x: Math.round(x + (r(1) - 0.5) * 8),
        y: Math.round(y + (r(2) - 0.5) * 6),
        c: BALL_COLORS[k % 6]!,
        rot: Math.round((r(3) - 0.5) * 140),
        delay: `${(r(4) * 2).toFixed(2)}s`,
      })
      k++
    }
  })
  return out
})()
const sparkles = [
  { x: 36, y: 70, s: 1, delay: '0s' }, { x: 266, y: 54, s: 0.8, delay: '.6s' }, { x: 274, y: 196, s: 1.1, delay: '1.1s' },
  { x: 26, y: 214, s: 0.7, delay: '1.6s' }, { x: 252, y: 300, s: 0.6, delay: '.3s' },
]

/* ---------- state ---------- */
const got = ref<number[]>([])
const count = computed(() => got.value.length)
const complete = computed(() => count.value >= N)
const busy = ref(false)
const spinning = ref(false)
const tip = ref('แตะตู้หรือกดปุ่มเพื่อหมุนกาชา')
const capsule = ref<{ color: string; ready: boolean; pop: boolean; key: number } | null>(null)
const noTicket = ref(false)
let pending = -1

type Overlay =
  | { kind: 'card'; i: number; scratch: boolean; revealed: boolean }
  | { kind: 'album' }
  | { kind: 'finale' }
const ov = ref<Overlay | null>(null)

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(got.value)) } catch { /* storage unavailable */ }
}
onMounted(() => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]')
    if (Array.isArray(raw)) got.value = raw.filter((n: unknown) => typeof n === 'number' && n >= 0 && n < N)
  } catch { /* ignore */ }
})

const vib = (p: number | number[]) => { try { navigator.vibrate?.(p) } catch { /* noop */ } }
function fx(el: Element | null | undefined, n: number) {
  if (!el || !props.burst) return
  const r = el.getBoundingClientRect()
  props.burst(r.left + r.width / 2, r.top + r.height / 2, n)
}

/* ---------- pull ---------- */
const trayEl = ref<HTMLElement | null>(null)
function pull() {
  if (complete.value) { openFinale(); return }
  if (busy.value) return
  if (props.tickets !== undefined && props.tickets <= 0) {
    tip.value = 'ตั๋วหมดแล้ว! ไปเล่น EP อื่นเพื่อรับตั๋วเพิ่ม 🎟️'
    noTicket.value = false
    nextTick(() => { noTicket.value = true })
    props.sfx?.('wrong')
    vib([30, 30, 30])
    return
  }
  if (props.tickets !== undefined) emit('spend')
  busy.value = true
  spinning.value = true
  tip.value = 'กำลังหมุน...'
  props.sfx?.('coin')
  vib(20)
  const left = [...Array(N).keys()].filter(i => !got.value.includes(i))
  pending = left[Math.floor(Math.random() * left.length)]!
  setTimeout(() => {
    spinning.value = false
    capsule.value = { color: BALL_COLORS[Math.floor(Math.random() * 5)]!, ready: false, pop: false, key: Date.now() }
    vib(40)
    setTimeout(() => {
      if (capsule.value) capsule.value.ready = true
      tip.value = 'แตะแคปซูลเพื่อเปิด! 👆'
    }, 800)
  }, 750)
}

function openCapsule(e: MouseEvent) {
  const c = capsule.value
  if (!c?.ready) return
  c.ready = false
  c.pop = true
  props.sfx?.('pop')
  fx(e.currentTarget as Element, 40)
  setTimeout(() => {
    capsule.value = null
    openCard(pending, true)
  }, 350)
}

/* ---------- card overlay ---------- */
const cardEl = ref<HTMLElement | null>(null)
const scratchEl = ref<HTMLCanvasElement | null>(null)
const scratchGone = ref(false)

function openCard(i: number, scratch: boolean) {
  scratchGone.value = false
  ov.value = { kind: 'card', i, scratch, revealed: !scratch }
  if (scratch) nextTick(initScratch)
}

const cardPhoto = computed(() => (ov.value?.kind === 'card' ? props.photos[ov.value.i]! : null))
const cardRar = computed(() => (cardPhoto.value ? RAR[cardPhoto.value.r] : RAR.N))
const revealTitle = computed(() => {
  const r = cardPhoto.value?.r
  return r === 'SSR' ? '🌟 SSR สุดยอด! 🌟' : r === 'SR' ? '✨ SR หายากมาก!' : 'ได้การ์ดใหม่!'
})

function reveal() {
  const o = ov.value
  if (o?.kind !== 'card') return
  o.revealed = true
  if (!got.value.includes(o.i)) got.value = [...got.value, o.i]
  save()
  if (complete.value) emit('complete')
  const r = props.photos[o.i]!.r
  props.sfx?.(r === 'SSR' || r === 'SR' ? 'fanfare' : 'sparkle')
  fx(cardEl.value, r === 'SSR' ? 220 : r === 'SR' ? 140 : 80)
  vib([30, 40, 60])
}

function closeOverlay() {
  const wasScratch = ov.value?.kind === 'card' && ov.value.scratch
  ov.value = null
  if (wasScratch) {
    busy.value = false
    tip.value = complete.value ? 'ครบแล้ว! 🎉' : 'หมุนต่อได้เลย'
    if (complete.value) setTimeout(openFinale, 300)
  }
}

/* tilt + holo */
function tiltMove(e: PointerEvent) {
  const el = cardEl.value
  if (!el) return
  const r = el.getBoundingClientRect()
  const x = (e.clientX - r.left) / r.width
  const y = (e.clientY - r.top) / r.height
  el.style.setProperty('--rx', `${(0.5 - y) * 22}deg`)
  el.style.setProperty('--ry', `${(x - 0.5) * 22}deg`)
  el.style.setProperty('--mx', String(x))
  el.style.setProperty('--my', String(y))
}
function tiltReset() {
  const el = cardEl.value
  if (!el) return
  el.style.setProperty('--rx', '0deg')
  el.style.setProperty('--ry', '0deg')
  el.style.setProperty('--mx', '0.5')
  el.style.setProperty('--my', '0.5')
}

/* scratch layer */
function initScratch() {
  const cv = scratchEl.value
  if (!cv) return
  const rect = cv.getBoundingClientRect()
  const d = window.devicePixelRatio || 1
  cv.width = rect.width * d
  cv.height = rect.height * d
  const x = cv.getContext('2d')!
  x.scale(d, d)
  const W = rect.width
  const H = rect.height
  const g = x.createLinearGradient(0, 0, W, H)
  g.addColorStop(0, '#ffc2e0'); g.addColorStop(0.5, '#e3d4ff'); g.addColorStop(1, '#bfe6ff')
  x.fillStyle = g
  x.fillRect(0, 0, W, H)
  for (let i = 0; i < 70; i++) {
    x.fillStyle = `rgba(255,255,255,${0.3 + Math.random() * 0.5})`
    x.font = `${10 + Math.random() * 16}px sans-serif`
    x.fillText(['✦', '✧', '♥', '★'][i % 4]!, Math.random() * W, Math.random() * H)
  }
  x.fillStyle = '#fff'
  x.textAlign = 'center'
  x.font = '26px Mitr, Krub, sans-serif'
  x.shadowColor = 'rgba(120,90,200,.5)'
  x.shadowBlur = 8
  x.fillText('ขูดตรงนี้!', W / 2, H / 2 - 6)
  x.font = '40px sans-serif'
  x.fillText('🎁', W / 2, H / 2 + 44)
  x.shadowBlur = 0
  x.globalCompositeOperation = 'destination-out'
  x.lineWidth = 40
  x.lineCap = 'round'
  x.lineJoin = 'round'

  const C = 16, R = 22, cells = new Set<number>()
  let last: [number, number] = [0, 0]
  let down = false, fin = false
  const pos = (e: PointerEvent): [number, number] => {
    const b = cv.getBoundingClientRect()
    return [e.clientX - b.left, e.clientY - b.top]
  }
  const mark = (px: number, py: number) => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const ci = Math.floor((px + a * 14) / W * C)
      const ri = Math.floor((py + b * 14) / H * R)
      if (ci >= 0 && ci < C && ri >= 0 && ri < R) cells.add(ri * C + ci)
    }
  }
  const check = () => {
    if (!fin && cells.size / (C * R) > 0.55) {
      fin = true
      scratchGone.value = true
      setTimeout(reveal, 350)
    }
  }
  cv.onpointerdown = (e) => {
    down = true
    cv.setPointerCapture(e.pointerId)
    last = pos(e)
    x.beginPath(); x.arc(last[0], last[1], 20, 0, 7); x.fill()
    mark(...last)
  }
  cv.onpointermove = (e) => {
    if (!down || fin) return
    const p = pos(e)
    x.beginPath(); x.moveTo(...last); x.lineTo(...p); x.stroke()
    // mark cells along the whole segment so fast swipes count fully
    const steps = Math.max(1, Math.ceil(Math.hypot(p[0] - last[0], p[1] - last[1]) / 10))
    for (let s = 1; s <= steps; s++) {
      mark(last[0] + (p[0] - last[0]) * s / steps, last[1] + (p[1] - last[1]) * s / steps)
    }
    last = p
    if (Math.random() < 0.2) vib(5)
    check()
  }
  cv.onpointerup = cv.onpointercancel = () => { down = false }
}

/* ---------- album & finale ---------- */
function openAlbum() { ov.value = { kind: 'album' } }
function openFinale() {
  ov.value = { kind: 'finale' }
  if (props.burst) {
    const w = window.innerWidth, h = window.innerHeight
    props.burst(w / 2, h / 3, 200)
    setTimeout(() => props.burst?.(w * 0.2, h / 2, 100), 400)
    setTimeout(() => props.burst?.(w * 0.8, h / 2, 100), 700)
  }
}
function resetGame() {
  got.value = []
  save()
  ov.value = null
  busy.value = false
  tip.value = 'แตะตู้หรือกดปุ่มเพื่อหมุนกาชา'
}
</script>

<template>
  <div class="gc">
    <div class="gc-hud">
      <div class="gc-bar"><div class="gc-fill" :style="{ width: `${(count / N) * 100}%` }" /></div>
      <div class="gc-cnt">{{ count }}/{{ N }}</div>
    </div>

    <button
      class="gc-machine-btn" :disabled="busy && !complete"
      :aria-label="complete ? 'อ่านคำอวยพร' : 'แตะตู้เพื่อหมุนกาชา'" @click="pull">
    <svg class="gc-machine" :class="{ spin: spinning, nope: noTicket }" viewBox="0 0 300 380" aria-hidden="true" @animationend="noTicket = false">
      <defs>
        <linearGradient id="gc-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffc2e2" /><stop offset="1" stop-color="#ff8fc4" />
        </linearGradient>
        <linearGradient id="gc-lid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#d7c6ff" /><stop offset="1" stop-color="#a78bfa" />
        </linearGradient>
        <radialGradient id="gc-glass" cx="0.38" cy="0.32" r="0.75">
          <stop offset="0" stop-color="#ffffff" stop-opacity=".95" />
          <stop offset=".6" stop-color="#e8f6ff" stop-opacity=".75" />
          <stop offset="1" stop-color="#c9e6ff" stop-opacity=".85" />
        </radialGradient>
        <radialGradient id="gc-halo">
          <stop offset="0" stop-color="#fff" stop-opacity=".9" />
          <stop offset=".55" stop-color="#ffd1ea" stop-opacity=".55" />
          <stop offset="1" stop-color="#ffd1ea" stop-opacity="0" />
        </radialGradient>
        <clipPath id="gc-dome"><circle cx="150" cy="138" r="90" /></clipPath>
      </defs>

      <!-- halo + sparkles -->
      <circle class="gc-halo" cx="150" cy="150" r="148" fill="url(#gc-halo)" />
      <g class="gc-sparkles" fill="#fff" stroke="#4a2f6b" stroke-width="2" stroke-linejoin="round">
        <path
          v-for="(sp, i) in sparkles" :key="i" :style="{ animationDelay: sp.delay }"
          :transform="`translate(${sp.x} ${sp.y}) scale(${sp.s})`" d="M0 -12 Q2 -2 12 0 Q2 2 0 12 Q-2 2 -12 0 Q-2 -2 0 -12Z" />
      </g>

      <!-- feet -->
      <rect x="82" y="344" width="36" height="22" rx="9" fill="#a78bfa" stroke="#4a2f6b" stroke-width="4" />
      <rect x="182" y="344" width="36" height="22" rx="9" fill="#a78bfa" stroke="#4a2f6b" stroke-width="4" />

      <!-- body -->
      <rect x="62" y="236" width="176" height="116" rx="24" fill="url(#gc-body)" stroke="#4a2f6b" stroke-width="4" />
      <path d="M80 254 Q80 248 88 248 L94 248 L86 336 Q78 334 78 326 Z" fill="#fff" opacity=".45" />
      <!-- banner -->
      <path d="M96 252 H204 L212 262 L204 272 H96 L88 262 Z" fill="#fff" stroke="#4a2f6b" stroke-width="3" stroke-linejoin="round" />
      <text x="150" y="267.5" text-anchor="middle" font-family="'Mochiy Pop One', sans-serif" font-size="14" fill="#ff6fb1" letter-spacing="2">GACHA &#9825;</text>
      <!-- price sticker -->
      <g transform="translate(98 306) rotate(-12)">
        <circle r="17" fill="#ffd36e" stroke="#4a2f6b" stroke-width="3" />
        <text y="5" text-anchor="middle" font-family="'Mochiy Pop One', sans-serif" font-size="12" fill="#4a2f6b">1&#22238;</text>
      </g>
      <!-- coin slot -->
      <rect x="192" y="288" width="22" height="34" rx="8" fill="#fff" stroke="#4a2f6b" stroke-width="3" />
      <rect x="201" y="295" width="4" height="20" rx="2" fill="#4a2f6b" />
      <!-- chute -->
      <path d="M114 338 Q114 328 124 328 H176 Q186 328 186 338 V352 H114 Z" fill="#4d3b86" stroke="#4a2f6b" stroke-width="4" />
      <path d="M121 336 H179" stroke="#7a5fbf" stroke-width="4" stroke-linecap="round" />
      <!-- knob -->
      <circle cx="150" cy="300" r="25" fill="#c9b6ff" stroke="#4a2f6b" stroke-width="4" />
      <circle cx="150" cy="300" r="17" fill="#fff" stroke="#4a2f6b" stroke-width="3" />
      <g class="gc-handle" :class="{ spin: spinning }">
        <rect x="143" y="279" width="14" height="42" rx="7" fill="#7cc8ff" stroke="#4a2f6b" stroke-width="3" />
        <circle cx="150" cy="300" r="5" fill="#4a2f6b" />
      </g>

      <!-- dome -->
      <circle cx="150" cy="138" r="94" fill="url(#gc-glass)" />
      <g clip-path="url(#gc-dome)">
        <g class="gc-pile" :class="{ spin: spinning }">
          <g v-for="(b, i) in balls" :key="i" :transform="`translate(${b.x} ${b.y}) rotate(${b.rot})`">
            <g class="gc-ball" :style="{ animationDelay: b.delay }">
              <circle r="19" fill="#fff" stroke="#4a2f6b" stroke-width="2.5" />
              <path d="M-19 0 A19 19 0 0 1 19 0 Z" :fill="b.c" stroke="#4a2f6b" stroke-width="2.5" stroke-linejoin="round" />
              <ellipse cx="-7" cy="-9" rx="5" ry="3" fill="#fff" opacity=".85" transform="rotate(-30 -7 -9)" />
            </g>
          </g>
        </g>
      </g>
      <!-- glass shine -->
      <path d="M86 112 A66 66 0 0 1 124 62" stroke="#fff" stroke-width="10" stroke-linecap="round" fill="none" opacity=".9" />
      <circle cx="80" cy="134" r="5" fill="#fff" opacity=".9" />
      <path d="M214 160 A66 66 0 0 1 196 192" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".6" />
      <circle cx="150" cy="138" r="89" fill="none" stroke="#fff" stroke-width="4" opacity=".8" />
      <circle cx="150" cy="138" r="94" fill="none" stroke="#4a2f6b" stroke-width="4" />

      <!-- collar with lights -->
      <rect x="80" y="216" width="140" height="28" rx="14" fill="#ffd36e" stroke="#4a2f6b" stroke-width="4" />
      <circle
        v-for="k in 6" :key="k" class="gc-bulb" :class="k % 2 ? 'a' : 'b'"
        :cx="95 + (k - 1) * 22" cy="230" r="5.5" stroke="#4a2f6b" stroke-width="2" />

      <!-- lid with cat ears -->
      <path d="M96 52 L88 16 L122 38 Z" fill="url(#gc-lid)" stroke="#4a2f6b" stroke-width="4" stroke-linejoin="round" />
      <path d="M204 52 L212 16 L178 38 Z" fill="url(#gc-lid)" stroke="#4a2f6b" stroke-width="4" stroke-linejoin="round" />
      <path d="M97 42 L93 25 L110 37 Z" fill="#ffb3d1" />
      <path d="M203 42 L207 25 L190 37 Z" fill="#ffb3d1" />
      <path d="M86 66 A64 40 0 0 1 214 66 Z" fill="url(#gc-lid)" stroke="#4a2f6b" stroke-width="4" stroke-linejoin="round" />
      <rect x="82" y="60" width="136" height="14" rx="7" fill="#ffd36e" stroke="#4a2f6b" stroke-width="4" />
      <path d="M150 50 C144 42 132 46 137 54 L150 63 L163 54 C168 46 156 42 150 50 Z" fill="#ff7eb6" stroke="#4a2f6b" stroke-width="2.5" />
      <path d="M104 46 Q118 36 132 34" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none" opacity=".7" />
    </svg>
    </button>

    <div ref="trayEl" class="gc-tray">
      <button
v-if="capsule" :key="capsule.key" class="gc-capsule" :class="{ ready: capsule.ready, pop: capsule.pop }"
        :style="{ background: `linear-gradient(to bottom, ${capsule.color} 50%, #fff 50%)` }" aria-label="เปิดแคปซูล"
        @click="openCapsule" />
    </div>
    <p class="gc-tip">{{ tip }}</p>
    <div class="gc-row">
      <button class="gc-btn gc-pull" :disabled="busy && !complete" @click="pull">
        {{ complete ? 'อ่านคำอวยพร 💌' : tickets !== undefined ? `หมุน 🎟️×${tickets}` : 'หมุนกาชา 🎰' }}
      </button>
      <button class="gc-btn gc-ghost" @click="openAlbum">อัลบั้ม 📖</button>
    </div>

    <Teleport to="body">
      <Transition name="gc-fade">
        <div v-if="ov" class="gc-ov" @click.self="ov.kind !== 'card' && (ov = null)">
          <!-- card -->
          <template v-if="ov.kind === 'card' && cardPhoto">
            <div
ref="cardEl" class="gc-card"
              :style="{ '--fr': cardRar.fr, '--bd': cardRar.bd, '--holo': cardRar.holo }"
              @pointermove="tiltMove" @pointerleave="tiltReset" @pointerup="tiltReset">
              <div class="gc-in">
                <img :src="img(ov.i)" alt="">
                <div class="gc-shine" />
                <div class="gc-cap"><span class="gc-badge">{{ cardPhoto.r }}</span><span>{{ cardPhoto.cap }}</span></div>
              </div>
              <canvas v-if="ov.scratch" ref="scratchEl" class="gc-scratch" :class="{ gone: scratchGone }" />
            </div>
            <div class="gc-msg">
              <template v-if="!ov.revealed">ขูดบัตรเพื่อดูรูป! 👆</template>
              <template v-else-if="ov.scratch">
                <b class="gc-big">{{ revealTitle }}</b><br>ลองเอียงการ์ดดู (ลากนิ้วบนการ์ด)
              </template>
              <template v-else>{{ cardPhoto.cap }}</template>
            </div>
            <button v-if="ov.revealed" class="gc-btn" @click="closeOverlay">{{ ov.scratch ? 'เก็บการ์ด ✔' : 'ปิด' }}</button>
          </template>

          <!-- album -->
          <template v-else-if="ov.kind === 'album'">
            <h3 class="gc-ov-title">อัลบั้มของเรา 📖 {{ count }}/{{ N }}</h3>
            <div class="gc-grid">
              <template v-for="(p, i) in photos" :key="i">
                <button
v-if="got.includes(i)" class="gc-mini" :style="{ '--fr': RAR[p.r].bd }" :aria-label="p.cap"
                  @click="openCard(i, false)">
                  <img :src="img(i)" alt="">
                </button>
                <div v-else class="gc-mini lock">?</div>
              </template>
            </div>
            <button class="gc-btn gc-ghost" @click="ov = null">ปิด</button>
          </template>

          <!-- finale -->
          <template v-else-if="ov.kind === 'finale'">
            <h3 class="gc-ov-title">🎉 สะสมครบแล้ว! 🎉</h3>
            <div class="gc-panel">{{ message }}</div>
            <div class="gc-row">
              <button class="gc-btn gc-ghost" @click="openAlbum">ดูอัลบั้ม</button>
              <button class="gc-btn gc-ghost" @click="resetGame">เล่นใหม่</button>
            </div>
          </template>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.gc { display: flex; flex-direction: column; align-items: center; margin-top: 1rem; width: 100%; }
.gc-hud { display: flex; align-items: center; gap: 10px; width: min(100%, 360px); margin-bottom: 0.5rem; }
.gc-bar { flex: 1; height: 14px; border-radius: 99px; background: #fff; border: 2px solid #4a2f6b; overflow: hidden; }
.gc-fill { height: 100%; background: linear-gradient(90deg, #ff8fc4, #7cc8ff); border-radius: 99px; transition: width 0.5s; }
.gc-cnt { font-family: 'Mitr', sans-serif; min-width: 54px; text-align: right; }

.gc-machine-btn {
  padding: 0; border: 0; background: none; cursor: pointer; line-height: 0; border-radius: 24px;
  touch-action: manipulation; -webkit-tap-highlight-color: transparent;
}
.gc-machine-btn:disabled { cursor: default; }
.gc-machine-btn:focus-visible { outline: 3px dashed #ff7eb6; outline-offset: 4px; }
.gc-machine-btn:not(:disabled):hover .gc-machine { transform: translateY(-3px) rotate(-1deg); }
.gc-machine-btn:not(:disabled):active .gc-machine { transform: scale(0.96, 0.94); transition-duration: 0.08s; }
.gc-machine { transition: transform 0.2s ease; }
.gc-machine { width: min(66vw, 270px, 33dvh); overflow: visible; filter: drop-shadow(0 14px 14px rgba(120, 100, 200, 0.28)); transform-origin: 50% 100%; }
.gc-machine.spin { animation: gc-wobble 0.75s ease-in-out; }
.gc-machine.nope { animation: gc-nope 0.4s ease-in-out; }
@keyframes gc-nope { 20%, 60% { transform: translateX(-7px); } 40%, 80% { transform: translateX(7px); } }
@keyframes gc-wobble {
  0%, 100% { transform: none; }
  15% { transform: scale(1.04, 0.95); }
  35% { transform: rotate(-3deg) scale(0.98, 1.03); }
  55% { transform: rotate(3deg); }
  75% { transform: rotate(-1.5deg); }
}
.gc-handle { transform-origin: 150px 300px; transform-box: view-box; transition: transform 0.75s cubic-bezier(.3, 1.3, .5, 1); }
.gc-handle.spin { transform: rotate(720deg); }
.gc-halo { transform-origin: 150px 150px; transform-box: view-box; animation: gc-breathe 3s ease-in-out infinite; }
@keyframes gc-breathe { 50% { transform: scale(1.06); opacity: 0.75; } }
.gc-sparkles path { transform-box: fill-box; transform-origin: center; animation: gc-twinkle 2.2s ease-in-out infinite; }
@keyframes gc-twinkle { 0%, 100% { opacity: 1; } 50% { opacity: 0.15; } }
.gc-ball { animation: gc-bob 2.4s ease-in-out infinite; }
@keyframes gc-bob { 50% { transform: translateY(-3px) rotate(6deg); } }
.gc-pile { transform-origin: 150px 170px; transform-box: view-box; }
.gc-pile.spin { animation: gc-tumble 0.75s ease-in-out; }
@keyframes gc-tumble {
  0% { transform: none; }
  20% { transform: translate(-6px, -14px) rotate(-14deg); }
  45% { transform: translate(6px, -6px) rotate(16deg); }
  70% { transform: translate(-3px, -8px) rotate(-8deg); }
  100% { transform: none; }
}
.gc-bulb.a { fill: #fff; animation: gc-blink 1.2s steps(1) infinite; }
.gc-bulb.b { fill: #ff7eb6; animation: gc-blink 1.2s steps(1) 0.6s infinite; }
.gc-machine.spin .gc-bulb { animation-duration: 0.25s; }
@keyframes gc-blink { 0% { fill: #fff; } 50% { fill: #ff7eb6; } }

.gc-tray { height: 90px; width: 100%; display: flex; justify-content: center; align-items: flex-start; margin-top: -22px; position: relative; }
.gc-capsule {
  width: 84px; height: 84px; padding: 0; border-radius: 50%; border: 3px solid #4a2f6b; position: relative; cursor: pointer;
  box-shadow: 0 8px 16px rgba(90, 90, 140, 0.3), inset -8px -10px 14px rgba(0, 0, 0, 0.08);
  animation: gc-drop 0.8s cubic-bezier(.3, 1.5, .5, 1) both;
}
.gc-capsule::after { content: ''; position: absolute; left: 14px; top: 10px; width: 22px; height: 12px; border-radius: 50%; background: rgba(255, 255, 255, 0.8); transform: rotate(-30deg); }
.gc-capsule.ready { animation: gc-drop 0.8s cubic-bezier(.3, 1.5, .5, 1) both, gc-wob 1s 0.8s ease-in-out infinite; }
.gc-capsule.pop { animation: gc-pop 0.45s ease-in both; }
@keyframes gc-drop { from { transform: translateY(-140px) scale(0.6); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes gc-wob { 25% { transform: rotate(-8deg); } 75% { transform: rotate(8deg); } }
@keyframes gc-pop { to { transform: scale(2.2) rotate(40deg); opacity: 0; } }

.gc-tip { min-height: 22px; margin: 2px 0 10px; }
.gc-row { display: flex; gap: 10px; align-items: center; justify-content: center; flex-wrap: wrap; }
.gc-pull:disabled { opacity: 0.55; pointer-events: none; }

/* overlay (teleported to body) */
.gc-ov {
  position: fixed; inset: 0; z-index: 55;
  display: flex; flex-direction: column; align-items: center; justify-content: safe center; gap: 14px;
  padding: max(16px, env(safe-area-inset-top)) 16px max(16px, env(safe-area-inset-bottom));
  overflow: auto; overscroll-behavior: contain; text-align: center;
  background: rgba(90, 70, 150, 0.55); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px);
  color: #fff; font-family: 'Krub', sans-serif;
}
.gc-btn { font-family: 'Mitr', sans-serif; font-size: 1rem; padding: 0.7rem 1.5rem; border-radius: 999px; border: 3px solid #4a2f6b; background: #ff7eb6; color: #fff; box-shadow: 4px 4px 0 #4a2f6b; cursor: pointer; transition: transform 0.12s, box-shadow 0.12s; }
.gc-btn:hover { transform: translate(-2px, -2px); box-shadow: 6px 6px 0 #4a2f6b; }
.gc-btn:active { transform: translate(2px, 2px); box-shadow: 1px 1px 0 #4a2f6b; }
.gc-ghost { background: #fff8fc; color: #4a2f6b; }
.gc-fade-enter-active, .gc-fade-leave-active { transition: opacity 0.25s; }
.gc-fade-enter-from, .gc-fade-leave-to { opacity: 0; }
.gc-ov-title { font-family: 'Mitr', sans-serif; font-size: 1.5rem; text-shadow: 0 2px 0 #4a2f6b; }

.gc-card {
  width: min(74vw, 300px, 46dvh); aspect-ratio: 3 / 4; border-radius: 20px; position: relative; padding: 6px; flex: none;
  background: var(--fr); box-shadow: 0 14px 30px rgba(60, 50, 120, 0.45);
  transition: transform 0.12s; transform: perspective(700px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg));
  touch-action: none; user-select: none; -webkit-user-select: none;
}
.gc-in { position: absolute; inset: 6px; border-radius: 15px; overflow: hidden; background: #fff; }
.gc-in img { width: 100%; height: 100%; object-fit: cover; display: block; pointer-events: none; }
.gc-cap {
  position: absolute; left: 0; right: 0; bottom: 0; padding: 26px 10px 10px; color: #fff; font-weight: 700; font-size: 14px; text-align: left;
  background: linear-gradient(to top, rgba(60, 40, 110, 0.75), transparent); display: flex; align-items: center; gap: 8px;
}
.gc-badge { font-size: 12px; padding: 3px 9px; border-radius: 99px; background: var(--bd); color: #fff; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.3); flex: none; }
.gc-shine {
  position: absolute; inset: 0; pointer-events: none; mix-blend-mode: color-dodge; opacity: var(--holo, 0);
  background: linear-gradient(115deg, transparent 25%, rgba(255, 255, 255, 0.75) 38%, rgba(255, 150, 220, 0.6) 48%, rgba(120, 220, 255, 0.65) 58%, transparent 72%);
  background-size: 250% 250%;
  background-position: calc(var(--mx, 0.5) * 100%) calc(var(--my, 0.5) * 100%);
}
.gc-scratch { position: absolute; inset: 6px; width: calc(100% - 12px); height: calc(100% - 12px); border-radius: 15px; touch-action: none; transition: opacity 0.6s; cursor: grab; }
.gc-scratch.gone { opacity: 0; pointer-events: none; }
.gc-msg { line-height: 1.6; }
.gc-big { font-size: 20px; text-shadow: 0 2px 6px rgba(0, 0, 0, 0.3); }

.gc-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; width: min(92vw, 420px, 52dvh); }
.gc-mini {
  aspect-ratio: 3 / 4; border-radius: 12px; overflow: hidden; padding: 0; background: rgba(255, 255, 255, 0.55);
  border: 3px solid var(--fr, #fff); display: flex; align-items: center; justify-content: center; font-size: 28px; color: #fff; cursor: pointer;
}
.gc-mini img { width: 100%; height: 100%; object-fit: cover; }
.gc-mini.lock { border-color: rgba(255, 255, 255, 0.7); cursor: default; }
.gc-panel {
  background: rgba(255, 255, 255, 0.92); color: #4a2f6b; border: 3px solid #4a2f6b; border-radius: 22px; padding: 22px 20px;
  width: min(90vw, 380px); box-shadow: 6px 6px 0 #4a2f6b; white-space: pre-line; line-height: 1.7; text-align: left;
}

@media (prefers-reduced-motion: reduce) {
  .gc-machine.spin, .gc-pile.spin, .gc-halo, .gc-sparkles path, .gc-ball, .gc-bulb { animation: none !important; }
  .gc-capsule.ready { animation: gc-drop 0.01s both; }
}
</style>
