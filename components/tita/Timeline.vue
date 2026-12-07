<script setup lang="ts">

const props = defineProps<{ active?: boolean }>()
const t = useTita()
const TITA = useTitaContent()

const items = TITA.timeline
const n = items.length

const seen = t.persist('timelineSeen', [] as number[])
const idx = ref(0)
const moved = ref(false)
const track = ref<HTMLElement | null>(null)
const slides = ref<HTMLElement[]>([])

const ROT = [-3, 2.5, -1.5, 3, -2.5]
const SKY = [
  ['#ffd6ec', '#e3d4ff'],
  ['#d6ecff', '#e3d4ff'],
  ['#fff2c2', '#ffd6ec'],
  ['#d4f5e4', '#d6ecff'],
  ['#ffe0cc', '#ffd6ec'],
]
const rot = (i: number) => ROT[i % ROT.length]!
const sky = (i: number) => SKY[i % SKY.length]!
// deterministic scenery bits
const cloudX = (i: number) => 20 + ((i * 37) % 60)
const hillY = (i: number) => 112 + ((i * 7) % 10)

function markSeen() {
  if (!props.active) return
  if (!seen.value.includes(idx.value)) seen.value = [...seen.value, idx.value]
}
watch(() => seen.value.length, (len) => {
  if (len >= n) t.complete('timeline')
})
watch(() => props.active, (a) => {
  if (a) markSeen()
})

function onIdx(i: number) {
  if (i === idx.value) return
  idx.value = i
  moved.value = true
  t.sfx('flip')
  t.buzz(8)
  markSeen()
}

let io: IntersectionObserver | null = null
onMounted(() => {
  const root = track.value
  if (!root || !('IntersectionObserver' in window)) return
  io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        const i = Number((e.target as HTMLElement).dataset.i)
        if (!Number.isNaN(i)) onIdx(i)
      }
    }
  }, { root, threshold: 0.6 })
  slides.value.forEach(el => io!.observe(el))
  markSeen()
})
onBeforeUnmount(() => {
  io?.disconnect()
  io = null
})

function goTo(i: number) {
  const el = track.value
  if (!el) return
  const k = Math.max(0, Math.min(n - 1, i))
  t.sfx('tap')
  el.scrollTo({ left: k * el.clientWidth, behavior: 'smooth' })
}
</script>

<template>
  <div class="ti-tl">
    <header class="ti-head">
      <span class="ti-ep">EP.5</span>
      <h2 class="ti-title">ย้อนดูความทรงจำ</h2>
      <p class="ti-sub">แตะปีหรือปัดเพื่อเดินทางข้ามเวลา</p>
    </header>

    <!-- year track -->
    <div class="ti-tl-track" role="tablist" aria-label="ไทม์ไลน์">
      <div class="ti-tl-line" aria-hidden="true" />
      <span class="ti-tl-paw" :style="{ '--ti-tl-p': n > 1 ? idx / (n - 1) : 0 }" aria-hidden="true">🐾</span>
      <div class="ti-tl-nodes">
        <button
          v-for="(m, i) in items"
          :key="m.year"
          class="ti-tl-node"
          :class="{ 'is-cur': i === idx, 'is-seen': seen.includes(i) }"
          type="button"
          role="tab"
          :aria-selected="i === idx"
          :aria-label="`ปี ${m.year}`"
          @click="goTo(i)"
        >
          <span class="ti-tl-dot" />
          <span class="ti-tl-yr ti-jp">{{ m.year }}</span>
        </button>
      </div>
    </div>

    <!-- carousel -->
    <div class="ti-tl-stage">
      <div class="ti-tl-film is-top" aria-hidden="true" />
      <div ref="track" class="ti-tl-carousel">
        <article
          v-for="(m, i) in items"
          :key="m.year"
          :ref="(el) => { if (el) slides[i] = el as HTMLElement }"
          class="ti-tl-slide"
          :class="{ 'is-on': i === idx }"
          :data-i="i"
        >
          <figure class="ti-tl-polaroid" :style="{ '--ti-tl-rot': `${rot(i)}deg` }">
            <span class="ti-tl-tape" aria-hidden="true" />
            <div class="ti-tl-photo">
              <img v-if="m.src" class="ti-tl-img" :src="m.src" :alt="m.title" draggable="false">
              <svg
                v-else
                class="ti-tl-img"
                viewBox="0 0 200 150"
                preserveAspectRatio="xMidYMid slice"
                role="img"
                :aria-label="`ภาพจำลอง ${m.year}`"
              >
                <defs>
                  <linearGradient :id="`ti-tl-g${i}`" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" :stop-color="sky(i)[0]" />
                    <stop offset="1" :stop-color="sky(i)[1]" />
                  </linearGradient>
                </defs>
                <rect width="200" height="150" :fill="`url(#ti-tl-g${i})`" />
                <circle :cx="40 + (i % 3) * 50" cy="30" r="14" fill="#fff6c9" stroke="#4a2f6b" stroke-width="2.5" />
                <g fill="#fff" stroke="#4a2f6b" stroke-width="2.5" stroke-linejoin="round">
                  <path :transform="`translate(${cloudX(i)} 20)`" d="M0 14 q-2-10 9-9 q4-9 15-3 q10-2 11 8 q8 1 5 8 H5 q-7-1-5-4z" />
                </g>
                <path :d="`M-5 ${hillY(i)} Q50 ${hillY(i) - 34} 100 ${hillY(i) - 6} T205 ${hillY(i) - 14} V155 H-5z`" fill="#b9e8cf" stroke="#4a2f6b" stroke-width="2.5" stroke-linejoin="round" />
                <path :d="`M-5 ${hillY(i) + 22} Q60 ${hillY(i) - 4} 130 ${hillY(i) + 16} T205 ${hillY(i) + 8} V155 H-5z`" fill="#8fe3c4" stroke="#4a2f6b" stroke-width="2.5" stroke-linejoin="round" />
                <text x="100" y="86" text-anchor="middle" font-size="46">{{ m.emoji }}</text>
                <ellipse cx="62" cy="56" rx="8" ry="3" fill="#fff" opacity="0.7" transform="rotate(-20 62 56)" />
                <text x="100" y="140" text-anchor="middle" font-size="12" font-family="'Mochiy Pop One', sans-serif" fill="#4a2f6b" letter-spacing="2">PHOTO {{ m.year }}</text>
              </svg>
            </div>
            <figcaption class="ti-tl-polcap ti-jp">
              {{ m.year }}
            </figcaption>
          </figure>
          <div class="ti-tl-cap">
            <h3 class="ti-tl-ttl">
              {{ m.title }}
            </h3>
            <p class="ti-tl-txt">
              {{ m.text }}
            </p>
            <span v-if="i === n - 1" class="ti-tl-tbc ti-jp">To be continued…</span>
          </div>
        </article>
      </div>
      <div class="ti-tl-film is-bot" aria-hidden="true" />

      <button
        class="ti-icon-btn ti-tl-arrow is-prev"
        type="button"
        aria-label="ความทรงจำก่อนหน้า"
        :disabled="idx === 0"
        @click="goTo(idx - 1)"
      >
        ‹
      </button>
      <button
        class="ti-icon-btn ti-tl-arrow is-next"
        type="button"
        aria-label="ความทรงจำถัดไป"
        :disabled="idx === n - 1"
        @click="goTo(idx + 1)"
      >
        ›
      </button>
    </div>

    <p class="ti-tl-hint" :class="{ 'is-hidden': moved }">
      ปัดซ้าย-ขวาเพื่อย้อนเวลา ⇆
    </p>
  </div>
</template>

<style scoped>
.ti-tl {
  width: 100%;
  max-width: 440px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

/* track */
.ti-tl-track {
  position: relative;
  width: 100%;
  padding: 22px 0 0;
}
.ti-tl-line {
  position: absolute;
  left: 16px;
  right: 16px;
  top: 38px;
  border-top: 3px dashed var(--ink);
  opacity: 0.7;
}
.ti-tl-nodes {
  position: relative;
  display: flex;
  justify-content: space-between;
}
.ti-tl-node {
  width: 32px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 0;
  min-height: 44px;
  background: none;
  border: 0;
  cursor: pointer;
  color: var(--ink);
}
.ti-tl-dot {
  width: 16px;
  height: 16px;
  margin-top: 8px;
  border-radius: 50%;
  background: #fff;
  border: 3px solid var(--ink);
  transition: transform 0.3s cubic-bezier(0.3, 1.5, 0.5, 1), background 0.2s;
}
.ti-tl-node.is-seen .ti-tl-dot { background: var(--mint); }
.ti-tl-node.is-cur .ti-tl-dot {
  background: var(--pink);
  transform: scale(1.6);
  box-shadow: 0 0 0 3px #fff, 0 0 0 5px var(--pink);
}
.ti-tl-yr {
  font-size: 10px;
  opacity: 0.7;
  margin-top: 2px;
}
.ti-tl-node.is-cur .ti-tl-yr {
  opacity: 1;
  color: var(--pink-deep);
  font-size: 11px;
}
.ti-tl-paw {
  position: absolute;
  top: 0;
  left: calc(16px + (100% - 32px) * var(--ti-tl-p, 0));
  font-size: 18px;
  line-height: 1;
  transform: translateX(-50%);
  transition: left 0.45s cubic-bezier(0.3, 1.3, 0.5, 1);
  animation: ti-tl-paw 1.6s ease-in-out infinite;
}
@keyframes ti-tl-paw {
  50% { margin-top: -3px; }
}

/* stage */
.ti-tl-stage {
  position: relative;
  width: 100%;
  background: #3c2757;
  border: 3px solid var(--ink);
  border-radius: 14px;
  box-shadow: 4px 5px 0 rgba(74, 47, 107, 0.35);
  overflow: hidden;
}
.ti-tl-film {
  height: 14px;
  background:
    radial-gradient(circle, #fff8fc 0 3px, transparent 3.5px) 0 50% / 18px 14px repeat-x,
    #3c2757;
  opacity: 0.95;
}
.ti-tl-carousel {
  display: flex;
  overflow-x: auto;
  overflow-y: hidden;
  scroll-snap-type: x mandatory;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  height: min(46dvh, 340px);
  background: linear-gradient(#fff4fb, #f1eaff);
}
.ti-tl-carousel::-webkit-scrollbar { display: none; }
.ti-tl-slide {
  flex: 0 0 100%;
  min-width: 0;
  height: 100%;
  scroll-snap-align: center;
  scroll-snap-stop: always;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 6px 46px;
  text-align: center;
}
.ti-tl-polaroid {
  position: relative;
  width: min(100%, 200px);
  margin: 0;
  padding: 8px 8px 6px;
  background: #fff;
  border: 3px solid var(--ink);
  border-radius: 6px;
  box-shadow: 4px 5px 0 rgba(74, 47, 107, 0.3);
  transform: rotate(var(--ti-tl-rot, 0deg));
  transition: transform 0.5s cubic-bezier(0.3, 1.3, 0.5, 1);
}
.ti-tl-slide.is-on .ti-tl-polaroid {
  transform: rotate(var(--ti-tl-rot, 0deg)) scale(1.03);
}
.ti-tl-tape {
  position: absolute;
  top: -11px;
  left: 50%;
  width: 54px;
  height: 18px;
  background: rgba(255, 209, 102, 0.8);
  border: 2px solid rgba(74, 47, 107, 0.4);
  transform: translateX(-50%) rotate(-4deg);
}
.ti-tl-photo {
  position: relative;
  height: clamp(100px, 19dvh, 142px);
  overflow: hidden;
  border: 2.5px solid var(--ink);
  border-radius: 3px;
  background: #e9e0ff;
}
.ti-tl-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform-origin: 30% 40%;
}
.ti-tl-slide.is-on .ti-tl-img {
  animation: ti-tl-kb 7s ease-in-out infinite alternate;
}
@keyframes ti-tl-kb {
  from { transform: scale(1); }
  to { transform: scale(1.12) translate(-2%, -1%); }
}
.ti-tl-polcap {
  padding-top: 4px;
  font-size: 18px;
  color: var(--pink-deep);
  line-height: 1.1;
}
.ti-tl-cap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  min-height: 0;
}
.ti-tl-ttl {
  margin: 0;
  font-family: 'Mitr', sans-serif;
  font-weight: 500;
  font-size: 14px;
  line-height: 1.25;
  color: var(--ink);
}
.ti-tl-txt {
  margin: 0;
  font-size: 12px;
  line-height: 1.35;
  color: var(--ink);
  opacity: 0.85;
}
.ti-tl-tbc {
  margin-top: 2px;
  padding: 2px 12px;
  font-size: 12px;
  color: #fff;
  background: var(--lav);
  border: 2.5px solid var(--ink);
  border-radius: 999px;
  transform: rotate(-2deg);
  animation: ti-tl-blink 1.6s ease-in-out infinite;
}
@keyframes ti-tl-blink {
  50% { opacity: 0.55; }
}

.ti-tl-arrow {
  position: absolute;
  top: 50%;
  z-index: 5;
  margin-top: -22px;
  font-size: 24px;
  line-height: 1;
  padding-bottom: 3px;
}
.ti-tl-arrow.is-prev { left: 4px; }
.ti-tl-arrow.is-next { right: 4px; }
.ti-tl-arrow:disabled { opacity: 0.35; }

.ti-tl-hint {
  margin: 0;
  min-height: 18px;
  font-size: 12.5px;
  color: var(--ink);
  opacity: 0.8;
  transition: opacity 0.4s;
  animation: ti-tl-nudge 1.8s ease-in-out infinite;
}
.ti-tl-hint.is-hidden {
  opacity: 0;
  animation: none;
}
@keyframes ti-tl-nudge {
  50% { transform: translateX(6px); }
}

@media (max-height: 640px) {
  .ti-tl { gap: 5px; }
  .ti-tl-track { padding-top: 18px; }
  .ti-tl-paw { font-size: 15px; }
  .ti-tl-line { top: 33px; }
  .ti-tl-carousel { height: min(46dvh, 290px); }
  .ti-tl-polcap { font-size: 15px; }
  .ti-tl-txt { font-size: 11.5px; }
}

@media (prefers-reduced-motion: reduce) {
  .ti-tl-slide.is-on .ti-tl-img,
  .ti-tl-paw,
  .ti-tl-hint,
  .ti-tl-tbc { animation: none; }
  .ti-tl-paw,
  .ti-tl-polaroid { transition-duration: 0.01s; }
}
</style>
