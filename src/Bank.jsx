import React, { useMemo, useState } from 'react'
import { ArrowUpLeft, Check, Download, FileSpreadsheet, Files, Landmark, LoaderCircle, ShieldCheck, Upload } from 'lucide-react'
import { fields, detect, preview } from './blu'
import { request } from './api'
import { BluConnection } from './LiveBlu'
import { fa, id, jalali, money, sum } from './finance'

function Review({table, ledger, settings, change, onImport, busy, cancel}) {
  const [excluded, setExcluded] = useState(new Set())
  const [included, setIncluded] = useState(new Set())
  const [limit, setLimit] = useState(50)
  const result = useMemo(() => preview(table, settings, ledger.transactions), [settings, ledger, table])
  const selected = ({record, possibleMatch}) => possibleMatch ? included.has(record.bankKey) : !excluded.has(record.bankKey)
  const picked = (result?.rows || []).filter(selected).map(r => r.record)
  const total = type => money(sum(picked.filter(row => row.type === type)))
  const {columns, line, unit, sign} = settings
  function set(key,value) {
    const next = {...columns}
    if (value === '') delete next[key]
    else next[key] = Number(value)
    change({...settings, columns: next})
  }
  function toggle({record,possibleMatch}) {
    const next = new Set(possibleMatch ? included : excluded)
    if (next.has(record.bankKey)) next.delete(record.bankKey)
    else next.add(record.bankKey)
    if (possibleMatch) setIncluded(next)
    else setExcluded(next)
  }
  return <section className="panel stack">
    <div className="row"><h2>بررسی صورتحساب</h2><button className="plain" onClick={cancel}>انصراف</button></div>
    <div className="pair">
      <label>ردیف عنوان ستون‌ها<select value={line} onChange={e => change({...detect([table[e.target.value]]), line:+e.target.value})}>
        {table.slice(0,40).map((cells,i) => <option key={i} value={i}>{fa(i+1)}. {cells.filter(Boolean).join('، ').slice(0,60)}</option>)}
      </select></label>
      <label>واحد پول در فایل<select value={unit} onChange={e => change({...settings, unit:e.target.value})}>
        <option value="">واحد رو انتخاب کن</option><option value="rial">ریال</option><option value="toman">تومان</option>
      </select></label>
    </div>
    <details><summary>تنظیم ستون‌ها</summary><div className="pair settings">{Object.entries(fields).map(([key,title]) => <label key={key}>{title}
      <select value={columns[key] ?? ''} onChange={e => set(key, e.target.value)}><option value="">انتخاب نشده</option>
        {table[line].map((c,i) => <option key={i} value={i}>{fa(i+1)}. {c || 'بدون عنوان'}</option>)}</select></label>)}</div></details>
    {columns.debit == null && columns.credit == null && <label>تشخیص واریز و برداشت<select value={sign || ''} onChange={e => change({...settings, sign:e.target.value})}>
      <option value="">فقط از ستون نوع تراکنش</option><option value="negative">منفی برداشت، مثبت واریز</option><option value="positive">مثبت برداشت، منفی واریز</option>
    </select></label>}
    {!result ? <p className="warning">واحد پول، تاریخ و ستون مبلغ یا برداشت و واریز رو مشخص کن. هر ستون رو فقط یک بار انتخاب کن.</p> : <>
      <p className="muted">{fa(result.duplicates)} ردیف تکراری کنار گذاشته شد. {fa(result.skipped)} ردیف تاریخ، مبلغ یا نوع مشخصی نداشت.</p>
      {result.rows.some(r => r.possibleMatch) && <p className="warning">ردیف‌هایی که تاریخ، مبلغ و نوعشون با یکی از تراکنش‌های دفتر یکیه، فعلاً انتخاب نشدن.</p>}
      <div className="review-list">{result.rows.slice(0,limit).map(r => {
        const t = r.record
        return <label className="review-row" key={t.bankKey}><input type="checkbox" checked={selected(r)} onChange={() => toggle(r)}/>
          <span>{t.title}<small>{jalali(t.date)} {t.note} {r.possibleMatch && '· احتمال تکرار'}</small></span>
          <b className={t.type}>{t.type === 'income' ? 'واریز' : 'برداشت'} {money(t.amount)} تومان</b></label>
      })}</div>
      {limit < result.rows.length && <button className="plain" onClick={() => setLimit(limit + 100)}>نمایش بیشتر</button>}
      <div className="row totals"><span>واریز {total('income')} تومان</span><span>برداشت {total('expense')} تومان</span></div>
      <button className="button primary" disabled={!picked.length || busy} onClick={() => onImport(picked.map(t => ({...t,id:id()})))}><Check/>ثبت {fa(picked.length)} تراکنش انتخابی</button>
    </>}
  </section>
}

export default function Bank({ledger, save, busy, feed}) {
  const [table,setTable] = useState(null)
  const [settings,setSettings] = useState(null)
  const [backup,setBackup] = useState(null)
  const [error,setError] = useState('')
  const [loading,setLoading] = useState(false)
  const [drag,setDrag] = useState(false)
  async function load(file) {
    if (!file || loading || busy) return
    setError(''); setLoading(true); setTable(null)
    try {
      const extension = file.name.split('.').pop().toLowerCase()
      if (!['csv','xlsx','xls'].includes(extension) || file.size > 12 * 1024**2) throw new Error('فایل اکسل یا CSV تا ۱۲ مگابایت انتخاب کن.')
      const rows = await request('statement/'+extension, file)
      if (rows.length < 2) throw new Error('برگهٔ اول فایل باید عنوان ستون‌ها و حداقل یک ردیف تراکنش داشته باشه.')
      setTable(rows); setSettings(detect(rows))
    } catch (e) {setError(e.message)}
    finally {setLoading(false)}
  }
  async function importRows(rows) {
    if (await save({transactions: [...rows,...ledger.transactions]}, fa(rows.length)+' تراکنش به دفتر اضافه شد.')) setTable(null)
  }
  function download() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([JSON.stringify({poolomkoo:1,ledger})], {type:'application/json'}))
    link.download = 'PoolomKoo-backup.json'; link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 5000)
  }
  async function chooseBackup(file) {
    if (!file) return
    setError('');setBackup(null)
    try {
      if (file.size > 12 * 1024**2) throw new Error()
      const parsed = JSON.parse(await file.text())
      if (parsed.poolomkoo !== 1 || !['transactions','budgets','goals'].every(k => Array.isArray(parsed.ledger[k]))) throw new Error()
      setBackup({book:parsed.ledger, revision:ledger.revision})
    } catch {setError('فایل پشتیبان پولم‌کو معتبر نیست.')}
  }
  return <div className="stack">
    {error && <p className="error" role="alert">{error}</p>}
    {!table && <BluConnection feed={feed}/>}
    {!table ? <section className="panel stack">
      <div className="row"><h2><Landmark/> صورتحساب بلوبانک</h2><small>ورود با فایل</small></div>
      <p className="muted">در صفحهٔ خانهٔ بلو، کنار ذره‌بین روی «صورتحساب» بزن. بازه رو انتخاب کن و فایل اکسل بگیر.</p>
      <label className={'drop '+(drag ? 'drag' : '')} onDragOver={e => {e.preventDefault();setDrag(true)}} onDragLeave={() => setDrag(false)} onDrop={e => {e.preventDefault();setDrag(false);load(e.dataTransfer.files[0])}}>
        {loading ? <LoaderCircle className="spin"/> : <Upload/>}<b>{loading ? 'در حال خواندن فایل…' : 'فایل صورتحساب رو انتخاب کن یا اینجا رها کن'}</b><small>Excel یا CSV تا ۱۲ مگابایت</small>
        <input type="file" accept=".xlsx,.xls,.csv" disabled={loading || busy} onChange={e => {load(e.target.files[0]);e.target.value=''}}/>
      </label>
      <details><summary>می‌تونم حساب بلو رو مستقیم وصل کنم؟</summary>
        <p>بلو خدمات بانکداری باز رو برای کسب‌وکارها معرفی کرده. دسترسی مستقیم به گردش حساب شخصی تأیید نشده. پولم‌کو به حساب بانکی‌ات وصل نیست و رمز نمی‌خواد.</p>
        <div className="inline"><a className="plain" target="_blank" rel="noreferrer" href="https://blubank.com/blog/account-statement/">راهنمای بلو <ArrowUpLeft/></a>
          <a className="plain" target="_blank" rel="noreferrer" href="https://blubank.com/commercial-cooperation">بانکداری باز بلو <ArrowUpLeft/></a></div>
      </details>
    </section> : <Review key={JSON.stringify(settings)} table={table} settings={settings} change={setSettings} ledger={ledger} busy={busy} onImport={importRows} cancel={() => setTable(null)}/>}
    <section className="panel stack"><h2><Files/> خروجی و پشتیبان</h2>
      <p className="muted">خروجی اکسل برای مرور حساب‌هاست. فایل پشتیبان همهٔ اطلاعات دفتر رو برمی‌گردونه. هر دو فایل بدون رمز هستن.</p>
      <div className="inline wrap-actions"><a className="button" download href="/api/export.xlsx"><FileSpreadsheet/>خروجی اکسل</a>
        <button className="button" onClick={download}><Download/>دریافت پشتیبان</button>
        <label className="button upload-link"><Upload/>بازیابی پشتیبان<input type="file" accept=".json" onChange={e => {chooseBackup(e.target.files[0]);e.target.value=''}}/></label></div>
      {backup && <div className="notice stack"><p>با بازیابی، دفتر فعلی با {fa(backup.book.transactions.length)} تراکنش، {fa(backup.book.budgets.length)} بودجه و {fa(backup.book.goals.length)} صندوق این فایل جایگزین می‌شه. قبلش یه پشتیبان از دفتر فعلی بگیر.</p>
        {ledger.revision !== backup.revision && <p className="warning">دفتر تغییر کرده. قبل از جایگزینی، تراکنش‌های جدید رو بررسی کن و دوباره فایل رو انتخاب کن.</p>}
      <div className="row"><button className="button danger" disabled={busy || ledger.revision !== backup.revision} onClick={async () => {if (await save(backup.book, 'دفتر بازیابی شد.')) {setBackup(null);setTable(null)}}}>جایگزینی دفتر</button><button className="plain" onClick={() => setBackup(null)}>انصراف</button></div></div>}
    </section>
    <section className="panel stack"><h2><ShieldCheck/> حریم خصوصی</h2><p className="muted">دفترت روی سرور شخصی‌ات ذخیره می‌شه. صدا و فایل صورتحساب برای پردازش به همین سرور می‌رن. ورود فایل با تأیید خودته. برای اعلان‌های بلو می‌تونی ثبت خودکار رو موقع اتصال انتخاب کنی.</p></section>
  </div>
}
