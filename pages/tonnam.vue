<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from 'vue'
import type { MangaPage } from '~/components/MangaMemories.vue'

/* =========================================================
 *  แก้ข้อความทั้งหมดได้ที่นี่ (Edit all page content here)
 * ========================================================= */
const profile = {
  name: 'Tonnam',
  nameJp: 'トンナム',
  /** ใส่ตัวเลขอายุ เช่น 20 — ปล่อย null ถ้าไม่อยากโชว์ */
  age: 20 as number | null, // เกิด 7 Dec 2006
  date: '7 December',
  from: 'พี่พี รัชพล คนกุ๊กกิ๊ก',
}

const wishes = [
  { icon: '🌸', title: 'สุขภาพแข็งแรง', text: 'จริงๆน้องน่าจะแข็งแรงสุดๆอยู่แล้ว ตีแบด วิ่งแข่งกันไปเรื่อยๆเลย💪' },
  { icon: '✨', title: 'สมหวังทุกเรื่อง', text: 'ขอให้ทุกความฝันเป็นจริง ซัพพอร์ตน้องเสมอ' },
  { icon: '🍀', title: 'โชคดีตลอดปี', text: 'ขอให้เจอแต่เรื่องดีๆในทุกๆวันทุกๆที่' },
  { icon: '💖', title: 'มีความสุขมาก ๆ', text: 'ขอให้ยิ้มได้ทุกวัน ทำงานไม่เครียด มีเวลาพักผ่อนเยอะๆ' },
]

const letter = `สุขสันต์วันเกิดนะ ${profile.name}!

สำหรับพี่ก็ปีที่ 3 แล้ว สนุกเสมอทุกครั้งที่ได้เจอน้องไม่ว่าจะทำอะไร
ช่วงนี้เหมือนน้องมีเรื่องยุ่งเรื่องเครียด ขอให้ทุกอย่างผ่านไปได้
พี่เป็นกำลังให้ทุกเรื่อง หรือถ้าอยากบ่นอยากแชร์อะไรก็พร้อมฟัง
มีอีกหลายเรื่องที่อยากคุย เอาไว้รอเจอกัน คุยแบบเยลลี่ปีโป้เล้ย
ใบ้ให้ว่ามีเรื่อง ซีรีย์ที่น้องป้ายยาตอนนี้ลามไปอันอื่นต่อละ, เรื่องเพลง, เรื่องที่สงสัยมาตั่งแตเมื่อก่อนแต่ยังไม่ไดุ้ถามซักที ฯลฯ

ยกมือขึ้นมากแทคมือ 🙌 ลุยยยยย

รักน้องเสมอ💖

ปิดไปด้วยอีโมจิสำหรับน้อง🤟(ฉันตั้งให้เอง5552525)`

const candleCount = 5

/**
 * มังงะความทรงจำ (EP.4) — รูปอยู่ที่ public/images/hbd-tonnam/web/ (ย่อขนาดจากไฟล์ต้นฉบับแล้ว)
 * หน้าละ 1–4 ช่อง · ใส่วิดีโอ (.mp4) แทนรูปได้ (ใส่ poster = ภาพก่อนเล่น)
 *   pos  = ส่วนของรูปที่จะโชว์ในช่อง 'แนวนอน% แนวตั้ง%' เช่น '50% 20%' = เน้นด้านบน (หน้า) / '50% 70%' = เน้นด้านล่าง
 *   note = กล่องบรรยายมุมซ้ายบน · say = บับเบิลคำพูด · sfx = ตัวหนังสือเอฟเฟกต์ (แตะได้) · เว้น '' = ไม่แสดง
 *   fx   = ท่าเข้า: 'impact' (กระแทก+จอสั่น) | 'zoom' | 'pan' (แพนช้า) | 'sparkle' | 'heart'
 *   layout: 'splash' 1 ช่อง | 'duo' 2 ซ้อนบนล่าง | 'duoV' 2 คอลัมน์ | 'trio' 3 (บนกว้าง) | 'trioV' 3 (ซ้ายสูง)
 *           'quad' 4 | 'quadM' 4 (ช่องที่ 2 กว้าง สำหรับรูปแนวนอน)
 */
const IMG = '/images/hbd-tonnam/web'
const mangaCover = { src: `${IMG}/Cover.jpg`, pos: '50% 18%' }
const mangaEnd = { src: `${IMG}/Final.jpg`, pos: '50% 22%' }
const mangaPages: MangaPage[] = [
  { layout: 'quad', panels: [
    { src: `${IMG}/P1-1.jpg`, pos: '50% 28%', note: 'ยิ้มน่ารัก', say: '', sfx: 'ドーン!', fx: 'impact' },
    { src: `${IMG}/P1-4.jpg`, pos: '50% 22%', say: '', sfx: 'キラキラ', fx: 'sparkle' },
    { src: `${IMG}/P1-2.jpg`, pos: '45% 20%', say: '', sfx: 'ᐡ⸝⸝＞ω＜⸝⸝ᐡ', fx: 'zoom' },
    { src: `${IMG}/P1-3.jpg`, pos: '40% 34%', say: '', sfx: '(˶˃ ᵕ ˂˶) .ᐟ.ᐟ', fx: 'pan' },
  ] },
  { layout: 'quad', panels: [
    { src: `${IMG}/P2-3.jpg`, pos: '45% 24%', note: 'ทำงานเก่ง', say: '', sfx: 'ジャーン!', fx: 'impact' },
    { src: `${IMG}/P2-2.jpg`, pos: '50% 20%', say: 'ลุย', sfx: '', fx: 'zoom' },
    { src: `${IMG}/P2-1.jpg`, pos: '45% 24%', say: 'MC', sfx: 'ピース', fx: 'sparkle' },
    { src: `${IMG}/P2-4.jpg`, pos: '45% 24%', say: 'ร้องเพลง', sfx: '', fx: 'heart' },
  ] },
  { layout: 'trioV', panels: [
    { src: `${IMG}/P3-1.jpg`, pos: '42% 30%', note: 'วันเกิด', say: 'วันเกิดน้องก็ต้องมี Chika', sfx: 'ワーイ', fx: 'pan' },
    { src: `${IMG}/P3-2.jpg`, pos: '45% 26%', say: 'เพราะว่าน่ารักเหมือน Chika', sfx: '', fx: 'zoom' },
    { src: `${IMG}/P3-3.jpg`, pos: '50% 38%', say: 'ต้นน้ำจิกกะก๊าย!', sfx: 'ニコッ', fx: 'heart' },
  ] },
  { layout: 'trioV', panels: [
    { src: `${IMG}/P4-1.jpg`, pos: '50% 24%', note: 'คนเบียว', say: '', sfx: 'バーン!', fx: 'impact' },
    { src: `${IMG}/P4-2.jpg`, pos: '35% 40%', say: 'คนเท่', sfx: 'ゴゴゴ', fx: 'zoom' },
    { src: `${IMG}/P4-3.jpg`, pos: '42% 28%', say: 'เอาอีกๆ', sfx: '‎• ω - ⭐️', fx: 'sparkle' },
  ] },
  { layout: 'duoV', panels: [
    { src: `${IMG}/P5-1.jpg`, pos: '66% 40%', note: 'ออกกำลังกาย', say: 'ตีแบดก็โหด', sfx: 'SMASH!!', fx: 'pan' },
    { src: `${IMG}/P5-3.jpg`, pos: '45% 35%', say: 'วิ่งก็เร็ว วันหลังจะหางานไปวิ่งด้วย', sfx: 'ハシレ', fx: 'impact' },
  ] },
  { layout: 'quadM', panels: [
    { src: `${IMG}/P6-1.jpg`, pos: '50% 45%', note: 'คนเท่ถ่ายคู่กัน', say: 'จุดเริ่มต้นความเบียว', sfx: '', fx: 'sparkle' },
    { src: `${IMG}/P6-2.jpg`, pos: '58% 45%', say: 'รูปนี้สวย', sfx: '', fx: 'impact' },
    { src: `${IMG}/P6-3.jpg`, pos: '35% 72%', say: 'สุดจะเท่', sfx: 'パシャ!', fx: 'zoom' },
    { src: `${IMG}/P6-4.jpg`, pos: '50% 42%', say: 'อยากถ่ายอีกเยอะๆ', sfx: 'ドキッ', fx: 'heart' },
  ] },
  { layout: 'trioV', panels: [
    { src: `${IMG}/P7-1.jpg`, pos: '50% 55%', note: 'ภาพแรร์', say: 'รูปที่แรร์ที่สุดในโลก!!', sfx: '', fx: 'zoom' },
    { src: `${IMG}/P7-2.jpg`, pos: '50% 48%', say: 'คิดถึง', sfx: '', fx: 'pan' },
    { src: `${IMG}/P7-3.jpg`, pos: '50% 72%', say: 'ซึ้งเยอะ เดี๋ยวร้อง ตลกสักหน่อย', sfx: 'ジャン!', fx: 'impact' },
  ] },
  { layout: 'splash', panels: [
    { src: `${IMG}/P8.mp4`, poster: `${IMG}/P8.jpg`, pos: '50% 40%', note: 'Challenge', say: 'ให้ทายว่าพูดอะไร พี่ก็ไม่รู้ ถ้ารู้แล้วบอกด้วย แต่ตอนนี้เดาว่าเป็น "สุขสันต์วันเกิด สู้ๆน้า"', sfx: '', fx: 'zoom' },
  ] },
]
/* ========================================================= */

definePageMeta({ layout: false })
useHead({
  title: `Happy Birthday ${profile.name}! 🎂`,
  meta: [{ name: 'description', content: `お誕生日おめでとう ${profile.name}!` }],
})

const opened = ref(false)
const candles = ref<boolean[]>(Array.from({ length: candleCount }, () => true))
const allOut = computed(() => candles.value.every(c => !c))

/* Hero sky: balloons, soft bokeh, twinkling sparkles (static data = SSR-safe) */
const BALLOON_COLORS = ['#ff9fd2', '#c9b6ff', '#8fd3ff', '#ffd36e', '#9fe8c8', '#ffb38a']
const balloons = [
  { left: '1%', size: 46, dur: 17, delay: -3 },
  { left: '13%', size: 34, dur: 22, delay: -12 },
  { left: '28%', size: 28, dur: 20, delay: -7 },
  { left: '46%', size: 26, dur: 26, delay: -20 },
  { left: '63%', size: 32, dur: 23, delay: -16 },
  { left: '76%', size: 48, dur: 18, delay: -9 },
  { left: '89%', size: 36, dur: 21, delay: -1 },
].map((b, i) => ({ ...b, c: BALLOON_COLORS[i % BALLOON_COLORS.length]! }))
const bokeh = [
  { x: '4%', y: '14%', s: 130, c: '#ffd1ea', dur: 11, delay: 0 },
  { x: '70%', y: '6%', s: 160, c: '#e3d4ff', dur: 13, delay: -4 },
  { x: '78%', y: '60%', s: 120, c: '#cfeaff', dur: 10, delay: -2 },
  { x: '-6%', y: '66%', s: 150, c: '#ffe3a8', dur: 12, delay: -6 },
  { x: '38%', y: '80%', s: 100, c: '#ffd1ea', dur: 9, delay: -3 },
]
const sparkles = [
  { x: '10%', y: '12%', s: 18, d: 0 }, { x: '86%', y: '18%', s: 22, d: 0.8 }, { x: '20%', y: '40%', s: 12, d: 1.6 },
  { x: '82%', y: '42%', s: 14, d: 0.4 }, { x: '6%', y: '60%', s: 16, d: 1.2 }, { x: '92%', y: '72%', s: 12, d: 2 },
  { x: '28%', y: '88%', s: 18, d: 0.6 }, { x: '68%', y: '90%', s: 14, d: 1.4 }, { x: '52%', y: '5%', s: 12, d: 1 },
]

/* Deterministic petals so SSR and client markup match */
const petals = Array.from({ length: 22 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 9301 + n * 49297) + 1) / 2)
  return {
    left: `${Math.round(r(1) * 100)}%`,
    size: `${10 + Math.round(r(2) * 12)}px`,
    duration: `${9 + Math.round(r(3) * 9)}s`,
    delay: `-${Math.round(r(4) * 18)}s`,
    drift: `${Math.round((r(5) - 0.5) * 160)}px`,
  }
})

/* ---------- Confetti (canvas, no deps) ---------- */
const canvas = ref<HTMLCanvasElement | null>(null)
type Piece = { x: number; y: number; vx: number; vy: number; rot: number; vr: number; w: number; h: number; color: string; life: number; shape: number }
const COLORS = ['#ff7eb6', '#ffd166', '#a78bfa', '#7dd3fc', '#ffffff', '#f472b6', '#86efac']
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

function burst(x = window.innerWidth / 2, y = window.innerHeight / 2, count = 140) {
  if (reduceMotion) count = Math.min(count, 30)
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2
    const s = 4 + Math.random() * 9
    pieces.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 6,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      w: 6 + Math.random() * 6,
      h: 8 + Math.random() * 8,
      color: COLORS[Math.floor(Math.random() * COLORS.length)]!,
      life: 160 + Math.random() * 60,
      shape: Math.random() < 0.25 ? 1 : 0,
    })
  }
  if (!raf) raf = requestAnimationFrame(tick)
}

function tick() {
  const c = canvas.value
  const ctx = c?.getContext('2d')
  if (!c || !ctx) { raf = 0; return }
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)
  pieces = pieces.filter(p => p.life > 0 && p.y < window.innerHeight + 40)
  for (const p of pieces) {
    p.vy += 0.22
    p.vx *= 0.985
    p.x += p.vx
    p.y += p.vy
    p.rot += p.vr
    p.life--
    ctx.save()
    ctx.globalAlpha = Math.min(1, p.life / 40)
    ctx.translate(p.x, p.y)
    ctx.rotate(p.rot)
    ctx.fillStyle = p.color
    if (p.shape) {
      ctx.beginPath()
      ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2)
      ctx.fill()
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

/* ---------- Interactions ---------- */
function openGift() {
  opened.value = true
  nextTick(() => {
    fireworks()
    scroller.value?.focus({ preventScroll: true })
  })
}

function blow(i: number, e: MouseEvent) {
  if (!candles.value[i]) return
  candles.value[i] = false
  const t = e.currentTarget as HTMLElement
  const r = t.getBoundingClientRect()
  burst(r.left + r.width / 2, r.top, 16)
  if (allOut.value) setTimeout(fireworks, 300)
}

function relight() {
  candles.value = candles.value.map(() => true)
}

/* ---------- Letter typewriter + reveal on scroll ---------- */
const typed = ref('')
let typing = 0
/* the letter scrolls inside its paper when it is taller than the screen: follow the caret */
const letterEl = ref<HTMLElement | null>(null)
function followCaret() {
  const el = letterEl.value
  if (el && el.scrollHeight > el.clientHeight) el.scrollTop = el.scrollHeight
}
function startTyping() {
  if (typed.value || typing) return
  if (reduceMotion) { typed.value = letter; return }
  let i = 0
  typing = window.setInterval(() => {
    if (i % 6 === 0) nextTick(followCaret)
    i += 1
    typed.value = letter.slice(0, i)
    if (i >= letter.length) { clearInterval(typing); typing = 0 }
  }, 45)
}
function skipTyping() {
  if (typing) {
    clearInterval(typing)
    typing = 0
    nextTick(() => { if (letterEl.value) letterEl.value.scrollTop = 0 }) // read the full letter from the top
  }
  typed.value = letter
}

/* ---------- Full-screen sections (scroll snap) + dot nav ---------- */
const scroller = ref<HTMLElement | null>(null)
const sectionLabels = ['เปิดตัว', 'EP.1 เป่าเทียน', 'EP.2 คำอวยพร', 'EP.3 จดหมาย', 'EP.4 มังงะ', 'ตอนจบ']
const current = ref(0)
function goTo(i: number) {
  const el = scroller.value?.querySelectorAll<HTMLElement>('.tn-snap')[i]
  el?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
}

/* ---------- EP.2 card deck (mobile) ---------- */
const isMobile = ref(false)
const active = ref(0)
const dragX = ref(0)
const dragging = ref(false)
const fly = ref(0)
const n = wishes.length
const deckPos = (i: number) => (i - active.value + n) % n

function cardStyle(i: number) {
  if (!isMobile.value) return {}
  const p = deckPos(i)
  let transform: string
  if (p === 0) {
    if (fly.value) transform = `translate(${fly.value * 130}%, -24px) rotate(${fly.value * 24}deg)`
    else transform = `translateX(${dragX.value}px) rotate(${dragX.value / 16}deg)`
  } else {
    const rot = [0, 3, -3.5, 2, -2][Math.min(p, 4)]
    transform = `translateY(${-p * 14}px) scale(${1 - p * 0.05}) rotate(${rot}deg)`
  }
  return {
    transform,
    zIndex: p === 0 ? n + 1 : n - p,
    transition: p === 0 && dragging.value ? 'none' : undefined,
  }
}

let flyTimer = 0
function nextCard(dir = 1) {
  if (fly.value) return
  fly.value = dir
  flyTimer = window.setTimeout(() => {
    active.value = (active.value + 1) % n
    fly.value = 0
    dragX.value = 0
  }, reduceMotion ? 0 : 300)
}
function prevCard() {
  if (fly.value) return
  dragX.value = 0
  active.value = (active.value - 1 + n) % n
}

let sx = 0, sy = 0, axis: '' | 'x' | 'y' = ''
function deckDown(e: PointerEvent, i: number) {
  if (!isMobile.value || deckPos(i) !== 0 || fly.value) return
  sx = e.clientX; sy = e.clientY; axis = ''
  dragging.value = true
}
function deckMove(e: PointerEvent) {
  if (!dragging.value) return
  const dx = e.clientX - sx, dy = e.clientY - sy
  if (!axis && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
    axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    if (axis === 'x') (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  if (axis === 'x') dragX.value = dx
}
function deckUp() {
  if (!dragging.value) return
  dragging.value = false
  if (axis === 'x' && Math.abs(dragX.value) > 70) nextCard(Math.sign(dragX.value))
  else if (!axis) nextCard(1) // tap
  else dragX.value = 0
  axis = ''
}

let io: IntersectionObserver | null = null
let secIo: IntersectionObserver | null = null
let mq: MediaQueryList | null = null
const onMq = () => { isMobile.value = !!mq?.matches }
onMounted(() => {
  reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  mq = window.matchMedia('(max-width: 767px)')
  onMq()
  mq.addEventListener('change', onMq)
  secIo = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (en.isIntersecting) current.value = Number((en.target as HTMLElement).dataset.idx)
    }
  }, { root: scroller.value, threshold: 0.55 })
  scroller.value?.querySelectorAll('.tn-snap').forEach(el => secIo!.observe(el))
  resize()
  window.addEventListener('resize', resize)
  io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue
      en.target.classList.add('in')
      if ((en.target as HTMLElement).dataset.letter !== undefined) startTyping()
      io?.unobserve(en.target)
    }
  }, { threshold: 0.2 })
  document.querySelectorAll('.tn-reveal').forEach(el => io!.observe(el))
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', resize)
  if (raf) cancelAnimationFrame(raf)
  if (typing) clearInterval(typing)
  clearTimeout(flyTimer)
  io?.disconnect()
  secIo?.disconnect()
  mq?.removeEventListener('change', onMq)
})
</script>

<template>
  <div ref="scroller" class="tn-page" :class="{ 'is-open': opened }" tabindex="-1">
    <!-- section dots -->
    <nav v-show="opened" class="tn-dots" aria-label="ไปยังตอน">
      <button
        v-for="(label, i) in sectionLabels" :key="i" class="tn-dot" :class="{ on: current === i }"
        :aria-label="label" :aria-current="current === i ? 'true' : undefined" @click="goTo(i)" />
    </nav>

    <!-- falling sakura -->
    <div class="tn-petals" aria-hidden="true">
      <span
v-for="(p, i) in petals" :key="i" class="tn-petal"
        :style="{ left: p.left, width: p.size, height: p.size, animationDuration: p.duration, animationDelay: p.delay, '--drift': p.drift }" />
    </div>

    <canvas ref="canvas" class="tn-confetti" aria-hidden="true" />

    <!-- gift gate -->
    <Transition name="tn-gate">
      <div v-if="!opened" class="tn-gate">
        <div class="tn-sky tn-sky-gate" aria-hidden="true">
          <span
            v-for="(b, i) in bokeh" :key="`b${i}`" class="tn-bokeh"
            :style="{ left: b.x, top: b.y, width: `${b.s}px`, height: `${b.s}px`, '--c': b.c, animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s` }" />
          <svg
            v-for="(sp, i) in sparkles" :key="`s${i}`" class="tn-sparkle" viewBox="-14 -14 28 28"
            :style="{ left: sp.x, top: sp.y, width: `${sp.s}px`, height: `${sp.s}px`, animationDelay: `${sp.d}s` }">
            <path d="M0 -12 Q2 -2 12 0 Q2 2 0 12 Q-2 2 -12 0 Q-2 -2 0 -12Z" fill="#fff" stroke="#4a2f6b" stroke-width="2" stroke-linejoin="round" />
          </svg>
        </div>
        <p class="tn-gate-kicker">お知らせ · New message</p>
        <button class="tn-gift" aria-label="เปิดของขวัญ" @click="openGift">
          <span class="tn-gift-lid" />
          <span class="tn-gift-box" />
          <span class="tn-gift-ribbon" />
        </button>
        <h1 class="tn-gate-title">มีของขวัญถึง <span>{{ profile.name }}</span></h1>
        <button class="tn-btn" @click="openGift">แตะเพื่อเปิด ✦</button>
      </div>
    </Transition>

    <!-- HERO -->
    <section class="tn-hero tn-snap" data-idx="0">
      <div class="tn-sky" aria-hidden="true">
        <span
          v-for="(b, i) in bokeh" :key="`b${i}`" class="tn-bokeh"
          :style="{ left: b.x, top: b.y, width: `${b.s}px`, height: `${b.s}px`, '--c': b.c, animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s` }" />
        <span
          v-for="(bl, i) in balloons" :key="`l${i}`" class="tn-balloon"
          :style="{ left: bl.left, width: `${bl.size}px`, height: `${bl.size * 2}px`, bottom: `${-bl.size * 2}px`, animationDuration: `${bl.dur}s`, animationDelay: `${bl.delay}s` }">
          <svg viewBox="0 0 60 120" :style="{ animationDelay: `${bl.delay / 3}s` }">
            <path d="M30 76 Q23 90 32 100 Q39 109 30 119" stroke="#4a2f6b" stroke-width="2" fill="none" stroke-linecap="round" />
            <ellipse cx="30" cy="38" rx="26" ry="32" :fill="bl.c" stroke="#4a2f6b" stroke-width="3" />
            <path d="M25 70 L35 70 L30 77 Z" :fill="bl.c" stroke="#4a2f6b" stroke-width="2.5" stroke-linejoin="round" />
            <ellipse cx="19" cy="24" rx="5.5" ry="10" fill="#fff" opacity=".75" transform="rotate(25 19 24)" />
          </svg>
        </span>
        <svg
          v-for="(sp, i) in sparkles" :key="`s${i}`" class="tn-sparkle" viewBox="-14 -14 28 28"
          :style="{ left: sp.x, top: sp.y, width: `${sp.s}px`, height: `${sp.s}px`, animationDelay: `${sp.d}s` }">
          <path d="M0 -12 Q2 -2 12 0 Q2 2 0 12 Q-2 2 -12 0 Q-2 -2 0 -12Z" fill="#fff" stroke="#4a2f6b" stroke-width="2" stroke-linejoin="round" />
        </svg>
      </div>
      <div class="tn-hero-inner">
        <p class="tn-jp">お誕生日おめでとう！</p>
        <h1 class="tn-title">
          <span class="tn-title-top">Happy Birthday</span>
          <span class="tn-name">{{ profile.name }}</span>
        </h1>
        <p class="tn-sub">
          <span class="tn-chip">{{ profile.date }}</span>
          <span v-if="profile.age" class="tn-chip">Lv. {{ profile.age }} ⬆</span>
          <span class="tn-chip">{{ profile.nameJp }}</span>
        </p>

        <!-- chibi mascot -->
        <svg class="tn-mascot" viewBox="0 -12 200 192" aria-hidden="true">
          <path d="M45 70 L38 18 L82 48 Z" fill="#fff" stroke="#5b3e7e" stroke-width="5" stroke-linejoin="round" />
          <path d="M155 70 L162 18 L118 48 Z" fill="#fff" stroke="#5b3e7e" stroke-width="5" stroke-linejoin="round" />
          <path d="M48 58 L44 30 L68 47 Z" fill="#ffb3d1" />
          <path d="M152 58 L156 30 L132 47 Z" fill="#ffb3d1" />
          <ellipse cx="100" cy="100" rx="70" ry="60" fill="#fff" stroke="#5b3e7e" stroke-width="5" />
          <path d="M70 32 L100 2 L130 32 Z" fill="#ffd166" stroke="#5b3e7e" stroke-width="4" stroke-linejoin="round" />
          <circle cx="100" cy="4" r="6" fill="#ff7eb6" stroke="#5b3e7e" stroke-width="3" />
          <g class="tn-eyes">
            <ellipse cx="74" cy="98" rx="9" ry="12" fill="#5b3e7e" />
            <ellipse cx="126" cy="98" rx="9" ry="12" fill="#5b3e7e" />
            <circle cx="77" cy="93" r="3.5" fill="#fff" />
            <circle cx="129" cy="93" r="3.5" fill="#fff" />
          </g>
          <ellipse cx="58" cy="118" rx="11" ry="6" fill="#ffb3d1" />
          <ellipse cx="142" cy="118" rx="11" ry="6" fill="#ffb3d1" />
          <path d="M88 116 Q94 124 100 116 Q106 124 112 116" fill="none" stroke="#5b3e7e" stroke-width="4" stroke-linecap="round" />
        </svg>

        <button class="tn-scroll" @click="goTo(1)">ปัดขึ้นเพื่อไปต่อ<span>⌄</span></button>
      </div>
    </section>

    <!-- CAKE -->
    <section id="cake" class="tn-section tn-snap tn-reveal" data-idx="1">
      <h2 class="tn-h2"><span class="tn-ep">EP.1</span> อธิษฐานแล้วเป่าเทียน</h2>
      <p class="tn-hint">{{ allOut ? 'คำอธิษฐานถูกส่งไปแล้ว 🌠' : 'แตะที่เทียนทีละเล่มเพื่อเป่า' }}</p>
      <div class="tn-cake" :class="{ done: allOut }">
        <div class="tn-candles">
          <button
v-for="(lit, i) in candles" :key="i" class="tn-candle" :class="{ out: !lit }"
            :aria-label="lit ? `เป่าเทียนเล่มที่ ${i + 1}` : `เทียนเล่มที่ ${i + 1} ดับแล้ว`" @click="blow(i, $event)">
            <span class="tn-flame" />
            <span class="tn-smoke" />
          </button>
        </div>
        <div class="tn-tier tn-tier-top"><span class="tn-drip" /></div>
        <div class="tn-tier tn-tier-bottom"><span class="tn-drip" /></div>
        <div class="tn-plate" />
      </div>
      <Transition name="tn-pop">
        <div v-if="allOut" class="tn-wish-done">
          <p>🎉 ขอให้คำอธิษฐานเป็นจริงนะ!</p>
          <button class="tn-btn tn-btn-ghost" @click="relight">จุดเทียนใหม่</button>
        </div>
      </Transition>
    </section>

    <!-- WISHES -->
    <section class="tn-section tn-snap" data-idx="2">
      <h2 class="tn-h2 tn-reveal"><span class="tn-ep">EP.2</span> คำอวยพร</h2>
      <div class="tn-deck-wrap tn-reveal">
        <div class="tn-grid" :class="{ 'tn-deck': isMobile }" @pointermove="deckMove" @pointerup="deckUp" @pointercancel="deckUp">
          <article
            v-for="(w, i) in wishes" :key="i" class="tn-panel"
            :class="{ 'is-front': isMobile && deckPos(i) === 0, dragging: dragging && deckPos(i) === 0 }"
            :style="cardStyle(i)" :aria-hidden="isMobile && deckPos(i) !== 0 ? 'true' : undefined"
            @pointerdown="deckDown($event, i)">
            <span class="tn-panel-num">{{ String(i + 1).padStart(2, '0') }}</span>
            <span class="tn-panel-icon">{{ w.icon }}</span>
            <h3>{{ w.title }}</h3>
            <p>{{ w.text }}</p>
          </article>
        </div>
        <div v-if="isMobile" class="tn-deck-ctrl">
          <button class="tn-round" aria-label="ใบก่อนหน้า" @click="prevCard">‹</button>
          <div class="tn-deck-dots">
            <span v-for="(_, i) in wishes" :key="i" :class="{ on: active === i }" />
          </div>
          <button class="tn-round" aria-label="ใบถัดไป" @click="nextCard(1)">›</button>
        </div>
        <p v-if="isMobile" class="tn-hint tn-swipe-hint"><span class="tn-hand">👆</span> ปัดซ้าย-ขวา หรือแตะการ์ดเพื่อสลับ</p>
      </div>
    </section>

    <!-- LETTER -->
    <section class="tn-section tn-snap" data-idx="3">
      <h2 class="tn-h2 tn-reveal"><span class="tn-ep">EP.3</span> จดหมาย</h2>
      <div ref="letterEl" class="tn-letter tn-reveal" data-letter @click="skipTyping">
        <p class="tn-letter-body">{{ typed }}<span v-if="typed.length < letter.length" class="tn-caret">▍</span></p>
        <p class="tn-letter-from">— {{ profile.from }}</p>
      </div>
    </section>

    <!-- MANGA (photo memories as a motion comic) -->
    <section class="tn-section tn-snap" data-idx="4">
      <h2 class="tn-h2 tn-reveal"><span class="tn-ep">EP.4</span> มังงะความทรงจำ</h2>
      <p class="tn-hint tn-reveal">แตะเพื่ออ่านทีละช่อง · ปัดซ้ายขวาเพื่อพลิกหน้า</p>
      <div class="tn-reveal tn-manga">
        <MangaMemories
          :pages="mangaPages" :title="profile.name" :title-jp="profile.nameJp"
          :volume="profile.age ?? 1" :cover="mangaCover.src" :cover-pos="mangaCover.pos"
          :end="mangaEnd.src" :end-pos="mangaEnd.pos" :burst="burst" />
      </div>
    </section>

    <!-- FINALE -->
    <section class="tn-section tn-snap tn-finale tn-reveal" data-idx="5">
      <p class="tn-jp">これからもよろしくね！</p>
      <h2 class="tn-final-title">Happy Birthday, {{ profile.name }}!</h2>
      <button class="tn-btn tn-btn-big" @click="fireworks">ฉลองอีกรอบ 🎆</button>
      <p class="tn-end">— 完 —</p>
    </section>
  </div>
</template>

<style scoped>
.tn-page {
  --pink: #ff7eb6;
  --pink-deep: #ec4899;
  --purple: #a78bfa;
  --ink: #4a2f6b;
  --cream: #fff8fc;
  --gold: #ffd166;
  position: relative;
  /* the page itself is the scroller: one full-screen section per swipe */
  height: 100vh;
  height: 100dvh;
  overflow-x: hidden;
  overflow-y: auto;
  scroll-snap-type: y mandatory;
  overscroll-behavior-y: contain;
  -webkit-overflow-scrolling: touch;
  outline: none;
  color: var(--ink);
  font-family: 'Krub', sans-serif;
  background:
    radial-gradient(1200px 600px at 10% -10%, #ffd6ec 0%, transparent 60%),
    radial-gradient(900px 600px at 110% 20%, #e3d7ff 0%, transparent 60%),
    linear-gradient(180deg, #ffe9f5 0%, #f3e8ff 50%, #ffeef7 100%);
}

/* ---------- petals & confetti ---------- */
.tn-petals { position: fixed; inset: 0; pointer-events: none; overflow: hidden; z-index: 1; }
.tn-petal {
  position: absolute;
  top: -40px;
  background: linear-gradient(135deg, #ffd1e6, #ff9ccb);
  border-radius: 80% 0 80% 0;
  opacity: 0.85;
  animation: tn-fall linear infinite;
}
@keyframes tn-fall {
  0% { transform: translate(0, -40px) rotate(0deg); }
  100% { transform: translate(var(--drift), 110vh) rotate(540deg); }
}
.tn-confetti { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; z-index: 60; }

/* ---------- gate ---------- */
.tn-gate {
  position: fixed; inset: 0; z-index: 50;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1.25rem;
  padding: 1rem;
  text-align: center;
  background:
    radial-gradient(circle at 50% 42%, rgba(255, 255, 255, 0.35), transparent 45%),
    linear-gradient(160deg, #ff9ccb, #a78bfa);
  color: #fff;
}
.tn-gate > :not(.tn-sky) { position: relative; z-index: 1; }
.tn-gate-kicker { font-size: 0.85rem; letter-spacing: 0.2em; opacity: 0.9; }
.tn-gate-title { font-family: 'Mitr', sans-serif; font-size: clamp(1.5rem, 6vw, 2.4rem); line-height: 1.3; }
.tn-gate-title span { display: block; font-family: 'Mochiy Pop One', sans-serif; font-size: 1.4em; text-shadow: 3px 3px 0 var(--ink); }
.tn-gift { position: relative; width: 140px; height: 140px; border: 0; background: none; cursor: pointer; animation: tn-wiggle 1.6s ease-in-out infinite; }
.tn-gift-box { position: absolute; left: 14px; right: 14px; bottom: 0; height: 88px; background: #fff; border: 4px solid var(--ink); border-radius: 10px; }
.tn-gift-lid { position: absolute; left: 4px; right: 4px; top: 30px; height: 30px; background: var(--gold); border: 4px solid var(--ink); border-radius: 8px; z-index: 2; }
.tn-gift-ribbon { position: absolute; left: 50%; top: 30px; bottom: 0; width: 20px; transform: translateX(-50%); background: var(--pink); border-inline: 4px solid var(--ink); z-index: 3; }
.tn-gift-ribbon::before, .tn-gift-ribbon::after {
  content: ''; position: absolute; top: -26px; width: 30px; height: 24px;
  border: 4px solid var(--ink); background: var(--pink); border-radius: 50% 50% 0 50%;
}
.tn-gift-ribbon::before { right: 6px; transform: rotate(-20deg); }
.tn-gift-ribbon::after { left: 6px; transform: scaleX(-1) rotate(-20deg); }
@keyframes tn-wiggle {
  0%, 70%, 100% { transform: rotate(0); }
  75% { transform: rotate(-8deg); } 85% { transform: rotate(8deg); } 95% { transform: rotate(-4deg); }
}
.tn-gate-enter-active, .tn-gate-leave-active { transition: opacity 0.6s ease, transform 0.6s ease; }
.tn-gate-leave-to { opacity: 0; transform: scale(1.15); }

/* ---------- buttons ---------- */
.tn-btn {
  font-family: 'Mitr', sans-serif;
  font-size: 1.05rem;
  padding: 0.75rem 1.6rem;
  border-radius: 999px;
  border: 3px solid var(--ink);
  background: #fff;
  color: var(--ink);
  box-shadow: 4px 4px 0 var(--ink);
  cursor: pointer;
  transition: transform 0.12s ease, box-shadow 0.12s ease;
}
.tn-btn:hover { transform: translate(-2px, -2px); box-shadow: 6px 6px 0 var(--ink); }
.tn-btn:active { transform: translate(2px, 2px); box-shadow: 1px 1px 0 var(--ink); }
.tn-btn-ghost { background: var(--cream); font-size: 0.95rem; }
.tn-btn-big { background: var(--pink); color: #fff; font-size: 1.2rem; padding: 0.9rem 2rem; }

/* ---------- hero ---------- */
.tn-snap {
  min-height: 100vh;
  min-height: 100dvh;
  scroll-snap-align: start;
  scroll-snap-stop: always;
}
.tn-hero { position: relative; display: grid; place-items: center; overflow: hidden; z-index: 2; }
/* sky: bokeh + balloons + sparkles */
.tn-sky { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: 0; }
.tn-bokeh {
  position: absolute; border-radius: 50%;
  background: radial-gradient(circle, var(--c) 0%, transparent 70%);
  opacity: 0.85; animation: tn-float 10s ease-in-out infinite alternate;
}
.tn-sky-gate .tn-bokeh { background: radial-gradient(circle, rgba(255, 255, 255, 0.45) 0%, transparent 70%); }
@keyframes tn-float { to { transform: translate(18px, -22px) scale(1.08); } }
.tn-balloon { position: absolute; opacity: 0.92; animation: tn-balloon-up 20s linear infinite; will-change: transform; }
.tn-balloon svg { width: 100%; height: 100%; display: block; overflow: visible; transform-origin: 50% 30%; animation: tn-sway 3.6s ease-in-out infinite alternate; }
@keyframes tn-balloon-up { from { transform: translateY(0); } to { transform: translateY(calc(-100vh - 300px)); } }
@keyframes tn-sway { from { transform: translateX(-8px) rotate(-5deg); } to { transform: translateX(10px) rotate(6deg); } }
.tn-sparkle { position: absolute; overflow: visible; animation: tn-twinkle 2.4s ease-in-out infinite; }
@keyframes tn-twinkle {
  0%, 100% { opacity: 0.15; transform: scale(0.4) rotate(0deg); }
  50% { opacity: 1; transform: scale(1.1) rotate(45deg); }
}
.tn-hero-inner { position: relative; text-align: center; padding: 2rem 1rem; display: flex; flex-direction: column; align-items: center; }
.tn-jp { font-family: 'Mochiy Pop One', sans-serif; color: var(--pink-deep); font-size: clamp(1rem, 3.5vw, 1.4rem); letter-spacing: 0.08em; }
.tn-title { display: flex; flex-direction: column; align-items: center; margin: 0.4rem 0 1rem; line-height: 1; }
.tn-title-top {
  font-family: 'Mochiy Pop One', sans-serif;
  font-size: clamp(2rem, 9vw, 4.5rem);
  color: #fff;
  -webkit-text-stroke: 3px var(--ink);
  paint-order: stroke fill;
  text-shadow: 5px 5px 0 var(--purple);
  transform: rotate(-3deg);
}
.tn-name {
  font-family: 'Mochiy Pop One', sans-serif;
  font-size: clamp(3rem, 16vw, 8rem);
  color: var(--pink);
  -webkit-text-stroke: 4px var(--ink);
  paint-order: stroke fill;
  text-shadow: 6px 6px 0 var(--gold), 10px 10px 0 var(--ink);
  margin-top: 0.15em;
  word-break: break-word;
}
.tn-sub { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5rem; }
.tn-chip { background: #fff; border: 2px solid var(--ink); border-radius: 999px; padding: 0.25rem 0.85rem; font-weight: 600; font-size: 0.95rem; }
.tn-mascot { width: min(200px, 48vw); margin-top: 1.5rem; overflow: visible; animation: tn-bob 2.4s ease-in-out infinite; }
.tn-eyes { transform-origin: 100px 98px; animation: tn-blink 4s infinite; }
@keyframes tn-bob { 50% { transform: translateY(-10px) rotate(2deg); } }
@keyframes tn-blink { 0%, 92%, 100% { transform: scaleY(1); } 95% { transform: scaleY(0.1); } }
.tn-scroll {
  margin-top: 1.25rem; padding: 0.4rem 1rem; border: 0; background: none; cursor: pointer;
  color: var(--ink); font-family: 'Mitr', sans-serif; font-size: 0.95rem; opacity: 0.85;
  display: flex; flex-direction: column; align-items: center; line-height: 1.1;
}
.tn-scroll span { font-size: 1.6rem; animation: tn-bob 1.4s ease-in-out infinite; }

/* ---------- dot nav ---------- */
.tn-dots {
  position: fixed; right: max(6px, env(safe-area-inset-right)); top: 50%; transform: translateY(-50%); z-index: 40;
  display: flex; flex-direction: column; gap: 4px;
}
.tn-dot { width: 22px; height: 22px; padding: 0; border: 0; background: none; cursor: pointer; display: grid; place-items: center; }
.tn-dot::before {
  content: ''; width: 8px; height: 8px; border-radius: 99px; background: rgba(74, 47, 107, 0.25);
  border: 2px solid transparent; transition: height 0.3s, background 0.3s;
}
.tn-dot.on::before { height: 20px; background: var(--pink); border-color: var(--ink); }

/* hero entrance once the gift is opened */
.tn-hero-inner > * { opacity: 0; transform: translateY(24px) scale(0.96); transition: opacity 0.7s ease, transform 0.7s cubic-bezier(.2, 1.4, .4, 1); }
.is-open .tn-hero-inner > * { opacity: 1; transform: none; }
.is-open .tn-hero-inner > :nth-child(2) { transition-delay: 0.15s; }
.is-open .tn-hero-inner > :nth-child(3) { transition-delay: 0.3s; }
.is-open .tn-hero-inner > :nth-child(4) { transition-delay: 0.45s; }
.is-open .tn-hero-inner > :nth-child(5) { transition-delay: 0.6s; }

/* ---------- sections ---------- */
.tn-section {
  position: relative; z-index: 2; max-width: 960px; margin: 0 auto; text-align: center;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: max(2.5rem, env(safe-area-inset-top)) 28px max(2rem, env(safe-area-inset-bottom));
}
.tn-h2 { font-family: 'Mitr', sans-serif; font-size: clamp(1.5rem, 5vw, 2.2rem); display: inline-flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; justify-content: center; }
.tn-ep { font-family: 'Mochiy Pop One', sans-serif; font-size: 0.6em; background: var(--ink); color: #fff; padding: 0.2rem 0.6rem; border-radius: 6px; transform: rotate(-4deg); }
.tn-hint { margin-top: 0.5rem; opacity: 0.8; }

.tn-reveal { opacity: 0; transform: translateY(30px); transition: opacity 0.7s ease, transform 0.7s ease; }
.tn-reveal.in { opacity: 1; transform: none; }
.tn-manga { display: flex; justify-content: center; width: 100%; }

/* ---------- cake ---------- */
.tn-cake { position: relative; width: min(300px, 80vw); margin: 2.5rem auto 0; display: flex; flex-direction: column; align-items: center; }
.tn-candles { display: flex; gap: clamp(10px, 4vw, 22px); margin-bottom: -2px; position: relative; z-index: 2; }
.tn-candle {
  position: relative; width: 14px; height: 52px; padding: 0; border: 2px solid var(--ink); border-radius: 4px; cursor: pointer;
  background: repeating-linear-gradient(-45deg, #fff 0 6px, var(--pink) 6px 12px);
}
.tn-candle::before { content: ''; position: absolute; inset: -40px -14px 0; } /* bigger tap target */
.tn-flame {
  position: absolute; left: 50%; bottom: 100%; width: 14px; height: 24px; margin-left: -7px; margin-bottom: 4px;
  background: radial-gradient(ellipse at 50% 70%, #fff 0 20%, var(--gold) 40%, #ff8a3d 75%, transparent 76%);
  border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
  filter: drop-shadow(0 0 8px rgba(255, 200, 80, 0.9));
  transform-origin: 50% 100%;
  animation: tn-flicker 0.35s ease-in-out infinite alternate;
  transition: opacity 0.25s, transform 0.25s;
}
@keyframes tn-flicker { from { transform: scale(1) rotate(-3deg); } to { transform: scale(1.08, 0.95) rotate(3deg); } }
.tn-candle.out { cursor: default; }
.tn-candle.out .tn-flame { opacity: 0; transform: scale(0.2); animation: none; }
.tn-smoke { position: absolute; left: 50%; bottom: 100%; width: 8px; height: 8px; margin-left: -4px; border-radius: 50%; background: rgba(120, 110, 140, 0.5); opacity: 0; }
.tn-candle.out .tn-smoke { animation: tn-smoke 1.4s ease-out forwards; }
@keyframes tn-smoke { 0% { opacity: 0.7; transform: translateY(0) scale(1); } 100% { opacity: 0; transform: translateY(-50px) scale(3); } }

.tn-tier { position: relative; border: 3px solid var(--ink); border-radius: 14px 14px 6px 6px; overflow: hidden; }
.tn-tier-top { width: 72%; height: 64px; background: #fff3f8; }
.tn-tier-bottom { width: 100%; height: 84px; background: #ffe0ef; margin-top: -3px; }
.tn-drip {
  position: absolute; inset: 0 0 auto 0; height: 26px; background: var(--pink);
  clip-path: polygon(0 0, 100% 0, 100% 60%, 92% 100%, 84% 60%, 72% 90%, 60% 55%, 48% 100%, 36% 60%, 24% 85%, 12% 55%, 0 90%);
}
.tn-tier-top .tn-drip { background: var(--purple); }
.tn-plate { width: 115%; height: 14px; background: #fff; border: 3px solid var(--ink); border-radius: 999px; margin-top: -3px; }
.tn-cake.done { animation: tn-jump 0.6s ease 0.2s; }
@keyframes tn-jump { 40% { transform: translateY(-14px) scale(1.03); } }
.tn-wish-done { margin-top: 1.5rem; display: flex; flex-direction: column; align-items: center; gap: 0.75rem; font-family: 'Mitr', sans-serif; font-size: 1.2rem; }
.tn-pop-enter-active { transition: opacity 0.4s, transform 0.4s cubic-bezier(.2, 1.6, .4, 1); }
.tn-pop-enter-from { opacity: 0; transform: scale(0.7); }

/* ---------- wishes (manga panels) ---------- */
.tn-deck-wrap { width: 100%; }
.tn-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr)); gap: 1.1rem; margin-top: 2rem; text-align: left; }
.tn-panel {
  position: relative; background: #fff; border: 3px solid var(--ink); border-radius: 18px; padding: 1.25rem 1.25rem 1.4rem;
  box-shadow: 6px 6px 0 var(--purple);
}
.tn-panel:nth-child(even) { box-shadow: 6px 6px 0 var(--pink); }
.tn-grid:not(.tn-deck) .tn-panel { transition: transform 0.2s; }
.tn-grid:not(.tn-deck) .tn-panel:nth-child(odd) { transform: rotate(-1deg); }
.tn-grid:not(.tn-deck) .tn-panel:nth-child(even) { transform: rotate(1deg); }
.tn-grid:not(.tn-deck) .tn-panel:hover { transform: rotate(0) translateY(-4px); }
.tn-panel-num { position: absolute; top: 0.8rem; right: 1rem; font-family: 'Mochiy Pop One', sans-serif; font-size: 0.85rem; opacity: 0.35; }

/* ---------- EP.2 deck (mobile) ---------- */
.tn-deck {
  display: block; position: relative; width: min(100%, 340px); height: min(56dvh, 400px);
  margin: 3.25rem auto 0; touch-action: pan-y; user-select: none; -webkit-user-select: none;
}
.tn-deck .tn-panel {
  position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center;
  text-align: center; padding: 1.75rem 1.4rem; cursor: grab; touch-action: pan-y;
  transform-origin: 50% 100%;
  transition: transform 0.5s cubic-bezier(.2, 1.25, .4, 1), box-shadow 0.3s;
}
.tn-deck .tn-panel:nth-child(4n + 1) { background: #fff; }
.tn-deck .tn-panel:nth-child(4n + 2) { background: #fff6fb; }
.tn-deck .tn-panel:nth-child(4n + 3) { background: #f8f4ff; }
.tn-deck .tn-panel:nth-child(4n + 4) { background: #fffaf0; }
.tn-deck .tn-panel.dragging { cursor: grabbing; }
.tn-deck .tn-panel-icon { font-size: 3.6rem; }
.tn-deck .tn-panel h3 { font-size: 1.45rem; margin: 0.6rem 0 0.5rem; }
.tn-deck .tn-panel p { font-size: 1.05rem; line-height: 1.7; }
.tn-deck .is-front .tn-panel-icon { animation: tn-icon-pop 0.7s cubic-bezier(.2, 1.6, .4, 1) both; }
.tn-deck .is-front h3, .tn-deck .is-front p { animation: tn-rise 0.5s ease both; }
.tn-deck .is-front p { animation-delay: 0.08s; }
@keyframes tn-icon-pop { 0% { transform: scale(0.3) rotate(-30deg); } 60% { transform: scale(1.25) rotate(8deg); } 100% { transform: none; } }
@keyframes tn-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }

.tn-deck-ctrl { display: flex; align-items: center; justify-content: center; gap: 1rem; margin-top: 1.4rem; }
.tn-round {
  width: 44px; height: 44px; border-radius: 50%; border: 3px solid var(--ink); background: #fff; color: var(--ink);
  font-size: 1.5rem; line-height: 1; box-shadow: 3px 3px 0 var(--ink); cursor: pointer;
}
.tn-round:active { transform: translate(2px, 2px); box-shadow: 1px 1px 0 var(--ink); }
.tn-deck-dots { display: flex; gap: 6px; }
.tn-deck-dots span { width: 8px; height: 8px; border-radius: 99px; background: rgba(74, 47, 107, 0.25); transition: width 0.3s, background 0.3s; }
.tn-deck-dots span.on { width: 22px; background: var(--pink); }
.tn-swipe-hint { font-size: 0.9rem; margin-top: 0.75rem; }
.tn-hand { display: inline-block; animation: tn-swipe 1.8s ease-in-out infinite; }
@keyframes tn-swipe { 0%, 100% { transform: translateX(-6px) rotate(-10deg); } 50% { transform: translateX(8px) rotate(10deg); } }
.tn-panel-icon { font-size: 2rem; display: inline-block; }
.tn-panel h3 { font-family: 'Mitr', sans-serif; font-size: 1.2rem; margin: 0.4rem 0 0.3rem; }
.tn-panel p { line-height: 1.65; }

/* ---------- letter ---------- */
.tn-letter {
  max-width: 640px; margin: 2rem auto 0; text-align: left; cursor: pointer;
  background:
    repeating-linear-gradient(transparent 0 31px, rgba(167, 139, 250, 0.35) 31px 32px),
    var(--cream);
  border: 3px solid var(--ink); border-radius: 16px; padding: 1.5rem 1.4rem 1.25rem;
  box-shadow: 8px 8px 0 var(--ink);
  /* never taller than the screen: extra text scrolls inside the paper, not the page */
  max-height: calc(100dvh - 7.5rem); overflow-y: auto; overscroll-behavior: contain;
  background-attachment: local; scrollbar-width: thin; scrollbar-color: var(--purple) transparent;
}
.tn-letter-body { white-space: pre-line; line-height: 32px; font-size: 1.05rem; min-height: 10rem; }
.tn-caret { animation: tn-caret 0.8s steps(1) infinite; color: var(--pink-deep); }
@keyframes tn-caret { 50% { opacity: 0; } }
.tn-letter-from { text-align: right; margin-top: 0.75rem; font-family: 'Mitr', sans-serif; color: var(--pink-deep); }

/* ---------- finale ---------- */
.tn-finale { gap: 1rem; }
.tn-final-title { font-family: 'Mochiy Pop One', sans-serif; font-size: clamp(1.6rem, 6vw, 3rem); color: #fff; -webkit-text-stroke: 2px var(--ink); paint-order: stroke fill; text-shadow: 4px 4px 0 var(--pink); }
.tn-end { font-family: 'Mochiy Pop One', sans-serif; letter-spacing: 0.3em; opacity: 0.6; margin-top: 1rem; }

@media (max-width: 767px) {
  .tn-section { padding-inline: 26px; }
  .tn-dots { right: 2px; }
  .tn-h2 { font-size: 1.45rem; }
  .tn-cake { margin-top: 2.25rem; width: min(250px, 66vw); }
  .tn-letter { margin-top: 1rem; padding: 0.9rem 0.9rem 0.8rem; box-shadow: 5px 5px 0 var(--ink);
    background: repeating-linear-gradient(transparent 0 23px, rgba(167, 139, 250, 0.35) 23px 24px), var(--cream);
    background-attachment: local; }
  .tn-letter-body { line-height: 24px; font-size: 0.9rem; min-height: 6rem; }
  .tn-letter-from { margin-top: 0.4rem; font-size: 0.92rem; }
}
@media (max-height: 640px) {
  .tn-mascot { width: min(150px, 40vw); margin-top: 0.75rem; }
  .tn-deck { height: 50dvh; margin-top: 2.5rem; }
  .tn-letter { max-height: calc(100dvh - 8.5rem); margin-top: 0.75rem; }
}

@media (prefers-reduced-motion: reduce) {
  .tn-page { scroll-behavior: auto; }
  .tn-deck .tn-panel, .tn-deck .is-front * { animation: none !important; }
  .tn-petal, .tn-bokeh, .tn-balloon, .tn-balloon svg, .tn-sparkle, .tn-mascot, .tn-eyes, .tn-gift, .tn-scroll, .tn-flame { animation: none !important; }
  .tn-petal { display: none; }
}
</style>
