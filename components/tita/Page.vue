<script setup lang="ts">
/* "Full option" anime birthday page shell, shared by /tita and /tonnam.
 * Content: utils/<name>Content.ts (passed as `content`) · state/sfx/quests: composables/useTita.ts
 * Sections: components/tita/*.vue (each one full screen, scroll-snapped) */
import { ref, computed, watch, provide, onMounted, onBeforeUnmount, nextTick } from 'vue'
import type { BirthdayContent } from '~/utils/titaContent'

const props = defineProps<{
  content: BirthdayContent
  /** localStorage namespace, e.g. 'tita' → keys tita-v1, tita-v1:* */
  ns: string
  /** localStorage key for the gacha album */
  gachaKey: string
}>()
const TITA = props.content
provide(TITA_CONTENT_KEY, TITA)

useHead({
  title: `Happy Birthday ${TITA.name}! 🎂`,
  meta: [
    { name: 'description', content: `お誕生日おめでとう ${TITA.name}!` },
    { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
    { name: 'theme-color', content: '#ff9ccb' },
  ],
})

const t = useTita()
t.setNamespace(props.ns)

const SECTIONS = [
  { label: 'เปิดตัว', kanji: '始', bg: '#ffe9f5, #f3e8ff' },
  { label: 'EP.1 เป่าเทียน', kanji: '壱', bg: '#fff1e0, #ffe3f1' },
  { label: 'EP.2 การ์ดอวยพร', kanji: '弐', bg: '#e9f4ff, #f1e9ff' },
  { label: 'EP.3 จดหมาย', kanji: '参', bg: '#fff8ec, #ffeef3' },
  { label: 'EP.4 ควิซ', kanji: '肆', bg: '#eef0ff, #ffe9f5' },
  { label: 'EP.5 ความทรงจำ', kanji: '伍', bg: '#fff4e6, #e9f6ff' },
  { label: 'EP.6 เซียมซี', kanji: '陸', bg: '#ffecec, #fff6e0' },
  { label: 'EP.7 มินิเกม', kanji: '漆', bg: '#e6f7ff, #eafff4' },
  { label: 'EP.8 กาชา', kanji: '捌', bg: '#f3e8ff, #ffe9f5' },
  { label: 'EP.9 ตู้ถ่ายรูป', kanji: '玖', bg: '#ffe9f5, #fff4d6' },
  { label: 'EP.10 ป้ายอธิษฐาน', kanji: '拾', bg: '#fff6e6, #efe6ff' },
  { label: 'EP.11 คูปอง', kanji: '福', bg: '#ffeef6, #e9fbf2' },
  { label: 'ตอนจบ', kanji: '終', bg: '#f1e9ff, #ffe3f1' },
]
const OMIKUJI_IDX = 6

/* ---------- gate ---------- */
const opened = ref(false)
function onOpen() {
  opened.value = true
  t.complete('gate')
  t.startMusic()
  nextTick(() => {
    t.fireworks()
    scroller.value?.focus({ preventScroll: true })
    narrate(current.value)
  })
}
function replayGate() {
  sheet.value = false
  opened.value = false
  scroller.value?.scrollTo({ top: 0 })
}

/* ---------- sections / nav ---------- */
const scroller = ref<HTMLElement | null>(null)
const current = ref(0)
const seen = ref<number[]>([])
function goTo(i: number) {
  const el = scroller.value?.querySelectorAll<HTMLElement>('.ti-snap')[i]
  el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

/* ---------- mascot narrator (types each line) ---------- */
const narrated = t.persist<number[]>('narrated', [])
let narrateTimer: ReturnType<typeof setTimeout> | null = null
function narrate(i: number) {
  if (!opened.value || narrated.value.includes(i)) return
  if (narrateTimer) clearTimeout(narrateTimer)
  narrateTimer = setTimeout(() => {
    if (current.value !== i || narrated.value.includes(i)) return
    narrated.value = [...narrated.value, i]
    t.say(TITA.narration[i] ?? [])
  }, 700)
}
const typed = ref('')
const typing = ref(false)
let typeTimer: ReturnType<typeof setInterval> | null = null
const dialogLine = computed(() => (t.state.dialog ? t.state.dialog.lines[t.state.dialog.i] ?? '' : ''))
watch(dialogLine, (line) => {
  if (typeTimer) clearInterval(typeTimer)
  const chars = Array.from(line)
  typed.value = ''
  if (!chars.length) { typing.value = false; return }
  typing.value = true
  let k = 0
  typeTimer = setInterval(() => {
    typed.value += chars[k++]
    if (k % 3 === 0) t.sfx('blip')
    if (k >= chars.length) { clearInterval(typeTimer!); typeTimer = null; typing.value = false }
  }, 32)
})
function onDialogTap() {
  if (typing.value) {
    if (typeTimer) clearInterval(typeTimer)
    typeTimer = null
    typed.value = dialogLine.value
    typing.value = false
    return
  }
  t.sfx('tap')
  t.advance()
}
function closeDialog() { t.state.dialog = null }

/* ---------- quest sheet ---------- */
const sheet = ref(false)
const questsDone = computed(() => t.state.quests.length)
const confirmReset = ref(false)
function openSheet() { sheet.value = true; confirmReset.value = false; t.sfx('tap') }
function toggleNarrator() { t.state.narrator = !t.state.narrator; t.save(); if (!t.state.narrator) t.state.dialog = null }
function replayNarration() { narrated.value = []; sheet.value = false; nextTick(() => narrate(current.value)) }
async function turnOnMotion() {
  const ok = await t.enableMotion()
  t.toast(ok ? 'เปิดโหมดเขย่า/เอียงแล้ว! ลองเขย่าดู' : 'อุปกรณ์นี้ใช้โหมดเขย่าไม่ได้ ใช้ปุ่มแทนนะ', ok ? '📳' : '🙏')
}
const stickerHint = ref('')

/* HUD ticket bump */
const ticketBump = ref(false)
watch(() => t.state.tickets, (n, o) => {
  if (n > o) { ticketBump.value = false; nextTick(() => { ticketBump.value = true }) }
})

/* ---------- petals (+ one golden petal = hidden sticker) ---------- */
const petals = Array.from({ length: 16 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 9301 + n * 49297) + 1) / 2)
  return {
    left: `${Math.round(r(1) * 100)}%`,
    size: `${9 + Math.round(r(2) * 10)}px`,
    duration: `${10 + Math.round(r(3) * 9)}s`,
    delay: `-${Math.round(r(4) * 18)}s`,
    drift: `${Math.round((r(5) - 0.5) * 160)}px`,
  }
})
const goldPetalGone = ref(false)
function catchGoldPetal(e: MouseEvent) {
  goldPetalGone.value = true
  t.findSticker('petal', { x: e.clientX, y: e.clientY })
}

/* ---------- confetti / sparkles canvas ---------- */
const canvas = ref<HTMLCanvasElement | null>(null)
type Piece = { x: number; y: number; vx: number; vy: number; rot: number; vr: number; w: number; h: number; color: string; life: number; max: number; shape: 0 | 1 | 2; g: number }
const COLORS = ['#ff7eb6', '#ffd166', '#a78bfa', '#7cc8ff', '#ffffff', '#f472b6', '#8fe3c4']
let pieces: Piece[] = []
let raf = 0
let reduceMotion = false

function resize() {
  const c = canvas.value
  if (!c) return
  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  c.width = window.innerWidth * dpr
  c.height = window.innerHeight * dpr
  c.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0)
}
function burst(x: number, y: number, count = 80) {
  if (reduceMotion) count = Math.min(count, 25)
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2
    const s = 4 + Math.random() * 9
    const life = 150 + Math.random() * 60
    pieces.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 6,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
      w: 6 + Math.random() * 6, h: 8 + Math.random() * 8,
      color: COLORS[Math.floor(Math.random() * COLORS.length)]!,
      life, max: life, shape: Math.random() < 0.25 ? 1 : Math.random() < 0.15 ? 2 : 0, g: 0.22,
    })
  }
  if (!raf) raf = requestAnimationFrame(tick)
}
function sparkle(x: number, y: number) {
  const n = reduceMotion ? 2 : 6
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const s = 1.5 + Math.random() * 2.5
    pieces.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.2,
      w: 7 + Math.random() * 6, h: 0, color: COLORS[Math.floor(Math.random() * 4)]!,
      life: 34, max: 34, shape: 2, g: 0.04,
    })
  }
  if (!raf) raf = requestAnimationFrame(tick)
}
function star(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath()
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    ctx.lineTo(Math.cos(a + Math.PI / 4) * r * 0.35, Math.sin(a + Math.PI / 4) * r * 0.35)
  }
  ctx.closePath()
  ctx.fill()
}
function tick() {
  const c = canvas.value
  const ctx = c?.getContext('2d')
  if (!c || !ctx) { raf = 0; return }
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
  pieces = pieces.filter(p => p.life > 0 && p.y < window.innerHeight + 40)
  for (const p of pieces) {
    p.vy += p.g
    p.vx *= 0.985
    p.x += p.vx
    p.y += p.vy
    p.rot += p.vr
    p.life--
    ctx.save()
    ctx.globalAlpha = p.shape === 2 ? p.life / p.max : Math.min(1, p.life / 40)
    ctx.translate(p.x, p.y)
    ctx.rotate(p.rot)
    ctx.fillStyle = p.color
    if (p.shape === 1) {
      ctx.beginPath()
      ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2)
      ctx.fill()
    } else if (p.shape === 2) {
      ctx.strokeStyle = '#4a2f6b'
      ctx.lineWidth = 1.2
      star(ctx, p.w)
      ctx.stroke()
    } else {
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.rot * 2)) + 2)
    }
    ctx.restore()
  }
  raf = pieces.length ? requestAnimationFrame(tick) : 0
}
function fireworks() {
  const w = window.innerWidth
  const h = window.innerHeight
  burst(w * 0.2, h * 0.4, 90)
  setTimeout(() => burst(w * 0.8, h * 0.35, 90), 250)
  setTimeout(() => burst(w * 0.5, h * 0.25, 120), 500)
}

/* tap anywhere → tiny sparkles (+ unlock iOS audio on first touch) */
function onPagePointer(e: PointerEvent) {
  t.unlockAudio()
  if (e.pointerType !== 'mouse' || e.button === 0) sparkle(e.clientX, e.clientY)
}

/* shake anywhere (except the omikuji section, which uses it) → fireworks */
t.onShake(() => {
  if (!opened.value || current.value === OMIKUJI_IDX) return
  fireworks()
  t.sfx('pop')
  t.buzz(40)
})

/* ---------- lifecycle ---------- */
let secIo: IntersectionObserver | null = null
onMounted(() => {
  t.load()
  reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  t.bindFx({ burst, fireworks, sparkle })
  resize()
  window.addEventListener('resize', resize)
  if (t.isDone('gate')) opened.value = true
  goldPetalGone.value = t.hasSticker('petal')

  secIo = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue
      const i = Number((en.target as HTMLElement).dataset.idx)
      current.value = i
      if (!seen.value.includes(i)) seen.value = [...seen.value, i]
      narrate(i)
    }
  }, { root: scroller.value, threshold: 0.55 })
  scroller.value?.querySelectorAll('.ti-snap').forEach(s => secIo!.observe(s))
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', resize)
  secIo?.disconnect()
  cancelAnimationFrame(raf)
  raf = 0
  if (typeTimer) clearInterval(typeTimer)
  if (narrateTimer) clearTimeout(narrateTimer)
  t.stopMusic()
  t.bindFx({ burst: null, fireworks: null, sparkle: null })
  t.state.dialog = null
})
</script>

<template>
  <div ref="scroller" class="ti-page" tabindex="-1" @pointerdown.passive="onPagePointer">
    <!-- ===== sections ===== -->
    <section
      v-for="(s, i) in SECTIONS" :key="i" class="ti-snap" :class="{ 'is-seen': seen.includes(i) }" :data-idx="i"
      :style="{ background: `linear-gradient(180deg, ${s.bg})` }">
      <div class="ti-deco" :data-kanji="s.kanji" aria-hidden="true" />
      <div class="ti-body">
        <TitaHero v-if="i === 0" :active="opened && current === 0" />
        <TitaCake v-else-if="i === 1" :active="current === 1" />
        <TitaCards v-else-if="i === 2" :active="current === 2" />
        <TitaLetter v-else-if="i === 3" :active="current === 3" />
        <TitaQuiz v-else-if="i === 4" :active="current === 4" />
        <TitaTimeline v-else-if="i === 5" :active="current === 5" />
        <TitaOmikuji v-else-if="i === 6" :active="current === 6" />
        <TitaCatch v-else-if="i === 7" :active="current === 7" />
        <div v-else-if="i === 8" class="ti-gacha">
          <header class="ti-head">
            <span class="ti-ep">EP.8</span>
            <h2 class="ti-title">ตู้กาชาความทรงจำ</h2>
            <p class="ti-sub">ใช้ตั๋ว 🎟️ จากภารกิจ · ตั๋วหมดไปเล่น EP อื่นเพิ่ม</p>
          </header>
          <ClientOnly>
            <BirthdayGacha
              :photos="TITA.gachaPhotos" :message="TITA.gachaMessage" :storage-key="gachaKey"
              :burst="t.burst" :tickets="t.state.tickets" :sfx="t.sfx"
              @spend="t.spendTicket()" @complete="t.complete('gacha')" />
          </ClientOnly>
        </div>
        <TitaBooth v-else-if="i === 9" :active="current === 9" />
        <TitaEma v-else-if="i === 10" :active="current === 10" />
        <TitaCoupons v-else-if="i === 11" :active="current === 11" />
        <TitaFinale v-else :active="current === 12" />
      </div>
    </section>

    <!-- ===== petals (in front, non-interactive) + golden petal sticker ===== -->
    <div class="ti-petals" aria-hidden="true">
      <span
        v-for="(p, i) in petals" :key="i" class="ti-petal"
        :style="{ left: p.left, width: p.size, height: p.size, animationDuration: p.duration, animationDelay: p.delay, '--drift': p.drift }" />
    </div>
    <button
      v-if="opened && !goldPetalGone" class="ti-gold-petal" aria-label="กลีบซากุระสีทอง"
      @click="catchGoldPetal"><span /></button>

    <!-- ===== HUD ===== -->
    <header v-show="opened" class="ti-hud">
      <button class="ti-hud-pill" aria-label="เปิดสมุดภารกิจ" @click="openSheet">
        <svg viewBox="0 0 36 36" class="ti-hud-ring" aria-hidden="true">
          <circle cx="18" cy="18" r="15" fill="none" stroke="#f1e4ff" stroke-width="5" />
          <circle
            cx="18" cy="18" r="15" fill="none" stroke="#ff7eb6" stroke-width="5" stroke-linecap="round"
            :stroke-dasharray="`${(t.progress.value / 100) * 94.25} 94.25`" transform="rotate(-90 18 18)" />
        </svg>
        <b>{{ t.progress.value }}%</b>
      </button>
      <span class="ti-hud-ep">{{ SECTIONS[current]?.label }}</span>
      <div class="ti-hud-right">
        <span class="ti-hud-pill is-ticket" :class="{ bump: ticketBump }" @animationend="ticketBump = false">🎟️ {{ t.state.tickets }}</span>
        <button class="ti-hud-icon" :aria-label="t.state.music ? 'ปิดเพลง' : 'เปิดเพลง'" @click="t.toggleMusic()">
          <span :class="{ 'ti-note-on': t.state.music }">{{ t.state.music ? '🎵' : '🔇' }}</span>
        </button>
      </div>
    </header>

    <!-- ===== side dots ===== -->
    <nav v-show="opened" class="ti-dots" aria-label="ไปยังตอน">
      <button
        v-for="(s, i) in SECTIONS" :key="i" :class="{ on: current === i, done: seen.includes(i) }"
        :aria-label="s.label" @click="goTo(i)" />
    </nav>

    <!-- ===== toasts ===== -->
    <div class="ti-toasts" aria-live="polite">
      <TransitionGroup name="ti-toast">
        <div v-for="ts in t.state.toasts" :key="ts.id" class="ti-toast">
          <span class="ti-toast-ic">{{ ts.icon }}</span>
          <div><b>{{ ts.text }}</b><small v-if="ts.sub">{{ ts.sub }}</small></div>
        </div>
      </TransitionGroup>
    </div>

    <!-- ===== mascot narrator ===== -->
    <Transition name="ti-dlg">
      <div v-if="t.state.dialog && opened" class="ti-dialog" role="dialog" aria-label="เนโกะพูด" @click="onDialogTap">
        <svg class="ti-dialog-cat" viewBox="0 0 80 80" aria-hidden="true">
          <path d="M14 30 L18 6 L34 22 Z" fill="#fff" stroke="#4a2f6b" stroke-width="3" stroke-linejoin="round" />
          <path d="M66 30 L62 6 L46 22 Z" fill="#fff" stroke="#4a2f6b" stroke-width="3" stroke-linejoin="round" />
          <path d="M19 24 L21 13 L28 20 Z M61 24 L59 13 L52 20 Z" fill="#ffb3d1" />
          <ellipse cx="40" cy="44" rx="30" ry="26" fill="#fff" stroke="#4a2f6b" stroke-width="3" />
          <g :class="{ 'ti-talk': typing }">
            <ellipse cx="29" cy="42" rx="4" ry="5.5" fill="#4a2f6b" />
            <ellipse cx="51" cy="42" rx="4" ry="5.5" fill="#4a2f6b" />
            <circle cx="30.5" cy="40" r="1.6" fill="#fff" /><circle cx="52.5" cy="40" r="1.6" fill="#fff" />
          </g>
          <ellipse cx="22" cy="52" rx="5" ry="3" fill="#ffb3d1" /><ellipse cx="58" cy="52" rx="5" ry="3" fill="#ffb3d1" />
          <path :d="typing ? 'M35 52 Q40 60 45 52 Z' : 'M35 52 Q37.5 55 40 52 Q42.5 55 45 52'" fill="#ff8fb8" stroke="#4a2f6b" stroke-width="2" stroke-linejoin="round" />
        </svg>
        <div class="ti-dialog-box">
          <span class="ti-dialog-name">เนโกะ</span>
          <p>{{ typed }}<span v-if="!typing" class="ti-dialog-next">▼</span></p>
        </div>
        <button class="ti-dialog-x" aria-label="ปิดบทพูด" @click.stop="closeDialog">✕</button>
      </div>
    </Transition>

    <!-- ===== quest sheet ===== -->
    <Transition name="ti-sheet">
      <div v-if="sheet" class="ti-sheet-wrap" @click.self="sheet = false">
        <div class="ti-sheet" role="dialog" aria-label="สมุดภารกิจ">
          <div class="ti-sheet-grab" />
          <div class="ti-sheet-top">
            <svg viewBox="0 0 36 36" class="ti-sheet-ring" aria-hidden="true">
              <circle cx="18" cy="18" r="15" fill="#fff" stroke="#f1e4ff" stroke-width="4" />
              <circle
                cx="18" cy="18" r="15" fill="none" stroke="#ff7eb6" stroke-width="4" stroke-linecap="round"
                :stroke-dasharray="`${(t.progress.value / 100) * 94.25} 94.25`" transform="rotate(-90 18 18)" />
              <text x="18" y="21.5" text-anchor="middle" font-size="9" fill="#4a2f6b" font-family="Mochiy Pop One">{{ t.progress.value }}%</text>
            </svg>
            <div>
              <h3>สมุดภารกิจ</h3>
              <p>สำรวจให้ครบ 100% แล้วปลดล็อกของขวัญลับตอนจบ!</p>
            </div>
            <button class="ti-hud-icon" aria-label="ปิด" @click="sheet = false">✕</button>
          </div>

          <h4>ภารกิจ <small>{{ questsDone }}/{{ t.QUESTS.length }}</small></h4>
          <ul class="ti-quests">
            <li v-for="q in t.QUESTS" :key="q.id" :class="{ done: t.isDone(q.id) }">
              <span class="ti-q-ic">{{ q.icon }}</span>
              <span class="ti-q-label">{{ q.label }}</span>
              <span v-if="q.tickets" class="ti-q-reward">+{{ q.tickets }}🎟️</span>
              <span class="ti-q-check">{{ t.isDone(q.id) ? '✔' : '' }}</span>
            </li>
          </ul>

          <h4>สติกเกอร์ลับ <small>{{ t.state.stickers.length }}/{{ t.STICKERS.length }}</small></h4>
          <div class="ti-stickers">
            <button
              v-for="s in t.STICKERS" :key="s.id" class="ti-sticker" :class="{ got: t.hasSticker(s.id) }"
              :aria-label="t.hasSticker(s.id) ? s.label : 'สติกเกอร์ที่ยังไม่เจอ'"
              @click="stickerHint = t.hasSticker(s.id) ? `${s.emoji} ${s.label}` : `คำใบ้: ${s.hint}`">
              {{ t.hasSticker(s.id) ? s.emoji : '?' }}
            </button>
          </div>
          <p class="ti-sticker-hint">{{ stickerHint || 'แตะช่องเพื่อดูคำใบ้' }}</p>

          <h4>ตั้งค่า</h4>
          <div class="ti-settings">
            <button class="ti-btn is-sm is-ghost" @click="t.toggleMusic()">{{ t.state.music ? '🎵 เพลง: เปิด' : '🔇 เพลง: ปิด' }}</button>
            <button class="ti-btn is-sm is-ghost" @click="t.toggleSfx()">{{ t.state.sfx ? '🔊 เสียงเอฟเฟกต์: เปิด' : '🔈 เสียงเอฟเฟกต์: ปิด' }}</button>
            <button class="ti-btn is-sm is-ghost" @click="toggleNarrator">{{ t.state.narrator ? '🐱 ผู้บรรยาย: เปิด' : '🐱 ผู้บรรยาย: ปิด' }}</button>
            <button v-if="t.state.motion !== 'on'" class="ti-btn is-sm is-ghost" @click="turnOnMotion">📳 เปิดโหมดเขย่า/เอียง</button>
            <button class="ti-btn is-sm is-ghost" @click="replayNarration">💬 ฟังผู้บรรยายอีกครั้ง</button>
            <button class="ti-btn is-sm is-ghost" @click="replayGate">🎁 ดูฉากเปิดอีกครั้ง</button>
            <button v-if="!confirmReset" class="ti-btn is-sm is-ghost" @click="confirmReset = true">🔄 เริ่มใหม่ทั้งหมด</button>
            <button v-else class="ti-btn is-sm" @click="t.reset()">ยืนยันลบความคืบหน้าทั้งหมด</button>
          </div>
        </div>
      </div>
    </Transition>

    <canvas ref="canvas" class="ti-confetti" aria-hidden="true" />

    <TitaGate v-if="!opened" @open="onOpen" />
  </div>
</template>

<!-- Global /tita tokens + utility classes (prefixed, shared with components/tita/*) -->
<style>
.ti-page {
  --ink: #4a2f6b;
  --pink: #ff7eb6;
  --pink-deep: #ec4899;
  --lav: #a78bfa;
  --lav-soft: #e9e0ff;
  --sky: #7cc8ff;
  --mint: #8fe3c4;
  --sun: #ffd166;
  --peach: #ffb38a;
  --paper: #fffaf3;
  --cream: #fff8fc;
  color: var(--ink);
  font-family: 'Krub', sans-serif;
}
/* app-wide main.css styles every <header>; neutralise inside /tita */
.ti-page header { background: none; }
.ti-head { display: flex; flex-direction: column; align-items: center; gap: 0.3rem; text-align: center; margin-bottom: 0.8rem; }
.ti-ep {
  font-family: 'Mochiy Pop One', sans-serif; font-size: 0.72rem; letter-spacing: 0.06em;
  background: var(--ink); color: #fff; padding: 0.22rem 0.65rem; border-radius: 7px; transform: rotate(-3deg);
  box-shadow: 2px 2px 0 var(--pink);
}
.ti-title { font-family: 'Mitr', sans-serif; font-size: clamp(1.3rem, 5.6vw, 2rem); line-height: 1.25; margin: 0; color: var(--ink); }
.ti-sub { font-size: 0.86rem; opacity: 0.75; margin: 0; line-height: 1.45; }
.ti-jp { font-family: 'Mochiy Pop One', sans-serif; }
.ti-outline { font-family: 'Mochiy Pop One', sans-serif; color: #fff; -webkit-text-stroke: 2px var(--ink); paint-order: stroke fill; text-shadow: 3px 3px 0 var(--pink); }
.ti-card { background: #fff; border: 3px solid var(--ink); border-radius: 18px; box-shadow: 5px 5px 0 var(--ink); }
.ti-chip {
  display: inline-flex; align-items: center; gap: 0.25rem; background: #fff; border: 2px solid var(--ink);
  border-radius: 999px; padding: 0.15rem 0.6rem; font-size: 0.78rem; line-height: 1.3; white-space: nowrap;
}
.ti-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 0.4rem; min-height: 44px;
  font-family: 'Mitr', sans-serif; font-size: 1rem; line-height: 1.2; color: #fff; text-align: center;
  background: var(--pink); border: 3px solid var(--ink); border-radius: 999px; padding: 0.5rem 1.2rem;
  box-shadow: 3px 3px 0 var(--ink); cursor: pointer; transition: transform 0.08s, box-shadow 0.08s, filter 0.15s;
  -webkit-tap-highlight-color: transparent; touch-action: manipulation; user-select: none;
}
.ti-btn:hover { filter: brightness(1.05); }
.ti-btn:active { transform: translate(2px, 2px); box-shadow: 1px 1px 0 var(--ink); }
.ti-btn:disabled { opacity: 0.5; pointer-events: none; }
.ti-btn:focus-visible, .ti-icon-btn:focus-visible { outline: 3px dashed var(--pink-deep); outline-offset: 3px; }
.ti-btn.is-ghost { background: #fff; color: var(--ink); }
.ti-btn.is-sun { background: var(--sun); color: var(--ink); }
.ti-btn.is-lav { background: var(--lav); }
.ti-btn.is-sm { min-height: 38px; font-size: 0.85rem; padding: 0.3rem 0.85rem; box-shadow: 2px 2px 0 var(--ink); }
.ti-btn.is-block { width: 100%; }
.ti-icon-btn {
  width: 44px; height: 44px; flex: none; display: inline-grid; place-items: center; border-radius: 50%;
  background: #fff; border: 3px solid var(--ink); box-shadow: 2px 2px 0 var(--ink); color: var(--ink);
  font-size: 1.1rem; cursor: pointer; -webkit-tap-highlight-color: transparent; touch-action: manipulation;
}
.ti-icon-btn:active { transform: translate(1px, 1px); box-shadow: 1px 1px 0 var(--ink); }
</style>

<style scoped>
.ti-page {
  position: relative;
  height: 100vh;
  height: 100dvh;
  overflow-x: hidden;
  overflow-y: auto;
  scroll-snap-type: y mandatory;
  overscroll-behavior-y: contain;
  -webkit-overflow-scrolling: touch;
  outline: none;
  touch-action: manipulation;
  background: #ffe9f5;
}
.ti-page :deep(*) { -webkit-tap-highlight-color: transparent; }

/* ---------- sections ---------- */
.ti-snap {
  position: relative;
  min-height: 100vh;
  min-height: 100dvh;
  scroll-snap-align: start;
  scroll-snap-stop: always;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: calc(58px + env(safe-area-inset-top)) 22px calc(16px + env(safe-area-inset-bottom));
}
.ti-deco { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
/* manga screentone corner */
.ti-deco::before {
  content: ''; position: absolute; top: -10%; right: -20%; width: 75%; height: 55%;
  background-image: radial-gradient(rgba(74, 47, 107, 0.11) 1.3px, transparent 1.7px);
  background-size: 13px 13px;
  mask-image: radial-gradient(circle at 70% 30%, #000 10%, transparent 68%);
  -webkit-mask-image: radial-gradient(circle at 70% 30%, #000 10%, transparent 68%);
}
/* big faded episode kanji */
.ti-deco::after {
  content: attr(data-kanji); position: absolute; left: -0.08em; bottom: -0.18em;
  font-family: 'Mochiy Pop One', sans-serif; font-size: min(62vw, 300px); line-height: 1;
  color: var(--ink); opacity: 0.05;
}
.ti-body { position: relative; width: 100%; display: flex; flex-direction: column; align-items: center; }
.ti-snap.is-seen .ti-body { animation: ti-body-in 0.55s ease-out; }
.ti-snap.is-seen :deep(.ti-head) { animation: ti-head-in 0.7s cubic-bezier(.2, 1.4, .4, 1); }
@keyframes ti-body-in { from { opacity: 0; } }
@keyframes ti-head-in { from { opacity: 0; transform: translateY(-18px) scale(0.9); } }
.ti-gacha { width: 100%; max-width: 440px; display: flex; flex-direction: column; align-items: center; }
.ti-gacha .ti-head { margin-bottom: 0.4rem; }

/* ---------- petals ---------- */
.ti-petals { position: fixed; inset: 0; pointer-events: none; overflow: hidden; z-index: 1; }
.ti-petal {
  position: absolute; top: -40px; opacity: 0.7;
  background: linear-gradient(135deg, #ffd1e6, #ff9ccb);
  border-radius: 80% 0 80% 0;
  animation: ti-fall linear infinite;
}
@keyframes ti-fall {
  0% { transform: translate(0, -40px) rotate(0deg); }
  100% { transform: translate(var(--drift), 110vh) rotate(540deg); }
}
.ti-gold-petal {
  position: fixed; top: -60px; left: 68%; z-index: 2; width: 52px; height: 52px; padding: 0; border: 0;
  background: none; cursor: pointer; animation: ti-gold-fall 26s linear infinite 6s;
}
.ti-gold-petal span {
  display: block; width: 24px; height: 24px; margin: 14px; border-radius: 80% 0 80% 0;
  background: linear-gradient(135deg, #fff3b0, #ffc94a 60%, #f59e0b); box-shadow: 0 0 12px 4px rgba(255, 209, 102, 0.8);
  animation: ti-gold-spin 3s ease-in-out infinite;
}
@keyframes ti-gold-fall {
  0% { transform: translate(0, 0); }
  50% { transform: translate(-38vw, 55vh); }
  100% { transform: translate(-10vw, calc(100vh + 120px)); }
}
@keyframes ti-gold-spin { 50% { transform: rotate(160deg) scale(1.15); } }

/* ---------- HUD ---------- */
.ti-hud {
  position: fixed; z-index: 40; left: 0; right: 0; top: 0;
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: calc(8px + env(safe-area-inset-top)) 10px 8px;
  pointer-events: none;
}
.ti-hud > * { pointer-events: auto; }
.ti-hud-pill {
  display: inline-flex; align-items: center; gap: 5px; height: 38px; padding: 0 12px 0 5px;
  background: #fff; border: 2.5px solid var(--ink); border-radius: 999px; box-shadow: 2px 2px 0 var(--ink);
  font-family: 'Mochiy Pop One', sans-serif; font-size: 0.85rem; color: var(--ink); cursor: pointer;
}
.ti-hud-pill.is-ticket { padding: 0 11px; cursor: default; background: #fff7d6; }
.ti-hud-pill.bump { animation: ti-bump 0.5s cubic-bezier(.3, 1.8, .5, 1); }
@keyframes ti-bump { 40% { transform: scale(1.3) rotate(-6deg); } }
.ti-hud-ring { width: 28px; height: 28px; }
.ti-hud-ep {
  flex: 1; min-width: 0; text-align: center; font-family: 'Mitr', sans-serif; font-size: 0.82rem;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  background: rgba(255, 255, 255, 0.75); border-radius: 999px; padding: 4px 8px; backdrop-filter: blur(4px);
  pointer-events: none;
}
.ti-hud-right { display: flex; align-items: center; gap: 6px; }
.ti-hud-icon {
  width: 38px; height: 38px; display: grid; place-items: center; border-radius: 50%; cursor: pointer;
  background: #fff; border: 2.5px solid var(--ink); box-shadow: 2px 2px 0 var(--ink); font-size: 1rem;
}
.ti-note-on { display: inline-block; animation: ti-note 1s ease-in-out infinite alternate; }
@keyframes ti-note { to { transform: translateY(-2px) rotate(12deg); } }

/* ---------- dots ---------- */
.ti-dots {
  position: fixed; z-index: 40; right: 5px; top: 50%; transform: translateY(-50%);
  display: flex; flex-direction: column; gap: 5px;
}
.ti-dots button {
  width: 9px; height: 9px; padding: 0; border-radius: 99px; cursor: pointer;
  background: #fff; border: 2px solid var(--ink); opacity: 0.55; transition: height 0.25s, background 0.25s, opacity 0.25s;
}
.ti-dots button.done { background: #ffd1e6; }
.ti-dots button.on { height: 22px; background: var(--pink); opacity: 1; }
.ti-dots button::before { content: ''; position: absolute; inset: -6px -8px; }
.ti-dots button { position: relative; }

/* ---------- toasts ---------- */
.ti-toasts {
  position: fixed; z-index: 80; left: 50%; top: calc(56px + env(safe-area-inset-top)); transform: translateX(-50%);
  width: min(92vw, 380px); display: flex; flex-direction: column; gap: 6px; pointer-events: none;
}
.ti-toast {
  display: flex; align-items: center; gap: 10px; padding: 8px 12px;
  background: #fff; border: 2.5px solid var(--ink); border-radius: 14px; box-shadow: 3px 3px 0 var(--ink);
}
.ti-toast b { display: block; font-family: 'Mitr', sans-serif; font-weight: 400; font-size: 0.9rem; line-height: 1.3; }
.ti-toast small { display: block; font-size: 0.78rem; color: var(--pink-deep); }
.ti-toast-ic { font-size: 1.5rem; animation: ti-bump 0.6s cubic-bezier(.3, 1.8, .5, 1); }
.ti-toast-enter-active { transition: all 0.35s cubic-bezier(.3, 1.5, .5, 1); }
.ti-toast-leave-active { transition: all 0.25s ease-in; }
.ti-toast-enter-from { opacity: 0; transform: translateY(-14px) scale(0.9); }
.ti-toast-leave-to { opacity: 0; transform: translateX(30px); }

/* ---------- narrator ---------- */
.ti-dialog {
  position: fixed; z-index: 45; left: 50%; transform: translateX(-50%);
  bottom: calc(12px + env(safe-area-inset-bottom)); width: min(94vw, 460px);
  display: flex; align-items: flex-end; gap: 4px; cursor: pointer;
}
.ti-dialog-cat { width: 64px; height: 64px; flex: none; margin-bottom: -4px; filter: drop-shadow(2px 2px 0 rgba(74, 47, 107, 0.25)); }
.ti-talk { animation: ti-blink 3s infinite; transform-origin: 40px 42px; }
@keyframes ti-blink { 0%, 92%, 100% { transform: scaleY(1); } 95% { transform: scaleY(0.1); } }
.ti-dialog-box {
  position: relative; flex: 1; min-height: 70px; padding: 16px 14px 10px;
  background: rgba(255, 255, 255, 0.96); border: 3px solid var(--ink); border-radius: 16px; box-shadow: 4px 4px 0 var(--ink);
}
.ti-dialog-box p { margin: 0; font-size: 0.95rem; line-height: 1.5; }
.ti-dialog-name {
  position: absolute; top: -13px; left: 12px; background: var(--pink); color: #fff; border: 2.5px solid var(--ink);
  border-radius: 8px; padding: 0 10px; font-family: 'Mitr', sans-serif; font-size: 0.8rem; line-height: 1.6;
}
.ti-dialog-next { display: inline-block; margin-left: 6px; color: var(--pink-deep); font-size: 0.7rem; animation: ti-next 0.7s ease-in-out infinite alternate; }
@keyframes ti-next { to { transform: translateY(3px); } }
.ti-dialog-x {
  position: absolute; top: -12px; right: -4px; width: 30px; height: 30px; border-radius: 50%;
  background: #fff; border: 2.5px solid var(--ink); font-size: 0.75rem; cursor: pointer; display: grid; place-items: center;
}
.ti-dlg-enter-active, .ti-dlg-leave-active { transition: all 0.3s cubic-bezier(.3, 1.4, .5, 1); }
.ti-dlg-enter-from, .ti-dlg-leave-to { opacity: 0; transform: translate(-50%, 30px); }

/* ---------- quest sheet ---------- */
.ti-sheet-wrap {
  position: fixed; inset: 0; z-index: 72; background: rgba(43, 29, 74, 0.45);
  display: flex; align-items: flex-end; justify-content: center;
}
.ti-sheet {
  width: min(100%, 480px); max-height: 86dvh; overflow-y: auto; overscroll-behavior: contain;
  background: var(--cream); border: 3px solid var(--ink); border-bottom: 0; border-radius: 24px 24px 0 0;
  padding: 8px 18px calc(18px + env(safe-area-inset-bottom));
}
.ti-sheet-grab { width: 48px; height: 5px; border-radius: 9px; background: #d9c8f5; margin: 0 auto 10px; }
.ti-sheet-top { display: flex; align-items: center; gap: 12px; }
.ti-sheet-top h3 { margin: 0; font-family: 'Mitr', sans-serif; font-weight: 400; font-size: 1.2rem; }
.ti-sheet-top p { margin: 0; font-size: 0.8rem; opacity: 0.75; line-height: 1.4; }
.ti-sheet-top > div { flex: 1; }
.ti-sheet-ring { width: 64px; height: 64px; flex: none; }
.ti-sheet h4 { font-family: 'Mitr', sans-serif; font-weight: 400; margin: 14px 0 6px; font-size: 1rem; }
.ti-sheet h4 small { color: var(--pink-deep); margin-left: 4px; }
.ti-quests { list-style: none; margin: 0; padding: 0; display: grid; gap: 5px; }
.ti-quests li {
  display: flex; align-items: center; gap: 8px; padding: 6px 10px; font-size: 0.86rem;
  background: #fff; border: 2px solid #e4d6fb; border-radius: 12px;
}
.ti-quests li.done { border-color: var(--ink); background: #f0fff8; }
.ti-q-ic { width: 22px; text-align: center; }
.ti-q-label { flex: 1; }
.ti-quests li.done .ti-q-label { text-decoration: line-through; text-decoration-color: rgba(74, 47, 107, 0.4); }
.ti-q-reward { font-size: 0.75rem; color: #b7791f; }
.ti-q-check { width: 20px; height: 20px; border-radius: 50%; border: 2px solid var(--ink); display: grid; place-items: center; font-size: 0.7rem; background: #fff; }
.ti-quests li.done .ti-q-check { background: var(--mint); }
.ti-stickers { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.ti-sticker {
  aspect-ratio: 1; border-radius: 16px; border: 2.5px dashed #c9b6ff; background: #fff; font-size: 1.6rem;
  color: #c9b6ff; font-family: 'Mochiy Pop One', sans-serif; cursor: pointer;
}
.ti-sticker.got { border: 2.5px solid var(--ink); background: #fff3fa; box-shadow: 2px 2px 0 var(--ink); }
.ti-sticker-hint { font-size: 0.8rem; text-align: center; margin: 6px 0 0; min-height: 1.2em; opacity: 0.8; }
.ti-settings { display: flex; flex-wrap: wrap; gap: 6px; }
.ti-sheet-enter-active, .ti-sheet-leave-active { transition: opacity 0.25s; }
.ti-sheet-enter-active .ti-sheet, .ti-sheet-leave-active .ti-sheet { transition: transform 0.35s cubic-bezier(.3, 1.2, .5, 1); }
.ti-sheet-enter-from, .ti-sheet-leave-to { opacity: 0; }
.ti-sheet-enter-from .ti-sheet, .ti-sheet-leave-to .ti-sheet { transform: translateY(100%); }

.ti-confetti { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: 90; }

@media (max-height: 640px) {
  .ti-snap { padding-top: calc(52px + env(safe-area-inset-top)); }
}
@media (prefers-reduced-motion: reduce) {
  .ti-petal, .ti-gold-petal span, .ti-note-on, .ti-dialog-next { animation: none; }
  .ti-gold-petal { animation-duration: 60s; }
  .ti-snap.is-seen .ti-body, .ti-snap.is-seen :deep(.ti-head) { animation: none; }
}
</style>
