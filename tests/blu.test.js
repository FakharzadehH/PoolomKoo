import {test} from 'node:test'
import assert from 'node:assert/strict'
import {detect,preview} from '../src/blu.js'

const rows = [
  ['گردش حساب آزمایشی'],['تاریخ','زمان','شرح تراکنش','مبلغ برداشت (ریال)','مبلغ واريز (ريال)','مانده','شماره پیگیری'],
  ['۱۴۰۵/۱۰/۰۵','08:20','اسنپ','۱٬۵۰۰٬۰۰۰','۰','۱٬۰۰۰٬۰۰۰',76],
  ['۱۴۰۵/۱۰/۰۵','08:20','اسنپ','۱٬۵۰۰٬۰۰۰','۰','۱٬۰۰۰٬۰۰۰',76],
  ['۱۴۰۵/۱۰/۰۵','08:20','اسنپ','۱٬۵۰۰٬۰۰۰','۰','۱٬۰۰۰٬۰۰۰',77],
  ['۱۴۰۵/۱۰/۰۶','08:20','حقوق',0,350000000,0,78],
  ['۱۴۰۵/۱۰/۰۶','08:20','خطا',20,40],
  ['','', 'جمع',0,500000000],
]
test('handles metadata, split columns, literal zero and references', () => {
  const settings = detect(rows)
  assert.equal(settings.line,1)
  assert.equal(settings.unit,'rial')
  const result = preview(rows,settings,[])
  assert.equal(result.skipped,2)
  assert.equal(result.duplicates,1)
  const items = result.rows.map(r => r.record)
  assert.equal(items.length,3)
  assert.equal(items[0].amount,1500000)
  assert.equal(items[0].date,'2026-12-26')
  assert.equal(items[0].type,'expense')
  assert.equal(items[2].type,'income')
  assert.equal(items[2].category,'حقوق')
  assert.equal(preview(rows,settings,items).rows.length,0)
  assert.equal(preview(rows,settings,[{...items[0],source:'voice',bankKey:null}]).rows[0].possibleMatch,true)
})

test('single amount needs explicit unit and sign convention', () => {
  const data = [['date','description','amount'],['2026-01-21','coffee','(2,002)'],['2026-01-21','salary','1,000,000']]
  const settings = detect(data)
  assert.equal(preview(data,settings,[]),null)
  settings.unit='toman'
  assert.equal(preview(data,settings,[]).skipped,2)
  settings.sign='negative'
  const result = preview(data,settings,[])
  assert.equal(result.rows[0].record.amount,20020)
  assert.equal(result.rows[0].record.type,'expense')
  assert.equal(result.rows[1].record.type,'income')
})

test('the same purchased item at two different times can be imported twice', () => {
  const data = [['تاریخ و ساعت','مبلغ (تومان)','شرح','نوع تراکنش'],['۱۴۰۵/۱۰/۰۵ ۰۸:۲۱','۳۰۰۰۰','قهوه','برداشت'],['۱۴۰۵/۱۰/۰۵ ۰۹:۴۷','۳۰۰۰۰','قهوه','برداشت']]
  assert.equal(preview(data,detect(data),[]).rows.length,2)
})

test('identical rows without a reference keep separate occurrence keys', () => {
  const data = [['date','amount (تومان)','description','type'],['2026-01-21',30000,'coffee','expense'],['2026-01-21',30000,'coffee','expense']]
  const result = preview(data,detect(data),[])
  assert.equal(result.rows.length,2)
  assert.notEqual(result.rows[0].record.bankKey,result.rows[1].record.bankKey)
})

test('marks statement entries matching a live Blu alert for review', () => {
  const table = [['date','amount (ریال)','description','type'],['2026-12-26',1500000,'coffee','expense']]
  const alert = {date:'2026-12-26',source:'blu-alert',type:'expense',amount:1500000,bankKey:'alert:example'}
  assert.equal(preview(table,detect(table),[alert]).rows[0].possibleMatch,true)
})
