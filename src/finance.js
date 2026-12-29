import calendar from 'jalaali-js'

export const categories = {
  expense: ['خوراک و خرید روزانه', 'کافه و رستوران', 'رفت‌وآمد', 'خانه', 'قبض و اینترنت', 'پوشاک', 'درمان', 'آموزش', 'تفریح و سفر', 'سایر هزینه‌ها'],
  income: ['حقوق', 'فروش', 'پاداش', 'پروژه', 'هدیه', 'سایر درآمدها'],
}
const keywords = {
  expense: [
    /سوپر|میوه|نانوایی|خواربار|لبنیات|مواد ?غذا|نان |برنج|مارکت/,
    /قهوه|کافه|رستوران|پیتزا|غذا|ناهار|نهار|شام|صبحانه|اسنپ فود|اسنپفود/,
    /تاکسی|اسنپ|تپسی|مترو|اتوبوس|بنزین|ماشین|پارکینگ|رفت و آمد|رفت وآمد/,
    /اجاره|خانه|خونه|تعمیر/,
    /قبض|قبوض|اینترنت|شارژ|تلفن/,
    /کفش|لباس|پوشاک|مانتو/,
    /پزشک|درمان|بیمه|دارو|دکتر|بیمارستان/,
    /دوره|کتاب|کلاس|شهریه|دانشگاه/,
    /هتل|سفر|سینما|تفریح|کنسرت/,
  ],
  income: [/حقوق|دستمزد/, /فروش|فروختم/, /پاداش|عیدی/, /پروژه|فریلنس/, /هدیه/],
}

export const digits = (s) => String(s).replace(/[۰-۹٠-٩]/g, c => String(c.charCodeAt(0) & 15))
export const normalize = s => digits(s).replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
  .replace(/[\u064b-\u065f\u200e\u200f]/g, '').replace(/[\u200c\s]+/g, ' ').trim().toLowerCase()
const formatter = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 })
export const fa = n => formatter.format(n)
export const money = amount => fa(amount / 10)
export const id = () => crypto.randomUUID()
const pad = n => String(n).padStart(2, '0')
const months = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند']
const tehran = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tehran', dateStyle: 'short' })
export const today = (offset = 0) => tehran.format(new Date(Date.now() + offset * 86400000))
export function jalali(date) {
  const { jy, jm, jd } = calendar.toJalaali(...date.split('-').map(Number))
  return `${jy}/${pad(jm)}/${pad(jd)}`
}
export const monthOf = date => jalali(date).slice(0, 7).replace('/', '-')
export function monthName(month) {
  const [y, m] = month.split('-').map(Number)
  return months[m - 1] + ' ' + String(y).replace(/\d/g, n => '۰۱۲۳۴۵۶۷۸۹'[n])
}
export function shiftMonth(month, offset) {
  const [year, m] = month.split('-').map(Number)
  const count = year * 12 + m - 1 + offset
  return Math.floor(count / 12) + '-' + pad(count % 12 + 1)
}
export function shortDate(date) {
  const [, m, d] = jalali(date).split('/').map(Number)
  return fa(d) + ' ' + months[m - 1]
}
export function parseDate(value) {
  const match = digits(value).trim().match(/^(\d{4})[./-]?(\d{1,2})[./-]?(\d{1,2})(?:[T\s]|$)/)
  if (!match) return null
  let [, y, m, d] = match.map(Number)
  if (y >= 1300 && y <= 1550 && calendar.isValidJalaaliDate(y, m, d)) {
    ;({ gy: y, gm: m, gd: d } = calendar.toGregorian(y, m, d))
  }
  if (y < 1921 || y > 2170) return null
  const iso = `${y}-${pad(m)}-${pad(d)}`
  const test = new Date(iso + 'T12:00:00Z')
  return !isNaN(test) && test.toISOString().startsWith(iso) ? iso : null
}

// Keep multipliers and all persisted sums in rials. One decimal toman is one rial.
export function parseMoney(value, unit = 'toman') {
  const s = digits(value).trim().replace('٫', '.')
  if (!/^(?:\d+|\d{1,3}(?:[,٬، ]\d{3})+)(?:\.\d+)?$/.test(s)) return null
  const [whole, fraction = ''] = s.replace(/[,٬، ]/g, '').split('.')
  if (fraction.slice(unit === 'rial' ? 0 : 1).replace(/0/g, '')) return null
  const amount = unit === 'rial' ? Number(whole) : Number(whole) * 10 + Number(fraction[0] || 0)
  return Number.isSafeInteger(amount) && amount <= 999999999999999 ? amount : null
}

const small = {
  صفر:0, یک:1, یه:1, دو:2, سه:3, چهار:4, چار:4, پنج:5, شش:6, شیش:6, هفت:7, هشت:8, نه:9,
  ده:10, یازده:11, دوازده:12, سیزده:13, چهارده:14, پانزده:15, پونزده:15, شانزده:16,
  هفده:17, هجده:18, نوزده:19, بیست:20, سی:30, چهل:40, پنجاه:50, شصت:60, هفتاد:70, هشتاد:80, نود:90,
  صد:100, یکصد:100, دویست:200, دیویست:200, سیصد:300, چهارصد:400, پانصد:500, پونصد:500,
  ششصد:600, شیشصد:600, هفتصد:700, هشتصد:800, نهصد:900, نیم:0.5,
}
const scale = {هزار:1000, هزارتا:1000, هزاری:1000, میلیون:1e6, ملیون:1e6, میلیارد:1e9}

function spokenAmount(text) {
  const tokens = text.replace(/(\d)[,٬،](?=\d{3})/g, '$1').replace('٫','.')
    .replace(/(بیست|سی|چهل|پنجاه|شصت|هفتاد|هشتاد|نود|صد|دویست|سیصد)و(?= |یک|دو|سه|چهار|پنج|شش|هفت|هشت|نه)/g, '$1 و ')
    .replace(/(صد|دویست|سیصد|پانصد|پنجاه|هفتاد|هشتاد)هزار/g,'$1 هزار')
    .replace(/(هزار|میلیون|میلیارد)(تومان|تومن)/g, '$1 $2')
    .match(/\d+(?:\.\d+)?|\p{L}+/gu) || []
  const groups = []
  for (let i = 0; i < tokens.length; i++) {
    const start = i
    let sum = 0, group = 0, lastScale = 1, hasNumber = false
    for (; i < tokens.length; i++) {
      const word = tokens[i]
      if (word === 'و' && hasNumber) continue
      if (Object.hasOwn(scale, word)) {
        if (!group || (sum && scale[word] >= lastScale)) break
        lastScale = scale[word]
        sum += group * lastScale
        group = 0
      } else if (Object.hasOwn(small, word) || /^\d/.test(word)) {
        group += small[word] ?? Number(word)
      } else break
      hasNumber = true
    }
    if (!hasNumber || (tokens[start] === 'یه' && lastScale === 1)) continue
    if (lastScale > 1 && group === 0.5) group *= lastScale
    let value = sum + group
    const unit = tokens[i]
    const currency = ['تومن','تومان','ریال'].includes(unit)
    // In colloquial speech a bare number before «تومن» often omits the scale.
    let assumed = ''
    if (unit === 'تومن' && lastScale === 1 && value < 1000) {
      const salary = /حقوق|دستمزد/.test(text)
      value *= salary ? 1e6 : 1000
      assumed = salary ? 'میلیون تومان' : 'هزار تومان'
    }
    const rials = value * (unit === 'ریال' ? 1 : 10)
    if (!currency && lastScale === 1 && value < 1000) continue
    if (rials > 0 && Number.isSafeInteger(rials)) groups.push({amount:rials, assumed, explicit:currency || lastScale > 1})
  }
  if (groups.length > 1) return {ambiguous: true}
  return groups[0] || {}
}

export function classify(input, forcedType) {
  const text = normalize(input)
  const isDebit = /پرداخت کردم|خرج کردم|خریدم|برداشت|واریز کردم|[ ]دادم/.test(text)
  const income = /حقوق|درآمد|پاداش|فروختم|فروش |واریز شد|واریزی|به حسابم|دستمزد|دریافت کردم|عیدی|پول گرفتم|پروژه.*گرفتم|هدیه گرفتم|برام واریز/.test(text)
  const type = forcedType || (!isDebit && income ? 'income' : 'expense')
  const index = keywords[type].findIndex(re => re.test(text))
  return {type, category: categories[type].at(index)}
}

export function parseSpeech(input) {
  const text = normalize(input)
  const {type, category} = classify(text)
  const written = text.match(/\d{4}[/-]\d{1,2}[/-]\d{1,2}/)?.[0]
  const date = (written && parseDate(written)) || today(/پریروز|پری روز/.test(text) ? -2 : /دیروز/.test(text) ? -1 : 0)
  const {amount, assumed, ambiguous} = spokenAmount(written ? text.replace(written, '') : text)
  const warning = assumed ? 'مبلغ رو به ' + assumed + ' حساب کردم. عدد رو بررسی کن.'
    : ambiguous ? 'چند مبلغ شنیدم. مبلغ این تراکنش رو وارد کن.' : !amount ? 'مبلغ مشخص نیست. عدد رو به تومان وارد کن.' : ''
  return {type, category, amount, date, warning, title: category.startsWith('سایر') ? input.slice(0, 100) : category}
}

export const sum = rows => rows.reduce((total, r) => total + r.amount, 0)
export const inMonth = (rows, month) => rows.filter(r => monthOf(r.date) === month)
export function summarize(rows) {
  const income = sum(rows.filter(r => r.type === 'income'))
  const expenses = rows.filter(r => r.type === 'expense')
  const expense = sum(expenses)
  const byCategory = new Map()
  for (const r of expenses) byCategory.set(r.category, (byCategory.get(r.category) || 0) + r.amount)
  const breakdown = [...byCategory].sort((a,b) => b[1] - a[1])
  return {income, expense, balance: income - expense, breakdown, byCategory}
}

export function health(summary, budgets) {
  if (!summary.income) return null
  const rate = Math.max(0, summary.balance / summary.income)
  const within = budgets.filter(b => (summary.byCategory.get(b.category) || 0) <= b.amount).length
  const saving = Math.min(1, rate / 0.2)
  return Math.round(100 * (budgets.length ? 0.7 * saving + 0.3 * within / budgets.length : saving))
}

export function answer(input, transactions, selected) {
  const text = normalize(input)
  if (!/چقدر|چقد|چند|کجا|چی شد|چیه|بیشتر|[؟?]/.test(text)) return null
  const month = /ماه (پیش|قبل|گذشته)/.test(text) ? shiftMonth(monthOf(today()), -1) : /این ماه/.test(text) ? monthOf(today()) : selected
  const day = /امروز/.test(text) ? today() : /دیروز/.test(text) ? today(-1) : null
  const rows = day ? transactions.filter(t => t.date === day) : inMonth(transactions, month)
  const scope = day ? shortDate(day) : monthName(month)
  const s = summarize(rows)
  if (!rows.length) return 'برای ' + scope + ' تراکنشی ثبت نکردی.'
  if (/کجا|بیشتر/.test(text)) {
    const item = s.breakdown[0]
    return item ? `بیشترین خرج ${scope} برای «${item[0]}» بوده، ${money(item[1])} تومان.` : 'برای این بازه هزینه‌ای ثبت نکردی.'
  }
  const category = classify(text, 'expense').category
  const [label, value] = /مانده|مونده|پس انداز|باقی/.test(text) ? ['خالص دخل‌وخرج', s.balance]
    : /درآمد|گرفتم|حقوق/.test(text) && !/خرج/.test(text) ? ['کل درآمد', s.income]
    : category.startsWith('سایر') ? ['کل هزینه‌های', s.expense] : ['هزینهٔ «' + category + '» در', s.byCategory.get(category) || 0]
  return `${label} ${scope} برابر با ${money(value)} تومانه.`
}
