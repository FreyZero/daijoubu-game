<script setup lang="ts">
import { ref, reactive, computed, onMounted, onBeforeUnmount } from 'vue'

const emit = defineEmits<{ open: [] }>()
const t = useTita()
const TITA = useTitaContent()

type Stage = 'boot' | 'count' | 'pass' | 'gift'
const stage = ref<Stage>('boot')
const today = ref(false)

/* ---------- timers ---------- */
const timers = new Set<ReturnType<typeof setTimeout>>()
let tick: ReturnType<typeof setInterval> | null = null
function later(fn: () => void, ms: number) {
  const id = setTimeout(() => { timers.delete(id); fn() }, ms)
  timers.add(id)
}
function stopTick() {
  if (tick) clearInterval(tick)
  tick = null
}

/* ---------- decorative (deterministic) ---------- */
const rnd = (i: number, s: number) => {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453
  return Math.round((x - Math.floor(x)) * 1000) / 1000
}
const STARS = Array.from({ length: 30 }, (_, i) => ({
  i,
  style: {
    left: `${Math.round(rnd(i, 1) * 100)}%`,
    top: `${Math.round(rnd(i, 2) * 92)}%`,
    width: `${2 + Math.round(rnd(i, 3) * 3)}px`,
    height: `${2 + Math.round(rnd(i, 3) * 3)}px`,
    animationDelay: `${(rnd(i, 4) * 3).toFixed(2)}s`,
    animationDuration: `${(2 + rnd(i, 5) * 2.5).toFixed(2)}s`,
  },
}))
const HEARTS = Array.from({ length: 6 }, (_, i) => ({
  i,
  glyph: i % 2 ? '♡' : '♥',
  style: {
    left: `${6 + Math.round(rnd(i, 7) * 82)}%`,
    fontSize: `${16 + Math.round(rnd(i, 8) * 16)}px`,
    animationDelay: `${(-rnd(i, 9) * 14).toFixed(2)}s`,
    animationDuration: `${(12 + rnd(i, 10) * 8).toFixed(2)}s`,
  },
}))

/* ---------- stage 1: countdown ---------- */
const left = reactive({ d: 0, h: 0, m: 0, s: 0 })
let target = 0
const pad = (n: number) => String(n).padStart(2, '0')
const tiles = computed(() => [
  { k: 'd', v: pad(left.d), label: 'วัน' },
  { k: 'h', v: pad(left.h), label: 'ชม.' },
  { k: 'm', v: pad(left.m), label: 'นาที' },
  { k: 's', v: pad(left.s), label: 'วิ' },
])
function afterCount() {
  stage.value = TITA.passcode ? 'pass' : 'gift'
}
function updateCount() {
  const ms = target - Date.now()
  if (ms <= 0) {
    stopTick()
    today.value = true
    afterCount()
    return
  }
  const s = Math.floor(ms / 1000)
  left.d = Math.floor(s / 86400)
  left.h = Math.floor((s % 86400) / 3600)
  left.m = Math.floor((s % 3600) / 60)
  left.s = s % 60
}
function peek() {
  t.sfx('tap')
  stopTick()
  afterCount()
}

/* ---------- stage 2: passcode ---------- */
const PLEN = TITA.passcode.length || 4
const code = ref('')
const wrongCount = ref(0)
const shaking = ref(false)
const unlocked = ref(false)
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del']

function press(k: string) {
  if (unlocked.value || shaking.value) return
  t.sfx('tap')
  if (k === 'del') {
    code.value = code.value.slice(0, -1)
    return
  }
  if (code.value.length >= PLEN) return
  code.value += k
  if (code.value.length === PLEN) later(checkCode, 160)
}
function checkCode() {
  if (code.value === TITA.passcode) {
    unlocked.value = true
    t.sfx('unlock')
    t.buzz(20)
    later(() => { stage.value = 'gift' }, 800)
  } else {
    wrongCount.value++
    shaking.value = true
    t.sfx('wrong')
    t.buzz([40, 30, 40])
    later(() => { shaking.value = false; code.value = '' }, 520)
  }
}

/* ---------- stage 3: gift box ---------- */
const taps = ref(0)
const opened = ref(false)
const leaving = ref(false)
let emitted = false

function finish() {
  if (emitted) return
  emitted = true
  emit('open')
}
function openGift(how: 'tap' | 'cut') {
  if (opened.value) return
  opened.value = true
  taps.value = 3
  if (how === 'cut') t.sfx('whoosh')
  t.sfx('pop')
  t.buzz([30, 30, 60])
  t.fireworks()
  later(() => {
    leaving.value = true
    later(finish, 620)
  }, 520)
}
function tapBox() {
  if (opened.value) return
  taps.value++
  if (taps.value === 1) {
    t.sfx('tap')
    t.buzz(15)
  } else if (taps.value === 2) {
    t.sfx('shake')
    t.buzz([30, 20, 30])
  } else {
    openGift('tap')
  }
}

/* swipe to cut the ribbon */
const boxEl = ref<HTMLElement | null>(null)
const trail = ref<[number, number][]>([])
let swipe: { id: number; x0: number; y0: number; w: number; travel: number; left: number; top: number } | null = null
const trailPts = computed(() => trail.value.map(p => `${p[0]},${p[1]}`).join(' '))
const trailEnd = computed(() => trail.value[trail.value.length - 1] ?? null)

function onBoxDown(e: PointerEvent) {
  if (opened.value) return
  const el = boxEl.value
  if (!el) return
  const r = el.getBoundingClientRect()
  el.setPointerCapture?.(e.pointerId)
  swipe = { id: e.pointerId, x0: e.clientX, y0: e.clientY, w: r.width, travel: 0, left: r.left, top: r.top }
  trail.value = [[e.clientX - r.left, e.clientY - r.top]]
}
function onBoxMove(e: PointerEvent) {
  const s = swipe
  if (!s || s.id !== e.pointerId) return
  const dx = e.clientX - s.x0
  s.travel = Math.max(s.travel, Math.hypot(dx, e.clientY - s.y0))
  if (s.travel > 10) trail.value = [...trail.value.slice(-24), [e.clientX - s.left, e.clientY - s.top]]
  if (Math.abs(dx) >= s.w * 0.6) {
    swipe = null
    openGift('cut')
    later(() => { trail.value = [] }, 450)
  }
}
function onBoxUp(e: PointerEvent) {
  const s = swipe
  if (!s || s.id !== e.pointerId) return
  swipe = null
  trail.value = []
  if (s.travel < 10) tapBox()
}
function onBoxCancel() {
  swipe = null
  trail.value = []
}
function onBoxKey() {
  tapBox()
}

/* tiny svg helpers */
const RAYS = Array.from({ length: 12 }, (_, i) => {
  const a = (i * 30 * Math.PI) / 180
  const w = (7 * Math.PI) / 180
  const p = (ang: number) => `${(100 + 150 * Math.cos(ang)).toFixed(1)} ${(100 + 150 * Math.sin(ang)).toFixed(1)}`
  return `M100 100 L${p(a - w)} L${p(a + w)} Z`
})
const star = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r} Q${cx} ${cy} ${cx + r} ${cy} Q${cx} ${cy} ${cx} ${cy + r} Q${cx} ${cy} ${cx - r} ${cy} Q${cx} ${cy} ${cx} ${cy - r}Z`
const SPARKS = [
  { d: star(30, 50, 9), delay: '0s' },
  { d: star(172, 40, 7), delay: '.6s' },
  { d: star(184, 130, 9), delay: '1.1s' },
  { d: star(18, 140, 6), delay: '.3s' },
]

function onAnyTap() {
  t.unlockAudio()
}

onMounted(() => {
  const now = new Date()
  const tgt = new Date(now.getFullYear(), TITA.birthday.month - 1, TITA.birthday.day)
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const days = Math.round((tgt.getTime() - startToday.getTime()) / 86400000)
  if (days === 0) today.value = true
  if (days > 0 && days <= 60) {
    target = tgt.getTime()
    updateCount()
    stage.value = 'count'
    tick = setInterval(updateCount, 1000)
  } else {
    afterCount()
  }
})
onBeforeUnmount(() => {
  stopTick()
  timers.forEach(clearTimeout)
  timers.clear()
})
</script>

<template>
  <div class="ti-gate" :class="{ 'is-leaving': leaving }" @pointerdown.capture="onAnyTap">
    <div class="ti-gate-stars" aria-hidden="true">
      <i v-for="s in STARS" :key="s.i" :style="s.style" />
    </div>
    <div class="ti-gate-hearts" aria-hidden="true">
      <span v-for="h in HEARTS" :key="h.i" :style="h.style">{{ h.glyph }}</span>
    </div>

    <div class="ti-gate-main">
      <div v-if="today && (stage === 'pass' || stage === 'gift')" class="ti-gate-today">
        今日だ! วันนี้แหละ! 🎉
      </div>

      <header class="ti-gate-head" :class="{ 'is-compact': stage === 'pass' }">
        <p class="ti-gate-kicker">
          SPECIAL EPISODE
        </p>
        <p class="ti-jp ti-gate-jp">
          お誕生日おめでとう
        </p>
        <h1 class="ti-gate-name ti-outline">
          {{ TITA.name }}
        </h1>
      </header>

      <Transition name="ti-gate-st" mode="out-in">
        <!-- 1. countdown -->
        <section v-if="stage === 'count'" key="count" class="ti-gate-stage">
          <div class="ti-gate-count" role="timer" aria-label="นับถอยหลังวันเกิด">
            <template v-for="(tile, i) in tiles" :key="tile.k">
              <span v-if="i" class="ti-gate-colon">:</span>
              <div class="ti-gate-tilebox">
                <div class="ti-gate-tile ti-jp">
                  {{ tile.v }}
                </div>
                <small>{{ tile.label }}</small>
              </div>
            </template>
          </div>
          <p class="ti-gate-copy">
            อีกนิดเดียว…ห้ามแอบเปิดก่อนนะ!
          </p>
          <button type="button" class="ti-btn is-ghost is-sm" @click="peek">
            แอบดูก่อน (preview) 👀
          </button>
        </section>

        <!-- 2. passcode -->
        <section v-else-if="stage === 'pass'" key="pass" class="ti-gate-stage">
          <div class="ti-gate-lock" :class="{ 'is-open': unlocked }" aria-hidden="true">
            {{ unlocked ? '🔓' : '🔒' }}
          </div>
          <div
            class="ti-gate-dots"
            :class="{ 'is-wrong': shaking, 'is-ok': unlocked }"
            role="img"
            :aria-label="`ใส่รหัส ${code.length} จาก ${PLEN} หลัก`"
          >
            <span v-for="n in PLEN" :key="n" :class="{ 'is-on': code.length >= n }" />
          </div>
          <p class="ti-gate-hint">
            {{ TITA.passHint }}
          </p>
          <p v-if="wrongCount >= 2 && !unlocked" class="ti-gate-helper">
            (โหมดพรีวิว: รหัสคือ {{ TITA.passcode }})
          </p>
          <div class="ti-gate-pad">
            <template v-for="k in KEYS" :key="k || 'blank'">
              <span v-if="k === ''" class="ti-gate-keyblank" />
              <button
                v-else
                type="button"
                class="ti-gate-key"
                :aria-label="k === 'del' ? 'ลบ' : k"
                @click="press(k)"
              >
                {{ k === 'del' ? '⌫' : k }}
              </button>
            </template>
          </div>
        </section>

        <!-- 3. gift -->
        <section v-else-if="stage === 'gift'" key="gift" class="ti-gate-stage">
          <div
            ref="boxEl"
            class="ti-gate-box"
            :class="[`is-t${taps}`, { 'is-open': opened }]"
            role="button"
            tabindex="0"
            aria-label="กล่องของขวัญ แตะ 3 ครั้งเพื่อแกะ"
            @pointerdown="onBoxDown"
            @pointermove="onBoxMove"
            @pointerup="onBoxUp"
            @pointercancel="onBoxCancel"
            @keydown.enter.space.prevent="onBoxKey"
          >
            <div :key="taps" class="ti-gate-wob">
              <svg viewBox="0 0 200 200" class="ti-gate-svg" aria-hidden="true">
                <defs>
                  <linearGradient id="ti-gate-leak" x1="0" y1="1" x2="0" y2="0">
                    <stop offset="0" stop-color="#ffe27a" stop-opacity="1" />
                    <stop offset="1" stop-color="#fff4b8" stop-opacity="0" />
                  </linearGradient>
                </defs>
                <!-- light rays -->
                <g class="ti-gate-rays">
                  <path v-for="(d, i) in RAYS" :key="i" :d="d" fill="#ffe27a" opacity=".75" />
                </g>
                <!-- sparkles -->
                <path
                  v-for="(s, i) in SPARKS"
                  :key="i"
                  :d="s.d"
                  class="ti-gate-spark"
                  :style="{ animationDelay: s.delay }"
                  fill="#fff"
                  stroke="#4a2f6b"
                  stroke-width="2"
                  stroke-linejoin="round"
                />
                <!-- body -->
                <rect x="38" y="100" width="124" height="84" rx="10" fill="#ffb3d4" stroke="#4a2f6b" stroke-width="4" stroke-linejoin="round" />
                <rect x="47" y="110" width="8" height="58" rx="4" fill="#fff" opacity=".5" />
                <rect x="88" y="100" width="24" height="84" fill="#c4b0ff" stroke="#4a2f6b" stroke-width="3.5" stroke-linejoin="round" />
                <!-- leaking light -->
                <path class="ti-gate-leak" d="M50 101 L22 20 L178 20 L150 101 Z" fill="url(#ti-gate-leak)" />
                <!-- lid -->
                <g class="ti-gate-lid">
                  <rect x="30" y="72" width="140" height="32" rx="9" fill="#ff9cc7" stroke="#4a2f6b" stroke-width="4" stroke-linejoin="round" />
                  <rect x="86" y="72" width="28" height="32" fill="#c4b0ff" stroke="#4a2f6b" stroke-width="3.5" stroke-linejoin="round" />
                  <rect x="40" y="78" width="30" height="6" rx="3" fill="#fff" opacity=".55" />
                  <!-- bow -->
                  <g class="ti-gate-bow">
                    <g class="ti-gate-tail is-l">
                      <path d="M97 76 Q82 90 72 106 L86 110 Q95 96 103 82 Z" fill="#b69cff" stroke="#4a2f6b" stroke-width="3.5" stroke-linejoin="round" />
                    </g>
                    <g class="ti-gate-tail is-r">
                      <path d="M103 76 Q118 90 128 106 L114 110 Q105 96 97 82 Z" fill="#b69cff" stroke="#4a2f6b" stroke-width="3.5" stroke-linejoin="round" />
                    </g>
                    <path d="M100 70 C68 28 40 56 64 72 C76 80 92 76 100 70 Z" fill="#c4b0ff" stroke="#4a2f6b" stroke-width="3.5" stroke-linejoin="round" />
                    <path d="M100 70 C132 28 160 56 136 72 C124 80 108 76 100 70 Z" fill="#c4b0ff" stroke="#4a2f6b" stroke-width="3.5" stroke-linejoin="round" />
                    <ellipse cx="70" cy="56" rx="7" ry="3.5" fill="#fff" opacity=".6" transform="rotate(-25 70 56)" />
                    <circle cx="100" cy="71" r="9" fill="#a78bfa" stroke="#4a2f6b" stroke-width="3.5" />
                    <ellipse cx="97" cy="68" rx="2.5" ry="1.8" fill="#fff" opacity=".7" />
                  </g>
                </g>
              </svg>
            </div>
            <svg v-if="trail.length > 1" class="ti-gate-trail" aria-hidden="true">
              <polyline :points="trailPts" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".9" />
              <polyline :points="trailPts" fill="none" stroke="#ec4899" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 7" />
            </svg>
            <span
              v-if="trail.length > 1 && trailEnd"
              class="ti-gate-scissors"
              aria-hidden="true"
              :style="{ left: `${trailEnd[0]}px`, top: `${trailEnd[1]}px` }"
            >✂️</span>
          </div>

          <div class="ti-gate-pips" aria-hidden="true">
            <span v-for="n in 3" :key="n" :class="{ 'is-on': taps >= n }">{{ taps >= n ? '♥' : '♡' }}</span>
          </div>
          <p class="ti-gate-copy">
            แตะกล่อง 3 ครั้งเพื่อแกะ 🎁
          </p>
          <p class="ti-gate-alt">
            ✂️ หรือปัดเพื่อตัดริบบิ้น
          </p>
        </section>
      </Transition>
    </div>

    <div class="ti-gate-flash" aria-hidden="true" />
  </div>
</template>

<style scoped>
.ti-gate {
  position: fixed;
  inset: 0;
  z-index: 100;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(14px + env(safe-area-inset-top)) 18px calc(14px + env(safe-area-inset-bottom));
  background: linear-gradient(180deg, #ffc7e1 0%, #e1ccff 42%, #8d6bd0 72%, #2c1a58 100%);
  color: var(--ink, #4a2f6b);
  user-select: none;
  -webkit-user-select: none;
}
.ti-gate.is-leaving {
  pointer-events: none;
  animation: ti-gate-out .6s ease-in forwards;
}
.ti-gate-flash {
  position: absolute;
  inset: 0;
  background: #fff;
  opacity: 0;
  pointer-events: none;
}
.ti-gate.is-leaving .ti-gate-flash {
  animation: ti-gate-flash .6s ease-out forwards;
}
@keyframes ti-gate-out {
  0%, 35% { opacity: 1 }
  100% { opacity: 0 }
}
@keyframes ti-gate-flash {
  0% { opacity: 0 }
  35%, 100% { opacity: 1 }
}

/* background bits */
.ti-gate-stars, .ti-gate-hearts { position: absolute; inset: 0; pointer-events: none }
.ti-gate-stars i {
  position: absolute;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 6px 1px rgba(255, 255, 255, .9);
  animation: ti-gate-twinkle 3s ease-in-out infinite;
}
@keyframes ti-gate-twinkle {
  0%, 100% { opacity: .15; transform: scale(.6) }
  50% { opacity: 1; transform: scale(1.2) }
}
.ti-gate-hearts span {
  position: absolute;
  bottom: -40px;
  color: rgba(255, 255, 255, .75);
  text-shadow: 0 0 8px rgba(255, 126, 182, .8);
  animation: ti-gate-float linear infinite;
}
@keyframes ti-gate-float {
  0% { transform: translate(0, 0) rotate(-8deg); opacity: 0 }
  10% { opacity: 1 }
  50% { transform: translate(14px, -50dvh) rotate(8deg) }
  90% { opacity: 1 }
  100% { transform: translate(-6px, -110dvh) rotate(-8deg); opacity: 0 }
}

.ti-gate-main {
  position: relative;
  width: 100%;
  max-width: 400px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: clamp(8px, 1.8dvh, 14px);
}

.ti-gate-today {
  font-family: 'Mochiy Pop One', sans-serif;
  font-size: 15px;
  background: var(--sun, #ffd166);
  border: 3px solid var(--ink, #4a2f6b);
  border-radius: 999px;
  padding: 5px 16px;
  box-shadow: 0 4px 0 var(--ink, #4a2f6b);
  animation: ti-gate-bounce .9s ease-in-out infinite;
}
@keyframes ti-gate-bounce {
  0%, 100% { transform: translateY(0) rotate(-2deg) }
  50% { transform: translateY(-7px) rotate(2deg) }
}

.ti-gate-head { display: flex; flex-direction: column; align-items: center; gap: 2px }
.ti-gate-kicker {
  margin: 0;
  font-family: 'Mitr', sans-serif;
  font-size: 12px;
  letter-spacing: .32em;
  color: #fff;
  background: var(--ink, #4a2f6b);
  padding: 2px 12px 2px 16px;
  border-radius: 999px;
}
.ti-gate-jp { margin: 4px 0 0; font-size: 17px; color: var(--ink, #4a2f6b) }
.ti-gate-name {
  margin: 0;
  font-family: 'Mochiy Pop One', sans-serif;
  font-size: clamp(52px, 20vw, 80px);
  line-height: 1.05;
}
.ti-gate-head.is-compact .ti-gate-name { font-size: clamp(38px, 14vw, 54px) }
.ti-gate-head.is-compact .ti-gate-jp { font-size: 14px }

.ti-gate-stage {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: clamp(8px, 1.8dvh, 14px);
}
.ti-gate-st-enter-active, .ti-gate-st-leave-active { transition: transform .35s ease, opacity .35s ease }
.ti-gate-st-enter-from { transform: translateX(60px); opacity: 0 }
.ti-gate-st-leave-to { transform: translateX(-60px); opacity: 0 }

.ti-gate-copy {
  margin: 0;
  font-family: 'Mitr', sans-serif;
  font-size: 16px;
  color: #fff;
  text-shadow: 0 2px 0 var(--ink, #4a2f6b);
}
.ti-gate-alt { margin: 0; font-size: 13px; color: #f1e8ff; opacity: .9 }

/* countdown */
.ti-gate-count { display: flex; align-items: flex-start; justify-content: center; gap: 4px; margin-top: 4px }
.ti-gate-tilebox { display: flex; flex-direction: column; align-items: center; gap: 4px }
.ti-gate-tilebox small { font-size: 11px; color: #fff; text-shadow: 0 1px 0 var(--ink, #4a2f6b) }
.ti-gate-tile {
  width: min(17vw, 64px);
  height: min(21vw, 78px);
  display: grid;
  place-items: center;
  font-size: clamp(26px, 9vw, 36px);
  background: #fff;
  border: 3px solid var(--ink, #4a2f6b);
  border-radius: 14px;
  box-shadow: 0 5px 0 var(--ink, #4a2f6b);
  animation: ti-gate-bob 2.4s ease-in-out infinite;
}
.ti-gate-colon { font-family: 'Mochiy Pop One', sans-serif; font-size: 28px; line-height: min(21vw, 78px); color: #fff; text-shadow: 0 2px 0 var(--ink, #4a2f6b) }
@keyframes ti-gate-bob {
  0%, 100% { transform: translateY(0) }
  50% { transform: translateY(-3px) }
}

/* passcode */
.ti-gate-lock { font-size: 30px; line-height: 1 }
.ti-gate-lock.is-open { animation: ti-gate-lockpop .5s cubic-bezier(.3, 1.8, .5, 1) }
@keyframes ti-gate-lockpop {
  0% { transform: scale(.6) rotate(-20deg) }
  100% { transform: scale(1) rotate(0) }
}
.ti-gate-dots { display: flex; gap: 14px; margin-top: 2px }
.ti-gate-dots span {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  border: 3px solid var(--ink, #4a2f6b);
  background: #fff;
  transition: background .15s, border-color .15s, transform .15s;
}
.ti-gate-dots span.is-on { background: var(--ink, #4a2f6b); transform: scale(1.1) }
.ti-gate-dots.is-wrong { animation: ti-gate-shake .5s }
.ti-gate-dots.is-wrong span { background: #ff4d6d; border-color: #c81e4a }
.ti-gate-dots.is-ok span { background: #3ddc97; border-color: #1b8a5a }
@keyframes ti-gate-shake {
  0%, 100% { transform: translateX(0) }
  20% { transform: translateX(-10px) }
  40% { transform: translateX(9px) }
  60% { transform: translateX(-7px) }
  80% { transform: translateX(5px) }
}
.ti-gate-hint { margin: 0; font-size: 13px; color: #fff; text-shadow: 0 1px 0 var(--ink, #4a2f6b) }
.ti-gate-helper {
  margin: -4px 0 0;
  font-size: 12px;
  color: var(--ink, #4a2f6b);
  background: #fff8c9;
  border-radius: 999px;
  padding: 2px 10px;
}
.ti-gate-pad {
  display: grid;
  grid-template-columns: repeat(3, 64px);
  gap: 10px 14px;
  margin-top: 4px;
}
.ti-gate-key {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  border: 3px solid var(--ink, #4a2f6b);
  background: rgba(255, 255, 255, .94);
  color: var(--ink, #4a2f6b);
  font-family: 'Mochiy Pop One', sans-serif;
  font-size: 24px;
  box-shadow: 0 4px 0 var(--ink, #4a2f6b);
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
  transition: transform .08s, box-shadow .08s;
}
.ti-gate-key:active { transform: translateY(3px); box-shadow: 0 1px 0 var(--ink, #4a2f6b); background: var(--pink, #ff7eb6) }
.ti-gate-keyblank { display: block }

/* gift */
.ti-gate-box {
  position: relative;
  width: min(62vw, 240px);
  height: min(62vw, 240px);
  touch-action: none;
  cursor: pointer;
  outline: none;
  -webkit-tap-highlight-color: transparent;
}
.ti-gate-wob { width: 100%; height: 100%; transform-origin: 50% 90% }
.ti-gate-box.is-t1 .ti-gate-wob { animation: ti-gate-wobble .5s ease }
.ti-gate-box.is-t2 .ti-gate-wob { animation: ti-gate-shakebig .6s ease }
.ti-gate-box:not(.is-open) .ti-gate-wob { filter: drop-shadow(0 10px 0 rgba(74, 47, 107, .25)) }
.ti-gate-svg { width: 100%; height: 100%; overflow: visible; display: block }
@keyframes ti-gate-wobble {
  0%, 100% { transform: rotate(0) }
  20% { transform: rotate(-7deg) scale(1.03) }
  50% { transform: rotate(6deg) }
  80% { transform: rotate(-3deg) }
}
@keyframes ti-gate-shakebig {
  0%, 100% { transform: translate(0) rotate(0) }
  12% { transform: translate(-9px, 0) rotate(-9deg) }
  28% { transform: translate(9px, -4px) rotate(9deg) }
  44% { transform: translate(-8px, 0) rotate(-7deg) }
  60% { transform: translate(8px, -3px) rotate(7deg) }
  80% { transform: translate(-4px, 0) rotate(-3deg) }
}

.ti-gate-lid, .ti-gate-bow, .ti-gate-tail { transform-box: view-box }
.ti-gate-lid { transform-origin: 100px 88px; transition: transform .35s cubic-bezier(.3, 1.6, .5, 1) }
.ti-gate-box.is-t2 .ti-gate-lid { transform: translateY(-13px) rotate(-3deg) }
.ti-gate-box.is-open .ti-gate-lid { animation: ti-gate-fly .9s cubic-bezier(.2, .7, .4, 1) forwards }
@keyframes ti-gate-fly {
  0% { transform: translateY(-13px) rotate(-3deg); opacity: 1 }
  35% { transform: translate(14px, -80px) rotate(80deg); opacity: 1 }
  100% { transform: translate(70px, -260px) rotate(420deg); opacity: 0 }
}

.ti-gate-bow { transform-origin: 100px 72px; transition: transform .35s ease }
.ti-gate-box.is-t1 .ti-gate-bow, .ti-gate-box.is-t2 .ti-gate-bow { transform: rotate(-12deg) translate(-3px, 2px) }
.ti-gate-tail { transition: transform .35s ease }
.ti-gate-tail.is-l { transform-origin: 98px 78px }
.ti-gate-tail.is-r { transform-origin: 102px 78px }
.ti-gate-box.is-t1 .ti-gate-tail.is-l, .ti-gate-box.is-t2 .ti-gate-tail.is-l { transform: rotate(14deg) }
.ti-gate-box.is-t1 .ti-gate-tail.is-r, .ti-gate-box.is-t2 .ti-gate-tail.is-r { transform: rotate(-14deg) translateY(4px) }

.ti-gate-leak { opacity: 0; transform-box: view-box; transform-origin: 100px 100px; transition: opacity .3s }
.ti-gate-box.is-t2 .ti-gate-leak { opacity: .95; animation: ti-gate-pulse .6s ease-in-out infinite alternate }
.ti-gate-box.is-open .ti-gate-leak { opacity: 1; animation: none; transform: scaleY(1.6) }
@keyframes ti-gate-pulse {
  from { opacity: .55 }
  to { opacity: 1 }
}

.ti-gate-rays { opacity: 0; transform-box: view-box; transform-origin: 100px 100px }
.ti-gate-box.is-open .ti-gate-rays { animation: ti-gate-burst .9s ease-out forwards }
@keyframes ti-gate-burst {
  0% { opacity: 0; transform: scale(.2) rotate(0) }
  25% { opacity: 1 }
  100% { opacity: 0; transform: scale(2.4) rotate(40deg) }
}

.ti-gate-spark { transform-box: fill-box; transform-origin: center; animation: ti-gate-spark 1.8s ease-in-out infinite }
@keyframes ti-gate-spark {
  0%, 100% { transform: scale(.4) rotate(0); opacity: .4 }
  50% { transform: scale(1.1) rotate(45deg); opacity: 1 }
}

.ti-gate-trail { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible }
.ti-gate-scissors { position: absolute; font-size: 24px; transform: translate(-50%, -50%) rotate(-20deg); pointer-events: none }

.ti-gate-pips { display: flex; gap: 10px; font-size: 26px; line-height: 1 }
.ti-gate-pips span { color: rgba(255, 255, 255, .8); text-shadow: 0 2px 0 var(--ink, #4a2f6b); transition: transform .3s }
.ti-gate-pips span.is-on { color: var(--pink, #ff7eb6); animation: ti-gate-pip .4s cubic-bezier(.3, 1.8, .5, 1) }
@keyframes ti-gate-pip {
  0% { transform: scale(.3) }
  100% { transform: scale(1) }
}

@media (max-height: 640px) {
  .ti-gate-name { font-size: clamp(44px, 16vw, 62px) }
  .ti-gate-jp { font-size: 15px }
  .ti-gate-box { width: min(54vw, 200px); height: min(54vw, 200px) }
  .ti-gate-pad { grid-template-columns: repeat(3, 56px); gap: 8px 12px }
  .ti-gate-key { width: 56px; height: 56px; font-size: 21px }
}

@media (prefers-reduced-motion: reduce) {
  .ti-gate-stars i, .ti-gate-hearts span, .ti-gate-tile, .ti-gate-today, .ti-gate-spark, .ti-gate-leak { animation: none }
  .ti-gate-hearts span { opacity: .5; bottom: 20% }
  .ti-gate-st-enter-active, .ti-gate-st-leave-active { transition: opacity .2s }
  .ti-gate-st-enter-from, .ti-gate-st-leave-to { transform: none }
}
</style>
