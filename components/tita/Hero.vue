<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted, onBeforeUnmount } from 'vue'

const props = defineProps<{ active?: boolean }>()
const t = useTita()
const TITA = useTitaContent()

/* ---------- timers ---------- */
const timers = new Set<ReturnType<typeof setTimeout>>()
function later(fn: () => void, ms: number) {
  const id = setTimeout(() => { timers.delete(id); fn() }, ms)
  timers.add(id)
  return id
}

/* =========================================================
 *  Balloons
 * ========================================================= */
interface Balloon { id: number; key: number; popped: boolean; respawned: boolean; x: number; dur: number; delay: number; size: number; color: string }
const COLORS = ['#ff9cc7', '#8fd3ff', '#9be8c9', '#ffd978', '#c4b0ff', '#ffb38a', '#ffb3d4']
const balloons = reactive<Balloon[]>(Array.from({ length: 7 }, (_, i) => ({
  id: i,
  key: 0,
  popped: false,
  respawned: false,
  x: [6, 22, 38, 54, 68, 82, 46][i]!,
  dur: [16, 19, 14, 21, 17, 23, 18][i]!,
  delay: [3, 11, 7, 15, 1, 9, 13][i]!,
  size: [44, 50, 40, 54, 46, 42, 48][i]!,
  color: COLORS[i]!,
})))
const pops = ref(0)
const popCount = computed(() => t.isDone('balloons') ? 10 : Math.min(10, pops.value))
const notes = ref<{ id: number; x: number; y: number; text: string }[]>([])
let noteId = 0

function balloonStyle(b: Balloon) {
  return {
    left: `${b.x}%`,
    width: `${b.size}px`,
    animationDuration: `${b.dur}s`,
    animationDelay: b.respawned ? '0s' : `-${b.delay}s`,
  }
}
function floatNote(x: number, y: number) {
  const list = TITA.balloonNotes
  const id = ++noteId
  notes.value.push({ id, x, y, text: list[Math.floor(Math.random() * list.length)] ?? '' })
  if (notes.value.length > 6) notes.value.shift()
  later(() => { notes.value = notes.value.filter(n => n.id !== id) }, 1300)
}
function popBalloon(b: Balloon, e: PointerEvent) {
  if (b.popped) return
  b.popped = true
  t.sfx('pop')
  t.burst(e.clientX, e.clientY, 30)
  t.buzz(15)
  floatNote(e.clientX, e.clientY)
  pops.value++
  if (pops.value >= 10) t.complete('balloons')
  if (pops.value === 5) spawnGold()
  later(() => {
    b.popped = false
    b.respawned = true
    b.key++
  }, 2500)
}

/* golden balloon */
const gold = reactive({ on: false, key: 0, popped: false, x: 30 })
function spawnGold() {
  if (gold.on || t.hasSticker('gold')) return
  gold.x = 12 + Math.random() * 62
  gold.popped = false
  gold.key++
  gold.on = true
}
function popGold(e: PointerEvent) {
  if (gold.popped) return
  gold.popped = true
  t.sfx('pop')
  t.buzz(25)
  floatNote(e.clientX, e.clientY)
  t.findSticker('gold', { x: e.clientX, y: e.clientY })
  later(() => { gold.on = false }, 350)
}
function goldEnd() {
  if (!gold.popped) gold.on = false
}
let goldTimer: ReturnType<typeof setInterval> | null = null

/* =========================================================
 *  Jelly name letters
 * ========================================================= */
const LETTER_COLORS = ['#ffb3d4', '#bfe3ff', '#c9f5df', '#ffe29a', '#d9c8ff', '#ffc9a8']
interface Letter { ch: string; color: string; dx: number; dy: number; sx: number; sy: number; fx: '' | 'a' | 'b' | 'spring'; drag: boolean }
const letters = reactive<Letter[]>(Array.from(TITA.name).map((ch, i) => ({
  ch, color: LETTER_COLORS[i % LETTER_COLORS.length]!, dx: 0, dy: 0, sx: 1, sy: 1, fx: '', drag: false,
})))
const nameSize = Math.max(40, Math.min(86, Math.floor(300 / (Math.max(1, letters.length) * 0.92))))
const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v))
let drag: { i: number; id: number; x0: number; y0: number; moved: number } | null = null

function letterStyle(l: Letter) {
  const base: Record<string, string> = { color: l.color }
  if (l.drag) base.transform = `translate(${l.dx}px, ${l.dy}px) scale(${l.sx}, ${l.sy})`
  else if (l.fx === 'spring') {
    base['--dx'] = `${l.dx}px`
    base['--dy'] = `${l.dy}px`
    base['--sx'] = String(l.sx)
    base['--sy'] = String(l.sy)
  }
  return base
}
function letterDown(i: number, e: PointerEvent) {
  const l = letters[i]
  if (!l) return
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  drag = { i, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: 0 }
  l.drag = true
  l.fx = ''
}
function letterMove(i: number, e: PointerEvent) {
  const d = drag
  const l = letters[i]
  if (!d || d.i !== i || d.id !== e.pointerId || !l) return
  const rx = e.clientX - d.x0
  const ry = e.clientY - d.y0
  d.moved = Math.max(d.moved, Math.hypot(rx, ry))
  l.dx = Math.round(clamp(rx * 0.6, 28))
  l.dy = Math.round(clamp(ry * 0.6, 28))
  l.sx = 1 + Math.min(0.35, Math.max(-0.15, (Math.abs(l.dx) - Math.abs(l.dy)) / 90))
  l.sy = 1 + Math.min(0.35, Math.max(-0.15, (Math.abs(l.dy) - Math.abs(l.dx)) / 90))
}
function letterUp(i: number, e: PointerEvent) {
  const d = drag
  const l = letters[i]
  if (!d || d.i !== i || d.id !== e.pointerId || !l) return
  drag = null
  l.drag = false
  if (d.moved < 6) {
    l.fx = l.fx === 'a' ? 'b' : 'a'
    t.sfx('boing')
    t.buzz(8)
  } else {
    l.fx = 'spring'
    t.sfx('boing')
  }
}
function letterCancel(i: number) {
  const l = letters[i]
  drag = null
  if (l) { l.drag = false; l.fx = 'spring' }
}

/* =========================================================
 *  Mascot cat
 * ========================================================= */
const CAT_LINES = [
  'เมี้ยว~ สุขสันต์วันเกิด!',
  'อย่าจิ้มแรงสิ!',
  'ขอปลาทูด้วยนะ 🐟',
  `วันนี้ ${TITA.name} ตัวเอกนะ!`,
  'ฮึบ ๆ ไปต่อเลย~',
  'ชอบเค้กมากกว่าปลาอีก!',
]
const catEl = ref<HTMLElement | null>(null)
const pupil = reactive({ x: 0, y: 0 })
const catFx = ref<'' | 'a' | 'b'>('')
const catSpin = ref(false)
const blush = ref(false)
const bubble = ref('')
let catTaps: number[] = []
let bubbleTimer: ReturnType<typeof setTimeout> | null = null
let blushTimer: ReturnType<typeof setTimeout> | null = null

function onPointerMove(e: PointerEvent) {
  if (!props.active || !catEl.value) return
  const r = catEl.value.getBoundingClientRect()
  const dx = e.clientX - (r.left + r.width / 2)
  const dy = e.clientY - (r.top + r.height * 0.5)
  const dist = Math.hypot(dx, dy) || 1
  const k = Math.min(1, dist / 70) * 3
  pupil.x = Math.round((dx / dist) * k * 10) / 10
  pupil.y = Math.round((dy / dist) * k * 10) / 10
}
function tapCat() {
  t.sfx('boing')
  t.buzz(12)
  catFx.value = catFx.value === 'a' ? 'b' : 'a'
  blush.value = true
  if (blushTimer) clearTimeout(blushTimer)
  blushTimer = setTimeout(() => { blush.value = false }, 1600)
  bubble.value = CAT_LINES[Math.floor(Math.random() * CAT_LINES.length)] ?? ''
  if (bubbleTimer) clearTimeout(bubbleTimer)
  bubbleTimer = setTimeout(() => { bubble.value = '' }, 2200)
  const now = Date.now()
  catTaps = catTaps.filter(x => now - x < 3000)
  catTaps.push(now)
  if (catTaps.length >= 5) {
    catTaps = []
    catSpin.value = true
    later(() => { catSpin.value = false }, 1000)
    t.findSticker('neko', catEl.value ?? undefined)
  }
}

/* =========================================================
 *  RPG level up
 * ========================================================= */
const AGE = Math.max(2, TITA.age)
const lvSaved = t.persist<number>('heroLv', 0)
const lv = computed(() => Math.min(AGE, Math.max(1, lvSaved.value || 1)))
const exp = ref(0)
const isMax = computed(() => lv.value >= AGE)
const slam = ref(false)
const need = (l: number) => (l <= 3 ? 3 : l <= 8 ? 2 : 1)
const pct = computed(() => isMax.value ? 100 : Math.round((((lv.value - 1) + exp.value / need(lv.value)) / (AGE - 1)) * 100))
let lastLvSfx = 0
let lastTickSfx = 0
let holdDelay: ReturnType<typeof setTimeout> | null = null
let holdTimer: ReturnType<typeof setInterval> | null = null

function charge() {
  if (isMax.value) { stopHold(); return }
  const now = performance.now()
  exp.value++
  if (exp.value >= need(lv.value)) {
    exp.value = 0
    lvSaved.value = lv.value + 1
    if (isMax.value) {
      finale()
    } else {
      if (now - lastLvSfx > 260) { t.sfx('levelup'); lastLvSfx = now }
      t.buzz(10)
    }
  } else if (now - lastTickSfx > 70) {
    t.sfx('blip')
    lastTickSfx = now
  }
}
function finale() {
  stopHold()
  slam.value = true
  t.sfx('fanfare')
  t.buzz([30, 40, 30, 40, 80])
  t.fireworks()
  t.complete('levelup')
  later(() => { slam.value = false }, 1700)
}
function stopHold() {
  if (holdDelay) clearTimeout(holdDelay)
  if (holdTimer) clearInterval(holdTimer)
  holdDelay = null
  holdTimer = null
}
function holdDown(e: PointerEvent) {
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  charge()
  stopHold()
  holdDelay = setTimeout(() => {
    holdTimer = setInterval(charge, 90)
  }, 320)
}
function holdKey(e: KeyboardEvent) {
  e.preventDefault()
  charge()
}

/* ---------- lifecycle ---------- */
watch(() => props.active, (a) => {
  if (!a) stopHold()
})
onMounted(() => {
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  goldTimer = setInterval(() => {
    if (props.active && pops.value >= 5) spawnGold()
  }, 20000)
  if (pops.value >= 5) spawnGold()
})
onBeforeUnmount(() => {
  window.removeEventListener('pointermove', onPointerMove)
  if (goldTimer) clearInterval(goldTimer)
  stopHold()
  if (bubbleTimer) clearTimeout(bubbleTimer)
  if (blushTimer) clearTimeout(blushTimer)
  timers.forEach(clearTimeout)
  timers.clear()
})
</script>

<template>
  <div class="ti-hero" :class="{ 'is-paused': !active }">
    <!-- balloon layer (behind content) -->
    <div class="ti-hero-sky" aria-hidden="true">
      <div
        v-for="b in balloons"
        :key="`${b.id}-${b.key}`"
        class="ti-hero-rise"
        :class="{ 'is-pop': b.popped }"
        :style="balloonStyle(b)"
        @pointerdown.prevent="popBalloon(b, $event)"
      >
        <div class="ti-hero-sway" :style="{ animationDuration: `${3 + (b.id % 3)}s`, animationDelay: `-${b.id}s` }">
          <svg viewBox="0 0 60 96" class="ti-hero-balloon">
            <path d="M30 70 Q26 80 32 88 Q28 94 30 96" fill="none" stroke="#4a2f6b" stroke-width="2" stroke-linecap="round" />
            <path d="M30 4 C10 4 4 22 6 36 C8 52 22 64 30 68 C38 64 52 52 54 36 C56 22 50 4 30 4 Z" :fill="b.color" stroke="#4a2f6b" stroke-width="3.5" stroke-linejoin="round" />
            <path d="M30 68 L24 76 L36 76 Z" :fill="b.color" stroke="#4a2f6b" stroke-width="3" stroke-linejoin="round" />
            <ellipse cx="19" cy="24" rx="5" ry="9" fill="#fff" opacity=".6" transform="rotate(20 19 24)" />
          </svg>
        </div>
      </div>

      <div
        v-if="gold.on"
        :key="`gold-${gold.key}`"
        class="ti-hero-rise is-gold"
        :class="{ 'is-pop': gold.popped }"
        :style="{ left: `${gold.x}%`, width: '48px' }"
        @pointerdown.prevent="popGold"
        @animationend.self="goldEnd"
      >
        <div class="ti-hero-sway" style="animation-duration: 2.6s">
          <svg viewBox="0 0 60 96" class="ti-hero-balloon">
            <defs>
              <linearGradient id="ti-hero-gold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="#fff3a8" />
                <stop offset=".5" stop-color="#ffcf3f" />
                <stop offset="1" stop-color="#e59a14" />
              </linearGradient>
            </defs>
            <path d="M30 70 Q26 80 32 88 Q28 94 30 96" fill="none" stroke="#4a2f6b" stroke-width="2" stroke-linecap="round" />
            <path d="M30 4 C10 4 4 22 6 36 C8 52 22 64 30 68 C38 64 52 52 54 36 C56 22 50 4 30 4 Z" fill="url(#ti-hero-gold)" stroke="#4a2f6b" stroke-width="3.5" stroke-linejoin="round" />
            <path d="M30 68 L24 76 L36 76 Z" fill="#e59a14" stroke="#4a2f6b" stroke-width="3" stroke-linejoin="round" />
            <ellipse cx="19" cy="24" rx="5" ry="9" fill="#fff" opacity=".75" transform="rotate(20 19 24)" />
            <path class="ti-hero-gspark" d="M44 14 L46 20 L52 22 L46 24 L44 30 L42 24 L36 22 L42 20 Z" fill="#fff" stroke="#4a2f6b" stroke-width="1.5" stroke-linejoin="round" />
          </svg>
        </div>
      </div>
    </div>

    <!-- content -->
    <div class="ti-hero-in">
      <p class="ti-hero-kicker ti-jp">
        お誕生日おめでとう!
      </p>
      <h2 class="ti-hero-title">
        Happy Birthday
      </h2>
      <h1 class="ti-hero-name" :style="{ '--fs': `${nameSize}px` }" :aria-label="TITA.name">
        <span
          v-for="(l, i) in letters"
          :key="i"
          class="ti-hero-letter"
          :class="l.fx ? `is-${l.fx}` : ''"
          :style="letterStyle(l)"
          aria-hidden="true"
          @pointerdown="letterDown(i, $event)"
          @pointermove="letterMove(i, $event)"
          @pointerup="letterUp(i, $event)"
          @pointercancel="letterCancel(i)"
        >{{ l.ch }}</span>
      </h1>
      <p class="ti-hero-tag">
        {{ TITA.tagline }}
      </p>
      <div class="ti-hero-chips">
        <span v-for="c in TITA.chips" :key="c" class="ti-chip">{{ c }}</span>
        <span class="ti-chip ti-hero-count" :class="{ 'is-done': popCount >= 10 }">🎈 {{ popCount }}/10</span>
      </div>

      <div class="ti-hero-row">
        <div class="ti-hero-catcol">
          <Transition name="ti-hero-bub">
            <div v-if="bubble" :key="bubble" class="ti-hero-bubble">
              {{ bubble }}
            </div>
          </Transition>
          <button
            ref="catEl"
            type="button"
            class="ti-hero-cat"
            :class="[catFx ? `is-jump-${catFx}` : '', { 'is-spin': catSpin, 'is-blush': blush }]"
            aria-label="เนโกะ แมวมาสคอต"
            @click="tapCat"
          >
            <svg viewBox="0 0 110 110" class="ti-hero-catsvg" aria-hidden="true">
              <g class="ti-hero-tail">
                <path d="M80 98 C104 98 106 72 94 66" fill="none" stroke="#4a2f6b" stroke-width="12" stroke-linecap="round" />
                <path d="M80 98 C104 98 106 72 94 66" fill="none" stroke="#fffdf5" stroke-width="6" stroke-linecap="round" />
              </g>
              <ellipse cx="55" cy="97" rx="27" ry="14" fill="#fffdf5" stroke="#4a2f6b" stroke-width="3.5" />
              <ellipse cx="42" cy="106" rx="8" ry="4" fill="#fffdf5" stroke="#4a2f6b" stroke-width="3" />
              <ellipse cx="68" cy="106" rx="8" ry="4" fill="#fffdf5" stroke="#4a2f6b" stroke-width="3" />
              <path d="M22 42 L26 10 L50 29 Z" fill="#fffdf5" stroke="#4a2f6b" stroke-width="3.5" stroke-linejoin="round" />
              <path d="M28 34 L30 19 L42 29 Z" fill="#ffb3d4" />
              <path d="M88 42 L84 10 L60 29 Z" fill="#fffdf5" stroke="#4a2f6b" stroke-width="3.5" stroke-linejoin="round" />
              <path d="M82 34 L80 19 L68 29 Z" fill="#ffb3d4" />
              <ellipse cx="55" cy="56" rx="38" ry="31" fill="#fffdf5" stroke="#4a2f6b" stroke-width="3.5" />
              <path d="M47 27 Q55 33 63 27" fill="none" stroke="#f3c892" stroke-width="3" stroke-linecap="round" />
              <circle cx="40" cy="55" r="8.5" fill="#fff" stroke="#4a2f6b" stroke-width="2.5" />
              <circle cx="70" cy="55" r="8.5" fill="#fff" stroke="#4a2f6b" stroke-width="2.5" />
              <g :style="{ transform: `translate(${pupil.x}px, ${pupil.y}px)` }">
                <circle cx="40" cy="55" r="5" fill="#4a2f6b" />
                <circle cx="70" cy="55" r="5" fill="#4a2f6b" />
                <circle cx="38.5" cy="53" r="1.8" fill="#fff" />
                <circle cx="68.5" cy="53" r="1.8" fill="#fff" />
              </g>
              <ellipse class="ti-hero-blush" cx="26" cy="68" rx="7" ry="4" fill="#ff7eb6" />
              <ellipse class="ti-hero-blush" cx="84" cy="68" rx="7" ry="4" fill="#ff7eb6" />
              <path d="M52 64 L58 64 L55 68 Z" fill="#ff8fb8" stroke="#4a2f6b" stroke-width="1.8" stroke-linejoin="round" />
              <path d="M55 68 Q51 74 46 70 M55 68 Q59 74 64 70" fill="none" stroke="#4a2f6b" stroke-width="2.5" stroke-linecap="round" />
              <path d="M12 60 L24 63 M12 70 L24 68 M98 60 L86 63 M98 70 L86 68" stroke="#4a2f6b" stroke-width="2" stroke-linecap="round" />
            </svg>
          </button>
          <span class="ti-hero-catname">เนโกะ</span>
        </div>

        <div class="ti-card ti-hero-card">
          <div class="ti-hero-bar">
            <span>STATUS</span><span>★</span>
          </div>
          <div class="ti-hero-cbody">
            <div class="ti-hero-lvrow">
              <span class="ti-hero-lv ti-jp">Lv.<b :key="lv" class="ti-hero-lvnum">{{ lv }}</b></span>
              <span v-if="isMax" class="ti-hero-max ti-jp">MAX ✨</span>
              <span v-else class="ti-hero-tgt">→ {{ AGE }}</span>
            </div>
            <div class="ti-hero-exp">
              <span>EXP</span>
              <div class="ti-hero-track" role="progressbar" :aria-valuenow="pct" aria-valuemin="0" aria-valuemax="100">
                <i :style="{ width: `${pct}%` }" />
              </div>
            </div>
            <ul class="ti-hero-stats">
              <li><span>HP</span><b>∞</b></li>
              <li><span>ความน่ารัก</span><b>MAX</b></li>
              <li><span>ดวง</span><b>SSR</b></li>
            </ul>
            <button
              type="button"
              class="ti-btn is-sun is-sm is-block ti-hero-charge"
              :disabled="isMax"
              @pointerdown="holdDown"
              @pointerup="stopHold"
              @pointercancel="stopHold"
              @lostpointercapture="stopHold"
              @keydown.enter.space="holdKey"
              @contextmenu.prevent
            >
              {{ isMax ? 'MAX! ✨' : '⚡ +EXP' }}
            </button>
          </div>
        </div>
      </div>

      <p class="ti-hero-hint">
        ปัดขึ้นเพื่อไปต่อ <span>⌄</span>
      </p>
    </div>

    <!-- floating balloon notes -->
    <span v-for="n in notes" :key="n.id" class="ti-hero-note" :style="{ left: `${n.x}px`, top: `${n.y}px` }">{{ n.text }}</span>

    <!-- LEVEL UP slam -->
    <div v-if="slam" class="ti-hero-slam" aria-hidden="true">
      <div class="ti-hero-lines" />
      <div class="ti-hero-slamtext ti-jp">
        LEVEL UP!
      </div>
    </div>
  </div>
</template>

<style scoped>
.ti-hero {
  position: relative;
  width: 100%;
  max-width: 440px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  color: var(--ink, #4a2f6b);
}

/* ---------- balloons ---------- */
.ti-hero-sky {
  position: absolute;
  inset: -60px -22px -20px -22px;
  overflow: hidden;
  pointer-events: none;
  z-index: 0;
}
.ti-hero-rise {
  position: absolute;
  bottom: -100px;
  pointer-events: auto;
  cursor: pointer;
  animation: ti-hero-rise linear infinite;
  -webkit-tap-highlight-color: transparent;
}
.ti-hero-rise.is-gold {
  animation: ti-hero-rise 7s linear 1 forwards;
  filter: drop-shadow(0 0 8px rgba(255, 207, 63, .9));
}
.ti-hero.is-paused .ti-hero-rise, .ti-hero.is-paused .ti-hero-sway { animation-play-state: paused }
.ti-hero-rise.is-pop { pointer-events: none }
@keyframes ti-hero-rise {
  from { transform: translateY(0) }
  to { transform: translateY(calc(-100dvh - 220px)) }
}
.ti-hero-sway { animation: ti-hero-sway ease-in-out infinite alternate; transform-origin: 50% 100% }
@keyframes ti-hero-sway {
  from { transform: translateX(-9px) rotate(-4deg) }
  to { transform: translateX(9px) rotate(4deg) }
}
.ti-hero-balloon { display: block; width: 100%; height: auto; overflow: visible; opacity: .92 }
.ti-hero-rise.is-pop .ti-hero-balloon { animation: ti-hero-burst .28s ease-out forwards }
@keyframes ti-hero-burst {
  0% { transform: scale(1); opacity: .92 }
  40% { transform: scale(1.5, 1.35); opacity: 1 }
  100% { transform: scale(2.1); opacity: 0 }
}
.ti-hero-gspark { transform-box: fill-box; transform-origin: center; animation: ti-hero-tw 1s ease-in-out infinite }
@keyframes ti-hero-tw {
  0%, 100% { transform: scale(.5) rotate(0) }
  50% { transform: scale(1.2) rotate(40deg) }
}

.ti-hero-note {
  position: fixed;
  z-index: 30;
  pointer-events: none;
  white-space: nowrap;
  font-family: 'Mitr', sans-serif;
  font-size: 15px;
  color: var(--ink, #4a2f6b);
  background: #fff;
  border: 2.5px solid var(--ink, #4a2f6b);
  border-radius: 999px;
  padding: 1px 10px;
  transform: translate(-50%, -50%);
  animation: ti-hero-note 1.3s ease-out forwards;
}
@keyframes ti-hero-note {
  0% { transform: translate(-50%, -30%) scale(.5); opacity: 0 }
  15% { transform: translate(-50%, -80%) scale(1.1); opacity: 1 }
  100% { transform: translate(-50%, -280%) scale(1); opacity: 0 }
}

/* ---------- content ---------- */
.ti-hero-in {
  position: relative;
  z-index: 1;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: clamp(5px, 1.3dvh, 10px);
  pointer-events: none;
}
.ti-hero-kicker { margin: 0; font-size: 14px; letter-spacing: .06em; color: var(--pink-deep, #ec4899) }
.ti-hero-title {
  margin: 0;
  font-family: 'Mochiy Pop One', sans-serif;
  font-size: clamp(22px, 7vw, 28px);
  color: var(--ink, #4a2f6b);
  line-height: 1.1;
}
.ti-hero-name {
  margin: -2px 0 0;
  display: flex;
  justify-content: center;
  line-height: 1;
  font-family: 'Mochiy Pop One', sans-serif;
  font-size: var(--fs, 80px);
}
.ti-hero-letter {
  display: inline-block;
  pointer-events: auto;
  touch-action: none;
  cursor: grab;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
  transform-origin: 50% 100%;
  padding: 0 1px;
  -webkit-text-stroke: 3.5px var(--ink, #4a2f6b);
  paint-order: stroke fill;
  text-shadow: 3px 4px 0 var(--ink, #4a2f6b);
}
.ti-hero-letter.is-a { animation: ti-hero-jelly-a .6s ease-out }
.ti-hero-letter.is-b { animation: ti-hero-jelly-b .6s ease-out }
@keyframes ti-hero-jelly-a {
  0% { transform: scale(1, 1) }
  20% { transform: scale(1.3, .62) }
  40% { transform: scale(.8, 1.3) translateY(-8px) }
  60% { transform: scale(1.1, .9) }
  80% { transform: scale(.96, 1.05) }
  100% { transform: scale(1, 1) }
}
@keyframes ti-hero-jelly-b {
  0% { transform: scale(1, 1) }
  20% { transform: scale(1.3, .62) }
  40% { transform: scale(.8, 1.3) translateY(-8px) }
  60% { transform: scale(1.1, .9) }
  80% { transform: scale(.96, 1.05) }
  100% { transform: scale(1, 1) }
}
.ti-hero-letter.is-spring { animation: ti-hero-spring .7s ease-out }
@keyframes ti-hero-spring {
  0% { transform: translate(var(--dx, 0), var(--dy, 0)) scale(var(--sx, 1), var(--sy, 1)) }
  28% { transform: translate(calc(var(--dx, 0px) * -.4), calc(var(--dy, 0px) * -.4)) scale(.9, 1.12) }
  52% { transform: translate(calc(var(--dx, 0px) * .18), calc(var(--dy, 0px) * .18)) scale(1.06, .95) }
  76% { transform: translate(calc(var(--dx, 0px) * -.06), calc(var(--dy, 0px) * -.06)) scale(.98, 1.02) }
  100% { transform: none }
}
.ti-hero-tag { margin: 0; font-size: 14px; max-width: 300px; line-height: 1.35 }
.ti-hero-chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 5px 6px }
.ti-hero-count { background: var(--sun, #ffd166) }
.ti-hero-count.is-done { background: var(--mint, #8fe3c4) }

/* ---------- row ---------- */
.ti-hero-row {
  width: 100%;
  display: flex;
  align-items: flex-end;
  gap: 8px;
  margin-top: 4px;
}
.ti-hero-catcol {
  position: relative;
  flex: 0 0 110px;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.ti-hero-cat {
  pointer-events: auto;
  width: 110px;
  height: 110px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transform-origin: 50% 90%;
}
.ti-hero-catsvg { width: 100%; height: 100%; overflow: visible; display: block }
.ti-hero-cat.is-jump-a { animation: ti-hero-jump-a .55s ease-out }
.ti-hero-cat.is-jump-b { animation: ti-hero-jump-b .55s ease-out }
@keyframes ti-hero-jump-a {
  0% { transform: scale(1.15, .85) }
  35% { transform: translateY(-22px) scale(.9, 1.12) }
  70% { transform: translateY(0) scale(1.1, .9) }
  100% { transform: none }
}
@keyframes ti-hero-jump-b {
  0% { transform: scale(1.15, .85) }
  35% { transform: translateY(-22px) scale(.9, 1.12) }
  70% { transform: translateY(0) scale(1.1, .9) }
  100% { transform: none }
}
.ti-hero-cat.is-spin { animation: ti-hero-spin 1s cubic-bezier(.4, 0, .2, 1) }
@keyframes ti-hero-spin {
  0% { transform: rotate(0) translateY(0) }
  40% { transform: rotate(360deg) translateY(-18px) }
  100% { transform: rotate(720deg) translateY(0) }
}
.ti-hero-tail { transform-box: view-box; transform-origin: 80px 98px; animation: ti-hero-swish 1.8s ease-in-out infinite alternate }
@keyframes ti-hero-swish {
  from { transform: rotate(-12deg) }
  to { transform: rotate(14deg) }
}
.ti-hero-blush { opacity: .45; transition: opacity .3s }
.ti-hero-cat.is-blush .ti-hero-blush { opacity: 1 }
.ti-hero-catname {
  margin-top: -2px;
  font-family: 'Mitr', sans-serif;
  font-size: 12px;
  background: #fff;
  border: 2.5px solid var(--ink, #4a2f6b);
  border-radius: 999px;
  padding: 0 10px;
}
.ti-hero-bubble {
  position: absolute;
  z-index: 5;
  left: 50%;
  top: -34px;
  transform: translateX(-30%);
  width: max-content;
  max-width: 170px;
  font-size: 12.5px;
  line-height: 1.25;
  background: #fff;
  border: 3px solid var(--ink, #4a2f6b);
  border-radius: 14px;
  padding: 4px 9px;
  box-shadow: 3px 3px 0 var(--ink, #4a2f6b);
  pointer-events: none;
}
.ti-hero-bubble::after {
  content: '';
  position: absolute;
  left: 26px;
  bottom: -9px;
  width: 11px;
  height: 11px;
  background: #fff;
  border-right: 3px solid var(--ink, #4a2f6b);
  border-bottom: 3px solid var(--ink, #4a2f6b);
  transform: rotate(45deg);
}
.ti-hero-bub-enter-active { animation: ti-hero-bubin .3s cubic-bezier(.3, 1.6, .5, 1) }
.ti-hero-bub-leave-active { transition: opacity .25s }
.ti-hero-bub-leave-to { opacity: 0 }
@keyframes ti-hero-bubin {
  from { transform: translateX(-30%) scale(.4); opacity: 0 }
  to { transform: translateX(-30%) scale(1); opacity: 1 }
}

/* ---------- status window ---------- */
.ti-hero-card {
  pointer-events: auto;
  flex: 1;
  min-width: 0;
  padding: 0;
  overflow: hidden;
  text-align: left;
  box-shadow: 4px 4px 0 var(--ink, #4a2f6b);
}
.ti-hero-bar {
  display: flex;
  justify-content: space-between;
  background: var(--ink, #4a2f6b);
  color: #fff;
  font-family: 'Mochiy Pop One', sans-serif;
  font-size: 11px;
  letter-spacing: .15em;
  padding: 3px 9px;
}
.ti-hero-cbody { padding: 6px 9px 9px; display: flex; flex-direction: column; gap: 5px }
.ti-hero-lvrow { display: flex; align-items: baseline; justify-content: space-between }
.ti-hero-lv { font-size: 17px }
.ti-hero-lvnum { display: inline-block; font-weight: normal; font-size: 24px; margin-left: 2px; animation: ti-hero-numpop .45s cubic-bezier(.3, 1.8, .5, 1) }
@keyframes ti-hero-numpop {
  0% { transform: scale(2) translateY(-6px); color: var(--pink-deep, #ec4899) }
  100% { transform: scale(1) }
}
.ti-hero-tgt { font-size: 12px; opacity: .7 }
.ti-hero-max { font-size: 13px; color: var(--pink-deep, #ec4899) }
.ti-hero-exp { display: flex; align-items: center; gap: 6px; font-family: 'Mochiy Pop One', sans-serif; font-size: 10px }
.ti-hero-track {
  flex: 1;
  height: 12px;
  border: 2.5px solid var(--ink, #4a2f6b);
  border-radius: 999px;
  background: var(--lav-soft, #e9e0ff);
  overflow: hidden;
}
.ti-hero-track i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, var(--pink, #ff7eb6), var(--sun, #ffd166));
  transition: width .12s linear;
}
.ti-hero-stats { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 1px; font-size: 12px }
.ti-hero-stats li { display: flex; justify-content: space-between }
.ti-hero-stats b { font-family: 'Mochiy Pop One', sans-serif; font-weight: normal; color: var(--pink-deep, #ec4899) }
.ti-hero-charge { min-height: 40px; touch-action: manipulation; user-select: none; -webkit-user-select: none; margin-top: 2px }

.ti-hero-hint {
  margin: clamp(2px, 1dvh, 8px) 0 0;
  font-size: 13px;
  opacity: .8;
}
.ti-hero-hint span { display: inline-block; animation: ti-hero-bob 1.2s ease-in-out infinite }
@keyframes ti-hero-bob {
  0%, 100% { transform: translateY(-2px) }
  50% { transform: translateY(5px) }
}

/* ---------- LEVEL UP ---------- */
.ti-hero-slam {
  position: absolute;
  inset: -40px -22px;
  z-index: 25;
  pointer-events: none;
  display: grid;
  place-items: center;
  overflow: hidden;
  animation: ti-hero-slamwrap 1.6s ease-out forwards;
}
.ti-hero-lines {
  position: absolute;
  inset: -20%;
  background: repeating-linear-gradient(-28deg, rgba(255, 209, 102, .9) 0 8px, transparent 8px 26px, rgba(255, 126, 182, .75) 26px 32px, transparent 32px 60px);
  animation: ti-hero-lines .5s linear infinite;
  opacity: .8;
}
@keyframes ti-hero-lines {
  from { background-position: 0 0 }
  to { background-position: 90px 0 }
}
.ti-hero-slamtext {
  position: relative;
  font-size: clamp(46px, 16vw, 68px);
  color: #fff35e;
  -webkit-text-stroke: 4px var(--ink, #4a2f6b);
  paint-order: stroke fill;
  text-shadow: 5px 6px 0 var(--pink-deep, #ec4899), 8px 9px 0 var(--ink, #4a2f6b);
  transform: rotate(-9deg);
  white-space: nowrap;
  animation: ti-hero-slamtext 1.6s cubic-bezier(.2, 1.4, .4, 1) forwards;
}
@keyframes ti-hero-slamwrap {
  0% { opacity: 0 }
  8% { opacity: 1 }
  80% { opacity: 1 }
  100% { opacity: 0 }
}
@keyframes ti-hero-slamtext {
  0% { transform: translateX(-120%) rotate(-9deg) scale(2.4) }
  25% { transform: translateX(0) rotate(-9deg) scale(1) }
  32% { transform: translateX(0) rotate(-9deg) scale(1.15) }
  40%, 100% { transform: translateX(0) rotate(-9deg) scale(1) }
}

@media (max-height: 640px) {
  .ti-hero-name { font-size: calc(var(--fs, 80px) * .82) }
  .ti-hero-tag { font-size: 13px }
  .ti-hero-chips .ti-chip { font-size: 11px }
}

@media (prefers-reduced-motion: reduce) {
  .ti-hero-rise, .ti-hero-sway, .ti-hero-tail, .ti-hero-hint span, .ti-hero-gspark, .ti-hero-lines { animation: none }
  .ti-hero-rise { bottom: 20%; opacity: .8 }
  .ti-hero-rise.is-gold { animation: none }
}
</style>
