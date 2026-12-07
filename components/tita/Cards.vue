<script setup lang="ts">

const props = defineProps<{ active?: boolean }>()
const t = useTita()
const TITA = useTitaContent()

const wishes = TITA.wishes
const n = wishes.length

const flipped = t.persist('cardsFlipped', [] as number[])
const liked = t.persist('cardsLiked', [] as number[])

const cur = ref(0)
const isBack = ref(false)
const fly = ref(0)
const dragX = ref(0)
const dragging = ref(false)
const pos = (i: number) => (i - cur.value + n) % n

/* ---------- holo / tilt input ---------- */
const deckEl = ref<HTMLElement | null>(null)
const pointer = ref<{ x: number, y: number } | null>(null)
const tilt = computed(() => {
  if (t.state.motion === 'on') return { x: t.state.tilt.x, y: t.state.tilt.y }
  return pointer.value
})
const idle = computed(() => !tilt.value)

function onMove(e: PointerEvent) {
  const el = deckEl.value
  if (el && t.state.motion !== 'on') {
    const r = el.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width - 0.5) * 2
    const y = ((e.clientY - r.top) / r.height - 0.5) * 2
    pointer.value = { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)) }
  }
  deckMove(e)
}
function onLeave() {
  if (!dragging.value) pointer.value = null
}

function cardStyle(i: number) {
  const p = pos(i)
  let transform: string
  if (p === 0) {
    if (fly.value) transform = `translate(${fly.value * 112}%, -20px) rotate(${fly.value * 22}deg)`
    else transform = `translateX(${dragX.value}px) rotate(${dragX.value / 16}deg)`
  } else {
    const q = Math.min(p, 3)
    const rot = [0, 3, -3.5, 2.5][q]
    transform = `translateY(${-q * 11}px) scale(${1 - q * 0.05}) rotate(${rot}deg)`
  }
  return {
    transform,
    zIndex: p === 0 ? n + 1 : n - p,
    opacity: p > 3 ? 0 : 1,
    transition: p === 0 && dragging.value ? 'none' : undefined,
  }
}
function innerStyle(i: number) {
  if (pos(i) !== 0) return undefined
  const tl = tilt.value
  const rx = tl ? -tl.y * 8 : 0
  const ry = (tl ? tl.x * 8 : 0) + (isBack.value ? 180 : 0)
  return { transform: `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)` }
}
function holoStyle(i: number) {
  if (pos(i) !== 0 || !tilt.value) return undefined
  const tl = tilt.value
  const hx = 50 + tl.x * 50
  const hy = 50 + tl.y * 50
  return {
    '--ti-cards-hx': `${hx}%`,
    '--ti-cards-hy': `${hy}%`,
    '--ti-cards-gx': `${50 + tl.x * 45}%`,
    '--ti-cards-gy': `${40 + tl.y * 45}%`,
  }
}

/* ---------- swipe / tap ---------- */
let sx = 0
let sy = 0
let axis: '' | 'x' | 'y' = ''
let flyTimer = 0
let flipTimer = 0
let lastTap = 0

function goCard(dir: 1 | -1) {
  if (fly.value) return
  window.clearTimeout(flipTimer)
  stopSpeak()
  t.sfx('flip')
  t.buzz(8)
  fly.value = dir
  flyTimer = window.setTimeout(() => {
    cur.value = (cur.value + dir + n) % n
    isBack.value = false
    fly.value = 0
    dragX.value = 0
  }, 300)
}

function onDown(e: PointerEvent, i: number) {
  if (pos(i) !== 0 || fly.value) return
  sx = e.clientX
  sy = e.clientY
  axis = ''
  dragging.value = true
}
function deckMove(e: PointerEvent) {
  if (!dragging.value) return
  const dx = e.clientX - sx
  const dy = e.clientY - sy
  if (!axis && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
    axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    if (axis === 'x') {
      try { (e.target as HTMLElement).closest('.ti-cards-card')?.setPointerCapture(e.pointerId) } catch { /* ignore */ }
    }
  }
  if (axis === 'x') dragX.value = dx
}
function onUp(e: PointerEvent) {
  if (e.pointerType !== 'mouse') pointer.value = null
  if (!dragging.value) return
  dragging.value = false
  const a = axis
  axis = ''
  if (a === 'x' && Math.abs(dragX.value) > 70) goCard(dragX.value > 0 ? 1 : -1)
  else if (!a) onTap()
  else dragX.value = 0
}

function onTap() {
  const now = Date.now()
  if (now - lastTap < 300) {
    lastTap = 0
    window.clearTimeout(flipTimer)
    if (!isBack.value && !liked.value.includes(cur.value)) toggleLike()
    else if (!isBack.value) heartFx()
    return
  }
  lastTap = now
  flipTimer = window.setTimeout(flipCard, 260)
}
function flipCard() {
  if (fly.value) return
  isBack.value = !isBack.value
  t.sfx('flip')
  t.buzz(10)
  if (isBack.value && !flipped.value.includes(cur.value)) flipped.value = [...flipped.value, cur.value]
}

watch(() => flipped.value.length, (len) => {
  if (len >= n) t.complete('cards')
})

/* ---------- like ---------- */
interface Heart { id: number, dx: number, delay: number, e: string }
const hearts = ref<Heart[]>([])
const popKey = ref(0)
let heartId = 0
function heartFx() {
  popKey.value++
  const e = ['💖', '💗', '💕', '💘']
  const add: Heart[] = Array.from({ length: 6 }, (_, k) => ({
    id: ++heartId, dx: (Math.random() - 0.5) * 120, delay: k * 60, e: e[k % e.length]!,
  }))
  hearts.value.push(...add)
  window.setTimeout(() => {
    const ids = new Set(add.map(h => h.id))
    hearts.value = hearts.value.filter(h => !ids.has(h.id))
  }, 1400)
}
function toggleLike() {
  const i = cur.value
  if (liked.value.includes(i)) {
    liked.value = liked.value.filter(x => x !== i)
    t.sfx('tap')
  } else {
    liked.value = [...liked.value, i]
    t.sfx('pop')
    t.buzz(15)
    heartFx()
  }
}

/* ---------- voice (mock, speechSynthesis) ---------- */
const canSpeak = ref(false)
const speaking = ref(-1)
let utter: SpeechSynthesisUtterance | null = null
function stopSpeak() {
  speaking.value = -1
  utter = null
  try { if (canSpeak.value) window.speechSynthesis.cancel() } catch { /* ignore */ }
}
function toggleSpeak() {
  if (!canSpeak.value) return
  const i = cur.value
  if (speaking.value === i) {
    stopSpeak()
    return
  }
  try {
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(wishes[i]!.text)
    u.lang = 'th-TH'
    u.rate = 1
    u.pitch = 1.2
    u.onend = () => { if (utter === u) speaking.value = -1 }
    u.onerror = () => { if (utter === u) speaking.value = -1 }
    utter = u
    speaking.value = i
    t.sfx('tap')
    window.speechSynthesis.speak(u)
  } catch {
    speaking.value = -1
  }
}
watch(() => props.active, (a) => {
  if (!a) stopSpeak()
})

/* ---------- motion button ---------- */
async function onMotion() {
  t.sfx('sparkle')
  t.buzz(10)
  await t.enableMotion()
}

onMounted(() => {
  canSpeak.value = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
})
onBeforeUnmount(() => {
  window.clearTimeout(flyTimer)
  window.clearTimeout(flipTimer)
  stopSpeak()
})
</script>

<template>
  <div class="ti-cards">
    <header class="ti-head">
      <span class="ti-ep">EP.2</span>
      <h2 class="ti-title">การ์ดอวยพรจากเพื่อน ๆ</h2>
      <p class="ti-sub">แตะเพื่อพลิก · ปัดเปลี่ยนใบ · แตะสองทีกดหัวใจ</p>
    </header>

    <div
      ref="deckEl"
      class="ti-cards-deck"
      @pointermove="onMove"
      @pointerleave="onLeave"
      @pointerup="onUp"
      @pointercancel="onUp"
    >
      <div
        v-for="(w, i) in wishes"
        :key="i"
        class="ti-cards-card"
        :style="cardStyle(i)"
        :aria-hidden="pos(i) !== 0 ? 'true' : undefined"
        @pointerdown="onDown($event, i)"
      >
        <div class="ti-cards-inner" :style="innerStyle(i)">
          <!-- front -->
          <div class="ti-cards-face ti-cards-front" :class="i % 2 ? 'is-b' : 'is-a'">
            <div class="ti-cards-holo" :class="{ 'is-idle': idle && pos(i) === 0 }" :style="holoStyle(i)" />
            <span class="ti-cards-no ti-jp">No.{{ String(i + 1).padStart(2, '0') }}</span>
            <div class="ti-cards-icon">
              {{ w.icon }}
            </div>
            <h3 class="ti-cards-ttl">
              {{ w.title }}
            </h3>
            <p class="ti-cards-txt">
              {{ w.text }}
            </p>
            <div class="ti-cards-actions">
              <button
                v-if="canSpeak"
                class="ti-cards-voice"
                :class="{ 'is-on': speaking === i }"
                type="button"
                :tabindex="pos(i) === 0 ? 0 : -1"
                @pointerdown.stop
                @click="toggleSpeak"
              >
                <span v-if="speaking === i" class="ti-cards-wave" aria-hidden="true"><i /><i /><i /><i /></span>
                <span v-else aria-hidden="true">🔊</span>
                {{ speaking === i ? 'หยุดเสียง' : 'ฟังเสียงเพื่อน' }}
              </button>
              <button
                class="ti-cards-heart"
                :class="{ 'is-on': liked.includes(i) }"
                type="button"
                :aria-label="liked.includes(i) ? 'เลิกถูกใจ' : 'ถูกใจการ์ดใบนี้'"
                :aria-pressed="liked.includes(i)"
                :tabindex="pos(i) === 0 ? 0 : -1"
                @pointerdown.stop
                @click="toggleLike"
              >
                {{ liked.includes(i) ? '❤️' : '🤍' }}
              </button>
            </div>
            <p v-if="canSpeak" class="ti-cards-cap">
              (ตัวอย่าง — ใส่เสียงจริงของเพื่อนได้ภายหลัง)
            </p>
          </div>
          <!-- back -->
          <div class="ti-cards-face ti-cards-backf">
            <span class="ti-cards-stamp" aria-hidden="true">{{ w.icon }}</span>
            <div class="ti-cards-secret">
              <span class="ti-chip">🔒 ความลับด้านหลัง</span>
              <p class="ti-cards-bt">
                {{ w.back }}
              </p>
              <p class="ti-cards-from ti-jp">
                จาก {{ w.from }}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div class="ti-cards-fx" aria-hidden="true">
        <span v-if="popKey" :key="popKey" class="ti-cards-bigheart">💖</span>
        <span
          v-for="h in hearts"
          :key="h.id"
          class="ti-cards-mini"
          :style="{ '--ti-cards-dx': `${h.dx}px`, 'animationDelay': `${h.delay}ms` }"
        >{{ h.e }}</span>
      </div>
    </div>

    <div class="ti-cards-ctrl">
      <button class="ti-icon-btn" type="button" aria-label="การ์ดใบก่อนหน้า" @click="goCard(-1)">
        ‹
      </button>
      <div class="ti-cards-dots" role="presentation">
        <span
          v-for="(_, i) in wishes"
          :key="i"
          class="ti-cards-dot"
          :class="{ 'is-cur': i === cur, 'is-done': flipped.includes(i) }"
        />
      </div>
      <button class="ti-icon-btn" type="button" aria-label="การ์ดใบถัดไป" @click="goCard(1)">
        ›
      </button>
    </div>

    <div class="ti-cards-foot">
      <p class="ti-cards-prog ti-jp">
        พลิกแล้ว {{ flipped.length }}/{{ n }}
      </p>
      <button
        v-if="t.state.motion === 'off'"
        class="ti-btn is-sm is-ghost ti-cards-motion"
        type="button"
        @click="onMotion"
      >
        ✨ โหมดเอียงมือถือ
      </button>
    </div>
  </div>
</template>

<style scoped>
.ti-cards {
  --ti-cards-w: min(78vw, 300px);
  --ti-cards-h: min(46dvh, 360px);
  width: 100%;
  max-width: 440px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  overflow-x: clip;
}
.ti-cards-foot { display: flex; align-items: center; justify-content: center; gap: 10px; flex-wrap: wrap; }
.ti-cards-deck {
  position: relative;
  width: var(--ti-cards-w);
  height: calc(var(--ti-cards-h) + 36px);
  margin-top: 4px;
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
}
.ti-cards-card {
  position: absolute;
  left: 0;
  bottom: 0;
  width: 100%;
  height: var(--ti-cards-h);
  transition: transform 0.3s cubic-bezier(0.3, 1.2, 0.5, 1), opacity 0.3s;
  will-change: transform;
}
.ti-cards-inner {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 0.45s cubic-bezier(0.3, 1.1, 0.5, 1);
}
.ti-cards-face {
  position: absolute;
  inset: 0;
  border-radius: 22px;
  border: 4px solid transparent;
  box-shadow: 0 0 0 3px var(--ink), 6px 7px 0 3px rgba(74, 47, 107, 0.28);
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  overflow: hidden;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px 14px 10px;
  text-align: center;
}
.ti-cards-front.is-a {
  background: linear-gradient(#ffe6f3, #fff3fa) padding-box, linear-gradient(135deg, var(--pink), var(--sun)) border-box;
}
.ti-cards-front.is-b {
  background: linear-gradient(#ece3ff, #f3f9ff) padding-box, linear-gradient(135deg, var(--lav), var(--sky)) border-box;
}
.ti-cards-holo {
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
  opacity: 0.4;
  mix-blend-mode: overlay;
  background:
    radial-gradient(circle at var(--ti-cards-gx, 50%) var(--ti-cards-gy, 30%), #fff, transparent 48%),
    linear-gradient(115deg, #ff7eb6, #ffd166, #8fe3c4, #7cc8ff, #a78bfa, #ff7eb6, #ffd166);
  background-size: 100% 100%, 260% 260%;
  background-position: 0 0, var(--ti-cards-hx, 50%) var(--ti-cards-hy, 50%);
}
.ti-cards-holo.is-idle {
  animation: ti-cards-idle 5s ease-in-out infinite alternate;
}
@keyframes ti-cards-idle {
  from { background-position: 0 0, 10% 20%; }
  to { background-position: 0 0, 90% 80%; }
}
.ti-cards-no {
  align-self: flex-start;
  font-size: 12px;
  color: var(--ink);
  opacity: 0.7;
}
.ti-cards-icon {
  width: 64px;
  height: 64px;
  margin: 2px 0 6px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 34px;
  background: #fff;
  border: 3px solid var(--ink);
  box-shadow: 3px 3px 0 rgba(74, 47, 107, 0.3);
}
.ti-cards-ttl {
  margin: 0 0 4px;
  font-family: 'Mitr', sans-serif;
  font-weight: 500;
  font-size: 18px;
  color: var(--ink);
}
.ti-cards-txt {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.45;
  color: var(--ink);
  flex: 1;
  overflow: hidden;
}
.ti-cards-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  margin-top: 6px;
  position: relative;
  z-index: 4;
}
.ti-cards-voice {
  flex: 1;
  min-height: 40px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-family: 'Mitr', sans-serif;
  font-size: 13px;
  color: var(--ink);
  background: var(--sun);
  border: 3px solid var(--ink);
  border-radius: 999px;
  box-shadow: 2px 3px 0 var(--ink);
  cursor: pointer;
}
.ti-cards-voice.is-on {
  background: var(--mint);
}
.ti-cards-voice:active {
  transform: translate(2px, 3px);
  box-shadow: none;
}
.ti-cards-wave {
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 16px;
}
.ti-cards-wave i {
  width: 3px;
  height: 100%;
  background: var(--ink);
  border-radius: 2px;
  transform-origin: bottom;
  animation: ti-cards-wave 0.6s ease-in-out infinite;
}
.ti-cards-wave i:nth-child(2) { animation-delay: 0.12s; }
.ti-cards-wave i:nth-child(3) { animation-delay: 0.24s; }
.ti-cards-wave i:nth-child(4) { animation-delay: 0.36s; }
@keyframes ti-cards-wave {
  0%, 100% { transform: scaleY(0.25); }
  50% { transform: scaleY(1); }
}
.ti-cards-heart {
  flex: none;
  width: 44px;
  height: 44px;
  font-size: 22px;
  line-height: 1;
  display: grid;
  place-items: center;
  background: #fff;
  border: 3px solid var(--ink);
  border-radius: 50%;
  box-shadow: 2px 3px 0 var(--ink);
  cursor: pointer;
}
.ti-cards-heart.is-on {
  background: #ffd6ec;
  animation: ti-cards-beat 0.4s ease;
}
@keyframes ti-cards-beat {
  40% { transform: scale(1.3); }
}
.ti-cards-cap {
  margin: 4px 0 0;
  font-size: 10px;
  color: var(--ink);
  opacity: 0.6;
}

/* back face */
.ti-cards-backf {
  transform: rotateY(180deg);
  justify-content: center;
  background:
    radial-gradient(circle, rgba(255, 255, 255, 0.7) 2px, transparent 2.5px) 0 0 / 18px 18px,
    repeating-linear-gradient(45deg, #ffd6ec 0 14px, #e3d4ff 14px 28px, #d6ecff 28px 42px) padding-box,
    linear-gradient(135deg, var(--lav), var(--pink)) border-box;
}
.ti-cards-stamp {
  position: absolute;
  right: -14px;
  bottom: -18px;
  font-size: 110px;
  line-height: 1;
  opacity: 0.35;
  transform: rotate(-16deg);
  filter: saturate(0.6);
}
.ti-cards-secret {
  position: relative;
  width: 100%;
  padding: 16px 12px;
  background: rgba(255, 255, 255, 0.92);
  border: 3px solid var(--ink);
  border-radius: 16px;
  box-shadow: 3px 4px 0 rgba(74, 47, 107, 0.3);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.ti-cards-bt {
  margin: 0;
  font-family: 'Mitr', sans-serif;
  font-size: 17px;
  line-height: 1.4;
  color: var(--ink);
}
.ti-cards-from {
  margin: 0;
  font-size: 13px;
  color: var(--pink-deep);
}

/* like fx */
.ti-cards-fx {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 30;
}
.ti-cards-bigheart {
  position: absolute;
  left: 50%;
  top: 50%;
  font-size: 80px;
  transform: translate(-50%, -50%) scale(0);
  animation: ti-cards-bigpop 0.9s ease-out forwards;
}
@keyframes ti-cards-bigpop {
  0% { transform: translate(-50%, -50%) scale(0); opacity: 1; }
  30% { transform: translate(-50%, -50%) scale(1.3); opacity: 1; }
  60% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
  100% { transform: translate(-50%, -90%) scale(1.1); opacity: 0; }
}
.ti-cards-mini {
  position: absolute;
  left: 50%;
  top: 60%;
  font-size: 20px;
  opacity: 0;
  animation: ti-cards-float 1.2s ease-out forwards;
}
@keyframes ti-cards-float {
  0% { transform: translate(-50%, 0) scale(0.5); opacity: 1; }
  100% { transform: translate(calc(-50% + var(--ti-cards-dx, 0px)), -150px) scale(1.1); opacity: 0; }
}

/* controls */
.ti-cards-ctrl {
  display: flex;
  align-items: center;
  gap: 14px;
}
.ti-cards-ctrl .ti-icon-btn {
  font-size: 24px;
  line-height: 1;
  padding-bottom: 3px;
}
.ti-cards-dots {
  display: flex;
  gap: 7px;
}
.ti-cards-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #fff;
  border: 2px solid var(--ink);
  transition: transform 0.2s, background 0.2s;
}
.ti-cards-dot.is-done { background: var(--mint); }
.ti-cards-dot.is-cur { background: var(--pink); transform: scale(1.35); }
.ti-cards-prog {
  margin: 0;
  font-size: 12px;
  color: var(--ink);
  opacity: 0.75;
}
.ti-cards-motion {
  min-height: 40px;
}

@media (max-height: 640px) {
  .ti-cards { --ti-cards-h: min(46dvh, 340px); gap: 5px; }
  .ti-cards-icon { width: 50px; height: 50px; font-size: 27px; margin-bottom: 3px; }
  .ti-cards-ttl { font-size: 16px; }
  .ti-cards-txt { font-size: 12.5px; line-height: 1.35; }
  .ti-cards-cap { display: none; }
  .ti-cards-prog { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .ti-cards-holo.is-idle,
  .ti-cards-wave i,
  .ti-cards-mini { animation: none; }
  .ti-cards-inner,
  .ti-cards-card { transition-duration: 0.01s; }
}
</style>
