import test from 'node:test'
import assert from 'node:assert/strict'
import { answer, monthOf, today, jalali, parseDate, parseSpeech, shiftMonth, parseMoney, summarize, health, inMonth } from '../src/finance.js'

const samples = [
  ['امروز برای خرید موادغذای ۵ میلیون تومان خرج کردم.',5000000,'expense','خوراک و خرید روزانه'],
  ['سی و پنج میلیون حقوق گرفتم',35000000,'income','حقوق'],
  ['سیو پنج میلیون تومان حقوق گرفتم',35000000,'income','حقوق'],
  ['۳۵ میلیون حقوق اومد به حسابم',35000000,'income','حقوق'],
  ['امروز ۲۸۰ هزار تومان برای تاکسی دادم',280000,'expense','رفت‌وآمد'],
  ['دویست و پنجاه هزار تومن اسنپ دادم',250000,'expense','رفت‌وآمد'],
  ['دیروز ٢٥٠٬٠٠٠ تومان برای قهوه دادم',250000,'expense','کافه و رستوران'],
  ['پریروز سه میلیون و چهارصد و سی و دو هزار تومان اجاره دادم',3432000,'expense','خانه'],
  ['یک و نیم میلیون تومان اینترنت',1500000,'expense','قبض و اینترنت'],
  ['یه میلیون و نیم بابت یه کتاب دادم',1500000,'expense','آموزش'],
  ['پاداش ۲٫۵ میلیون تومانی دریافت کردم',2500000,'income','پاداش'],
  ['۱,۵۰۰,۰۰۰ ریال بنزین زدم',150000,'expense','رفت‌وآمد'],
  ['از اسنپ فود ۳۰۰ هزار تومان غذا گرفتم',300000,'expense','کافه و رستوران'],
  ['۱۴۰۵/۰۱/۲۱ دو میلیون برای دارو پرداخت کردم',2000000,'expense','درمان'],
]
for (const [sentence,tomans,type,category] of samples) test(sentence, () => {
  const parsed = parseSpeech(sentence)
  assert.equal(parsed.amount, tomans * 10)
  assert.equal(parsed.type, type)
  assert.equal(parsed.category, category)
})

test('flags conversational shorthand without changing literal tomans', () => {
  assert.equal(parseSpeech('سی تومن حقوق گرفتم').amount, 300000000)
  assert.equal(parseSpeech('دویست تومن بنزین زدم').amount, 2000000)
  assert.ok(parseSpeech('۲۵۰ تومن اسنپ دادم').warning)
  assert.equal(parseSpeech('۲۰۰ تومان بنزین زدم').amount, 2000)
})

test('unclear amounts require manual input', () => {
  for (const text of ['دیروز قهوه خریدم','هزار تومان برای تاکسی','یه قهوه خریدم','۱۰ هزار تومن تاکسی و ۲۰ هزار تومن قهوه']) {
    assert.equal(parseSpeech(text).amount,undefined,text)
    assert.ok(parseSpeech(text).warning)
  }
})

test('money is exact to the rial', () => {
  assert.equal(parseMoney('۱٬۴۵۶٫۱'),14561)
  assert.equal(parseMoney('٠'),0)
  assert.equal(parseMoney('1,001','rial'),1001)
  for (const input of ['4.23', '۵تومان', '-1', '1,22,22', '1e10', '', '9007199254740992']) assert.equal(parseMoney(input), null)
})

test('dates respect Tehran, leap years and Persian month boundaries', () => {
  assert.equal(parseSpeech('دیروز دویست هزار تومان قهوه خریدم').date, today(-1))
  assert.equal(parseSpeech('پریروز قهوه خریدم').date, today(-2))
  assert.equal(parseDate('۱۴۰۳/۱۲/۳۰'), '2025-03-20')
  assert.equal(parseDate('۱۴۰۴/۱۲/۳۰'), null)
  assert.equal(parseDate('2026-02-31'), null)
  assert.equal(parseDate('14041005'),parseDate('1404/10/05'))
  assert.equal(jalali(parseSpeech('۱۴۰۵/۰۱/۲۱ دو میلیون خرج کردم').date), '1405/01/21')
  assert.equal(shiftMonth('1405-01',-1),'1404-12')
  assert.equal(shiftMonth('1404-12',1),'1405-01')
  assert.equal(monthOf('2025-03-21'), '1404-01')
})

test('questions and the visual report use the same ledger', () => {
  const rows = [parseSpeech('امروز صد هزار تومن برای تاکسی دادم'),parseSpeech('امروز دویست هزار تومان قهوه خریدم'),parseSpeech('امروز یک میلیون حقوق گرفتم')]
  const month = monthOf(today())
  assert.ok(answer('امروز چقدر خرج کردم؟',rows,month).includes('۳۰۰٬۰۰۰'))
  assert.ok(answer('این ماه چقدر خرج تاکسی کردم؟',rows,month).includes('۱۰۰٬۰۰۰'))
  assert.equal(answer('امروز پنج میلیون خرج کردم',rows,month),null)
  const result = summarize(inMonth(rows,month))
  assert.equal(result.balance,7000000)
  assert.equal(health(result,[]),100)
  assert.equal(health(result,[{category:'رفت‌وآمد',amount:500000}]),70)
  assert.equal(health(summarize([]),[]),null)
})
