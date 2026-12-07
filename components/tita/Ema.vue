<script setup lang="ts">
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue'

const props = defineProps<{ active?: boolean }>()
const t = useTita()
const TITA = useTitaContent()

const DECOS = ['🌸', '⛩️', '🐱', '🎂', '🍀']
const MAX_LEN = 60

interface Plaque { key: string; name: string; msg: string; deco: string; color: string; own: boolean }
const emas = t.persist('emas', [] as { text: string; deco: string }[])
const plaques = computed<Plaque[]>(() => [
  ...TITA.guestbook.map((g, i) => ({ key: `g${i}`, name: g.name, msg: g.msg, deco: DECOS[i % DECOS.length]!, color: g.color, own: false })),
  ...emas.value.map((e, i) => ({ key: `o${i}`, name: 'ฉัน', msg: e.text, deco: e.deco, color: '#ffffff', own: true })),
])
const short = (s: string, n = 20) => {
  const a = Array.from(s)
  return a.length > n ? `${a.slice(0, n).join('')}…` : s
}
const swayStyle = (i: number) => ({
  '--d': `${-((i * 0.37) % 2).toFixed(2)}s`,
  '--dur': `${(2.6 + ((i * 0.53) % 1.4)).toFixed(2)}s`,
})

/* ---------- viewing ---------- */
const viewing = ref<Plaque | null>(null)
const hearts = ref<Record<string, number>>({})
function openPlaque(p: Plaque) {
  viewing.value = p
  t.sfx('tap')
}
const heartBtn = ref<HTMLElement | null>(null)
function heart() {
  const p = viewing.value
  if (!p) return
  hearts.value[p.key] = (hearts.value[p.key] ?? 0) + 1
  t.sfx('coin')
  t.buzz(10)
  t.burstAt(heartBtn.value, 14)
}

/* ---------- bell ---------- */
const hard = ref(false)
const ringing = ref(false)
let hardTimer: ReturnType<typeof setTimeout> | null = null
function ringBell() {
  t.sfx('ding')
  t.buzz(15)
  hard.value = true
  ringing.value = false
  nextTick(() => { ringing.value = true })
  if (hardTimer) clearTimeout(hardTimer)
  hardTimer = setTimeout(() => { hard.value = false; ringing.value = false }, 2000)
}

/* ---------- writer ---------- */
const writing = ref(false)
const text = ref('')
const deco = ref(DECOS[0]!)
const preview = ref<HTMLElement | null>(null)
const rack = ref<HTMLElement | null>(null)
const rackWrap = ref<HTMLElement | null>(null)
const fly = ref<{ text: string; deco: string; left: number; top: number; w: number } | null>(null)
const flyEl = ref<HTMLElement | null>(null)
const fresh = ref('')
let freshTimer: ReturnType<typeof setTimeout> | null = null
let anim: Animation | null = null

function openWriter() {
  t.sfx('pop')
  writing.value = true
}
function hang() {
  const msg = text.value.trim()
  if (!msg || !preview.value || !rackWrap.value) return
  const from = preview.value.getBoundingClientRect()
  fly.value = { text: msg, deco: deco.value, left: from.left, top: from.top, w: from.width }
  writing.value = false
  t.sfx('whoosh')
  t.buzz(20)
  nextTick(() => {
    const el = flyEl.value
    const wrap = rackWrap.value
    if (!el || !wrap) { land(msg, deco.value); return }
    const to = wrap.getBoundingClientRect()
    const scale = 92 / from.width
    const dx = to.left + to.width / 2 - (from.width * scale) / 2 - from.left
    const dy = to.top + to.height / 2 - (from.height * scale) / 2 - from.top
    const mid = `translate(${dx * 0.5}px, ${dy * 0.5 - 90}px) scale(${(1 + scale) / 2}) rotate(-8deg)`
    anim = el.animate([
      { transform: 'translate(0,0) scale(1) rotate(0deg)' },
      { transform: mid, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(${scale}) rotate(4deg)` },
    ], { duration: 900, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'forwards' })
    anim.onfinish = () => land(msg, deco.value)
  })
}
function land(msg: string, d: string) {
  anim = null
  fly.value = null
  emas.value.push({ text: msg, deco: d })
  fresh.value = `o${emas.value.length - 1}`
  text.value = ''
  t.sfx('ding')
  t.buzz([20, 40, 20])
  nextTick(() => {
    if (rack.value) rack.value.scrollTo({ left: rack.value.scrollWidth, behavior: 'smooth' })
    t.burstAt(rackWrap.value, 40)
  })
  t.complete('ema')
  if (freshTimer) clearTimeout(freshTimer)
  freshTimer = setTimeout(() => { fresh.value = '' }, 1400)
}

watch(() => props.active, (a) => {
  if (!a) { viewing.value = null; writing.value = false }
})
onBeforeUnmount(() => {
  if (hardTimer) clearTimeout(hardTimer)
  if (freshTimer) clearTimeout(freshTimer)
  anim?.cancel()
})
</script>

<template>
  <div class="ti-ema">
    <svg
      class="ti-ema-defs"
      width="0"
      height="0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="ti-ema-wood"
          x1="0"
          y1="0"
          x2="1"
          y2="1"
        >
          <stop
            offset="0"
            stop-color="#f6d9a8"
          />
          <stop
            offset="1"
            stop-color="#d9a566"
          />
        </linearGradient>
      </defs>
      <symbol
        id="ti-ema-shape"
        viewBox="0 0 92 90"
      >
        <path
          d="M30 0 L46 13 L62 0"
          fill="none"
          stroke="#e11d48"
          stroke-width="2.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <path
          d="M46 12 L88 30 L88 86 L4 86 L4 30 Z"
          fill="url(#ti-ema-wood)"
          stroke="#4a2f6b"
          stroke-width="3"
          stroke-linejoin="round"
        />
        <g
          fill="none"
          stroke="#b97a3f"
          stroke-width="1"
          opacity=".55"
          stroke-linecap="round"
        >
          <path d="M10 44 Q30 40 50 46 T84 44" />
          <path d="M9 62 Q28 58 48 64 T84 61" />
          <path d="M12 77 Q34 73 56 78 T82 76" />
        </g>
        <circle
          cx="46"
          cy="21"
          r="2.4"
          fill="#fffaf3"
          stroke="#4a2f6b"
          stroke-width="1.6"
        />
        <circle
          cx="46"
          cy="13"
          r="2.6"
          fill="#e11d48"
          stroke="#4a2f6b"
          stroke-width="1.4"
        />
      </symbol>
    </svg>

    <header class="ti-head">
      <span class="ti-ep">EP.10</span>
      <h2 class="ti-title">
        ป้ายคำอธิษฐาน <span class="ti-jp">絵馬</span>
      </h2>
      <p class="ti-sub">
        แตะป้ายเพื่ออ่าน หรือเขียนป้ายของตัวเอง
      </p>
    </header>

    <div
      ref="rackWrap"
      class="ti-ema-rackwrap"
      :class="{ 'is-hard': hard }"
    >
      <button
        class="ti-ema-bell"
        :class="{ 'is-ring': ringing }"
        aria-label="สั่นกระดิ่ง"
        @click="ringBell"
      >
        🔔
      </button>
      <div
        ref="rack"
        class="ti-ema-rack"
      >
        <button
          v-for="(p, i) in plaques"
          :key="p.key"
          class="ti-ema-cell"
          :class="{ 'is-new': fresh === p.key }"
          :style="swayStyle(i)"
          :aria-label="`ป้ายของ ${p.name}`"
          @click="openPlaque(p)"
        >
          <span class="ti-ema-pq">
            <svg
              class="ti-ema-svg"
              viewBox="0 0 92 90"
              aria-hidden="true"
            ><use href="#ti-ema-shape" /></svg>
            <span class="ti-ema-txt">{{ short(p.msg) }}</span>
            <span class="ti-ema-foot">
              <span class="ti-ema-name">{{ p.name }}</span>
              <span class="ti-ema-deco">{{ p.deco }}</span>
            </span>
          </span>
        </button>
      </div>
    </div>
    <p class="ti-ema-note">
      (ข้อความเพื่อน ๆ ตอนนี้เป็นตัวอย่าง — ทำระบบรับข้อความจริงได้ภายหลัง)
    </p>

    <button
      class="ti-btn ti-ema-write"
      @click="openWriter"
    >
      ✍️ เขียนป้ายของฉัน
    </button>

    <!-- flying plaque -->
    <div
      v-if="fly"
      ref="flyEl"
      class="ti-ema-fly"
      :style="{ left: fly.left + 'px', top: fly.top + 'px', '--pw': fly.w + 'px' }"
    >
      <span class="ti-ema-pq is-big">
        <svg
          class="ti-ema-svg"
          viewBox="0 0 92 90"
          aria-hidden="true"
        ><use href="#ti-ema-shape" /></svg>
        <span class="ti-ema-txt">{{ fly.text }}</span>
        <span class="ti-ema-foot">
          <span class="ti-ema-name">ฉัน</span>
          <span class="ti-ema-deco">{{ fly.deco }}</span>
        </span>
      </span>
    </div>

    <!-- reader modal -->
    <div
      v-if="viewing"
      class="ti-ema-modal"
      @click.self="viewing = null"
    >
      <div class="ti-ema-view">
        <span class="ti-ema-pq is-big is-view">
          <svg
            class="ti-ema-svg"
            viewBox="0 0 92 90"
            aria-hidden="true"
          ><use href="#ti-ema-shape" /></svg>
          <span class="ti-ema-txt">{{ viewing.msg }}</span>
          <span class="ti-ema-foot">
            <span class="ti-ema-name">{{ viewing.name }}</span>
            <span class="ti-ema-deco">{{ viewing.deco }}</span>
          </span>
        </span>
        <div class="ti-ema-vacts">
          <button
            ref="heartBtn"
            class="ti-btn is-sm"
            @click="heart"
          >
            ♡ {{ hearts[viewing.key] || '' }}
          </button>
          <button
            class="ti-btn is-sm is-ghost"
            @click="viewing = null"
          >
            ปิด
          </button>
        </div>
      </div>
    </div>

    <!-- writer sheet -->
    <div
      v-if="writing"
      class="ti-ema-modal is-sheet"
      @click.self="writing = false"
    >
      <div class="ti-ema-sheet ti-card">
        <div
          ref="preview"
          class="ti-ema-prev"
        >
          <span class="ti-ema-pq is-big">
            <svg
              class="ti-ema-svg"
              viewBox="0 0 92 90"
              aria-hidden="true"
            ><use href="#ti-ema-shape" /></svg>
            <span
              class="ti-ema-txt"
              :class="{ 'is-empty': !text }"
            >{{ text || 'พิมพ์คำอธิษฐาน...' }}</span>
            <span class="ti-ema-foot">
              <span class="ti-ema-name">ฉัน</span>
              <span class="ti-ema-deco">{{ deco }}</span>
            </span>
          </span>
        </div>
        <textarea
          v-model="text"
          class="ti-ema-input"
          :maxlength="MAX_LEN"
          rows="2"
          placeholder="เขียนคำอธิษฐานของคุณ..."
        />
        <div class="ti-ema-sheetrow">
          <div class="ti-ema-decos">
            <button
              v-for="d in DECOS"
              :key="d"
              class="ti-ema-dbtn"
              :class="{ 'is-on': deco === d }"
              :aria-label="`ตราประทับ ${d}`"
              @click="deco = d; t.sfx('tap')"
            >
              {{ d }}
            </button>
          </div>
          <span class="ti-ema-cnt">{{ text.length }}/{{ MAX_LEN }}</span>
        </div>
        <div class="ti-ema-sheetrow">
          <button
            class="ti-btn is-ghost is-sm"
            @click="writing = false"
          >
            ยกเลิก
          </button>
          <button
            class="ti-btn"
            :disabled="!text.trim()"
            @click="hang"
          >
            🪢 แขวนเลย
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ti-ema { width: 100%; max-width: 440px; display: flex; flex-direction: column; align-items: center; gap: 8px; }
.ti-ema-defs { position: absolute; width: 0; height: 0; overflow: hidden; }

.ti-ema-rackwrap {
  --amp: 3deg; position: relative; width: 100%; padding: 14px 0 6px; border-radius: 18px;
  background: linear-gradient(#fff4dc, #ffe9c7); border: 3px solid var(--ink); box-shadow: 5px 5px 0 var(--ink);
}
.ti-ema-rackwrap.is-hard { --amp: 11deg; }
.ti-ema-bell {
  position: absolute; top: -18px; right: 10px; z-index: 3; width: 40px; height: 40px; border-radius: 50%;
  border: 3px solid var(--ink); background: var(--sun); font-size: 20px; cursor: pointer; box-shadow: 2px 2px 0 var(--ink);
  transform-origin: 50% 10%;
}
.ti-ema-bell.is-ring { animation: ti-ema-ring .5s ease-in-out 4; }
.ti-ema-rack {
  display: grid; grid-auto-flow: column; grid-template-rows: repeat(2, auto); grid-auto-columns: 104px; justify-content: start;
  overflow-x: auto; overflow-y: hidden; padding: 0 8px; scrollbar-width: thin; touch-action: pan-x pan-y;
}
.ti-ema-cell {
  position: relative; display: flex; justify-content: center; padding: 6px 0 4px; background: none; border: 0; cursor: pointer;
  font: inherit; color: inherit; -webkit-tap-highlight-color: transparent;
}
.ti-ema-cell::before {
  content: ''; position: absolute; left: 0; right: 0; top: 4px; height: 5px; background: repeating-linear-gradient(90deg, #c9a06a 0 6px, #a97f4c 6px 9px);
  border-top: 1.5px solid var(--ink); border-bottom: 1.5px solid var(--ink);
}
.ti-ema-cell .ti-ema-pq { --pw: 92px; --fs: 10px; transform-origin: 50% 0; animation: ti-ema-sway var(--dur, 3s) ease-in-out var(--d, 0s) infinite; margin-top: 3px; }
.ti-ema-cell.is-new .ti-ema-pq { animation: ti-ema-pop .9s cubic-bezier(.3, 1.6, .5, 1) both, ti-ema-sway var(--dur, 3s) ease-in-out .9s infinite; }

.ti-ema-pq {
  --pw: 92px; --fs: 10px; position: relative; display: block; width: var(--pw); height: calc(var(--pw) * 90 / 92);
  font-family: 'Krub', sans-serif; text-align: left;
}
.ti-ema-pq.is-big { --fs: calc(var(--pw) * 0.075); }
.ti-ema-svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.ti-ema-txt {
  position: absolute; left: 13%; right: 13%; top: 41%; bottom: 22%; overflow: hidden; font-size: var(--fs); line-height: 1.25;
  color: var(--ink); word-break: break-word; display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical;
}
.ti-ema-pq.is-big .ti-ema-txt { -webkit-line-clamp: 8; }
.ti-ema-txt.is-empty { opacity: .45; }
.ti-ema-foot {
  position: absolute; left: 12%; right: 12%; bottom: 8%; display: flex; justify-content: space-between; align-items: center;
  font-size: calc(var(--fs) * 0.9); color: var(--ink); font-weight: 700;
}
.ti-ema-name { max-width: 60%; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ti-ema-deco { font-size: calc(var(--fs) * 1.4); line-height: 1; }
.ti-ema-note { margin: 0; font-size: 10.5px; color: var(--ink); opacity: .65; text-align: center; }
.ti-ema-write { min-height: 44px; }

.ti-ema-fly { position: fixed; z-index: 70; pointer-events: none; transform-origin: 0 0; will-change: transform; }

.ti-ema-modal {
  position: fixed; inset: 0; z-index: 70; background: rgba(74, 47, 107, .7); display: flex; align-items: center; justify-content: center; padding: 16px;
}
.ti-ema-modal.is-sheet { align-items: flex-end; padding: 0; }
.ti-ema-view { display: flex; flex-direction: column; align-items: center; gap: 14px; animation: ti-ema-in .35s cubic-bezier(.3, 1.4, .5, 1) both; }
.ti-ema-view .ti-ema-pq { --pw: min(78vw, 300px); animation: ti-ema-sway 3s ease-in-out infinite; transform-origin: 50% 0; filter: drop-shadow(5px 5px 0 rgba(0, 0, 0, .25)); }
.ti-ema-vacts { display: flex; gap: 10px; }
.ti-ema-sheet {
  width: 100%; max-width: 440px; border-radius: 22px 22px 0 0; padding: 12px 16px calc(14px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; gap: 8px;
  animation: ti-ema-up .3s ease-out both; max-height: 96dvh; overflow-y: auto;
}
.ti-ema-prev { display: flex; justify-content: center; }
.ti-ema-prev .ti-ema-pq { --pw: min(52vw, 190px, 28dvh); }
.ti-ema-input {
  width: 100%; resize: none; border: 3px solid var(--ink); border-radius: 14px; padding: 8px 10px; font: inherit; font-size: 15px; color: var(--ink); background: #fff; box-sizing: border-box;
}
.ti-ema-sheetrow { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.ti-ema-decos { display: flex; gap: 6px; }
.ti-ema-dbtn { width: 40px; height: 40px; border-radius: 12px; border: 2.5px solid var(--ink); background: #fff; font-size: 20px; cursor: pointer; }
.ti-ema-dbtn.is-on { background: var(--pink); box-shadow: 2px 2px 0 var(--ink); }
.ti-ema-cnt { font-size: 12px; color: var(--ink); opacity: .7; }

@keyframes ti-ema-sway { 0%, 100% { transform: rotate(calc(var(--amp, 3deg) * -1)); } 50% { transform: rotate(var(--amp, 3deg)); } }
@keyframes ti-ema-ring { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(22deg); } 75% { transform: rotate(-22deg); } }
@keyframes ti-ema-pop { 0% { transform: scale(1.5) translateY(-20px); opacity: 0; } 60% { transform: scale(.92); opacity: 1; } 100% { transform: scale(1); } }
@keyframes ti-ema-in { 0% { transform: scale(.7) translateY(30px); opacity: 0; } 100% { transform: none; opacity: 1; } }
@keyframes ti-ema-up { 0% { transform: translateY(100%); } 100% { transform: none; } }

@media (max-height: 640px) {
  .ti-ema { gap: 5px; }
  .ti-ema-rack { grid-auto-columns: 98px; }
}
@media (prefers-reduced-motion: reduce) {
  .ti-ema-cell .ti-ema-pq, .ti-ema-view .ti-ema-pq { animation-duration: 8s; }
  .ti-ema-bell.is-ring { animation: none; }
}
</style>
