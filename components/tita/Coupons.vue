<script setup lang="ts">

defineProps<{ active?: boolean }>()

const t = useTita()
const TITA = useTitaContent()
const coupons = TITA.coupons

const used = t.persist<Record<number, string>>('coupons', {} as Record<number, string>)
const cur = ref(0)
const confirming = ref(false)
const slamIdx = ref(-1)
const scroller = ref<HTMLElement | null>(null)
const slideEls = ref<HTMLElement[]>([])
const holding = ref(false)

const usedCount = computed(() => Object.keys(used.value).length)
const curUsed = computed(() => !!used.value[cur.value])

let scrollRaf = 0
let holdTimer: ReturnType<typeof setTimeout> | null = null
let slamTimer: ReturnType<typeof setTimeout> | null = null

const serial = (i: number) => `No. ${String(i + 1).padStart(3, '0')}`

function fmtDate(iso: string | undefined) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })
}

function trackCurrent() {
  scrollRaf = 0
  const sc = scroller.value
  if (!sc) return
  const mid = sc.scrollLeft + sc.clientWidth / 2
  let best = 0
  let bd = Infinity
  slideEls.value.forEach((el, i) => {
    if (!el) return
    const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid)
    if (d < bd) { bd = d; best = i }
  })
  if (best !== cur.value) {
    cur.value = best
    t.sfx('blip')
  }
}
function onScroll() {
  if (!scrollRaf) scrollRaf = requestAnimationFrame(trackCurrent)
}
function goTo(i: number) {
  const sc = scroller.value
  const el = slideEls.value[i]
  if (!sc || !el) return
  sc.scrollTo({ left: el.offsetLeft + el.offsetWidth / 2 - sc.clientWidth / 2, behavior: 'smooth' })
}
function step(d: number) {
  t.sfx('flip')
  goTo(Math.max(0, Math.min(coupons.length - 1, cur.value + d)))
}

function askUse() {
  if (curUsed.value) return
  t.sfx('tap')
  confirming.value = true
}
function confirmUse() {
  const i = cur.value
  confirming.value = false
  if (used.value[i]) return
  used.value = { ...used.value, [i]: new Date().toISOString() }
  slamIdx.value = i
  if (slamTimer) clearTimeout(slamTimer)
  slamTimer = setTimeout(() => {
    t.sfx('stamp')
    t.buzz([20, 60])
    t.burstAt(slideEls.value[i], 40)
    t.complete('coupon')
  }, 260)
}

function holdStart() {
  holding.value = true
  if (holdTimer) clearTimeout(holdTimer)
  holdTimer = setTimeout(() => {
    holding.value = false
    used.value = {}
    slamIdx.value = -1
    t.sfx('whoosh')
    t.toast('รีเซ็ตคูปองแล้ว', '↺')
  }, 1500)
}
function holdEnd() {
  holding.value = false
  if (holdTimer) clearTimeout(holdTimer)
  holdTimer = null
}

onBeforeUnmount(() => {
  if (scrollRaf) cancelAnimationFrame(scrollRaf)
  if (holdTimer) clearTimeout(holdTimer)
  if (slamTimer) clearTimeout(slamTimer)
})
</script>

<template>
  <div class="ti-coupons">
    <header class="ti-head">
      <span class="ti-ep">EP.11</span>
      <h2 class="ti-title">
        สมุดคูปองของขวัญ
      </h2>
      <p class="ti-sub">
        ของจริงนะ! ยื่นหน้าจอนี้ให้เพื่อนดูเพื่อใช้สิทธิ์
      </p>
    </header>

    <div class="ti-coupons-bar">
      <span class="ti-chip">🎟️ ใช้ไปแล้ว {{ usedCount }}/{{ coupons.length }}</span>
    </div>

    <div class="ti-coupons-wrap">
      <button class="ti-icon-btn ti-coupons-nav is-l" aria-label="คูปองก่อนหน้า" :disabled="cur === 0" @click="step(-1)">
        ‹
      </button>
      <div ref="scroller" class="ti-coupons-scroll" @scroll.passive="onScroll">
        <div
          v-for="(c, i) in coupons"
          :key="i"
          :ref="(el) => { if (el) slideEls[i] = el as HTMLElement }"
          class="ti-coupons-slide"
          :class="{ 'is-cur': i === cur }"
        >
          <div class="ti-coupons-tkt">
            <div class="ti-coupons-in" :class="{ 'is-used': !!used[i] }" :style="{ background: c.color }">
              <div class="ti-coupons-body">
                <span class="ti-coupons-top">GIFT COUPON</span>
                <div class="ti-coupons-icon">
                  {{ c.icon }}
                </div>
                <h3 class="ti-coupons-name">
                  {{ c.title }}
                </h3>
                <p class="ti-coupons-desc">
                  {{ c.desc }}
                </p>
                <span class="ti-coupons-exp">หมดอายุ: ไม่มีวันหมด ♾️</span>
              </div>
              <div class="ti-coupons-stub">
                <span class="ti-coupons-no ti-jp">{{ serial(i) }}</span>
                <span class="ti-coupons-bar-code" aria-hidden="true" />
              </div>
            </div>
          </div>

          <div v-if="used[i]" class="ti-coupons-used" :class="{ 'is-slam': slamIdx === i }">
            <svg class="ti-coupons-hanko" viewBox="0 0 120 120" aria-label="ใช้แล้ว">
              <g fill="none" stroke="#d63d3d" stroke-linecap="round">
                <circle cx="60" cy="60" r="50" stroke-width="5" />
                <circle cx="60" cy="60" r="42" stroke-width="2" />
              </g>
              <text x="60" y="63" text-anchor="middle" font-size="26" font-family="'Mochiy Pop One', serif" fill="#d63d3d">使用済</text>
              <path d="M24 74 H96" stroke="#d63d3d" stroke-width="2" />
              <text x="60" y="92" text-anchor="middle" font-size="13" font-family="'Mochiy Pop One', sans-serif" letter-spacing="2" fill="#d63d3d">USED</text>
              <g fill="#d63d3d" opacity=".75">
                <circle cx="108" cy="30" r="3" /><circle cx="114" cy="42" r="1.8" /><circle cx="14" cy="96" r="3.4" /><circle cx="8" cy="84" r="1.6" /><circle cx="96" cy="110" r="2.2" />
              </g>
            </svg>
            <span class="ti-coupons-date">ใช้เมื่อ {{ fmtDate(used[i]) }}</span>
          </div>
        </div>
      </div>
      <button class="ti-icon-btn ti-coupons-nav is-r" aria-label="คูปองถัดไป" :disabled="cur === coupons.length - 1" @click="step(1)">
        ›
      </button>
    </div>

    <div class="ti-coupons-dots" aria-hidden="true">
      <i v-for="(c, i) in coupons" :key="i" :class="{ 'is-cur': i === cur, 'is-used': !!used[i] }" />
    </div>

    <button class="ti-btn is-block ti-coupons-use" :disabled="curUsed" @click="askUse">
      {{ curUsed ? 'ใช้คูปองใบนี้แล้ว ✓' : 'ใช้คูปองนี้' }}
    </button>

    <button
      class="ti-coupons-reset"
      :class="{ 'is-hold': holding }"
      aria-label="กดค้าง 1.5 วินาทีเพื่อรีเซ็ตคูปองทั้งหมด (ทดสอบ)"
      @pointerdown="holdStart"
      @pointerup="holdEnd"
      @pointerleave="holdEnd"
      @pointercancel="holdEnd"
      @contextmenu.prevent
    >
      ↺ รีเซ็ต (ทดสอบ)
    </button>

    <!-- confirm sheet -->
    <div v-if="confirming" class="ti-coupons-ov" role="dialog" aria-label="ยืนยันการใช้คูปอง" @click.self="confirming = false">
      <div class="ti-coupons-sheet ti-card">
        <div class="ti-coupons-sheet-ic">
          {{ coupons[cur]?.icon }}
        </div>
        <h3>{{ coupons[cur]?.title }}</h3>
        <p>ใช้ตอนนี้เลยไหม? ยื่นหน้าจอนี้ให้เพื่อนดูได้เลย</p>
        <div class="ti-coupons-sheet-btns">
          <button class="ti-btn" @click="confirmUse">
            ใช้เลย!
          </button>
          <button class="ti-btn is-ghost" @click="t.sfx('tap'); confirming = false">
            ยังก่อน
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ti-coupons {
  width: 100%;
  max-width: 440px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.ti-coupons-bar { display: flex; justify-content: center; }
.ti-coupons-wrap { position: relative; width: calc(100% + 44px); margin: 0 -22px; }
.ti-coupons-scroll {
  position: relative;
  display: flex;
  gap: 10px;
  padding: 8px 12% 14px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  touch-action: pan-x pan-y;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
}
.ti-coupons-scroll::-webkit-scrollbar { display: none; }
.ti-coupons-slide {
  position: relative;
  flex: 0 0 100%;
  scroll-snap-align: center;
  scroll-snap-stop: always;
  transform: scale(.93);
  opacity: .8;
  transition: transform .3s, opacity .3s;
}
.ti-coupons-slide.is-cur { transform: scale(1); opacity: 1; }

/* ticket: outline via drop-shadow so the notches keep their ink edge */
.ti-coupons-tkt {
  --stub: 58px;
  filter:
    drop-shadow(2.5px 0 0 var(--ink)) drop-shadow(-2.5px 0 0 var(--ink))
    drop-shadow(0 2.5px 0 var(--ink)) drop-shadow(0 -2.5px 0 var(--ink))
    drop-shadow(5px 6px 0 rgba(74, 47, 107, .4));
}
.ti-coupons-in {
  display: grid;
  grid-template-columns: 1fr var(--stub);
  height: clamp(240px, 42dvh, 310px);
  border-radius: 14px;
  -webkit-mask:
    radial-gradient(circle 10px at calc(100% - var(--stub)) 0, #0000 98%, #000),
    radial-gradient(circle 10px at calc(100% - var(--stub)) 100%, #0000 98%, #000);
  -webkit-mask-composite: source-in;
  mask:
    radial-gradient(circle 10px at calc(100% - var(--stub)) 0, #0000 98%, #000),
    radial-gradient(circle 10px at calc(100% - var(--stub)) 100%, #0000 98%, #000);
  mask-composite: intersect;
  transition: opacity .4s, filter .4s;
}
.ti-coupons-in.is-used { opacity: .72; filter: saturate(.6); }
.ti-coupons-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 12px 10px;
  text-align: center;
  min-width: 0;
}
.ti-coupons-top { font-family: 'Mochiy Pop One', sans-serif; font-size: 10px; letter-spacing: 2px; color: var(--ink); opacity: .6; }
.ti-coupons-icon { font-size: clamp(42px, 7dvh, 56px); line-height: 1; filter: drop-shadow(2px 3px 0 rgba(74, 47, 107, .25)); }
.ti-coupons-name { margin: 0; font-family: 'Mitr', sans-serif; font-weight: 500; font-size: 18px; line-height: 1.25; color: var(--ink); }
.ti-coupons-desc { margin: 0; font-size: 12.5px; line-height: 1.35; color: var(--ink); opacity: .85; }
.ti-coupons-exp { margin-top: 2px; font-size: 11px; font-weight: 600; color: var(--ink); background: rgba(255, 255, 255, .65); border: 2px solid var(--ink); border-radius: 999px; padding: 1px 8px; }
.ti-coupons-stub {
  border-left: 2.5px dashed var(--ink);
  background: rgba(255, 255, 255, .35);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 16px 0;
}
.ti-coupons-no { writing-mode: vertical-rl; font-size: 13px; letter-spacing: 2px; color: var(--ink); }
.ti-coupons-bar-code {
  width: 26px;
  height: 90px;
  background: repeating-linear-gradient(180deg, var(--ink) 0 2px, transparent 2px 4px, var(--ink) 4px 5px, transparent 5px 8px, var(--ink) 8px 11px, transparent 11px 12px);
  border-radius: 2px;
}

/* used stamp */
.ti-coupons-used {
  position: absolute;
  inset: 0;
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ti-coupons-hanko {
  width: 128px;
  height: 128px;
  transform: rotate(-14deg);
  opacity: .92;
  mix-blend-mode: multiply;
  filter: drop-shadow(0 0 1px rgba(214, 61, 61, .6));
}
.ti-coupons-used.is-slam .ti-coupons-hanko { animation: ti-coupons-slam .5s cubic-bezier(.2, 1.4, .4, 1) both; }
.ti-coupons-date {
  position: absolute;
  bottom: 22px;
  left: 14px;
  font-size: 11px;
  font-weight: 700;
  color: #d63d3d;
  border: 2px solid #d63d3d;
  border-radius: 6px;
  padding: 1px 6px;
  transform: rotate(-4deg);
  background: rgba(255, 255, 255, .6);
}

.ti-coupons-nav { position: absolute; top: 45%; z-index: 5; width: 38px; height: 38px; font-size: 26px; line-height: 1; padding-bottom: 3px; }
.ti-coupons-nav.is-l { left: 6px; }
.ti-coupons-nav.is-r { right: 6px; }
.ti-coupons-nav:disabled { opacity: .35; }

.ti-coupons-dots { display: flex; gap: 6px; }
.ti-coupons-dots i { width: 9px; height: 9px; border-radius: 50%; border: 2px solid var(--ink); background: #fff; transition: transform .2s, background .2s; }
.ti-coupons-dots i.is-used { background: var(--mint); }
.ti-coupons-dots i.is-cur { transform: scale(1.35); background: var(--pink); }
.ti-coupons-dots i.is-cur.is-used { background: var(--mint); }
.ti-coupons-use { font-size: 18px; min-height: 46px; }

.ti-coupons-reset {
  position: relative;
  border: 0;
  background: none;
  font: inherit;
  font-size: 11px;
  color: var(--ink);
  opacity: .4;
  padding: 6px 12px;
  min-height: 28px;
  user-select: none;
  -webkit-user-select: none;
  touch-action: manipulation;
}
.ti-coupons-reset.is-hold { opacity: 1; animation: ti-coupons-hold 1.5s linear; }

.ti-coupons-ov {
  position: fixed;
  inset: 0;
  z-index: 70;
  background: rgba(40, 20, 64, .55);
  backdrop-filter: blur(3px);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 16px;
  animation: ti-coupons-fade .25s ease both;
}
.ti-coupons-sheet {
  width: min(100%, 380px);
  margin-bottom: max(16px, env(safe-area-inset-bottom));
  padding: 18px 16px 16px;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  animation: ti-coupons-up .35s cubic-bezier(.2, 1.1, .4, 1) both;
}
.ti-coupons-sheet-ic { font-size: 40px; line-height: 1; }
.ti-coupons-sheet h3 { margin: 0; font-family: 'Mitr', sans-serif; font-weight: 500; font-size: 18px; color: var(--ink); }
.ti-coupons-sheet p { margin: 0 0 6px; font-size: 14.5px; color: var(--ink); }
.ti-coupons-sheet-btns { display: flex; gap: 10px; width: 100%; }
.ti-coupons-sheet-btns .ti-btn { flex: 1; }

@keyframes ti-coupons-slam {
  0% { transform: scale(2.5) rotate(-30deg); opacity: 0; }
  60% { transform: scale(.9) rotate(-12deg); opacity: 1; }
  80% { transform: scale(1.06) rotate(-15deg); }
  100% { transform: scale(1) rotate(-14deg); opacity: .92; }
}
@keyframes ti-coupons-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes ti-coupons-up { from { transform: translateY(40px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
@keyframes ti-coupons-hold {
  from { transform: scale(1); }
  to { transform: scale(1.25); }
}

@media (max-height: 640px) {
  .ti-coupons { gap: 4px; }
  .ti-coupons-in { height: clamp(220px, 40dvh, 260px); }
  .ti-coupons-use { min-height: 42px; font-size: 16px; }
  .ti-coupons-reset { min-height: 22px; padding: 2px 12px; }
}
@media (prefers-reduced-motion: reduce) {
  .ti-coupons-slide, .ti-coupons-in { transition: none; }
  .ti-coupons-used.is-slam .ti-coupons-hanko { animation-duration: .01s; }
}
</style>
