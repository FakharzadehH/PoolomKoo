import React, { useCallback, useEffect, useRef, useState } from 'react'
import { BellRing, Check, Copy, Download, Radio, Smartphone, Unplug, X } from 'lucide-react'
import { request } from './api'
import { fa, jalali, money } from './finance'

const dateTime = new Intl.DateTimeFormat('fa-IR', {timeZone:'Asia/Tehran', month:'long', day:'numeric', hour:'2-digit', minute:'2-digit'})
const names = {ios:'آیفون', android:'اندروید'}

// A small status response keeps an open tab current, even after sleep or switching networks.
export function useBlu(ledger, setLedger, notify) {
  const [status, setStatus] = useState(null)
  const [offline, setOffline] = useState(false)
  const [serial, setSerial] = useState(0)
  const refresh = useCallback(() => setSerial(s => s + 1), [])
  useEffect(() => {
    const revision = ledger?.revision
    if (revision == null) return
    let stopped = false, timer, running = false
    async function poll() {
      if (stopped || document.hidden || running) return
      running = true
      clearTimeout(timer)
      try {
        const next = await request('blu/status')
        if (stopped) return
        if (next.revision > revision) {
          const fresh = await request('ledger')
          if (stopped) return
          setLedger(old => old.revision < fresh.revision ? fresh : old)
          const existing = new Set(ledger.transactions.map(t => t.id))
          if (fresh.transactions.some(t => t.source === 'blu-alert' && !existing.has(t.id))) {
            notify('تراکنش جدید بلو به دفتر اضافه شد.')
          }
        }
        setStatus(next)
        setOffline(false)
      } catch {
        if (!stopped) setOffline(true)
      } finally {
        running = false
        if (!stopped && !document.hidden) timer = setTimeout(poll, 3000)
      }
    }
    poll()
    document.addEventListener('visibilitychange', poll)
    window.addEventListener('online', poll)
    return () => {
      stopped = true
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', poll)
      window.removeEventListener('online', poll)
    }
  }, [ledger, serial, setLedger, notify])
  return {status, offline, refresh}
}

function CopyField({label, value, secret=false}) {
  const [hint, setHint] = useState('')
  const [reveal, setReveal] = useState(false)
  const ref = useRef(null)
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setHint('کپی شد')
    } catch {
      ref.current.select()
      setHint('متن رو کپی کن')
    }
  }
  return <div className="blu-field">
    <label>{label}<input autoComplete="off" spellCheck={false} ref={ref} dir="ltr" type={secret && !reveal ? 'password' : 'text'} readOnly value={value} onFocus={e => e.target.select()}/></label>
    {secret && <button className="plain" aria-pressed={reveal} onClick={() => setReveal(!reveal)}>{reveal ? 'پنهان' : 'نمایش'}</button>}
    <button className="button" onClick={copy} aria-label={'کپی '+label}><Copy/>{hint || 'کپی'}</button>
  </div>
}

function Steps({platform, available}) {
  const ios = platform === 'ios'
  return <div className="blu-steps">
    {available ? <a className="plain" download href={'/api/blu/download/'+platform}><Download/>{ios ? 'دریافت میان‌بر آیفون' : 'دریافت برنامهٔ اندروید (APK)'}</a>
      : <p className="warning">فایل نصب این گوشی روی سرور نیست. راهنمای ساخت رو در پوشهٔ phone ببین.</p>}
    {ios ? <ol>
      <li>در پروفایل بلو، از «اطلاع‌رسانی» برای تراکنش‌ها «پیامک» رو انتخاب کن.</li>
      <li>میان‌بر رو در Shortcuts باز کن و نشانی و کلید رو وارد کن. یک بار بدون ورودی اجراش کن تا ارتباط رو امتحان کنه.</li>
      <li>کلید داخل میان‌بر ذخیره می‌شه. بعد از راه‌اندازی، میان‌بر رو با کسی به اشتراک نذار.</li>
      <li>در <bdi>Automation → Message</bdi> فرستندهٔ پیامک‌های بلو رو انتخاب کن. در <bdi>Message Contains</bdi> بنویس «حساب شما» و <bdi>Run Immediately</bdi> رو بزن.</li>
      <li>با <bdi>Run Shortcut</bdi> میان‌بر <bdi>PoolomKoo</bdi> رو اجرا کن. برای ورودی، متن پیام (<bdi>Shortcut Input → Content</bdi>) رو انتخاب کن.</li>
    </ol> : <ol>
      <li>در پروفایل بلو، از «اطلاع‌رسانی» برای تراکنش‌ها «نوتیفیکیشن» رو انتخاب کن.</li>
      <li>برنامهٔ «اعلان بلو برای پولم‌کو» رو روی گوشی نصب کن. نشانی و کلید رو وارد کن و اتصال رو آزمایش کن.</li>
      <li>برای دریافت خودکار، دسترسی اعلان‌ها رو در اندروید تأیید کن و در برنامه ارسال رو روشن کن. دسترسی اندروید همهٔ اعلان‌ها رو پوشش می‌ده. برنامه فقط اعلان‌های اپ بلو رو پردازش می‌کنه.</li>
    </ol>}
  </div>
}

export function BluConnection({feed}) {
  const {status, offline, refresh} = feed
  const phone = status?.phone
  const [os, setOs] = useState(/iPad|iPhone/.test(navigator.userAgent) ? 'ios' : 'android')
  const [automatic, setAutomatic] = useState(true)
  const [issued, setIssued] = useState(null)
  const [issuedFor, setIssuedFor] = useState(null)
  const [confirm, setConfirm] = useState(false)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const platform = phone?.platform || os
  const secure = location.protocol === 'https:'
  const available = status?.downloads.includes(platform)
  useEffect(() => {
    if (!issued) return
    const timeout = setTimeout(() => setIssued(null), 300000)
    return () => clearTimeout(timeout)
  }, [issued])
  useEffect(() => {
    if (issued && status && status.phone?.id !== issuedFor) setIssued(null)
    setConfirm(false)
  }, [status?.phone?.id])
  async function configure(remove) {
    setWorking(true);setError('')
    try {
      if (remove) {
        await request('blu/phone/' + phone.id, undefined, 'DELETE')
        setIssued(null);setConfirm(false)
      } else {
        const result = await request('blu/phone', {platform, automatic}, 'PUT')
        setIssuedFor(result.id)
        setIssued(result.key)
      }
    } catch (e) {setError(e.message)}
    finally {setWorking(false);refresh()}
  }
  return <section className="panel stack blu-connect">
    <div className="row"><h2><Radio/>اعلان‌های بلو</h2>
      <span className={'blu-badge '+(phone?.lastSeen && !offline ? 'ready':'')}>{offline ? 'ارتباط با سرور قطع شد' : !status ? 'در حال بررسی…' : !phone ? 'خاموش' : phone.lastSeen ? 'گوشی تأیید شد' : 'منتظر گوشی'}</span>
    </div>
    <p className="muted">با هر اعلان واریز یا برداشت، تراکنش رو در دفتر می‌بینی. گوشی مبلغ، نوع، تاریخ، ساعت و شناسهٔ اعلان رو می‌فرسته. متن پیام و موجودی روی گوشی می‌مونن. اتصال مستقیم به بانک نیست و ممکنه بعضی اعلان‌ها نرسن.</p>
    <small>اگر از پراکسی مثل Cloudflare استفاده می‌کنی، پراکسی به کلید گوشی و جزئیات ارسالی دسترسی داره.</small>
    {offline && <button className="plain" onClick={refresh}>بررسی دوبارهٔ اتصال</button>}
    {error && <p className="error" role="alert">{error}</p>}
    {status && !phone && !issued && <>
      <div className="blu-choice"><div className="switch" aria-label="نوع گوشی">{Object.entries(names).map(([key,label]) => <button disabled={working} key={key} aria-pressed={key===os} onClick={() => setOs(key)}>{label}</button>)}</div>
        <label className="inline"><input type="checkbox" checked={automatic} disabled={working} onChange={e => setAutomatic(e.target.checked)}/>ثبت خودکار تراکنش‌های جدید</label></div>
      <p className="muted">{automatic ? 'اگر مبلغ، تاریخ و نوع با تراکنشی در دفتر یکی باشه، قبل از ثبت ازت می‌پرسیم.' : 'هر اعلان اول در صفحهٔ خانه منتظر تأییدت می‌مونه.'}</p>
      {os === 'ios' && automatic && <small>فرستندهٔ پیامک ممکنه جعلی باشه. اگه می‌خوای هر پیامک رو قبل از ثبت بررسی کنی، ثبت خودکار رو خاموش کن.</small>}
      {!secure && <p className="warning">برای اتصال گوشی، این صفحه رو با نشانی HTTPS سرورت باز کن.</p>}
      <div><button className="button primary" disabled={!secure || offline || working || !available} onClick={() => configure(false)}><Smartphone/>ساخت کلید برای {names[os]}</button></div>
    </>}
    {issued && (!phone || issuedFor === phone.id) && <div className="blu-pair stack">
      <p>کلید رو فقط در برنامه یا میان‌بر خودت وارد کن. تا پنج دقیقه در همین صفحه می‌بینیش و تا قطع اتصال معتبره.</p>
      <CopyField label="نشانی دریافت اعلان" value={location.origin+'/api/blu/alerts'}/>
      <CopyField label="کلید گوشی" value={issued} secret/>
      <button className="plain" onClick={() => setIssued(null)}>کلید رو کپی کردم</button>
    </div>}
    {phone && <div className="blu-state">
      <strong>{names[platform]} · {phone.automatic ? 'ثبت خودکار' : 'بررسی قبل از ثبت'}</strong>
      <span>{phone.lastSeen ? 'آخرین ارتباط با گوشی در '+dateTime.format(new Date(phone.lastSeen)) : 'هنوز از گوشی چیزی نرسیده.'}</span>
      <span>{phone.lastEvent ? 'آخرین اعلان در '+dateTime.format(new Date(phone.lastEvent)) : 'هنوز تراکنشی از گوشی نرسیده.'}</span>
      {!issued && !phone.lastSeen && <small>اگه کلید رو نداری، اتصال رو قطع کن و یه کلید جدید بساز.</small>}
    </div>}
    {status && (!phone?.lastSeen || issued ? <Steps {...{platform,available}}/> : <details><summary>راهنمای اتصال {names[platform]}</summary><Steps {...{platform,available}}/></details>)}
    {phone && (confirm ? <div className="notice stack"><p>کلید فعلی از کار می‌افته. تراکنش‌ها و موارد منتظر بررسی باقی می‌مونن.</p>
      <div className="row"><button className="button danger" disabled={working} onClick={() => configure(true)}>قطع اتصال گوشی</button><button className="plain" disabled={working} onClick={() => setConfirm(false)}>انصراف</button></div></div>
      : <div><button className="plain danger" disabled={working} onClick={() => setConfirm(true)}><Unplug/>قطع اتصال</button></div>)}
  </section>
}

export function BluInbox({feed, ledger, busy}) {
  const {status, offline, refresh} = feed
  const [waiting, setWaiting] = useState(null)
  const [error, setError] = useState('')
  const [limit, setLimit] = useState(4)
  if (!status?.pending.length) return null
  async function handle(event, accept) {
    setError('');setWaiting(event)
    try { await request('blu/review', {event, accept, revision:ledger.revision}, 'PUT') }
    catch(e) {setError(e.message);setWaiting(null)}
    finally {refresh()}
  }
  const disabled = busy || offline || status.pending.some(t => t.bankKey === waiting) || status.revision !== ledger.revision
  return <section className="panel blu-inbox">
    <div className="row"><h2><BellRing/>منتظر بررسی</h2><small aria-live="polite">{fa(status.pending.length)} اعلان بلو</small></div>
    <p className="muted">این مبلغ‌ها هنوز در جمع دخل‌وخرج نیومدن.</p>
    {error && <p className="error" role="alert">{error}</p>}
    {status.pending.slice(0, limit).map(t => {
      const match=ledger.transactions.find(o => o.date===t.date && o.amount===t.amount && o.type===t.type)
      return <div className="blu-item" key={t.bankKey}>
        <div><b className={t.type}>{t.type==='income' ? 'واریز' : 'برداشت'} {money(t.amount)} تومان</b><small><bdi dir="ltr">{jalali(t.date)} · {t.note}</bdi></small>
          {match && <span>شبیه «{match.title}» در دفترته.</span>}</div>
        <div className="inline"><button className="button" disabled={disabled} onClick={() => handle(t.bankKey,true)}><Check/>{match ? 'ثبت جداگانه' : 'ثبت'}</button>
          <button className="plain" disabled={disabled} onClick={() => handle(t.bankKey,false)}><X/>رد کردن</button></div>
      </div>
    })}
    {status.pending.length>limit && <button className="plain" onClick={() => setLimit(n=>n+10)}>نمایش بیشتر</button>}
  </section>
}

export function BluIndicator({feed}) {
  const {status,offline} = feed
  const phone = status?.phone
  if (!phone && !offline) return null
  return <a href="#bank" className="blu-indicator"><Radio/>{offline ? 'به‌روزرسانی قطع شد' : !phone.lastSeen ? 'اتصال گوشی رو کامل کن' : phone.lastEvent ? 'آخرین اعلان بلو · '+dateTime.format(new Date(phone.lastEvent)) : 'منتظر اولین اعلان بلو'}</a>
}
