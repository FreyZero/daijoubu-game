<script setup lang="ts">
/* Motion-comic photo viewer: a manga volume whose pages are made of your photos.
 * Cover → tap to open → the "camera" zooms panel by panel (each with its own FX,
 * speech bubble, narration box and onomatopoeia) → zoom out → page flip → … → 完 */
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import type { TitaSfx } from '~/composables/useTita'

export type MangaFx = 'impact' | 'zoom' | 'pan' | 'sparkle' | 'heart'
export type MangaLayout = 'splash' | 'duo' | 'duoV' | 'trio' | 'trioV' | 'quad' | 'quadM'
export interface MangaPanel {
  /** photo or video path, e.g. '/images/x.jpg' or '/images/x.mp4' ('' = placeholder art) */
  src: string
  /** which part of the photo stays in frame (CSS object-position), e.g. '50% 25%' = keep the upper part */
  pos?: string
  /** still image shown before a video plays */
  poster?: string
  /** narration box (top-left) */
  note?: string
  /** speech bubble (bottom-right) */
  say?: string
  /** onomatopoeia, e.g. 'ドーン!' (tap it on screen to re-slam) */
  sfx?: string
  /** how the panel enters */
  fx?: MangaFx
}
/** 1–4 panels per page; layout is optional (auto-picked by panel count) */
export interface MangaPage { layout?: MangaLayout; panels: MangaPanel[] }

const props = defineProps<{
  pages: MangaPage[]
  title: string
  titleJp?: string
  volume?: string | number
  from?: string
  /** cover photo (defaults to the first panel) and its focus point */
  cover?: string
  coverPos?: string
  /** photo behind the 完 end page */
  end?: string
  endPos?: string
  burst?: (x: number, y: number, count: number) => void
}>()

const t = useTita()
const sound = ref(true)
function play(n: TitaSfx) { if (sound.value) t.sfx(n) }

/* ---------- geometry: each panel is a polygon on a 100 × 141 page ---------- */
const PH = 141
type Pt = [number, number]
const LAYOUTS: Record<MangaLayout, Pt[][]> = {
  splash: [[[3, 3], [97, 3], [97, 138], [3, 138]]],
  duo: [
    [[3, 3], [97, 3], [97, 70], [3, 78]],
    [[3, 81], [97, 73], [97, 138], [3, 138]],
  ],
  /* two tall columns — best for two portrait photos */
  duoV: [
    [[3, 3], [52, 3], [46, 138], [3, 138]],
    [[55, 3], [97, 3], [97, 138], [49, 138]],
  ],
  trio: [
    [[3, 3], [97, 3], [97, 52], [3, 58]],
    [[3, 61], [48, 58.1], [44, 138], [3, 138]],
    [[51, 57.9], [97, 55], [97, 138], [47, 138]],
  ],
  trioV: [
    [[3, 3], [55, 3], [47, 138], [3, 138]],
    [[58, 3], [97, 3], [97, 68], [54.15, 68]],
    [[53.97, 71], [97, 71], [97, 138], [50, 138]],
  ],
  quad: [
    [[3, 3], [50, 3], [46, 65.26], [3, 68]],
    [[53, 3], [97, 3], [97, 62], [49, 65.06]],
    [[3, 71], [56, 67.62], [60, 138], [3, 138]],
    [[59, 67.43], [97, 65], [97, 138], [63, 138]],
  ],
  /* 4 panels where the 2nd is wide — for a page with one landscape photo in slot 2 */
  quadM: [
    [[3, 3], [48, 3], [46, 70], [3, 72]],
    [[51, 3], [97, 3], [97, 34], [50.8, 37]],
    [[50.6, 40], [97, 37], [97, 138], [48.5, 138]],
    [[3, 75], [45.8, 73], [45.5, 138], [3, 138]],
  ],
}
const AUTO_LAYOUT: MangaLayout[] = ['splash', 'splash', 'duo', 'trio', 'quad']

interface Geo { x: number; y: number; w: number; h: number; s: number; ts: number; clip: string; box: Record<string, string>; poly: string }
function geo(pts: Pt[]): Geo {
  const xs = pts.map(p => p[0])
  const ys = pts.map(p => p[1])
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  const w = Math.max(...xs) - x
  const h = Math.max(...ys) - y
  /** camera zoom used for this panel */
  const s = Math.max(1, Math.min(2.7, Math.min(100 / w, PH / h) * 0.94))
  return {
    x, y, w, h, s,
    /** text scale: big panels (little zoom) get bigger lettering so it stays readable */
    ts: Math.max(1, Math.min(1.6, 1.6 - 0.4 * (s - 1))),
    clip: `polygon(${pts.map(([px, py]) => `${(((px - x) / w) * 100).toFixed(2)}% ${(((py - y) / h) * 100).toFixed(2)}%`).join(', ')})`,
    box: { left: `${x}%`, top: `${(y / PH) * 100}%`, width: `${w}%`, height: `${(h / PH) * 100}%` },
    poly: pts.map(p => p.join(',')).join(' '),
  }
}
const pageGeos = computed(() => props.pages.map((pg) => {
  const n = Math.min(4, pg.panels.length)
  const lay = pg.layout && LAYOUTS[pg.layout].length >= n ? pg.layout : AUTO_LAYOUT[n]!
  return LAYOUTS[lay].slice(0, n).map(geo)
}))
const offsets = computed(() => {
  let a = 0
  return props.pages.map((p) => { const o = a; a += Math.min(4, p.panels.length); return o })
})

/* ---------- placeholder art (deterministic → SSR-safe) ---------- */
const PAL = [['#ffd6ec', '#e3d4ff'], ['#d6ecff', '#ffe3f1'], ['#fff2c2', '#ffd6ec'], ['#e3d4ff', '#d4f5e4'], ['#ffe0cc', '#e9e0ff']]
function mock(n: number) {
  const [a, b] = PAL[n % PAL.length]!
  const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><pattern id="d" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="1.7" fill="#4a2f6b" opacity=".13"/></pattern></defs><rect width="300" height="400" fill="url(#g)"/><rect width="300" height="400" fill="url(#d)"/><path d="M40 400q0-125 110-135t110 135z" fill="#fff" stroke="#4a2f6b" stroke-width="6"/><circle cx="150" cy="175" r="58" fill="#fff" stroke="#4a2f6b" stroke-width="6"/><circle cx="130" cy="172" r="6" fill="#4a2f6b"/><circle cx="170" cy="172" r="6" fill="#4a2f6b"/><path d="M134 196q16 13 32 0" fill="none" stroke="#4a2f6b" stroke-width="5" stroke-linecap="round"/><ellipse cx="114" cy="192" rx="9" ry="5" fill="#ffb3d1"/><ellipse cx="186" cy="192" rx="9" ry="5" fill="#ffb3d1"/><text x="150" y="66" font-size="28" text-anchor="middle" fill="#4a2f6b" font-family="sans-serif" font-weight="700">PHOTO ${String(n + 1).padStart(2, '0')}</text></svg>`
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s)
}
const src = (pi: number, k: number) => props.pages[pi]?.panels[k]?.src || mock((offsets.value[pi] ?? 0) + k)
const isVid = (s: string) => /\.(mp4|webm|mov|m4v)(\?|$)/i.test(s)
const panelOf = (pi: number, k: number) => props.pages[pi]?.panels[k]
const coverSrc = computed(() => {
  if (props.cover) return props.cover
  const first = src(0, 0)
  return isVid(first) ? (panelOf(0, 0)?.poster || mock(0)) : first
})
const allPhotos = computed(() => props.pages.flatMap((p, pi) =>
  p.panels.slice(0, 4).map((pn, k) => ({ src: src(pi, k), poster: pn.poster, video: isVid(src(pi, k)), cap: pn.say || pn.note || '' }))))

/* ---------- reading state ---------- */
type Stage = 'cover' | 'read' | 'end'
const stage = ref<Stage>('cover')
const pi = ref(0)
/** -1 = page intro (whole page, greyed) · 0..n-1 = zoomed on a panel · n = page done (whole page, all revealed) */
const step = ref(-1)
const overview = ref(false)
const seen = ref<string[]>([])
const hitK = ref(-1)
const fxKey = ref(0)
const flipCls = ref('')
const turning = ref(false)
const hinted = ref(false)
const kanKey = ref(0)

const page = computed(() => props.pages[pi.value])
const geos = computed(() => pageGeos.value[pi.value] ?? [])
const n = computed(() => geos.value.length)
const focus = computed(() => (stage.value === 'read' && !overview.value && step.value >= 0 && step.value < n.value ? step.value : -1))
const shown = (k: number) => step.value >= n.value || seen.value.includes(`${pi.value}-${k}`)

const camera = computed(() => {
  const f = focus.value
  const g = geos.value[f]
  if (f < 0 || !g) return 'translate(0%, 0%) scale(1)'
  const s = g.s
  const cx = g.x + g.w / 2
  const cy = ((g.y + g.h / 2) / PH) * 100
  const tx = Math.min(0, Math.max(100 - 100 * s, 50 - cx * s))
  const ty = Math.min(0, Math.max(100 - 100 * s, 50 - cy * s))
  return `translate(${tx.toFixed(2)}%, ${ty.toFixed(2)}%) scale(${s.toFixed(3)})`
})

const posLabel = computed(() => (stage.value === 'cover' ? 'ปก' : stage.value === 'end' ? 'จบ' : `${pi.value + 1}/${props.pages.length}`))

/* ---------- timers ---------- */
let reduce = false
const timers = new Set<ReturnType<typeof setTimeout>>()
function later(fn: () => void, ms: number) {
  const id = setTimeout(() => { timers.delete(id); fn() }, ms)
  timers.add(id)
  return id
}
let introTimer: ReturnType<typeof setTimeout> | null = null
let fxTimer: ReturnType<typeof setTimeout> | null = null
function clearIntro() { if (introTimer) clearTimeout(introTimer); introTimer = null }

/* ---------- typewriter for the focused speech bubble ---------- */
const typing = ref<{ id: string; text: string } | null>(null)
let typeTimer: ReturnType<typeof setInterval> | null = null
function typeSay(id: string, full: string) {
  if (typeTimer) clearInterval(typeTimer)
  const chars = Array.from(full)
  let k = 0
  typing.value = { id, text: '' }
  typeTimer = setInterval(() => {
    if (!typing.value) return
    typing.value.text += chars[k++] ?? ''
    if (k % 2 === 0) play('blip')
    if (k >= chars.length) {
      clearInterval(typeTimer!)
      typeTimer = null
      typing.value = null
    }
  }, 34)
}
function sayText(k: number) {
  const full = page.value?.panels[k]?.say ?? ''
  return typing.value?.id === `${pi.value}-${k}` ? typing.value.text : full
}

/* ---------- panel FX ---------- */
const frameEl = ref<HTMLElement | null>(null)
const flashEl = ref<HTMLElement | null>(null)
const KB: Record<MangaFx, [Keyframe[], KeyframeAnimationOptions]> = {
  impact: [[{ transform: 'scale(1.5)' }, { transform: 'scale(0.96)', offset: 0.55 }, { transform: 'scale(1)' }], { duration: 560, easing: 'cubic-bezier(.2,.9,.3,1)' }],
  zoom: [[{ transform: 'scale(1.32)' }, { transform: 'scale(1.04)' }], { duration: 1200, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }],
  pan: [[{ transform: 'scale(1.22) translateX(-7%)' }, { transform: 'scale(1.22) translateX(7%)' }], { duration: 4500, easing: 'ease-in-out', fill: 'forwards' }],
  sparkle: [[{ transform: 'scale(1.14)', filter: 'brightness(1.5) saturate(1.3)' }, { transform: 'scale(1)', filter: 'none' }], { duration: 1000, easing: 'ease-out' }],
  heart: [[{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 1100, easing: 'ease-in-out' }],
}
const FX_SFX: Record<MangaFx, TitaSfx> = { impact: 'stamp', zoom: 'whoosh', pan: 'flip', sparkle: 'sparkle', heart: 'boing' }
const fxOf = (k: number): MangaFx => page.value?.panels[k]?.fx ?? 'zoom'

function hit(k: number) {
  const p = page.value?.panels[k]
  if (!p) return
  hitK.value = k
  fxKey.value++
  const fx = fxOf(k)
  play(FX_SFX[fx])
  if (p.say) typeSay(`${pi.value}-${k}`, p.say)
  nextTick(() => {
    const panel = frameEl.value?.querySelector<HTMLElement>(`[data-k="${k}"]`)
    const img = panel?.querySelector<HTMLElement>('img, video')
    if (!reduce && img) {
      img.getAnimations().forEach(a => a.cancel())
      img.animate(...KB[fx])
    }
    const v = panel?.querySelector('video')
    if (v) {
      v.muted = true
      v.currentTime = 0
      v.play().catch(() => { /* autoplay blocked: poster stays */ })
    }
    if (fx === 'impact') {
      t.buzz([30, 40, 70])
      if (!reduce) {
        frameEl.value?.animate([
          { transform: 'translate(0, 0)' }, { transform: 'translate(-8px, 5px)' }, { transform: 'translate(7px, -6px)' },
          { transform: 'translate(-5px, 3px)' }, { transform: 'translate(3px, -2px)' }, { transform: 'translate(0, 0)' },
        ], { duration: 430, easing: 'ease-out' })
        flashEl.value?.animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' })
      }
      if (panel && props.burst) {
        const r = panel.getBoundingClientRect()
        props.burst(r.left + r.width / 2, r.top + r.height / 2, 45)
      }
    } else if (fx === 'heart' || fx === 'sparkle') {
      t.buzz(15)
    }
  })
}
/* ---------- video panels (always muted) ---------- */
function pauseVideos() { frameEl.value?.querySelectorAll('video').forEach(v => v.pause()) }

function goStep(k: number) {
  clearIntro()
  pauseVideos()
  step.value = k
  hitK.value = -1
  if (k >= 0 && k < n.value) {
    const id = `${pi.value}-${k}`
    if (!seen.value.includes(id)) seen.value = [...seen.value, id]
    if (fxTimer) clearTimeout(fxTimer)
    fxTimer = setTimeout(() => hit(k), reduce ? 0 : 420)
  } else if (k >= n.value) {
    play('whoosh')
  }
}

/* ---------- page flips ---------- */
const wait = (ms: number) => new Promise<void>(r => later(r, ms))
async function flip(dir: 1 | -1, swap: () => void) {
  if (turning.value) return
  turning.value = true
  clearIntro()
  pauseVideos()
  typing.value = null
  if (typeTimer) clearInterval(typeTimer)
  play('flip')
  flipCls.value = dir > 0 ? 'out-next' : 'out-prev'
  await wait(reduce ? 0 : 270)
  swap()
  hitK.value = -1
  overview.value = false
  flipCls.value = dir > 0 ? 'in-next' : 'in-prev'
  await wait(reduce ? 0 : 330)
  flipCls.value = ''
  turning.value = false
}
function startIntro() {
  clearIntro()
  introTimer = setTimeout(() => {
    if (stage.value === 'read' && step.value === -1 && !overview.value) goStep(0)
  }, reduce ? 300 : 950)
}
function turnPage(dir: 1 | -1) {
  if (stage.value !== 'read') return
  const to = pi.value + dir
  if (to < 0) {
    flip(-1, () => { stage.value = 'cover' })
  } else if (to >= props.pages.length) {
    flip(1, () => { stage.value = 'end' }).then(celebrate)
  } else {
    flip(dir, () => {
      pi.value = to
      step.value = dir > 0 ? -1 : (pageGeos.value[to]?.length ?? 0)
    }).then(() => { if (dir > 0) startIntro() })
  }
}
function openCover() {
  flip(1, () => { stage.value = 'read'; pi.value = 0; step.value = -1 }).then(startIntro)
  t.buzz(20)
}
function celebrate() {
  kanKey.value++
  play('fanfare')
  t.buzz([40, 60, 40, 60, 120])
  const r = frameEl.value?.getBoundingClientRect()
  if (r && props.burst) {
    props.burst(r.left + r.width / 2, r.top + r.height * 0.35, 120)
    later(() => props.burst?.(r.left + r.width * 0.2, r.top + r.height * 0.5, 60), 250)
    later(() => props.burst?.(r.left + r.width * 0.8, r.top + r.height * 0.5, 60), 450)
  }
}
function restart() {
  seen.value = []
  flip(1, () => { stage.value = 'read'; pi.value = 0; step.value = -1 }).then(startIntro)
}

/* ---------- navigation ---------- */
function next() {
  if (turning.value) return
  hinted.value = true
  if (stage.value === 'cover') { openCover(); return }
  if (stage.value === 'end') return
  if (overview.value) {
    overview.value = false
    play('whoosh')
    if (step.value < 0) goStep(0)
    return
  }
  if (step.value < n.value - 1) goStep(step.value + 1)
  else if (step.value === n.value - 1) goStep(n.value)
  else turnPage(1)
}
function prev() {
  if (turning.value) return
  hinted.value = true
  if (stage.value === 'end') {
    const last = props.pages.length - 1
    flip(-1, () => { stage.value = 'read'; pi.value = last; step.value = pageGeos.value[last]?.length ?? 0 })
    return
  }
  if (stage.value !== 'read') return
  overview.value = false
  if (step.value > 0) goStep(step.value - 1)
  else turnPage(-1)
}
function toggleOverview() {
  if (stage.value !== 'read' || turning.value) return
  clearIntro()
  overview.value = !overview.value
  play('whoosh')
}

/* ---------- autoplay (motion-comic mode) ---------- */
const auto = ref(false)
let autoTimer: ReturnType<typeof setTimeout> | null = null
function tickAuto() {
  if (autoTimer) clearTimeout(autoTimer)
  if (!auto.value) return
  autoTimer = setTimeout(() => {
    if (!auto.value) return
    if (stage.value === 'end') { auto.value = false; return }
    next()
    tickAuto()
  }, stage.value === 'cover' ? 500 : step.value >= n.value ? 1500 : 2900)
}
function toggleAuto() {
  auto.value = !auto.value
  play('tap')
  if (auto.value) tickAuto()
  else if (autoTimer) clearTimeout(autoTimer)
}

/* ---------- reactions (long-press / reaction buttons) ---------- */
interface Fly { id: number; e: string; x: number; y: number; dx: number; rot: number; d: number }
const flies = ref<Fly[]>([])
let flyId = 0
function react(e: string, at?: { x: number; y: number }) {
  const fr = frameEl.value?.getBoundingClientRect()
  if (!fr) return
  const x = at ? ((at.x - fr.left) / fr.width) * 100 : 50
  const y = at ? ((at.y - fr.top) / fr.height) * 100 : 62
  const count = reduce ? 2 : 7
  for (let i = 0; i < count; i++) {
    const id = ++flyId
    flies.value.push({ id, e, x, y, dx: (Math.random() - 0.5) * 140, rot: (Math.random() - 0.5) * 60, d: i * 45 })
    later(() => { flies.value = flies.value.filter(f => f.id !== id) }, 1500)
  }
  play(e === '😂' ? 'boing' : 'pop')
  t.buzz(15)
}
/* ---------- shrink long onomatopoeia so it never runs past its panel ---------- */
const sfxFit = ref<Record<string, number>>({})
function fitSfx() {
  const next = { ...sfxFit.value }
  let changed = false
  frameEl.value?.querySelectorAll<HTMLElement>('.mg-sfx').forEach((el) => {
    const box = el.parentElement
    const id = el.dataset.id
    if (!box || !id || !el.offsetWidth) return
    const cur = next[id] ?? 1
    const natural = el.offsetWidth / cur
    const fit = Math.min(1, (box.offsetWidth * 0.9) / natural)
    if (Math.abs(fit - cur) > 0.01) { next[id] = Number(fit.toFixed(3)); changed = true }
  })
  if (changed) sfxFit.value = next
}
watch([pi, stage, step, fxKey], () => nextTick(fitSfx))
function slamSfx(k: number) {
  hitK.value = k
  fxKey.value++
  play('pop')
  t.buzz(20)
}

/* ---------- gestures on the frame ---------- */
let down: { x: number; y: number; k: number; long: boolean } | null = null
let lpTimer: ReturnType<typeof setTimeout> | null = null
function onDown(e: PointerEvent) {
  if (e.pointerType === 'mouse' && e.button !== 0) return
  const kEl = (e.target as Element).closest<HTMLElement>('[data-k]')
  down = { x: e.clientX, y: e.clientY, k: kEl ? Number(kEl.dataset.k) : -1, long: false }
  if (lpTimer) clearTimeout(lpTimer)
  lpTimer = setTimeout(() => {
    if (!down) return
    down.long = true
    react('💖', { x: down.x, y: down.y })
  }, 520)
}
function onMove(e: PointerEvent) {
  if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12 && lpTimer) { clearTimeout(lpTimer); lpTimer = null }
}
function onUp(e: PointerEvent) {
  if (lpTimer) { clearTimeout(lpTimer); lpTimer = null }
  const d = down
  down = null
  if (!d || d.long) return
  const dx = e.clientX - d.x
  const dy = e.clientY - d.y
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) {
    hinted.value = true
    if (stage.value === 'cover') { if (dx < 0) openCover() }
    else if (stage.value === 'end') { if (dx > 0) prev() }
    else turnPage(dx < 0 ? 1 : -1)
    return
  }
  if (Math.abs(dx) > 12 || Math.abs(dy) > 12) return
  // tap a panel while seeing the whole page → jump into it
  if (stage.value === 'read' && d.k >= 0 && (overview.value || step.value < 0 || step.value >= n.value)) {
    hinted.value = true
    overview.value = false
    goStep(d.k)
    return
  }
  const r = frameEl.value?.getBoundingClientRect()
  if (r && e.clientX - r.left < r.width * 0.3 && stage.value !== 'cover') prev()
  else next()
}
function onCancel() {
  if (lpTimer) clearTimeout(lpTimer)
  lpTimer = null
  down = null
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); next() }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); prev() }
}

/* ---------- gallery ---------- */
const gallery = ref(false)
const lb = ref<number | null>(null)
function openGallery() { gallery.value = true; lb.value = null; play('pop') }
function lbGo(d: number) {
  if (lb.value === null) return
  const N = allPhotos.value.length
  lb.value = (lb.value + d + N) % N
  play('flip')
}
let lbX = 0
function lbDown(e: PointerEvent) { lbX = e.clientX }
function lbUp(e: PointerEvent) {
  const dx = e.clientX - lbX
  if (Math.abs(dx) > 50) lbGo(dx < 0 ? 1 : -1)
}

/* ---------- lifecycle: pause autoplay when scrolled away ---------- */
const root = ref<HTMLElement | null>(null)
let io: IntersectionObserver | null = null
onMounted(() => {
  reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  io = new IntersectionObserver(([en]) => {
    if (en && !en.isIntersecting && auto.value) {
      auto.value = false
      if (autoTimer) clearTimeout(autoTimer)
    }
  }, { threshold: 0.4 })
  if (root.value) io.observe(root.value)
  window.addEventListener('resize', fitSfx)
  document.fonts?.ready.then(() => fitSfx())
})
onBeforeUnmount(() => {
  io?.disconnect()
  window.removeEventListener('resize', fitSfx)
  timers.forEach(clearTimeout)
  clearIntro()
  if (fxTimer) clearTimeout(fxTimer)
  if (autoTimer) clearTimeout(autoTimer)
  if (typeTimer) clearInterval(typeTimer)
  if (lpTimer) clearTimeout(lpTimer)
})
</script>

<template>
  <div ref="root" class="mg">
    <div
      ref="frameEl" class="mg-frame" tabindex="0" role="region" aria-label="มังงะความทรงจำ — แตะเพื่ออ่านต่อ"
      @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="onCancel" @pointerleave="onCancel"
      @keydown="onKey" @contextmenu.prevent>
      <div class="mg-flip" :class="flipCls">
        <!-- ===== cover ===== -->
        <div v-if="stage === 'cover'" class="mg-cover">
          <img :src="coverSrc" alt="" class="mg-cover-img" :style="{ objectPosition: coverPos }" draggable="false">
          <div class="mg-cover-shade" />
          <div class="mg-cover-top">
            <span class="mg-cover-vol">第{{ volume ?? 1 }}巻</span>
            <span class="mg-cover-label">MEMORIES</span>
          </div>
          <div v-if="titleJp" class="mg-cover-jp">{{ titleJp }}</div>
          <div class="mg-cover-title">{{ title }}</div>
          <div class="mg-cover-sub">思い出の記録 · บันทึกความทรงจำ</div>
          <div class="mg-cover-bottom">
            <span class="mg-cover-bar" />
            <span class="mg-cover-pub">{{ from || 'Birthday' }} Comics</span>
          </div>
          <div class="mg-cover-tap">📖 แตะเพื่อเปิดอ่าน</div>
          <div class="mg-cover-shine" />
        </div>

        <!-- ===== a page ===== -->
        <div v-else-if="stage === 'read'" class="mg-page">
          <div class="mg-cam" :class="{ focusing: focus >= 0 }" :style="{ transform: camera }">
            <div
              v-for="(g, k) in geos" :key="`${pi}-${k}`" :data-k="k" class="mg-panel"
              :class="{ seen: shown(k), on: focus === k }" :style="{ ...g.box, clipPath: g.clip }">
              <video
                v-if="isVid(src(pi, k))" :src="src(pi, k)" :poster="panelOf(pi, k)?.poster" :style="{ objectPosition: panelOf(pi, k)?.pos }"
                muted playsinline loop preload="metadata" />
              <img v-else :src="src(pi, k)" alt="" :style="{ objectPosition: panelOf(pi, k)?.pos }" draggable="false">
              <div v-if="hitK === k && (fxOf(k) === 'impact' || fxOf(k) === 'zoom')" :key="`l${fxKey}`" class="mg-lines" :class="fxOf(k)" />
              <div v-if="hitK === k && fxOf(k) === 'sparkle'" :key="`s${fxKey}`" class="mg-twinkle">
                <i v-for="j in 7" :key="j" :style="{ '--j': j, left: `${j * 12 - 4}%`, top: `${12 + ((j * 37) % 70)}%` }">✦</i>
              </div>
              <div v-if="hitK === k && fxOf(k) === 'heart'" :key="`h${fxKey}`" class="mg-hearts">
                <i v-for="j in 6" :key="j" :style="{ '--j': j, left: `${j * 14 - 6}%` }">♥</i>
              </div>
              <span v-if="!shown(k)" class="mg-q">?</span>
            </div>
            <svg class="mg-borders" viewBox="0 0 100 141" aria-hidden="true">
              <polygon v-for="(g, k) in geos" :key="k" :points="g.poly" />
            </svg>
            <!-- text layer (not clipped, sits over panel edges like real manga) -->
            <template v-for="(g, k) in geos" :key="`o${k}`">
              <div v-if="shown(k)" class="mg-over" :style="{ ...g.box, '--ts': g.ts }">
                <div v-if="page?.panels[k]?.note" class="mg-note">{{ page.panels[k]!.note }}</div>
                <button
                  v-if="page?.panels[k]?.sfx" :key="`x${k}-${hitK === k ? fxKey : 0}`" type="button" class="mg-sfx"
                  :class="{ slam: hitK === k }" :data-id="`${pi}-${k}`" :style="{ '--fit': sfxFit[`${pi}-${k}`] ?? 1 }"
                  :aria-label="`เอฟเฟกต์ ${page.panels[k]!.sfx}`"
                  @pointerdown.stop @pointerup.stop @click.stop="slamSfx(k)">
                  {{ page.panels[k]!.sfx }}
                </button>
                <div v-if="page?.panels[k]?.say" class="mg-say" :class="{ typing: typing?.id === `${pi}-${k}` }">
                  {{ sayText(k) }}
                </div>              </div>
            </template>
            <span class="mg-folio">— {{ pi + 1 }} —</span>
          </div>
        </div>

        <!-- ===== the end ===== -->
        <div v-else class="mg-end" :class="{ 'has-photo': end }">
          <img v-if="end" :src="end" alt="" class="mg-end-img" :style="{ objectPosition: endPos }" draggable="false">
          <template v-if="!end">
            <div class="mg-end-burst" />
            <div :key="kanKey" class="mg-end-kan">完</div>
          </template>
          <p class="mg-end-thanks">ขอบคุณที่อ่านจนจบ ♡</p>
          <p class="mg-end-next">ภาคต่อ… รอติดตามปีหน้า!</p>
          <div class="mg-end-row">
            <button type="button" class="mg-end-btn" @pointerdown.stop @pointerup.stop @click.stop="restart">📖 อ่านอีกครั้ง</button>
            <button type="button" class="mg-end-btn is-pink" @pointerdown.stop @pointerup.stop @click.stop="openGallery">🖼️ ดูรูปทั้งหมด</button>
          </div>
        </div>
      </div>

      <div ref="flashEl" class="mg-flash" />
      <span
        v-for="f in flies" :key="f.id" class="mg-fly"
        :style="{ left: `${f.x}%`, top: `${f.y}%`, '--dx': `${f.dx}px`, '--rot': `${f.rot}deg`, animationDelay: `${f.d}ms` }">{{ f.e }}</span>
      <button
        v-if="stage === 'read'" type="button" class="mg-sound" :aria-label="sound ? 'ปิดเสียง' : 'เปิดเสียง'"
        @pointerdown.stop @pointerup.stop @click.stop="sound = !sound">{{ sound ? '🔊' : '🔇' }}</button>
      <Transition name="mg-fade">
        <div v-if="stage === 'read' && !hinted" class="mg-hint">แตะ = อ่านต่อ · ปัด = พลิกหน้า · กดค้าง = ส่งหัวใจ</div>
      </Transition>
    </div>

    <!-- ===== controls ===== -->
    <div class="mg-ctrl">
      <button type="button" class="mg-ic" aria-label="ก่อนหน้า" @click="prev">‹</button>
      <button type="button" class="mg-ic" aria-label="ส่งหัวใจ" @click="react('😍')">😍</button>
      <button type="button" class="mg-ic" aria-label="ขำ" @click="react('😂')">😂</button>
      <div class="mg-pos">
        <b>{{ posLabel }}</b>
        <span v-if="stage === 'read'" class="mg-dots">
          <i v-for="k in n" :key="k" :class="{ on: focus === k - 1, seen: shown(k - 1) }" />
        </span>
      </div>
      <button type="button" class="mg-ic" :class="{ on: overview }" aria-label="ดูทั้งหน้า" @click="toggleOverview">🔍</button>
      <button type="button" class="mg-ic" :class="{ on: auto }" :aria-label="auto ? 'หยุดเล่นอัตโนมัติ' : 'เล่นอัตโนมัติ'" @click="toggleAuto">{{ auto ? '⏸' : '▶' }}</button>
      <button type="button" class="mg-ic is-next" aria-label="ถัดไป" @click="next">›</button>
    </div>

    <!-- ===== gallery ===== -->
    <Teleport to="body">
      <Transition name="mg-fade">
        <div v-if="gallery" class="mg-gal" @click.self="gallery = false">
          <div class="mg-gal-box">
            <div class="mg-gal-head">
              <b>🖼️ รูปทั้งหมด ({{ allPhotos.length }})</b>
              <button type="button" class="mg-ic" aria-label="ปิด" @click="gallery = false">✕</button>
            </div>
            <div class="mg-gal-grid">
              <button
                v-for="(ph, i) in allPhotos" :key="i" type="button" class="mg-gal-item"
                :style="{ '--r': `${((i * 37) % 9) - 4}deg` }" :aria-label="`ดูรูปที่ ${i + 1}`" @click="lb = i; play('pop')">
                <img :src="ph.video ? (ph.poster || mock(i)) : ph.src" alt="" loading="lazy">
                <span v-if="ph.video" class="mg-gal-play">▶</span>
              </button>
            </div>
          </div>
          <Transition name="mg-zoom">
            <div v-if="lb !== null" class="mg-lb" @click.self="lb = null" @pointerdown="lbDown" @pointerup="lbUp">
              <figure :key="lb" class="mg-lb-fig">
                <video
                  v-if="allPhotos[lb]?.video" :src="allPhotos[lb]?.src" :poster="allPhotos[lb]?.poster"
                  muted loop playsinline autoplay />
                <img v-else :src="allPhotos[lb]?.src" alt="">
                <figcaption v-if="allPhotos[lb]?.cap">{{ allPhotos[lb]?.cap }}</figcaption>
              </figure>
              <div class="mg-lb-row">
                <button type="button" class="mg-ic" aria-label="รูปก่อนหน้า" @click="lbGo(-1)">‹</button>
                <span>{{ lb + 1 }} / {{ allPhotos.length }}</span>
                <button type="button" class="mg-ic" aria-label="รูปถัดไป" @click="lbGo(1)">›</button>
                <button type="button" class="mg-ic" aria-label="ปิด" @click="lb = null">✕</button>
              </div>
            </div>
          </Transition>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.mg {
  --ink: #2b1d3a;
  --w: min(84vw, 360px, calc((100dvh - 250px) * 0.709));
  width: var(--w); margin-top: 0.9rem; display: flex; flex-direction: column; align-items: center; gap: 12px;
}
.mg-frame {
  position: relative; width: 100%; aspect-ratio: 100 / 141; overflow: hidden; border-radius: 4px;
  background: #fffdf7; box-shadow: 0 0 0 3px var(--ink), 7px 7px 0 3px var(--ink);
  perspective: 1400px; touch-action: pan-y; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
  cursor: pointer; outline: none;
}
.mg-frame:focus-visible { box-shadow: 0 0 0 3px var(--ink), 7px 7px 0 3px var(--ink), 0 0 0 7px #ff7eb6; }
.mg-flip { position: absolute; inset: 0; transform-style: preserve-3d; }
.mg-flip.out-next { transform-origin: 0 50%; animation: mg-out-next 0.27s ease-in forwards; }
.mg-flip.in-next { transform-origin: 100% 50%; animation: mg-in-next 0.33s ease-out; }
.mg-flip.out-prev { transform-origin: 100% 50%; animation: mg-out-prev 0.27s ease-in forwards; }
.mg-flip.in-prev { transform-origin: 0 50%; animation: mg-in-prev 0.33s ease-out; }
@keyframes mg-out-next { to { transform: rotateY(-80deg); filter: brightness(0.6); } }
@keyframes mg-in-next { from { transform: rotateY(70deg); filter: brightness(0.7); } }
@keyframes mg-out-prev { to { transform: rotateY(80deg); filter: brightness(0.6); } }
@keyframes mg-in-prev { from { transform: rotateY(-70deg); filter: brightness(0.7); } }

/* ---------- cover ---------- */
.mg-cover { position: absolute; inset: 0; container-type: inline-size; overflow: hidden; background: #ffd6ec; color: #fff; }
.mg-cover-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; animation: mg-cover-kb 9s ease-in-out infinite alternate; }
@keyframes mg-cover-kb { to { transform: scale(1.12) translate(-2%, 2%); } }
.mg-cover-shade { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(43, 29, 58, 0.55) 0%, transparent 32%, transparent 52%, rgba(43, 29, 58, 0.85) 100%); }
.mg-cover-top { position: absolute; top: 4%; left: 5%; right: 5%; display: flex; justify-content: space-between; align-items: center; }
.mg-cover-vol {
  font-family: 'Mochiy Pop One', sans-serif; font-size: 5.5cqw; background: #ff7eb6; color: #fff; padding: 0.6cqw 2.4cqw;
  border: 0.8cqw solid #fff; border-radius: 2cqw; transform: rotate(-4deg); box-shadow: 1cqw 1cqw 0 var(--ink);
}
.mg-cover-label { font-family: 'Mochiy Pop One', sans-serif; font-size: 3.4cqw; letter-spacing: 0.35em; opacity: 0.9; }
.mg-cover-jp {
  position: absolute; top: 17%; right: 5%; writing-mode: vertical-rl; font-family: 'Mochiy Pop One', sans-serif;
  font-size: 11cqw; line-height: 1; color: #fff; -webkit-text-stroke: 1.4cqw var(--ink); paint-order: stroke fill;
  text-shadow: 1.2cqw 1.2cqw 0 #ff7eb6; letter-spacing: 0.08em;
}
.mg-cover-title {
  position: absolute; left: 5%; right: 5%; bottom: 21%; font-family: 'Mochiy Pop One', sans-serif; font-size: 15cqw; line-height: 1;
  color: #ffd166; -webkit-text-stroke: 1.6cqw var(--ink); paint-order: stroke fill; text-shadow: 1.6cqw 1.6cqw 0 #ff7eb6;
  transform: rotate(-5deg); transform-origin: left bottom; animation: mg-title-in 0.9s cubic-bezier(.2, 1.5, .4, 1) both;
}
@keyframes mg-title-in { from { transform: rotate(-5deg) scale(1.8); opacity: 0; } }
.mg-cover-sub { position: absolute; left: 6%; bottom: 14%; font-family: 'Mitr', sans-serif; font-size: 4.2cqw; text-shadow: 0 0.5cqw 1.5cqw rgba(0, 0, 0, 0.5); }
.mg-cover-bottom { position: absolute; left: 6%; right: 6%; bottom: 4%; display: flex; justify-content: space-between; align-items: flex-end; }
.mg-cover-bar {
  width: 22cqw; height: 9cqw; border: 0.6cqw solid #fff; background: #fff repeating-linear-gradient(90deg, var(--ink) 0 0.6cqw, transparent 0.6cqw 1.1cqw, var(--ink) 1.1cqw 1.4cqw, transparent 1.4cqw 2.2cqw);
}
.mg-cover-pub { font-size: 3.2cqw; opacity: 0.9; font-family: 'Mitr', sans-serif; }
.mg-cover-tap {
  position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); font-family: 'Mitr', sans-serif; font-size: 4.6cqw;
  background: rgba(255, 255, 255, 0.92); color: var(--ink); border: 0.8cqw solid var(--ink); border-radius: 99px; padding: 1.6cqw 4.5cqw;
  box-shadow: 1cqw 1cqw 0 var(--ink); white-space: nowrap; animation: mg-tap 1.4s ease-in-out infinite;
}
@keyframes mg-tap { 50% { transform: translate(-50%, -50%) scale(1.08); } }
.mg-cover-shine {
  position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(115deg, transparent 35%, rgba(255, 255, 255, 0.5) 48%, transparent 60%);
  transform: translateX(-120%); animation: mg-shine 3.6s ease-in-out infinite 1s;
}
@keyframes mg-shine { 0% { transform: translateX(-120%); } 45%, 100% { transform: translateX(120%); } }

/* ---------- page ---------- */
.mg-page { position: absolute; inset: 0; background: #fffdf7; overflow: hidden; }
.mg-cam {
  position: absolute; inset: 0; transform-origin: 0 0; container-type: inline-size;
  transition: transform 0.7s cubic-bezier(.65, 0, .25, 1); will-change: transform;
}
.mg-panel { position: absolute; overflow: hidden; background: #efe6f7; transition: filter 0.45s ease, opacity 0.45s ease; }
.mg-panel img, .mg-panel video { width: 100%; height: 100%; object-fit: cover; display: block; transform-origin: 50% 50%; -webkit-user-drag: none; pointer-events: none; }
.mg-panel:not(.seen) { filter: grayscale(1) contrast(0.7) brightness(1.18); }
.mg-cam.focusing .mg-panel:not(.on) { filter: brightness(0.55) saturate(0.6); }
.mg-q {
  position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); font-family: 'Mochiy Pop One', sans-serif;
  font-size: 14cqw; color: #fff; -webkit-text-stroke: 1cqw var(--ink); paint-order: stroke fill; opacity: 0.85;
  animation: mg-q 1.6s ease-in-out infinite;
}
@keyframes mg-q { 50% { transform: translate(-50%, -58%) rotate(8deg); } }
.mg-borders { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; overflow: visible; }
.mg-borders polygon { fill: none; stroke: var(--ink); stroke-width: 0.85; stroke-linejoin: round; }
.mg-folio { position: absolute; bottom: 0.4%; left: 50%; transform: translateX(-50%); font-size: 2.4cqw; color: var(--ink); opacity: 0.6; font-family: 'Mitr', sans-serif; }

/* panel fx overlays */
.mg-lines {
  position: absolute; inset: -40%; pointer-events: none;
  background: repeating-conic-gradient(from 0deg at 50% 50%, rgba(43, 29, 58, 0.62) 0 1.1deg, transparent 1.1deg 5.5deg);
  -webkit-mask-image: radial-gradient(circle at center, transparent 30%, #000 62%);
  mask-image: radial-gradient(circle at center, transparent 30%, #000 62%);
  animation: mg-lines 1.6s steps(8) forwards;
}
.mg-lines.impact { background: repeating-conic-gradient(from 0deg at 50% 50%, rgba(255, 255, 255, 0.95) 0 1.4deg, rgba(43, 29, 58, 0.55) 1.4deg 2.2deg, transparent 2.2deg 6deg); }
@keyframes mg-lines {
  0% { opacity: 0; transform: scale(1.4) rotate(0deg); }
  12% { opacity: 1; transform: scale(1) rotate(2deg); }
  40% { transform: scale(1.04) rotate(-2deg); }
  75% { opacity: 0.85; transform: scale(1) rotate(1deg); }
  100% { opacity: 0; transform: scale(1.06) rotate(0deg); }
}
.mg-twinkle i, .mg-hearts i { position: absolute; font-style: normal; pointer-events: none; }
.mg-twinkle i { color: #fff; font-size: 7cqw; text-shadow: 0 0 2cqw #ffd166; animation: mg-tw 1.4s ease-out calc(var(--j) * 0.09s) both; }
@keyframes mg-tw { 0% { opacity: 0; transform: scale(0) rotate(0); } 40% { opacity: 1; transform: scale(1.3) rotate(90deg); } 100% { opacity: 0; transform: scale(0.6) rotate(180deg); } }
.mg-hearts i { color: #ff5fa2; font-size: 6.5cqw; -webkit-text-stroke: 0.5cqw #fff; top: 70%; animation: mg-heart 1.6s ease-out calc(var(--j) * 0.12s) both; }
@keyframes mg-heart { 0% { opacity: 0; transform: translateY(0) scale(0.4); } 25% { opacity: 1; transform: translateY(-20%) scale(1.2); } 100% { opacity: 0; transform: translateY(-420%) scale(0.9); } }

/* text layer */
.mg-over { position: absolute; pointer-events: none; }
.mg-note {
  position: absolute; top: 4%; left: 4%; max-width: 66%; padding: 0.25em 0.6em; font-family: 'Mitr', sans-serif; font-size: calc(2.7cqw * var(--ts, 1));
  line-height: 1.35; color: var(--ink); background: #fff8e1; border: 0.45cqw solid var(--ink); box-shadow: 0.6cqw 0.6cqw 0 var(--ink);
  animation: mg-note-in 0.45s ease-out both;
}
@keyframes mg-note-in { from { opacity: 0; transform: translateX(-12%); } }
.mg-say {
  position: absolute; right: 4%; bottom: 6%; max-width: 80%; padding: 0.4em 0.9em; font-family: 'Mitr', sans-serif; font-size: calc(3.3cqw * var(--ts, 1));
  line-height: 1.35; color: var(--ink); text-align: center; background: #fff; border: 0.5cqw solid var(--ink); border-radius: 50% / 46%;
  min-height: 2em; animation: mg-say-in 0.42s cubic-bezier(.2, 1.6, .4, 1) both;
}
.mg-say::after {
  content: ''; position: absolute; right: 22%; bottom: -0.6em; width: 0.85em; height: 0.85em; background: #fff;
  border-right: 0.5cqw solid var(--ink); border-bottom: 0.5cqw solid var(--ink); transform: skewX(35deg) rotate(30deg);
}
.mg-say.typing::before { content: '▍'; position: absolute; right: 1.6cqw; bottom: 0.6cqw; font-size: 2.6cqw; color: #ec4899; animation: mg-blink 0.6s steps(2) infinite; }
@keyframes mg-say-in { from { opacity: 0; transform: scale(0.2); } }
@keyframes mg-blink { 50% { opacity: 0; } }
.mg-sfx {
  /* lower-left: real photos usually have faces near the top */
  position: absolute; bottom: 24%; left: 5%; pointer-events: auto; padding: 0; border: 0; background: none; cursor: pointer;
  font-family: 'Mochiy Pop One', sans-serif; font-size: calc(6.5cqw * var(--ts, 1) * var(--fit, 1)); line-height: 1; color: #fff; white-space: nowrap;
  -webkit-text-stroke: 0.9cqw var(--ink); paint-order: stroke fill; text-shadow: 0.8cqw 0.8cqw 0 #ff7eb6;
  transform: rotate(-12deg); -webkit-tap-highlight-color: transparent;
}
.mg-sfx.slam { animation: mg-slam 0.55s cubic-bezier(.2, 1.6, .4, 1) both, mg-jit 0.12s steps(2) 0.55s 4; }
@keyframes mg-slam { 0% { opacity: 0; transform: rotate(-12deg) scale(3); } 60% { opacity: 1; transform: rotate(-8deg) scale(0.88); } 100% { transform: rotate(-12deg) scale(1); } }
@keyframes mg-jit { 50% { transform: rotate(-12deg) translate(0.6cqw, -0.4cqw); } }

/* ---------- end page ---------- */
.mg-end {
  position: absolute; inset: 0; container-type: inline-size; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 2cqw; background: #fffdf7; color: var(--ink); text-align: center; overflow: hidden;
}
.mg-end-burst {
  position: absolute; inset: -30%;
  background: repeating-conic-gradient(from 0deg at 50% 42%, rgba(255, 126, 182, 0.22) 0 4deg, transparent 4deg 12deg);
  animation: mg-spin 30s linear infinite;
}
@keyframes mg-spin { to { transform: rotate(360deg); } }
.mg-end { z-index: 0; }
/* with a photo: the photo fills the page untouched; text + buttons sit on a dark band at the bottom */
.mg-end-img { position: absolute; z-index: -1; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.mg-end.has-photo { justify-content: flex-end; gap: 1cqw; padding-bottom: 5cqw; color: #fff; }
.mg-end.has-photo::before {
  content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 42%; z-index: 0;
  background: linear-gradient(to top, rgba(43, 29, 58, 0.82) 0%, rgba(43, 29, 58, 0.5) 55%, rgba(43, 29, 58, 0) 100%);
}
.mg-end.has-photo .mg-end-thanks { font-size: 5.4cqw; text-shadow: 0 0.4cqw 1.2cqw rgba(0, 0, 0, 0.5); }
.mg-end.has-photo .mg-end-next { opacity: 0.85; font-size: 3.6cqw; }
.mg-end.has-photo .mg-end-row { flex-direction: row; gap: 2.4cqw; margin-top: 2cqw; }
.mg-end.has-photo .mg-end-btn { font-size: 3.8cqw; padding: 1.4cqw 3.6cqw; }
.mg-gal-item { position: relative; }
.mg-gal-play {
  position: absolute; left: 50%; top: 45%; transform: translate(-50%, -50%); width: 34px; height: 34px; border-radius: 50%;
  display: grid; place-items: center; background: rgba(43, 29, 58, 0.75); color: #fff; font-size: 14px; border: 2px solid #fff;
}
.mg-lb-fig video { width: min(86vw, 420px); max-height: 66dvh; background: #000; border-radius: 6px; }
.mg-end-kan {
  position: relative; font-family: 'Mochiy Pop One', sans-serif; font-size: 34cqw; line-height: 1; color: #ff5fa2;
  -webkit-text-stroke: 1.8cqw var(--ink); paint-order: stroke fill; text-shadow: 2cqw 2cqw 0 var(--ink);
  animation: mg-kan 0.8s cubic-bezier(.2, 1.6, .4, 1) both;
}
@keyframes mg-kan { 0% { opacity: 0; transform: scale(3) rotate(-20deg); } 70% { opacity: 1; transform: scale(0.9) rotate(4deg); } 100% { transform: none; } }
.mg-end-thanks { position: relative; margin: 0; font-family: 'Mitr', sans-serif; font-size: 6cqw; }
.mg-end-next { position: relative; margin: 0; font-size: 4cqw; opacity: 0.7; }
.mg-end-row { position: relative; display: flex; flex-direction: column; gap: 2.4cqw; margin-top: 3cqw; }
.mg-end-btn {
  font-family: 'Mitr', sans-serif; font-size: 4.6cqw; min-height: 40px; padding: 1.8cqw 5cqw; border-radius: 99px; cursor: pointer;
  background: #fff; color: var(--ink); border: 0.8cqw solid var(--ink); box-shadow: 1cqw 1cqw 0 var(--ink);
}
.mg-end-btn.is-pink { background: #ff7eb6; color: #fff; }
.mg-end-btn:active { transform: translate(0.6cqw, 0.6cqw); box-shadow: 0.4cqw 0.4cqw 0 var(--ink); }

/* ---------- frame chrome ---------- */
.mg-flash { position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; }
.mg-fly {
  position: absolute; z-index: 3; font-size: 28px; pointer-events: none; transform: translate(-50%, -50%);
  animation: mg-fly 1.3s cubic-bezier(.2, .8, .3, 1) both;
}
@keyframes mg-fly {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(0.3); }
  20% { opacity: 1; transform: translate(calc(-50% + var(--dx) * 0.3), -120%) scale(1.3) rotate(var(--rot)); }
  100% { opacity: 0; transform: translate(calc(-50% + var(--dx)), -480%) scale(0.9) rotate(calc(var(--rot) * 2)); }
}
.mg-sound {
  position: absolute; z-index: 4; bottom: 6px; left: 6px; width: 32px; height: 32px; border-radius: 50%; cursor: pointer;
  background: rgba(255, 255, 255, 0.85); border: 2px solid var(--ink); font-size: 14px; display: grid; place-items: center;
}
.mg-hint {
  position: absolute; z-index: 4; left: 50%; top: 8px; transform: translateX(-50%); white-space: nowrap; pointer-events: none;
  font-size: 11.5px; font-family: 'Mitr', sans-serif; color: #fff; background: rgba(43, 29, 58, 0.82); border-radius: 99px; padding: 4px 12px;
}

/* ---------- controls ---------- */
.mg-ctrl { display: flex; align-items: center; justify-content: center; gap: 5px; width: 100%; }
.mg-ic {
  width: 38px; height: 38px; flex: none; display: grid; place-items: center; border-radius: 50%; cursor: pointer; color: #4a2f6b;
  background: #fff; border: 2.5px solid #4a2f6b; box-shadow: 2px 2px 0 #4a2f6b; font-size: 17px; line-height: 1;
  -webkit-tap-highlight-color: transparent; touch-action: manipulation;
}
.mg-ic:active { transform: translate(1px, 1px); box-shadow: 1px 1px 0 #4a2f6b; }
.mg-ic.on { background: #ffd166; }
.mg-ic.is-next { background: #ff7eb6; color: #fff; font-size: 22px; }
.mg-ic:first-child { font-size: 22px; }
.mg-pos { flex: 1; min-width: 46px; display: flex; flex-direction: column; align-items: center; gap: 3px; font-family: 'Mochiy Pop One', sans-serif; font-size: 13px; color: #4a2f6b; }
.mg-dots { display: flex; gap: 3px; }
.mg-dots i { width: 6px; height: 6px; border-radius: 50%; background: #e4d6fb; transition: all 0.25s; }
.mg-dots i.seen { background: #c9a6ff; }
.mg-dots i.on { background: #ff7eb6; width: 14px; border-radius: 4px; }

/* ---------- gallery (teleported to body: no inherited vars) ---------- */
.mg-gal {
  position: fixed; inset: 0; z-index: 80; background: rgba(43, 29, 58, 0.6); display: flex; align-items: center; justify-content: center;
  padding: max(16px, env(safe-area-inset-top)) 12px max(16px, env(safe-area-inset-bottom));
}
.mg-gal-box {
  width: min(100%, 520px); max-height: 100%; overflow-y: auto; overscroll-behavior: contain; background: #fff8fc;
  border: 3px solid #4a2f6b; border-radius: 20px; box-shadow: 6px 6px 0 #4a2f6b; padding: 12px;
}
.mg-gal-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; font-family: 'Mitr', sans-serif; color: #4a2f6b; }
.mg-gal-head b { font-weight: 400; font-size: 1.05rem; }
.mg-gal-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.mg-gal-item {
  aspect-ratio: 3 / 4; padding: 4px 4px 12px; background: #fff; border: 2px solid #4a2f6b; border-radius: 4px; cursor: pointer;
  box-shadow: 2px 3px 0 rgba(74, 47, 107, 0.35); transform: rotate(var(--r)); transition: transform 0.2s;
}
.mg-gal-item:active { transform: rotate(0) scale(1.06); }
.mg-gal-item img { width: 100%; height: 100%; object-fit: cover; display: block; }
.mg-lb {
  position: fixed; inset: 0; z-index: 81; background: rgba(20, 12, 30, 0.88); display: flex; flex-direction: column; align-items: center;
  justify-content: center; gap: 14px; padding: 16px; touch-action: pan-y;
}
.mg-lb-fig { margin: 0; display: flex; flex-direction: column; align-items: center; gap: 10px; animation: mg-lb-in 0.35s cubic-bezier(.2, 1.4, .4, 1); }
@keyframes mg-lb-in { from { opacity: 0; transform: scale(0.85) rotate(-3deg); } }
.mg-lb-fig img { width: min(86vw, 480px); height: auto; max-height: 66dvh; object-fit: contain; background: #fff; padding: 8px; border-radius: 6px; }
.mg-lb-fig figcaption { color: #fff; font-family: 'Mitr', sans-serif; font-size: 1rem; text-align: center; }
.mg-lb-row { display: flex; align-items: center; gap: 10px; color: #fff; font-family: 'Mochiy Pop One', sans-serif; font-size: 13px; }

.mg-fade-enter-active, .mg-fade-leave-active { transition: opacity 0.25s; }
.mg-fade-enter-from, .mg-fade-leave-to { opacity: 0; }
.mg-zoom-enter-active, .mg-zoom-leave-active { transition: opacity 0.25s; }
.mg-zoom-enter-from, .mg-zoom-leave-to { opacity: 0; }

@media (max-height: 640px) {
  .mg { --w: min(84vw, 360px, calc((100dvh - 230px) * 0.709)); gap: 8px; margin-top: 0.5rem; }
  .mg-ic { width: 34px; height: 34px; font-size: 15px; }
}
@media (prefers-reduced-motion: reduce) {
  .mg-cover-img, .mg-cover-shine, .mg-cover-tap, .mg-end-burst, .mg-q, .mg-lines, .mg-twinkle i, .mg-hearts i { animation: none; }
  .mg-cam { transition-duration: 0.3s; }
  .mg-flip { animation: none !important; }
}
</style>
