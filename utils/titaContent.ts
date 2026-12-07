/* =========================================================
 *  /tita — all editable content lives here (everything is MOCK for now)
 *  Real photos: put files in public/tita/ and set src: '/tita/xxx.jpg'
 *  Empty src '' = auto-generated placeholder art
 * ========================================================= */
import type { GachaPhoto } from '~/components/BirthdayGacha.vue'

export interface TitaWish { icon: string; title: string; text: string; back: string; from: string }
export interface TitaQuiz { q: string; choices: string[]; answer: number; right: string; wrong: string }
export interface TitaMemory { year: string; title: string; text: string; src: string; emoji: string }
export interface TitaFortune { rank: string; th: string; luck: number; lines: string[] }
export interface TitaCoupon { icon: string; title: string; desc: string; color: string }
export interface TitaNote { name: string; msg: string; color: string }
export interface TitaCredit { role: string; name: string }

/** Shape every birthday page's content must follow (TITA is the reference). */
export type BirthdayContent = typeof TITA

export const TITA = {
  name: 'Tita',
  nameJp: 'ティタ',
  age: 22,
  /** month-day of the birthday (used for the countdown lock) */
  birthday: { month: 11, day: 21 },
  from: 'จากเพื่อนคนนี้ ♡',

  /* ---------- gate ---------- */
  /** 4-digit passcode on the lock screen ('' = no lock) */
  passcode: '2111',
  passHint: 'คำใบ้: วันเกิดใครบางคน (ววดด)',

  /* ---------- hero ---------- */
  tagline: 'วันนี้เป็นวันพิเศษของตัวเอกเรื่องนี้!',
  chips: ['🎂 Birthday Arc', '🌸 Season 22', '✨ Main Character'],
  /** shown when a balloon pops (random) */
  balloonNotes: ['ยิ้มเยอะ ๆ นะ!', 'ปีนี้ปังแน่นอน', 'กินเค้กเยอะ ๆ', '+1 ความน่ารัก', 'สุขภาพแข็งแรง!', 'รวยๆ เฮงๆ', 'เจอแต่คนดี ๆ', 'นอนเต็มอิ่มทุกคืน', 'ได้เที่ยวเยอะ ๆ', 'ฝันเป็นจริง!'],

  /* ---------- EP.1 cake ---------- */
  candles: 5,

  /* ---------- EP.2 wish cards (front / secret back) ---------- */
  wishes: [
    { icon: '🌸', title: 'ขอให้มีความสุข', text: 'ทุกวันของปีนี้ขอให้ยิ้มได้เยอะ ๆ เหมือนตัวเอกในอนิเมะที่ไม่เคยยอมแพ้', back: 'ความลับ: ยิ้มของแกคือ SSR ของเรา', from: 'เพื่อน A' },
    { icon: '💪', title: 'สุขภาพแข็งแรง', text: 'พลังชีวิตเต็มหลอด HP ไม่ลด แม้จะนอนดึกดูซีรีส์ก็ตาม', back: 'แต่ก็นอนเร็วบ้างนะ 😴', from: 'เพื่อน B' },
    { icon: '⭐', title: 'ฝันเป็นจริง', text: 'ทุกเป้าหมายที่ตั้งใจไว้ ขอให้ได้ปลดล็อกทีละอัน', back: 'เราเชียร์อยู่ข้าง ๆ ตลอด', from: 'เพื่อน C' },
    { icon: '🍰', title: 'อิ่มอร่อย', text: 'เจอแต่ร้านอร่อย ได้กินของหวานโดยไม่รู้สึกผิด', back: 'คูปองเลี้ยงข้าวอยู่ใน EP.11', from: 'เพื่อน D' },
    { icon: '🎮', title: 'โชคดีกาชา', text: 'สุ่มอะไรก็ได้ SSR เรท 100% ทั้งเกมทั้งชีวิตจริง', back: 'ลองไปหมุนตู้ใน EP.8 ดู', from: 'เพื่อน E' },
  ] as TitaWish[],

  /* ---------- EP.3 letter ---------- */
  /** wrap secret phrases in [[double brackets]] = invisible ink (rub to reveal) */
  letter: `ถึง Tita

สุขสันต์วันเกิดนะ! ขอบคุณที่เป็นตัวละครสำคัญในเรื่องราวของเรา
ทุกตอนที่มีแกอยู่ด้วยคือ [[ตอนที่สนุกที่สุด]] เสมอ

ปีนี้ขอให้เจอแต่เรื่องดี ๆ แบบอนิเมะสายฮีลใจ
ถ้าวันไหนเหนื่อย จำไว้ว่ามี [[เราคอยซัพพอร์ตอยู่ตรงนี้]] เสมอนะ

รักและหวังดีเสมอ ♡`,

  /* ---------- EP.4 quiz ---------- */
  quiz: [
    { q: 'เราเจอกันครั้งแรกที่ไหน?', choices: ['ร้านกาแฟ', 'ห้องเรียน', 'งานคอสเพลย์', 'ในฝัน'], answer: 1, right: 'ถูกต้อง! จำได้ด้วย 🥹', wrong: 'ผิด! งอนแล้วนะ 😤' },
    { q: 'ของกินที่ Tita ชอบที่สุด?', choices: ['ชาบู', 'ชานมไข่มุก', 'ส้มตำ', 'เค้กสตรอว์เบอร์รี'], answer: 0, right: 'แน่นอน ชาบูคือชีวิต!', wrong: 'ไม่ใช่ ลองใหม่ปีหน้า 😆' },
    { q: 'อนิเมะเรื่องที่เราดูด้วยกันบ่อยสุด?', choices: ['Spy x Family', 'Frieren', 'One Piece', 'Haikyuu!!'], answer: 2, right: 'ตอนที่ 1000 ยังไม่จบเลย!', wrong: 'เกือบถูก! (ไม่ใช่)' },
    { q: 'ถ้า Tita เป็นตัวละครอนิเมะ จะเป็นสายไหน?', choices: ['ตัวเอกสายพลังมิตรภาพ', 'ตัวร้ายที่จริง ๆ ใจดี', 'เพื่อนพระเอกสายฮา', 'ทุกข้อเลย'], answer: 3, right: 'ทุกข้อจริง ๆ ครบเครื่อง!', wrong: 'ก็ใช่ แต่ยังไม่ครบ!' },
    { q: 'วันนี้ควรได้ของขวัญกี่ชิ้น?', choices: ['1 ชิ้น', '2 ชิ้น', 'เท่าที่หยิบไหว', 'ทั้งร้าน'], answer: 3, right: 'อนุมัติ! (ในจินตนาการ)', wrong: 'น้อยไป! เลือกใหม่ ✋' },
  ] as TitaQuiz[],

  /* ---------- EP.5 memory timeline ---------- */
  timeline: [
    { year: '2019', title: 'Episode 1: จุดเริ่มต้น', text: 'วันแรกที่ทักกัน ใครจะรู้ว่าจะสนิทขนาดนี้', src: '', emoji: '🌱' },
    { year: '2020', title: 'Episode 2: อยู่บ้านด้วยกัน (ออนไลน์)', text: 'วิดีโอคอลดูอนิเมะพร้อมกันจนเช้า', src: '', emoji: '📺' },
    { year: '2022', title: 'Episode 3: ทริปแรก', text: 'หลงทางแต่สนุกที่สุด', src: '', emoji: '🗺️' },
    { year: '2024', title: 'Episode 4: งานคอสเพลย์', text: 'ชุดที่ทำเองยังเก็บไว้อยู่ไหม?', src: '', emoji: '🎭' },
    { year: '2026', title: 'Episode 5: ปัจจุบัน', text: 'และเรื่องราวยังดำเนินต่อไป...', src: '', emoji: '✨' },
  ] as TitaMemory[],

  /* ---------- EP.6 omikuji (fortune) ---------- */
  fortunes: [
    { rank: '大吉', th: 'ดวงดีสุด ๆ', luck: 5, lines: ['ความรัก: มีคนแอบมองอยู่ 👀', 'การเงิน: เงินเดือนออกตรงเวลา', 'กาชา: SSR มาแน่นอน', 'ของกิน: ได้กินชาบูฟรี'] },
    { rank: '中吉', th: 'ดวงดี', luck: 4, lines: ['ความรัก: หวานกำลังดี', 'การงาน: งานเสร็จก่อนเดดไลน์ (ปาฏิหาริย์)', 'สุขภาพ: แข็งแรงเหมือนตัวเอกตอนท้ายภาค'] },
    { rank: '小吉', th: 'ดวงดีนิดหน่อย', luck: 3, lines: ['ความรัก: เจอคนน่ารักที่ร้านกาแฟ', 'การเงิน: เจอแบงก์ 20 ในกระเป๋าเสื้อ', 'คำแนะนำ: พกร่มด้วย'] },
    { rank: '吉', th: 'ดวงดี (แบบชิล ๆ)', luck: 3, lines: ['การเรียน: เข้าใจเนื้อหาทันทีที่อ่าน', 'เพื่อน: มีคนเลี้ยงชานม', 'สีนำโชค: ชมพูพาสเทล'] },
    { rank: '末吉', th: 'ดีทีหลัง', luck: 2, lines: ['ช่วงแรกงง ๆ แต่ตอนจบแฮปปี้', 'เหมือนอนิเมะที่ปูเรื่องนานแต่คุ้มมาก', 'คำแนะนำ: อดทนอีกนิดนะ'] },
  ] as TitaFortune[],

  /* ---------- EP.8 gacha ---------- */
  gachaPhotos: [
    { src: '', cap: 'ยิ้มแป้นแล้นมาก', r: 'N' }, { src: '', cap: 'ตอนหิวข้าว', r: 'N' }, { src: '', cap: 'โหมดเท่ (ในความคิดตัวเอง)', r: 'N' },
    { src: '', cap: 'ท่านี้ต้องมีเบื้องหลัง', r: 'N' }, { src: '', cap: 'วันที่ผมเสียทรงดีที่สุด', r: 'N' }, { src: '', cap: 'ถ่ายไม่ทันตั้งตัว', r: 'N' },
    { src: '', cap: 'คนนี้ใครกัน', r: 'N' }, { src: '', cap: 'หน้าตาเวลาง่วง', r: 'R' }, { src: '', cap: 'ตอนได้ของกิน', r: 'R' },
    { src: '', cap: 'ทริปนั้นสนุกสุด', r: 'R' }, { src: '', cap: 'พลังงานล้นเหลือ', r: 'R' }, { src: '', cap: 'โพสต์เท่ ใจสั่น', r: 'R' },
    { src: '', cap: 'ตอนหลับ (หายาก)', r: 'SR' }, { src: '', cap: 'หัวเราะไม่หยุด', r: 'SR' }, { src: '', cap: 'รูปที่ดีที่สุดตลอดกาล', r: 'SSR' },
  ] as GachaPhoto[],
  gachaMessage: `สะสมความทรงจำครบทุกใบแล้ว! 🎂
ขอบคุณสำหรับทุกช่วงเวลาที่ผ่านมานะ
ปีนี้มาเก็บรูปใหม่ ๆ ด้วยกันอีกเยอะ ๆ`,

  /* ---------- EP.10 ema + guestbook (mock: static, needs backend for real) ---------- */
  guestbook: [
    { name: 'มิ้นท์', msg: 'HBD นะแก! ปีนี้ขอให้ปังกว่าเดิม 🎉', color: '#ffd6ec' },
    { name: 'โอ๊ต', msg: 'แก่แล้วนะ 555 ล้อเล่น สุขสันต์วันเกิด!', color: '#d6ecff' },
    { name: 'แพรว', msg: 'ไปกินชาบูกันนน 🍲', color: '#fff2c2' },
    { name: 'เจ', msg: 'ขอให้สุ่มกาชาได้ตัวที่อยากได้!', color: '#e3d4ff' },
    { name: 'ฟ้า', msg: 'รักนะเพื่อนรัก ♡', color: '#d4f5e4' },
    { name: 'บอส', msg: 'happy birthday ครับ 🎂', color: '#ffe0cc' },
  ] as TitaNote[],

  /* ---------- EP.11 coupon book (real gifts!) ---------- */
  coupons: [
    { icon: '🍲', title: 'เลี้ยงชาบู 1 มื้อ', desc: 'ไม่จำกัดเนื้อ (จำกัดเงินในกระเป๋า)', color: '#ffd6ec' },
    { icon: '🧋', title: 'ชานมไข่มุก 3 แก้ว', desc: 'ใช้ได้ทีละแก้วหรือรวดเดียวก็ได้', color: '#fff2c2' },
    { icon: '👑', title: 'ตามใจ 1 วันเต็ม', desc: 'สั่งอะไรก็ต้องทำ (ภายในกฎหมาย)', color: '#e3d4ff' },
    { icon: '🎬', title: 'ดูหนัง/อนิเมะเรื่องที่เลือก', desc: 'รวมป๊อปคอร์นด้วย', color: '#d6ecff' },
    { icon: '🙇', title: 'บัตรขอโทษ 1 ครั้ง', desc: 'งอนเมื่อไหร่ยื่นบัตรนี้ หายงอนทันที', color: '#d4f5e4' },
    { icon: '📸', title: 'ช่างภาพส่วนตัว', desc: 'ถ่ายรูปให้จนกว่าจะพอใจ', color: '#ffe0cc' },
  ] as TitaCoupon[],

  /* ---------- finale ---------- */
  credits: [
    { role: 'ผู้กำกับ', name: 'เพื่อนคนนี้' },
    { role: 'บทภาพยนตร์', name: 'เพื่อนคนนี้ (อีกแล้ว)' },
    { role: 'นักแสดงนำ', name: 'Tita' },
    { role: 'นักแสดงสมทบ', name: 'มิ้นท์ · โอ๊ต · แพรว · เจ · ฟ้า · บอส' },
    { role: 'ฝ่ายเค้ก', name: 'ร้านเค้กแถวบ้าน' },
    { role: 'ฝ่ายเสียงเพลง', name: 'Web Audio API ♪' },
    { role: 'ฝ่ายกำลังใจ', name: 'แมวมาสคอต' },
    { role: 'ขอบคุณพิเศษ', name: 'ทุกคนที่ทำให้ปีนี้พิเศษ' },
  ] as TitaCredit[],
  postCredit: 'ภาค 23 กำลังจะเริ่ม... และเราจะอยู่ในทุกตอนเหมือนเดิม',
  /** final treasure hunt clue (real gift location) */
  treasure: { clue: 'ของขวัญชิ้นจริงซ่อนอยู่ใน... ที่ที่แกวางรองเท้าทุกวัน 👟', code: 'TITA-22' },

  /* ---------- mascot narrator: one line-set per section (index = section order) ---------- */
  narration: [
    ['ยินดีต้อนรับสู่ Birthday Arc!', 'ฉันคือเนโกะ ผู้ดำเนินเรื่องวันนี้ เมี้ยว~', 'ลองแตะลูกโป่งดูสิ!'],
    ['EP.1 ถึงเวลาเป่าเทียน!', 'เป่าใส่ไมค์ได้จริง ๆ นะ หรือจะแตะก็ได้'],
    ['EP.2 การ์ดคำอวยพรจากเพื่อน ๆ', 'แตะเพื่อพลิกดูความลับด้านหลัง!'],
    ['EP.3 มีจดหมายมาส่ง~', 'กดค้างที่ตราประทับเพื่อเปิดซอง'],
    ['EP.4 ควิซ! รู้จักกันดีแค่ไหน?', 'ตอบผิดเดี๋ยวโดนงอนนะ เมี้ยว'],
    ['EP.5 ย้อนดูความทรงจำ', 'ปัดซ้ายขวาเพื่อเดินทางข้ามเวลา'],
    ['EP.6 เสี่ยงเซียมซีญี่ปุ่น!', 'เขย่ามือถือแรง ๆ เลย!'],
    ['EP.7 มินิเกม!', 'ลากตะกร้ารับเค้ก หลบระเบิดผักด้วยนะ'],
    ['EP.8 ตู้กาชาความทรงจำ', 'ใช้ตั๋วที่เก็บมาจากทุก EP หมุนได้เลย!'],
    ['EP.9 ตู้ถ่ายรูปสติกเกอร์', 'มาถ่ายรูปคู่กับฉันกัน~'],
    ['EP.10 แขวนป้ายคำอธิษฐาน', 'เขียนอะไรก็ได้ เทพเจ้าจะอ่านเอง'],
    ['EP.11 สมุดคูปองของขวัญ', 'อันนี้ของจริงนะ! ใช้ได้จริง!'],
    ['ตอนจบ... หรือเปล่านะ?', 'อย่าเพิ่งปิด รอดูฉากหลังเครดิตด้วย!'],
  ] as string[][],
}
