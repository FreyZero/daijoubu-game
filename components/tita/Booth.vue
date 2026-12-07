<script setup lang="ts">
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue'

const props = defineProps<{ active?: boolean }>()
const t = useTita()
const TITA = useTitaContent()

type FrameId = 'sakura' | 'starry' | 'idol'
const FRAMES: { id: FrameId; label: string }[] = [
  { id: 'sakura', label: '🌸 Sakura' },
  { id: 'starry', label: '⭐ Starry' },
  { id: 'idol', label: '💖 Idol' },
]
const STICKERS = ['🐱', '✨', '💖', '🎂', '🌸', '👑', '🎀', '⭐', '🍰', '😺']
const MAX_STK = 12
const STK_SIZE = 0.18 // relative to viewfinder width
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'

/* ---------- SVG art (frames + mock subject), shared by DOM and canvas ---------- */
const FW = 300
const FH = 400
function onPerimeter(p: number, inset: number): { x: number; y: number; r: number } {
  const w = FW - inset * 2
  const h = FH - inset * 2
  let d = (p % 1) * (2 * (w + h))
  if (d < w) return { x: inset + d, y: inset, r: 0 }
  d -= w
  if (d < h) return { x: FW - inset, y: inset + d, r: 90 }
  d -= h
  if (d < w) return { x: FW - inset - d, y: FH - inset, r: 180 }
  d -= w
  return { x: inset, y: FH - inset - d, r: 270 }
}
const star = (r: number) => {
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? r * 0.45 : r
    pts.push(`${(Math.cos(a) * rr).toFixed(1)} ${(Math.sin(a) * rr).toFixed(1)}`)
  }
  return `M${pts.join('L')}Z`
}
const HEART = 'M0 5C-9 -2 -7 -9 -3 -9C-1 -9 0 -7 0 -6C0 -7 1 -9 3 -9C7 -9 9 -2 0 5Z'
const PETAL = 'M0 -9C7 -6 7 4 0 9C-7 4 -7 -6 0 -9Z'

function frameSvg(id: FrameId): string {
  const head = `<svg xmlns="http://www.w3.org/2000/svg" width="${FW}" height="${FH}" viewBox="0 0 ${FW} ${FH}">`
  const ring = (t: number, fill: string, line: string) =>
    `<rect x="${t / 2}" y="${t / 2}" width="${FW - t}" height="${FH - t}" rx="14" fill="none" stroke="${fill}" stroke-width="${t}"/>`
    + `<rect x="${t}" y="${t}" width="${FW - t * 2}" height="${FH - t * 2}" rx="8" fill="none" stroke="${line}" stroke-width="3"/>`
  let body = ''
  if (id === 'sakura') {
    body = ring(26, '#ffc9e0', '#ec4899')
    for (let i = 0; i < 26; i++) {
      const o = onPerimeter(i / 26, 13)
      const rot = o.r + Math.sin(i * 12.9) * 40
      const sc = 0.8 + 0.5 * Math.abs(Math.sin(i * 7.3))
      body += `<g transform="translate(${o.x.toFixed(1)} ${o.y.toFixed(1)}) rotate(${rot.toFixed(0)}) scale(${sc.toFixed(2)})"><path d="${PETAL}" fill="#fff" stroke="#ec4899" stroke-width="1.6"/></g>`
    }
    body += `<g transform="translate(34 40)"><path d="${PETAL}" fill="#ff9ec9" stroke="#ec4899" stroke-width="1.6" transform="scale(1.8)"/></g>`
  } else if (id === 'starry') {
    body = ring(26, '#2b1b5e', '#ffd166')
    for (let i = 0; i < 28; i++) {
      const o = onPerimeter(i / 28 + 0.01, 13)
      const big = i % 3 === 0
      body += `<g transform="translate(${o.x.toFixed(1)} ${o.y.toFixed(1)}) rotate(${(i * 17) % 72})"><path d="${star(big ? 9 : 5)}" fill="${big ? '#ffd166' : '#fff8d6'}"/></g>`
    }
    body += `<circle cx="262" cy="52" r="14" fill="#ffd166" stroke="#2b1b5e" stroke-width="3"/><circle cx="268" cy="47" r="12" fill="#2b1b5e"/>`
  } else {
    body = ring(26, '#ff5fa8', '#ffffff')
    for (let i = 0; i < 22; i++) {
      const o = onPerimeter(i / 22 + 0.01, 13)
      const sc = 0.9 + 0.4 * Math.abs(Math.sin(i * 5.1))
      body += `<g transform="translate(${o.x.toFixed(1)} ${o.y.toFixed(1)}) scale(${sc.toFixed(2)})"><path d="${HEART}" fill="${i % 2 ? '#fff' : '#ffe27a'}" stroke="#c2185b" stroke-width="1.4"/></g>`
    }
    body += `<text x="150" y="372" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="30" letter-spacing="3" fill="#fff" stroke="#ec4899" stroke-width="6" paint-order="stroke">KAWAII</text>`
    body += `<g fill="#fff" opacity=".9"><path d="${star(8)}" transform="translate(58 90)"/><path d="${star(6)}" transform="translate(245 120)"/><path d="${star(7)}" transform="translate(240 300)"/></g>`
  }
  return `${head}${body}</svg>`
}
const toUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

const MOCK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="${FW}" height="${FH}" viewBox="0 0 ${FW} ${FH}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd6ec"/><stop offset="1" stop-color="#c8b6ff"/></linearGradient></defs>
<rect width="300" height="400" fill="url(#g)"/>
<g fill="#fff" opacity=".6"><circle cx="50" cy="70" r="26"/><circle cx="80" cy="82" r="20"/><circle cx="240" cy="110" r="22"/><circle cx="262" cy="120" r="16"/></g>
<g stroke="#4a2f6b" stroke-width="4" stroke-linejoin="round">
<ellipse cx="150" cy="420" rx="110" ry="100" fill="#ff7eb6"/>
<path d="M62 150 L74 92 L112 128 Z M238 150 L226 92 L188 128 Z" fill="#6b4a3a"/>
<circle cx="150" cy="190" r="86" fill="#ffe3cf"/>
<path d="M64 186 C64 100 236 100 236 186 C210 150 170 140 150 132 C130 148 92 158 64 186Z" fill="#6b4a3a"/>
</g>
<g fill="#4a2f6b"><ellipse cx="118" cy="198" rx="9" ry="12"/><ellipse cx="182" cy="198" rx="9" ry="12"/></g>
<g fill="#fff"><circle cx="121" cy="193" r="3.5"/><circle cx="185" cy="193" r="3.5"/></g>
<g fill="#ff9ec9" opacity=".7"><ellipse cx="98" cy="226" rx="14" ry="8"/><ellipse cx="202" cy="226" rx="14" ry="8"/></g>
<path d="M136 232 Q150 246 164 232" fill="none" stroke="#4a2f6b" stroke-width="4" stroke-linecap="round"/>
<text x="150" y="318" text-anchor="middle" font-size="26" font-family="Arial,sans-serif" font-weight="700" fill="#fff" stroke="#4a2f6b" stroke-width="5" paint-order="stroke">(mock)</text>
</svg>`
const MOCK_URL = toUrl(MOCK_SVG)

/* ---------- state ---------- */
const mode = ref<'off' | 'cam' | 'mock'>('off')
const frame = ref<FrameId>('sakura')
const frameUrl = computed(() => toUrl(frameSvg(frame.value)))
interface Stk { id: number; e: string; x: number; y: number }
const stickers = ref<Stk[]>([])
const sel = ref<number | null>(null)
const count = ref(0)
const flash = ref(false)
const busy = ref(false)
const result = ref('')
const vf = ref<HTMLElement | null>(null)
const video = ref<HTMLVideoElement | null>(null)
let stream: MediaStream | null = null
let nextId = 1
let blob: Blob | null = null
const timers = new Set<ReturnType<typeof setTimeout>>()

function sleep(ms: number) {
  return new Promise<void>((res) => {
    const id = setTimeout(() => { timers.delete(id); res() }, ms)
    timers.add(id)
  })
}

/* ---------- camera ---------- */
function stopCam() {
  stream?.getTracks().forEach(tr => tr.stop())
  stream = null
  if (video.value) video.value.srcObject = null
}
function reset() {
  stopCam()
  timers.forEach(clearTimeout)
  timers.clear()
  busy.value = false
  count.value = 0
  flash.value = false
  mode.value = 'off'
}
function useMock(why: string) {
  mode.value = 'mock'
  t.toast(why, '🎭', 'ใช้ตัวแสดงแทนไปก่อนนะ')
}
async function startCam() {
  t.sfx('pop')
  t.buzz(15)
  if (!navigator.mediaDevices?.getUserMedia) { useMock('อุปกรณ์นี้ไม่รองรับกล้อง'); return }
  try {
    const s = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 960 } }, audio: false,
    })
    if (!props.active) { s.getTracks().forEach(tr => tr.stop()); return }
    stream = s
    mode.value = 'cam'
    await nextTick()
    if (video.value) {
      video.value.srcObject = s
      video.value.play().catch(() => {})
    }
  } catch {
    useMock('เปิดกล้องไม่ได้')
  }
}
watch(() => props.active, (a) => { if (!a) reset() })
onBeforeUnmount(reset)

/* ---------- stickers ---------- */
function addSticker(e: string) {
  if (stickers.value.length >= MAX_STK) { t.toast('ติดได้สูงสุด 12 ชิ้น', '🚫'); t.sfx('wrong'); return }
  const id = nextId++
  const j = ((id * 37) % 9) / 100
  stickers.value.push({ id, e, x: 0.5 + j - 0.04, y: 0.5 + ((id * 53) % 9) / 100 - 0.04 })
  sel.value = id
  t.sfx('pop')
  t.buzz(10)
}
function delSticker(id: number) {
  stickers.value = stickers.value.filter(s => s.id !== id)
  sel.value = null
  t.sfx('tap')
}
let drag: { id: number; sx: number; sy: number; moved: boolean } | null = null
function onDown(ev: PointerEvent, s: Stk) {
  ;(ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId)
  drag = { id: s.id, sx: ev.clientX, sy: ev.clientY, moved: false }
  sel.value = s.id
}
function onMove(ev: PointerEvent, s: Stk) {
  if (!drag || drag.id !== s.id || !vf.value) return
  if (Math.abs(ev.clientX - drag.sx) + Math.abs(ev.clientY - drag.sy) > 4) drag.moved = true
  if (!drag.moved) return
  const r = vf.value.getBoundingClientRect()
  s.x = Math.min(0.96, Math.max(0.04, (ev.clientX - r.left) / r.width))
  s.y = Math.min(0.96, Math.max(0.04, (ev.clientY - r.top) / r.height))
}
function onUp() { drag = null }

/* ---------- capture ---------- */
function loadImg(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image()
    im.onload = () => res(im)
    im.onerror = () => rej(new Error('img'))
    im.src = src
  })
}
const pad = (n: number) => String(n).padStart(2, '0')

async function compose(): Promise<{ url: string; blob: Blob | null }> {
  const CW = 900
  const PH = 1200
  const c = document.createElement('canvas')
  c.width = CW
  c.height = PH + 120
  const ctx = c.getContext('2d')!
  try { await document.fonts.ready } catch { /* ignore */ }
  ctx.fillStyle = '#fff8fc'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, CW, PH)
  ctx.clip()
  const v = video.value
  if (mode.value === 'cam' && v && v.videoWidth) {
    const vw = v.videoWidth
    const vh = v.videoHeight
    let sw = vw
    let sh = (vw * 4) / 3
    if (sh > vh) { sh = vh; sw = (vh * 3) / 4 }
    ctx.translate(CW, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, CW, PH)
  } else {
    ctx.drawImage(await loadImg(MOCK_URL), 0, 0, CW, PH)
  }
  ctx.restore()
  ctx.drawImage(await loadImg(frameUrl.value), 0, 0, CW, PH)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `${STK_SIZE * CW}px ${EMOJI_FONT}`
  for (const s of stickers.value) ctx.fillText(s.e, s.x * CW, s.y * PH)
  ctx.fillStyle = '#4a2f6b'
  ctx.fillRect(0, PH, CW, 6)
  const d = new Date()
  const text = `Happy Birthday ${TITA.name} ♡ ${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`
  let fs = 40
  ctx.font = `${fs}px 'Mochiy Pop One','Mitr',sans-serif`
  while (ctx.measureText(text).width > CW - 60 && fs > 20) { fs -= 2; ctx.font = `${fs}px 'Mochiy Pop One','Mitr',sans-serif` }
  ctx.fillStyle = '#ec4899'
  ctx.fillText(text, CW / 2, PH + 63)
  const url = c.toDataURL('image/png')
  const b = await new Promise<Blob | null>(res => c.toBlob(res, 'image/png'))
  return { url, blob: b }
}

async function snap() {
  if (busy.value || mode.value === 'off') return
  busy.value = true
  sel.value = null
  for (const n of [3, 2, 1]) {
    count.value = n
    t.sfx('tap')
    t.buzz(10)
    await sleep(900)
  }
  count.value = 0
  flash.value = true
  t.sfx('shutter')
  t.buzz(30)
  try {
    const out = await compose()
    blob = out.blob
    result.value = out.url
    t.complete('booth')
  } catch {
    t.toast('ถ่ายไม่สำเร็จ ลองใหม่อีกที', '😿')
  }
  await sleep(450)
  flash.value = false
  busy.value = false
}

async function save() {
  t.sfx('tap')
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent)
  if (isIOS && blob && navigator.canShare) {
    const file = new File([blob], `${TITA.name.toLowerCase()}-purikura.png`, { type: 'image/png' })
    if (navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return } catch { /* cancelled → fall through */ }
    }
  }
  const a = document.createElement('a')
  a.href = result.value
  a.download = `${TITA.name.toLowerCase()}-purikura.png`
  document.body.appendChild(a)
  a.click()
  a.remove()
  t.toast('บันทึกรูปแล้ว', '💾')
}
function retake() {
  t.sfx('whoosh')
  result.value = ''
  blob = null
}
</script>

<template>
  <div class="ti-booth">
    <header class="ti-head">
      <span class="ti-ep">EP.9</span>
      <h2 class="ti-title">
        ตู้ถ่ายรูปสติกเกอร์ <span class="ti-jp">プリクラ</span>
      </h2>
      <p class="ti-sub">
        เลือกกรอบ แปะสติกเกอร์ แล้วถ่ายเลย!
      </p>
    </header>

    <div
      ref="vf"
      class="ti-booth-vf"
      @pointerdown.self="sel = null"
    >
      <video
        v-show="mode === 'cam'"
        ref="video"
        class="ti-booth-fill ti-booth-video"
        playsinline
        muted
        autoplay
      />
      <img
        v-if="mode === 'mock'"
        :src="MOCK_URL"
        class="ti-booth-fill"
        alt=""
        draggable="false"
      >
      <div
        v-if="mode === 'off'"
        class="ti-booth-start"
      >
        <svg
          viewBox="0 0 64 64"
          class="ti-booth-camsvg"
          aria-hidden="true"
        >
          <rect
            x="6"
            y="16"
            width="52"
            height="38"
            rx="9"
            fill="#fff"
            stroke="#4a2f6b"
            stroke-width="3.5"
          />
          <path
            d="M22 16 L26 8 H38 L42 16"
            fill="#ffb8d9"
            stroke="#4a2f6b"
            stroke-width="3.5"
            stroke-linejoin="round"
          />
          <circle
            cx="32"
            cy="35"
            r="12"
            fill="#c8b6ff"
            stroke="#4a2f6b"
            stroke-width="3.5"
          />
          <circle
            cx="32"
            cy="35"
            r="5"
            fill="#fff"
          />
        </svg>
        <button
          class="ti-btn ti-booth-startbtn"
          @click="startCam"
        >
          📸 เปิดกล้อง
        </button>
        <p class="ti-booth-note">
          รูปอยู่ในเครื่องเท่านั้น ไม่ถูกอัปโหลด
        </p>
      </div>
      <img
        :src="frameUrl"
        class="ti-booth-fill ti-booth-frame"
        alt=""
        draggable="false"
      >
      <div
        v-for="s in stickers"
        :key="s.id"
        class="ti-booth-stk"
        :class="{ 'is-sel': sel === s.id }"
        :style="{ left: s.x * 100 + '%', top: s.y * 100 + '%' }"
        @pointerdown="onDown($event, s)"
        @pointermove="onMove($event, s)"
        @pointerup="onUp"
        @pointercancel="onUp"
      >
        {{ s.e }}
        <button
          v-if="sel === s.id"
          class="ti-booth-del"
          aria-label="ลบสติกเกอร์"
          @pointerdown.stop
          @click.stop="delSticker(s.id)"
        >
          ✕
        </button>
      </div>
      <div
        v-if="count"
        :key="count"
        class="ti-booth-count ti-jp"
      >
        {{ count }}
      </div>
      <div
        v-if="flash"
        class="ti-booth-flash"
      />
    </div>

    <div class="ti-booth-chips">
      <button
        v-for="f in FRAMES"
        :key="f.id"
        class="ti-chip ti-booth-chip"
        :class="{ 'is-on': frame === f.id }"
        @click="frame = f.id; t.sfx('tap')"
      >
        {{ f.label }}
      </button>
    </div>

    <div class="ti-booth-stks">
      <button
        v-for="e in STICKERS"
        :key="e"
        class="ti-booth-pal"
        :aria-label="`สติกเกอร์ ${e}`"
        @click="addSticker(e)"
      >
        {{ e }}
      </button>
    </div>

    <button
      class="ti-btn ti-booth-shot"
      :disabled="busy || mode === 'off'"
      @click="snap"
    >
      📷 ถ่าย!
    </button>

    <div
      v-if="result"
      class="ti-booth-modal"
    >
      <div class="ti-booth-printer">
        <div class="ti-booth-slot">
          <span class="ti-jp">PRINT</span>
        </div>
        <div class="ti-booth-out">
          <img
            :src="result"
            class="ti-booth-print"
            alt="รูปที่ถ่าย"
          >
        </div>
      </div>
      <div class="ti-booth-acts">
        <button
          class="ti-btn is-sun"
          @click="save"
        >
          💾 บันทึกรูป
        </button>
        <button
          class="ti-btn is-ghost"
          @click="retake"
        >
          ถ่ายใหม่
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ti-booth { width: 100%; max-width: 440px; display: flex; flex-direction: column; align-items: center; gap: 8px; }
.ti-booth-vf {
  --w: min(74vw, 290px, calc((100dvh - 360px) * 0.75));
  position: relative; width: var(--w); aspect-ratio: 3 / 4; container-type: inline-size;
  border: 3px solid var(--ink); border-radius: 18px; overflow: hidden; background: var(--lav-soft);
  box-shadow: 5px 5px 0 var(--ink); touch-action: pan-y; user-select: none; -webkit-user-select: none;
}
.ti-booth-fill { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; pointer-events: none; }
.ti-booth-video { transform: scaleX(-1); }
.ti-booth-frame { z-index: 1; }
.ti-booth-start {
  position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;
  background: linear-gradient(160deg, #ffe3f1, #e3d9ff); padding: 12px; text-align: center;
}
.ti-booth-camsvg { width: 34cqw; height: 34cqw; animation: ti-booth-bob 2s ease-in-out infinite; }
.ti-booth-startbtn { position: relative; z-index: 2; }
.ti-booth-note { position: relative; z-index: 2; margin: 0; font-size: 11px; color: var(--ink); opacity: .75; }
.ti-booth-stk {
  position: absolute; z-index: 2; transform: translate(-50%, -50%); font-size: 18cqw; line-height: 1;
  touch-action: none; cursor: grab; filter: drop-shadow(0 2px 0 rgba(74, 47, 107, .35));
}
.ti-booth-stk.is-sel { outline: 2px dashed var(--ink); outline-offset: 2px; border-radius: 8px; }
.ti-booth-del {
  position: absolute; top: -10px; right: -12px; width: 22px; height: 22px; border-radius: 50%;
  border: 2px solid var(--ink); background: #fff; color: var(--ink); font-size: 11px; line-height: 1;
  display: grid; place-items: center; padding: 0; cursor: pointer; touch-action: manipulation;
}
.ti-booth-count {
  position: absolute; inset: 0; z-index: 3; display: grid; place-items: center; font-size: 46cqw; color: #fff;
  -webkit-text-stroke: 3px var(--ink); text-shadow: 4px 4px 0 var(--pink); pointer-events: none;
  animation: ti-booth-count .9s ease-out both;
}
.ti-booth-flash { position: absolute; inset: 0; z-index: 4; background: #fff; pointer-events: none; animation: ti-booth-flash .45s ease-out both; }
.ti-booth-chips { display: flex; gap: 6px; }
.ti-booth-chip { cursor: pointer; min-height: 34px; padding: 4px 10px; font-family: 'Mitr', sans-serif; font-size: 13px; background: #fff; }
.ti-booth-chip.is-on { background: var(--pink); color: #fff; box-shadow: 2px 2px 0 var(--ink); }
.ti-booth-stks {
  display: flex; gap: 6px; width: 100%; max-width: 331px; overflow-x: auto; padding: 4px 2px 6px; scrollbar-width: none;
}
.ti-booth-stks::-webkit-scrollbar { display: none; }
.ti-booth-pal {
  flex: 0 0 auto; width: 42px; height: 42px; border-radius: 12px; border: 2.5px solid var(--ink); background: #fff;
  font-size: 22px; cursor: pointer; box-shadow: 2px 2px 0 var(--ink); transition: transform .1s;
}
.ti-booth-pal:active { transform: translate(2px, 2px); box-shadow: none; }
.ti-booth-shot { min-width: 160px; min-height: 44px; font-size: 17px; }

.ti-booth-modal {
  position: fixed; inset: 0; z-index: 70; background: rgba(74, 47, 107, .82); display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 14px; padding: 16px; overflow: hidden;
}
.ti-booth-printer { width: min(70vw, 300px); display: flex; flex-direction: column; align-items: center; }
.ti-booth-slot {
  position: relative; z-index: 2; width: 100%; height: 30px; border-radius: 14px; border: 3px solid var(--ink);
  background: linear-gradient(#ffb8d9, #ff7eb6); display: grid; place-items: center; color: #fff; font-size: 13px;
  letter-spacing: 3px; box-shadow: 0 5px 0 var(--ink);
}
.ti-booth-out { width: 92%; overflow: hidden; margin-top: -4px; padding-bottom: 8px; }
.ti-booth-print {
  display: block; width: 100%; max-height: calc(100dvh - 230px); object-fit: contain; background: #fff;
  border: 3px solid var(--ink); border-top: 0; border-radius: 0 0 8px 8px; box-shadow: 4px 4px 0 var(--ink);
  animation: ti-booth-slide 1.6s cubic-bezier(.2, .8, .3, 1) both;
}
.ti-booth-acts { display: flex; gap: 10px; }

@keyframes ti-booth-bob { 0%, 100% { transform: translateY(0) rotate(-3deg); } 50% { transform: translateY(-5px) rotate(3deg); } }
@keyframes ti-booth-count { 0% { transform: scale(2.2); opacity: 0; } 25% { transform: scale(1); opacity: 1; } 100% { transform: scale(.85); opacity: .15; } }
@keyframes ti-booth-flash { 0% { opacity: 1; } 100% { opacity: 0; } }
@keyframes ti-booth-slide { 0% { transform: translateY(-105%); } 100% { transform: translateY(0); } }

@media (max-height: 640px) {
  .ti-booth { gap: 5px; }
  .ti-booth-vf { --w: min(74vw, 290px, calc((100dvh - 335px) * 0.75)); }
  .ti-booth-pal { width: 38px; height: 38px; font-size: 20px; }
  .ti-booth-shot { min-height: 40px; }
}
@media (prefers-reduced-motion: reduce) {
  .ti-booth-camsvg { animation: none; }
  .ti-booth-print { animation-duration: .01s; }
}
</style>
