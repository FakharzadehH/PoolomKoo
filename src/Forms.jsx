import React, { useEffect, useRef, useState } from 'react'
import { AudioLines, Check, LoaderCircle, Mic, Paperclip, Square, Trash2, X } from 'lucide-react'
import { answer, categories, fa, id, jalali, money, parseDate, parseMoney, parseSpeech, today } from './finance'
import { request } from './api'

export function Dialog({title, close, children, busy}) {
  const ref = useRef()
  useEffect(() => {
    const modal = ref.current
    modal.showModal()
    return () => modal.close()
  }, [])
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e => {e.preventDefault(); if (!busy) close()}}
    onClick={e => {if (!busy && e.target === ref.current) close()}}>
    <div className="dialog-body"><div className="row"><h2 id="dialog-title">{title}</h2><button className="circle" aria-label="بستن" disabled={busy} onClick={close}><X/></button></div>{children}</div>
  </dialog>
}

export function VoiceForm({submit, month, transactions, initial = ''}) {
  const [sentence, setSentence] = useState(initial)
  const [source, setSource] = useState('text')
  const [status, setStatus] = useState('idle')
  const [reply, setReply] = useState('')
  const [error, setError] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const recorder = useRef(null)
  const mounted = useRef(true)
  useEffect(() => () => {
    mounted.current = false
    const r = recorder.current
    if (r?.state === 'recording') r.stop()
    r?.stream.getTracks().forEach(t => t.stop())
  }, [])
  useEffect(() => {
    if (status !== 'recording') return
    const timer = setInterval(() => setElapsed(t => t + 1), 1000)
    const limit = setTimeout(() => recorder.current?.state === 'recording' && recorder.current.stop(), 30000)
    return () => {clearInterval(timer); clearTimeout(limit)}
  }, [status])

  async function transcribe(blob) {
    setReply(''); setError('')
    if (blob.size > 12 * 1024 ** 2) {setStatus('idle'); setError('حجم فایل باید کمتر از ۱۲ مگابایت باشه.'); return}
    setStatus('working')
    try {
      const {text} = await request('transcribe', blob)
      setSentence(text); setSource('voice')
    } catch (e) {setError(e.message)}
    finally {setStatus('idle')}
  }
  async function toggle() {
    if (recorder.current?.state === 'recording') {recorder.current.stop(); return}
    setError(''); setReply(''); setElapsed(0)
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError('برای ضبط از مرورگر به‌روز با HTTPS یا آدرس محلی استفاده کن. می‌تونی فایل صدا هم بدی.'); return
    }
    let stream
    setStatus('asking')
    try {
      stream = await navigator.mediaDevices.getUserMedia({audio: true})
      if (!mounted.current) {stream.getTracks().forEach(t => t.stop()); return}
      const r = new MediaRecorder(stream)
      recorder.current = r
      const chunks = []
      r.ondataavailable = e => {if (e.data.size) chunks.push(e.data)}
      r.onstop = () => {
        stream.getTracks().forEach(t => t.stop())
        if (mounted.current) transcribe(new Blob(chunks, {type:r.mimeType}))
      }
      r.start(); setStatus('recording')
    } catch {
      stream?.getTracks().forEach(t => t.stop()); setStatus('idle')
      setError('میکروفون در دسترس نیست. اجازهٔ ضبط رو بررسی کن یا یه فایل صوتی انتخاب کن.')
    }
  }
  const recording = status === 'recording'
  const waiting = status === 'working' || status === 'asking'
  const prompt = {idle:'برای ضبط بزن', asking:'منتظر اجازهٔ میکروفون', recording:'برای پایان ضبط بزن', working:'دارم صدات رو به متن تبدیل می‌کنم…'}[status]
  function update(value) {setSentence(value);setReply('');setError('')}
  function analyze(e) {
    e.preventDefault()
    const text = sentence.trim()
    if (!text) return
    const result = answer(text, transactions, month)
    if (result) setReply(result)
    else submit({...parseSpeech(text), source, sentence:text})
  }
  return <form className="editor voice" onSubmit={analyze}>
    <div className={'mic-zone '+status}>
      <button type="button" className="big-mic" onClick={toggle} disabled={waiting} aria-label={prompt}>
        {recording ? <Square fill="currentColor"/> : waiting ? <LoaderCircle className="spin"/> : <Mic/>}
      </button>
      <strong aria-live="polite">{prompt} {recording && fa(elapsed) + ' ثانیه'}</strong>
      <small>صدات روی سرور خودت به متن فارسی تبدیل می‌شه.</small>
    </div>
    <label>جمله‌ات رو بنویس یا متن صدا رو اصلاح کن
      <textarea rows={2} placeholder="مثلاً دیروز دویست هزار تومن بنزین زدم" value={sentence} disabled={status !== 'idle'} onChange={e => update(e.target.value)} maxLength={500}/>
    </label>
    <div className="suggestions">{['سی و پنج میلیون حقوق گرفتم','۲۸۰ هزار تومان اسنپ دادم','این ماه چقدر خرج کردم؟'].map(s =>
      <button type="button" key={s} disabled={status !== 'idle'} onClick={() => {setSource('text');update(s)}}>{s}</button>)}</div>
    {reply && <p className="notice" role="status">{reply}</p>}
    {error && <p className="error" role="alert">{error}</p>}
    <div className="row">
      <label className="upload-link"><Paperclip/>فایل صوتی<input type="file" disabled={status !== 'idle'} accept="audio/*,.m4a,.webm" onChange={e => {const file=e.target.files[0]; if(file) transcribe(file); e.target.value=''}}/></label>
      <button className="button primary" disabled={!sentence.trim() || status !== 'idle'}><AudioLines/>بررسی جمله</button>
    </div>
  </form>
}

function Amount({label='مبلغ', value, onChange}) {
  return <label>{label} (تومان)<input inputMode="decimal" required dir="ltr" value={value} onChange={e => onChange(e.target.value)} placeholder="۰" maxLength={24}/></label>
}

function FormEnd({existing, onRemove, error, busy, label='ذخیره'}) {
  const [confirm, setConfirm] = useState(false)
  return <>
    {error && <p className="error" role="alert">{error}</p>}
    {confirm ? <div className="row"><span>این مورد حذف بشه؟</span><button type="button" className="plain" onClick={() => setConfirm(false)}>لغو</button><button type="button" className="button danger" disabled={busy} onClick={onRemove}>تأیید حذف</button></div>
      : <div className="row">{existing && <button type="button" className="plain danger" disabled={busy} onClick={() => setConfirm(true)}><Trash2/>حذف</button>}
        <button className="button primary push" disabled={busy}><Check/>{label}</button></div>}
  </>
}

export function EntryForm({initial={}, save, remove, busy, back}) {
  const [title,setTitle] = useState(initial.title || '')
  const [amount,setAmount] = useState(initial.amount ? money(initial.amount) : '')
  const [type,setType] = useState(initial.type || 'expense')
  const [date,setDate] = useState(jalali(initial.date || today()))
  const [category,setCategory] = useState(initial.category || categories.expense[0])
  const [note,setNote] = useState(initial.note || '')
  const [error,setError] = useState('')
  function commit(e) {
    e.preventDefault()
    const rials = parseMoney(amount)
    const day = parseDate(date)
    if (!rials) return setError('مبلغ رو بیشتر از صفر و با حداکثر یک رقم اعشار وارد کن.')
    if (!day) return setError('تاریخ رو به شکل سال/ماه/روز وارد کن.')
    save({id:initial.id || id(), type, amount:rials, category, date:day, note:note.trim(), title:title.trim() || category,
      source:initial.source || 'manual', bankKey:initial.bankKey || null})
  }
  return <form className="editor" onSubmit={commit}>
    {initial.sentence && <div className="notice">«{initial.sentence}» <button type="button" className="plain" onClick={back}>اصلاح جمله</button></div>}
    {initial.warning && <p className="warning">{initial.warning}</p>}
    {initial.source === 'voice' && !initial.id && !initial.warning && <small>قبل از ثبت، مبلغ رو به تومان چک کن.</small>}
    <div className="switch">{['expense','income'].map(t => <button key={t} type="button" aria-pressed={t === type} onClick={() => {if(t !== type) {setType(t); setCategory(categories[t][0])}}}>{t === 'income' ? 'درآمد' : 'هزینه'}</button>)}</div>
    <Amount value={amount} onChange={setAmount}/>
    <div className="pair"><label>دسته<select value={category} onChange={e => setCategory(e.target.value)}>{[...new Set([ ...categories[type], category ])].map(c => <option key={c}>{c}</option>)}</select></label>
      <label>تاریخ شمسی<input dir="ltr" value={date} onChange={e => setDate(e.target.value)} required maxLength={10}/></label></div>
    <label>عنوان<input value={title} onChange={e => setTitle(e.target.value)} placeholder={category} maxLength={180}/></label>
    <label>یادداشت<input value={note} onChange={e => setNote(e.target.value)} maxLength={500}/></label>
    <FormEnd existing={initial.id} onRemove={remove} busy={busy} error={error} label={initial.id ? 'ذخیرهٔ تغییرات' : 'ثبت تراکنش'}/>
  </form>
}

export function PlanForm({initial={}, kind, month, ledger, save, remove, busy}) {
  const budget = kind === 'budgets'
  const [name,setName] = useState(budget ? initial.category || categories.expense[0] : initial.title || '')
  const [limit,setLimit] = useState(initial.id ? money(initial.target || initial.amount) : '')
  const [saved,setSaved] = useState(money(initial.saved || 0))
  const [error,setError] = useState('')
  function commit(e) {
    e.preventDefault()
    const target = parseMoney(limit), total = parseMoney(saved)
    if (!name.trim() || !target || total === null) return setError('نام و مبلغ رو بررسی کن. هدف یا سقف باید بیشتر از صفر باشه.')
    if (budget && ledger.budgets.some(b => b.category === name && b.month === month && b.id !== initial.id)) return setError('برای این دسته بودجه داری. همون بودجه رو ویرایش کن.')
    save({id:initial.id || id(), ...(budget ? {month, category:name, amount:target} : {title:name.trim(),target,saved:total})})
  }
  return <form className="editor" onSubmit={commit}>
    {budget ? <label>دسته<select value={name} onChange={e => setName(e.target.value)}>{categories.expense.map(c => <option key={c}>{c}</option>)}</select></label>
      : <label>نام صندوق<input required value={name} maxLength={80} onChange={e => setName(e.target.value)} placeholder="مثلاً سفر به شیراز"/></label>}
    <Amount label={budget ? 'سقف ماهانه' : 'هدف'} value={limit} onChange={setLimit}/>
    {!budget && <><Amount label="مجموع پس‌انداز تا امروز" value={saved} onChange={setSaved}/><small>تغییر موجودی صندوق روی درآمد و هزینه‌هات اثری نداره.</small></>}
    <FormEnd existing={initial.id} onRemove={remove} error={error} busy={busy}/>
  </form>
}
