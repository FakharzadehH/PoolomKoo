import { normalize, parseMoney, parseDate, classify } from './finance.js'

export const fields = {
  date: 'تاریخ', title: 'شرح', debit: 'برداشت', credit: 'واریز', amount: 'مبلغ',
  direction: 'نوع تراکنش', time: 'ساعت', ref: 'شماره پیگیری',
}
const patterns = {
  date: /تاریخ|^date|postedat/,
  title: /شرح|توضیح|بابت|عنوان|شرح عملیات|پذیرنده|description|title|detail|merchant/,
  debit: /برداشت|بدهکار|debit|withdrawal/,
  credit: /واریز|بستانکار|credit|deposit/,
  direction: /نوع|ماهیت|direction|type/,
  ref: /پیگیری|مرجع|شناسه تراکنش|reference|transactionid/,
  time: /ساعت|^زمان|^time/,
  amount: /^مبلغ|^amount|^مقدار/,
}
export function detect(table) {
  let best = {line: 0, columns: {}, unit: '', score: -1}
  table.slice(0, 40).forEach((row, line) => {
    const columns = {}
    row.forEach((v, i) => {
      const name = normalize(v)
      if (/موجودی|مانده|balance/.test(name)) return
      const key = Object.keys(patterns).find(k => patterns[k].test(name))
      if (key && columns[key] == null) columns[key] = i
    })
    const score = Object.keys(columns).length + (columns.date != null ? 3 : 0)
    const header = normalize(row.join(' '))
    const unit = /تومان|تومن|irt/.test(header) ? 'toman' : /ریال|irr/.test(header) ? 'rial' : ''
    if (score > best.score) best = {line, columns, unit, score}
  })
  return best
}

function signed(value, unit) {
  const s = normalize(value).replace(/ریال|تومان|تومن|irr|irt/g, '').replace(/−/g, '-').trim()
  if (!s || s === '-') return 0
  const negative = s.startsWith('-') || s.endsWith('-') || /^\(.*\)$/.test(s)
  const n = parseMoney(s.replace(/^[+(-]|[-)]$/g, '').trim(), unit)
  return n === null ? null : negative ? -n : n
}

function readRow(row, settings) {
  const {columns, unit, sign} = settings
  const field = key => String(row[columns[key]] ?? '').trim()
  const date = parseDate(field('date'))
  const title = field('title').slice(0, 180) || 'تراکنش بلو'
  if (!date) return null
  let type, amount
  if (columns.debit != null || columns.credit != null) {
    const debit = signed(field('debit'), unit)
    const credit = signed(field('credit'), unit)
    if (debit == null || credit == null || !!debit === !!credit) return null
    type = credit ? 'income' : 'expense'
    amount = Math.abs(debit || credit)
  } else {
    const value = signed(field('amount'), unit)
    if (!value) return null
    const direction = normalize(field('direction'))
    if (/برداشت|بدهکار|خرید|هزینه|پرداخت|debit|expense|withdrawal/.test(direction)) type = 'expense'
    else if (/بستانکار|واریز|درآمد|دریافت|credit|income|deposit/.test(direction)) type = 'income'
    else if (sign === 'negative') type = value < 0 ? 'expense' : 'income'
    else if (sign === 'positive') type = value < 0 ? 'income' : 'expense'
    else return null
    amount = Math.abs(value)
  }
  const dateText = normalize(field('date'))
  const time = normalize(field('time') || dateText.match(/\d{1,2}:\d{2}(?::\d{2})?/)?.[0] || '').slice(0, 20)
  const ref = normalize(field('ref')).slice(0, 90)
  const bankKey = JSON.stringify([date, type, amount, ref || time, ref ? '' : normalize(title)])
  return {date, type, amount, title, source:'blu', bankKey, weakKey: !ref && !time,
    category:classify(title, type).category, note:time}
}

const signature = r => [r.date, r.type, r.amount].join('_')
export function preview(table, settings, transactions) {
  const {columns, line, unit} = settings
  const used = Object.values(columns)
  if (!unit || new Set(used).size !== used.length || columns.date == null ||
      [columns.amount, columns.debit, columns.credit].every(x => x == null)) return null
  const known = new Set(transactions.map(t => t.bankKey).filter(Boolean))
  const otherSources = new Set(transactions.filter(t => t.source !== 'blu').map(signature))
  const weakOccurrences = new Map()
  const rows = []
  let skipped = 0, duplicates = 0
  for (const cells of table.slice(line + 1)) {
    const record = readRow(cells, settings)
    if (!record) { skipped++; continue }
    if (record.weakKey) {
      const occurrence = weakOccurrences.get(record.bankKey) || 0
      weakOccurrences.set(record.bankKey, occurrence + 1)
      if (occurrence > 0) record.bankKey = JSON.stringify([record.bankKey, occurrence])
    }
    delete record.weakKey
    if (known.has(record.bankKey)) { duplicates++; continue }
    known.add(record.bankKey)
    rows.push({record, possibleMatch: otherSources.has(signature(record))})
  }
  return {rows, skipped, duplicates}
}
