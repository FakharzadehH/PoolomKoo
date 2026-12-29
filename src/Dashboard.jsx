import React, { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ChevronLeft, ChevronRight, House, Landmark, LoaderCircle, Mic, Plus, ReceiptText, ChartColumn, Wallet, PiggyBank, X } from 'lucide-react'
import { fa, inMonth, monthOf, monthName, shiftMonth, summarize, today } from './finance'
import { Dialog, EntryForm, PlanForm, VoiceForm } from './Forms'
import { Breakdown, Plans, Reports, Summary, Transactions } from './Reports'
import Bank from './Bank'
import { BluInbox, BluIndicator, useBlu } from './LiveBlu'
import { request } from './api'

const tabs = {
  home: ['خانه', House], transactions: ['تراکنش‌ها', ReceiptText], reports: ['گزارش‌ها', ChartColumn], budgets:['بودجه',Wallet], goals:['صندوق‌ها', PiggyBank], bank:['بلو و پشتیبان',Landmark],
}
const start = () => location.hash.slice(1) || 'home'

function Period({month, setMonth}) {
  const now = monthOf(today())
  return <div className="period">
    <button aria-label="ماه قبل" onClick={() => setMonth(shiftMonth(month,-1))}><ChevronRight/></button>
    <button onClick={() => setMonth(now)} title="برگشت به ماه جاری">{monthName(month)}</button>
    <button aria-label="ماه بعد" onClick={() => setMonth(shiftMonth(month,1))}><ChevronLeft/></button>
  </div>
}

export default function Dashboard({brand, toggle}) {
  const [ledger,setLedger] = useState(null)
  const [error,setError] = useState('')
  const [notice,setNotice] = useState('')
  const [busy,setBusy] = useState(false)
  const feed = useBlu(ledger, setLedger, setNotice)
  const pending = useRef(false)
  const [page,setPage] = useState(Object.hasOwn(tabs,start()) ? start() : 'home')
  const [modal,setModal] = useState(null)
  const [month,setMonth] = useState(monthOf(today()))
  const [filter,setFilter] = useState('')
  const [draft,setDraft] = useState(null)
  function open(kind, record) {setError(''); setModal({kind, record, revision:ledger?.revision})}
  function close() {setModal(null);setDraft(null);setError('')}
  useEffect(() => {
    request('ledger').then(setLedger).catch(e => setError(e.message))
    function route() {
      const target = start()
      if (target === 'voice' || target === 'example') {
        open('voice', target === 'example' ? 'سی و پنج میلیون حقوق گرفتم' : '')
        history.replaceState(null, '', '/app')
      } else {
        setPage(Object.hasOwn(tabs, target) ? target : 'home')
        setModal(null)
        window.scrollTo({top:0,behavior:'instant'})
      }
    }
    route()
    window.addEventListener('hashchange', route)
    return () => window.removeEventListener('hashchange',route)
  }, [])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''),4200)
    return () => clearTimeout(timer)
  }, [notice])
  async function save(changes, message) {
    if (pending.current) return false
    if (modal?.record?.id && modal.revision !== ledger.revision &&
        JSON.stringify(ledger[modal.kind].find(r => r.id === modal.record.id)) !== JSON.stringify(modal.record)) {
      setError('این مورد جای دیگه تغییر کرده. فرم رو ببند و دوباره باز کن.')
      return false
    }
    pending.current = true
    setBusy(true);setError('')
    try {
      const saved = await request('ledger', {...ledger,...changes, revision:ledger.revision}, 'PUT')
      setLedger(prev => prev.revision > saved.revision ? prev : saved); feed.refresh(); close(); setNotice(message)
      return true
    } catch (e) {feed.refresh();setError(e.message); return false}
    finally {pending.current = false;setBusy(false)}
  }
  if (!ledger) return <main className="loading">{error ? <><p className="error">{error}</p><button className="button" onClick={() => location.reload()}>تلاش دوباره</button></> : <LoaderCircle className="spin"/>}</main>

  function update(record) {
    const {kind} = modal
    const list = ledger[kind]
    const exists = list.some(r => r.id === record.id)
    const next = exists ? list.map(r => r.id === record.id ? record : r) : [record,...list]
    const target = record.date && monthOf(record.date)
    const message = exists ? 'تغییرات ذخیره شد.' : record.date ? 'تراکنش در '+monthName(target)+' ثبت شد.' : 'ذخیره شد.'
    save({[kind]:next},message).then(ok => {
      if (ok && target) {setMonth(target);setFilter('')}
    })
  }
  function remove() {
    const {kind,record} = modal
    save({[kind]:ledger[kind].filter(r => r.id !== record.id)},'حذف شد.')
  }
  const rows = inMonth(ledger.transactions,month).sort((a,b) => b.date.localeCompare(a.date))
  const summary = summarize(rows)
  const budgets = ledger.budgets.filter(b => b.month === month)
  const alerts = budgets.filter(b => summary.byCategory.get(b.category) >= b.amount * 0.8)
  const filterRows = category => {setFilter(category); location.hash = 'transactions'}
  const listProps = {rows, edit:r => open('transactions',r), setFilter, filter, clear:() => setFilter('')}
  const formProps = {initial:modal?.record, save:update, remove, busy}
  const titles = {transactions:modal?.record?.id ? 'ویرایش تراکنش' : 'ثبت تراکنش', voice:'دستیار پولم‌کو', budgets:'بودجهٔ '+monthName(month), goals:'صندوق پس‌انداز'}
  const primaryActions = <div className="inline entry-actions">
    <button className="button compact" onClick={() => open('transactions')}><Plus/>ثبت دستی</button>
    <button className="button primary compact" onClick={() => open('voice')}><Mic/>ثبت با صدا</button>
  </div>
  return <div className="dashboard">
    <header className="top"><div className="wrap header-row">
      {brand}
      <nav className="tabs" aria-label="دفتر پولم‌کو">{Object.entries(tabs).map(([key,[label,Icon]]) => <React.Fragment key={key}>
        {key === 'budgets' && <button className="mobile-mic" onClick={() => open('voice')} aria-label="میکروفون"><Mic/></button>}
        <a aria-label={label} aria-current={page === key ? 'page' : undefined} href={'#'+key} onClick={() => setFilter('')}><Icon/><span>{label}</span></a>
      </React.Fragment>)}</nav>
      {toggle}
    </div></header>
    <main className="wrap desk">
      <div className="desk-head">
        <h1>{page === 'home' ? 'دفتر من' : tabs[page][0]}</h1>
        {!['bank','goals'].includes(page) && <Period month={month} setMonth={setMonth}/>}
        {['transactions','home'].includes(page) && primaryActions}
      </div>
      {error && !modal && <p className="error" role="alert">{error}</p>}
      {['home','transactions'].includes(page) && <BluIndicator feed={feed}/>}
      {['home','bank','transactions'].includes(page) && <BluInbox {...{feed,ledger,busy}}/>}
      {page === 'home' && <>
        <Summary summary={summary}/>
        <button className="quick" onClick={() => open('voice')}>
          <span className="mic"><Mic/></span>
          <span><b>دخل‌وخرجت رو بگو یا بنویس</b><small>مثلاً «امروز صد و پنجاه هزار تومن قهوه خریدم»</small></span>
          <span className="wave" aria-hidden="true">{[10,16,24,12,30,44,25,11,18,32,55,43,21,10,26,38,19,26,14,8,18,9].map((h,i) => <i key={i} style={{height:h}}/>)}</span>
          <ArrowLeft/>
        </button>
        {alerts.length > 0 && <a className="warning row" href="#budgets">{fa(alerts.length)} دسته به ۸۰٪ بودجه یا بیشتر رسیده. <span>دیدن بودجه‌ها</span></a>}
        <div className="split"><Transactions {...listProps} all={() => filterRows('')}/><Breakdown summary={summary} show={filterRows}/></div>
        <a className="row bank-shortcut" href="#bank"><span className="inline"><Landmark/>اتصال اعلان‌های بلو، صورتحساب و پشتیبان</span><ArrowLeft/></a>
      </>}
      {page === 'transactions' && <Transactions {...listProps}/>}
      {page === 'reports' && <Reports {...{ledger, month, budgets, summary}} show={filterRows}/>}
      {page === 'budgets' && <Plans items={budgets} budget summary={summary} open={r => open('budgets',r)}/>}
      {page === 'goals' && <Plans items={ledger.goals} summary={summary} open={r => open('goals',r)}/>}
      {page === 'bank' && <Bank feed={feed} ledger={ledger} busy={busy} save={save}/>}
    </main>
    {modal && <Dialog key={modal.kind} close={close} title={titles[modal.kind]} busy={busy}>
      {error && <p className="error" role="alert">{error}</p>}
      {modal.kind === 'voice' && <VoiceForm transactions={ledger.transactions} month={month} initial={modal.record || draft || ''} submit={record => {setDraft(record.sentence);open('transactions',record)}}/>}
      {modal.kind === 'transactions' && <EntryForm {...formProps} back={() => open('voice',draft)}/>}
      {['goals','budgets'].includes(modal.kind) && <PlanForm {...formProps} kind={modal.kind} month={month} ledger={ledger}/>}
    </Dialog>}
    {notice && <div role="status" className="toast">{notice}<button className="plain" aria-label="بستن پیام" onClick={() => setNotice('')}><X/></button></div>}
  </div>
}
