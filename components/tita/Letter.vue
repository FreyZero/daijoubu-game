<script setup lang="ts">
import { ref, reactive, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'

const props = defineProps<{ active?: boolean }>()
const t = useTita()
const TITA = useTitaContent()

/* ---------- letter text -> chars with ink markers ---------- */
interface Ch { c: string; ink: number }
const { CHARS, INK_COUNT } = (() => {
  const src = TITA.letter
  const out: Ch[] = []
  let last = 0
  let ink = 0
  for (const m of src.matchAll(/\[\[([\s\S]*?)\]\]/g)) {
    const at = m.index ?? 0
    for (const c of Array.from(src.slice(last, at))) out.push({ c, ink: -1 })
    for (const c of Array.from(m[1] ?? '')) out.push({ c, ink })
    ink++
    last = at + m[0].length
  }
  for (const c of Array.from(src.slice(last))) out.push({ c, ink: -1 })
  return { CHARS: out, INK_COUNT: ink }
})()
const TOTAL = CHARS.length
const INK_DIST = 220

/* ---------- view state ---------- */
type Phase = 'closed' | 'cracking' | 'flap' | 'rise' | 'reading'
const phase = ref<Phase>('closed')
const opened = ref(false)
const view = computed(() => (phase.value === 'reading' ? 'reading' : 'envelope'))

const timers = new Set<ReturnType<typeof setTimeout>>()
function later(fn: () => void, ms: number) {
  const id = setTimeout(() => { timers.delete(id); fn() }, ms)
  timers.add(id)
}

/* ---------- stamp ---------- */
const stampWig = ref(false)
function tapStamp(e: Event) {
  stampWig.value = false
  requestAnimationFrame(() => { stampWig.value = true })
  later(() => { stampWig.value = false }, 700)
  t.sfx('stamp')
  t.buzz(10)
  t.findSticker('stamp', e.currentTarget as Element)
}

/* ---------- press & hold the seal ---------- */
const sealEl = ref<HTMLElement | null>(null)
const hold = ref(0)
let holding = false
let holdRaf = 0
let holdLast = 0
const RING = 2 * Math.PI * 46

function holdLoop(now: number) {
  const dt = Math.min(0.1, (now - holdLast) / 1000)
  holdLast = now
  hold.value = Math.max(0, Math.min(1, hold.value + (holding ? dt / 0.9 : -dt / 0.35)))
  if (holding && hold.value >= 1) { holdRaf = 0; openEnvelope(); return }
  if (!holding && hold.value <= 0) { holdRaf = 0; return }
  holdRaf = requestAnimationFrame(holdLoop)
}
function holdStart(e: PointerEvent) {
  if (phase.value !== 'closed' || opened.value) return
  holding = true
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  t.sfx('tap')
  t.buzz(8)
  if (!holdRaf) { holdLast = performance.now(); holdRaf = requestAnimationFrame(holdLoop) }
}
function holdEnd() {
  holding = false
  if (hold.value > 0 && !holdRaf && phase.value === 'closed') { holdLast = performance.now(); holdRaf = requestAnimationFrame(holdLoop) }
}
function openEnvelope() {
  if (phase.value !== 'closed') return
  holding = false
  hold.value = 1
  phase.value = 'cracking'
  t.sfx('pop')
  t.buzz([30, 20, 30])
  t.burstAt(sealEl.value, 28)
  later(() => { phase.value = 'flap'; t.sfx('flip') }, 450)
  later(() => { phase.value = 'rise'; t.sfx('whoosh') }, 1250)
  later(() => {
    phase.value = 'reading'
    opened.value = true
    hold.value = 0
    t.complete('letter')
  }, 2150)
}
function readAgain() {
  t.sfx('flip')
  phase.value = 'reading'
}
function closeEnvelope() {
  t.sfx('flip')
  phase.value = 'closed'
  composer.value = false
}

/* ---------- typewriter ---------- */
const shown = ref(0)
const typingDone = computed(() => shown.value >= TOTAL)
const paperEl = ref<HTMLElement | null>(null)
let typeTimer: ReturnType<typeof setTimeout> | null = null
let visibleCount = 0
const COMBINING = /\p{M}/u

function typeStep() {
  typeTimer = null
  if (shown.value >= TOTAL) return
  let ch = CHARS[shown.value]!.c
  shown.value++
  // Thai tone marks / vowels above & below attach to the previous glyph
  while (shown.value < TOTAL && COMBINING.test(CHARS[shown.value]!.c)) shown.value++
  if (ch.trim()) {
    visibleCount++
    if (visibleCount % 2 === 0) t.sfx('blip')
  }
  if (shown.value >= TOTAL) return
  ch = CHARS[shown.value - 1]!.c
  const d = ch === '\n' ? 70 : ch === ' ' ? 15 : 40
  typeTimer = setTimeout(typeStep, d)
}
function pauseTyping() {
  if (typeTimer) clearTimeout(typeTimer)
  typeTimer = null
}
function syncTyping() {
  if (phase.value === 'reading' && props.active && shown.value < TOTAL) {
    if (!typeTimer) typeTimer = setTimeout(typeStep, 400)
  } else {
    pauseTyping()
  }
}
watch([phase, () => props.active], syncTyping)
function skipTyping(e: MouseEvent) {
  if (typingDone.value) return
  if ((e.target as HTMLElement).closest('.ti-let-ink')) return
  pauseTyping()
  shown.value = TOTAL
  t.sfx('tap')
}
watch(shown, async () => {
  await nextTick()
  const el = paperEl.value
  if (el && !typingDone.value && el.scrollHeight > el.clientHeight) el.scrollTop = el.scrollHeight
})

interface Run { ink: number; text: string; key: number }
const runs = computed(() => {
  const r: Run[] = []
  for (let i = 0; i < shown.value; i++) {
    const ch = CHARS[i]!
    const last = r[r.length - 1]
    if (last && last.ink === ch.ink) last.text += ch.c
    else r.push({ ink: ch.ink, text: ch.c, key: r.length })
  }
  return r
})

/* ---------- invisible ink ---------- */
const rub = reactive<number[]>(Array.from({ length: INK_COUNT }, () => 0))
const inkDone = reactive<boolean[]>(Array.from({ length: INK_COUNT }, () => false))
const hiddenInk = computed(() => inkDone.filter(d => !d).length)
const inkVisible = computed(() => runs.value.some(r => r.ink >= 0))
let rubId = -1
let rubX = 0
let rubY = 0
let blipAt = 0
let longTimer: ReturnType<typeof setTimeout> | null = null

const heat = (i: number) => (inkDone[i] ? 1 : Math.min(1, rub[i]! / INK_DIST)).toFixed(3)
function clearLong() {
  if (longTimer) clearTimeout(longTimer)
  longTimer = null
}
function inkDown(i: number, e: PointerEvent) {
  if (inkDone[i]) return
  rubId = i
  rubX = e.clientX
  rubY = e.clientY
  blipAt = rub[i]!
  ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  clearLong()
  const el = e.currentTarget as HTMLElement
  longTimer = setTimeout(() => reveal(i, el), 700)
}
function inkMove(i: number, e: PointerEvent) {
  if (rubId !== i || inkDone[i]) return
  rub[i] = rub[i]! + Math.hypot(e.clientX - rubX, e.clientY - rubY)
  rubX = e.clientX
  rubY = e.clientY
  if (rub[i]! - blipAt > 40) { blipAt = rub[i]!; t.sfx('blip') }
  if (rub[i]! >= INK_DIST) reveal(i, e.currentTarget as Element)
}
function inkUp() {
  rubId = -1
  clearLong()
}
function reveal(i: number, el?: Element) {
  clearLong()
  if (inkDone[i]) return
  inkDone[i] = true
  rub[i] = INK_DIST
  rubId = -1
  t.sfx('sparkle')
  t.buzz(20)
  if (el) t.burstAt(el, 18)
  if (inkDone.every(Boolean)) {
    later(() => t.complete('ink'), 350)
  }
}

/* ---------- reply composer ---------- */
const composer = ref(false)
const reply = t.persist('letterReply', '')
const canShare = ref(false)
onMounted(() => { canShare.value = typeof navigator.share === 'function' })

function openComposer() {
  t.sfx('tap')
  composer.value = true
}
function sendLine() {
  const text = reply.value.trim()
  if (!text) return
  t.sfx('whoosh')
  window.open(`https://line.me/R/share?text=${encodeURIComponent(text)}`, '_blank', 'noopener')
}
async function shareReply() {
  const text = reply.value.trim()
  if (!text) return
  try { await navigator.share({ text }) } catch { /* cancelled */ }
}

onBeforeUnmount(() => {
  pauseTyping()
  clearLong()
  if (holdRaf) cancelAnimationFrame(holdRaf)
  timers.forEach(clearTimeout)
  timers.clear()
})
</script>

<template>
  <div class="ti-letter">
    <header class="ti-head">
      <span class="ti-ep">EP.3</span>
      <h2 class="ti-title">จดหมายถึงเธอ</h2>
      <p class="ti-sub">{{ view === 'envelope' ? 'มีจดหมายลับส่งมาถึงแก' : 'พิมพ์ทีละตัวอักษร แตะเพื่อข้าม' }}</p>
    </header>

    <Transition name="ti-let-view" mode="out-in">
      <!-- ============ envelope ============ -->
      <div v-if="view === 'envelope'" key="env" class="ti-let-envview">
        <div class="ti-let-env" :class="{ 'is-open': phase === 'flap' || phase === 'rise', 'is-up': phase === 'rise' }">
          <svg class="ti-let-back" viewBox="0 0 300 200" aria-hidden="true">
            <rect x="2" y="2" width="296" height="196" rx="12" fill="#cdbdff" stroke="#4a2f6b" stroke-width="4" />
          </svg>

          <div class="ti-let-sheet" aria-hidden="true"><span class="ti-let-sheet-heart">♡</span></div>

          <svg class="ti-let-front" viewBox="0 0 300 200" stroke-linejoin="round" aria-hidden="true">
            <path d="M2,2 L150,114 L2,198 Z" fill="#fffaf3" stroke="#4a2f6b" stroke-width="3.5" />
            <path d="M298,2 L150,114 L298,198 Z" fill="#fffaf3" stroke="#4a2f6b" stroke-width="3.5" />
            <path d="M2,198 L150,104 L298,198 Z" fill="#fff3e3" stroke="#4a2f6b" stroke-width="3.5" />
            <rect x="2" y="2" width="296" height="196" rx="12" fill="none" stroke="#4a2f6b" stroke-width="4" />
            <circle cx="46" cy="170" r="3" fill="#ff7eb6" /><circle cx="256" cy="168" r="3" fill="#a78bfa" />
          </svg>

          <div class="ti-let-flap" aria-hidden="true">
            <svg viewBox="0 0 300 116" preserveAspectRatio="none" stroke-linejoin="round">
              <polygon points="2,2 298,2 150,114" fill="#fffaf3" stroke="#4a2f6b" stroke-width="4" />
              <path d="M40,14 L150,88 L260,14" fill="none" stroke="#ffd6ec" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round" />
            </svg>
            <svg class="ti-let-flap-back" viewBox="0 0 300 116" preserveAspectRatio="none" stroke-linejoin="round">
              <polygon points="2,2 298,2 150,114" fill="#b9a4ff" stroke="#4a2f6b" stroke-width="4" />
            </svg>
          </div>

          <!-- stamp -->
          <button class="ti-let-stamp" :class="{ 'is-wig': stampWig }" aria-label="แสตมป์" @click="tapStamp">
            <svg viewBox="0 0 60 72" aria-hidden="true">
              <rect x="2" y="2" width="56" height="68" fill="#fff" stroke="#4a2f6b" stroke-width="2.5" />
              <g fill="#fffaf3">
                <circle v-for="k in 6" :key="`t${k}`" :cx="k * 8.5 + 1" cy="2" r="2.6" />
                <circle v-for="k in 6" :key="`b${k}`" :cx="k * 8.5 + 1" cy="70" r="2.6" />
                <circle v-for="k in 7" :key="`l${k}`" cx="2" :cy="k * 8.6 + 2" r="2.6" />
                <circle v-for="k in 7" :key="`r${k}`" cx="58" :cy="k * 8.6 + 2" r="2.6" />
              </g>
              <rect x="9" y="9" width="42" height="54" rx="2" fill="#bfe6ff" stroke="#4a2f6b" stroke-width="1.8" />
              <g stroke="#4a2f6b" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">
                <path d="M19,30 L21,20 L28,26 Z" fill="#ffd6ec" /><path d="M41,30 L39,20 L32,26 Z" fill="#ffd6ec" />
                <ellipse cx="30" cy="36" rx="13" ry="11" fill="#fff" />
                <path d="M27,41 Q30,44 33,41 M30,39 L30,41" fill="none" />
                <path d="M14,35 L20,36 M14,40 L20,39 M46,35 L40,36 M46,40 L40,39" fill="none" stroke-width="1.2" />
              </g>
              <circle cx="25" cy="34" r="1.6" fill="#4a2f6b" /><circle cx="35" cy="34" r="1.6" fill="#4a2f6b" />
              <text x="30" y="58" text-anchor="middle" font-size="7" font-family="Mochiy Pop One, sans-serif" fill="#4a2f6b">22 ♡</text>
            </svg>
          </button>

          <!-- wax seal -->
          <div v-if="!opened" class="ti-let-sealwrap" :class="{ 'is-broken': phase !== 'closed' }">
            <button
              v-if="phase === 'closed'"
              ref="sealEl"
              class="ti-let-seal"
              :style="{ transform: `translate(-50%, -50%) scale(${1 + hold * 0.1}) rotate(${hold * 6 * Math.sin(hold * 40)}deg)` }"
              aria-label="กดค้างที่ตราประทับเพื่อเปิดจดหมาย"
              @pointerdown.prevent="holdStart"
              @pointerup="holdEnd"
              @pointercancel="holdEnd"
              @contextmenu.prevent
              @keydown.enter.prevent="openEnvelope"
            >
              <svg class="ti-let-ring" viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="46" fill="none" stroke="rgba(74,47,107,.18)" stroke-width="5" />
                <circle cx="50" cy="50" r="46" fill="none" stroke="#a78bfa" stroke-width="6" stroke-linecap="round" :stroke-dasharray="RING" :stroke-dashoffset="RING * (1 - hold)" transform="rotate(-90 50 50)" />
              </svg>
              <svg class="ti-let-wax" viewBox="0 0 80 80" aria-hidden="true">
                <path d="M40,5 C50,4 56,9 62,12 C70,16 76,24 75,34 C80,44 74,56 68,62 C60,72 50,76 40,75 C30,76 20,72 13,64 C5,56 3,44 6,34 C6,22 14,13 22,10 C28,7 34,5 40,5Z" fill="#e8396f" stroke="#4a2f6b" stroke-width="3.5" stroke-linejoin="round" />
                <circle cx="40" cy="40" r="25" fill="#f0527f" stroke="#c42a58" stroke-width="2.5" />
                <path d="M40,55 C26,46 25,36 30,32 C35,28 40,32 40,36 C40,32 45,28 50,32 C55,36 54,46 40,55Z" fill="#c42a58" />
                <path d="M40,53 C28,45 27,37 31,34 C35,31 40,34 40,38 C40,34 45,31 49,34 C53,37 52,45 40,53Z" fill="#ff8fb3" />
                <ellipse cx="24" cy="26" rx="6" ry="3" fill="#fff" opacity=".6" transform="rotate(-35 24 26)" />
              </svg>
            </button>
            <template v-else>
              <svg class="ti-let-piece is-l" viewBox="0 0 80 80" aria-hidden="true">
                <path d="M40,5 C50,4 56,9 62,12 C70,16 76,24 75,34 C80,44 74,56 68,62 C60,72 50,76 40,75 C30,76 20,72 13,64 C5,56 3,44 6,34 C6,22 14,13 22,10 C28,7 34,5 40,5Z" fill="#e8396f" stroke="#4a2f6b" stroke-width="3.5" stroke-linejoin="round" />
                <circle cx="40" cy="40" r="25" fill="#f0527f" stroke="#c42a58" stroke-width="2.5" />
                <path d="M40,53 C28,45 27,37 31,34 C35,31 40,34 40,38 C40,34 45,31 49,34 C53,37 52,45 40,53Z" fill="#ff8fb3" />
              </svg>
              <svg class="ti-let-piece is-r" viewBox="0 0 80 80" aria-hidden="true">
                <path d="M40,5 C50,4 56,9 62,12 C70,16 76,24 75,34 C80,44 74,56 68,62 C60,72 50,76 40,75 C30,76 20,72 13,64 C5,56 3,44 6,34 C6,22 14,13 22,10 C28,7 34,5 40,5Z" fill="#e8396f" stroke="#4a2f6b" stroke-width="3.5" stroke-linejoin="round" />
                <circle cx="40" cy="40" r="25" fill="#f0527f" stroke="#c42a58" stroke-width="2.5" />
                <path d="M40,53 C28,45 27,37 31,34 C35,31 40,34 40,38 C40,34 45,31 49,34 C53,37 52,45 40,53Z" fill="#ff8fb3" />
              </svg>
            </template>
          </div>
        </div>

        <p v-if="!opened" class="ti-let-instr" :class="{ 'is-hold': hold > 0 }">👆 กดค้างที่ตราประทับเพื่อเปิด</p>
        <div v-else class="ti-let-again">
          <button class="ti-btn is-sun" @click="readAgain">📖 อ่านอีกครั้ง</button>
        </div>
      </div>

      <!-- ============ reading ============ -->
      <div v-else key="read" class="ti-let-readview">
        <div class="ti-let-paperwrap">
          <span class="ti-let-tape is-a" aria-hidden="true" />
          <span class="ti-let-tape is-b" aria-hidden="true" />
          <div ref="paperEl" class="ti-let-paper" @click="skipTyping">
            <p class="ti-let-text">
              <template v-for="r in runs" :key="r.key">
                <span v-if="r.ink < 0">{{ r.text }}</span>
                <span
                  v-else
                  class="ti-let-ink"
                  :class="{ 'is-done': inkDone[r.ink] }"
                  :style="{ '--heat': heat(r.ink) }"
                  role="button"
                  tabindex="0"
                  :aria-label="inkDone[r.ink] ? 'ข้อความลับ' : 'ข้อความลับ (ถูหรือกดค้างเพื่อเผย)'"
                  @pointerdown.stop="inkDown(r.ink, $event)"
                  @pointermove="inkMove(r.ink, $event)"
                  @pointerup="inkUp"
                  @pointercancel="inkUp"
                  @keydown.enter.prevent="reveal(r.ink, $event.currentTarget as Element)"
                >{{ r.text }}</span>
              </template>
              <span v-if="!typingDone" class="ti-let-caret" />
            </p>
            <p v-if="typingDone" class="ti-let-from">{{ TITA.from }}</p>
          </div>
        </div>

        <p v-if="inkVisible && hiddenInk > 0" class="ti-let-hint">🔥 ถูตรงที่ว่างเพื่อเผยข้อความลับ</p>
        <p v-else-if="typingDone && INK_COUNT > 0" class="ti-let-hint is-ok">✨ เผยข้อความลับครบแล้ว!</p>
        <p v-else class="ti-let-hint">&nbsp;</p>

        <div class="ti-let-actions">
          <button v-if="typingDone" class="ti-btn" @click="openComposer">💌 เขียนตอบกลับ</button>
          <button class="ti-btn is-ghost is-sm" @click="closeEnvelope">📩 ปิดซอง</button>
        </div>
      </div>
    </Transition>

    <!-- reply bottom sheet -->
    <Transition name="ti-let-sheet-t">
      <div v-if="composer" class="ti-let-overlay" @click.self="composer = false">
        <div class="ti-card ti-let-composer" role="dialog" aria-label="เขียนตอบกลับ">
          <h3 class="ti-let-ctitle">💌 เขียนตอบกลับ</h3>
          <textarea v-model="reply" class="ti-let-ta" rows="4" maxlength="400" placeholder="พิมพ์คำตอบถึงเพื่อนคนนี้..." />
          <div class="ti-let-crow">
            <button class="ti-btn is-sm" :disabled="!reply.trim()" @click="sendLine">ส่งทาง LINE</button>
            <button v-if="canShare" class="ti-btn is-sm is-lav" :disabled="!reply.trim()" @click="shareReply">แชร์…</button>
            <button class="ti-btn is-sm is-ghost" @click="composer = false">ยกเลิก</button>
          </div>
          <small class="ti-let-cnote">ร่างข้อความถูกเก็บไว้ในเครื่องนี้เท่านั้น</small>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.ti-letter { width: 100%; max-width: 440px; display: flex; flex-direction: column; align-items: center; gap: clamp(4px, 1.2dvh, 10px); }
.ti-let-envview, .ti-let-readview { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 10px; }
.ti-let-view-enter-active, .ti-let-view-leave-active { transition: opacity .35s ease, transform .35s ease; }
.ti-let-view-enter-from { opacity: 0; transform: translateY(24px) scale(.8); }
.ti-let-view-leave-to { opacity: 0; transform: translateY(-20px) scale(1.06); }

/* envelope */
.ti-let-envview { padding-top: clamp(40px, 10dvh, 90px); }
.ti-let-env {
  position: relative; width: min(100%, 320px, 78dvh); aspect-ratio: 3 / 2; perspective: 900px;
  filter: drop-shadow(5px 6px 0 rgba(74, 47, 107, .35));
}
.ti-let-back, .ti-let-front { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.ti-let-back { z-index: 0; }
.ti-let-front { z-index: 3; pointer-events: none; }
.ti-let-sheet {
  position: absolute; left: 7%; right: 7%; top: 8%; height: 84%; z-index: 2;
  background: #fffdf6 repeating-linear-gradient(to bottom, transparent 0 15px, rgba(167, 139, 250, .35) 15px 16px);
  border: 3px solid var(--ink); border-radius: 6px; transition: transform .9s cubic-bezier(.3, 1.15, .4, 1);
  display: flex; align-items: flex-start; justify-content: center; padding-top: 8px;
}
.ti-let-sheet-heart { color: var(--pink); font-size: 20px; }
.is-up .ti-let-sheet { transform: translateY(-72%); }
.ti-let-flap {
  position: absolute; left: 0; top: 0; width: 100%; height: 58%; z-index: 4;
  transform-origin: 50% 0; transform-style: preserve-3d;
  transition: transform .75s ease-in-out, z-index 0s .35s;
}
.ti-let-flap svg { position: absolute; inset: 0; width: 100%; height: 100%; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
.ti-let-flap-back { transform: rotateX(180deg); }
.is-open .ti-let-flap { transform: rotateX(180deg); z-index: 1; }

.ti-let-stamp {
  position: absolute; right: 4%; top: 6%; width: 17%; z-index: 7; padding: 0; border: 0; background: none; cursor: pointer;
  transform: rotate(7deg); filter: drop-shadow(2px 2px 0 rgba(74, 47, 107, .35)); -webkit-tap-highlight-color: transparent;
}
.ti-let-stamp svg { width: 100%; display: block; }
.ti-let-stamp.is-wig { animation: ti-let-stampwig .6s ease-in-out; }
@keyframes ti-let-stampwig {
  0%, 100% { transform: rotate(7deg) scale(1); }
  25% { transform: rotate(-9deg) scale(1.15); }
  55% { transform: rotate(14deg) scale(1.1); }
  80% { transform: rotate(3deg); }
}

.ti-let-sealwrap { position: absolute; left: 50%; top: 57%; width: 26%; aspect-ratio: 1; z-index: 8; transform: translate(-50%, -50%); }
.ti-let-seal {
  position: absolute; left: 50%; top: 50%; width: 100%; height: 100%; padding: 0; border: 0; background: none; cursor: pointer;
  touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent;
  animation: ti-let-sealpulse 1.8s ease-in-out infinite;
}
@keyframes ti-let-sealpulse { 50% { filter: drop-shadow(0 0 8px rgba(236, 72, 153, .7)); } }
.ti-let-ring { position: absolute; inset: -8%; width: 116%; height: 116%; pointer-events: none; }
.ti-let-wax { position: absolute; inset: 8%; width: 84%; height: 84%; pointer-events: none; filter: drop-shadow(2px 3px 0 rgba(74, 47, 107, .4)); }
.ti-let-piece { position: absolute; inset: 8%; width: 84%; height: 84%; pointer-events: none; }
.ti-let-piece.is-l { clip-path: polygon(0 0, 55% 0, 45% 30%, 58% 55%, 46% 80%, 52% 100%, 0 100%); animation: ti-let-fall-l 1s ease-in forwards; }
.ti-let-piece.is-r { clip-path: polygon(55% 0, 100% 0, 100% 100%, 52% 100%, 46% 80%, 58% 55%, 45% 30%); animation: ti-let-fall-r 1s ease-in forwards; }
@keyframes ti-let-fall-l {
  0% { transform: translate(0, 0) rotate(0); opacity: 1; }
  100% { transform: translate(-30px, 160px) rotate(-40deg); opacity: 0; }
}
@keyframes ti-let-fall-r {
  0% { transform: translate(0, 0) rotate(0); opacity: 1; }
  100% { transform: translate(34px, 180px) rotate(45deg); opacity: 0; }
}

.ti-let-instr { margin: 4px 0 0; font: 500 15px 'Mitr', sans-serif; color: var(--ink); animation: ti-let-bob 1.4s ease-in-out infinite; }
.ti-let-instr.is-hold { animation: none; color: var(--pink-deep); }
@keyframes ti-let-bob { 50% { transform: translateY(-4px); } }
.ti-let-again { margin-top: 6px; }

/* reading */
.ti-let-paperwrap {
  position: relative; width: 100%; transform: rotate(-.6deg); border: 3px solid var(--ink); border-radius: 8px;
  background: #fffdf6; box-shadow: 5px 5px 0 var(--ink);
}
.ti-let-paper {
  max-height: min(56dvh, 420px); overflow-y: auto; overscroll-behavior: contain; padding: 18px 16px 12px 20px; border-radius: 6px;
  background: repeating-linear-gradient(to bottom, transparent 0 25px, rgba(167, 139, 250, .3) 25px 26px) #fffdf6;
  background-attachment: local; line-height: 26px; font-size: 15px; color: var(--ink); -webkit-overflow-scrolling: touch;
}
.ti-let-text { margin: 0; white-space: pre-wrap; word-break: break-word; }
.ti-let-caret { display: inline-block; width: 2px; height: 1.1em; margin-left: 1px; vertical-align: text-bottom; background: var(--pink-deep); animation: ti-let-caret .7s steps(1) infinite; }
@keyframes ti-let-caret { 50% { opacity: 0; } }
.ti-let-from { margin: 6px 0 0; text-align: right; font: 400 15px 'Mochiy Pop One', sans-serif; color: var(--pink-deep); animation: ti-let-fadein .6s both; }
@keyframes ti-let-fadein { from { opacity: 0; transform: translateY(6px); } }
.ti-let-tape { position: absolute; width: 64px; height: 22px; z-index: 3; opacity: .92; border: 2px solid rgba(74, 47, 107, .35); pointer-events: none; }
.ti-let-tape.is-a { left: -18px; top: -6px; transform: rotate(-38deg); background: repeating-linear-gradient(45deg, #ffd6ec 0 6px, #fff 6px 12px); }
.ti-let-tape.is-b { right: -18px; bottom: -6px; transform: rotate(-38deg); background: repeating-linear-gradient(45deg, #bfe6ff 0 6px, #fff 6px 12px); }

.ti-let-ink {
  --heat: 0; position: relative; display: inline-block; max-width: 100%; touch-action: none; cursor: grab;
  user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; outline: none; padding: 0 2px; border-radius: 4px;
  color: rgb(180 83 9 / calc(var(--heat) * 1)); text-shadow: 0 0 calc(var(--heat) * 9px) rgb(255 160 40 / calc(var(--heat) * .9));
  border-bottom: 2px dotted rgb(167 139 250 / calc(.9 - var(--heat) * .9));
  background: radial-gradient(circle at 50% 60%, rgb(255 190 90 / calc(var(--heat) * .35)), transparent 75%);
  animation: ti-let-shimmer 1.6s ease-in-out infinite;
}
.ti-let-ink::before { content: '✦'; position: absolute; left: 50%; top: -9px; transform: translateX(-50%); font-size: 10px; line-height: 1; color: var(--lav); opacity: calc(1 - var(--heat)); }
.ti-let-ink:focus-visible { box-shadow: 0 0 0 2px var(--lav); }
.ti-let-ink.is-done { animation: ti-let-glow .9s ease-out; color: #b4530a; cursor: default; touch-action: auto; }
@keyframes ti-let-shimmer { 50% { background-color: rgba(167, 139, 250, .14); } }
@keyframes ti-let-glow {
  0% { text-shadow: 0 0 2px #ffb347; transform: scale(1); }
  35% { text-shadow: 0 0 16px #ffb347, 0 0 28px #ff9f43; transform: scale(1.12); }
  100% { text-shadow: 0 0 9px rgb(255 160 40 / .9); transform: scale(1); }
}
.ti-let-hint { margin: 0; min-height: 20px; font: 500 13px 'Mitr', sans-serif; color: #c2570c; text-align: center; }
.ti-let-hint.is-ok { color: var(--ink); opacity: .75; }
.ti-let-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }

/* composer */
.ti-let-overlay { position: fixed; inset: 0; z-index: 70; display: flex; align-items: flex-end; justify-content: center; background: rgba(74, 47, 107, .45); }
.ti-let-composer {
  width: min(100%, 440px); box-sizing: border-box; border-radius: 22px 22px 0 0; padding: 14px 16px calc(16px + env(safe-area-inset-bottom));
  display: flex; flex-direction: column; gap: 10px;
}
.ti-let-ctitle { margin: 0; font: 500 17px 'Mitr', sans-serif; color: var(--ink); }
.ti-let-ta {
  width: 100%; box-sizing: border-box; resize: none; border: 2px dashed var(--lav); border-radius: 12px; padding: 10px 12px;
  background: var(--cream); font: 400 15px 'Krub', sans-serif; color: var(--ink); outline: none;
}
.ti-let-ta:focus { border-color: var(--pink-deep); }
.ti-let-crow { display: flex; flex-wrap: wrap; gap: 8px; }
.ti-let-cnote { font-size: 11px; color: var(--ink); opacity: .6; }
.ti-let-sheet-t-enter-active, .ti-let-sheet-t-leave-active { transition: opacity .25s ease; }
.ti-let-sheet-t-enter-active .ti-let-composer, .ti-let-sheet-t-leave-active .ti-let-composer { transition: transform .3s cubic-bezier(.3, 1, .4, 1); }
.ti-let-sheet-t-enter-from, .ti-let-sheet-t-leave-to { opacity: 0; }
.ti-let-sheet-t-enter-from .ti-let-composer, .ti-let-sheet-t-leave-to .ti-let-composer { transform: translateY(100%); }

@media (max-height: 640px) {
  .ti-let-paper { max-height: 46dvh; }
  .ti-let-envview { padding-top: 34px; }
}
@media (prefers-reduced-motion: reduce) {
  .ti-let-seal, .ti-let-instr, .ti-let-ink, .ti-let-caret { animation: none; }
  .ti-let-sheet, .ti-let-flap { transition-duration: .01s; }
}
</style>
