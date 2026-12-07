<script setup lang="ts">

const props = defineProps<{ active?: boolean }>()

const t = useTita()
const TITA = useTitaContent()
const fortunes = TITA.fortunes

const KAN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九']
function kanjiNum(n: number) {
  if (n < 10) return KAN[n]!
  if (n < 20) return '十' + KAN[n % 10]
  return KAN[Math.floor(n / 10)] + '十' + KAN[n % 10]
}

const shakes = ref(0)
const shaking = ref(false)
const stickOut = ref(false)
const stickNo = ref(12)
const resultIdx = ref(0)
const open = ref(false)
const tying = ref(false)
const paperEl = ref<HTMLElement | null>(null)
const foxEl = ref<HTMLElement | null>(null)
const last = t.persist<number>('omikujiLast', -1)
const tied = t.persist<number>('omikujiTied', 0)

const stickLabel = computed(() => `第${kanjiNum(stickNo.value)}番`)
const result = computed(() => fortunes[resultIdx.value] ?? fortunes[0]!)
const stars = computed(() => '★'.repeat(result.value.luck) + '☆'.repeat(5 - result.value.luck))
const lastRank = computed(() => (last.value >= 0 ? fortunes[last.value]?.rank : ''))
const isBest = computed(() => resultIdx.value === 0)
const needMore = computed(() => 3 - shakes.value)

/* tied knots on the rope: quadratic curve M10 58 C(150,70) 290 58 */
const knots = computed(() => {
  const n = Math.min(tied.value, 9)
  return Array.from({ length: n }, (_, i) => {
    const p = (i + 1) / (n + 1)
    return { x: 10 + 280 * p, y: 58 + 24 * p * (1 - p) }
  })
})

let shakeTimer: ReturnType<typeof setTimeout> | null = null
let tieTimer: ReturnType<typeof setTimeout> | null = null

function pickFortune() {
  const r = Math.random()
  if (r < 0.35 || fortunes.length < 2) return 0
  return 1 + Math.floor(Math.random() * (fortunes.length - 1))
}

function doShake() {
  if (stickOut.value || open.value) return
  shakes.value++
  shaking.value = false
  if (shakeTimer) clearTimeout(shakeTimer)
  requestAnimationFrame(() => {
    shaking.value = true
    shakeTimer = setTimeout(() => { shaking.value = false }, 480)
  })
  t.sfx('shake')
  t.buzz(30)
  if (shakes.value >= 3) {
    resultIdx.value = pickFortune()
    stickNo.value = 1 + Math.floor(Math.random() * 99)
    setTimeout(() => {
      stickOut.value = true
      t.sfx('unlock')
      t.buzz([20, 40, 30])
    }, 420)
  }
}

async function openPaper() {
  if (!stickOut.value || open.value) return
  open.value = true
  tying.value = false
  t.sfx('whoosh')
  last.value = resultIdx.value
  t.complete('omikuji')
  await nextTick()
  if (isBest.value) {
    setTimeout(() => {
      t.sfx('fanfare')
      t.burstAt(paperEl.value, 90)
      t.fireworks()
      t.findSticker('fox', foxEl.value ?? paperEl.value ?? undefined)
    }, 650)
  }
}

function reset() {
  t.sfx('tap')
  open.value = false
  tying.value = false
  stickOut.value = false
  shakes.value = 0
}

function tie() {
  if (tying.value) return
  tying.value = true
  t.sfx('flip')
  t.buzz(20)
  tieTimer = setTimeout(() => {
    tied.value++
    t.sfx('pop')
    reset()
  }, 1000)
}

async function onMotionBtn() {
  t.sfx('tap')
  const ok = await t.enableMotion()
  if (ok) t.toast('เขย่ามือถือได้เลย!', '📳')
}

t.onShake(() => {
  if (props.active && t.state.motion === 'on') doShake()
})

onBeforeUnmount(() => {
  if (shakeTimer) clearTimeout(shakeTimer)
  if (tieTimer) clearTimeout(tieTimer)
})
</script>

<template>
  <div class="ti-omikuji">
    <header class="ti-head">
      <span class="ti-ep">EP.6</span>
      <h2 class="ti-title">
        เสี่ยงเซียมซี <span class="ti-jp">おみくじ</span>
      </h2>
      <p class="ti-sub">
        เขย่ากล่อง 3 ครั้ง แล้วดูว่าดวงวันเกิดเป็นยังไง
      </p>
    </header>

    <!-- shrine decoration + rope for tied bad luck -->
    <svg class="ti-omikuji-shrine" viewBox="0 0 300 84" aria-hidden="true">
      <g stroke="#4a2f6b" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
        <rect x="104" y="20" width="9" height="50" rx="2" fill="#ef5b5b" />
        <rect x="187" y="20" width="9" height="50" rx="2" fill="#ef5b5b" />
        <rect x="98" y="30" width="104" height="7" rx="2" fill="#ef5b5b" />
        <path d="M84 20 Q150 28 216 20 L222 12 Q150 20 78 12 Z" fill="#3d2a52" />
        <ellipse cx="150" cy="26" rx="6" ry="3" fill="#fff" stroke-width="0" opacity=".6" />
      </g>
      <path d="M10 58 C 150 70 150 70 290 58" fill="none" stroke="#4a2f6b" stroke-width="6.5" stroke-linecap="round" />
      <path d="M10 58 C 150 70 150 70 290 58" fill="none" stroke="#f3dcae" stroke-width="3.5" stroke-dasharray="5 4" stroke-linecap="round" />
      <g v-for="(k, i) in knots" :key="i" class="ti-omikuji-knot">
        <path :d="`M${k.x} ${k.y} l0 5`" stroke="#4a2f6b" stroke-width="2" />
        <rect :x="k.x - 4" :y="k.y + 4" width="8" height="14" rx="2" fill="#fff" stroke="#4a2f6b" stroke-width="2.2" />
        <path :d="`M${k.x - 4} ${k.y + 10} h8`" stroke="#4a2f6b" stroke-width="1.6" />
      </g>
    </svg>

    <div class="ti-omikuji-stage">
      <button
        v-if="stickOut && !open"
        class="ti-omikuji-stick"
        aria-label="แตะไม้เพื่อดูคำทำนาย"
        @click="openPaper"
      >
        <span class="ti-omikuji-stick-no ti-jp">{{ stickLabel }}</span>
      </button>

      <div class="ti-omikuji-box" :class="{ 'is-shaking': shaking }">
        <svg viewBox="0 0 120 170" aria-hidden="true">
          <!-- jiggling sticks poking out of the hole -->
          <g class="ti-omikuji-sticks" :class="{ 'is-shaking': shaking }" stroke="#4a2f6b" stroke-width="2" stroke-linecap="round">
            <line x1="46" y1="36" x2="42" y2="14" stroke="#e8c58a" stroke-width="5" />
            <line x1="56" y1="36" x2="56" y2="9" stroke="#f3dcae" stroke-width="5" />
            <line x1="66" y1="36" x2="70" y2="12" stroke="#e8c58a" stroke-width="5" />
            <line x1="75" y1="36" x2="80" y2="19" stroke="#f3dcae" stroke-width="5" />
          </g>
          <g stroke="#4a2f6b" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">
            <path d="M28 38 L92 38 L102 150 Q102 160 92 160 L28 160 Q18 160 18 150 Z" fill="#f1d3a0" />
            <path d="M92 38 L102 150 Q102 160 92 160 L84 160 L84 38 Z" fill="#d9b27a" />
            <path d="M24 74 H96 M22 112 H98 M20 140 H100" fill="none" stroke-width="1.8" opacity=".4" />
            <path d="M34 50 Q38 90 33 150 M62 46 Q64 100 60 156" fill="none" stroke-width="1.5" opacity=".3" />
            <path d="M24 32 L96 32 L98 52 L22 52 Z" fill="#ef5b5b" />
            <ellipse cx="60" cy="33" rx="22" ry="6" fill="#3d2a52" />
            <rect x="44" y="66" width="32" height="76" rx="4" fill="#fff" />
          </g>
          <text x="60" y="84" text-anchor="middle" font-size="15" font-family="'Mochiy Pop One', serif" fill="#4a2f6b">御</text>
          <text x="60" y="104" text-anchor="middle" font-size="15" font-family="'Mochiy Pop One', serif" fill="#4a2f6b">神</text>
          <text x="60" y="124" text-anchor="middle" font-size="15" font-family="'Mochiy Pop One', serif" fill="#4a2f6b">籤</text>
          <ellipse cx="32" cy="70" rx="3" ry="9" fill="#fff" opacity=".55" />
        </svg>
      </div>
    </div>

    <p class="ti-omikuji-status">
      <template v-if="stickOut">
        ✨ ไม้เซียมซีออกมาแล้ว! แตะไม้เพื่อดูคำทำนาย
      </template>
      <template v-else-if="shakes > 0">
        อีก {{ needMore }} ครั้ง... เขย่าต่อ!
      </template>
      <template v-else>
        ตั้งใจอธิษฐานในใจก่อนน้า 🙏
      </template>
    </p>

    <div class="ti-omikuji-actions">
      <button class="ti-btn is-block" :disabled="stickOut" @click="doShake">
        🎋 เขย่าเลย!
      </button>
      <button v-if="t.state.motion === 'off'" class="ti-btn is-ghost is-sm" @click="onMotionBtn">
        📳 เปิดโหมดเขย่ามือถือ
      </button>
      <span v-else-if="t.state.motion === 'on'" class="ti-chip">📳 เขย่ามือถือได้เลย</span>
      <span v-else class="ti-chip">ใช้ปุ่มแทนได้เลย</span>
      <span v-if="lastRank" class="ti-chip ti-omikuji-last">ผลล่าสุด: <b class="ti-jp">{{ lastRank }}</b></span>
    </div>

    <!-- fortune paper overlay -->
    <div v-if="open" class="ti-omikuji-ov" role="dialog" aria-label="ผลเซียมซี">
      <div class="ti-omikuji-ovwrap">
        <div ref="paperEl" class="ti-omikuji-paper" :class="{ 'is-tying': tying, 'is-best': isBest }">
          <div class="ti-omikuji-paper-in">
            <div class="ti-omikuji-no ti-jp">
              {{ stickLabel }}
            </div>
            <div class="ti-omikuji-rank ti-jp">
              {{ result.rank }}
            </div>
            <div class="ti-omikuji-th">
              {{ result.th }}
            </div>
            <div class="ti-omikuji-stars" :aria-label="`โชค ${result.luck} จาก 5`">
              {{ stars }}
            </div>
            <ul class="ti-omikuji-lines">
              <li v-for="(l, i) in result.lines" :key="i">
                {{ l }}
              </li>
            </ul>
            <div class="ti-omikuji-seal ti-jp">
              お誕生日特別版
            </div>
            <span v-if="isBest" ref="foxEl" class="ti-omikuji-fox" aria-hidden="true">🦊</span>
          </div>
          <div class="ti-omikuji-fold" />
        </div>
        <div class="ti-omikuji-ovbtns" :class="{ 'is-hide': tying }">
          <button class="ti-btn is-sm" @click="reset">
            🎋 เสี่ยงใหม่
          </button>
          <button v-if="!isBest" class="ti-btn is-lav is-sm" @click="tie">
            🪢 ผูกไว้ที่ต้นไม้
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ti-omikuji {
  width: 100%;
  max-width: 440px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.ti-omikuji-shrine {
  width: min(100%, 300px);
  height: auto;
  max-height: 72px;
  overflow: visible;
}
.ti-omikuji-knot { animation: ti-omikuji-sway 3s ease-in-out infinite; transform-box: fill-box; transform-origin: top center; }

.ti-omikuji-stage {
  position: relative;
  width: 140px;
  height: clamp(150px, 27dvh, 190px);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.ti-omikuji-box {
  width: 100%;
  height: 100%;
  position: relative;
  z-index: 2;
  transform-origin: 50% 90%;
  filter: drop-shadow(4px 5px 0 rgba(74, 47, 107, .25));
}
.ti-omikuji-box svg { width: 100%; height: 100%; display: block; overflow: visible; }
.ti-omikuji-box.is-shaking { animation: ti-omikuji-rattle .48s ease-in-out; }
.ti-omikuji-sticks.is-shaking { animation: ti-omikuji-jig .24s ease-in-out 2; transform-box: fill-box; transform-origin: bottom center; }

.ti-omikuji-stick {
  position: absolute;
  left: 50%;
  bottom: 62%;
  z-index: 1;
  width: 26px;
  height: 104px;
  margin-left: -13px;
  border: 3px solid var(--ink);
  border-radius: 6px 6px 3px 3px;
  background: linear-gradient(90deg, #f6dfb2, #e8c58a);
  box-shadow: 0 0 0 4px rgba(255, 209, 102, .55), 0 0 22px 6px rgba(255, 209, 102, .85);
  cursor: pointer;
  padding: 0;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  animation: ti-omikuji-rise .7s cubic-bezier(.2, 1.2, .4, 1) both, ti-omikuji-glow 1.4s ease-in-out .7s infinite;
  -webkit-tap-highlight-color: transparent;
}
.ti-omikuji-stick::before {
  content: '';
  position: absolute; left: 0; right: 0; top: 0; height: 14px;
  background: #ef5b5b;
  border-bottom: 2.5px solid var(--ink);
  border-radius: 3px 3px 0 0;
}
.ti-omikuji-stick-no {
  position: relative;
  margin-top: 20px;
  writing-mode: vertical-rl;
  font-size: 13px;
  color: var(--ink);
  letter-spacing: 1px;
}

.ti-omikuji-status {
  margin: 0;
  min-height: 20px;
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
  text-align: center;
}
.ti-omikuji-actions {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  align-items: center;
}
.ti-omikuji-actions .ti-btn.is-block { font-size: 18px; min-height: 48px; }
.ti-omikuji-last b { font-size: 14px; color: #d63d3d; }

/* overlay */
.ti-omikuji-ov {
  position: fixed;
  inset: 0;
  z-index: 70;
  background: rgba(40, 20, 64, .62);
  backdrop-filter: blur(3px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  animation: ti-omikuji-fadein .3s ease both;
}
.ti-omikuji-ovwrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  max-height: 100%;
}
.ti-omikuji-paper {
  position: relative;
  width: min(80vw, 290px);
  max-height: calc(100dvh - 120px);
  background: #fffdf4;
  border: 3px solid var(--ink);
  border-radius: 6px;
  box-shadow: 6px 7px 0 rgba(74, 47, 107, .5);
  transform-origin: top center;
  animation: ti-omikuji-unfold .75s cubic-bezier(.2, .9, .3, 1) both;
  overflow: visible;
}
.ti-omikuji-paper::before {
  content: '';
  position: absolute;
  inset: 6px;
  border: 2.5px solid #d63d3d;
  border-radius: 3px;
  pointer-events: none;
}
.ti-omikuji-paper.is-best { box-shadow: 0 0 0 4px rgba(255, 209, 102, .9), 0 0 36px 10px rgba(255, 209, 102, .8), 6px 7px 0 rgba(74, 47, 107, .5); }
.ti-omikuji-paper.is-tying { animation: ti-omikuji-knotfly 1s ease-in forwards; }
.ti-omikuji-paper-in {
  position: relative;
  padding: 22px 34px 22px 22px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  text-align: center;
  animation: ti-omikuji-fadein .4s ease .45s both;
}
.ti-omikuji-no { font-size: 13px; color: var(--ink); opacity: .7; }
.ti-omikuji-rank { font-size: 64px; line-height: 1.05; color: #d63d3d; text-shadow: 3px 3px 0 rgba(214, 61, 61, .18); }
.ti-omikuji-th { font-family: 'Mitr', sans-serif; font-size: 18px; color: var(--ink); }
.ti-omikuji-stars { font-size: 22px; letter-spacing: 3px; color: #f5a623; text-shadow: 1px 1px 0 var(--ink); }
.ti-omikuji-lines {
  list-style: none;
  margin: 6px 0 0;
  padding: 8px 0 0;
  border-top: 2px dashed rgba(74, 47, 107, .35);
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 14px;
  line-height: 1.35;
  color: var(--ink);
  text-align: left;
}
.ti-omikuji-lines li::before { content: '・'; color: #d63d3d; font-weight: 700; }
.ti-omikuji-seal {
  position: absolute;
  top: 38px;
  right: 8px;
  writing-mode: vertical-rl;
  font-size: 10px;
  color: #d63d3d;
  border: 2px solid #d63d3d;
  border-radius: 4px;
  padding: 4px 2px;
  letter-spacing: 1px;
  transform: rotate(3deg);
  opacity: .85;
}
.ti-omikuji-fox {
  position: absolute;
  right: -16px;
  bottom: -20px;
  font-size: 42px;
  filter: drop-shadow(2px 3px 0 rgba(74, 47, 107, .4));
  animation: ti-omikuji-pop .6s cubic-bezier(.2, 1.6, .4, 1) .7s both;
}
.ti-omikuji-fold {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(to bottom, transparent calc(33.3% - 1px), rgba(74, 47, 107, .22) 33.3%, transparent calc(33.3% + 2px)),
    linear-gradient(to bottom, transparent calc(66.6% - 1px), rgba(74, 47, 107, .22) 66.6%, transparent calc(66.6% + 2px));
  animation: ti-omikuji-foldfade 1.2s ease .3s both;
}
.ti-omikuji-ovbtns {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: center;
  animation: ti-omikuji-fadein .4s ease .8s both;
  transition: opacity .2s;
}
.ti-omikuji-ovbtns.is-hide { opacity: 0; pointer-events: none; }

@keyframes ti-omikuji-rattle {
  0%, 100% { transform: rotate(0) translateY(0); }
  15% { transform: rotate(-9deg) translateY(-6px); }
  30% { transform: rotate(8deg) translateY(2px); }
  45% { transform: rotate(-7deg) translateY(-5px); }
  60% { transform: rotate(6deg) translateY(1px); }
  80% { transform: rotate(-3deg); }
}
@keyframes ti-omikuji-jig {
  0%, 100% { transform: translateY(0) rotate(0); }
  50% { transform: translateY(-7px) rotate(3deg); }
}
@keyframes ti-omikuji-rise {
  from { transform: translateY(46px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}
@keyframes ti-omikuji-glow {
  0%, 100% { box-shadow: 0 0 0 4px rgba(255, 209, 102, .55), 0 0 22px 6px rgba(255, 209, 102, .85); }
  50% { box-shadow: 0 0 0 7px rgba(255, 209, 102, .3), 0 0 34px 12px rgba(255, 209, 102, .6); }
}
@keyframes ti-omikuji-sway {
  0%, 100% { transform: rotate(-4deg); }
  50% { transform: rotate(4deg); }
}
@keyframes ti-omikuji-fadein { from { opacity: 0; } to { opacity: 1; } }
@keyframes ti-omikuji-unfold {
  from { transform: scaleY(0); }
  to { transform: scaleY(1); }
}
@keyframes ti-omikuji-foldfade { from { opacity: 1; } to { opacity: .35; } }
@keyframes ti-omikuji-pop {
  from { transform: scale(0) rotate(-30deg); }
  to { transform: scale(1) rotate(8deg); }
}
@keyframes ti-omikuji-knotfly {
  0% { transform: scale(1) rotate(0); opacity: 1; }
  35% { transform: scaleX(.18) scaleY(.5) rotate(0); opacity: 1; }
  100% { transform: translate(0, -46dvh) scale(.05) rotate(200deg); opacity: .2; }
}

@media (max-height: 640px) {
  .ti-omikuji { gap: 4px; }
  .ti-omikuji-shrine { max-height: 56px; }
  .ti-omikuji-stage { height: 136px; width: 120px; }
  .ti-omikuji-actions .ti-btn.is-block { min-height: 44px; font-size: 16px; }
  .ti-omikuji-rank { font-size: 54px; }
  .ti-omikuji-paper-in { padding: 16px 32px 16px 18px; }
  .ti-omikuji-lines { font-size: 13px; }
}
@media (prefers-reduced-motion: reduce) {
  .ti-omikuji-knot, .ti-omikuji-stick { animation-iteration-count: 1; }
  .ti-omikuji-box.is-shaking, .ti-omikuji-sticks.is-shaking { animation-duration: .01s; }
}
</style>
