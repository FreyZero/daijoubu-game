<script setup lang="ts">

const props = defineProps<{ active?: boolean }>()
const t = useTita()
const TITA = useTitaContent()

const quiz = TITA.quiz
const total = quiz.length
const TIME = 15000
const TILES = ['#ffd6ec', '#d6ecff', '#fff2c2', '#d4f5e4']
const LETTERS = ['A', 'B', 'C', 'D']

const best = t.persist('quizBest', -1)
const phase = ref<'start' | 'q' | 'result'>('start')
const qi = ref(0)
const score = ref(0)
const picked = ref(-2) // -2 = not answered, -1 = timed out
const locked = ref(false)
const remain = ref(TIME)
const reaction = ref('')
const wasRight = ref(false)
const shake = ref(false)
const stampKey = ref(0)
const btns = ref<HTMLElement[]>([])

const cur = computed(() => quiz[qi.value]!)
const timePct = computed(() => Math.max(0, remain.value / TIME * 100))

const rank = computed(() => {
  const s = score.value
  if (s === total) return { code: 'S', title: 'S RANK', jp: '親友', text: 'เพื่อนซี้ระดับตำนาน', color: '#ffd166' }
  if (s >= Math.ceil(total * 0.6)) return { code: 'A', title: 'A RANK', jp: '', text: 'เพื่อนสนิท', color: '#ff7eb6' }
  if (s >= 1) return { code: 'B', title: 'B RANK', jp: '', text: 'ยังต้องเก็บเลเวล', color: '#7cc8ff' }
  return { code: 'C', title: 'C RANK', jp: '', text: 'ใครกันเนี่ย 😂', color: '#b9a8e6' }
})

/* ---------- timer ---------- */
let tick: ReturnType<typeof setInterval> | null = null
let autoT: ReturnType<typeof setTimeout> | null = null
let lastTs = 0

function stopTimer() {
  if (tick) clearInterval(tick)
  tick = null
}
function startTimer() {
  stopTimer()
  if (!props.active || phase.value !== 'q' || locked.value) return
  lastTs = performance.now()
  tick = setInterval(() => {
    const now = performance.now()
    remain.value -= now - lastTs
    lastTs = now
    if (remain.value <= 0) {
      remain.value = 0
      stopTimer()
      resolve(-1, null)
    }
  }, 100)
}
watch(() => props.active, (a) => {
  if (a) startTimer()
  else stopTimer()
})

/* ---------- flow ---------- */
function start() {
  t.sfx('tap')
  t.buzz(15)
  score.value = 0
  qi.value = 0
  beginQ()
  phase.value = 'q'
}
function beginQ() {
  if (autoT) clearTimeout(autoT)
  picked.value = -2
  locked.value = false
  reaction.value = ''
  remain.value = TIME
  shake.value = false
  startTimer()
}
function pick(i: number, e: Event) {
  if (locked.value) return
  resolve(i, e.currentTarget as HTMLElement)
}
function resolve(i: number, el: HTMLElement | null) {
  if (locked.value) return
  locked.value = true
  stopTimer()
  picked.value = i
  stampKey.value++
  const ok = i === cur.value.answer
  wasRight.value = ok
  if (ok) {
    score.value++
    reaction.value = cur.value.right
    t.sfx('ding')
    t.buzz(20)
    if (el) t.burstAt(el, 40)
  } else {
    reaction.value = i === -1 ? 'หมดเวลา! ⏰' : cur.value.wrong
    t.sfx('wrong')
    t.buzz([40, 40, 40])
    shake.value = true
  }
  autoT = setTimeout(next, 2200)
}
function next() {
  if (autoT) clearTimeout(autoT)
  autoT = null
  if (!locked.value) return
  if (qi.value + 1 >= total) {
    finish()
    return
  }
  qi.value++
  t.sfx('blip')
  beginQ()
}
function finish() {
  stopTimer()
  phase.value = 'result'
  if (score.value > best.value) best.value = score.value
  t.sfx('fanfare')
  if (score.value >= 4) t.fireworks()
  t.complete('quiz')
}
function replay() {
  start()
}

function btnClass(i: number) {
  if (!locked.value) return ''
  if (i === cur.value.answer) return picked.value === i ? 'is-right' : 'is-reveal'
  if (i === picked.value) return 'is-wrong'
  return 'is-dim'
}

onBeforeUnmount(() => {
  stopTimer()
  if (autoT) clearTimeout(autoT)
})
</script>

<template>
  <div class="ti-quiz">
    <header class="ti-head">
      <span class="ti-ep">EP.4</span>
      <h2 class="ti-title">ควิซ! รู้จักกันดีแค่ไหน?</h2>
      <p class="ti-sub">ตอบให้ทันก่อนเวลาหมดนะ</p>
    </header>

    <!-- start -->
    <div v-if="phase === 'start'" class="ti-card ti-quiz-start">
      <div class="ti-quiz-rays" aria-hidden="true" />
      <div class="ti-quiz-bigq" aria-hidden="true">
        ❓
      </div>
      <h3 class="ti-quiz-ready">
        พร้อมไหม?
      </h3>
      <p class="ti-quiz-count ti-jp">
        {{ total }} ข้อ
      </p>
      <p v-if="best >= 0" class="ti-quiz-best">
        <span class="ti-chip">🏆 คะแนนดีที่สุด {{ best }}/{{ total }}</span>
      </p>
      <button class="ti-btn" type="button" @click="start">
        เริ่มเลย!
      </button>
    </div>

    <!-- question -->
    <div v-else-if="phase === 'q'" class="ti-quiz-play" :class="{ 'is-shake': shake }">
      <div class="ti-quiz-top">
        <span class="ti-quiz-badge ti-jp">Q{{ qi + 1 }} / {{ total }}</span>
        <div class="ti-quiz-pips" aria-hidden="true">
          <span
            v-for="(_, k) in total"
            :key="k"
            class="ti-quiz-pip"
            :class="{ 'is-cur': k === qi, 'is-done': k < qi }"
          />
        </div>
        <span class="ti-quiz-score ti-jp">⭐ {{ score }}</span>
      </div>

      <div class="ti-quiz-timer" role="presentation">
        <div class="ti-quiz-timerfill" :class="{ 'is-low': timePct < 33 }" :style="{ width: `${timePct}%` }" />
      </div>

      <div class="ti-card ti-quiz-qcard">
        <p class="ti-quiz-q">
          {{ cur.q }}
        </p>
        <span v-if="locked" :key="stampKey" class="ti-quiz-stamp" :class="wasRight ? 'is-ok' : 'is-ng'" aria-hidden="true">
          <template v-if="wasRight"><b>◯</b><small>正解!</small></template>
          <template v-else><b>✕</b></template>
        </span>
      </div>

      <div class="ti-quiz-grid">
        <button
          v-for="(c, i) in cur.choices"
          :key="`${qi}-${i}`"
          ref="btns"
          class="ti-quiz-ans"
          :class="btnClass(i)"
          type="button"
          :disabled="locked && btnClass(i) === 'is-dim'"
          @click="pick(i, $event)"
        >
          <span class="ti-quiz-letter ti-jp" :style="{ background: TILES[i] }">{{ LETTERS[i] }}</span>
          <span class="ti-quiz-atext">{{ c }}</span>
        </button>
      </div>

      <div class="ti-quiz-foot">
        <template v-if="locked">
          <span class="ti-quiz-cat" aria-hidden="true">{{ wasRight ? '😺' : '😿' }}</span>
          <p class="ti-quiz-bubble">
            {{ reaction }}
          </p>
          <button class="ti-btn is-sm is-sun" type="button" @click="next">
            {{ qi + 1 >= total ? 'ดูผล →' : 'ข้อต่อไป →' }}
          </button>
        </template>
      </div>
    </div>

    <!-- result -->
    <div v-else class="ti-card ti-quiz-result">
      <p class="ti-quiz-rlabel ti-jp">
        RESULT
      </p>
      <p class="ti-quiz-rscore ti-jp">
        <b>{{ score }}</b><span>/{{ total }}</span>
      </p>
      <div class="ti-quiz-stars" aria-hidden="true">
        <span
          v-for="(_, k) in total"
          :key="k"
          class="ti-quiz-star"
          :class="{ 'is-on': k < score }"
          :style="{ animationDelay: `${k * 0.15}s` }"
        >★</span>
      </div>
      <div class="ti-quiz-rank" :style="{ background: rank.color }">
        <span class="ti-quiz-rt ti-jp">{{ rank.title }}</span>
        <span v-if="rank.jp" class="ti-quiz-rjp ti-jp">{{ rank.jp }}</span>
        <span class="ti-quiz-rtx">{{ rank.text }}</span>
      </div>
      <p v-if="best >= 0" class="ti-quiz-rbest">
        คะแนนดีที่สุด {{ best }}/{{ total }}
      </p>
      <button class="ti-btn" type="button" @click="replay">
        🔁 เล่นอีกครั้ง
      </button>
    </div>
  </div>
</template>

<style scoped>
.ti-quiz {
  width: 100%;
  max-width: 440px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

/* start */
.ti-quiz-start {
  position: relative;
  width: 100%;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 24px 18px 22px;
  text-align: center;
  background: #fff8e0;
}
.ti-quiz-rays {
  position: absolute;
  inset: -60%;
  background: repeating-conic-gradient(rgba(255, 209, 102, 0.35) 0 10deg, transparent 10deg 20deg);
  animation: ti-quiz-spin 30s linear infinite;
}
@keyframes ti-quiz-spin {
  to { transform: rotate(360deg); }
}
.ti-quiz-start > * { position: relative; }
.ti-quiz-bigq {
  font-size: 64px;
  line-height: 1;
  animation: ti-quiz-bob 1.4s ease-in-out infinite;
}
@keyframes ti-quiz-bob {
  50% { transform: translateY(-8px) rotate(6deg); }
}
.ti-quiz-ready {
  margin: 0;
  font-family: 'Mitr', sans-serif;
  font-weight: 600;
  font-size: 26px;
  color: var(--ink);
}
.ti-quiz-count {
  margin: 0;
  font-size: 22px;
  color: var(--pink-deep);
}
.ti-quiz-best { margin: 0; }

/* play */
.ti-quiz-play {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ti-quiz-play.is-shake {
  animation: ti-quiz-shake 0.5s ease;
}
@keyframes ti-quiz-shake {
  0%, 100% { transform: translateX(0); }
  15% { transform: translateX(-9px) rotate(-1deg); }
  35% { transform: translateX(8px) rotate(1deg); }
  55% { transform: translateX(-6px); }
  75% { transform: translateX(4px); }
}
.ti-quiz-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.ti-quiz-badge {
  padding: 4px 12px;
  font-size: 14px;
  color: #fff;
  background: var(--pink-deep);
  border: 3px solid var(--ink);
  border-radius: 999px;
  box-shadow: 2px 3px 0 var(--ink);
  transform: rotate(-2deg);
}
.ti-quiz-pips {
  display: flex;
  gap: 5px;
}
.ti-quiz-pip {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #fff;
  border: 2.5px solid var(--ink);
}
.ti-quiz-pip.is-done { background: var(--mint); }
.ti-quiz-pip.is-cur { background: var(--sun); transform: scale(1.25); }
.ti-quiz-score {
  min-width: 44px;
  text-align: right;
  font-size: 14px;
  color: var(--ink);
}
.ti-quiz-timer {
  height: 12px;
  background: #fff;
  border: 3px solid var(--ink);
  border-radius: 999px;
  overflow: hidden;
}
.ti-quiz-timerfill {
  height: 100%;
  background: var(--mint);
  border-radius: 999px;
  transition: width 0.1s linear, background 0.3s;
}
.ti-quiz-timerfill.is-low { background: #ff6b6b; }
.ti-quiz-qcard {
  position: relative;
  min-height: clamp(84px, 17dvh, 124px);
  display: grid;
  place-items: center;
  padding: 14px 16px;
  text-align: center;
  background: #fff;
}
.ti-quiz-qcard::after {
  content: '';
  position: absolute;
  left: 26px;
  bottom: -13px;
  width: 20px;
  height: 20px;
  background: #fff;
  border-right: 3px solid var(--ink);
  border-bottom: 3px solid var(--ink);
  transform: rotate(45deg);
  border-radius: 0 0 4px 0;
}
.ti-quiz-q {
  margin: 0;
  font-family: 'Mitr', sans-serif;
  font-weight: 500;
  font-size: clamp(16px, 4.6vw, 19px);
  line-height: 1.35;
  color: var(--ink);
}
.ti-quiz-stamp {
  position: absolute;
  right: 6px;
  bottom: -6px;
  z-index: 5;
  width: 84px;
  height: 84px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  line-height: 1;
  border-radius: 50%;
  transform: rotate(-14deg);
  pointer-events: none;
  animation: ti-quiz-slam 0.45s cubic-bezier(0.2, 1.4, 0.4, 1) both;
}
.ti-quiz-stamp.is-ok {
  color: #e5383b;
  border: 5px solid #e5383b;
  background: rgba(255, 255, 255, 0.85);
}
.ti-quiz-stamp.is-ok b { font-size: 40px; font-family: 'Mochiy Pop One', sans-serif; }
.ti-quiz-stamp.is-ok small { font-size: 16px; font-family: 'Mochiy Pop One', sans-serif; }
.ti-quiz-stamp.is-ng {
  color: #fff;
  background: #6d4fb3;
  border: 4px solid var(--ink);
}
.ti-quiz-stamp.is-ng b { font-size: 54px; font-family: 'Mochiy Pop One', sans-serif; }
@keyframes ti-quiz-slam {
  0% { transform: rotate(-14deg) scale(3); opacity: 0; }
  60% { transform: rotate(-14deg) scale(0.9); opacity: 1; }
  100% { transform: rotate(-14deg) scale(1); opacity: 1; }
}

.ti-quiz-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 6px;
}
.ti-quiz-ans {
  min-height: 56px;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 8px;
  text-align: left;
  font-family: 'Mitr', sans-serif;
  font-size: 13.5px;
  line-height: 1.25;
  color: var(--ink);
  background: #fff;
  border: 3px solid var(--ink);
  border-radius: 14px;
  box-shadow: 3px 4px 0 var(--ink);
  cursor: pointer;
  transition: transform 0.1s, box-shadow 0.1s, background 0.2s, opacity 0.2s;
}
.ti-quiz-ans:not(:disabled):active {
  transform: translate(3px, 4px);
  box-shadow: none;
}
.ti-quiz-letter {
  flex: none;
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  font-size: 14px;
  border: 2.5px solid var(--ink);
  border-radius: 8px;
}
.ti-quiz-atext {
  min-width: 0;
  overflow-wrap: anywhere;
}
.ti-quiz-ans.is-right,
.ti-quiz-ans.is-reveal { background: var(--mint); }
.ti-quiz-ans.is-reveal { animation: ti-quiz-pulse 0.6s ease 2; }
.ti-quiz-ans.is-wrong { background: #ff9a9a; }
.ti-quiz-ans.is-dim { opacity: 0.55; }
@keyframes ti-quiz-pulse {
  50% { transform: scale(1.05); }
}

.ti-quiz-foot {
  min-height: 48px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.ti-quiz-cat {
  flex: none;
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  font-size: 24px;
  background: #fff;
  border: 3px solid var(--ink);
  border-radius: 50%;
}
.ti-quiz-bubble {
  position: relative;
  flex: 1;
  margin: 0;
  padding: 6px 10px;
  font-size: 12.5px;
  line-height: 1.3;
  color: var(--ink);
  background: #fff;
  border: 3px solid var(--ink);
  border-radius: 12px;
  animation: ti-quiz-pop 0.3s ease both;
}
.ti-quiz-bubble::before {
  content: '';
  position: absolute;
  left: -8px;
  top: 12px;
  width: 11px;
  height: 11px;
  background: #fff;
  border-left: 3px solid var(--ink);
  border-bottom: 3px solid var(--ink);
  transform: rotate(45deg);
}
@keyframes ti-quiz-pop {
  from { transform: scale(0.6); opacity: 0; }
}
.ti-quiz-foot .ti-btn { flex: none; white-space: nowrap; }

/* result */
.ti-quiz-result {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 18px 16px 20px;
  text-align: center;
  background: #fff8fc;
}
.ti-quiz-rlabel {
  margin: 0;
  font-size: 13px;
  letter-spacing: 0.2em;
  color: var(--lav);
}
.ti-quiz-rscore {
  margin: 0;
  color: var(--ink);
  line-height: 1;
  animation: ti-quiz-slam2 0.6s cubic-bezier(0.2, 1.4, 0.4, 1) both;
}
.ti-quiz-rscore b { font-size: 64px; color: var(--pink-deep); }
.ti-quiz-rscore span { font-size: 28px; }
@keyframes ti-quiz-slam2 {
  from { transform: scale(2.4); opacity: 0; }
}
.ti-quiz-stars {
  display: flex;
  gap: 4px;
}
.ti-quiz-star {
  font-size: 34px;
  line-height: 1;
  color: #e6dcf5;
  -webkit-text-stroke: 2px var(--ink);
  opacity: 0;
  animation: ti-quiz-starin 0.5s cubic-bezier(0.2, 1.6, 0.4, 1) forwards;
}
.ti-quiz-star.is-on { color: var(--sun); }
@keyframes ti-quiz-starin {
  from { transform: scale(0) rotate(-120deg); opacity: 0; }
  to { transform: scale(1) rotate(0); opacity: 1; }
}
.ti-quiz-rank {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 10px 18px;
  color: var(--ink);
  border: 3px solid var(--ink);
  border-radius: 16px;
  box-shadow: 4px 5px 0 var(--ink);
  transform: rotate(-2deg);
}
.ti-quiz-rt { font-size: 26px; }
.ti-quiz-rjp { font-size: 20px; }
.ti-quiz-rtx {
  font-family: 'Mitr', sans-serif;
  font-size: 15px;
}
.ti-quiz-rbest {
  margin: 0;
  font-size: 12px;
  color: var(--ink);
  opacity: 0.7;
}

@media (max-height: 640px) {
  .ti-quiz { gap: 5px; }
  .ti-quiz-bigq { font-size: 48px; }
  .ti-quiz-ans { min-height: 52px; }
  .ti-quiz-qcard { min-height: 76px; padding: 10px 14px; }
  .ti-quiz-rscore b { font-size: 50px; }
  .ti-quiz-star { font-size: 28px; }
}

@media (prefers-reduced-motion: reduce) {
  .ti-quiz-rays,
  .ti-quiz-bigq,
  .ti-quiz-ans.is-reveal { animation: none; }
  .ti-quiz-play.is-shake { animation: none; }
  .ti-quiz-stamp,
  .ti-quiz-rscore { animation-duration: 0.01s; }
}
</style>
