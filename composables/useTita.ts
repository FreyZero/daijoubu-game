/* =========================================================
 *  /tita shared game state — quests, stickers, gacha tickets,
 *  synthesized SFX + music-box BGM (Web Audio, no files), haptics,
 *  device motion (shake / tilt), toasts and the mascot narrator.
 *  Module-level singleton: every component calling useTita() shares it.
 *  Nothing touches window/localStorage until the page calls load().
 * ========================================================= */
import { reactive, computed, ref, watch, inject, onMounted, onBeforeUnmount, getCurrentInstance, type Ref, type InjectionKey } from 'vue'
import { TITA, type BirthdayContent } from '~/utils/titaContent'

/* The page shell provides its content (TITA, TONNAM, ...); sections inject it. */
export const TITA_CONTENT_KEY: InjectionKey<BirthdayContent> = Symbol('tita-content')
export function useTitaContent(): BirthdayContent {
  return inject(TITA_CONTENT_KEY, TITA)
}

export const TITA_QUESTS = [
  { id: 'gate', label: 'แกะกล่องของขวัญ', icon: '🎁', tickets: 1 },
  { id: 'balloons', label: 'ทำลูกโป่งแตก 10 ลูก', icon: '🎈', tickets: 1 },
  { id: 'levelup', label: 'เลเวลอัปจนถึงอายุจริง', icon: '⬆️', tickets: 1 },
  { id: 'candles', label: 'เป่าเทียนดับหมด', icon: '🕯️', tickets: 2 },
  { id: 'wish', label: 'ส่งคำอธิษฐานขึ้นฟ้า', icon: '🌠', tickets: 1 },
  { id: 'cut', label: 'ตัดเค้ก', icon: '🔪', tickets: 1 },
  { id: 'cards', label: 'พลิกการ์ดอวยพรครบทุกใบ', icon: '💌', tickets: 2 },
  { id: 'letter', label: 'เปิดจดหมาย', icon: '✉️', tickets: 1 },
  { id: 'ink', label: 'เผยหมึกล่องหนทั้งหมด', icon: '🔍', tickets: 1 },
  { id: 'quiz', label: 'ตอบควิซจนจบ', icon: '❓', tickets: 2 },
  { id: 'timeline', label: 'ดูความทรงจำครบทุกปี', icon: '🕰️', tickets: 1 },
  { id: 'omikuji', label: 'เสี่ยงเซียมซี', icon: '🎋', tickets: 1 },
  { id: 'catch', label: 'เกมรับเค้กได้ 20 แต้ม', icon: '🧺', tickets: 2 },
  { id: 'gacha', label: 'สะสมการ์ดกาชาครบ', icon: '🎰', tickets: 0 },
  { id: 'booth', label: 'ถ่ายรูปที่ตู้สติกเกอร์', icon: '📸', tickets: 1 },
  { id: 'ema', label: 'แขวนป้ายคำอธิษฐาน', icon: '🪵', tickets: 1 },
  { id: 'coupon', label: 'ใช้คูปองใบแรก', icon: '🎟️', tickets: 0 },
  { id: 'credits', label: 'ดูเครดิตจนจบ', icon: '🎬', tickets: 0 },
] as const
export type TitaQuestId = typeof TITA_QUESTS[number]['id']

export const TITA_STICKERS = [
  { id: 'neko', emoji: '🐱', label: 'เนโกะขี้อาย', hint: 'แตะมาสคอตรัว ๆ' },
  { id: 'gold', emoji: '🎈', label: 'ลูกโป่งทองคำ', hint: 'มีลูกโป่งสีทองแอบลอยอยู่' },
  { id: 'cherry', emoji: '🍒', label: 'เชอร์รีบนยอดเค้ก', hint: 'ของที่อยู่สูงสุดบนเค้ก' },
  { id: 'stamp', emoji: '📮', label: 'แสตมป์หายาก', hint: 'มุมซองจดหมาย' },
  { id: 'fox', emoji: '🦊', label: 'จิ้งจอกนำโชค', hint: 'เสี่ยงเซียมซีให้ได้ 大吉' },
  { id: 'star', emoji: '🌟', label: 'ดาวนักล่าเค้ก', hint: 'เกมรับเค้กได้ 30 แต้ม' },
  { id: 'petal', emoji: '🌸', label: 'กลีบซากุระทองคำ', hint: 'กลีบดอกไม้สีทองที่ร่วงลงมา' },
  { id: 'moon', emoji: '🌙', label: 'ฉากลับหลังเครดิต', hint: 'ดูเครดิตให้จบ' },
] as const
export type TitaStickerId = typeof TITA_STICKERS[number]['id']

export type TitaSfx =
  | 'tap' | 'pop' | 'blip' | 'ding' | 'coin' | 'whoosh' | 'fanfare' | 'stamp'
  | 'shake' | 'wrong' | 'levelup' | 'sparkle' | 'boing' | 'flip' | 'unlock' | 'shutter'

/** localStorage namespace; each birthday page calls setNamespace() so progress is separate */
let NS = 'tita'
let KEY = 'tita-v1'
const START_TICKETS = 3

interface Toast { id: number; icon: string; text: string; sub?: string }

const state = reactive({
  ready: false,
  quests: [] as TitaQuestId[],
  stickers: [] as TitaStickerId[],
  tickets: START_TICKETS,
  /** BGM playing */
  music: false,
  /** sound effects enabled */
  sfx: true,
  /** mascot narrator enabled */
  narrator: true,
  motion: 'off' as 'off' | 'on' | 'denied' | 'unsupported',
  /** device tilt, roughly -1..1 (x = left/right, y = forward/back); 0,0 without a gyro */
  tilt: { x: 0, y: 0 },
  toasts: [] as Toast[],
  dialog: null as null | { lines: string[]; i: number },
})

const progress = computed(() =>
  Math.round(((state.quests.length + state.stickers.length) / (TITA_QUESTS.length + TITA_STICKERS.length)) * 100))

/* ---------- persistence ---------- */
function save() {
  if (!import.meta.client) return
  try {
    localStorage.setItem(KEY, JSON.stringify({
      quests: state.quests, stickers: state.stickers, tickets: state.tickets, sfx: state.sfx, narrator: state.narrator,
    }))
  } catch { /* storage unavailable */ }
}
function load() {
  if (!import.meta.client || state.ready) return
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (raw) {
      const qIds = TITA_QUESTS.map(q => q.id) as string[]
      const sIds = TITA_STICKERS.map(s => s.id) as string[]
      if (Array.isArray(raw.quests)) state.quests = raw.quests.filter((q: string) => qIds.includes(q))
      if (Array.isArray(raw.stickers)) state.stickers = raw.stickers.filter((s: string) => sIds.includes(s))
      if (typeof raw.tickets === 'number') state.tickets = Math.max(0, raw.tickets)
      if (typeof raw.sfx === 'boolean') state.sfx = raw.sfx
      if (typeof raw.narrator === 'boolean') state.narrator = raw.narrator
    }
  } catch { /* ignore */ }
  state.ready = true
}
/** Wipe this page's progress (every key starting with the namespace) and reload. */
function reset() {
  if (!import.meta.client) return
  try {
    Object.keys(localStorage).filter(k => k.startsWith(NS)).forEach(k => localStorage.removeItem(k))
  } catch { /* ignore */ }
  location.reload()
}
/** Switch storage namespace (call in the page shell's setup, before sections mount). */
function setNamespace(ns: string) {
  if (ns === NS) return
  NS = ns
  KEY = `${ns}-v1`
  state.ready = false
  state.quests = []
  state.stickers = []
  state.tickets = START_TICKETS
  state.dialog = null
  state.toasts = []
}

/**
 * A ref persisted in localStorage under `tita-v1:<key>`.
 * Loaded on mount (SSR renders the default), saved on every change.
 */
function persist<T>(key: string, def: T): Ref<T> {
  const r = ref(def) as Ref<T>
  if (!import.meta.client) return r
  const k = `${KEY}:${key}`
  const doLoad = () => {
    try {
      const v = localStorage.getItem(k)
      if (v !== null) r.value = JSON.parse(v)
    } catch { /* ignore */ }
  }
  if (getCurrentInstance()) onMounted(doLoad)
  else doLoad()
  watch(r, (v) => {
    try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* ignore */ }
  }, { deep: true })
  return r
}

/* ---------- toasts / narrator ---------- */
let toastId = 0
function toast(text: string, icon = '✨', sub?: string) {
  const id = ++toastId
  state.toasts.push({ id, icon, text, sub })
  if (state.toasts.length > 3) state.toasts.shift()
  setTimeout(() => {
    const i = state.toasts.findIndex(t => t.id === id)
    if (i >= 0) state.toasts.splice(i, 1)
  }, 2800)
}
function say(lines: string[]) {
  if (!state.narrator || !lines.length) return
  state.dialog = { lines, i: 0 }
}
function advance() {
  const d = state.dialog
  if (!d) return
  if (d.i < d.lines.length - 1) d.i++
  else state.dialog = null
}

/* ---------- haptics ---------- */
function buzz(p: number | number[] = 15) {
  try { navigator.vibrate?.(p) } catch { /* unsupported (iOS) */ }
}

/* ---------- visual fx (bound by the page's confetti canvas) ---------- */
type BurstFn = (x: number, y: number, n: number) => void
const fxImpl: { burst: BurstFn | null; fireworks: (() => void) | null; sparkle: ((x: number, y: number) => void) | null } = {
  burst: null, fireworks: null, sparkle: null,
}
function bindFx(impl: Partial<typeof fxImpl>) { Object.assign(fxImpl, impl) }
function burst(x = innerWidth / 2, y = innerHeight / 2, n = 80) { fxImpl.burst?.(x, y, n) }
function burstAt(el: Element | null | undefined, n = 60) {
  if (!el) return
  const r = el.getBoundingClientRect()
  burst(r.left + r.width / 2, r.top + r.height / 2, n)
}
function fireworks() { fxImpl.fireworks?.() }
function sparkle(x: number, y: number) { fxImpl.sparkle?.(x, y) }

/* ---------- audio: synthesized sfx + music box ---------- */
let ac: AudioContext | null = null
let master: GainNode | null = null
function audio(): AudioContext | null {
  if (!import.meta.client) return null
  if (!ac) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    ac = new AC()
    master = ac.createGain()
    master.gain.value = 0.55
    master.connect(ac.destination)
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {})
  return ac
}
/** Call from any user gesture so iOS lets audio play later. */
function unlockAudio() { audio() }

const midi = (m: number) => 440 * 2 ** ((m - 69) / 12)

interface ToneOpt { type?: OscillatorType; gain?: number; attack?: number; slide?: number; dest?: AudioNode }
function tone(f: number, at: number, dur: number, o: ToneOpt = {}) {
  const c = ac!
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = o.type ?? 'sine'
  osc.frequency.setValueAtTime(f, at)
  if (o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, at + dur)
  const peak = o.gain ?? 0.25
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(peak, at + (o.attack ?? 0.005))
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  osc.connect(g).connect(o.dest ?? master!)
  osc.start(at)
  osc.stop(at + dur + 0.05)
}
let noiseBuf: AudioBuffer | null = null
function noise(at: number, dur: number, gain = 0.2, freq = 1200, type: BiquadFilterType = 'bandpass') {
  const c = ac!
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate)
    const d = noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const src = c.createBufferSource()
  src.buffer = noiseBuf
  const f = c.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  const g = c.createGain()
  g.gain.setValueAtTime(gain, at)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  src.connect(f).connect(g).connect(master!)
  src.start(at)
  src.stop(at + dur + 0.05)
}

function sfx(name: TitaSfx) {
  if (!state.sfx) return
  const c = audio()
  if (!c) return
  const t = c.currentTime + 0.01
  switch (name) {
    case 'tap': tone(880, t, 0.06, { gain: 0.12 }); break
    case 'blip': tone(1400 + Math.random() * 300, t, 0.035, { type: 'square', gain: 0.03 }); break
    case 'pop': noise(t, 0.08, 0.35, 1800); tone(620, t, 0.12, { slide: 140, gain: 0.25 }); break
    case 'boing': tone(220, t, 0.35, { type: 'triangle', slide: 520, gain: 0.2 }); break
    case 'ding': tone(1319, t, 0.7, { gain: 0.18 }); tone(1760, t + 0.08, 0.8, { gain: 0.14 }); break
    case 'coin': tone(988, t, 0.08, { type: 'square', gain: 0.08 }); tone(1319, t + 0.08, 0.35, { type: 'square', gain: 0.08 }); break
    case 'sparkle': [0, 0.05, 0.1, 0.15].forEach((d, i) => tone(1800 + i * 350, t + d, 0.25, { type: 'triangle', gain: 0.07 })); break
    case 'whoosh': noise(t, 0.45, 0.25, 600, 'lowpass'); tone(300, t, 0.4, { slide: 1200, gain: 0.04 }); break
    case 'flip': noise(t, 0.12, 0.18, 2500); break
    case 'shutter': noise(t, 0.05, 0.4, 3000); noise(t + 0.09, 0.07, 0.35, 2200); break
    case 'stamp': tone(110, t, 0.25, { slide: 60, gain: 0.5 }); noise(t, 0.12, 0.4, 400, 'lowpass'); break
    case 'shake': [0, 0.06, 0.12].forEach(d => noise(t + d, 0.05, 0.25, 3200)); break
    case 'wrong': tone(220, t, 0.18, { type: 'sawtooth', gain: 0.08 }); tone(165, t + 0.18, 0.3, { type: 'sawtooth', gain: 0.08 }); break
    case 'unlock': tone(784, t, 0.1, { type: 'triangle', gain: 0.15 }); tone(1175, t + 0.1, 0.3, { type: 'triangle', gain: 0.15 }); break
    case 'levelup': [72, 76, 79, 84, 88].forEach((m, i) => tone(midi(m), t + i * 0.07, 0.3, { type: 'square', gain: 0.06 })); break
    case 'fanfare':
      [[72, 0], [76, 0.12], [79, 0.24], [84, 0.36]].forEach(([m, d]) => tone(midi(m!), t + d!, 0.5, { type: 'triangle', gain: 0.16 }))
      tone(midi(84), t + 0.5, 1.1, { type: 'triangle', gain: 0.16 }); tone(midi(88), t + 0.5, 1.1, { type: 'sine', gain: 0.1 })
      break
  }
}

/* "Happy Birthday to You" (public domain) as a music box loop */
const MELODY: [number, number][] = [
  [67, 0.75], [67, 0.25], [69, 1], [67, 1], [72, 1], [71, 2],
  [67, 0.75], [67, 0.25], [69, 1], [67, 1], [74, 1], [72, 2],
  [67, 0.75], [67, 0.25], [79, 1], [76, 1], [72, 1], [71, 1], [69, 1],
  [77, 0.75], [77, 0.25], [76, 1], [72, 1], [74, 1], [72, 3],
]
const BASS = [48, 43, 43, 48, 48, 41, 43, 48] // one per bar, bars start at beat 1
const BEAT = 0.46
let bgm: GainNode | null = null
let loopTimer: ReturnType<typeof setTimeout> | null = null

function scheduleLoop() {
  const c = ac
  if (!c || !bgm || !state.music) return
  const start = c.currentTime + 0.12
  let beat = 0
  for (const [m, len] of MELODY) {
    const at = start + beat * BEAT
    tone(midi(m), at, 1.6, { gain: 0.22, attack: 0.004, dest: bgm })
    tone(midi(m) * 2, at, 0.7, { gain: 0.05, attack: 0.004, dest: bgm })
    beat += len
  }
  BASS.forEach((m, i) => tone(midi(m), start + (1 + i * 3) * BEAT, BEAT * 2.6, { type: 'triangle', gain: 0.07, attack: 0.02, dest: bgm! }))
  loopTimer = setTimeout(scheduleLoop, (beat * BEAT + 2.2) * 1000)
}
function startMusic() {
  const c = audio()
  if (!c || state.music) return
  bgm = c.createGain()
  bgm.gain.value = 0.5
  bgm.connect(master!)
  state.music = true
  scheduleLoop()
}
function stopMusic() {
  state.music = false
  if (loopTimer) clearTimeout(loopTimer)
  loopTimer = null
  if (bgm && ac) {
    const g = bgm
    g.gain.setTargetAtTime(0, ac.currentTime, 0.08)
    setTimeout(() => g.disconnect(), 600)
  }
  bgm = null
}
function toggleMusic() { if (state.music) stopMusic(); else startMusic() }
function toggleSfx() { state.sfx = !state.sfx; save(); if (state.sfx) sfx('tap') }

/* ---------- device motion: shake + tilt ---------- */
const shakeCbs = new Set<() => void>()
let lastMag = 0
let lastShake = 0
let tiltRaf = 0
let pendingTilt: { x: number; y: number } | null = null
const clamp = (v: number) => Math.max(-1, Math.min(1, v))

function onMotion(e: DeviceMotionEvent) {
  const a = e.accelerationIncludingGravity
  if (!a || a.x == null || a.y == null || a.z == null) return
  const mag = Math.abs(a.x) + Math.abs(a.y) + Math.abs(a.z)
  const delta = Math.abs(mag - lastMag)
  lastMag = mag
  const now = performance.now()
  if (delta > 20 && now - lastShake > 650) {
    lastShake = now
    shakeCbs.forEach(cb => cb())
  }
}
function onOrient(e: DeviceOrientationEvent) {
  if (e.gamma == null || e.beta == null) return
  pendingTilt = { x: clamp(e.gamma / 30), y: clamp((e.beta - 40) / 30) }
  if (!tiltRaf) {
    tiltRaf = requestAnimationFrame(() => {
      tiltRaf = 0
      if (pendingTilt) { state.tilt.x = pendingTilt.x; state.tilt.y = pendingTilt.y }
    })
  }
}
type PermFn = { requestPermission?: () => Promise<'granted' | 'denied'> }
/** Must be called from a tap (iOS asks for permission). Resolves true when listening. */
async function enableMotion(): Promise<boolean> {
  if (!import.meta.client) return false
  if (state.motion === 'on') return true
  const DM = (window as unknown as { DeviceMotionEvent?: PermFn }).DeviceMotionEvent
  if (!DM) { state.motion = 'unsupported'; return false }
  try {
    if (typeof DM.requestPermission === 'function') {
      if (await DM.requestPermission() !== 'granted') { state.motion = 'denied'; return false }
      const DO = (window as unknown as { DeviceOrientationEvent?: PermFn }).DeviceOrientationEvent
      if (DO && typeof DO.requestPermission === 'function') await DO.requestPermission().catch(() => 'denied')
    }
  } catch {
    state.motion = 'denied'
    return false
  }
  window.addEventListener('devicemotion', onMotion)
  window.addEventListener('deviceorientation', onOrient)
  state.motion = 'on'
  return true
}
/** Register a shake callback; auto-removed on unmount when called during setup. Returns an unsubscribe fn. */
function onShake(cb: () => void) {
  shakeCbs.add(cb)
  const off = () => { shakeCbs.delete(cb) }
  if (getCurrentInstance()) onBeforeUnmount(off)
  return off
}

/* ---------- quests / stickers / tickets ---------- */
const QUEST_MAP = Object.fromEntries(TITA_QUESTS.map(q => [q.id, q])) as Record<TitaQuestId, typeof TITA_QUESTS[number]>
const STICKER_MAP = Object.fromEntries(TITA_STICKERS.map(s => [s.id, s])) as Record<TitaStickerId, typeof TITA_STICKERS[number]>

function isDone(id: TitaQuestId) { return state.quests.includes(id) }
/** Mark a quest done (idempotent). Awards tickets, plays a chime, shows a toast. Returns true the first time. */
function complete(id: TitaQuestId) {
  if (state.quests.includes(id)) return false
  const q = QUEST_MAP[id]
  state.quests.push(id)
  state.tickets += q.tickets
  save()
  sfx('ding')
  buzz([20, 40, 20])
  toast(`ภารกิจสำเร็จ: ${q.label}`, q.icon, q.tickets ? `+${q.tickets} 🎟️ ตั๋วกาชา` : undefined)
  return true
}
function hasSticker(id: TitaStickerId) { return state.stickers.includes(id) }
/** Collect a hidden sticker (idempotent). Optional element/point for a confetti pop. */
function findSticker(id: TitaStickerId, at?: Element | { x: number; y: number }) {
  if (state.stickers.includes(id)) return false
  const s = STICKER_MAP[id]
  state.stickers.push(id)
  save()
  sfx('sparkle')
  buzz([30, 30, 60])
  toast(`เจอสติกเกอร์ลับ! ${s.label}`, s.emoji, `สะสมแล้ว ${state.stickers.length}/${TITA_STICKERS.length}`)
  if (at instanceof Element) burstAt(at, 70)
  else if (at) burst(at.x, at.y, 70)
  return true
}
function spendTicket() {
  if (state.tickets <= 0) return false
  state.tickets--
  save()
  return true
}

export function useTita() {
  return {
    state, progress,
    load, save, reset, persist, setNamespace,
    toast, say, advance, buzz,
    bindFx, burst, burstAt, fireworks, sparkle,
    sfx, unlockAudio, startMusic, stopMusic, toggleMusic, toggleSfx,
    enableMotion, onShake,
    complete, isDone, findSticker, hasSticker, spendTicket,
    QUESTS: TITA_QUESTS, STICKERS: TITA_STICKERS,
  }
}
