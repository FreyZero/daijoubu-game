<script setup lang="ts">
import { ref, computed, watch, onBeforeUnmount } from 'vue'

const props = defineProps<{ active?: boolean }>()
const t = useTita()
const TITA = useTitaContent()

/* ---------- completion ring ---------- */
const R = 52
const CIRC = 2 * Math.PI * R
const dash = computed(() => `${(CIRC * t.progress.value) / 100} ${CIRC}`)
const msg = computed(() => {
  const p = t.progress.value
  if (p >= 100) return 'ครบ 100%! ตัวจริงเสียงจริง 🏆'
  if (p >= 80) return 'เกือบครบแล้ว!!'
  if (p >= 40) return 'เก่งมาก! อีกนิดเดียว'
  return 'ยังมีความลับซ่อนอยู่อีกเยอะ!'
})
function slot(s: { id: string; emoji: string; label: string; hint: string }) {
  t.sfx('tap')
  if (t.state.stickers.includes(s.id as never)) t.toast(s.label, s.emoji)
  else t.toast(s.hint, '🔍')
}

/* ---------- shared helpers ---------- */
const timers = new Set<ReturnType<typeof setTimeout>>()
function later(fn: () => void, ms: number) {
  const id = setTimeout(() => { timers.delete(id); fn() }, ms)
  timers.add(id)
}
const pad = (n: number) => String(n).padStart(2, '0')
function today() {
  const d = new Date()
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`
}
async function saveImage(url: string, name: string) {
  t.sfx('tap')
  const isMobile = /Android|iP(hone|ad|od)/.test(navigator.userAgent)
  if (isMobile && navigator.canShare) {
    try {
      const b = await (await fetch(url)).blob()
      const file = new File([b], name, { type: 'image/png' })
      if (navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return }
    } catch { /* cancelled / unsupported → download */ }
  }
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  t.toast('บันทึกแล้ว', '💾')
}

/* ---------- credits ---------- */
const stage = ref<'off' | 'roll' | 'post'>('off')
const step = ref(0)
const typed = ref('')
let typeTimer: ReturnType<typeof setInterval> | null = null
const stars = Array.from({ length: 34 }, (_, i) => ({
  x: ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * 100,
  y: ((Math.sin(i * 78.233) * 12345.678) % 1 + 1) % 1 * 100,
  s: 2 + (i % 3),
  d: ((i * 0.37) % 3).toFixed(2),
}))
function clearScene() {
  timers.forEach(clearTimeout)
  timers.clear()
  if (typeTimer) clearInterval(typeTimer)
  typeTimer = null
}
function openCredits() {
  clearScene()
  stage.value = 'roll'
  step.value = 0
  typed.value = ''
  t.sfx('whoosh')
  if (!t.state.music) t.startMusic()
}
function onRollEnd(ev: AnimationEvent) {
  if (ev.animationName.includes('roll')) goPost()
}
function goPost() {
  if (stage.value === 'post') return
  clearScene()
  stage.value = 'post'
  step.value = 0
  typed.value = ''
  t.findSticker('moon')
  t.complete('credits')
  later(() => { step.value = 1 }, 1100)
  later(() => { step.value = 2; t.sfx('blip') }, 2300)
  later(() => {
    step.value = 3
    const full = TITA.postCredit
    let i = 0
    typeTimer = setInterval(() => {
      i++
      typed.value = Array.from(full).slice(0, i).join('')
      if (i % 2 === 0) t.sfx('blip')
      if (i >= Array.from(full).length) {
        if (typeTimer) clearInterval(typeTimer)
        typeTimer = null
        later(() => { step.value = 4; t.sfx('fanfare') }, 900)
      }
    }, 70)
  }, 5200)
}
function closeCredits() {
  clearScene()
  stage.value = 'off'
  t.sfx('tap')
}

/* ---------- certificate ---------- */
const cert = ref('')
const certBusy = ref(false)
async function makeCert() {
  if (certBusy.value) return
  certBusy.value = true
  t.sfx('stamp')
  t.buzz(30)
  try {
    try {
      await document.fonts.ready
      await Promise.all([document.fonts.load('60px Mitr'), document.fonts.load('60px \'Mochiy Pop One\'')])
    } catch { /* fonts optional */ }
    const W = 1080
    const H = 1350
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const x = c.getContext('2d')!
    const INK = '#4a2f6b'
    const jp = '\'Mochiy Pop One\',\'Mitr\',sans-serif'
    const th = '\'Mitr\',\'Krub\',sans-serif'
    const txt = (s: string, px: number, y: number, font: string, color = INK, xx = W / 2) => {
      x.font = `${px}px ${font}`
      x.fillStyle = color
      x.textAlign = 'center'
      x.textBaseline = 'middle'
      x.fillText(s, xx, y)
    }
    const g = x.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, '#fffaf0')
    g.addColorStop(1, '#fff0d9')
    x.fillStyle = g
    x.fillRect(0, 0, W, H)
    x.strokeStyle = INK
    x.lineWidth = 12
    x.strokeRect(42, 42, W - 84, H - 84)
    x.lineWidth = 4
    x.strokeRect(70, 70, W - 140, H - 140)
    x.fillStyle = '#ff9ec9'
    for (const [cx, cy] of [[96, 96], [W - 96, 96], [96, H - 96], [W - 96, H - 96]] as const) {
      x.beginPath()
      x.arc(cx, cy, 14, 0, Math.PI * 2)
      x.fill()
      x.stroke()
    }
    txt('BIRTHDAY ARC  ✦  CERTIFICATE', 34, 160, jp, '#ec4899')
    txt('ใบประกาศเกียรติคุณ', 96, 270, th, INK)
    x.fillStyle = '#ffd166'
    x.fillRect(W / 2 - 150, 335, 300, 8)
    txt('มอบให้', 46, 430, th, INK)
    txt(TITA.name, 170, 560, jp, '#ec4899')
    x.fillStyle = INK
    x.fillRect(200, 650, W - 400, 5)
    txt(`ผู้ผ่าน Birthday Arc ปีที่ ${TITA.age}`, 50, 735, th)
    txt('ด้วยความน่ารักระดับ SSR', 50, 805, th)
    txt(`สำรวจครบ ${t.progress.value}%`, 56, 920, th, '#ec4899')
    txt(`สติกเกอร์ลับ ${t.state.stickers.length}/${t.STICKERS.length} ชิ้น  ・  ภารกิจ ${t.state.quests.length}/${t.QUESTS.length}`, 38, 990, th)
    txt(today(), 40, 1105, jp)
    txt(TITA.from, 34, 1165, th, INK)
    // ribbon seal
    x.fillStyle = '#ff7eb6'
    x.lineWidth = 6
    for (const sgn of [-1, 1]) {
      x.beginPath()
      x.moveTo(230 + sgn * 30, 1090)
      x.lineTo(230 + sgn * 90, 1240)
      x.lineTo(230 + sgn * 50, 1215)
      x.lineTo(230 + sgn * 10, 1250)
      x.closePath()
      x.fill()
      x.stroke()
    }
    x.fillStyle = '#ffd166'
    x.beginPath()
    x.arc(230, 1080, 100, 0, Math.PI * 2)
    x.fill()
    x.stroke()
    x.lineWidth = 3
    x.beginPath()
    x.arc(230, 1080, 80, 0, Math.PI * 2)
    x.stroke()
    txt('SSR', 62, 1082, jp, '#fff')
    // hanko
    x.save()
    x.translate(850, 1130)
    x.rotate(-0.12)
    x.strokeStyle = '#d6203a'
    x.lineWidth = 9
    x.strokeRect(-85, -85, 170, 170)
    x.lineWidth = 3
    x.strokeRect(-72, -72, 144, 144)
    x.font = `78px ${jp}`
    x.fillStyle = '#d6203a'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.fillText('認', 0, -34)
    x.fillText('定', 0, 38)
    x.restore()
    cert.value = c.toDataURL('image/png')
    t.fireworks()
  } catch {
    t.toast('สร้างใบประกาศไม่สำเร็จ', '😿')
  }
  certBusy.value = false
}

/* ---------- treasure ---------- */
const GRID = 21
function qrPath(code: string) {
  let seed = 7
  for (const ch of code) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
  const inFinder = (r: number, c: number) => (r < 8 && c < 8) || (r < 8 && c >= GRID - 8) || (r >= GRID - 8 && c < 8)
  const finder = (r: number, c: number) => {
    const rr = r >= GRID - 8 ? r - (GRID - 8) : r
    const cc = c >= GRID - 8 ? c - (GRID - 8) : c
    if (rr === 7 || cc === 7) return false
    const d = Math.max(Math.abs(rr - 3), Math.abs(cc - 3))
    return d !== 2
  }
  let d = ''
  for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
      const on = inFinder(r, c) ? finder(r, c) : rnd() > 0.52
      if (on) d += `M${c} ${r}h1v1h-1z`
    }
  }
  return d
}
const QR = qrPath(TITA.treasure.code)
const treasure = ref(false)
const peek = ref(false)
const opened = ref(false)
const unlocked = computed(() => t.progress.value >= 80 || peek.value)
const need = computed(() => Math.min(100, (t.progress.value / 80) * 100))
let pressTimer: ReturnType<typeof setTimeout> | null = null
const pressing = ref(false)
function celebrate() {
  opened.value = false
  later(() => {
    opened.value = true
    t.sfx('fanfare')
    t.buzz([30, 40, 60])
    t.fireworks()
  }, 450)
}
function openTreasure() {
  t.sfx('tap')
  treasure.value = true
  peek.value = false
  opened.value = false
  if (t.progress.value >= 80) celebrate()
  else t.sfx('wrong')
}
function closeTreasure() {
  treasure.value = false
  peek.value = false
  opened.value = false
  clearPress()
}
function startPress() {
  if (unlocked.value) return
  pressing.value = true
  pressTimer = setTimeout(() => {
    pressing.value = false
    pressTimer = null
    peek.value = true
    t.sfx('unlock')
    celebrate()
  }, 1500)
}
function clearPress() {
  pressing.value = false
  if (pressTimer) clearTimeout(pressTimer)
  pressTimer = null
}

/* ---------- reset ---------- */
const sure = ref(false)
function resetAll() {
  if (!sure.value) {
    sure.value = true
    t.sfx('wrong')
    later(() => { sure.value = false }, 3500)
    return
  }
  t.reset()
}

watch(() => props.active, (a) => {
  if (!a) { closeCredits(); closeTreasure(); sure.value = false }
})
onBeforeUnmount(() => {
  clearScene()
  clearPress()
})
</script>

<template>
  <div class="ti-fin">
    <svg
      class="ti-fin-defs"
      width="0"
      height="0"
      aria-hidden="true"
    >
      <symbol
        id="ti-fin-cat"
        viewBox="0 0 100 100"
      >
        <g
          stroke="#4a2f6b"
          stroke-width="3.5"
          stroke-linejoin="round"
          stroke-linecap="round"
        >
          <path
            d="M18 44 L16 12 L40 28 Z"
            fill="#fffaf3"
          />
          <path
            d="M82 44 L84 12 L60 28 Z"
            fill="#fffaf3"
          />
          <path
            d="M22 38 L21 20 L33 29 Z M78 38 L79 20 L67 29 Z"
            fill="#ffb8d9"
            stroke="none"
          />
          <ellipse
            cx="50"
            cy="58"
            rx="38"
            ry="32"
            fill="#fffaf3"
          />
          <path
            d="M44 29 Q50 36 56 29"
            fill="none"
          />
          <path
            d="M8 58 L24 60 M8 68 L24 66 M92 58 L76 60 M92 68 L76 66"
            fill="none"
            stroke-width="2.5"
          />
        </g>
        <ellipse
          cx="35"
          cy="56"
          rx="5.5"
          ry="7.5"
          fill="#4a2f6b"
        />
        <ellipse
          cx="65"
          cy="56"
          rx="5.5"
          ry="7.5"
          fill="#4a2f6b"
        />
        <circle
          cx="37"
          cy="53"
          r="2"
          fill="#fff"
        />
        <circle
          cx="67"
          cy="53"
          r="2"
          fill="#fff"
        />
        <ellipse
          cx="26"
          cy="68"
          rx="7"
          ry="4.5"
          fill="#ff9ec9"
          opacity=".75"
        />
        <ellipse
          cx="74"
          cy="68"
          rx="7"
          ry="4.5"
          fill="#ff9ec9"
          opacity=".75"
        />
        <path
          d="M45 69 Q50 75 50 69 Q50 75 55 69"
          fill="none"
          stroke="#4a2f6b"
          stroke-width="3"
          stroke-linecap="round"
        />
        <ellipse
          cx="50"
          cy="63"
          rx="3.5"
          ry="2.5"
          fill="#ff7eb6"
          stroke="#4a2f6b"
          stroke-width="2"
        />
      </symbol>
    </svg>

    <header class="ti-fin-head">
      <h2 class="ti-outline ti-jp ti-fin-title">
        おめでとう!
      </h2>
      <p class="ti-fin-hb">
        Happy Birthday {{ TITA.name }}
      </p>
      <p class="ti-fin-from">
        {{ TITA.from }}
      </p>
    </header>

    <section class="ti-fin-prog ti-card">
      <div class="ti-fin-ring">
        <svg
          viewBox="0 0 120 120"
          class="ti-fin-ringsvg"
          role="img"
          :aria-label="`สำรวจแล้ว ${t.progress.value}%`"
        >
          <circle
            cx="60"
            cy="60"
            :r="R"
            fill="none"
            stroke="#e9e0ff"
            stroke-width="10"
          />
          <circle
            cx="60"
            cy="60"
            :r="R"
            fill="none"
            stroke="#ff7eb6"
            stroke-width="10"
            stroke-linecap="round"
            :stroke-dasharray="dash"
            transform="rotate(-90 60 60)"
            class="ti-fin-arc"
          />
        </svg>
        <svg
          class="ti-fin-cat"
          viewBox="0 0 100 100"
          aria-hidden="true"
        ><use href="#ti-fin-cat" /></svg>
        <span class="ti-fin-pct ti-jp">{{ t.progress.value }}%</span>
      </div>
      <p class="ti-fin-msg">
        {{ msg }}
      </p>
      <div class="ti-fin-slots">
        <button
          v-for="s in t.STICKERS"
          :key="s.id"
          class="ti-fin-slot"
          :class="{ 'is-found': t.state.stickers.includes(s.id) }"
          :aria-label="t.state.stickers.includes(s.id) ? s.label : 'สติกเกอร์ที่ยังไม่เจอ'"
          @click="slot(s)"
        >
          {{ t.state.stickers.includes(s.id) ? s.emoji : '?' }}
        </button>
      </div>
    </section>

    <div class="ti-fin-btns">
      <button
        class="ti-btn ti-fin-big"
        @click="openCredits"
      >
        <span class="ti-fin-bi">🎬</span>ดูเครดิตตอนจบ
      </button>
      <button
        class="ti-btn is-sun ti-fin-big"
        :disabled="certBusy"
        @click="makeCert"
      >
        <span class="ti-fin-bi">🏆</span>รับใบประกาศ
      </button>
      <button
        class="ti-btn is-lav ti-fin-big"
        @click="openTreasure"
      >
        <span class="ti-fin-bi">🧰</span>สมบัติลับ
      </button>
    </div>

    <footer class="ti-fin-foot">
      <button
        class="ti-btn is-ghost is-sm ti-fin-reset"
        @click="resetAll"
      >
        {{ sure ? 'แน่ใจนะ? กดอีกครั้งเพื่อลบทั้งหมด' : '🔄 เริ่มใหม่ทั้งหมด' }}
      </button>
      <span class="ti-fin-end ti-jp">— おしまい —</span>
    </footer>

    <!-- credits overlay -->
    <div
      v-if="stage !== 'off'"
      class="ti-fin-ov"
    >
      <div
        class="ti-fin-stars"
        aria-hidden="true"
      >
        <i
          v-for="(s, i) in stars"
          :key="i"
          :style="{ left: s.x + '%', top: s.y + '%', width: s.s + 'px', height: s.s + 'px', animationDelay: s.d + 's' }"
        />
      </div>

      <div
        v-if="stage === 'roll'"
        class="ti-fin-roll"
        @animationend="onRollEnd"
      >
        <p class="ti-fin-rt ti-jp">
          Happy Birthday<br>{{ TITA.name }}
        </p>
        <div
          v-for="(c, i) in TITA.credits"
          :key="i"
          class="ti-fin-cr"
        >
          <span class="ti-fin-role">{{ c.role }}</span>
          <span class="ti-fin-name">{{ c.name }}</span>
        </div>
        <div class="ti-fin-cr">
          <span class="ti-fin-role">Special Thanks</span>
          <span class="ti-fin-name">YOU ♡</span>
        </div>
      </div>
      <svg
        v-if="stage === 'roll'"
        class="ti-fin-dance"
        viewBox="0 0 100 100"
        aria-hidden="true"
      ><use href="#ti-fin-cat" /></svg>
      <button
        v-if="stage === 'roll'"
        class="ti-btn is-ghost is-sm ti-fin-skip"
        @click="goPost"
      >
        ข้าม ⏭
      </button>

      <div
        v-if="stage === 'post'"
        class="ti-fin-post"
      >
        <p
          v-if="step >= 1"
          class="ti-fin-plabel"
        >
          — ฉากหลังเครดิต —
        </p>
        <svg
          v-if="step >= 2"
          class="ti-fin-walk"
          :class="{ 'is-stop': step >= 3 }"
          viewBox="0 0 100 100"
          aria-hidden="true"
        ><use href="#ti-fin-cat" /></svg>
        <div
          v-if="step >= 3 && step < 4"
          class="ti-fin-vn"
        >
          <b class="ti-fin-vnname">เนโกะ</b>
          <p class="ti-fin-vntext">
            {{ typed }}<span class="ti-fin-caret">▌</span>
          </p>
        </div>
        <div
          v-if="step >= 4"
          class="ti-fin-soon"
        >
          <p class="ti-fin-vntext ti-fin-last">
            {{ TITA.postCredit }}
          </p>
          <p class="ti-fin-card ti-jp">
            ภาค 23 ・ COMING SOON
          </p>
        </div>
      </div>

      <button
        class="ti-icon-btn ti-fin-x"
        aria-label="ปิด"
        @click="closeCredits"
      >
        ✕
      </button>
    </div>

    <!-- certificate modal -->
    <div
      v-if="cert"
      class="ti-fin-modal"
      @click.self="cert = ''"
    >
      <img
        :src="cert"
        class="ti-fin-certimg"
        alt="ใบประกาศเกียรติคุณ"
      >
      <div class="ti-fin-macts">
        <button
          class="ti-btn is-sun"
          @click="saveImage(cert, `${TITA.name.toLowerCase()}-certificate.png`)"
        >
          💾 บันทึก
        </button>
        <button
          class="ti-btn is-ghost"
          @click="cert = ''"
        >
          ปิด
        </button>
      </div>
    </div>

    <!-- treasure modal -->
    <div
      v-if="treasure"
      class="ti-fin-modal"
      @click.self="closeTreasure"
    >
      <div class="ti-fin-tcard ti-card">
        <svg
          viewBox="0 0 120 100"
          class="ti-fin-chest"
          :class="{ 'is-open': opened }"
          aria-hidden="true"
        >
          <g
            v-if="opened"
            class="ti-fin-glow"
          >
            <circle
              cx="60"
              cy="50"
              r="44"
              fill="#ffe27a"
              opacity=".55"
            />
          </g>
          <g
            stroke="#4a2f6b"
            stroke-width="3.5"
            stroke-linejoin="round"
          >
            <rect
              x="14"
              y="50"
              width="92"
              height="42"
              rx="6"
              fill="#c98b4e"
            />
            <rect
              x="50"
              y="50"
              width="20"
              height="42"
              fill="#ffd166"
            />
            <g class="ti-fin-lid">
              <path
                d="M14 50 V38 Q14 18 60 18 Q106 18 106 38 V50 Z"
                fill="#e0a060"
              />
              <rect
                x="50"
                y="26"
                width="20"
                height="24"
                fill="#ffd166"
              />
            </g>
            <rect
              v-if="!opened"
              x="53"
              y="44"
              width="14"
              height="14"
              rx="3"
              fill="#a78bfa"
            />
          </g>
        </svg>

        <template v-if="unlocked">
          <p class="ti-fin-tt">
            {{ peek && t.progress.value < 80 ? 'โหมดแอบดู (พรีวิว)' : 'ปลดล็อกแล้ว!' }}
          </p>
          <p
            v-if="opened"
            class="ti-fin-clue"
          >
            {{ TITA.treasure.clue }}
          </p>
          <div
            v-if="opened"
            class="ti-fin-qr"
          >
            <svg
              :viewBox="`-1 -1 ${GRID + 2} ${GRID + 2}`"
              shape-rendering="crispEdges"
              aria-hidden="true"
            >
              <rect
                x="-1"
                y="-1"
                :width="GRID + 2"
                :height="GRID + 2"
                fill="#fff"
              />
              <path
                :d="QR"
                fill="#4a2f6b"
              />
            </svg>
            <span class="ti-fin-code ti-jp">{{ TITA.treasure.code }}</span>
          </div>
        </template>
        <template v-else>
          <p class="ti-fin-tt">
            🔒 ปลดล็อกเมื่อสำรวจครบ 80%
          </p>
          <div class="ti-fin-bar">
            <i :style="{ width: need + '%' }" />
            <span>{{ t.progress.value }} / 80%</span>
          </div>
          <button
            class="ti-fin-lock"
            :class="{ 'is-press': pressing }"
            aria-label="แอบดู (กดค้าง)"
            @pointerdown="startPress"
            @pointerup="clearPress"
            @pointerleave="clearPress"
            @pointercancel="clearPress"
            @contextmenu.prevent
          >
            🔒
          </button>
          <p class="ti-fin-peek">
            แอบดู (พรีวิว) — กดค้างที่แม่กุญแจ 1.5 วินาที
          </p>
        </template>
        <button
          class="ti-btn is-ghost is-sm"
          @click="closeTreasure"
        >
          ปิด
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ti-fin { width: 100%; max-width: 440px; display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; }
.ti-fin-defs { position: absolute; width: 0; height: 0; overflow: hidden; }
.ti-fin-head { display: flex; flex-direction: column; align-items: center; gap: 2px; }
.ti-fin-title { margin: 0; font-size: clamp(32px, 11vw, 46px); line-height: 1.1; animation: ti-fin-bob 2.4s ease-in-out infinite; }
.ti-fin-hb { margin: 0; font-family: 'Mitr', sans-serif; font-size: 18px; color: var(--ink); }
.ti-fin-from { margin: 0; font-size: 12px; color: var(--ink); opacity: .7; }

.ti-fin-prog { width: 100%; padding: 10px 12px; display: flex; flex-direction: column; align-items: center; gap: 6px; }
.ti-fin-ring { position: relative; width: 118px; height: 118px; }
.ti-fin-ringsvg { width: 100%; height: 100%; }
.ti-fin-arc { transition: stroke-dasharray .8s ease; }
.ti-fin-cat { position: absolute; left: 27px; top: 22px; width: 64px; height: 64px; }
.ti-fin-pct {
  position: absolute; left: 50%; bottom: -2px; transform: translateX(-50%); font-size: 12px; background: var(--pink); color: #fff;
  border: 2px solid var(--ink); border-radius: 10px; padding: 0 8px; line-height: 18px;
}
.ti-fin-msg { margin: 4px 0 0; font-family: 'Mitr', sans-serif; font-size: 14px; color: var(--ink); }
.ti-fin-slots { display: grid; grid-template-columns: repeat(8, 1fr); gap: 4px; width: 100%; }
.ti-fin-slot {
  aspect-ratio: 1; min-width: 0; border-radius: 10px; border: 2.5px dashed var(--lav); background: var(--lav-soft); color: var(--lav);
  font-size: 18px; font-family: 'Mochiy Pop One', sans-serif; padding: 0; cursor: pointer;
}
.ti-fin-slot.is-found { border: 2.5px solid var(--ink); background: #fff; box-shadow: 2px 2px 0 var(--ink); animation: ti-fin-pop .5s ease both; }

.ti-fin-btns { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; width: 100%; }
.ti-fin-big { flex-direction: column; min-height: 58px; padding: 6px 4px; font-size: 12px; line-height: 1.2; gap: 2px; }
.ti-fin-bi { display: block; font-size: 20px; line-height: 1; }
.ti-fin-foot { display: flex; flex-direction: column; align-items: center; gap: 4px; }
.ti-fin-reset { min-height: 40px; font-size: 12px; }
.ti-fin-end { font-size: 12px; color: var(--ink); opacity: .6; }

/* overlays */
.ti-fin-ov {
  position: fixed; inset: 0; z-index: 70; overflow: hidden; color: #fff;
  background: linear-gradient(180deg, #1c0f3d, #3b1d6e 55%, #6a2f8a);
}
.ti-fin-stars i { position: absolute; border-radius: 50%; background: #fff; animation: ti-fin-twinkle 2.4s ease-in-out infinite; }
.ti-fin-roll {
  position: absolute; left: 0; right: 0; top: 0; padding: 0 24px 40vh; display: flex; flex-direction: column; align-items: center; gap: 26px;
  animation: ti-fin-roll 18s linear forwards;
}
.ti-fin-rt { margin: 0 0 18px; font-size: 30px; line-height: 1.3; color: #ffd6ec; text-shadow: 3px 3px 0 #ec4899; }
.ti-fin-cr { display: flex; flex-direction: column; gap: 4px; }
.ti-fin-role { font-size: 12px; letter-spacing: .2em; text-transform: uppercase; color: #c9b8ff; }
.ti-fin-name { font-family: 'Mitr', sans-serif; font-size: 24px; color: #fff; line-height: 1.25; }
.ti-fin-dance { position: absolute; right: 12px; bottom: 14px; width: 74px; height: 74px; transform-origin: 50% 100%; animation: ti-fin-dance .7s ease-in-out infinite; }
.ti-fin-skip { position: absolute; left: 14px; bottom: calc(14px + env(safe-area-inset-bottom)); }
.ti-fin-x { position: absolute; top: calc(10px + env(safe-area-inset-top)); right: 12px; z-index: 3; color: var(--ink); }

.ti-fin-post { position: absolute; inset: 0; background: #000; animation: ti-fin-fade 1s ease both; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; padding: 20px; }
.ti-fin-plabel { margin: 0; font-size: 12px; letter-spacing: .25em; color: #c9b8ff; animation: ti-fin-fade 1s ease both; }
.ti-fin-walk { width: 96px; height: 96px; animation: ti-fin-walk 2.6s ease-out both, ti-fin-hop .35s ease-in-out 7; }
.ti-fin-walk.is-stop { animation: none; }
.ti-fin-vn, .ti-fin-soon {
  width: 100%; max-width: 360px; border: 3px solid #fff; border-radius: 14px; background: rgba(40, 20, 80, .9); padding: 10px 14px 14px; text-align: left; position: relative; margin-top: 6px;
}
.ti-fin-vnname { display: inline-block; position: absolute; top: -14px; left: 12px; background: var(--pink); border: 2px solid #fff; border-radius: 10px; padding: 0 10px; font-family: 'Mitr', sans-serif; font-size: 13px; }
.ti-fin-vntext { margin: 6px 0 0; font-size: 15px; line-height: 1.5; min-height: 4.5em; }
.ti-fin-last { min-height: 0; margin-bottom: 8px; }
.ti-fin-caret { animation: ti-fin-blink .8s steps(2) infinite; }
.ti-fin-soon { text-align: center; animation: ti-fin-pop .6s ease both; }
.ti-fin-card { margin: 0; font-size: 20px; color: #ffe27a; text-shadow: 2px 2px 0 #ec4899; }

.ti-fin-modal {
  position: fixed; inset: 0; z-index: 70; background: rgba(74, 47, 107, .85); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 16px;
}
.ti-fin-certimg { max-width: min(86vw, 420px); max-height: calc(100dvh - 120px); object-fit: contain; border: 3px solid var(--ink); border-radius: 6px; background: #fff; box-shadow: 5px 5px 0 var(--ink); animation: ti-fin-pop .5s ease both; }
.ti-fin-macts { display: flex; gap: 10px; }
.ti-fin-tcard { width: min(86vw, 340px); padding: 14px 16px; display: flex; flex-direction: column; align-items: center; gap: 8px; max-height: 92dvh; overflow-y: auto; }
.ti-fin-chest { width: 120px; height: 100px; overflow: visible; }
.ti-fin-lid { transform-box: fill-box; transform-origin: 0 100%; transition: transform .5s cubic-bezier(.3, 1.5, .5, 1); }
.ti-fin-chest.is-open .ti-fin-lid { transform: rotate(-32deg) translateY(-4px); }
.ti-fin-glow { animation: ti-fin-pop .6s ease both; }
.ti-fin-tt { margin: 0; font-family: 'Mitr', sans-serif; font-size: 16px; color: var(--ink); }
.ti-fin-clue { margin: 0; font-size: 14px; line-height: 1.5; color: var(--ink); animation: ti-fin-pop .5s ease both; }
.ti-fin-qr { display: flex; flex-direction: column; align-items: center; gap: 4px; animation: ti-fin-pop .6s .15s ease both; }
.ti-fin-qr svg { width: 120px; height: 120px; border: 3px solid var(--ink); border-radius: 8px; }
.ti-fin-code { font-size: 15px; color: var(--pink-deep); letter-spacing: .12em; }
.ti-fin-bar { position: relative; width: 100%; height: 22px; border: 3px solid var(--ink); border-radius: 12px; background: #fff; overflow: hidden; }
.ti-fin-bar i { position: absolute; inset: 0 auto 0 0; background: linear-gradient(90deg, var(--pink), var(--sun)); transition: width .6s; }
.ti-fin-bar span { position: relative; font-size: 11px; line-height: 16px; color: var(--ink); font-weight: 700; }
.ti-fin-lock { width: 52px; height: 52px; border-radius: 50%; border: 3px solid var(--ink); background: var(--lav-soft); font-size: 24px; cursor: pointer; touch-action: none; user-select: none; -webkit-user-select: none; }
.ti-fin-lock.is-press { animation: ti-fin-shake .15s linear infinite; background: var(--sun); }
.ti-fin-peek { margin: 0; font-size: 11px; color: var(--ink); opacity: .6; }

@keyframes ti-fin-bob { 0%, 100% { transform: translateY(0) rotate(-1.5deg); } 50% { transform: translateY(-4px) rotate(1.5deg); } }
@keyframes ti-fin-pop { 0% { transform: scale(.6); opacity: 0; } 70% { transform: scale(1.08); opacity: 1; } 100% { transform: scale(1); } }
@keyframes ti-fin-roll { from { transform: translateY(100dvh); } to { transform: translateY(-100%); } }
@keyframes ti-fin-twinkle { 0%, 100% { opacity: .25; } 50% { opacity: 1; } }
@keyframes ti-fin-dance { 0%, 100% { transform: translateY(0) rotate(-8deg) scaleY(1); } 50% { transform: translateY(-14px) rotate(8deg) scaleY(1.05); } }
@keyframes ti-fin-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes ti-fin-walk { from { transform: translateX(120vw); } to { transform: translateX(0); } }
@keyframes ti-fin-hop { 0%, 100% { margin-top: 0; } 50% { margin-top: -10px; } }
@keyframes ti-fin-blink { 50% { opacity: 0; } }
@keyframes ti-fin-shake { 0%, 100% { transform: translateX(-2px); } 50% { transform: translateX(2px); } }

@media (max-height: 640px) {
  .ti-fin { gap: 6px; }
  .ti-fin-title { font-size: 32px; }
  .ti-fin-ring { width: 96px; height: 96px; }
  .ti-fin-cat { left: 22px; top: 18px; width: 52px; height: 52px; }
  .ti-fin-big { min-height: 52px; }
}
@media (prefers-reduced-motion: reduce) {
  .ti-fin-title, .ti-fin-dance, .ti-fin-stars i { animation: none; }
  .ti-fin-roll { animation-duration: 30s; }
}
</style>
